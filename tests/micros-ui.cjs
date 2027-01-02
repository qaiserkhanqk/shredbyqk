// Vitamins and minerals on the Food tab (js/micros-ui.js over js/micros.js; five-star roadmap: nutrition, 22 Dec 2026).
// A seeded day of home food → the folded card: one row per nutrient with its amount and reference amount, "not in our
// data" (never a zero) where the food can't be read, where a nutrient came from, dishes with more of it, the 7-day
// average from complete days only, and the one-line version on the portion sheet.
// Run only through the shared lock: run-browser.sh "$PWD" tests/micros-ui.cjs Asia/Dubai
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : ''}`); ok ? passes++ : fails++; };
// 26 Dec 2026: these six ship on for everyone now (QK), so each "switch off" check sets them off by hand.
const OFF = { microsSupplements: false, microsGapFoods: false, microsTrend: false, microsPackagedSodium: false, microsUrdu: false, microsDoctorTargets: false };
const BAD = /\baccura|validat|diagnos|\btreat|\bcure|unlock|elevate|revolutionis|game-changer|deficien|supplement(?!s\))|burn it|undefined|NaN|\bnull\b/i;

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  const outside = []; // nothing about a user may leave the phone for this card
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts|openai|anthropic|usda|nal\.usda/, r => { if (/usda/.test(r.request().url())) outside.push(r.request().url()); r.fulfill({ status: 404, body: '' }); });
  await c.addInitScript(f => { try { const k = 'shred_launch_flags_v1', now = JSON.parse(localStorage.getItem(k) || '{}'); if (!('microsSupplements' in now)) localStorage.setItem(k, JSON.stringify({ ...now, ...f })); } catch {} }, OFF);
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const settle = (ms = 300) => p.waitForTimeout(ms);
  // mode 'home': today and three earlier days of home food (roti, chicken karahi, dahi, eggs) plus one databank tea today.
  // mode 'unread': today is a databank recipe and a packaged food only; no earlier days.
  const seed = (mode, profile = {}) => p.evaluate(async ({ mode, profile }) => {
    const N = await import('/js/nutrition.js');
    const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(), D = 864e5;
    Object.assign(S.profile, { weightKg: 62, heightCm: 165, age: 28, sex: 'female', dietGoal: 'maintain', trainShift: 'off', kcalAdjust: 0 }, profile);
    S.food ||= {}; S.food.log = []; S.food.incomplete = {};
    let n = 0;
    const put = (ref, opts, daysAgo, meal, hour, name) => { const e = N.estimate(ref, opts), t = new Date(now - daysAgo * D); t.setHours(hour, 0, 0, 0);
      S.food.log.push({ id: 'mi' + (n++), at: t.getTime(), meal, source: 'fixture', ref, opts, name: name || N.lookup(ref).name, label: '1', kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre ?? null, low: e.low ?? e.kcal, high: e.high ?? e.kcal }); };
    if (mode === 'home') for (const d of [0, 1, 2, 3]) {
      put({ t: 'ing', id: 'egg' }, { grams: 100 }, d, 'Breakfast', 8); put({ t: 'dish', id: 'roti' }, { servings: 2, style: 'home' }, d, 'Breakfast', 8);
      put({ t: 'dish', id: 'chicken_karahi' }, { servings: 2, style: 'home' }, d, 'Lunch', 13); put({ t: 'dish', id: 'roti' }, { servings: 2, style: 'home' }, d, 'Lunch', 13);
      put({ t: 'ing', id: 'dahi' }, { grams: 200 }, d, 'Dinner', 12);
    }
    if (mode === 'home') S.food.log.push({ id: 'tea', at: now - 3600e3, meal: 'Snack', source: 'fixture', ref: { t: 'indb', id: 'ASC001' }, opts: { servings: 1 }, name: 'Hot tea', label: '1 cup', kcal: 34, protein: 1, carbs: 5, fat: 1, low: 30, high: 40 });
    // mode 'plain' (25 Dec 2026): today and three earlier days of white rice and chicken breast only. Every gram is read,
    // and calcium, iron and folate run well under the reference amounts.
    if (mode === 'plain') for (const d of [0, 1, 2, 3]) for (const [meal, h] of [['Breakfast', 8], ['Lunch', 13], ['Dinner', 20]]) { put({ t: 'ing', id: 'rice' }, { grams: 120 }, d, meal, h); put({ t: 'ing', id: 'chickenBreast' }, { grams: 150 }, d, meal, h); }
    if (mode === 'unread') {
      S.food.log.push({ id: 'u1', at: now - 3600e3, meal: 'Lunch', source: 'fixture', ref: { t: 'indb', id: 'ASC001' }, opts: { servings: 1 }, name: 'Databank thali', label: '1', kcal: 900, protein: 30, carbs: 100, fat: 30, low: 800, high: 1000 });
      S.food.log.push({ id: 'u2', at: now - 1800e3, meal: 'Snack', source: 'fixture', ref: { t: 'bc', id: 'none' }, opts: {}, name: 'Crisps', label: '1 pack', kcal: 300, protein: 3, carbs: 30, fat: 18, low: 290, high: 310 });
    }
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, { mode, profile });
  const openFood = async () => { await p.reload(); await settle(900); for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await settle(400); } await p.click('.tabs [data-tab=food]'); await settle(600);
    await p.evaluate(() => { document.querySelector('#foodRest').open = true; }); await settle(200); }; // 27 Dec 2026, deliberate (QK: simplify Nutrition): the card sits under Nutrition's "More"
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#foodMicros .mic-item')].map(e => ({ key: e.dataset.mickey, state: e.dataset.micstate, text: e.innerText.replace(/\s+/g, ' ').trim(), bar: !!e.querySelector('.mic-row i') })));
  try {
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    await p.goto('https://shred.local/'); await settle(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await settle(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });

    // 1. A day of home food.
    await seed('home'); await openFood();
    check('the card is on the Food tab, folded, with nothing drawn while closed', await p.isVisible('#foodMicros > summary') && await p.evaluate(() => !document.querySelector('#foodMicros').open && document.querySelector('#microsBody').innerHTML === ''));
    check('it sits after the day\'s food', await p.evaluate(() => !!(document.querySelector('#foodLog').compareDocumentPosition(document.querySelector('#foodMicros')) & Node.DOCUMENT_POSITION_FOLLOWING)));
    await p.click('#foodMicros > summary'); await settle();
    let R = await rows();
    // 23 Dec 2026 (build 2, nutrition), deliberate change: the card now leads with the eight main nutrients, then fibre and
    // the sodium floor; the other eleven are one tap away under "All vitamins and minerals"; the sources sit under "Why?".
    check('open: 19 rows in all, the eight main ones first', R.length === 19 && R.slice(0, 8).map(r => r.key).join() === 'fe,ca,vitD,b12,fol,k,mg,zn' && /The main ones/i.test(await text('#micMain')), R.map(r => r.key).join(','));
    check('the other eleven are folded, minerals then vitamins, and open with one tap', await p.evaluate(() => !document.querySelector('#micAll').open && document.querySelectorAll('#micAll .mic-item').length === 11) && /Minerals[\s\S]*Vitamins/i.test(await p.evaluate(() => document.querySelector('#micAll').textContent)));
    check('fibre has its own line against the reference amount', /Fibre\s*\d+ g of 25 g/.test((await text('#micFibre')).replace(/\s+/g, ' ')), await text('#micFibre'));
    check('"Why?" is folded and holds the sources; who the amounts are for stays in view', await p.evaluate(() => !document.querySelector('#micWhy').open && !!document.querySelector('#micWhy #micAbout') && !document.querySelector('#micWhy #micBasis') && document.querySelector('#micBasis').offsetParent !== null));
    await p.click('#micAll > summary'); await settle(); await p.click('#micWhy > summary'); await settle();
    R = await rows();
    const fe = R.find(r => r.key === 'fe'), want = await p.evaluate(async () => { const M = await import('/js/micros.js'); const S = window.__shred?.S || JSON.parse(localStorage.getItem('shred_qk_v1')); const k = t => new Date(t).toDateString(); return M.rows(M.dayMicros(S.food.log.filter(e => k(e.at) === k(Date.now()))), M.referenceFor(S.profile)).find(r => r.key === 'fe'); });
    check('iron: the amount js/micros.js works out, against 18 mg (women 19–30), with a bar', fe.state === 'shown' && fe.text.includes(`${want.amount} mg`) && /of 18 mg/.test(fe.text) && fe.bar && want.ref === 18, fe);
    check('every row is a number with a unit or "not in our data"', R.every(r => r.state === 'shown' ? /\d (mg|µg)/.test(r.text) : /not in our data/.test(r.text)), R.filter(r => !/\d (mg|µg)|not in our data/.test(r.text)));
    check('vitamin C, thiamin and folate say "before cooking"', ['vitC', 'b1', 'fol'].every(k => /before cooking/.test(R.find(r => r.key === k).text)));
    check('cooked in oil: vitamin E says "at least" (the oil has no figure for it)', /at least/.test(R.find(r => r.key === 'vitE').text), R.find(r => r.key === 'vitE'));
    const share = await text('#micShare');
    check('it says how much of the food it could read and names what it could not', /cover about \d+% of what you logged, by energy/.test(share) && /Not in our data: .*hot tea/i.test(share), share);
    // 23 Dec 2026, deliberate change: sodium is a floor from the ingredients' own USDA figures, never a total; cooking salt is not guessed.
    check('sodium is its own line: a floor from the foods themselves, cooking salt not counted, with the guide', /Sodium \(salt\): at least [\d,]+ mg from the foods themselves \(about [\d.]+ g of salt\)\. Salt added in cooking or at the table is not counted.*under 5 g of salt a day/.test((await text('#micNa')).replace(/\s+/g, ' ')), await text('#micNa'));
    check('the reference amounts name who they are for and their source', /for women 19–30/.test(await text('#micBasis')) && /Dietary Reference Intakes/.test(await text('#micAbout')) && /USDA FoodData Central/.test(await text('#micAbout')));
    check('it says what it is not', /not a medical test/.test(await text('#micAbout')) && /never counted as zero/.test(await text('#micAbout')) && /Not yet checked by a dietitian/.test(await text('#micAbout')));
    check('none of the words we never use, no empty values, no calorie numbers', !BAD.test(await text('#foodMicros')) && !/kcal/i.test(await text('#foodMicros')), (await text('#foodMicros')).match(BAD));
    check('rows are real buttons, 44 px tall or more', await p.evaluate(() => [...document.querySelectorAll('#foodMicros .mic-row')].every(b => b.tagName === 'BUTTON' && b.getBoundingClientRect().height >= 44)));
    check('nothing wider than the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

    // 2. Where a nutrient came from, and dishes with more of it.
    await p.click('#foodMicros [data-mic="fe"]'); await settle();
    const more = await text('#micMore');
    check('tap iron: where it came from today', /Most of it came from: .*(Roti|karahi).*\d mg/i.test(more.replace(/\s+/g, ' ')) && await p.evaluate(() => document.querySelector('[data-mic="fe"]').getAttribute('aria-expanded') === 'true'), more);
    // 25 Dec 2026 (five-star batch 4): each nutrient says how much of the food it was read from.
    check('tap iron: how much of the logged food had an iron figure', /Read from about \d+% of what you logged, by energy/.test(await text('#micMore [data-miccover="fe"]')), more);
    check('…and up to 5 dishes with the most iron, each with "Find it"', /Dishes with the most iron per serving/i.test(more) && (n => n >= 1 && n <= 5)((await p.$$('#micMore [data-micfind]')).length), more);
    await p.click('#foodMicros [data-mic="k"]'); await settle();
    check('potassium explains that its reference is an Adequate Intake', /Adequate Intake/.test(await text('#micMore')));
    await p.click('#foodMicros [data-mic="fe"]'); await settle();
    const q = await p.evaluate(() => document.querySelector('#micMore [data-micfind]').dataset.micfind);
    await p.click('#micMore [data-micfind]'); await settle(600);
    check('"Find it" puts the dish in the search and shows results', await p.inputValue('#foodSearch') === q && await p.isVisible('#foodResults [data-ref]'), q);
    await p.fill('#foodSearch', ''); await settle();

    // 3. The 7-day average.
    await p.click('#foodMicros > summary'); await settle();
    await p.click('#foodMicros [data-micscope="week"]'); await settle();
    check('7-day average: from the complete days, and it says how many', /Average of your 4 complete food days\./.test(await text('#micShare')) && (await rows()).length === 19, await text('#micShare'));
    check('7-day average: fibre and the sodium floor are averages too', /\d+ g of 25 g/.test(await text('#micFibre')) && /at least [\d,]+ mg/.test(await text('#micNa')), await text('#micNa'));
    // 25 Dec 2026: the 7-day view names where a nutrient came from (it showed nothing before).
    await p.click('#foodMicros [data-mic="fe"]'); await settle();
    check('7-day average, tap iron: the foods it came from, per day', /Most of it came from: .*(Roti|karahi).*\d mg/i.test((await text('#micMore')).replace(/\s+/g, ' ')), await text('#micMore'));
    await p.click('#foodMicros [data-mic="fe"]'); await settle();
    await p.evaluate(() => { const S = window.__shred.S, k = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }; S.food.incomplete = { [k(Date.now() - 864e5)]: true, [k(Date.now() - 2 * 864e5)]: true }; });
    await p.click('#foodMicros [data-micscope="week"]'); await settle();
    check('two days marked "I didn\'t log everything": too few days, so no numbers', /needs 3 complete food days\. You have 2 so far/.test(await text('#micEmpty')) && (await rows()).length === 0, await text('#microsBody'));
    await p.click('#foodMicros [data-micscope="day"]'); await settle();

    // 4. The portion sheet.
    await p.fill('#foodSearch', 'roti'); await settle(500);
    await p.click('#foodResults [data-ref]'); await settle(500);
    await p.click('.fs-more > summary'); await settle(); // 28 Dec 2026: behind More, under the calories
    const sheet = await text('#fsMicro');
    check('the portion sheet carries one line from the recipe', await p.isVisible('#foodSheet') && /From the recipe's raw ingredients: iron [\d.]+ mg/.test(sheet), sheet);
    await p.evaluate(() => { document.querySelector('#foodSheet').hidden = true; }); await p.fill('#foodSearch', ''); await settle();

    // 4b. The diary as a file (js/foodexport.js): made on the phone, one row per food.
    await p.evaluate(() => { document.querySelector('#foodRest').open = true; }); await p.click('#foodMore > summary'); await settle();
    check('the export button and its note are under "Weight, weekly report and targets"', await p.isVisible('#foodExportBtn') && /never zero/.test(await text('#foodExportNote')) && /nothing is sent/.test(await text('#foodExportNote')));
    { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click('#foodExportBtn')]);
      const csv = fs.readFileSync(await dl.path(), 'utf8'), lines = csv.trimEnd().split('\n');
      check('export: a CSV named with its date range', /^shred-food-diary-2026-12-13-to-2026-12-16\.csv$/.test(dl.suggestedFilename()), dl.suggestedFilename());
      check('export: the header and one row per logged food (21)', /^date,time,meal,food,amount,kcal,/.test(lines[0]) && /iron_mg/.test(lines[0]) && lines.length === 22, lines.length);
      check('export: the databank tea has empty vitamin and mineral cells, the roti has numbers', /Hot tea.*,,,,,,,,,,,,,,,,,,,$/.test(lines.find(l => /Hot tea/.test(l))) && /,\d+(\.\d+)?$/.test(lines.find(l => /Roti/.test(l))), lines.find(l => /Hot tea/.test(l))); }
    await p.evaluate(() => { document.querySelector('#foodRest').open = true; }); await p.click('#foodMore > summary'); await settle();

    // 5. A day the app cannot read: no numbers at all, never a small misleading one.
    await seed('unread'); await openFood();
    await p.click('#foodMicros > summary'); await settle(); await p.evaluate(() => { document.querySelector('#micAll').open = true; }); await settle(); // 23 Dec 2026: the other eleven rows are under this fold now. 2 Jan 2027: opened, not toggled: the fold can already be open.
    R = await rows();
    check('a databank recipe and a packaged food: every row says "not in our data", no bars', R.length === 19 && R.every(r => r.state === 'gap' && /not in our data/.test(r.text) && !r.bar && !/\d (mg|µg)/.test(r.text)), R.filter(r => r.state !== 'gap'));
    check('…and both foods are named as not read', /cover about 0% of what you logged/.test(await text('#micShare')) && /databank thali, crisps/i.test(await text('#micShare')), await text('#micShare'));
    check('…sodium gives no number either: not in our data', /Sodium \(salt\): not in our data\. .*salt added in cooking/.test((await text('#micNa')).replace(/\s+/g, ' ')) && !/\d mg/.test(await text('#micNa')), await text('#micNa'));
    check('wording rules hold here too', !BAD.test(await text('#foodMicros')), (await text('#foodMicros')).match(BAD));

    // 6. Nothing logged; pregnancy; under 14.
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.food.log = []; S.profile.pregnant = true; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await openFood(); await p.click('#foodMicros > summary'); await settle();
    check('nothing logged: says so, no rows', /Nothing logged for this day yet/.test(await text('#micEmpty')) && (await rows()).length === 0);
    check('pregnancy: the basis says so and points to the doctor or midwife', /women 19–30, pregnancy/.test(await text('#micBasis')) && /doctor or midwife/.test(await text('#micBasis')), await text('#micBasis'));

    await seed('home', { pregnant: true }); await openFood(); await p.click('#foodMicros > summary'); await settle(); await p.click('#micAll > summary'); await settle(); /* 23 Dec 2026: vitamin A is under "All vitamins and minerals" now */ await p.click('#foodMicros [data-mic="vitA"]'); await settle();
    check('pregnancy: the list of dishes leaves liver out and says why', /Liver dishes are left out of this list in pregnancy \(NHS advice on vitamin A\)/.test(await text('#micMore')) && !/kaleji|liver \(|takatak/i.test((await text('#micMore')).replace(/Liver dishes are left out[^.]*\./, '')), await text('#micMore'));
    check('pregnancy: iron is shown against 27 mg', /of 27 mg/.test((await rows()).find(r => r.key === 'fe').text));

    // 7. Supplements beside the food figures (js/micros-supp.js, 25 Dec 2026). Switch microsSupplements: off by default.
    await seed('home', { pregnant: false }); await openFood();
    await p.evaluate(() => { window.__shred.S.suppCheck = { items: [{ id: 't1', product: 'Calcium tablet', reason: 'general', perDay: 2, ingredients: [{ name: 'Calcium', amount: 1200, unit: 'mg' }], src: 'typed', confirmed: true, at: Date.now() }] }; });
    await p.click('#foodMicros > summary'); await settle(); await p.click('#foodMicros [data-mic="ca"]'); await settle();
    check('switch off (as shipped): a saved supplement adds nothing to the card', !(await p.$('[data-micsupp]')) && !(await p.$('[data-micboth]')) && !/Calcium tablet/.test(await text('#foodMicros')));
    await p.evaluate(f => localStorage.setItem('shred_launch_flags_v1', JSON.stringify(f)), { ...OFF, microsSupplements: true });
    await p.click('#foodMicros [data-micscope="day"]'); await settle(); await p.click('#foodMicros [data-mic="ca"]'); await settle();
    check('switch on: calcium names what the supplement adds, apart from the food figure', /Your supplements add about 2,400 mg a day \(Calcium tablet\)\. This is not in the food figure above\./.test(await text('[data-micsupp="ca"]')), await text('#micMore'));
    check('switch on: food and supplement together pass the upper level, said once with both figures', /of calcium and your supplements add 2,400 mg: (about|at least) [\d,]+ mg together, above the upper level of 2,500 mg a day/.test(await text('[data-micboth="ca"]')) && /pharmacist or doctor/.test(await text('[data-micboth="ca"]')), await text('#foodMicros'));
    { const rowText = await text('#foodMicros [data-mic="ca"]'); // the row's own button, not the opened detail under it
      check('switch on: the calcium row itself is still food only', /Calcium/.test(rowText) && /of 1000\s*mg/.test(rowText.replace(/\u00a0/g, ' ')) && !/2,4\d\d|2,[5-9]\d\d|supplement/i.test(rowText), rowText); }
    await p.evaluate(f => { localStorage.setItem('shred_launch_flags_v1', JSON.stringify(f)); delete window.__shred.S.suppCheck; }, OFF);

    // 8. Second round, 25 Dec 2026. Four switches, all off as shipped: microsGapFoods, microsTrend, microsPackagedSodium, microsUrdu.
    const flags = f => p.evaluate(f => localStorage.setItem('shred_launch_flags_v1', JSON.stringify(f)), { ...OFF, ...(f || {}) });
    const redraw = async (scope = 'day') => { await p.click(`#foodMicros [data-micscope="${scope}"]`); await settle(); };
    await seed('plain', { pregnant: false }); await openFood(); await p.click('#foodMicros > summary'); await settle();
    check('all four new switches off (as shipped): no foods block, no "Weeks" view, the card in English', !(await p.$('#micGap')) && !(await p.$('[data-micscope="trend"]')) && !(await p.$('#micWhyPack')) && !(await p.$('#micUrNote')) && (await p.$$('#foodMicros [data-micscope]')).length === 2 && /The main ones/i.test(await text('#micMain'))); // the eyebrow is drawn in capitals

    // 8a. Foods for the nutrients the week runs under (js/micros-gap.js).
    await flags({ microsGapFoods: true }); await redraw('day');
    let gap = (await text('#micGap')).replace(/\s+/g, ' ');
    check('foods switch on: the block names the week it is read from and what a food log cannot show', /Under the reference amount this week/i.test(gap) && /From the average of your 4 complete food days\./.test(gap) && /cannot show what your body absorbs or stores/.test(gap), gap);
    check('…calcium is there with its average and reference amount', /Calcium: about [\d.]+ mg a day on average, of 1000 mg\./.test((await text('[data-micgap="ca"]')).replace(/\s+/g, ' ')), await text('[data-micgap="ca"]'));
    check('…at most three nutrients, each with up to three everyday foods, a portion and "Find it"', (n => n >= 1 && n <= 3)((await p.$$('#micGap [data-micgap]')).length) && (n => n >= 1 && n <= 3)((await p.$$('[data-micgap="ca"] [data-micfind]')).length) && /(\d+ (g|ml)|1 (glass|katori|cup)|half a) · [\d.]+ mg/.test((await text('[data-micgap="ca"]')).replace(/\s+/g, ' ')), await text('[data-micgap="ca"]'));
    check('…food first: no tablet or product is named, and none of the words we never use', !BAD.test(gap) && !/low in|lacking|short of|kcal/i.test(gap) && /Food comes first/.test(gap), gap.match(BAD));
    check('…the rows above are unchanged: still 8 main rows and 19 in all', (await rows()).length === 19 && (await p.$$('#micMain .mic-item')).length === 8);
    await redraw('week');
    check('…the same block shows under the 7-day average', /Under the reference amount this week/i.test(await text('#micGap')) && /Average of your 4 complete food days\./.test(await text('#micShare')));
    { const q2 = await p.evaluate(() => document.querySelector('#micGap [data-micfind]').dataset.micfind);
      await p.click('#micGap [data-micfind]'); await settle(600);
      check('…"Find it" puts the food in the search', await p.inputValue('#foodSearch') === q2 && q2.length > 1, q2);
      await p.fill('#foodSearch', ''); await settle(); await p.click('#foodMicros > summary'); await settle(); }
    // the member's own rules: a vegan with a nut allergy, then kidney disease
    await p.evaluate(() => { const S = window.__shred.S; S.food.planAnswers = { ...(S.food.planAnswers || {}), diet: 'vegan', avoid: ['nuts'] }; });
    await redraw('day');
    { const names = await p.evaluate(() => [...document.querySelectorAll('#micGap .list b')].map(b => b.textContent));
      check('vegan with a nut allergy: no dairy, egg, meat, fish or nut food is offered', names.length >= 1 && !names.some(nm => /dahi|milk|lassi|paneer|yoghurt|egg|anda|chicken|beef|mutton|fish|salmon|qeema|kebab|almond|peanut|raita|chai|kheer/i.test(nm)), names); }
    await p.evaluate(() => { const S = window.__shred.S; S.food.planAnswers.diet = 'all'; S.food.planAnswers.avoid = []; S.profile.healthFlags = ['kidney']; });
    await redraw('day');
    check('kidney disease: no foods are offered, one line points to the kidney doctor or dietitian', (await p.$$('#micGap [data-micfind]')).length === 0 && /kidney doctor or dietitian sets what you eat/.test(await text('#micGap')), await text('#micGap'));
    await p.evaluate(() => { window.__shred.S.profile.healthFlags = []; });

    // 8b. Week by week (js/micros-trend.js).
    await flags({ microsTrend: true }); await redraw('day');
    check('weeks switch on: a third view, "Weeks", and the foods block is gone again', (await p.$$('#foodMicros [data-micscope]')).length === 3 && /Weeks/.test(await text('[data-micscope="trend"]')) && !(await p.$('#micGap')));
    await redraw('trend');
    check('…it says how many weeks have enough complete days, and what an empty week means', /^1 of the last 4 weeks have enough complete food days for a figure\. A week needs 3; a week with fewer is left empty, never shown as a small number\.$/.test((await text('#micShare')).trim()), await text('#micShare'));
    { const t4 = await p.evaluate(() => [...document.querySelectorAll('#micTrend [data-mictrend]')].map(e => ({ key: e.dataset.mictrend, pts: [...e.querySelectorAll('[data-micpt]')].map(i => i.dataset.micpt), text: e.innerText.replace(/\s+/g, ' ') })));
      check('…the eight main nutrients, four weeks each: three empty weeks and this week', t4.length === 8 && t4.map(r => r.key).join() === 'fe,ca,vitD,b12,fol,k,mg,zn' && t4.every(r => r.pts.join() === 'few,few,few,shown'), t4.map(r => r.pts.join('/')));
      check('…each week is written out: "too few days" for the empty ones, a figure for this week', t4.every(r => /3 weeks ago: too few days · 2 weeks ago: too few days · 1 week ago: too few days · this week: (at least )?[\d.]+ (mg|µg)/.test(r.text)), t4[0].text);
      check('…the bars read aloud as the same words', await p.evaluate(() => [...document.querySelectorAll('#micTrend .mic-bars')].every(b => b.getAttribute('role') === 'img' && /this week: /.test(b.getAttribute('aria-label')))));
      check('…no row buttons here, and no verdict words', (await rows()).length === 0 && !/better|worse|improv|declin/i.test(await text('#microsBody')) && !BAD.test(await text('#microsBody')), (await text('#microsBody')).match(BAD)); }
    await p.click('#foodMicros [data-micspan="12"]'); await settle();
    check('…12 weeks: twelve bars a row and a short summary instead of twelve figures', await p.evaluate(() => [...document.querySelectorAll('#micTrend [data-mictrend]')].every(e => e.querySelectorAll('[data-micpt]').length === 12)) && /1 of 12 weeks have a figure\. Earliest: this week: .* Latest: this week: /.test((await text('[data-mictrend="fe"]')).replace(/\s+/g, ' ')), await text('[data-mictrend="fe"]'));
    check('…nothing wider than the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.click('#foodMicros [data-micspan="4"]'); await settle();
    await flags(null); await p.click('#foodMicros > summary'); await settle(); await p.click('#foodMicros > summary'); await settle();
    check('weeks switch off again while that view was open: the card falls back to the day view', (await p.$$('#foodMicros [data-micscope]')).length === 2 && !(await p.$('#micTrend')) && (await rows()).length === 19);

    // 8c. Label sodium of a scanned packaged food (js/micros-main.js sodiumFloor).
    await p.evaluate(() => { const S = window.__shred.S; S.food.log.push({ id: 'pk1', at: Date.now() - 1800e3, meal: 'Snack', source: 'barcode', ref: { t: 'bc', id: '5000000000017' }, opts: { servings: 1 }, name: 'Test crisps', label: '1 × 30 g', kcal: 156, protein: 1.8, carbs: 15.6, fat: 9.3, fibre: 1.2, low: 150, high: 160, sodiumMg: 180 }); });
    await redraw('day');
    const naOff = (await text('#micNa')).replace(/\s+/g, ' ');
    check('packaged-sodium switch off (as shipped): the label figure is not counted', /at least [\d,]+ mg from the foods themselves/.test(naOff) && !/labels of packaged food/.test(naOff), naOff);
    await flags({ microsPackagedSodium: true }); await redraw('day');
    const naOn = (await text('#micNa')).replace(/\s+/g, ' ');
    check('packaged-sodium switch on: 180 mg from the label is counted and named; cooking salt is still not counted', /at least [\d,]+ mg \(about [\d.]+ g of salt\): 180 mg from the labels of packaged food you logged, the rest from the foods themselves\. Salt added in cooking or at the table is not counted/.test(naOn), naOn);
    check('…the total went up by the label figure', (m => m(naOn) - m(naOff) >= 170 && m(naOn) - m(naOff) <= 190)(t => +t.match(/at least ([\d,]+) mg/)[1].replace(/,/g, '')), [naOff.slice(0, 60), naOn.slice(0, 60)]);
    await p.click('#micWhy > summary'); await settle();
    check('…"Why?" explains the label rule', /salt divided by 2\.5/.test(await text('#micWhyPack')));
    await p.click('#micWhy > summary'); await settle();
    await flags(null);

    // 8e. A target from the member's own doctor or dietitian (js/micros-target.js).
    await seed('home', { pregnant: false }); await openFood(); await p.click('#foodMicros > summary'); await settle(); await p.click('#foodMicros [data-mic="fe"]'); await settle();
    check('target switch off (as shipped): no field for a target', !(await p.$('[data-mictarget]')) && !(await p.$('#micTargetIn')));
    await flags({ microsDoctorTargets: true }); await redraw('day'); await p.click('#foodMicros [data-mic="fe"]'); await settle();
    check('target switch on: opening iron offers one labelled field, and says the app does not check the figure', await p.isVisible('#micTargetIn') && /Has your doctor or dietitian given you a different daily target\?/.test(await text('label[for="micTargetIn"]')) && /does not check or approve it/.test(await text('#micTargetNote')) && /mg a day/.test(await text('[data-mictarget="fe"]')));
    await p.fill('#micTargetIn', '1800'); await p.click('[data-mictarget="fe"] button[type=submit]'); await settle();
    check('…a likely typing slip (1800 mg) is refused with a reason, and nothing is saved', /1,800 mg is a long way from the general amount of 18 mg/.test(await text('#micTargetMsg')) && /of 18 mg/.test((await rows()).find(r => r.key === 'fe').text) && await p.evaluate(() => !window.__shred.S.food.microTargets));
    await p.fill('#micTargetIn', '45'); await p.click('[data-mictarget="fe"] button[type=submit]'); await settle();
    check('…a figure above the upper level (45 mg) is refused, with the level', /45 mg is above the upper level of 40 mg a day/.test(await text('#micTargetMsg')) && await p.evaluate(() => !window.__shred.S.food.microTargets));
    await p.fill('#micTargetIn', '27'); await p.click('[data-mictarget="fe"] button[type=submit]'); await settle();
    { const fe2 = (await rows()).find(r => r.key === 'fe');
      check('…27 mg is taken: the row is measured against it and marked as her own target', /of 27 mg/.test(fe2.text.replace(/\u00a0/g, ' ')) && /your own target/.test(fe2.text) && await p.evaluate(() => window.__shred.S.food.microTargets?.fe?.v === 27), fe2.text);
      check('…the line under the row names both figures', /Measured against the target you entered from your doctor or dietitian\. The general amount is 18 mg\./.test(await text('[data-micown="fe"]')) && await p.inputValue('#micTargetIn') === '27'); }
    check('…the other rows keep the general amounts', /of 1000\s*mg/.test((await rows()).find(r => r.key === 'ca').text.replace(/\u00a0/g, ' ')) && !/your own target/.test((await rows()).find(r => r.key === 'ca').text));
    check('…wording rules hold with the field open', !BAD.test(await text('#foodMicros')), (await text('#foodMicros')).match(BAD));
    await flags(null); await redraw('day');
    check('target switch off again: the saved target is ignored and iron is back against 18 mg', /of 18 mg/.test((await rows()).find(r => r.key === 'fe').text.replace(/\u00a0/g, ' ')) && !(await p.$('[data-micmine]')));
    await flags({ microsDoctorTargets: true }); await redraw('day'); await p.click('#foodMicros [data-mic="fe"]'); await settle();
    await p.click('[data-mictargetclear="fe"]'); await settle();
    check('"Use the general amount" removes her target and leaves no empty record behind', /of 18 mg/.test((await rows()).find(r => r.key === 'fe').text.replace(/\u00a0/g, ' ')) && await p.evaluate(() => !('microTargets' in window.__shred.S.food)));
    await flags(null);

    // 8d. Urdu for the card (js/micros-ur.js). NOT read by a native reader: this checks that it is shown, not that it reads well.
    await seed('home', { pregnant: false }); await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.food.lang = 'ur'; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await openFood(); await p.click('#foodMicros > summary'); await settle();
    check('Urdu chosen, Urdu switch off (as shipped): the card stays in English', /The main ones/i.test(await text('#micMain')) && /Reference amounts are for women 19–30\./.test(await text('#micBasis')) && !(await p.$('#micUrNote')), await text('#micBasis'));
    await flags({ microsUrdu: true, microsGapFoods: true, microsTrend: true }); await redraw('day');
    await p.click('#micAll > summary'); await settle(); await p.click('#micWhy > summary'); await settle();
    { const body = await text('#microsBody'), title = await text('#foodMicros > summary');
      check('Urdu switch on: the title, the rows and the basis line are in Urdu', /وٹامنز اور معدنیات/.test(title) && /اہم ترین/.test(await text('#micMain')) && /آئرن/.test(await text('[data-mickey="fe"]')) && /حوالہ جاتی مقداریں خواتین 19–30 کے لیے ہیں۔/.test(await text('#micBasis')), await text('#micBasis'));
      check('…figures and units stay as they are, the reference amount first ("18 mg میں سے …")', /18\s*mg\s*میں سے\s*[\d.]+\s*mg/.test((await text('[data-mickey="fe"]')).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ')), await text('[data-mickey="fe"]'));
      check('…the card says, in Urdu, that the Urdu has not been checked by a native reader', /یہ اردو ترجمہ ابھی کسی اہلِ زبان نے چیک نہیں کیا۔/.test(await text('#micUrNote')));
      // English words left: food names, sources and units stay; a sentence of three or more English words in a row does not.
      const KEEPS = /USDA FoodData Central|Dietary Reference Intakes \(US National Academies; tables from the NIH Office of Dietary Supplements\)|Adequate Intake|Institute of Medicine|World Health Organization|NHS/g;
      const leftover = await p.evaluate(keep => { const out = [], w = document.createTreeWalker(document.querySelector('#microsBody'), NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) { const el = n.parentElement; if (!el.getClientRects().length || el.closest('#micGap .list b, bdi')) continue; const t = n.nodeValue.replace(new RegExp(keep, 'g'), ' '); if (/([A-Za-z]{2,}[ ,]+){2}[A-Za-z]{2,}/.test(t) && !el.closest('#micShare, #micMore')) out.push(t.trim().slice(0, 80)); }
        return out; }, KEEPS.source);
      check('…no English sentence is left on the open card (food names, sources and units apart)', leftover.length === 0, leftover);
      check('…the foods block is in Urdu too', /اس ہفتے حوالہ جاتی مقدار سے کم/.test(await text('#micGap')) || !(await p.$('#micGap')), await text('#micGap'));
      check('…and nothing wider than the phone, no empty values', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1) && !/undefined|NaN|\bnull\b|\{\d*\}/.test(body), body.match(/undefined|NaN|\bnull\b|\{\d*\}/)); }
    await redraw('trend');
    check('…the "Weeks" view is in Urdu too', /یہ ہفتہ/.test(await text('#micTrend')) && /ہفتے/.test(await text('[data-micspan="4"]')), await text('#micTrend'));
    await redraw('day');
    await flags(null); await p.evaluate(() => { window.__shred.S.food.lang = 'en'; const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.food.lang = 'en'; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });

    // Accessibility (axe), when available.
    await seed('home', { pregnant: false }); await openFood(); await p.click('#foodMicros > summary'); await settle(); await p.click('#foodMicros [data-mic="fe"]'); await settle();
    if (process.env.AXE_PATH && fs.existsSync(process.env.AXE_PATH)) {
      await p.addScriptTag({ content: fs.readFileSync(process.env.AXE_PATH, 'utf8') });
      const v = await p.evaluate(async () => (await window.axe.run('#foodMicros', { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(x => `${x.id}: ${x.nodes.length}`));
      check('no accessibility violations on the open card (axe, WCAG A and AA)', v.length === 0, v.join(' | '));
    } else console.log('note: axe not available (AXE_PATH unset), accessibility scan skipped');
    check('saved state gained no new top-level key', await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return !('micros' in S) && !('micros' in (S.food || {})); }));
  } catch (e) { check('run completed', false, e.message); }
  check('no request left for the USDA site', outside.length === 0, outside.join(' '));
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `micros-ui: ${fails} FAILED (${passes} passed)` : `micros-ui: all ${passes} pass`);
  process.exitCode = fails ? 1 : 0;
})();
