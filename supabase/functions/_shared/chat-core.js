// Muhammad's server side, the one copy (27 Dec 2026, QK's AI scope): who may be answered, what the model is told, which model
// is asked, what is checked before a reply is saved. It runs in two places from this same file:
//   - Node:     tools/chat-assistant.mjs (POST /chat on the food server, and the recovery worker)
//   - Supabase: supabase/functions/chat/handler.js
// Settings and the network are handed in (makeChat), so there is no process.env, Buffer or other Node-only thing here.
// The rules themselves live in js/ (js/chatbot.js, js/muhammad-safety.js, js/supplements.js) and are shared with the phone.
import { familiar } from '../../../js/assist-i18n.js';
import { handoverBody, profileBrief, buildPrompt, readAnswer, shouldAnswer, DEFAULT_NAME, langOf, translatePrompt, isKnowledge, withSources, factsFor, asksWhy, preRoute, appFactsFor } from '../../../js/chatbot.js';
import { byId as programById } from '../../../js/programs.js';
import { guardReword, REWORD_SYSTEM } from '../../../js/summary-reword.js';
import { isAdult } from '../../../js/aigate.js';
import { doseGate, contextOf, chatGuard } from '../../../js/supplements.js';
import { isCrisis, isDistress } from '../../../js/muhammad-safety.js';
import { accessDecision } from './ai-access.js'; // the one server rule for who may be sent to an outside AI (25 Dec 2026)
import { routeFor, meter as sharedMeter, usageOf, makeClaims, runBounded, complexityOf } from './ai-policy.js';
import { dbCounts, makeLimiter, limitReply, namesCoach, notCharged } from './ai-limits.js';
import { callOnce, AiError, FORMATS, ANTHROPIC_VERSION, stopAfter } from './ai-call.js';

// ---------- the supplement-dose gate ----------
/** 20 Dec 2026 (QK's final decision, pre-launch brief §4): the shared supplement-dose gate for a server-side profile row.
 *  The server rarely holds the phone's "no conditions, no medicines" answer, so for most people this is "unconfirmed":
 *  the model is told not to give an amount, and any amount it gives anyway is taken out before posting. */
export function suppGateFor(profile = {}) {
  try { return doseGate(contextOf({ profile: { ...profile, ageBand: profile.ageBand ?? profile.age_band, healthConfirmedNone: profile.healthConfirmedNone ?? profile.health_confirmed_none } })); }
  catch { return { why: 'unknown', block: false, sentence: 'The app shows no supplement doses right now.', action: null }; }
}
/* ---------- The database (Supabase REST with the service key) ---------- */
export function supabaseDb(url, key, f = globalThis.fetch) {
  const base = url?.replace(/\/$/, ''), H = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const call = async (path, opt = {}) => {
    const r = await f(base + path, { ...opt, headers: { ...H, ...(opt.headers || {}) }, signal: AbortSignal.timeout(10e3) });
    if (!r.ok) throw new Error(`supabase ${r.status} ${path.split('?')[0]}`);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  return {
    ok: !!(base && key),
    ...dbCounts(base, key, f), // aiTake, aiGiveBack: how much AI this client has used (27 Dec 2026)
    history: id => call(`/rest/v1/chats?client_id=eq.${id}&order=created_at.desc&limit=30&select=id,sender,body,created_at,flagged`).then(r => (r || []).reverse()),
    profile: id => call(`/rest/v1/profiles?id=eq.${id}&select=*`).then(r => r?.[0] || null),
    coach: id => id ? call(`/rest/v1/profiles?id=eq.${id}&select=id,name,assistant`).then(r => r?.[0] || null) : null,
    paused: id => call(`/rest/v1/assistant_off?client_id=eq.${id}&select=client_id`).then(r => !!r?.length),
    // 25 Dec 2026 (Brief 01 2A): there is no examples() here any more. It read the coach's replies to ALL his clients
    // and gave them to the model as "style examples", so one client's details could reach another client's answer.
    // The tone now comes from fixed made-up lines (js/chatbot.js STYLE_EXAMPLES). tests/brief01-chat-isolation.test.mjs.
    // One answer per waiting message across every server instance: a row in chat_claims keyed by the message id
    // (supabase/migrations/20261225_chat_claims.sql, not yet run). true = this caller holds it. An expired, unfinished
    // claim can be taken over. If the table is not there yet the server says so once and uses its in-memory claims.
    claim: async (key, owner, ttlMs = 60e3) => {
      const now = new Date(), until = new Date(now.getTime() + ttlMs).toISOString();
      const ins = await call('/rest/v1/chat_claims', { method: 'POST', body: JSON.stringify({ message_id: String(key), owner, expires_at: until }), headers: { Prefer: 'resolution=ignore-duplicates,return=representation' } });
      if (ins?.length) return true;
      const took = await call(`/rest/v1/chat_claims?message_id=eq.${encodeURIComponent(key)}&done_at=is.null&expires_at=lt.${encodeURIComponent(now.toISOString())}`, { method: 'PATCH', body: JSON.stringify({ owner, expires_at: until }), headers: { Prefer: 'return=representation' } });
      return !!took?.length;
    },
    // Hand a lease back at once (the conversation lease): expired now, so the next server can take it over.
    claimRelease: (key, owner) => call(`/rest/v1/chat_claims?message_id=eq.${encodeURIComponent(key)}&owner=eq.${encodeURIComponent(owner)}&done_at=is.null`, { method: 'PATCH', body: JSON.stringify({ expires_at: new Date(0).toISOString() }), headers: { Prefer: 'return=minimal' } }),
    claimDone: key => call(`/rest/v1/chat_claims?message_id=eq.${encodeURIComponent(key)}`, { method: 'PATCH', body: JSON.stringify({ done_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } }),
    post: row => call('/rest/v1/chats', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } }),
    flag: (ids, reason) => call(`/rest/v1/chats?id=in.(${ids.join(',')})`, { method: 'PATCH', body: JSON.stringify({ flagged: reason }), headers: { Prefer: 'return=minimal' } }),
    waiting: sinceIso => call(`/rest/v1/chats?created_at=gte.${encodeURIComponent(sinceIso)}&order=created_at.desc&limit=2000&select=client_id,sender,created_at`),
  };
}

