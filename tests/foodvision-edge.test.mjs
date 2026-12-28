// The Supabase Edge Function for food photos (supabase/functions/food-vision), with Supabase Auth and Gemini faked.
// Run: node tests/foodvision-edge.test.mjs
import { makeHandler } from '../supabase/functions/food-vision/handler.js';
import CAT from '../supabase/functions/_shared/catalogue.js';
import { catalogue } from '../js/foodphoto.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  — ' + detail}`); if (!ok) fails++; };

check('the function\'s dish list matches the app (run node tools/make-food-catalogue.mjs)', JSON.stringify(CAT) === JSON.stringify(catalogue()));

const answer = (items, scene = 'plate') => ({ setting: 'home', scene, items });
const sure = answer([{ dish: 'daal_masoor', alternative: 'none', other_name: '', servings: 1, meat_share: 'na', oil: 'normal', confidence: 0.92 }]);
const unsure = answer([{ dish: 'naan', alternative: 'roghni_naan', other_name: '', servings: 2, meat_share: 'na', oil: 'na', confidence: 0.6 }]);
const reply = obj => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }], usageMetadata: { promptTokenCount: 100 } }), { status: 200 });

// Deliberate change, 25 Dec 2026 (Brief 01 2B): the function now reads the caller's own profile row and needs a known
// adult with a recorded yes to food AI. The synthetic client here is one; tests/brief01-ai-access.test.mjs covers the refusals.
function setup({ env = {}, gemini = () => reply(sure), profile = { id: '11111111-2222-3333-4444-555555555555', age: 30, ai_food_ok: true } } = {}) {
  const calls = { auth: 0, gemini: [] };
  const vars = { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_PUBLISHABLE_KEYS: '{"default":"pk_test"}', SUPABASE_SERVICE_ROLE_KEY: 'k-service', GEMINI_API_KEY: 'TEST-KEY', FOOD_AI: 'gemini', ...env }; // 27 Dec 2026: these cases pin the Gemini backup (FOOD_AI=gemini); Claude, the default, is at the end
  const fetch = async (url, init = {}) => {
    url = String(url);
    if (url === 'https://proj.supabase.co/auth/v1/user') {
      calls.auth++; calls.authHeaders = init.headers;
      return init.headers.authorization === 'Bearer good-token' ? new Response('{"id":"11111111-2222-3333-4444-555555555555"}') : new Response('{}', { status: 401 });
    }
    if (url.includes('/rest/v1/rpc/ai_')) return new Response('"ok"'); // 27 Dec 2026, deliberate: the function now counts each client's use first (QK's monthly limit); here there is always some left. The limit itself: tests/ai-limits.test.mjs
    if (url.startsWith('https://proj.supabase.co/rest/v1/profiles?')) { calls.profile = (calls.profile || 0) + 1; return new Response(JSON.stringify(profile ? [profile] : [])); }
    if (url.startsWith('https://generativelanguage.googleapis.com/')) { const body = JSON.parse(init.body); calls.gemini.push({ url, headers: init.headers, body }); return gemini(body, calls.gemini.length); }
    throw new Error('unexpected fetch ' + url);
  };
  const handle = makeHandler({ env: k => vars[k], fetch, sleep: async () => {} });
  const call = (path, body, { token = 'good-token', method = 'POST' } = {}) => handle(new Request('https://proj.supabase.co/functions/v1/food-vision' + path, {
    method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) }));
  return { call, calls };
}
const img = 'data:image/jpeg;base64,' + Buffer.from('plate').toString('base64');

{ const { call } = setup(); const r = await call('', null, { method: 'OPTIONS', token: null });
  check('CORS preflight answered without a token', r.status === 204 && r.headers.get('access-control-allow-headers').includes('authorization')); }
{ const { call, calls } = setup(); const r = await call('', { image: img, samples: 'fast' }, { token: null });
  check('no sign-in → 401, Gemini never called', r.status === 401 && calls.gemini.length === 0); }
{ const { call, calls } = setup(); const r = await call('', { image: img, samples: 'fast' }, { token: 'stolen' });
  check('a token Supabase rejects → 401', r.status === 401 && calls.gemini.length === 0); }
{ const { call } = setup({ env: { GEMINI_API_KEY: '' } }); const r = await call('', { image: img });
  check('no Gemini key set yet → 503 "not configured"', r.status === 503 && (await r.json()).error === 'not configured'); }

{ const { call, calls } = setup(); const r = await call('', { image: img, samples: 'fast', hint: 'ghar ki daal', plateCm: 27 });
  const b = await r.json(), g = calls.gemini[0];
  check('photo, sure answer → one fast call, refine:false', r.status === 200 && b.samples.length === 1 && b.refine === false && calls.gemini.length === 1, JSON.stringify(b));
  check('fast model is gemini-3.1-flash-lite', g.url.includes('/models/gemini-3.1-flash-lite:generateContent'), g.url);
  check('key in the x-goog-api-key header only', g.headers['x-goog-api-key'] === 'TEST-KEY' && !g.url.includes('TEST-KEY'));
  check('structured JSON requested, photo inline, note and plate size passed', g.body.generationConfig.responseMimeType === 'application/json' && g.body.generationConfig.responseSchema.type === 'OBJECT'
    && g.body.contents[0].parts.some(p => p.inline_data?.mime_type === 'image/jpeg') && g.body.contents[0].parts.some(p => /ghar ki daal/.test(p.text || '') && /27 cm/.test(p.text || '')));
  check('the user check uses the publishable key', calls.authHeaders.apikey === 'pk_test');
  const again = await call('', { image: img, samples: 'fast' });
  check('the sign-in check is cached', again.status === 200 && calls.auth === 1); }

{ const { call } = setup({ gemini: () => reply(unsure) }); const b = await (await call('', { image: img, samples: 'fast' })).json();
  check('photo, unsure answer → refine:true (the app double-checks in the background)', b.refine === true); }
{ const { call, calls } = setup(); const b = await (await call('', { image: img, samples: 'refine' })).json();
  check('refine → two answers from the main model (gemini-3.8-flash)', b.samples.length === 2 && calls.gemini.every(c => c.url.includes('gemini-3.8-flash:'))); }
{ const { call, calls } = setup({ gemini: () => reply(unsure) }); const b = await (await call('', { image: img, samples: 'auto' })).json();
  check('auto, unsure → three answers', b.samples.length === 3 && calls.gemini.length === 3); }

{ const { call, calls } = setup({ gemini: () => reply(answer([{ dish: 'Chicken Karahi', alternative: 'xyz', other_name: '', servings: 50, meat_share: 'more', oil: 'oily', confidence: 3 }])) });
  const b = await (await call('/text', { text: 'do roti aur chicken karahi' })).json(), i = b.samples[0].items[0];
  check('text route → main model, answer mapped onto our ids and clamped', calls.gemini[0].url.includes('gemini-3.8-flash:') && i.dish === 'chicken_karahi' && i.alternative === 'none' && i.servings === 10 && i.confidence === 1, JSON.stringify(i));
  check('text route has no photo part', !calls.gemini[0].body.contents[0].parts.some(p => p.inline_data)); }
{ const { call } = setup({ gemini: () => reply({ name: 'Zinger burger', kcal: 550.4 }) });
  const b = await (await call('/menu', { image: img, item: 'Zinger' })).json();
  check('menu route → calories printed on the menu', b.kcal === 550 && b.name === 'Zinger burger', JSON.stringify(b)); }

{ const { call } = setup(); const r = await call('', { image: 'not an image' });
  check('not a photo → 400', r.status === 400); }
{ const { call } = setup(); const r = await call('/text', { text: '  ' });
  check('empty text → 400', r.status === 400); }

{ const { call, calls } = setup({ gemini: () => new Response('{"error":{"message":"Quota exceeded for TEST-KEY","details":[{"retryDelay":"40s"}]}}', { status: 429 }) });
  const r = await call('', { image: img, samples: 'fast' }), t = await r.text();
  check('Gemini quota used up → 503 busy with Retry-After, Google\'s text and the key never returned', r.status === 503 && r.headers.get('retry-after') === '10' && t === '{"error":"busy"}' && !t.includes('TEST-KEY'), `${r.status} ${t}`);
  check('a long quota wait is not retried in place', calls.gemini.length <= 2, calls.gemini.length); }
{ const { call, calls } = setup({ gemini: (b, n) => n === 1 ? new Response('overloaded', { status: 503 }) : reply(sure) });
  const r = await call('', { image: img, samples: 'fast' });
  check('a brief overload is retried once and succeeds', r.status === 200 && calls.gemini.length === 2); }
{ const { call } = setup({ gemini: () => new Response('bad', { status: 400 }) });
  const r = await call('', { image: img, samples: 'fast' });
  check('any other Gemini error → 502 "failed"', r.status === 502 && (await r.json()).error === 'failed'); }

{ const { call } = setup({ env: { RATE_PER_MIN: '3' } });
  const codes = []; for (let i = 0; i < 4; i++) codes.push((await call('/text', { text: 'chai' })).status);
  check('more than the per-minute limit → 429', codes.join() === '200,200,200,429', codes.join()); }

/* ---------- Claude, the chosen provider (27 Dec 2026, QK: "Use Claude") ---------- */
const cReply = (obj, stop = 'end_turn') => new Response(JSON.stringify({ stop_reason: stop, content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj) }], usage: { input_tokens: 900, cache_read_input_tokens: 5000, output_tokens: 80 } }));
function claudeSetup({ env = {}, claude = () => cReply(sure), profile = { id: '11111111-2222-3333-4444-555555555555', age: 30, ai_food_ok: true } } = {}) {
  const sent = [], other = [], vars = { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_PUBLISHABLE_KEYS: '{"default":"pk_test"}', SUPABASE_SERVICE_ROLE_KEY: 'k-service', ANTHROPIC_API_KEY: 'CLAUDE-KEY', GEMINI_API_KEY: 'TEST-KEY', FOOD_AI: 'claude', ...env }; // 27 Dec 2026, deliberate (QK's AI scope): Claude has to be named; with nothing named the function is off (checked just below)
  const fetch = async (url, init = {}) => { url = String(url);
    if (url.endsWith('/auth/v1/user')) return new Response('{"id":"11111111-2222-3333-4444-555555555555"}');
    if (url.includes('/rest/v1/rpc/ai_')) return new Response('"ok"'); // 27 Dec 2026, deliberate: the function now counts each client's use first (QK's monthly limit); here there is always some left. The limit itself: tests/ai-limits.test.mjs
    if (url.includes('/rest/v1/profiles?')) return new Response(JSON.stringify([profile]));
    if (url === 'https://api.anthropic.com/v1/messages') { const body = JSON.parse(init.body); sent.push({ headers: init.headers, body }); return claude(body, sent.length); }
    other.push(url); return new Response('{}', { status: 500 }); };
  const handle = makeHandler({ env: k => vars[k], fetch, sleep: async () => {} });
  return { sent, other, call: (path, body) => handle(new Request('https://proj.supabase.co/functions/v1/food-vision' + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer good-token' }, body: JSON.stringify(body) })) };
}
{ const { call, sent, other } = claudeSetup({ env: { FOOD_AI: '' } }); const r = await call('', { image: img, samples: 'fast' });
  check('nothing named: off with both keys set, and nothing is sent anywhere', r.status === 503 && sent.length === 0 && other.length === 0, `${r.status} ${sent.length} ${other}`); }
{ const { call, sent, other } = claudeSetup(); const r = await call('', { image: img, samples: 'fast', hint: 'ghar ki daal' }), b = await r.json(), q = sent[0];
  check('Claude: with both keys set and FOOD_AI=claude, Claude reads the photo and Google gets nothing', r.status === 200 && b.samples.length === 1 && b.refine === false && sent.length === 1 && other.length === 0, JSON.stringify([b, other]));
  check('Claude: Haiku 5.5, low effort for the quick look, key in the header only', q.body.model === 'claude-haiku-5-5' && q.body.output_config.effort === 'low' && q.headers['x-api-key'] === 'CLAUDE-KEY' && !JSON.stringify(q.body).includes('CLAUDE-KEY'));
  check('Claude: rules cached as the system block, then the photo, then the note', q.body.system[0].cache_control.type === 'ephemeral' && q.body.messages[0].content[0].source.media_type === 'image/jpeg' && /ghar ki daal/.test(q.body.messages[0].content[1].text));
  check('Claude: the answer is held to our schema', q.body.output_config.format.type === 'json_schema' && q.body.output_config.format.schema.additionalProperties === false); }
{ const { call, sent } = claudeSetup(); const b = await (await call('', { image: img, samples: 'refine' })).json();
  check('Claude: the second look is two answers with more thinking', b.samples.length === 2 && sent.every(x => x.body.output_config.effort === 'medium')); }
{ const { call } = claudeSetup({ claude: () => cReply({ name: 'Zinger burger', kcal: null }) }); const b = await (await call('/menu', { image: img, item: 'Zinger' })).json();
  check('Claude: a menu with no calories printed gives none, never an estimate', b.kcal === null && b.name === 'Zinger burger', JSON.stringify(b)); }
{ const { call, sent, other } = claudeSetup({ claude: () => cReply('no', 'refusal') }); const r = await call('/text', { text: 'chai' });
  check('Claude declines → "failed", not asked again, never passed to Google', r.status === 502 && sent.length === 1 && other.length === 0, `${r.status} ${sent.length} ${other}`); }
{ const { call, other } = claudeSetup({ claude: () => new Response('{"error":{"message":"credit balance CLAUDE-KEY"}}', { status: 529 }) }); const r = await call('', { image: img, samples: 'fast' }), t = await r.text();
  check('Claude overloaded → "busy", nothing leaked, never passed to Google', r.status === 503 && t === '{"error":"busy"}' && other.length === 0, `${r.status} ${t} ${other}`); }
{ const { call, sent, other } = claudeSetup({ env: { ANTHROPIC_API_KEY: '' } }); const r = await call('', { image: img });
  check('Claude key missing → "not configured"; the Google key is not used instead', r.status === 503 && !sent.length && !other.length); }
{ const { call, sent } = claudeSetup({ profile: { id: '11111111-2222-3333-4444-555555555555', age: 16, ai_food_ok: true } }); const r = await call('', { image: img });
  check('Claude: a 16-year-old\'s photo is refused before anything is sent', r.status === 403 && sent.length === 0); }

// The app's side: with the Supabase project set, photos go to its function, text and menu to sub-paths.
const fp = await import('../js/foodphoto.js');
fp.PHOTO_CONFIG.endpoint = 'https://proj.supabase.co/functions/v1/food-vision';
check('app: text and menu go to /food-vision/text and /menu on Supabase', fp.routeFor('text').endsWith('/functions/v1/food-vision/text') && fp.routeFor('menu').endsWith('/functions/v1/food-vision/menu'));
fp.PHOTO_CONFIG.endpoint = 'https://host:8787/food-vision';
check('app: the Node server keeps /food-text and /food-menu', fp.routeFor('text') === 'https://host:8787/food-text' && fp.routeFor('menu') === 'https://host:8787/food-menu');

console.log(fails ? `\n${fails} FAILED` : '\nall food-vision Edge Function checks passed');
process.exit(fails ? 1 : 0);
