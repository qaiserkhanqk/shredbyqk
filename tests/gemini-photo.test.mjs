// Food photo through Google Gemini, with Gemini mocked (no key, no network, no cost).
// Checks: the key stays on the server, the request asks for structured JSON with the photo, the answer is mapped
// onto our own dishes, calories come from our data and are labelled estimates, and nothing logs until checked.
// Run: node tests/gemini-photo.test.mjs
import fs from 'node:fs';
process.env.FOOD_AI = 'gemini'; process.env.GEMINI_API_KEY = 'TEST-KEY-not-a-real-key';
delete process.env.SUPABASE_URL; delete process.env.FAST_MODEL; delete process.env.GEMINI_MODEL;
// Deliberate change, 25 Dec 2026 (Brief 01 2B): a real provider with no sign-in check is now refused. This test has no
// sign-in service and a fake network, so it says so in the one way the server accepts on a developer's machine.
process.env.AI_UNSIGNED = 'local-test-only';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  — ' + detail}`); if (!ok) fails++; };

// What Gemini's generateContent returns: the JSON answer as text inside candidates[0].content.parts.
const plate = { setting: 'restaurant', scene: 'plate', items: [
  { dish: 'chicken_karahi', alternative: 'mutton_karahi', other_name: '', servings: 1.5, meat_share: 'more', oil: 'oily', confidence: 0.86 },
  { dish: 'Naan', alternative: 'none', other_name: '', servings: 2, meat_share: 'na', oil: 'na', confidence: 0.95 }, // near-miss id
  { dish: 'chicken tikka masala', alternative: 'none', other_name: '', servings: 1, meat_share: 'normal', oil: 'normal', confidence: 0.7 }, // not an id
  { dish: 'other', alternative: 'none', other_name: 'pizza margherita', servings: 1, meat_share: 'na', oil: 'na', confidence: 0.8 },
] };
const geminiReply = obj => new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(obj) }] }, finishReason: 'STOP' }],
  usageMetadata: { promptTokenCount: 5000, cachedContentTokenCount: 4000, candidatesTokenCount: 180 } }), { status: 200, headers: { 'content-type': 'application/json' } });

const realFetch = globalThis.fetch, calls = [];
let mode = 'ok';
globalThis.fetch = async (url, init = {}) => {
  if (!String(url).includes('generativelanguage.googleapis.com')) return realFetch(url, init);
  calls.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
  if (mode === 'error') return new Response(JSON.stringify({ error: { message: 'API key TEST-KEY-not-a-real-key not valid' } }), { status: 400 });
  return geminiReply(plate);
};

const { server } = await import('../tools/food-vision-server.mjs');
const { consensus, reviewRows, editRow, applyReview, matchByName } = await import('../js/foodphoto.js');
const { DISH, estimateDish } = await import('../js/nutrition.js');

