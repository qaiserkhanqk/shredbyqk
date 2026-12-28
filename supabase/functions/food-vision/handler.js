// Food photo, meal text and menu board → Claude (Anthropic), run as a Supabase Edge Function next to the app's database.
// 27 Dec 2026 (QK: "Use Claude"): OFF until the secret FOOD_AI=claude is set, which QK does after the weighed-food test
// (docs/ai/). Google Gemini stays as a backup only the owner can switch to: FOOD_AI=gemini. One part alone: FOOD_PHOTO_AI,
// FOOD_TEXT_AI, FOOD_MENU_AI. A photo is never sent to a second company because the first one failed.
// The key lives only in this function's secrets (ANTHROPIC_API_KEY, or GEMINI_API_KEY for the backup), never in the app.
// Plain JavaScript with web-standard APIs only, so the same code runs on Supabase (Deno) and in the Node tests.
//
//   POST /functions/v1/food-vision        { image, samples: 'fast'|'refine'|'auto', hint, plateCm, usual } → { samples, refine? }
//   POST /functions/v1/food-vision/text   { text }        → { samples }
//   POST /functions/v1/food-vision/menu   { image, item } → { name, kcal }
//
// Every call needs a signed-in client's Supabase token (Authorization: Bearer ...), so only your clients can spend
// your AI budget. Errors never pass the AI company's text (or the key) back to the phone.
import CATALOGUE from '../_shared/catalogue.js';
import { routeFor } from '../_shared/ai-policy.js';
import { makeGate, denyBody, denyStatus } from '../_shared/ai-access.js';
import { dbCounts, makeLimiter, notCharged } from '../_shared/ai-limits.js';
import { STATIC_PHOTO, PHOTO_CONTEXT, STATIC_TEXT, TEXT_CONTEXT, thinkingConfig, geminiRequest, geminiAnswer, photoInputs, isPhoto, imageOf, menuPrompt, cleanMenu, schema, claudeRequest, claudeAnswer, CLAUDE_URL, CLAUDE_VERSION, MENU_SCHEMA, checkAnswer, sureEnough } from '../_shared/foodvision.js';

const IDS = CATALOGUE.map(c => c.id);
const MAX_BODY = 1.5e6; // a 640 px photo is ~100 KB
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (status, obj, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'content-type': 'application/json', ...extra } });

/**
 * env(name) → value; fetch: the network (a fake one in tests); now: the clock.
 * Returns (Request) → Promise<Response>.
 */