/* ---------- Who and what may be sent ---------- */
/** May this client's text go to a voice provider? Adults only, the same rule as the model (13 Dec 2026 review, mind.md
 *  M03: /chat-voice had no server-side age check). Unknown age or no profile → no. */
export async function voiceAllowed(clientId, { db, now = Date.now() } = {}) {
  // 25 Dec 2026 (Brief 01 2B): the reply text goes to a voice company, so the same recorded yes as AI replies is needed.
  try { return accessDecision(await db.profile(clientId), 'chat-voice', { now }).ok; } catch { return false; }
}
/* ---------- what may go to the AI company (14 Dec 2026 5/5 work, mind and support) ----------
   Apple App Review guideline 5.1.2(i): personal data may be shared with a third-party AI only after the app says so
   plainly and the person agrees. The model here runs at an outside company (Gemini, OpenAI or Anthropic), so:
   - consentRequired(): CHAT_AI_CONSENT=required makes the server refuse to call the model for a client whose profile
     has no recorded yes (profiles.ai_chat_ok = true). It is NOT the default yet, because the app has no screen that
     asks (js/app.js, not built): switching it on first would silence Muhammad for everyone. See
     docs/research/mind-support-audit-2026-12-14.md, "Online AI path".
   - forModel(): what the model is given is cut down whatever the consent: no "rough days" count (mood), nothing about
     the cycle (profileBrief never reads it), and any earlier message that was a crisis or distress message is replaced
     by a placeholder, so a disclosure of self-harm is never sent to an AI company. */
// 25 Dec 2026 (Brief 01 2B): a recorded yes is ALWAYS needed now, whether or not CHAT_AI_CONSENT is set. The app has had
// its consent screen since 14 Dec (js/chatui.js aiChatOk) and the column defaults to false, so the old reason for an
// off-by-default switch is gone. There is deliberately no setting that turns the check off.
export const consentRequired = () => true;
export const aiConsented = p => p?.ai_chat_ok === true;
// A recorded no (profiles.ai_chat_ok = false) is honoured whatever CHAT_AI_CONSENT says: the app asks now
// (js/chatui.js aiChatOk), so a message waiting on the server after she said no is never given to the model
// (23 Dec 2026, acceptance journey 12). Only "never asked" (null) still depends on the setting.
export const aiRefused = p => p?.ai_chat_ok === false;
export const PRIVATE_LINE = '[a private message, not shared with the AI]';
export function forModel(profile, history) {
  const p = { ...profile }; if (p.care && typeof p.care === 'object') { p.care = { ...p.care }; delete p.care.rough; }
  for (const k of ['cycle', 'cycle_log', 'mood', 'moods', 'journal', 'mind', 'email', 'phone']) delete p[k];
  const h = (history || []).map(m => (m.sender === 'client' && (isCrisis(m.body) || isDistress(m.body))) || /^(Feeling unsafe|May be struggling)$/.test(m.flagged || '') ? { ...m, body: PRIVATE_LINE } : m);
  return { profile: p, history: h };
}