await new Promise(r => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
const photo = 'data:image/jpeg;base64,' + Buffer.from('a plate of karahi ' + Math.random()).toString('base64');
const post = (path, body) => realFetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

const res = await post('/food-vision', { image: photo, samples: 'fast', hint: 'restaurant karahi' });
const body = await res.json();
check('photo → 200 with one sample', res.status === 200 && body.samples?.length === 1, JSON.stringify(body));

const c = calls[0] || { url: '', headers: {}, body: {} };
check('calls generateContent on a fast Gemini model', /\/v1beta\/models\/gemini-[^/:]+:generateContent$/.test(c.url), c.url);
check('API key sent in the x-goog-api-key header, never in the URL', c.headers['x-goog-api-key'] === 'TEST-KEY-not-a-real-key' && !c.url.includes('TEST-KEY'));
check('asks for JSON with a schema (structured output)', c.body.generationConfig?.responseMimeType === 'application/json' && c.body.generationConfig?.responseSchema?.type === 'OBJECT');
const parts = c.body.contents?.[0]?.parts || [];
check('the photo goes inline as base64 JPEG', parts.some(p => p.inline_data?.mime_type === 'image/jpeg' && p.inline_data.data.length > 10));
check('the prompt carries our catalogue and the person\'s note', parts.some(p => /chicken_karahi: /.test(p.text || '')) && parts.some(p => /restaurant karahi/.test(p.text || '')));
check('the prompt forbids the model from giving calories', parts.some(p => /Do NOT estimate calories/.test(p.text || '')));

const s = body.samples[0].items;
check('exact id kept', s[0].dish === 'chicken_karahi' && s[0].alternative === 'mutton_karahi');
check('near-miss "Naan" mapped to our id', s[1].dish === 'naan');
check('free text becomes "other" with its name', s[2].dish === 'other' && s[2].other_name === 'chicken tikka masala');

// App side: consensus → rows to check.
const r = consensus(body.samples), rows = reviewRows(r);
check('every row is marked an estimate', rows.every(x => x.estimate === true));
const want = Math.round(estimateDish(DISH.chicken_karahi, { servings: 1.5, meat: 'more', oil: 'oily', portionSd: 0.3 }).kcal);
check('calories come from OUR dish data for that portion', rows[0].kcal === want && rows[0].low < want && rows[0].high > want, `${rows[0].kcal} vs ${want}`);
check('"chicken tikka masala" → our chicken tikka, flagged as QK\'s match to check', rows[2].dish === 'chicken_tikka' && rows[2].suggested);
check('a food we have no data for gets no calories and is not ticked', rows[3].dish === null && rows[3].kcal === null && !rows[3].keep && rows[3].name === 'pizza margherita');
check('matchByName: no match for unrelated food', matchByName('pizza margherita') === null && matchByName('green tea latte') === null);

// Editing before logging.
const less = editRow(rows[1], { servings: 1 });
check('fewer naans → fewer calories', less.servings === 1 && less.kcal < rows[1].kcal);
check('servings stay between 0.5 and 10, in halves', editRow(rows[1], { servings: 0 }).servings === 0.5 && editRow(rows[1], { servings: 40 }).servings === 10 && editRow(rows[1], { servings: 1.3 }).servings === 1.5);
const swapped = editRow(rows[0], { swap: true });
check('one tap swaps to the runner-up (mutton karahi), and back is offered', swapped.dish === 'mutton_karahi' && swapped.alternative === 'chicken_karahi' && swapped.name === DISH.mutton_karahi.name);
check('an unknown food cannot be ticked', editRow(rows[3], { keep: true }).keep === false);

const checked = applyReview(r, [swapped, less, editRow(rows[2], { keep: false }), rows[3]]);
check('only kept rows with our dish are logged; the rest is "also saw"', checked.reviewed && checked.items.filter(i => i.dish).map(i => i.dish).join() === 'mutton_karahi,naan' && checked.items.some(i => !i.dish && i.otherName === 'pizza margherita'));
check('logged portions are what the person set', checked.items.find(i => i.dish === 'naan').servings === 1);

// A Gemini error never reaches the phone with the provider's text (or the key).
mode = 'error';
const bad = await post('/food-vision', { image: 'data:image/jpeg;base64,' + Buffer.from('other photo').toString('base64'), samples: 'fast' });
const badText = await bad.text();
// 18 Dec 2026 (merge into wins-anatomy): the server's error replies now also carry fallback:"search" so the phone offers
// search. Still only our own words: the reply must be exactly these two fields, with no key and no provider text.
check('Gemini error → 502 "failed", no key or provider text', bad.status === 502 && badText === '{"error":"failed","fallback":"search"}' && !badText.includes('TEST-KEY') && !/gemini|api key/i.test(badText), `${bad.status} ${badText}`);
server.close();

// The key never ships in the app: no Google key and no direct Gemini call anywhere in the web/app code.
const shipped = ['index.html', 'coach.html', ...fs.readdirSync('js', { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'js/' + f)];
const leaks = shipped.filter(f => { const t = fs.readFileSync(f, 'utf8'); return /AIza[0-9A-Za-z_-]{30,}/.test(t) || /generativelanguage\.googleapis\.com/.test(t) || /GEMINI_API_KEY/.test(t); });
check('no Gemini key or direct Gemini call in app code', !leaks.length, leaks.join(', '));

console.log(fails ? `\n${fails} FAILED` : '\nall Gemini photo checks passed');
process.exit(fails ? 1 : 0);
