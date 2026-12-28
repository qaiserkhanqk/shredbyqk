// Recipes shared to QK's Instagram inbox: the Edge Function around _shared/igshare.js (QK brief 02, 25 Dec 2026).
//
// STATUS: NOT DEPLOYED and NOT CONNECTED. This function has never run on Supabase and has never received a delivery
// from Meta. It answers 404 unless IG_SHARE_ENABLED=1 is set in the function's secrets. The intake logic is covered
// by tests with locally signed fixtures; the database store below (restStore) has NOT been run against a database
// on this machine (no Postgres here) and is marked unverified in docs/brief-02/FOUNDER-REPORT.md.
//
//   GET  /functions/v1/ig-webhook                 Meta's one-time subscription check (hub.challenge)
//   POST /functions/v1/ig-webhook                 Meta's deliveries (X-Hub-Signature-256 over the raw body)
//   POST /functions/v1/ig-webhook/pair/start      signed-in app → { code, expiresAt, inbox }
//   POST /functions/v1/ig-webhook/pair/status     → { state, hint }
//   POST /functions/v1/ig-webhook/pair/confirm    { yes }
//   POST /functions/v1/ig-webhook/consent         { ai }
//   POST /functions/v1/ig-webhook/list            { since } → the caller's own shares
//   POST /functions/v1/ig-webhook/remove          { sid }
//   POST /functions/v1/ig-webhook/disconnect      { deleteShares }
//   POST /functions/v1/ig-webhook/export          → everything held for the caller
//   POST /functions/v1/ig-webhook/capability      { market } → what is really available
//   POST /functions/v1/ig-webhook/work            the worker (x-worker-key), also kicked after each delivery
//
// Secrets (names only; values never go in code): IG_SHARE_ENABLED, IG_VERIFY_TOKEN, IG_APP_SECRET,
// IG_APP_SECRET_PREVIOUS, IG_ACCOUNT_ID, IG_PEPPER, IG_INBOX, IG_WORKER_KEY, IG_AI_READER, IG_TRANSFER_MARKETS,
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY (only if IG_AI_READER=1).
import { routeFor } from '../_shared/ai-policy.js';
import { makeIntake, memStore } from '../_shared/igshare.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'content-type': 'application/json' } });

/* camelCase rows in the code ↔ snake_case columns in the database */
const snake = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k.replace(/[A-Z]/g, c => '_' + c.toLowerCase()), v]));
const camel = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v]));
const q = v => encodeURIComponent(String(v));

/**
 * The same interface as memStore(), kept in Postgres through Supabase's REST API with the service-role key (which
 * only this function holds). UNVERIFIED: written against supabase/migrations/20261225_ig_recipes.sql, never run.
 */
