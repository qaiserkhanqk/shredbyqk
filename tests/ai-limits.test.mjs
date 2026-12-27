// How much AI one client may use (27 Dec 2026, QK's monthly limit): whole requests through the real chat and food functions
// against a pretend Supabase and a pretend Claude. The database's own counting is in tests/ai-limits.pglite.mjs.
import { makeHandler as chatHandler } from '../supabase/functions/chat/handler.js';
import { makeHandler as foodHandler } from '../supabase/functions/food-vision/handler.js';
import { supabaseDb } from '../supabase/functions/_shared/chat-core.js';
import { complexityOf } from '../supabase/functions/_shared/ai-policy.js';
import { LIMITS, limitOf, limitReply, namesCoach, memoryCounts, makeLimiter, notCharged } from '../supabase/functions/_shared/ai-limits.js';
import { ceiling, BUDGET_PKR } from '../tools/ai-cost.mjs';
import { _postBusyAware } from '../js/foodphoto.js';
import { UR } from '../js/ur-cards-dict.js';
import { readFileSync } from 'node:fs';
import { world, KEYS, SUPA, adult, coach, envOf, checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker('ai-limits');
const MSG = 'can you give me an idea for tomorrow evening please', HARD = 'I have 1800 calories, 140 g protein, no dairy, a budget of 500 rupees and only 20 minutes. Can you plan tomorrow for me around a late shift please?';
const ENV = { ...SUPA, ANTHROPIC_API_KEY: KEYS.ANTHROPIC_API_KEY, CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude', FOOD_AI: 'claude' };
const IMG = 'data:image/jpeg;base64,' + btoa('plate'), DISH = (confidence = 0.95) => JSON.stringify({ setting: 'home', scene: 'plate', items: [{ dish: 'daal_masoor', alternative: 'none', other_name: '', servings: 1, meat_share: 'na', oil: 'normal', confidence }] });
const post = (h, path, body, who = 'c1') => h(new Request('https://proj.supabase.co/functions/v1/' + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer token-' + who }, body: JSON.stringify(body) }));
const people = () => ({ c1: adult('c1'), c2: adult('c2'), 'coach-1': coach() });
const chatOf = (o = {}, env = ENV) => { const w = world({ people: people(), ...o }), h = chatHandler({ env: envOf(env), fetch: w.fetch, log: () => {} }); return { w, say: async (t, who = 'c1') => { w.say(who, t); return (await post(h, 'chat', {}, who)).json(); } }; };
const foodOf = (o = {}, env = ENV) => { const w = world({ people: people(), ai: () => DISH(), ...o }), h = foodHandler({ env: envOf({ ...env, RATE_PER_MIN: '500' }), fetch: w.fetch, sleep: async () => {} }); return { w, snap: (body = {}, who, path = '') => post(h, 'food-vision' + path, { image: IMG, samples: 'fast', ...body }, who) }; };
const warn = console.warn, error = console.error, log = console.log; console.warn = console.error = () => {}; console.log = (...a) => { if (!String(a[0]).startsWith('{"ai"')) log(...a); };

ok('the approved numbers: 100 photos and 150 chats a month, 6 and 15 a day, 5 on the bigger model', LIMITS.photo.month === 100 && LIMITS.photo.day === 6 && LIMITS.chat.month === 150 && LIMITS.chat.day === 15 && LIMITS.complex.month === 5 && LIMITS.complex.day === 1);
ok('a setting changes a limit; 0 means none; nonsense is ignored', limitOf('photo', envOf({ AI_PHOTOS_MONTH: '40', AI_PHOTOS_DAY: '0' })).month === 40 && limitOf('photo', envOf({ AI_PHOTOS_DAY: '0' })).day === 0 && ['-1', 'lots', '1e9', '', '2.5'].every(v => limitOf('photo', envOf({ AI_PHOTOS_MONTH: v })).month === 100));

{ const c = ceiling(); ok('1,000 clients using every allowance stay inside the PKR 150,000 reserve (planning prices)', c.totals.pkr < BUDGET_PKR.reserve && c.totals.pkr > 100000, c.totals); }

// Chat
{ const { w, say } = chatOf({}, { ...ENV, AI_CHATS_DAY: '3' }); const k = []; for (let i = 0; i < 5; i++) k.push((await say(`${MSG} ${i}`)).kind);
  ok('chat: three answers, then the limit message and no more requests', k.join() === 'reply,reply,reply,limit,limit' && w.out.length === 3, k);
  ok('the limit message is saved for the client and does not flood QK', w.replies('c1').at(-1).body === limitReply('en', 'day') && !w.flags.length, w.replies('c1').at(-1));
  ok('another client is not affected', (await say(MSG, 'c2')).kind === 'reply');
  const qk = await say('QK can we change my plan'); ok('naming QK still reaches QK', qk.kind === 'handover' && w.flags.length === 1 && w.out.length === 4, qk);
  const n = w.out.length, s = await say('I want to kill myself'); ok('safety help still comes at once, at the limit', s.posted && s.kind !== 'limit' && w.out.length === n && /help|call/i.test(s.body), s);
  const p = await say('I have chest pain and feel dizzy'); ok('a warning sign still goes to QK at the limit', p.kind === 'handover' && w.out.length === n, p); }
{ const { w, say } = chatOf({}, { ...ENV, AI_CHATS_MONTH: '1' }); await say(MSG); ok('the month limit says the 1st', (await say(MSG)).body === limitReply('en', 'month')); await say('mujhe kal ke khane ka idea chahiye please aap batayein'); ok('Roman Urdu in, Roman Urdu out', w.replies('c1').at(-1).body === limitReply('roman', 'month'), w.replies('c1').at(-1).body);
  await say('مجھے کل کے کھانے کے لیے کچھ بتائیں'); ok('Urdu in, Urdu out', w.replies('c1').at(-1).body === limitReply('ur', 'month'), w.replies('c1').at(-1).body); }
{ ok('the test question is a complex one', complexityOf(HARD).complex); const { w, say } = chatOf(); await say(HARD); await say(HARD);
  ok('the second complex question of the day goes to the everyday model', w.out[0].model === 'claude-sonnet-5-6' && w.out[1].model === 'claude-haiku-5-5', w.out.map(c => c.model)); }
{ const { w, say } = chatOf({ usageTable: false }); const r = await say(MSG); ok('chat: the counter cannot be read, so nothing is sent and QK is told', r.kind === 'handover' && !w.out.length && w.flags.length === 1, r); }
{ const { w, say } = chatOf({ ai: () => new Response('{}', { status: 529 }) }); await say(MSG); ok('chat: Claude is down, so the client gets that one back', w.out.length > 0 && w.used.get('c1|chat').month === 0, [...w.used]); }
{ const { w, say } = chatOf({ people: { c1: adult('c1', { ai_chat_ok: false }), 'coach-1': coach() } }); await say(MSG); ok('someone who said no to AI is never counted', !w.used.size); }
{ const { w, say } = chatOf({}, { ...ENV, CHAT_AI: 'mock' }); const r = await say(MSG); ok('practice mode is not counted', r.kind === 'reply' && !w.used.size, r); }
ok('the real database handle can count', ['aiTake', 'aiGiveBack'].every(k => typeof supabaseDb('https://x.invalid', 'k', () => {})[k] === 'function'));

// Food
{ const { w, snap } = foodOf(); const s = []; let last; for (let i = 0; i < 8; i++) { last = await snap(); s.push(last.status); } const b = await last.json();
  ok('photos: six in a day, then a plain "limit" and no more requests', s.join() === '200,200,200,200,200,200,429,429' && w.out.length === 6 && b.error === 'limit' && b.why === 'day' && b.fallback === 'search', [s, b]);
  ok('a menu photo uses the same allowance', (await snap({ item: 'Zinger' }, 'c1', '/menu')).status === 429); ok('meal words have their own', (await snap({ text: 'do roti aur daal' }, 'c1', '/text')).status === 200); ok('another client can still snap', (await snap({}, 'c2')).status === 200); }
{ const { w, snap } = foodOf(); const s = []; for (let i = 0; i < 5; i++) s.push((await snap({ samples: 'refine' })).status); ok('second looks have their own smaller limit and do not use up photos', s.join() === '200,200,200,429,429' && w.out.length === 6 && !w.used.has('c1|photo'), s); }
{ const { w, snap } = foodOf({ ai: () => DISH(0.4) }, { ...ENV, AI_SECOND_LOOKS_DAY: '0' }); const r = await snap({ samples: 'auto' }); ok('asking for everything at once cannot get round the second-look limit', r.status === 200 && w.out.length === 1, w.out.length); }
{ const { w, snap } = foodOf({ ai: () => new Response('{}', { status: 529 }) }); for (const samples of ['fast', 'refine', 'auto']) await snap({ samples }); ok('photos: Claude is down, so every one is given back', w.used.get('c1|photo').month === 0 && w.used.get('c1|look').month === 0, [...w.used]); }
{ const { w, snap } = foodOf({ ai: () => ({ text: '', stop: 'refusal' }) }); await snap(); ok('an answer that was charged for is counted even if it was no use', w.used.get('c1|photo').month === 1, [...w.used]); }
{ const { w, snap } = foodOf({ usageTable: false }); const r = await snap(); ok('photos: the counter cannot be read, so nothing is sent', r.status === 502 && !w.out.length); }
{ const { SUPABASE_SERVICE_ROLE_KEY, ...no } = ENV, { w, snap } = foodOf({}, no); ok('photos: no service key means it cannot count, so nothing is sent', (await snap()).status === 502 && !w.out.length); }
{ const { w, snap } = foodOf(); const r = await snap({ image: 'not a photo' }); ok('a broken request costs nothing', r.status === 400 && !w.used.size); }
{ const { w, snap } = foodOf(); const s = (await Promise.all(Array.from({ length: 20 }, () => snap()))).map(r => r.status); ok('twenty at once: six read, fourteen refused', s.filter(x => x === 200).length === 6 && w.out.length === 6, s); }

// The phone
for (const [why, want] of [['day', 'limit-day'], ['month', 'limit-month']]) { const p = { account: null, guard() {}, fetch: () => async () => new Response(JSON.stringify({ error: 'limit', why }), { status: 429 }) }; ok(`the phone knows a ${why} limit from a busy server`, (await _postBusyAware('x', {}, { p }).catch(e => e.message)) === want); }
{ const p = { account: null, guard() {}, fetch: () => async () => new Response('{"error":"busy"}', { status: 429 }) }; ok('"too fast" is still "busy"', (await _postBusyAware('x', {}, { p }).catch(e => e.message)) === 'busy'); }
{ const src = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8'), lines = [...src.matchAll(/'limit-(?:day|month)': '([^']+)'/g)].map(m => m[1]); ok('both photo messages have Urdu, "Nothing was logged" included', lines.length === 2 && lines.every(l => UR[l + ' Nothing was logged.']) && !!UR['No food photos left'], lines); }

// The small parts
{ let t = Date.parse('2026-12-31T10:00:00Z'); const L = makeLimiter({ env: envOf({ AI_PHOTOS_DAY: '1', AI_PHOTOS_MONTH: '2' }), counts: memoryCounts(() => t) }), T = async () => (await L.take('a', 'photo')).why;
  const a = [await T(), await T()]; t += 864e5; a.push(await T(), await T()); await L.giveBack('a', 'photo'); a.push(await T()); ok('memory count: day, new month, give-back', JSON.stringify(a) === '[null,"day",null,"day",null]', a); }
ok('charged or not', notCharged({ status: 529 }) && notCharged({ status: 401 }) && !notCharged({ status: 502, final: true }) && !notCharged(new Error('timeout')) && !notCharged({ status: 403, withdrawn: true }));
ok('naming the coach: whole words only', namesCoach('QK, please call') && namesCoach('qk?') && namesCoach('Ask Sara', 'Sara') && namesCoach('مجھے QK سے بات') && !namesCoach('qkumber salad'));
ok('all four languages, both limits, name QK', ['en', 'roman', 'ur', 'ar', 'other'].every(l => ['day', 'month'].every(w => limitReply(l, w).includes('QK'))));
ok('Urdu messages never say tum or tu', !/\b(tum|tu|tera|tumhara)\b/i.test(limitReply('roman', 'day') + limitReply('roman', 'month')) && !/(^|\s)(تم|تو)(\s|$)/.test(limitReply('ur', 'day') + limitReply('ur', 'month')));
console.warn = warn; console.error = error; finish();
