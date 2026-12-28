// A pretend outside world for the AI tests (27 Dec 2026): Supabase (sign-in, profiles, chat, claims) and every AI company,
// behind one fetch. It counts and keeps every request, so a test can say exactly what left, to whom, and how often.
// Anything it does not know throws: a test can never reach the real network through it. No real keys, no real people.
import { PROVIDERS } from '../supabase/functions/_shared/ai-policy.js';
export const SB = 'https://proj.supabase.co';
export const KEYS = Object.freeze({ ANTHROPIC_API_KEY: 'k-anthropic', GEMINI_API_KEY: 'k-gemini', OPENAI_API_KEY: 'k-openai', GROQ_API_KEY: 'k-groq', GOOGLE_TTS_API_KEY: 'k-gtts', ELEVENLABS_API_KEY: 'k-eleven', ELEVENLABS_VOICE_ID: 'v1' });
export const SUPA = Object.freeze({ SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'k-service', SUPABASE_PUBLISHABLE_KEYS: '{"default":"k-public"}' });
const HOST = Object.fromEntries(Object.entries(PROVIDERS).filter(([, p]) => p.host).map(([n, p]) => [p.host, n]));
const J = (o, status = 200, headers = {}) => new Response(o === null ? '' : JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...headers } });
/** What each company's answer looks like on the wire. */
export const wire = (provider, text, { inTok = 1000, outTok = 100, stop = null } = {}) => provider === 'anthropic'
  ? { id: 'msg_1', type: 'message', role: 'assistant', model: 'x', stop_reason: stop || 'end_turn', content: [{ type: 'thinking', thinking: 'HIDDEN THOUGHT', signature: 's' }, { type: 'text', text }], usage: { input_tokens: inTok, output_tokens: outTok, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }
  : provider === 'gemini' ? { candidates: [{ finishReason: stop || 'STOP', content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: inTok, candidatesTokenCount: outTok } }
  : { choices: [{ finish_reason: stop || 'stop', message: { content: text } }], usage: { prompt_tokens: inTok, completion_tokens: outTok } };
/**
 * people: { id: profile row }; chats: [{ id, client_id, sender, body, created_at }]. ai(call, n) → a Response, an object
 * { text, ...wire options }, or a string; it may wait. on(call): sees every request before it is answered.
 */
export function world({ people = {}, chats = [], off = [], ai = () => '{"reply":"Theek hai.","handover":false,"reason":""}', aiDelay = 0, claimsTable = true, usageTable = true, on = null } = {}) {
  const w = { used: new Map(), people, chats, off: new Set(off), out: [], sb: [], claims: new Map(), nextId: 1000, writes: 0, flags: [] };
  const wait = (ms, signal) => new Promise((res, rej) => { const t = setTimeout(res, ms), stop = () => { clearTimeout(t); rej(signal.reason || new DOMException('aborted', 'AbortError')); }; if (signal?.aborted) return stop(); signal?.addEventListener('abort', stop, { once: true }); });
  w.wait = wait;
  w.fetch = async (url, init = {}) => {
    const u = new URL(String(url?.url || url)), body = typeof init.body === 'string' ? (() => { try { return JSON.parse(init.body); } catch { return init.body; } })() : init.body ?? null;
    if (u.origin === SB) return supa(u, init, body);
    const provider = HOST[u.host]; if (!provider) throw new Error('unexpected address ' + u.origin);
    const headers = Object.fromEntries(new Headers(init.headers || {})), call = { provider, url: u.href, model: body?.model || /models\/([^:]+)/.exec(u.pathname)?.[1] || null, body, headers, signal: init.signal || null, n: w.out.length + 1 };
    w.out.push(call); on?.(call);
    if (aiDelay) await wait(aiDelay, init.signal);
    const a = await ai(call, call.n); if (a instanceof Response) return a;
    return J(wire(provider, typeof a === 'string' ? a : a.text, typeof a === 'string' ? {} : a));
  };
  async function supa(u, init, body) {
    const p = u.pathname, q = u.searchParams, m = init.method || 'GET', eq = k => (q.get(k) || '').replace(/^eq\./, ''); w.sb.push({ m, p, q: u.search, body });
    if (p === '/auth/v1/user') { const id = /^Bearer token-(.+)$/.exec(new Headers(init.headers).get('authorization') || '')?.[1]; return id && w.people[id] ? J({ id }) : J({}, 401); }
    if (p === '/rest/v1/profiles') { const row = w.people[eq('id')]; return J(row ? [structuredClone(row)] : []); }
    if (p === '/rest/v1/assistant_off') return J(w.off.has(eq('client_id')) ? [{ client_id: eq('client_id') }] : []);
    if (p === '/rest/v1/chats') {
      if (m === 'GET') return q.has('client_id') ? J(w.chats.filter(c => c.client_id === eq('client_id')).slice(-30).reverse()) : J([...w.chats].reverse());
      if (m === 'POST') { w.writes++; w.chats.push({ id: ++w.nextId, created_at: new Date().toISOString(), ...body }); return J(null, 201); }
      if (m === 'PATCH') { w.flags.push(body.flagged); return J(null); }
    }
    // 27 Dec 2026: the allowance (supabase/migrations/20261227_ai_usage.sql); the real one is tested in tests/ai-limits.pglite.mjs. w.used: 'id|kind' → { day, month }
    if (p === '/rest/v1/rpc/ai_take' || p === '/rest/v1/rpc/ai_give_back') {
      if (!usageTable) return J({}, 404);
      if (new Headers(init.headers).get('apikey') !== SUPA.SUPABASE_SERVICE_ROLE_KEY) return J({}, 403);
      const k = body.p_client + '|' + body.p_kind, c = w.used.get(k) || { day: 0, month: 0 }; w.used.set(k, c);
      if (p.endsWith('give_back')) { if (c.day) { c.day--; c.month--; } return J(null); }
      if (c.month >= body.p_month_cap) return J('month'); if (c.day >= body.p_day_cap) return J('day'); c.day++; c.month++; return J('ok');
    }
    if (p === '/rest/v1/chat_claims') {
      if (!claimsTable) return J({}, 404);
      if (m === 'POST') { if (w.claims.has(body.message_id)) return J([]); w.claims.set(body.message_id, { ...body, done: false }); return J([body], 201); }
      const c = w.claims.get(eq('message_id')); if (!c || (c.done && q.has('done_at'))) return J([]);
      if (q.has('expires_at') && !(Date.parse(c.expires_at) < Date.now())) return J([]);
      if (q.has('owner') && c.owner !== eq('owner')) return J([]);
      if (body.done_at) c.done = true; else Object.assign(c, body); return J([c]);
    }
    throw new Error('unexpected Supabase call ' + m + ' ' + p);
  }
  w.say = (client_id, body, sender = 'client') => { const r = { id: ++w.nextId, client_id, sender, body, created_at: new Date().toISOString() }; w.chats.push(r); return r; };
  w.replies = id => w.chats.filter(c => c.client_id === id && c.sender === 'assistant');
  return w;
}
export const adult = (id, over = {}) => ({ id, coach_id: 'coach-1', name: 'Synthetic', age: 30, ai_chat_ok: true, ai_food_ok: true, ...over });
export const coach = (id = 'coach-1') => ({ id, name: 'QK', age: 40, assistant: null });
export const envOf = o => k => o[k];
/** ok(name, condition, detail) and a finish() that prints the count and sets the exit code. */
export function checker(file) { let pass = 0, fails = 0; return { ok(name, cond, got) { if (cond) pass++; else { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got)?.slice(0, 500)); } }, finish() { console.log(fails ? `${file}: ${fails} failed, ${pass} passed` : `${file}: all ${pass} checks pass`); (globalThis.Deno ? Deno.exit : process.exit)(fails ? 1 : 0); } }; }
