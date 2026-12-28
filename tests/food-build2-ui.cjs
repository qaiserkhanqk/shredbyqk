// Build 2, nutrition, on the Food tab (js/food-build2-ui.js; 23 Dec 2026), at 375×667.
// "Again" in search (one tap for last time's amount), picks from a searched restaurant that fit what is left, a hand
// measure on the portion sheet, the travel-day card, the plan's fibre line, the weigh-in card after a gap, and the day
// brain's food tips with "Not today". Calorie-free mode is checked on every new number.
// The tips are drawn from a STUBBED day-brain decision (the test re-initialises the module with its own hooks source);
// everything else runs through the app's own wiring.
// Run only through the shared lock: run-browser.sh "$PWD" tests/food-build2-ui.cjs Asia/Dubai
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : ''}`); ok ? passes++ : fails++; };
const BAD = /\baccura|validat|diagnos|\btreat|\bcure|unlock|elevate|revolutionis|game-changer|deficien|\bbmi\b|helpline|undefined|NaN|\bnull\b/i;

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts|openai|anthropic|usda/, r => r.fulfill({ status: 404, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const settle = (ms = 350) => p.waitForTimeout(ms);
  const seed = (o = {}) => p.evaluate(async o => {
    const N = await import('/js/nutrition.js');
    const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(), D = 864e5;
    Object.assign(S.profile, { weightKg: 70, heightCm: 172, age: 30, sex: 'male', dietGoal: 'maintain', trainShift: 'off', kcalAdjust: 0 }, o.profile || {});
    S.prefs ||= {}; S.prefs.noCalories = !!o.noCal;
    S.food ||= {}; S.food.log = []; S.food.incomplete = {}; S.food.dayTags = {}; delete S.food.tipsOff;
    let n = 0;
    const put = (ref, opts, daysAgo, meal, hour, label) => { const e = N.estimate(ref, opts), t = new Date(now - daysAgo * D); t.setHours(hour, 0, 0, 0);
      S.food.log.push({ id: 'b2' + (n++), at: t.getTime(), meal, source: 'fixture', ref, opts, name: N.lookup(ref).name, label, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre ?? null, low: e.low ?? e.kcal, high: e.high ?? e.kcal }); };
    for (const d of [1, 2, 3]) { put({ t: 'dish', id: 'roti' }, { servings: 2, style: 'home' }, d, 'Lunch', 13, '2 roti'); put({ t: 'dish', id: 'chicken_karahi' }, { servings: 1, style: 'home' }, d, 'Lunch', 13, '1 serving'); }
    if (o.travel) { const t = new Date(now), k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; S.food.dayTags[k] = ['travel']; }
    S.food.weights = o.weighedDaysAgo != null ? [{ at: now - o.weighedDaysAgo * D, kg: 70 }] : []; if (o.weighedDaysAgo != null) S.food.adapt = { ...(S.food.adapt || {}), lastAt: now - o.weighedDaysAgo * D };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, o);
  const openFood = async () => { await p.reload(); await settle(900); for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await settle(400); } await p.click('.tabs [data-tab=food]'); await settle(700); };
  const search = async q => { await p.fill('#foodSearch', q); await p.dispatchEvent('#foodSearch', 'input'); await settle(700); };
  const todayLog = () => p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), d0 = new Date(); d0.setHours(0, 0, 0, 0); return S.food.log.filter(e => e.at >= d0.getTime()).map(e => ({ id: e.ref.id, servings: e.opts?.servings, source: e.source, kcal: e.kcal })); });
  const small = sel => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 30), h: Math.round(r.height), w: Math.round(r.width) }; }).filter(x => x.h < 44), sel);
  try {
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    await p.goto('https://shred.local/'); await settle(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await settle(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });

    // 1. "Again": a home dish by search, the amount from last time, one tap.
    await seed(); await openFood();
    check('no tips card when the day brain has none', await p.evaluate(() => document.querySelector('#foodTips').hidden));
    await search('roti');
    check('typing "roti" offers it again with last time\'s amount', await p.isVisible('#foodAgain [data-again="0"]') && /Roti[\s\S]*2 roti/i.test(await text('#foodAgain')), await text('#foodAgain'));
    check('the chip is a full-size tap target', (await small('#foodAgain .mchip')).length === 0, await small('#foodAgain .mchip'));
    await p.click('#foodAgain [data-again="0"]'); await settle(600);
    const L1 = await todayLog();
    check('one tap logs it today: 2 roti', L1.length === 1 && L1[0].id === 'roti' && L1[0].servings === 2 && L1[0].source === 'again', L1);
    check('the search box is cleared for the next food', await p.inputValue('#foodSearch') === '');

    // 2. Restaurant picks that fit what is left today.
    await search('mcdonalds');
    const picks = await p.evaluate(() => [...document.querySelectorAll('#foodPicks .row')].map(r => ({ t: r.innerText.replace(/\s+/g, ' '), kcal: +((r.querySelector('.r')?.textContent || '').replace(/[^\d]/g, '')) })));
    const left = await p.evaluate(async () => { const T = await import('/js/food-target.js'); const S = JSON.parse(localStorage.getItem('shred_qk_v1')), t = new Date(), k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; return T.dayFoodFigures(S, k).left; });
    check('searching a restaurant shows up to three picks, each within what is left', picks.length >= 1 && picks.length <= 3 && picks.every(x => x.kcal > 0 && x.kcal <= left), { picks, left });
    check('each pick says whose figures it uses', picks.every(x => /the restaurant's own figures|QK estimate from the recipe/.test(x.t)), picks.map(x => x.t));
    check('the picks say what they fit', /fit what you have left today/.test(await text('#foodPicks')), await text('#foodPicks'));
    await p.click('#foodPicks .row'); await settle(600);
    check('tapping a pick opens its portion sheet, labelled with the place', await p.evaluate(() => !document.querySelector('#foodSheet').hidden && /McDonald/.test(document.querySelector('#foodSheetBody .eyebrow')?.textContent || '')), await text('#foodSheetBody'));
    await p.evaluate(() => { const w = document.querySelector('#foodSheet'); if (w && !w.hidden) w.click(); }); await settle(300);
    await search('mcdonalds big mac');
    check('a search that names a dish as well shows no picks: the ordinary results lead', !(await p.$('#foodPicks')) && !!(await p.$('#foodResults [data-menu^="mcdonalds|"]')));
    await search('mcdonalds');
    check('picks never take the place of an ordinary menu row', await p.evaluate(() => !document.querySelector('#foodPicks [data-menu]') && !!document.querySelector('#foodResults [data-menu]')));

    // 3. Calorie-free mode: the same two strips carry no calorie number.
    await seed({ noCal: true }); await openFood(); await search('roti');
    check('calorie-free: "Again" shows the amount and no calorie figure', await p.isVisible('#foodAgain') && !/kcal|\d{3}/.test(await text('#foodAgain')), await text('#foodAgain'));
    await search('mcdonalds');
    check('calorie-free: picks are ranked by protein and show no calories', await p.isVisible('#foodPicks') && !/kcal/i.test(await text('#foodPicks')) && /protein/.test(await text('#foodPicks')), await text('#foodPicks'));
    await p.fill('#foodSearch', ''); await p.dispatchEvent('#foodSearch', 'input'); await settle(300);

    // 4. Travel day.
    await seed({ travel: true }); await openFood();
    check('a day tagged Travel gets a calm card: targets stay, nothing to make up', /Travel day/.test(await text('#foodCare')) && /targets stay the same and nothing needs making up/.test(await text('#foodCare')), await text('#foodCare'));
    check('the travel card has no number in it', !/\d/.test((await text('#foodCare')).replace(/Travel day[\s\S]*?$/, m => m).split('\n').filter(l => /travel|eat|water|pack/i.test(l)).join(' ')));

    // 5. A hand measure on the portion sheet.
    await seed(); await openFood(); await search('chicken breast');
    const ing = await p.evaluate(() => { const b = [...document.querySelectorAll('#foodResults [data-ref]')].find(x => { try { const r = JSON.parse(x.dataset.ref); return r.t === 'ing' && r.id === 'chickenBreast'; } catch { return false; } }); if (b) b.click(); return !!b; });
    await settle(600);
    if (ing) {
      check('the portion sheet offers a hand measure, sourced', await p.isVisible('#fsHand [data-hand]') && /about 120 g raw/.test(await text('#fsHand')) && /starting point/.test(await text('#fsHand')), await text('#fsHand'));
      check('the hand chip is a full-size tap target', (await small('#fsHand .mchip')).length === 0, await small('#fsHand .mchip'));
      await p.click('#fsHand [data-hand]'); await settle(400);
      check('tapping it sets the grams', await p.evaluate(() => [...document.querySelectorAll('input')].some(i => i.offsetParent && String(i.value) === '120')), await p.evaluate(() => [...document.querySelectorAll('input')].filter(i => i.offsetParent).map(i => i.id + '=' + i.value).join(' ')));
      await p.evaluate(() => { const w = document.querySelector('#foodSheet'); if (w && !w.hidden) w.click(); }); await settle(300);
    } else check('chicken breast is found by search', false, await text('#foodResults'));

    // 6. The weigh-in card after a gap.
    await seed({ weighedDaysAgo: 30 }); await openFood(); await p.evaluate(() => { document.querySelector('#foodRest').open = true; }); await p.click('#foodMore > summary'); await settle();
    const wt = await text('#foodWeight');
    check('after a month away the check-in card is kind: nothing to catch up on', /about 4 weeks since your last weigh-in/.test(wt) && /Your targets stayed the same/.test(wt) && !!(await p.$('#adaptBack')), wt);

    // 7. The day brain's food tips, from a stubbed decision.
    await seed(); await openFood();
    await p.evaluate(async () => {
      const B2 = await import('/js/food-build2-ui.js'), H = await import('/js/brain-hooks.js'), N = await import('/js/nutrition.js');
      const S = window.__shred.S;
      const decision = { changes: [{ setting: 'food', value: 'iron', text: 'Iron-rich food today: meat, lentils or spinach, with some vitamin C', rule: 'test' }, { setting: 'food', value: 'protein', text: 'A protein-rich snack after training', rule: 'test' }] };
      window.__b2 = { toasts: [], searched: null };
      B2.initBuild2({ S, persist: () => localStorage.setItem('shred_qk_v1', JSON.stringify(S)), toast: m => window.__b2.toasts.push(m), rerender: () => {}, hooks: () => H.todayHooks(decision), guards: () => window.__b2.guards || {}, noCal: () => false, ramadan: () => false, viewDays: () => 0,
        allowDish: () => true, hasDish: id => !!N.DISH[id], dishName: id => N.DISH[id]?.name || id, setSearch: q => { window.__b2.searched = q; }, openMenu: () => {}, log: () => S.food.log, logItems: () => {}, allowItem: () => true, outBudget: () => null, signals: () => null, targets: () => N.targets(S.profile), fmt: n => String(Math.round(n)) });
      B2.renderTips();
    });
    await settle(300);
    const tipRows = () => p.evaluate(() => [...document.querySelectorAll('#foodTips .tip-row')].map(r => r.dataset.tipkey));
    check('two flags from the day brain show as two one-line tips', (await tipRows()).join() === 'food.iron,food.protein' && /Worth doing today/i.test(await text('#foodTips')), await text('#foodTips'));
    check('every tip button is a full-size tap target', (await small('#foodTips button')).length === 0, await small('#foodTips button'));
    check('the tips card fits the screen width', await p.evaluate(() => document.querySelector('#foodTips').scrollWidth <= document.querySelector('#foodTips').clientWidth + 1 && document.documentElement.scrollWidth <= 376));
    await p.click('#foodTips [data-tipfind="food.iron"]'); await settle(300);
    const chips = await p.evaluate(() => [...document.querySelectorAll('#foodTips [data-tipdish]')].map(x => x.textContent.trim()));
    check('"find" opens up to three dishes from the app\'s own data', chips.length >= 1 && chips.length <= 3, chips);
    await p.click('#foodTips [data-tipdish]'); await settle(300);
    check('tapping a dish puts it in the search box', await p.evaluate(() => typeof window.__b2.searched === 'string' && window.__b2.searched.length > 2));
    await p.click('#foodTips [data-tipoff="food.iron"]'); await settle(300);
    check('"Not today" hides that tip and keeps the other', (await tipRows()).join() === 'food.protein' && await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food.tipsOff.keys.join() === 'food.iron'));
    await p.evaluate(async () => { window.__b2.guards = { noProteinBoost: true }; (await import('/js/food-build2-ui.js')).renderTips(); }); await settle(200);
    check('a kidney guard removes the protein tip: the card goes away', await p.evaluate(() => document.querySelector('#foodTips').hidden));
    check('saved state gained no new top-level key', await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return !('tipsOff' in S) && !('foodTips' in S); }));

    // Wording on everything drawn.
    const all = await p.evaluate(() => ['#foodTips', '#foodCare', '#foodWeight', '#foodPlan'].map(s => document.querySelector(s)?.innerText || '').join('\n'));
    check('none of the words we never use', !BAD.test(all), all.match(BAD)?.[0]);
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `food-build2-ui: ${fails} FAILED (${passes} passed)` : `food-build2-ui: all ${passes} pass`);
  process.exitCode = fails ? 1 : 0;
})();