export function restStore({ url, key, fetch = globalThis.fetch }) {
  const base = `${String(url).replace(/\/$/, '')}/rest/v1`, H = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  async function call(method, path, body, prefer) {
    const r = await fetch(`${base}/${path}`, { method, headers: { ...H, ...(prefer ? { prefer } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) { const e = new Error(`store ${r.status}`); e.status = r.status; throw e; }
    const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  const rows = async (path) => ((await call('GET', path)) || []).map(camel);
  const upsert = async (table, row, on) => camel(((await call('POST', `${table}?on_conflict=${on}`, snake(row), 'resolution=merge-duplicates,return=representation')) || [])[0]);
  const live = 'state=in.(pending,connected,collision)';
  return {
    async firstDelivery(k, at) { try { await call('POST', 'ig_deliveries', { key: k, at_ms: at }); return true; } catch (e) { if (e.status === 409) return false; throw e; } },
    async hit(bucket, windowMs, now) { await call('POST', 'ig_hits', { bucket, at_ms: now }); return (await rows(`ig_hits?select=at_ms&bucket=eq.${q(bucket)}&at_ms=gt.${now - windowMs}`)).length; },
    async putPair(row) { await upsert('ig_pairs', row, 'code_hash'); },
    async takePair(codeHash, now) { const got = await call('PATCH', `ig_pairs?code_hash=eq.${q(codeHash)}&used_at=is.null&expires_at=gt.${now}`, { used_at: now }, 'return=representation'); return got?.[0] ? camel(got[0]) : null; },
    async pairOf(uid, now) { return (await rows(`ig_pairs?uid=eq.${q(uid)}&used_at=is.null&expires_at=gt.${now}&order=expires_at.desc&limit=1`))[0] || null; },
    async dropPairs(uid) { await call('DELETE', `ig_pairs?uid=eq.${q(uid)}`); },
    async linkBySender(senderHash) { return (await rows(`ig_links?sender_hash=eq.${q(senderHash)}&${live}&limit=1`))[0] || null; },
    async linksOf(uid) { return rows(`ig_links?uid=eq.${q(uid)}&${live}`); },
    async putLink(row) { return row.id ? upsert('ig_links', row, 'id') : camel((await call('POST', 'ig_links', snake(row), 'return=representation'))[0]); },
    async shareByKey(owner, mediaKey) { return (await rows(`ig_shares?owner=eq.${q(owner)}&media_key=eq.${q(mediaKey)}&order=ver.desc&limit=1`))[0] || null; },
    async shareByMid(owner, mid) { return rows(`ig_shares?owner=eq.${q(owner)}&mid=eq.${q(mid)}`); },
    async putShare(row) { return row.sid ? upsert('ig_shares', row, 'sid') : camel((await call('POST', 'ig_shares', snake(row), 'return=representation'))[0]); },
    async shareOf(owner, sid) { return (await rows(`ig_shares?owner=eq.${q(owner)}&sid=eq.${q(sid)}&limit=1`))[0] || null; },
    async sharesOf(owner, since = 0) { return rows(`ig_shares?owner=eq.${q(owner)}&updated_at=gt.${since}&order=updated_at.asc&limit=1000`); },
    async deleteShares(owner) { const gone = await call('DELETE', `ig_shares?owner=eq.${q(owner)}`, undefined, 'return=representation'); return gone?.length || 0; }, // jobs go with them (cascade)
    async enqueue(job) { return camel((await call('POST', 'ig_jobs', snake({ attempts: 0, state: 'queued', ...job }), 'return=representation'))[0]); },
    async claim(n, now) { return ((await call('POST', 'rpc/ig_claim_jobs', { p_n: n, p_now: now })) || []).map(camel); },   // FOR UPDATE SKIP LOCKED in the database
    async putJob(j) { await upsert('ig_jobs', j, 'jid'); },
    async jobsOf(owner) { return rows(`ig_jobs?owner=eq.${q(owner)}`); },
    async cancelJobs(owner, state) { const got = await call('PATCH', `ig_jobs?owner=eq.${q(owner)}&state=in.(queued,working)`, { state }, 'return=representation'); return got?.length || 0; },
  };
}

/** The optional AI reader. Called only when the words alone were not enough AND the owner allowed it AND it is on.
 *  It is sent the caption and nothing else: no name, no account id, no health information. Never called in tests. */
export function geminiReader({ env, fetch = globalThis.fetch }) {
  const route = routeFor('recipe-text', env), model = route.model; // the one routing policy: this exact model, for this job only
  return async (reqm) => {
    if (!route.ok) throw new Error('reader is off');
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `${reqm.system}\nSchema: ${JSON.stringify(reqm.schema)}` }, { text: reqm.user }] }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: reqm.maxOutputTokens } }),
      ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(20000) } : {}),
    });
    if (!r.ok) throw new Error('reader unavailable');
    const text = (await r.json())?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
    return text ? JSON.parse(text) : null;
  };
}

