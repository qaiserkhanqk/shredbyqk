// What really leaves the server, for every AI route (27 Dec 2026, QK's AI scope). A pretend network sits where the
// internet would be and keeps every request, so these checks read the actual address, model, headers and body, and count
// the calls. Nothing here reaches a real company.  node tests/ai-transport.test.mjs
import { makeChat } from '../supabase/functions/_shared/chat-core.js';
import { makeHandler as foodHandler } from '../supabase/functions/food-vision/handler.js';
import { geminiReader } from '../supabase/functions/ig-webhook/handler.js';
import { makeMeter } from '../supabase/functions/_shared/ai-policy.js';
import { world, wire, KEYS, SUPA, adult, coach, envOf, checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker('ai-transport');
const HAIKU = 'claude-haiku-5-5', SONNET = 'claude-sonnet-5-6';
const REPLY = '{"reply":"Have two eggs and daal.","handover":false,"reason":""}', ROUTINE = 'can you give me an idea for tomorrow evening please', COMPLEX = "I'm fasting this week, working a night shift, there is no gym at the hotel and my family wants rice for dinner every day";
const setup = (env, o = {}) => { const w = world({ people: { c1: adult('c1'), 'coach-1': coach() }, ai: () => REPLY, ...o }), meter = makeMeter(); return { w, meter, C: makeChat({ env: envOf({ ...SUPA, ...KEYS, ...env }), fetch: w.fetch, meter, warn: () => {} }) }; };
const ask = async (env, text, o) => { const s = setup(env, o); s.w.say('c1', text); s.r = await s.C.answer('c1', { db: s.C.database() }); return s; };
const claudeShape = (c, model) => c.url === 'https://api.anthropic.com/v1/messages' && c.headers['x-api-key'] === 'k-anthropic' && c.headers['anthropic-version'] === '2023-06-01' && c.body.model === model && !c.url.includes('k-') && !('temperature' in c.body) && !('tool_choice' in c.body) && !('tools' in c.body) && !('thinking' in c.body) && c.body.output_config?.format?.type === 'json_schema' && c.body.messages.length === 1 && c.body.messages[0].role === 'user';

/* ---------- Chat ---------- */
{ const { w, r, meter } = await ask({ CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude' }, ROUTINE);
  ok('routine chat: one request, to Anthropic, for Haiku 5.5', w.out.length === 1 && claudeShape(w.out[0], HAIKU) && w.out[0].body.output_config.effort === 'low', w.out.map(c => [c.url, c.model]));
  ok('…the checked reply is saved once; the model\'s thinking is not', r.posted && w.replies('c1').length === 1 && w.replies('c1')[0].body === 'Have two eggs and daal.' && !JSON.stringify(w.chats).includes('HIDDEN'));
  ok('…usage is counted under chat', meter.snapshot().rows.some(x => x.feature === 'chat' && x.model === HAIKU && x.calls === 1 && x.tokensIn === 1000)); }
{ const { w, r, meter } = await ask({ CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude' }, COMPLEX);
  ok('PROOF: a complex message goes to Sonnet 5.6, and only to Sonnet 5.6', w.out.length === 1 && claudeShape(w.out[0], SONNET) && w.out[0].body.output_config.effort === 'medium' && r.posted, w.out.map(c => [c.url, c.model]));
  ok('…with room for its thinking, and the reason code recorded, never the words', w.out[0].body.max_tokens >= 4000 && meter.snapshot().reasons['several-constraints'] === 1 && !JSON.stringify(meter.snapshot()).includes('night shift')); }
{ const { w, meter } = await ask({ CHAT_AI: 'claude' }, COMPLEX);
  ok('complex switched off: the routine model answers, one request', w.out.length === 1 && w.out[0].model === HAIKU && meter.snapshot().reasons['complex-route-off'] === 1); }
{ const { w } = await ask({ CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude', CHAT_COMPLEX_MODEL: 'claude-opus-5-6' }, COMPLEX);
  ok('an unapproved complex model is never contacted', w.out.length === 1 && w.out[0].model === HAIKU); }
{ const { w } = await ask({ CHAT_AI: 'gemini' }, ROUTINE);
  ok('the named backup: one request, to Google, for Flash-Lite, key in the header only', w.out.length === 1 && w.out[0].provider === 'gemini' && w.out[0].model === 'gemini-3.1-flash-lite' && w.out[0].headers['x-goog-api-key'] === 'k-gemini' && !w.out[0].url.includes('k-gemini')); }
for (const [name, env] of Object.entries({ 'nothing named, all keys present': {}, 'chat off': { CHAT_AI: 'off' }, 'missing key': { CHAT_AI: 'claude', ANTHROPIC_API_KEY: '' }, 'unapproved model': { CHAT_AI: 'claude', CHAT_MODEL: 'claude-opus-5-6' }, 'candidate company': { CHAT_AI: 'openai', CHAT_MODEL: 'gpt-6-luna' }, 'wrong kind': { CHAT_AI: 'groq' }, 'OpenAI pointed at Google': { CHAT_AI: 'openai', OPENAI_BASE_URL: 'https://generativelanguage.googleapis.com' } })) {
  const { w, r } = await ask(env, ROUTINE); ok(`${name}: nothing leaves, and QK is told`, w.out.length === 0 && r.kind === 'handover' && w.replies('c1').length === 1, { out: w.out.length, r }); }
{ const { w } = await ask({ CHAT_AI: 'claude' }, 'does creatine work, is there research?');
  ok('an evidence question uses no paid search unless the owner turns it on', w.out.length === 1 && !w.out[0].body.tools); }
{ const { w } = await ask({ CHAT_AI: 'claude', CHAT_SEARCH: 'on' }, 'does creatine work, is there research?', { ai: () => 'Yes, for strength.' });
  ok('with CHAT_SEARCH=on: the current search tool, capped at one search', w.out[0]?.body.tools?.[0]?.type === 'web_search_20260318' && w.out[0].body.tools[0].max_uses === 1); }
{ const { w, r } = await ask({ CHAT_AI: 'claude', CHAT_TRANSLATE_AI: 'claude' }, 'मुझे QK से बात करनी है', { ai: (c, n) => (n === 1 ? '{"reply":"","handover":true,"reason":"Wants QK"}' : '{"reply":"QK जल्द जवाब देंगे।"}') });
  ok('a handover in Hindi: one request to decide, one short one to translate, both Haiku', w.out.length === 2 && w.out.every(c => c.model === HAIKU) && r.kind === 'handover' && r.body === 'QK जल्द जवाब देंगे।', { n: w.out.length, r }); }

/* ---------- Bad answers and slow answers ---------- */
const bad = { 'loose text': () => 'Sure! eat eggs', 'cut-off JSON': () => '{"reply":"Have two', 'the wrong field': () => '{"answer":"x"}', 'nothing': () => ({ text: '' }), 'stopped at the limit': () => ({ text: REPLY, stop: 'max_tokens' }), 'a refusal': () => ({ text: REPLY, stop: 'refusal' }), 'not JSON at all': () => new Response('<html>', { status: 200 }) };
for (const [name, ai] of Object.entries(bad)) { const { w, r } = await ask({ CHAT_AI: 'claude' }, ROUTINE, { ai }); ok(`${name}: asked once, never shown, handed to QK`, w.out.length === 1 && r.kind === 'handover' && !/Sure|two/.test(w.replies('c1')[0]?.body), { n: w.out.length, r }); }
{ const { w, r } = await ask({ CHAT_AI: 'claude' }, ROUTINE, { ai: (c, n) => (n === 1 ? { text: 'half', stop: 'schema_enforcement_failed' } : REPLY) }); ok('a broken-format stop is thrown away and asked once more', w.out.length === 2 && r.kind === 'reply'); }
{ const { w, r, meter } = await ask({ CHAT_AI: 'claude' }, ROUTINE, { ai: (c, n) => (n === 1 ? new Response('{}', { status: 529 }) : REPLY) });
  ok('a busy company: one retry, same company and model, one reply', w.out.length === 2 && w.out.every(c => c.model === HAIKU) && r.kind === 'reply' && w.replies('c1').length === 1 && meter.snapshot().rows.find(x => x.feature === 'chat').failed === 1); }
{ const { w, r } = await ask({ CHAT_AI: 'claude' }, ROUTINE, { ai: () => new Response('{}', { status: 503 }) }); ok('a company that stays down: two tries, then QK, never another company', w.out.length === 2 && w.out.every(c => c.provider === 'anthropic') && r.kind === 'handover'); }
{ const { w, r } = await ask({ CHAT_AI: 'claude' }, ROUTINE, { ai: () => new Response('{}', { status: 401 }) }).catch(e => ({ e, w: { out: [1] }, r: { posted: false } })); ok('a refused key is not tried again', w.out.length === 1 && r.posted !== true || r.kind === 'handover'); }
{ const t0 = Date.now(), { w, r } = await ask({ CHAT_AI: 'claude', CHAT_TIMEOUT_MS: '1000' }, ROUTINE, { aiDelay: 5000 }); ok('a slow company is cut off at the timeout and QK is told', w.out.length === 1 && w.out[0].signal.aborted && r.kind === 'handover' && Date.now() - t0 < 4500, { ms: Date.now() - t0, r }); }

/* ---------- Report rewording ---------- */
const LINES = ['Trained 3 of 4 planned days.'];
{ const { w, C } = setup({ REPORT_AI: 'claude' }, { ai: () => JSON.stringify({ lines: ['3 of 4 planned days trained.'] }) }), r = await C.rewordFor('coach-1', 'c1', LINES, { db: C.database() });
  ok('a weekly summary: one Haiku request with only the lines', r.ok && w.out.length === 1 && claudeShape(w.out[0], HAIKU) && w.out[0].body.messages[0].content === JSON.stringify({ lines: LINES }), r); }
{ const { w, C } = setup({}), r = await C.rewordFor('coach-1', 'c1', LINES, { db: C.database() }); ok('switched off: nothing leaves', r.status === 501 && w.out.length === 0); }
{ const { w, C } = setup({ REPORT_AI: 'claude' }), r = await C.rewordFor('coach-2', 'c1', LINES, { db: C.database() }); ok('another coach\'s client: nothing leaves', r.status === 403 && w.out.length === 0); }

/* ---------- Food photos, text and menus on Supabase ---------- */
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==', PLATE = JSON.stringify({ setting: 'home', scene: 'plate', items: [{ dish: 'daal_masoor', alternative: 'none', other_name: '', servings: 1, meat_share: 'na', oil: 'normal', confidence: 0.95 }] });
const food = async (env, path, body, o = {}) => { const w = world({ people: { c1: adult('c1') }, ai: () => PLATE, ...o }), h = foodHandler({ env: envOf({ ...SUPA, ...KEYS, ...env }), fetch: w.fetch, sleep: async () => {} }); const r = await h(new Request(`https://proj.supabase.co/functions/v1/food-vision${path}`, { method: 'POST', headers: { authorization: 'Bearer token-c1', 'content-type': 'application/json' }, body: JSON.stringify(body) })); return { w, r }; };
{ const { w, r } = await food({ FOOD_AI: 'claude' }, '', { image: IMG, samples: 'fast' }), c = w.out[0];
  ok('a food photo: one request, to Anthropic, for Haiku 5.5, with the picture', r.status === 200 && w.out.length === 1 && c.provider === 'anthropic' && c.model === HAIKU && JSON.stringify(c.body.messages).includes('"image"'), { s: r.status, out: w.out.map(x => x.url) }); }
for (const [name, env] of Object.entries({ 'nothing named': {}, off: { FOOD_AI: 'off' }, 'photos alone off': { FOOD_AI: 'claude', FOOD_PHOTO_AI: 'off' }, 'missing key': { FOOD_AI: 'claude', ANTHROPIC_API_KEY: '' }, 'unapproved model': { FOOD_AI: 'claude', CLAUDE_MODEL: 'claude-opus-5-6' }, 'wrong kind': { FOOD_AI: 'groq' } })) {
  const { w, r } = await food(env, '', { image: IMG, samples: 'fast' }); ok(`food photo, ${name}: nothing leaves, and the app is told to search instead`, w.out.length === 0 && r.status === 503, { s: r.status, n: w.out.length }); }
{ const { w } = await food({ FOOD_AI: 'gemini' }, '', { image: IMG, samples: 'fast' }); ok('food photo with the backup named goes to Google only', w.out.length >= 1 && w.out.every(c => c.provider === 'gemini')); }
{ const { w, r } = await food({ FOOD_AI: 'claude' }, '', { image: IMG, samples: 'fast' }, { ai: () => 'not json' }); ok('a food answer that is not the agreed shape is never passed on', r.status >= 400 && w.out.every(c => c.provider === 'anthropic'), r.status); }

/* ---------- The Instagram caption reader ---------- */
{ const w = world({ ai: () => '{}' }); const on = geminiReader({ env: envOf({ ...KEYS, IG_AI_READER: '1' }), fetch: w.fetch }), off = geminiReader({ env: envOf({ ...KEYS }), fetch: w.fetch });
  await Promise.resolve(typeof off === 'function' ? off('2 eggs', {}) : null).catch(() => {}); const before = w.out.length;
  await Promise.resolve(typeof on === 'function' ? on('2 eggs', {}) : null).catch(() => {});
  ok('the caption reader: nothing when off, Google\'s named model when on', before === 0 && w.out.length >= 1 && w.out.every(c => c.model === 'gemini-3.1-flash-lite'), { before, after: w.out.map(c => c.url) }); }

/* ---------- The Node food server (every road, real adapters, pretend network) ---------- */
{ const w = world({ people: { c1: adult('c1') }, ai: c => (JSON.stringify(c.body).includes('"image"') ? PLATE : PLATE) }), real = globalThis.fetch, keep = { ...process.env };
  Object.assign(process.env, SUPA, KEYS, { SUPABASE_ANON_KEY: 'k-public', FOOD_AI: 'claude', FOOD_VOICE_AI: 'off', VOICE_STT: 'groq', CHAT_TTS: 'gemini', CHAT_AI: 'off' });
  globalThis.fetch = (u, i) => (String(u?.url || u).startsWith('http://localhost') ? real(u, i) : w.fetch(u, i));
  const S = await import('../tools/food-vision-server.mjs?transport'); await new Promise(r => S.server.listen(0, r)); const base = `http://localhost:${S.server.address().port}`;
  const post = (path, body, type = 'application/json') => real(base + path, { method: 'POST', headers: { 'content-type': type, authorization: 'Bearer token-c1' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const r = await post('/food-vision', { image: IMG, hash: 'h1', samples: 'fast' });
  ok('Node, food photo: Anthropic, Haiku 5.5', r.status === 200 && w.out.length >= 1 && w.out.every(c => c.provider === 'anthropic' && c.model === HAIKU), { s: r.status, b: await r.text().then(t => t.slice(0, 200)), n: w.out.map(c => c.url) });
  const n = w.out.length;
  const v = await post('/voice-text', 'xxxx', 'audio/webm'), p = await post('/food-voice-parse', { text: '2 roti' }), t = await post('/chat-voice', { text: 'hello' });
  ok('Node, voice in, voice parse and voice out: all off, nothing leaves even with every key present', w.out.length === n && [v, p, t].every(x => x.status >= 400), { s: [v.status, p.status, t.status], extra: w.out.slice(n).map(c => c.url) });
  S.server.close(); S.server.closeAllConnections?.(); globalThis.fetch = real; for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep); }
finish();
