// Muhammad's open chat as a Supabase Edge Function (27 Dec 2026, QK's AI scope). NOT DEPLOYED: see docs/ai/OWNER-REPORT.md.
// The same rules and checks as the Node server, from the same file (../_shared/chat-core.js). This file only does the
// door: who is signed in, how often they may ask, and what goes back.
//
//   POST /functions/v1/chat   {}                                          → answer what this client is waiting for
//                             { task: 'reword-summary', client, lines }   → a coach's weekly lines, reworded (REPORT_AI)
//
// Order for every request: signed in → not too many → the person's own age and yes, read from the database → only then may
// anything leave for the AI company. Age and the yes are read again before a retry and before a reply is saved.
// Off until CHAT_AI=claude is set in the function's secrets. When it is off, fixed safety answers still work and everything
// else goes to QK. There is no voice here: the phone reads replies aloud itself.
// Web-standard JavaScript only (Deno on Supabase, Node in the tests). Nothing a person wrote is ever logged.
import { makeChat } from '../_shared/chat-core.js';
import { TASK as REWORD_TASK } from '../../../js/summary-reword.js';

const MAX_BODY = 8000;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (status, obj, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

/** env(name) → setting; fetch, now, chat: fakes in the tests. Returns (Request) → Promise<Response>. */
export function makeHandler({ env, fetch = globalThis.fetch, now = () => Date.now(), chat = null, log = console.error }) {
  const url = (env('SUPABASE_URL') || '').replace(/\/$/, ''), service = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  let publishable = env('SUPABASE_ANON_KEY') || '';
  try { publishable = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default || publishable; } catch {}
  const C = chat || makeChat({ env, fetch: (...a) => fetch(...a) });
  const perMin = Math.max(1, Math.min(60, +env('CHAT_RATE_PER_MIN') || 30)), hits = new Map();
  const allow = who => { const t = now(), list = (hits.get(who) || []).filter(x => x > t - 60e3); if (list.length >= perMin) return false; list.push(t); hits.set(who, list); if (hits.size > 20000) hits.delete(hits.keys().next().value); return true; };
  // The sign-in is checked with Supabase every time: a person who signs out or is removed is refused at once.
  async function caller(req) {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token || !url) return null;
    try {
      const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: publishable, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000) });
      const id = r.ok ? (await r.json())?.id : null; return typeof id === 'string' && /^[\w-]{1,64}$/.test(id) ? id : null;
    } catch { return null; }
  }
  return async function handle(req) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (req.method !== 'POST') return json(405, { error: 'post only' });
    if (!url || !service) return json(503, { error: 'not configured' });
    if (new URL(req.url).pathname.replace(/\/+$/, '').split('/').pop() !== 'chat') return json(404, { error: 'not here' });
    if ((+req.headers.get('content-length') || 0) > MAX_BODY) return json(413, { error: 'too big' });
    const who = await caller(req); if (!who) return json(401, { error: 'sign in' });
    if (!allow(who)) return json(429, { error: 'busy' }, { 'Retry-After': '30' });
    const raw = await req.text(); if (raw.length > MAX_BODY) return json(413, { error: 'too big' });
    let q; try { q = JSON.parse(raw || '{}'); } catch { return json(400, { error: 'bad request' }); }
    if (!q || typeof q !== 'object' || Array.isArray(q)) return json(400, { error: 'bad request' });
    try {
      if (q.task === REWORD_TASK) { const r = await C.rewordFor(who, q.client, q.lines, { db: C.database(), now: now() }); return r.ok ? json(200, { lines: r.lines }) : json(r.status, { error: r.why }); }
      if (q.task != null) return json(400, { error: 'bad request' });
      // Whose chat it is comes from the sign-in, never from the request. Only a reply that passed every check and was saved goes back.
      const r = await C.answer(who, { db: C.database(), now: now() });
      return json(200, { ok: true, posted: !!r.posted, kind: r.kind || null, ...(r.posted && typeof r.body === 'string' ? { body: r.body } : {}) });
    } catch (e) { log(`chat: ${String(e?.code || e?.name || 'error').slice(0, 30)} ${+e?.status || ''}`.trim()); return json(502, { error: 'failed' }); } // the kind of fault only, never its words
  };
}