export function makeHandler({ env, fetch = globalThis.fetch, now = () => Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms)) }) {
  // Who reads what: the one routing policy. No setting = off, whatever keys are there; the exact model must be approved.
  const ROUTES = { photo: routeFor('food-photo', env), text: routeFor('food-text', env), menu: routeFor('food-menu', env) };
  const THINKING = env('GEMINI_THINKING') || 'off';
  const PER_MIN = +env('RATE_PER_MIN') || 20;
  const authUrl = (env('SUPABASE_URL') || '').replace(/\/$/, '');
  let publishable = env('SUPABASE_ANON_KEY') || '';
  try { publishable = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default || publishable; } catch {}

  // Who is asking: a real signed-in client, checked with Supabase Auth (cached 10 minutes per token).
  const seen = new Map();
  async function caller(req) {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token || !authUrl) return null;
    const hit = seen.get(token);
    if (hit && hit.until > now()) return hit.id;
    try {
      const r = await fetch(`${authUrl}/auth/v1/user`, { headers: { apikey: publishable, authorization: `Bearer ${token}` } });
      if (!r.ok) return null;
      const id = (await r.json())?.id; if (!id) return null;
      seen.set(token, { id, until: now() + 10 * 60e3 }); if (seen.size > 5000) seen.delete(seen.keys().next().value);
      return id;
    } catch { return null; }
  }
  // Who may be sent to the AI company (25 Dec 2026, Brief 01 2B): a known adult with a recorded yes to food AI, read from the
  // caller's own profile row with their own token. A signed-in session alone is no longer enough.
  const gate = makeGate({ fetch, url: authUrl, apikey: publishable, now });
  // At most PER_MIN requests a minute per client on this worker (the AI account's own spend limit is the hard stop behind it).
  const hits = new Map();
  function allow(who) {
    const list = (hits.get(who) || []).filter(t => t > now() - 60e3);
    if (list.length >= PER_MIN) { hits.set(who, list); return false; }
    list.push(now()); hits.set(who, list); return true;
  }

  // How much AI each client may use a day and a month (27 Dec 2026, QK), counted in the database. No service key = cannot count = nothing is sent.
  const limiter = makeLimiter({ env, counts: dbCounts(authUrl, env('SUPABASE_SERVICE_ROLE_KEY') || '', fetch) });

  async function gemini(model, body, timeoutMs) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
      body: JSON.stringify(body), ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
    });
    if (!r.ok) {
      const text = await r.text().catch(() => ''), e = new Error(`gemini ${r.status}`); e.status = r.status;
      const d = text.match(/retryDelay"?:\s*"?(\d+)s/); e.retryAfter = d ? +d[1] : 0;
      console.error(`gemini ${model} ${r.status}: ${text.slice(0, 200)}`); // to the function's logs only
      throw e;
    }
    return geminiAnswer(await r.json()).answer;
  }
  async function claude(body, timeoutMs) {
    const r = await fetch(CLAUDE_URL, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env('ANTHROPIC_API_KEY'), 'anthropic-version': CLAUDE_VERSION },
      body: JSON.stringify(body), ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
    });
    if (!r.ok) {
      const text = await r.text().catch(() => ''), e = new Error(`claude ${r.status}`); e.status = r.status === 529 ? 503 : r.status; // 529: overloaded
      e.retryAfter = +r.headers.get('retry-after') || 0;
      console.error(`claude ${body.model} ${r.status}: ${text.slice(0, 200)}`); // to the function's logs only
      throw e;
    }
    const { answer, stop, usage } = claudeAnswer(await r.json());
    console.log(JSON.stringify({ ai: 'claude', model: body.model, stop, ...usage })); // counts only: never the photo or the words
    if (!answer) { const e = new Error(`claude ${stop || 'empty'}`); e.status = 502; e.final = true; throw e; } // declined or cut off: asking again would not help
    return answer;
  }
  const askModel = (job, model, timeoutMs, quick) => job.route.provider === 'anthropic'
    ? claude(claudeRequest({ stat: job.stat, text: job.text, image: job.image, model, format: schema(IDS), effort: quick ? 'low' : 'medium' }), timeoutMs)
    : gemini(model, geminiRequest({ stat: job.stat, text: job.text, image: job.image, ids: IDS, thinking: thinkingConfig(model, THINKING) }), timeoutMs);
  // One answer from one model: one retry for a brief overload, then the fast model stands in for the main one
  // (free-tier quotas are per model, so the other one may still have room).
  // job.still(): the person's yes, read again from their own profile before every request that leaves, first or repeated.
  async function askOne(job, model, timeoutMs = job.route.timeoutMs, fallback = true, quick = false) {
    const FAST = job.route.provider === 'anthropic' ? job.route.model : job.route.fast;
    for (let i = 0; ; i++) {
      if (!(await job.still())) throw Object.assign(new Error('withdrawn'), { status: 403, final: true, withdrawn: true });
      try { return checkAnswer(await askModel(job, model, timeoutMs, quick), IDS); }
      catch (e) {
        const retry = !e.final && [500, 502, 503, 504].includes(e.status) || (!e.final && e.status === 429 && e.retryAfter <= 3);
        if (i === 0 && retry) { await sleep(e.retryAfter ? e.retryAfter * 1000 : 600); continue; }
        if (fallback && FAST && model !== FAST && [429, 500, 503].includes(e.status)) return askOne(job, FAST, timeoutMs, false);
        throw e;
      }
    }
  }
  async function photo(q, still, mayLook) {
    const route = ROUTES.photo, MODEL = route.model, FAST = route.provider === 'anthropic' ? MODEL : route.fast; // Claude: one small model; the first look thinks less, the second more
    const job = { route, still, stat: STATIC_PHOTO(CATALOGUE), text: PHOTO_CONTEXT(photoInputs(q)), image: q.image };
    const samples = ['fast', 'refine', 'auto'].includes(q.samples) ? q.samples : 'auto';
    if (samples === 'fast') { // one quick answer; the app asks 'refine' in the background when it's unsure
      const a = await (FAST ? askOne(job, FAST, 12e3, true, true).catch(e => { if (e.withdrawn) throw e; return askOne(job, MODEL, route.timeoutMs, false); }) : askOne(job, MODEL));
      return { samples: [a], refine: !sureEnough(a) };
    }
    let free = true; // every read so far was turned away unread
    const many = async k => { const all = await Promise.allSettled(Array.from({ length: k }, () => askOne(job, MODEL))); const gone = all.find(s => s.reason?.withdrawn); if (gone) throw gone.reason; free = free && all.every(s => s.status === 'rejected' && notCharged(s.reason)); return all.filter(s => s.status === 'fulfilled' && s.value).map(s => s.value); };
    let out = await many(samples === 'refine' ? 2 : 1);
    if (samples === 'auto' && !(out.length && sureEnough(out[0])) && await mayLook()) out = [...out, ...await many(2)];
    if (!out.length) { const e = new Error('no answers'); e.status = 502; e.unbilled = free; throw e; }
    return { samples: out };
  }
  async function text(q, still) {
    if (typeof q.text !== 'string' || !q.text.trim()) throw Object.assign(new Error('bad request'), { bad: true });
    return { samples: [await askOne({ route: ROUTES.text, still, stat: STATIC_TEXT(CATALOGUE), text: TEXT_CONTEXT(q.text.slice(0, 300)) }, ROUTES.text.model)] };
  }
  async function menu(q) {
    const item = typeof q.item === 'string' ? q.item.slice(0, 80) : '', { mime, data } = imageOf(q.image);
    const r = ROUTES.menu;
    if (r.provider === 'anthropic') return cleanMenu(await claude(claudeRequest({ model: r.model, text: menuPrompt(item), image: q.image, format: MENU_SCHEMA, effort: 'low', maxTokens: 4000 }), 20e3), item);
    const body = { contents: [{ role: 'user', parts: [{ text: menuPrompt(item) }, { inline_data: { mime_type: mime, data } }] }], generationConfig: { responseMimeType: 'application/json' } };
    return cleanMenu(await gemini(r.fast || r.model, body, 20e3), item);
  }

  return async function handle(req) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (req.method !== 'POST') return json(405, { error: 'post only' });
    const route = new URL(req.url).pathname.replace(/\/+$/, '').split('/').pop(), part = route === 'text' || route === 'menu' ? route : 'photo';
    if (!ROUTES[part].ok) return json(503, { error: 'not configured' });
    const len = +req.headers.get('content-length') || 0;
    if (len > MAX_BODY) return json(413, { error: 'too big' });
    const who = await caller(req);
    if (!who) return json(401, { error: 'sign in' });
    if (!allow(who)) return json(429, { error: 'busy' }, { 'Retry-After': '30' });
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json(413, { error: 'too big' });
    let q; try { q = JSON.parse(raw); } catch { return json(400, { error: 'bad request' }); }
    if (!q || typeof q !== 'object') return json(400, { error: 'bad request' });
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''), check = () => gate.check(who, token, 'food-' + part, { fresh: true });
    const may = await check(); let asked = Date.now();
    const still = async () => { if (Date.now() - asked < 250) return true; const ok = (await check()).ok; if (ok) asked = Date.now(); return ok; }; // a yes read a moment ago (250 ms) is not read twice
    if (!may.ok) return json(denyStatus(may), denyBody(may));
    if (part === 'text' ? typeof q.text !== 'string' || !q.text.trim() : !isPhoto(q.image)) return json(400, { error: 'bad request' });
    const kind = part === 'text' ? 'food-text' : part === 'photo' && q.samples === 'refine' ? 'look' : 'photo', left = await limiter.take(who, kind), used = [kind];
    if (!left.ok) return left.why === 'count' ? json(502, { error: 'failed', fallback: 'search' }) : json(429, { error: 'limit', why: left.why, fallback: 'search' });
    try {
      const out = part === 'text' ? await text(q, still) : part === 'menu' ? await menu(q) : await photo(q, still, async () => { const ok = (await limiter.take(who, 'look')).ok; if (ok) used.push('look'); return ok; });
      return (await check()).ok ? json(200, out) : json(403, { error: 'no consent', fallback: 'search' }); // withdrawn while it was being read: the answer is dropped
    } catch (e) {
      if (notCharged(e)) for (const k of used) await limiter.giveBack(who, k);
      if (e.withdrawn) return json(403, { error: 'no consent', fallback: 'search' });
      if (e.bad) return json(400, { error: 'bad request' });
      const limited = e.status === 429 || e.status === 503;
      return limited ? json(503, { error: 'busy' }, { 'Retry-After': '10' }) : json(502, { error: 'failed' });
    }
  };
}