/** A last look at what the model wrote, before it is posted (our judgement; a net, not a guarantee: the prompt rules
 *  and the pre-routing come first). Returns a reason to hand over to the coach instead, or null. */
export function replyGuard(reply) {
  const r = String(reply || '');
  if (/<\/?[a-z][^>]*>|```/i.test(r)) return 'AI reply was not plain text';
  if (/\byou (?:have|probably have|likely have|might have|may have|are suffering from) (?:pcos|pmos|diabetes|depression|an anxiety disorder|a thyroid|hypothyroid\w*|anaemia|anemia|adhd|an eating disorder|bipolar)\b/i.test(r)) return 'AI reply sounded like a diagnosis';
  if (/\b\d+\s?mg\b[^.]{0,25}\biron\b|\biron\b[^.]{0,40}\b\d+\s?mg\b/i.test(r)) return 'AI reply gave an iron dose';
  if (/\b(?:tren\w*|anavar|dianabol|clenbuterol|sarms?)\b[^.]{0,60}\b\d+\s?(?:mg|mcg|ml)\b/i.test(r)) return 'AI reply dosed a banned drug';
  return null;
}

/* ---------- The model (text in, JSON text out) ---------- */
/** Gemini search grounding → [{ title, url }]. */
export const geminiSources = j => (j?.candidates?.[0]?.groundingMetadata?.groundingChunks || []).map(c => c.web && { title: c.web.title, url: c.web.uri }).filter(Boolean);
/** Claude web search → [{ title, url }]: the pages it cited first, then the other results. */
export function claudeSources(content = []) {
  const cited = content.flatMap(c => (c.type === 'text' ? c.citations || [] : [])).filter(c => c.url).map(c => ({ title: c.title, url: c.url }));
  const found = content.filter(c => c.type === 'web_search_tool_result' && Array.isArray(c.content)).flatMap(c => c.content).filter(r => r.type === 'web_search_result' && r.url).map(r => ({ title: r.title, url: r.url }));
  return [...cited, ...found];
}
export const SETTLE_DEFAULT = 800, MOVED_RETRIES = 2; // [J] re-answers in one call before the recovery worker takes over
const MOCK = { research: '{"reply":"Creatine monohydrate has strong evidence for strength and muscle with training. The research used 3 to 5 g a day, any time. It can add a little water weight. Not for anyone with kidney disease unless their doctor agrees.","handover":false}', protein: '{"reply":"Add 2 eggs at breakfast and a katori of daal at lunch. Easy 25 g more protein.","handover":false}', other: '{"reply":"Got it. Keep logging every meal this week and we\'ll see the full picture at your check-in.","handover":false}' };

/**
 * One server's chat. env(name) → setting; fetch: the network (fakes in tests); meter: usage counts.
 * Everything that remembers anything (claims, "already answering") belongs to the instance, so two servers never share it.
 */
export function makeChat({ env = () => undefined, fetch = (...a) => globalThis.fetch(...a), meter = sharedMeter, warn = console.warn } = {}) {
  // FOOD_AI=mock with no CHAT_AI keeps meaning "practice mode for the whole server": canned replies, no network.
  const get = k => (k === 'CHAT_AI' && !env('CHAT_AI') && env('FOOD_AI') === 'mock' ? 'mock' : env(k)), num = (k, d) => +get(k) || d;
  const route = f => routeFor(f, get);
  const ROUTE = route('chat');
  // The whole answer, model included, must finish inside this or the person gets the honest human fallback [J]: 20 s is
  // the chat timeout plus one retry, and still inside the app's own 45 s "no reply yet" note. A complex question gets 28 s.
  const CHAT_DEADLINE = num('CHAT_DEADLINE_MS', 20e3), COMPLEX_DEADLINE = Math.max(CHAT_DEADLINE, num('CHAT_COMPLEX_DEADLINE_MS', 28e3));
  const SEARCH_TIMEOUT = num('CHAT_SEARCH_TIMEOUT_MS', 40e3), SEARCH_MAX = Math.min(3, num('CHAT_SEARCH_MAX', 1));
  /** Web search is a paid extra. Ordinary chat uses none: it is off unless the owner sets CHAT_SEARCH=on (27 Dec 2026; it was on by default). */
  const canSearch = () => String(get('CHAT_SEARCH') || '').toLowerCase() === 'on' && ['gemini', 'anthropic', 'mock'].includes(ROUTE.provider);
  const usesGemini = () => ROUTE.provider === 'gemini';
  const count = (r, task, extra) => meter.record({ feature: task, provider: r.provider, model: r.model, calls: 1, ...extra });
  /**
   * Ask the model for one task ('chat', 'chat-complex', 'chat-translate' or 'report-reword'). One request; a busy or
   * unreadable answer may be asked once more, and only after stillOk() says the person still agrees.
   * Returns { text, sources, model, provider } or throws an AiError.
   */
  async function think(prompt, { task = 'chat', search = false, format = 'reply', signal = null, stillOk = async () => true } = {}) {
    const main = route(task); if (!main.ok) throw new AiError('blocked', main.why);
    if (main.provider === 'mock') return { text: search ? MOCK.research : /protein/i.test(prompt.user) ? MOCK.protein : MOCK.other, sources: search ? [{ title: 'ISSN position stand: creatine', url: 'https://example.org/creatine' }] : [], model: 'mock', provider: 'mock' };
    const t0 = Date.now(), ask = r => (search ? searched(r, prompt, signal) : callOnce(r, { ...prompt, format: FORMATS[format] }, { get, fetch, signal }));
    for (let i = 0; ; i++) {
      const r = i && main.fallback ? { ...main, model: main.fallback } : main;
      try { const out = await ask(r); count(r, task, { retries: i, totalMs: Date.now() - t0, ...out.usage }); return { text: out.text, sources: out.sources || [], model: r.model, provider: r.provider }; }
      catch (e) {
        if (e.code !== 'blocked' && e.code !== 'cancelled') count(r, task, { failed: 1, retries: i, ...(e.usage || {}) }); // a failed call can still be billed, so its counts are kept
        const again = i === 0 && !signal?.aborted && (e.retry || (e.code === 'timeout' && main.fallback)) && !(e.retryAfter > 3);
        if (!again) throw e;
        await new Promise(res => setTimeout(res, e.retryAfter ? e.retryAfter * 1000 : 300));
        if (signal?.aborted || !(await stillOk())) throw new AiError('cancelled', 'no longer allowed');
      }
    }
  }
  /** Only with CHAT_SEARCH=on: the model's own web search, paid per search. */
  async function searched(r, { system, user }, signal) {
    const post = async (url, headers, body) => { const x = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: stopAfter(SEARCH_TIMEOUT, signal) }); if (!x.ok) throw new AiError('http', `${r.provider} ${x.status}`, { status: x.status, retry: x.status === 429 || x.status >= 500 }); return x.json(); };
    if (r.provider === 'gemini') { const j = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(r.model)}:generateContent`, { 'x-goog-api-key': get('GEMINI_API_KEY') }, { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0.3, maxOutputTokens: 1200 } });
      return { text: j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '', sources: geminiSources(j), usage: usageOf('gemini', j) }; }
    const messages = [{ role: 'user', content: user }], usage = { tokensIn: 0, tokensOut: 0, cacheRead: 0, cacheWrite: 0 }; let content = [];
    for (let turn = 0; turn < 3; turn++) { // a long turn can pause; carry on with it
      const j = await post('https://api.anthropic.com/v1/messages', { 'x-api-key': get('ANTHROPIC_API_KEY'), 'anthropic-version': ANTHROPIC_VERSION }, { model: r.model, system, max_tokens: 4000, messages, tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: SEARCH_MAX }], output_config: { effort: r.effort } });
      const u = usageOf('anthropic', j); for (const k in usage) usage[k] += u[k]; content = [...content, ...(j.content || [])];
      if (j.stop_reason === 'refusal') throw new AiError('refusal', 'anthropic refusal', { usage }); if (j.stop_reason === 'max_tokens') throw new AiError('truncated', 'anthropic truncated', { usage });
      if (j.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: j.content });
    }
    return { text: content.map(c => (c.type === 'text' ? c.text : '')).join(''), sources: claudeSources(content), usage };
  }

  /* ---------- Coach dashboard: reword a weekly summary (optional, the coach turns it on) ---------- */
  /** The same guard as the dashboard runs here first, so a reply that drops a line or changes a fact never leaves the server. */
  async function rewordSummary(lines, { ai = null, stillOk } = {}) {
    const src = (Array.isArray(lines) ? lines : []).slice(0, 20).map(l => String(l).slice(0, 300));
    if (!src.length) throw new Error('bad request');
    if (!ai && route('report-reword').provider === 'mock') return { lines: src };
    const prompt = { system: REWORD_SYSTEM, user: JSON.stringify({ lines: src }) }, out = ai ? await ai(prompt) : await think(prompt, { task: 'report-reword', format: 'lines', stillOk });
    let reply = null;
    try { reply = JSON.parse(String(out?.text ?? out).replace(/^\s*```(?:json)?|```\s*$/g, '').trim()); } catch { throw new Error('reply was not JSON'); }
    const g = guardReword(src, reply);
    if (!g.ok) throw new Error('reword rejected: ' + g.reason);
    return { lines: g.lines };
  }
  /** A coach's request to reword one client's lines: the client must be theirs, a known adult, and have said yes to AI
   *  replies (27 Dec 2026: before this the server only checked that somebody was signed in). { ok, status, lines? } */
  async function rewordFor(coachId, clientId, lines, { db, now = Date.now(), ai = null } = {}) {
    if (!/^[\w-]{1,64}$/.test(String(clientId || '')) || !Array.isArray(lines) || !lines.length) return { ok: false, status: 400, why: 'bad request' };
    const may = async () => { const p = await db.profile(clientId); return !!p && String(p.id) === String(clientId) && !!p.coach_id && String(p.coach_id) === String(coachId) && accessDecision(p, 'report-reword', { now }).ok; };
    if (!(await may())) { meter.record({ feature: 'report-reword', refused: 1 }); return { ok: false, status: 403, why: 'not allowed' }; }
    if (!ai && !route('report-reword').ok) return { ok: false, status: 501, why: 'off' };
    const out = await rewordSummary(lines, { ai, stillOk: may });
    if (!(await may())) return { ok: false, status: 403, why: 'not allowed' }; // the yes was withdrawn while it was being written
    return { ok: true, status: 200, lines: out.lines };
  }

  const database = () => supabaseDb(get('SUPABASE_URL'), get('SUPABASE_SERVICE_ROLE_KEY'), fetch);
  const busy = new Set(); // one answer per client at a time (a client often sends two messages quickly)
  // In-memory claims are kept per database handle, so two servers' claims (and two tests' fake databases) never mix.
  const claimSets = new WeakMap(); let claimWarned = false;
  const claimsOf = db => { let c = claimSets.get(db); if (!c) { c = makeClaims(); claimSets.set(db, c); } return c; };
  /** One holder per waiting message: the database claim when the table is there, the in-memory one otherwise (and always, as a first check). */
  async function claimFor(db, key, owner, ttlMs) {
    const localClaims = claimsOf(db);
    if (!localClaims.claim(key, owner, ttlMs)) return false;
    if (typeof db.claim !== 'function') return true;
    try { const ok = await db.claim(key, owner, ttlMs); if (!ok) localClaims.release(key); return ok; }
    catch (e) { if (!claimWarned) { claimWarned = true; warn('chat_claims not available (' + e.message + '): using in-memory claims on this instance only'); } return true; }
  }
  const OWNER = globalThis.crypto.randomUUID();
  /** Reject after ms, and tell the caller's AbortSignal users to stop. */
  const within = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(Object.assign(new Error('deadline'), { name: 'TimeoutError', deadline: true })), ms); Promise.resolve(p).then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
  // 25 Dec 2026 (Brief 01 section 5, found by tests/brief01-chat-load.test.mjs): the claim on a MESSAGE did not stop two
  // servers thinking about the same CONVERSATION when the person wrote again mid-answer (a new message id, so a new
  // claim). Both paid for a model call and one was thrown away. Now one server holds a short lease on the conversation
  // while it answers; if the person writes again meanwhile it waits for them to stop, then answers everything together.
  const SETTLE_MS = Math.max(0, num('CHAT_SETTLE_MS', SETTLE_DEFAULT));        // [J] quiet time after the newest message before a re-answer; only used when the conversation moved on mid-answer, never on a first answer
  const SETTLE_CAP_MS = Math.max(SETTLE_MS, num('CHAT_SETTLE_CAP_MS', 4000)); // [J] longest wait for someone who keeps typing
  async function settle(db, clientId, clock) {
    const t0 = clock();
    for (;;) {
      const h = await db.history(clientId).catch(() => []), last = h[h.length - 1], age = last ? clock() - Date.parse(last.created_at) : Infinity;
      if (!(age < SETTLE_MS) || clock() - t0 >= SETTLE_CAP_MS) return;
      await new Promise(r => setTimeout(r, Math.max(20, Math.min(SETTLE_MS - age + 20, 500))));
    }
  }
  async function answer(clientId, opts = {}) {
    const { db = database(), deadlineMs = COMPLEX_DEADLINE, clock = () => Date.now() } = opts;
    if (!/^[\w-]{1,64}$/.test(String(clientId))) return { posted: false, why: 'bad id' }; // goes into a query: letters, digits, - and _ only
    if (busy.has(clientId)) return { posted: false, why: 'already answering' };
    busy.add(clientId);
    // The lease outlives the slowest answer (a searched one, re-answered) and is handed back the moment this call ends.
    // A database without claimRelease keeps the lease on this instance only, so a finished call can never block the next.
    const lease = `conv:${clientId}`, shared = typeof db.claim === 'function' && typeof db.claimRelease === 'function';
    let held = false;
    try {
      held = shared ? await claimFor(db, lease, OWNER, (MOVED_RETRIES + 1) * (Math.max(deadlineMs, canSearch() ? SEARCH_TIMEOUT + 2e3 : 0) + SETTLE_CAP_MS) + 15e3) : claimsOf(db).claim(lease, OWNER, 10 * 60e3);
      if (!held) return { posted: false, why: 'claimed elsewhere' };
      for (let tries = 0; ; tries++) {
        const r = await answerOnce(clientId, { ...opts, db });
        if (r.why !== 'conversation moved on' || tries >= MOVED_RETRIES) return r;
        await settle(db, clientId, clock);
      }
    } finally {
      busy.delete(clientId);
      if (held) { claimsOf(db).release(lease); if (shared) db.claimRelease(lease, OWNER).catch(() => {}); }
    }
  }
  async function answerOnce(clientId, { db, ai = null, now = Date.now(), searchOn = canSearch(), deadlineMs = null, clock = () => Date.now() } = {}) {
    const t0 = clock(), localClaims = claimsOf(db); let claimKey = null, finished = false;
    try {
      // The three reads do not depend on each other: asked together (25 Dec 2026; they ran one after another).
      const [history, profile, paused] = await Promise.all([db.history(clientId), db.profile(clientId), db.paused(clientId)]);
      if (!profile) return { posted: false, why: 'no profile' };
      if (String(profile.id ?? clientId) !== String(clientId)) return { posted: false, why: 'profile is not this client' };
      const coach = await db.coach(profile.coach_id); if (!coach) return { posted: false, why: 'no coach' };
      const cfg = coach.assistant || {}, name = String(cfg.name || DEFAULT_NAME).slice(0, 30), coachName = String(coach.name || 'QK').split(' ')[0] || 'QK';
      const go = shouldAnswer(history.filter(m => m.client_id == null || String(m.client_id) === String(clientId)), { now, on: cfg.on !== false, paused });
      if (!go.answer) return { posted: false, why: go.why };
      // One answer per waiting message, whoever gets there first: the immediate call, the recovery sweep, or another server.
      claimKey = `${clientId}:${go.pending[go.pending.length - 1].id}`;
      if (!(await claimFor(db, claimKey, OWNER, (deadlineMs ?? COMPLEX_DEADLINE) + 15e3))) { claimKey = null; return { posted: false, why: 'claimed elsewhere' }; }
      const text = go.pending.map(m => m.body).join('\n');
      // 1. The rules first: some messages are QK's alone, whatever the model would say; some get a fixed safety answer
      //    (steroids, iron, megadoses, "do I have PCOS?", under-18 cutting…) that QK may also see (js/muhammad-safety.js).
      const pre = preRoute(text, { age: profile.age, coachName, country: profile.help?.country || profile.country }); // same country as the phone (13 Dec 2026 review)
      let reason = pre.reason || null, reply = pre.reply || null;
      const flagWhy = pre.reply ? pre.flag : null;
      // Under 18 or age unknown: no model at all, whichever provider is set up (not even to translate the handover).
      // The owner's policy is adults only for any AI provider, not only Gemini (13 Dec 2026 review, mind.md M03): the
      // provider flag no longer opens a path for minors. `gemini` is kept in the signature for callers and tests.
      // 25 Dec 2026 (Brief 01 2B): one server rule decides (supabase/functions/_shared/ai-access.js): known adult AND a
      // recorded yes. Missing age, never asked, refused and withdrawn all mean no model; QK replies himself.
      const gate = accessDecision(profile, 'chat', { now });
      const noAI = gate.why === 'age' || !isAdult({ age: profile.age, ageBand: profile.ageBand ?? profile.age_band }, now);
      if (!reason && !reply && noAI) reason = 'Under 18 or age not set: QK replies himself';
      const noConsent = !gate.ok && !noAI;
      if (!reason && !reply && noConsent) reason = 'Has not agreed to AI replies: QK replies himself';
      // No provider routed for chat (tools/ai-policy.mjs): the honest human fallback, never another company's key.
      if (!reason && !reply && !ai && !ROUTE.ok) reason = 'AI replies are not set up: QK replies himself';
      // 2. Otherwise ask the model, which can also hand over. It gets the parts of the app this message is about.
      let usedModel = false, limited = null;
      // 27 Dec 2026 (QK's monthly limit): one is taken from the client's allowance just before anything is sent. Everything above
      // (safety, handovers) and the phone's own answers cost nothing and are never counted. Practice mode is not counted either.
      const limiter = typeof db.aiTake === 'function' && (ai || ROUTE.provider !== 'mock') ? makeLimiter({ env: get, counts: db, warn }) : null, taken = [];
      const take = async kind => { if (!limiter) return { ok: true }; const t = await limiter.take(clientId, kind); if (t.ok) taken.push(kind); return t; };
      if (!reason && !reply) {
        const t = await take('chat');
        if (!t.ok && t.why === 'count') reason = 'AI use could not be counted: QK replies himself';
        else if (!t.ok && namesCoach(text, coachName)) reason = 'Asked for QK';
        else if (!t.ok) { limited = t.why; reply = limitReply(langOf(text), t.why, coachName); }
      }
      if (!reason && !reply) {
        // A knowledge question (supplements, trends, research) gets the evidence rules, and a live search when the AI can.
        // "Why?" questions about the app's own rules get those rules and their sources as grounding (js/knowledge.js).
        const facts = factsFor(text), research = isKnowledge(text) || (asksWhy(text) && !!facts), search = research && searchOn;
        // Routine or complex is decided here by counting, before anything is sent, and only the fixed code is recorded. With no
        // complex route named the routine model answers. Exactly one of the two is ever asked.
        const c = complexityOf(text), complexOn = c.complex && !search && route('chat-complex').ok && (await take('complex')).ok, task = complexOn ? 'chat-complex' : 'chat';
        meter.reason?.(c.complex && !complexOn ? 'complex-route-off' : c.reason);
        const limit = deadlineMs ?? (complexOn ? COMPLEX_DEADLINE : CHAT_DEADLINE), stop = new AbortController();
        const stillOk = async () => { try { const [p, off] = await Promise.all([db.profile(clientId), db.paused(clientId)]); return accessDecision(p, 'chat', { now }).ok && !off; } catch { return false; } };
        const safe = forModel(profile, history);
        const prompt = buildPrompt({ assistantName: name, coachName, style: cfg.style, brief: profileBrief(safe.profile, { programName: id => programById(id)?.name }), history: safe.history, research, search, facts, familiar: familiar({ age: profile?.age, sex: profile?.sex }), appKnowledge: appFactsFor(text), minor: !isAdult({ age: profile.age }, now), suppGate: suppGateFor(profile) });
        usedModel = true;
        // One request, with an overall limit. Nothing the model writes is shown until it has been read and checked below:
        // no partial text is ever streamed to the phone.
        let out = null;
        try { out = await within((ai || think)(prompt, { task, search, format: research ? 'research' : 'reply', signal: stop.signal, stillOk, complex: complexOn, feature: 'chat' }), search ? Math.max(limit, SEARCH_TIMEOUT + 2e3) : limit); }
        catch (e) {
          if (notCharged(e)) await Promise.all(taken.splice(0).map(k => limiter.giveBack(clientId, k)));
          stop.abort(); // nothing is left running after the answer has been given up on
          if (e?.code === 'cancelled') reason = 'No longer allowed to use AI replies: QK replies himself';
          else if (['refusal', 'truncated', 'schema', 'malformed'].includes(e?.code)) reason = 'The AI gave no usable answer: QK replies himself';
          else if (e?.deadline || e?.name === 'TimeoutError' || / (429|5\d\d)$/.test(String(e?.message))) reason = 'The AI did not answer in time: QK replies himself';
          else throw e;
        }
        if (!reason) {
          const a = readAnswer(typeof out === 'string' ? out : out?.text, { research });
          if (!a) { localClaims.release(claimKey); claimKey = null; return { posted: false, why: 'no usable answer' }; }
          const bad = a.handover ? null : replyGuard(a.reply);
          if (a.handover) reason = a.reason || 'Asked for QK'; else if (bad) reason = bad; else reply = withSources(a.reply, typeof out === 'string' ? [] : out?.sources);
        }
      }
      // The client may have written again, QK may have replied or paused Muhammad, or the person may have withdrawn
      // their yes while we were thinking: everything is read again before anything is posted (25 Dec 2026).
      const [latest, profileNow, pausedNow] = await Promise.all([db.history(clientId), usedModel ? db.profile(clientId) : profile, db.paused(clientId)]);
      const lastNow = latest[latest.length - 1];
      if (!lastNow || lastNow.sender !== 'client' || lastNow.id !== go.pending[go.pending.length - 1].id) { localClaims.release(claimKey); claimKey = null; return { posted: false, why: 'conversation moved on' }; }
      if (pausedNow && !paused) { localClaims.release(claimKey); claimKey = null; return { posted: false, why: 'paused while answering' }; }
      if (usedModel && reply && !accessDecision(profileNow, 'chat', { now }).ok) { reply = null; reason = 'Withdrew AI replies while this was being written: QK replies himself'; } // the model's words are dropped, not posted
      if (reason) {
        await db.flag(go.pending.map(m => m.id), reason);
        let body = reason === pre.reason && pre.reply ? pre.reply : handoverBody(text, reason, coachName, { country: profile.help?.country || profile.country }); // the phone's own full reply when there is one: this kept only the short line (31 Dec 2026)
        // A language we have no fixed words for (Pashto, Hindi, Punjabi…): the model translates; English if it can't.
        if (langOf(text) === 'other' && !noAI && !noConsent && !/^No longer allowed/.test(reason) && accessDecision(await db.profile(clientId), 'chat-translate', { now }).ok && (ai || route('chat-translate').ok) && (await take('translate')).ok) {
          const t = await within((ai || think)(translatePrompt(body, text), { task: 'chat-translate', format: 'translation', feature: 'chat-translate' }), CHAT_DEADLINE).catch(() => null);
          const words = readAnswer(typeof t === 'string' ? t : t?.text)?.reply; // checked again before it is saved: the yes may have gone while it was being written
          if (words && !replyGuard(words) && accessDecision(await db.profile(clientId), 'chat-translate', { now }).ok) body = words;
        }
        await db.post({ client_id: clientId, coach_id: coach.id, sender: 'assistant', body });
        finished = true; meter.record({ feature: 'chat-answer', provider: 'local', localAnswers: usedModel ? 0 : 1, totalMs: clock() - t0 });
        return { posted: true, kind: 'handover', why: reason, body };
      }
      if (flagWhy) await db.flag(go.pending.map(m => m.id), flagWhy); // a fixed safety answer QK should also see
      reply = chatGuard(reply, suppGateFor(profile)).body; // no dose in a posted reply while eligibility is incomplete (20 Dec 2026)
      await db.post({ client_id: clientId, coach_id: coach.id, sender: 'assistant', body: reply });
      finished = true; meter.record({ feature: 'chat-answer', provider: 'local', localAnswers: usedModel ? 0 : 1, totalMs: clock() - t0 });
      return { posted: true, kind: pre.reply ? 'safety' : limited ? 'limit' : 'reply', body: reply };
    } catch (e) { if (claimKey) { localClaims.release(claimKey); claimKey = null; } throw e; } // a failed try frees the message for the recovery worker
    finally {
      if (claimKey && finished) { localClaims.done(claimKey); if (typeof db.claimDone === 'function') db.claimDone(claimKey).catch(() => {}); }
    }
  }

  /** Answer every conversation whose latest message is the client's (last 6 hours). */
  // 25 Dec 2026 (Brief 01 section 5): the sweep is the RECOVERY path (the app asks POST /chat the moment a message is
  // sent). It used to answer clients one after another, so twelve people waiting on a 100 ms model took 1.2 s and one slow
  // answer held everyone behind it. Now up to SWEEP_LIMIT conversations are answered at once [J: 6, well under a provider's
  // per-minute limits for one coach's clients]; one conversation is never answered twice at the same time (the claim and
  // the per-client lock), the longest-waiting person goes first, and a failure in one never stops the others.
  const SWEEP_LIMIT = Math.max(1, Math.min(32, num('CHAT_SWEEP_CONCURRENCY', 6)));
  async function sweep({ db = database(), ai = null, now = Date.now(), limit = SWEEP_LIMIT, sequential = false } = {}) {
    const rows = await db.waiting(new Date(now - 6 * 3600e3).toISOString()) || [];
    const latest = new Map(); for (const r of rows) if (!latest.has(r.client_id)) latest.set(r.client_id, r); // newest first
    const due = [...latest].filter(([, r]) => r.sender === 'client').sort((a, b) => String(a[1].created_at).localeCompare(String(b[1].created_at))).map(([id]) => id); // waited longest first
    const one = id => answer(id, { db, ai, now }).then(r => ({ id, ...r }), e => ({ id, posted: false, why: e.message }));
    if (sequential) { const out = []; for (const id of due) out.push(await one(id)); return out; } // the old behaviour, kept for the before/after timing test
    return runBounded(due, one, { limit, keyOf: id => id });
  }
  return { answer, sweep, think, rewordSummary, rewordFor, canSearch, usesGemini, route, ROUTE, SETTLE_MS, SETTLE_CAP_MS, SWEEP_LIMIT, database };
}
/** The recovery worker's wait between passes: short while there is work, backing off to a minute when it is quiet, with a little jitter so two instances do not move in step. */
export function nextSweepDelay(prevMs, found, { min = 3e3, max = 60e3, rand = Math.random } = {}) { const base = found ? min : Math.min(max, Math.max(min, (prevMs || min) * 2)); return Math.round(base * (0.85 + 0.3 * rand())); }
