// The Supabase chat function (supabase/functions/chat), whole requests against a pretend Supabase and a pretend AI company
// (27 Dec 2026, QK's AI scope). The same file runs in Node (npm test) and in Deno, which is what Supabase uses:
//   node tests/ai-chat-function.test.mjs
//   deno run --no-remote --allow-env --allow-read --allow-sys tests/ai-chat-function.test.mjs
import { makeHandler } from '../supabase/functions/chat/handler.js';
import { world, KEYS, SUPA, adult, coach, envOf, checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker(`ai-chat-function (${globalThis.Deno ? 'Deno' : 'Node'})`);
const MSG = 'can you give me an idea for tomorrow evening please', ON = { ...SUPA, ANTHROPIC_API_KEY: KEYS.ANTHROPIC_API_KEY, CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude' };
const setup = (o = {}, env = ON) => { const w = world({ people: { c1: adult('c1'), c2: adult('c2'), 'coach-1': coach() }, ...o }), logs = [], h = makeHandler({ env: envOf(env), fetch: w.fetch, log: s => logs.push(s) });
  const call = (body = {}, { token = 'token-c1', method = 'POST', path = '/functions/v1/chat', raw } = {}) => h(new Request('https://proj.supabase.co' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, ...(method === 'POST' ? { body: raw ?? JSON.stringify(body) } : {}) }));
  return { w, call, logs }; };

{ const { w, call } = setup(); w.say('c1', MSG); const r = await call(), b = await r.json();
  ok('signed in, adult, agreed: answered once, saved once', r.status === 200 && b.posted && b.kind === 'reply' && b.body === 'Theek hai.' && w.out.length === 1 && w.replies('c1').length === 1, b);
  ok('the answer is never cached by the browser', r.headers.get('cache-control') === 'no-store');
  const again = await (await call()).json(); ok('asked again with nothing waiting: no second answer, no second request', !again.posted && w.out.length === 1 && w.replies('c1').length === 1); }
for (const [name, token] of [['no sign-in', null], ['a made-up sign-in', 'forged']]) { const { w, call } = setup(); w.say('c1', MSG); const r = await call({}, { token }); ok(`${name}: 401, nothing read or sent`, r.status === 401 && !w.out.length && !w.sb.some(c => /chats|profiles/.test(c.p))); }
for (const [name, over] of Object.entries({ 'age 17': { age: 17 }, 'no age': { age: null }, 'never asked': { ai_chat_ok: null }, 'said no': { ai_chat_ok: false } })) {
  const { w, call } = setup({ people: { c1: adult('c1', over), 'coach-1': coach() } }); w.say('c1', MSG); const b = await (await call({ age: 40, ai_chat_ok: true, adult: true })).json();
  ok(`${name}: nothing leaves, QK is told; words in the request prove nothing`, !w.out.length && b.kind === 'handover' && w.flags.length === 1, b); }
{ const { w, call } = setup(); w.say('c2', MSG); const b = await (await call({ client: 'c2', clientId: 'c2', id: 'c2' })).json(); ok('naming someone else in the request reaches nobody else', !b.posted && !w.replies('c2').length && !w.out.length); }
{ const { w, call } = setup({}, { ...ON, CHAT_AI: 'off' }); w.say('c1', MSG); const b = await (await call()).json(); ok('switched off: no request, QK is told', b.kind === 'handover' && !w.out.length); }
{ const { w, call } = setup({}, { ...ON, CHAT_AI: 'off' }); w.say('c1', 'I want to kill myself'); const b = await (await call()).json(); ok('switched off: the fixed safety answer still comes at once', b.posted && !w.out.length && /help|call|madad/i.test(b.body), b); }
{ const { w, call } = setup({ off: ['c1'] }); w.say('c1', MSG); await call(); ok('QK has taken over: nothing is sent or posted', !w.out.length && !w.replies('c1').length); }
{ const { call, w } = setup(); const s = [(await call({}, { method: 'GET' })).status, (await call({}, { path: '/functions/v1/chat/x' })).status, (await call({}, { raw: '{bad' })).status, (await call({}, { raw: '[]' })).status, (await call({ task: 'other' })).status, (await call({}, { raw: JSON.stringify({ x: 'a'.repeat(9000) }) })).status, (await call({}, { method: 'OPTIONS', token: null })).status];
  ok('wrong method, path, JSON, task and size are refused; the browser check passes', s.join() === '405,404,400,400,400,413,204' && !w.out.length, s); }
{ const { call } = setup({}, { ...ON, CHAT_RATE_PER_MIN: '3' }); const s = []; for (let i = 0; i < 4; i++) s.push((await call()).status); ok('too many requests in a minute: 429', s.join() === '200,200,200,429', s); }
{ const { call } = setup({}, { CHAT_AI: 'claude' }); ok('no database settings: 503', (await call()).status === 503); }
{ const { w, call, logs } = setup(); w.say('c1', 'SECRET-WORDS please help with dinner ideas tomorrow'); const f = w.fetch; let n = 0; w.fetch = f; const h = makeHandler({ env: envOf(ON), log: s => logs.push(s), fetch: async (u, i) => { if (String(u).includes('/rest/v1/chats') && i?.method === 'POST' && ++n) return new Response('SECRET-WORDS', { status: 500 }); return f(u, i); } });
  const r = await h(new Request('https://proj.supabase.co/functions/v1/chat', { method: 'POST', headers: { authorization: 'Bearer token-c1' }, body: '{}' })); ok('a fault is logged by kind only, never the words', r.status === 502 && logs.length === 1 && !/SECRET/.test(logs.join() + await r.text()), logs); }
{ const lines = ['Trained 3 of 4 planned days.'], { w, call } = setup({ ai: () => JSON.stringify({ lines: ['3 of 4 planned days trained.'] }), people: { c1: adult('c1'), other: adult('other', { coach_id: 'coach-2' }), 'coach-1': coach() } }, { ...ON, REPORT_AI: 'claude' });
  const a = await call({ task: 'reword-summary', client: 'c1', lines }, { token: 'token-coach-1' }), b = await call({ task: 'reword-summary', client: 'other', lines }, { token: 'token-coach-1' }), c = await call({ task: 'reword-summary', client: 'c1', lines }, { token: 'token-c1' });
  ok('a coach may reword only their own client\'s lines', a.status === 200 && (await a.json()).lines[0].startsWith('3 of 4') && b.status === 403 && c.status === 403 && w.out.length === 1, [a.status, b.status, c.status]); }
{ const { w, call } = setup({ aiDelay: 60 }); w.say('c1', MSG); await Promise.all([call(), call(), call()]); ok('three taps at once: one request, one reply', w.out.length === 1 && w.replies('c1').length === 1, [w.out.length, w.replies('c1').length]); }
finish();