/** env(name) → value. store/model/defer can be handed in (tests, local work). Returns (Request) → Promise<Response>. */
export function makeHandler({ env, fetch = globalThis.fetch, now = () => Date.now(), store = null, model = null, defer = p => { p.catch(() => {}); } }) {
  const on = env('IG_SHARE_ENABLED') === '1';
  const supa = (env('SUPABASE_URL') || '').replace(/\/$/, '');
  let publishable = env('SUPABASE_ANON_KEY') || '';
  try { publishable = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default || publishable; } catch {}
  const st = store || (supa && env('SUPABASE_SERVICE_ROLE_KEY') ? restStore({ url: supa, key: env('SUPABASE_SERVICE_ROLE_KEY'), fetch }) : memStore());
  const aiOn = routeFor('recipe-text', env).ok;
  const intake = makeIntake({ store: st, now, model: model || (aiOn ? geminiReader({ env, fetch }) : null), cfg: {
    enabled: on, verifyToken: env('IG_VERIFY_TOKEN'), appSecrets: [env('IG_APP_SECRET'), env('IG_APP_SECRET_PREVIOUS')].filter(Boolean), accountId: env('IG_ACCOUNT_ID'),
    pepper: env('IG_PEPPER') || '', inbox: env('IG_INBOX') || null, ai: { enabled: aiOn || !!model },
    // Old saves by Meta's transfer: a market is listed here only after Meta has approved it for that market.
    transfer: { approved: !!env('IG_TRANSFER_MARKETS'), markets: (env('IG_TRANSFER_MARKETS') || '').split(',').map(s => s.trim()).filter(Boolean) },
  } });
  const seen = new Map();
  async function caller(req) {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token || !supa) return null;
    const hit = seen.get(token); if (hit && hit.until > now()) return hit.id;
    try {
      const r = await fetch(`${supa}/auth/v1/user`, { headers: { apikey: publishable, authorization: `Bearer ${token}` } });
      if (!r.ok) return null;
      const id = (await r.json())?.id; if (!id) return null;
      seen.set(token, { id, until: now() + 10 * 60e3 }); if (seen.size > 5000) seen.delete(seen.keys().next().value);
      return id;
    } catch { return null; }
  }
  const handler = async (req) => {
    if (!on) return new Response('', { status: 404 });                       // off: the function says nothing at all
    const path = new URL(req.url).pathname.replace(/\/+$/, ''), sub = path.split('/ig-webhook')[1] || '';
    if (!sub) { const res = await intake.webhook(req); if (req.method === 'POST' && res.status === 200) defer(intake.work({ max: 20 })); return res; }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (req.method !== 'POST') return json(405, { error: 'POST only' });
    if (sub === '/work') { const k = env('IG_WORKER_KEY'); if (!k || req.headers.get('x-worker-key') !== k) return json(401, { error: 'no' }); return json(200, { worked: await intake.work({ max: 50 }) }); }
    const uid = await caller(req); if (!uid) return json(401, { error: 'Sign in first.' });
    let body = {}; try { const t = await req.text(); if (t.length > 4000) return json(413, { error: 'too large' }); body = t ? JSON.parse(t) : {}; } catch { return json(400, { error: 'bad request' }); }
    try {
      switch (sub) {
        case '/pair/start': return json(200, await intake.pairStart(uid));
        case '/pair/status': return json(200, await intake.pairStatus(uid));
        case '/pair/confirm': return json(200, await intake.pairConfirm(uid, body.yes === true));
        case '/consent': return json(200, await intake.setConsent(uid, { ai: body.ai === true }));
        case '/list': return json(200, await intake.list(uid, Number.isFinite(body.since) ? body.since : 0));
        case '/remove': return json(200, await intake.remove(uid, String(body.sid || '')));
        case '/disconnect': return json(200, await intake.disconnect(uid, { deleteShares: body.deleteShares === true }));
        case '/export': return json(200, await intake.exportAll(uid));
        case '/capability': return json(200, { directShare: true, videoReading: false, transfer: intake.transferCapability(String(body.market || '')) });
        default: return json(404, { error: 'unknown' });
      }
    } catch { return json(503, { error: 'Not available just now. Try again shortly.' }); }
  };
  handler.intake = intake;
  return handler;
}
