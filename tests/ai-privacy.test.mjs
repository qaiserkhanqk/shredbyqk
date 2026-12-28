// Two made-up clients of the same coach, each with a marker nobody else should ever see; and a yes that is withdrawn while
// the AI is working (27 Dec 2026, QK's AI scope). Two server instances share one pretend database.  node tests/ai-privacy.test.mjs
import { makeChat, supabaseDb } from '../supabase/functions/_shared/chat-core.js';
import { makeMeter } from '../supabase/functions/_shared/ai-policy.js';
import { makeHandler as foodHandler } from '../supabase/functions/food-vision/handler.js';
import { world, KEYS, SUPA, SB, adult, coach, envOf, checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker('ai-privacy');
const ENV = { ...SUPA, ...KEYS, CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude', CHAT_SETTLE_MS: '20' }, A = 'ZEBRA-ONE', B = 'MANGO-TWO', TWO = () => ({ a1: adult('a1', { name: 'Ayesha ' + A, goal: A, care: { note: A, rough: 9 }, journal: 'JOURNAL-' + A, mood: 'MOOD-' + A, cycle: 'CYCLE-' + A, email: A + '@example.org' }), b1: adult('b1', { name: 'Bilal ' + B, goal: B, care: { note: B } }), 'coach-1': coach() });
const make = (o = {}, env = ENV) => { const w = world({ people: TWO(), ...o }), logs = [], meter = makeMeter(), C = [0, 1].map(() => makeChat({ env: envOf(env), fetch: w.fetch, meter, warn: s => logs.push(s) })); return { w, C, logs, meter, db: () => supabaseDb(SB, 'k-service', w.fetch) }; };
const text = c => JSON.stringify(c.body), Q = 'can you give me an idea for tomorrow evening please';

/* ---------- Two people, one coach ---------- */
{ const real = [console.log, console.warn, console.error], seen = []; const echo = c => ({ text: JSON.stringify({ reply: 'For you: ' + (text(c).includes(A) ? A : '') + (text(c).includes(B) ? B : ''), handover: false, reason: '' }) });
  const { w, C, meter, logs, db } = make({ ai: echo, aiDelay: 15 });
  for (let i = 0; i < 5; i++) { w.say('a1', `${Q} ${A} ${i}`); w.say('b1', `${Q} ${B} ${i}`); for (const k of [0, 1, 2]) console[['log', 'warn', 'error'][k]] = (...x) => seen.push(x.join(' '));
    await Promise.all([C[0].answer('a1', { db: db() }), C[0].answer('b1', { db: db() }), C[1].answer('a1', { db: db() }), C[1].answer('b1', { db: db() })]); [console.log, console.warn, console.error] = real; }
  ok('every request holds one person\'s words only', w.out.length === 10 && w.out.every(c => text(c).includes(A) !== text(c).includes(B)), w.out.length);
  ok('every saved reply is the right person\'s', w.replies('a1').length === 5 && w.replies('b1').length === 5 && w.replies('a1').every(r => r.body.includes(A) && !r.body.includes(B)) && w.replies('b1').every(r => r.body.includes(B) && !r.body.includes(A)));
  ok('journal, mood, cycle and email are never sent', !w.out.some(c => /JOURNAL-|MOOD-|CYCLE-|@example/.test(text(c))));
  ok('no names, ids or words in logs or usage counts', !new RegExp(`${A}|${B}|a1|b1|k-anthropic`).test(seen.join() + logs.join() + JSON.stringify(meter.snapshot())), seen.slice(0, 3));
  ok('requests carry no client id', !w.out.some(c => /"(a1|b1)"/.test(text(c)))); }
{ const { w, C, db } = make(); w.people.b1 = { ...w.people.b1, id: 'a1' }; w.say('b1', Q); const r = await C[0].answer('b1', { db: db() }); ok('a profile row that belongs to someone else stops everything', !r.posted && !w.out.length, r); }
{ const { w, C, db } = make(); w.say('a1', 'I want to kill myself'); await C[0].answer('a1', { db: db() }); w.say('a1', Q); await C[0].answer('a1', { db: db() }); ok('an earlier crisis message is never given to the AI company', w.out.length === 1 && !/kill myself/.test(text(w.out[0]))); }

/* ---------- The yes is taken back ---------- */
const during = async (change, o = {}) => { const s = make({ aiDelay: 40, ...o }); s.w.say('a1', Q); const p = s.C[0].answer('a1', { db: s.db() }); while (!s.w.out.length) await new Promise(r => setTimeout(r, 2)); change(s.w); s.r = await p; return s; };
{ const { w, r } = await during(w => { w.people.a1.ai_chat_ok = false; }); ok('withdrawn while the AI was writing: its words are dropped, QK is told', w.out.length === 1 && r.kind === 'handover' && !w.replies('a1').some(x => x.body === 'Theek hai.'), r); }
{ const { w, r } = await during(w => { w.people.a1.ai_chat_ok = false; }, { ai: () => new Response('{}', { status: 529 }) }); ok('withdrawn before a retry: the retry never leaves', w.out.length === 1 && r.kind === 'handover', w.out.length); }
{ const { w } = await during(w => { w.off.add('a1'); }, { ai: () => new Response('{}', { status: 529 }) }); ok('QK took over before a retry: the retry never leaves and nothing is posted', w.out.length === 1 && !w.replies('a1').length, w.replies('a1')); }
{ const { w, r } = await during(w => { delete w.people.a1; }); ok('account deleted while the AI was writing: its words are dropped', !w.replies('a1').some(x => x.body === 'Theek hai.'), r); }
{ const { w, r } = await during(w => { w.say('a1', 'QK here, I will take this one', 'coach'); }); ok('QK answered first: the AI reply is dropped', !r.posted && !w.replies('a1').length, r); }
{ const { w, C, db } = make(); w.say('a1', Q); w.people.a1.ai_chat_ok = false; await C[0].sweep({ db: db() }); ok('withdrawn while waiting in the queue: no request at all', !w.out.length && w.replies('a1').length === 1); }
{ const { w, C, db } = make({ ai: () => new Response('{}', { status: 503 }) }); w.say('a1', Q); const r = await C[0].answer('a1', { db: db() }); w.say('a1', Q + ' again'); const r2 = await C[1].answer('a1', { db: db() }); ok('the company is down: every message still reaches a person', r.kind === 'handover' && r2.kind === 'handover' && w.flags.length === 2); }

/* ---------- Food: the same rules ---------- */
{ const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==', PLATE = JSON.stringify({ setting: 'home', scene: 'plate', items: [{ dish: 'daal_masoor', alternative: 'none', other_name: '', servings: 1, meat_share: 'na', oil: 'normal', confidence: 0.95 }] });
  const go = async (o, change) => { const w = world({ people: TWO(), ai: () => PLATE, ...o }), h = foodHandler({ env: envOf({ ...ENV, FOOD_AI: 'claude' }), fetch: w.fetch, sleep: async () => { await new Promise(r => setTimeout(r, 300)); } }), p = h(new Request(SB + '/functions/v1/food-vision', { method: 'POST', headers: { authorization: 'Bearer token-a1', 'content-type': 'application/json' }, body: JSON.stringify({ image: IMG, samples: 'fast' }) })); while (!w.out.length) await new Promise(r => setTimeout(r, 2)); change?.(w); return { w, r: await p }; };
  const y = await go({}); ok('a photo request holds the picture and no name, goal or note', y.r.status === 200 && !text(y.w.out[0]).includes(A));
  const x = await go({ aiDelay: 300 }, w => { w.people.a1.ai_food_ok = false; }); ok('food yes withdrawn while the photo is being read: no answer comes back', x.r.status === 403, x.r.status);
  const z = await go({ ai: () => new Response('{}', { status: 529 }) }, w => { w.people.a1.ai_food_ok = false; }); ok('food yes withdrawn before a retry: the retry never leaves', z.w.out.length === 1 && z.r.status >= 400, [z.w.out.length, z.r.status]); }
finish();
