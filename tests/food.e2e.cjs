// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Food screen end to end: targets, search → sheet → log, bread families, places and "Add a place",
// water, one-tap photo (mocked recognition server), and QK's weekly report.
// Run: node tests/food.e2e.cjs [screenshot-dir]   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const num = s => +String(s).replace(/[^\d]/g, '');

(async () => {
  const b = require('./browser.cjs').pinFullSignUp(await chromium.launch()); // 21 Dec 2026: full sign-up fixture (see tests/browser.cjs)
  require('./browser.cjs').savedFonts(b); // 31 Dec 2026: fonts from the saved copy, like the other screen tests; on slow internet Google Fonts alone outlasted the 30 s page load
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await require('./browser.cjs').withUrdu(ctx); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
  // Folded sections (diet-plan form, supplement guide) open for the test run: it checks what's inside them.
  await ctx.addInitScript(() => { try { localStorage.setItem('qk_unfold', '1'); localStorage.setItem('shred_food_cloud_v1', JSON.stringify({ v: 2, by: { none: { at: 1 } } })); /* 20 Dec 2026: consent is per account now (js/owner.js consentOf); the phone-wide shred_ai_food_ok_v1 yes no longer counts alone, so the fixture gives the signed-out person's own earlier yes */ /* the AI-food consent (js/foodphoto.js aiConsent) was given earlier */ } catch {} });
  let visionCalls = 0, lastVision = null;
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    if (p === '/food-vision') { // stands in for tools/food-vision-server.mjs: three samples that mostly agree
      visionCalls++;
      const body = JSON.parse(r.request().postData() || '{}'); lastVision = body;
      const it = (dish, servings, extra = {}) => ({ dish, servings, meat_share: 'normal', oil: 'normal', confidence: 0.9, other_name: '', alternative: 'none', ...extra });
      // With a note saying "2 naan", the stand-in model counts two.
      const naan = /2 naan/.test(body.hint || '') ? 2 : 1;
      const samples = [[it('chicken_karahi', 1, { oil: 'oily' }), it('naan', naan, { alternative: 'roghni_naan' })], [it('chicken_karahi', 1.5, { oil: 'oily' }), it('naan', naan, { alternative: 'roghni_naan' })], [it('chicken_karahi', 1), it('naan', naan), it('raita', 1)]]
        .map(items => ({ items, setting: 'unsure', scene: 'plate' }));
      if (/table/.test(body.hint || '')) samples.forEach(x => { x.scene = 'shared'; x.items = [it('chicken_karahi', 4)]; });
      if (/stall/.test(body.hint || '')) samples.forEach(x => { x.scene = 'cooking_or_display'; x.items = [it('naan', 15)]; });
      return r.fulfill({ status: 200, body: JSON.stringify({ samples }), headers: { 'content-type': 'application/json' } });
    }
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  // Open Food Facts stand-in: one made-up product.
  await ctx.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
    body: JSON.stringify({ status: 1, product: { product_name: 'Test Biscuit', brands: 'Brand A', serving_quantity: '25', serving_size: '1 pack (25 g)', nutriments: { 'energy-kcal_100g': 480, proteins_100g: 6.5, carbohydrates_100g: 68, fat_100g: 20 } } }) }));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const sheetKcal = async () => num(await p.textContent('#fsResult .kbig'));
  const rows = () => p.$$('#foodLog .row');

  await p.goto('https://shred.local/');
  // complete brief 13 Dec 2026 §2: nine-stage sign-up via the shared helper. The old Monday tap on the plan screen is
  // dropped: "Use my plan" now saves the training-day count from the days on the review (the old flow kept 3 even after
  // the tap left 2), so the plan's default three days keep the 3-training-day target this file was written against.
  // 23 Dec 2026 (audit finding 1): the calorie figures below (2,610 and the rest) are the male equation's. They used to come
  // from the hidden 'male' default; now the person has to have said so, or a middle estimate is used (2,500 here).
  await signUp(p, { goal: 'muscle', name: 'Sara', gender: 'man' });
  // No photo server yet: Snap is hidden rather than shown and useless (QK's phone, 2026-11-30).
  // 19 Dec 2026 (QK final brief §6): the Home camera button is removed; Snap lives on Nutrition only.
  check('today: no "Snap meal" button on Home', !(await p.$('#snapMeal')));
  await p.click('#meBtn'); await p.click('#profileCard summary');
  await p.fill('#pHeight', '178'); await p.dispatchEvent('#pHeight', 'change');

  await p.click('.tabs [data-tab=food]');
  check('food tab opens', await p.isVisible('#food'));
  // 27 Dec 2026, deliberate (QK: simplify Nutrition): the tab carries the name; the page has one title, no small line above it.
  check('the tab is called Nutrition (it said Food) and the page has one title', /Nutrition/i.test(await p.textContent('.tabs [data-tab=food]')) && (await p.$$('#food .page-head h1')).length === 1);
  await p.waitForFunction(() => document.querySelector('#foodToday')?.textContent.trim(), null, { timeout: 8000 }).catch(() => {}); // the page draws itself just after the tab opens
  { const ft = await p.textContent('#foodToday'); check('no targets yet → asks for what is missing: only the weight (height and age were given above; it asks for the missing ones only)', /Add your weight to see how much to eat/.test(ft), ft.replace(/\s+/g, " ").slice(0, 300)); }
  // UX sweep 2026-12-05: "Set my targets" opens the folded form and goes to the first empty box; height is in the form.
  check('no targets yet → "Set my targets" button on the calories card', await p.isVisible('#foodToday [data-settargets]'));
  // UX sweep #9-#11 (QK, 2026-12-05 "fix all"): before targets, the plan card is one line with the same button, the supplement
  // guide waits, nothing says "QK" for what the app does, and "What the app has learned" sits last on the page.
  { const r = await p.evaluate(() => { const plan = document.querySelector('#foodPlan'), card = plan.closest('.plan-card'), kids = [...document.querySelector('#food').children];
      return { txt: plan.textContent, btn: !!plan.querySelector('[data-settargets]'), suppHidden: document.querySelector('#foodSupp').hidden, afterLog: !!(document.querySelector('#foodLog').compareDocumentPosition(card) & 4), // 26 Dec 2026, deliberate (QK: extremely simple Nutrition): the plan and what the app has learned sit in "More", so order is read from the page
       
        memLast: document.querySelector('#foodMore').compareDocumentPosition(document.querySelector('#foodMemory')) & 4 ? 'foodMemory' : 'foodMore' }; });
    check('no targets: the diet plan card says the app builds the plan, has a Set my targets button, and sits below Today\'s food', /the app builds your plan/.test(r.txt) && !/QK/.test(r.txt) && r.btn && r.afterLog, JSON.stringify(r));
    check('no targets: the supplement guide waits until targets exist', r.suppHidden, JSON.stringify(r));
    check('"What the app has learned" comes after the weight and targets fold', r.memLast === 'foodMemory', r.memLast); }
  await p.evaluate(() => { document.querySelector('#foodTargets').open = false; });
  await p.click('#foodToday [data-settargets]'); await p.waitForTimeout(300);
  // 23 Dec 2026, deliberate change (audit 2026-12-22, journey finding 3): with weight or age missing, "Set my targets"
  // now asks for just the missing ones in one step (js/health-intake-ui.js openBodyAsk) instead of opening the long
  // targets form at the bottom of the page. "Not now" closes it; the targets form is still there and is used below.
  check('"Set my targets" asks for what is missing in one step, starting at weight', await p.isVisible('#bodyAsk') && await p.evaluate(() => document.activeElement?.id) === 'ba_weightKg' && !(await p.$('#ba_heightCm')), await p.evaluate(() => document.activeElement?.id));
  await p.click('#bodyAskLater'); await p.waitForTimeout(150);
  check('"Not now" closes it and saves nothing', !(await p.isVisible('#bodyAsk')) && !(await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).profile.weightKg > 0)));
  check('Your targets shows the height from Profile', await p.inputValue('#tHeight') === '178');
  await p.evaluate(() => { document.querySelector('#foodTargets').open = false; });
  await p.click('#foodTargets summary');
  await p.fill('#tWeight', '80'); await p.dispatchEvent('#tWeight', 'change');
  await p.fill('#tAge', '30'); await p.dispatchEvent('#tAge', 'change');
  // 16 Dec 2026: the target is read from the calorie summary ("of 2,610 kcal"); the "Calories x/2,610" cell was removed
  // as a duplicate (UX master brief P0 §4). Same number, same rule.
  // 29 Dec 2026: 2,610 → 2,710. New plans are Monday to Friday (QK), so two more training days: 2 × 4 kcal × 80 kg ÷ 7 × 1.10 = 100.
  check('targets shown (sign-up goal: build muscle → +10%; "lightly active" step band, 2026-11-28)', /\/\s?2,710/.test(await p.textContent("#foodToday")), await p.textContent('#tSummary'));
  check('calories card: "Left" shows the number once, without repeating the target under it', !/\//.test(await p.textContent('#foodToday .food-sum .left')), await p.textContent('#foodToday .food-sum .left'));
  { await p.fill('#tHeight', '160'); await p.dispatchEvent('#tHeight', 'change');
    check('height changed under Your targets changes the calories and Profile', !/\/ ?2,610/.test(await p.textContent("#foodToday")) && await p.inputValue('#pHeight') === '160', await p.textContent('#tSummary'));
    await p.fill('#tHeight', '178'); await p.dispatchEvent('#tHeight', 'change'); }

  // Search → sheet → log
  await p.fill('#foodSearch', 'karahi');
  // Since fx-foods2 restaurant items ("Student Biryani · Chicken karahi") also contain chicken_karahi; pick the home-style dish
  // exactly. Restaurant items have a fixed recipe, so they rightly have no "Who cooked it?" choice.
  check('search shows QK estimates (not "Desi model")', /QK estimate/.test(await p.textContent('#foodResults')) && !/Desi model/.test(await p.textContent('#foodResults')));
  await p.click('#foodResults [data-ref*=\'"id":"chicken_karahi"\']');
  const home = await sheetKcal();
  await p.click('#foodSheet [data-key=style] [data-v=restaurant]');
  const rest = await sheetKcal();
  check('restaurant karahi shows more calories than home', rest > home, `${home} → ${rest}`);
  await p.click('#foodSheet [data-step="0.5"]');
  // Katori of meat curry is 240 g (LFAC 2024: karahi cup = 240 g; FNDDS curry cup 240 g).
  check('portion stepper shows grams', /1½ katori \(≈360 g\)/.test(await p.textContent('#fsServe')));
  check('food sheet: a "‹ Back" bar like the other sheets (it closed only on a tap outside)', await p.isVisible('#foodSheet [data-sheetback]'));
  await p.click('#fsSave');
  check('logged entry appears', /Chicken karahi/.test(await p.textContent('#foodLog')));
  { // UX sweep 2026-12-05: Back and Escape close the food sheet without saving.
    const n = (await rows()).length;
    await p.fill('#foodSearch', 'karahi'); await p.click('#foodResults [data-ref*=\'"id":"chicken_karahi"\']');
    await p.click('#foodSheet [data-sheetback]'); await p.waitForTimeout(100);
    check('food sheet: Back closes it and saves nothing', await p.$eval('#foodSheet', e => e.hidden) && (await rows()).length === n);
    await p.click('#foodResults [data-ref*=\'"id":"chicken_karahi"\']'); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    check('food sheet: Escape closes it too', await p.$eval('#foodSheet', e => e.hidden));
    await p.click('#foodClear'); }

  // "Roti" can be any bread: one tap to say which one.
  await p.fill('#foodSearch', 'roti'); await p.click('#foodResults [data-ref*=\'"roti"\']');
  check('bread sheet shows the bread family', (await p.$$('#foodSheet [data-fam]')).length >= 10);
  const roti = await sheetKcal();
  await p.click('#foodSheet [data-fam=roghni_naan]');
  check('switching roti → roghni naan changes the title and calories', /Roghni naan/.test(await p.textContent('#foodSheetBody h2')) && await sheetKcal() > roti * 2, `${roti} → ${await sheetKcal()}`);
  await p.click('#foodSheet [data-step="0.5"]'); await shot('2-family');
  await p.click('#fsSave');
  check('roghni naan logged', /Roghni naan/.test(await p.textContent('#foodLog')));

  // Places: chains and carts
  await p.fill('#foodSearch', 'kfc zinger');
  check('"kfc zinger" finds the KFC menu item', /Zinger Burger/.test(await p.textContent('#foodResults')) && /KFC/.test(await p.textContent('#foodResults .ftag.place')));
  await shot('1-search');
  await p.click('#foodResults [data-menu^="kfc|"]');
  check('menu item sheet is labelled with the place', /KFC/.test(await p.textContent('#foodSheetBody .eyebrow')));
  await p.click('#fsSave');
  check('menu item logged with the place name', /KFC · Zinger Burger/.test(await p.textContent('#foodLog')));
  await p.fill('#foodSearch', 'gol gappay'); await p.waitForFunction(() => /gol gappay cart/.test(document.querySelector('#foodResults')?.textContent || ''), null, { timeout: 3000 }).catch(() => {});
  check('street cart items are searchable', /Chaat and gol gappay cart/.test(await p.textContent('#foodResults')));

  // Add a place
  await p.fill('#foodSearch', 'chicken cheese burger');
  await p.click('#addPlaceBtn');
  await p.fill('#plName', 'Ali Burger Cart');
  await p.dispatchEvent('#plItem', 'input');
  check('add a place suggests the closest dishes', (await p.$$('#plSuggest [data-pick]')).length >= 2, await p.textContent('#plSuggest'));
  await p.click('#plSuggest [data-pick=chicken_burger]'); await p.click('#plNext');
  check('then the normal portion sheet', await p.isVisible('#fsSave') && /Ali Burger Cart/.test(await p.textContent('#foodSheetBody h2')));
  await p.click('#fsSave');
  check('added and logged', /Ali Burger Cart · chicken cheese burger/i.test(await p.textContent('#foodLog')));
  await p.fill('#foodSearch', 'ali burger');
  check('the new place is searchable next time', /Ali Burger Cart/.test(await p.textContent('#foodResults')));
  await p.fill('#foodSearch', ''); await p.dispatchEvent('#foodSearch', 'input');

  // Water
  // 15 Dec 2026 (launch brief §05): water and steps sit below the food log (#foodDaily), so the plan and supplements lead.
  await p.click('#foodDaily [data-water="1"]'); await p.click('#foodDaily [data-water="1"]');
  check('water is in litres: two +250 ml taps → 0.5 L of 2.75 L', /0\.5 L \/ 2\.75 L/.test(await p.textContent('#waterNow')), await p.textContent('#waterNow'));
  await p.click('#foodDaily [data-water="2"]'); await p.click('#foodDaily [data-water="2"]'); await p.click('#foodDaily [data-water="1"]');
  check('one water control only: no second box to type litres into', !(await p.$('#waterCustom')));
  check('water: +500 ml twice and +250 ml add up (1.75 L)', /1\.75 L \/ 2\.75 L/.test(await p.textContent('#waterNow')), await p.textContent('#waterNow'));


  // Type (or say) the whole meal
  // QK's phone, 2026-11-30: a list with no numbers or "aur", typed or in Hindi script, said "No match" for all of it.
  for (const list of ['nihari paratha pancakes french toast lassi chai', 'निहारी पराठा पैनकेक फ्रेंच टोस्ट लस्सी चाय']) {
    await p.fill('#foodSearch', list); await p.waitForSelector('#mealAddAll', { timeout: 2000 }).catch(() => {});
    const card = await p.isVisible('#mealAddAll') ? await p.innerText('#foodResults') : '';
    check(`list "${list}" → one card with all 6 foods`, ['Nihari', 'paratha', 'Pancakes', 'French toast', 'lassi', 'Chai'].every(w => card.toLowerCase().includes(w.toLowerCase())) && !/No match/.test(await p.textContent('#foodResults')), card.slice(0, 200));
  }
  // QK's phone, 2026-11-30: the meal card, then a search for one food it missed: the meal must not vanish.
  await p.fill('#foodSearch', 'nihari paratha chai');
  // Search waits for a short pause after typing (js/food.js throttled): wait for this 3-food card, not the 6-food one before it.
  await p.waitForFunction(() => { const t = document.querySelector('#foodResults')?.innerText.toLowerCase() || ''; return !!document.querySelector('#mealAddAll') && t.includes('chai') && !t.includes('pancakes'); }, null, { timeout: 4000 }).catch(() => {});
  await p.fill('#foodSearch', 'samosa'); await p.waitForTimeout(300);
  check('meal not added yet stays on screen while searching another food', await p.isVisible('#heldAdd') && /nihari/i.test(await p.innerText('#foodResults')));
  await p.fill('#foodSearch', ''); await p.dispatchEvent('#foodSearch', 'input'); await p.waitForTimeout(200);
  check('…and with the search box empty', await p.isVisible('#heldAdd'));
  { const before = (await rows()).length; await p.click('#heldAdd'); await p.waitForTimeout(300);
    check('"Add these 3" logs the held meal', (await rows()).length === before + 3 && !(await p.isVisible('#heldAdd')), `${before} → ${(await rows()).length}`);
    for (let i = 0; i < 3; i++) { const del = await p.$('#foodLog .row [data-del]'); if (del) { await del.click(); await p.waitForTimeout(80); } } }
  // Said several foods: each one can be changed on the card before adding (QK, 2026-12-04: "no option to tap on chole or biryani").
  { await p.fill('#foodSearch', 'do roti chole aur biryani'); await p.waitForSelector('#mealAddAll', { timeout: 2000 }).catch(() => {});
    const items = await p.$$('#foodResults .meal-item');
    check('voice/typed meal: every food has its own − / + and can be tapped', items.length === 3 && (await p.$$('#foodResults [data-mealstep]')).length === 6 && (await p.$$('#foodResults [data-mealedit]')).length === 3, `${items.length} items`);
    const itemText = i => p.$$eval('#foodResults .meal-item', (els, j) => els[j].textContent, i);
    const idx = re => p.$$eval('#foodResults .meal-item', (els, src) => els.findIndex(e => new RegExp(src, 'i').test(e.textContent)), re);
    const ri = await idx('roti'), bi = await idx('biryani');
    await p.click(`#foodResults [data-mealstep="${ri}:1"]`); await p.waitForTimeout(250);
    check('+ on roti: 2 → 3 roti', /3\s*roti/i.test(await itemText(ri)), await itemText(ri));
    await p.click(`#foodResults [data-mealstep="${bi}:-1"]`); await p.waitForTimeout(250);
    check('− on biryani: half a plate', /½|0\.5|half/i.test(await itemText(bi)), await itemText(bi));
    await p.click(`#foodResults [data-mealedit="${ri}"]`); await p.waitForTimeout(250);
    check('tapping a food opens its full food sheet', await p.isVisible('#foodSheet'));
    await p.evaluate(() => { document.querySelector('#foodSheet').hidden = true; });
    const before = (await rows()).length; await p.click('#mealAddAll'); await p.waitForTimeout(300);
    const log = await p.innerText('#foodLog');
    check('Add all logs the changed amounts', (await rows()).length === before + 3 && /3\s*roti/i.test(log), log.slice(0, 300));
    for (let i = 0; i < 3; i++) { const x = await p.$('#foodLog .row [data-del]'); if (x) { await x.click(); await p.waitForTimeout(80); } } }
  await p.fill('#foodSearch', 'do roti aur kfc zinger'); await p.waitForSelector('#mealAddAll', { timeout: 2000 }).catch(() => {}); // search runs at once, then at most every 160 ms while typing
  check('typed meal → one "Log this meal" card', await p.isVisible('#mealAddAll') && /KFC · Zinger Burger/.test(await p.textContent('#foodResults .meal-card')));
  await p.click('#mealAddAll');
  check('Add all logs every item', /KFC · Zinger Burger/.test(await p.textContent('#foodLog')) && /Roti \/ chapati/.test(await p.textContent('#foodLog')));
  check('voice button is there (falls back to typing without speech support)', await p.isVisible('#foodVoice'));
  { // Plate check on a typed (or said) meal: ✕ takes a dish off before anything is saved
    const n0 = (await rows()).length;
    await p.fill('#foodSearch', 'chai aur samosa'); await p.waitForSelector('#mealAddAll', { timeout: 2000 }).catch(() => {});
    check('typed meal: "Check your plate", nothing saved yet', /Check your plate/.test(await p.textContent('#foodResults .meal-card')) && (await rows()).length === n0);
    await p.click('#foodResults [data-mealdel="0"]'); await p.waitForTimeout(250);
    check('typed meal: ✕ takes one dish off the card', (await p.$$('#foodResults .meal-card .meal-item')).length === 1);
    await p.click('#mealAddAll'); await p.waitForTimeout(250);
    check('typed meal: "Log it" saves only what is left', (await rows()).length === n0 + 1, `${n0} → ${(await rows()).length}`); }
  { // UX sweep 2026-12-05: the plate check says which meal it logs into, and another meal is one tap (a late lunch typed at 4 pm went to Snack).
    const headKcal = async m => p.$$eval('#foodLog .meal-head', (hs, m) => { const h = hs.find(x => x.querySelector('.eyebrow')?.textContent.trim().toLowerCase() === m.toLowerCase()); return h ? +(h.querySelector('.data')?.textContent || '0').replace(/[^\d]/g, '') : -1; }, m); // 27 Dec 2026, deliberate: an empty meal no longer shows "0 kcal", so no figure means nothing logged there
    await p.fill('#foodSearch', 'chai aur samosa'); await p.waitForSelector('#mealAddAll', { timeout: 2000 }).catch(() => {});
    const chips = await p.$$eval('#foodResults [data-platemeal]', bs => bs.map(b => ({ m: b.dataset.platemeal, on: b.getAttribute('aria-pressed') === 'true' })));
    check('plate check: "Which meal?" with one meal chosen', chips.length >= 3 && chips.filter(c => c.on).length === 1, JSON.stringify(chips));
    const other = chips.find(c => !c.on).m, k0 = await headKcal(other);
    await p.click(`#foodResults [data-platemeal="${other}"]`); await p.waitForTimeout(200);
    check('plate check: tapping a meal chooses it', await p.$eval(`#foodResults [data-platemeal="${other}"]`, b => b.getAttribute('aria-pressed') === 'true'));
    await p.click('#mealAddAll'); await p.waitForTimeout(250);
    check('plate check: the meal goes into the chosen meal', await headKcal(other) > k0, `${other}: ${k0} → ${await headKcal(other)}`); }
  { // − at the smallest amount takes a dish off (QK's phone, 2026-12-05: minus only lowered it)
    await p.fill('#foodSearch', 'chai aur samosa'); await p.waitForSelector('#mealAddAll', { timeout: 2000 }).catch(() => {});
    for (let i = 0; i < 4 && (await p.$$('#foodResults .meal-card .meal-item')).length === 2; i++) { await p.click('#foodResults [data-mealstep="0:-1"]'); await p.waitForTimeout(200); }
    check('typed meal: − at the smallest amount takes the dish off', (await p.$$('#foodResults .meal-card .meal-item')).length === 1);
    await p.fill('#foodSearch', 'chai aur samosa aur roti'); await p.waitForTimeout(250);
    check('typed meal: a dish taken off stays off when more words come', (await p.$$('#foodResults .meal-card .meal-item')).length === 2 && !/Chai/.test(await p.textContent('#foodResults .meal-card .list')), await p.textContent('#foodResults .meal-card .list'));
    await p.click('#foodClear'); await p.waitForTimeout(100); }
  { // Say what you ate: a live list while speaking (fake recogniser: the test says the words)
    await p.evaluate(() => {
      window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__rec = this; } stop() { setTimeout(() => this.onend?.(), 10); } abort() { this.onend?.(); } };
      window.__say = t => { const r = [{ transcript: t }]; r.isFinal = false; window.__rec.onresult({ results: [r] }); };
    });
    await p.click('#foodVoice'); await p.waitForTimeout(150);
    await p.evaluate(() => window.__say('aloo chaat')); await p.waitForTimeout(250);
    const live1 = await p.textContent('#foodResults').catch(() => '');
    check('speaking: the first food shows at once, as a live list', /Listening · 1 food so far/.test(live1) && /Aloo chaat/.test(live1), live1.slice(0, 160));
    check('"aloo chaat" is heard as aloo chaat, not aloo gosht', !/Aloo gosht/.test(live1));
    await p.evaluate(() => window.__say('aloo chaat aur aloo gosht')); await p.waitForTimeout(250);
    check('speaking: the list grows as words come', /Listening · 2 foods so far/.test(await p.textContent('#foodResults')));
    await p.click('#foodResults [data-mealdel="1"]'); await p.waitForTimeout(150);
    await p.evaluate(() => window.__say('aloo chaat aur aloo gosht aur do roti')); await p.waitForTimeout(250);
    const live2 = await p.textContent('#foodResults .meal-card .list');
    check('speaking: a dish taken off with ✕ stays off while still speaking', !/Aloo gosht/.test(live2) && /Aloo chaat/.test(live2) && /Roti/.test(live2), live2);
    await p.click('#foodVoice'); await p.waitForTimeout(300);
    check('after the mic stops: "Check your plate" with Log it', /Check your plate/.test(await p.textContent('#foodResults .meal-card')) && await p.isVisible('#mealAddAll'));
    await p.click('#foodClear'); await p.waitForTimeout(100);
    // QK's phone, 2026-12-06: sound-alikes, words written twice, the words in front of him, and a way back.
    await p.click('#foodVoice'); await p.waitForTimeout(150);
    await p.evaluate(() => window.__say('beef nihari, coca, coca, pai pai, pai, kadhai')); await p.waitForTimeout(250);
    const live3 = await p.textContent('#foodResults .meal-card');
    check('speaking: what was heard is shown on the card, repeats dropped', /Heard/i.test(live3) && /“beef nihari, coca, pai, kadhai”/.test(live3), live3.slice(0, 240));
    check('speaking: pai → paye, coca → cola, kadhai → karahi; nothing "didn\'t catch"', /Paye/.test(live3) && /Cola/.test(live3) && /karahi/i.test(live3) && !/Didn.t catch/.test(live3), live3.slice(0, 300));
    check('the card has a Back button', await p.isVisible('#mealBack'));
    await p.click('#mealBack'); await p.waitForTimeout(250);
    await p.evaluate(() => window.__say('roti')).catch(() => {}); await p.waitForTimeout(150);
    check('Back: mic off, box empty, card gone, late words ignored', !(await p.$('#foodResults .meal-card')) && (await p.inputValue('#foodSearch')) === '' && !/Listening/.test(await p.textContent('#foodVoice')), JSON.stringify([!!(await p.$('#foodResults .meal-card')), await p.inputValue('#foodSearch'), await p.textContent('#foodVoice')]));
    await p.evaluate(() => { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; }); }

  // Official chain values
  await p.fill('#foodSearch', 'big mac');
  await p.click('#foodResults [data-menu^="mcdonalds|"]');
  check('official values are labelled with their country', /official values \(McDonald's Singapore\)/.test(await p.textContent('#foodSheetBody .eyebrow')) && await sheetKcal() === 558);
  await p.click('#foodSheet [data-step="0.5"]');
  check('menu items count in items ("1½ × Big Mac" = 837 kcal)', /1½ × Big Mac/.test(await p.textContent('#fsServe')) && await sheetKcal() === 837, `${await p.textContent('#fsServe')} ${await sheetKcal()}`);
  await p.click('#foodSheet', { position: { x: 10, y: 10 } });

  // Barcode (typed, since headless Chrome has no barcode camera)
  await p.click('#foodScan');
  await p.fill('#scanCode', '8964000000001'); await p.click('#scanLook');
  await p.waitForSelector('#fsSave');
  check('barcode → product sheet with label values', /Brand A · Test Biscuit/.test(await p.textContent('#foodSheetBody h2')) && await sheetKcal() === 120);
  await p.click('#fsSave');
  check('packaged food logged', /Test Biscuit/.test(await p.textContent('#foodLog')));
  await p.fill('#foodSearch', 'biscuit');
  check('scanned products are searchable afterwards', /Barcode/.test(await p.textContent('#foodResults')));
  await p.fill('#foodSearch', ''); await p.dispatchEvent('#foodSearch', 'input');

  // Steps
  check('steps are never typed in: no steps box to type into on the website', !(await p.isVisible('#stepsToday').catch(() => false)) && !(await p.$('#stepsBox input')));
  check('steps are not on Nutrition: they sit in Training (QK, 26 Dec 2026)', !(await p.$('#food #stepsBox')));
  await p.evaluate(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Steps: { dailySteps: async ({ days }) => ({ days: Array.from({ length: days }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (days - 1 - i)); return { date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, steps: 6500 + i }; }) }) } } }; });
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(400);
  check('in the app: steps are read from Apple Health by themselves when the app comes to the front', await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('shred_qk_v1')).food.steps).length >= 14));
  await p.evaluate(() => { delete window.Capacitor; });

  // Urdu
  await p.click('#foodLang');
  check('Urdu: heading and direction switch', (await p.textContent('#food h1')) === 'آپ نے کیا کھایا؟' && (await p.getAttribute('#food', 'dir')) === 'rtl');
  check('Urdu: today card labels', /کھایا/.test(await p.textContent('#foodToday')));
  await shot('5-urdu');
  await p.click('#foodLang');
  check('back to English', (await p.textContent('#food h1')) === 'What did you eat?');

  // Photo → the plate check: one screen with each dish, nothing saved until "Log it" (QK, 2026-12-05)
  // Counted in the saved log, not on screen: the test photo carries its own time of day, so before that time the rows
  // sit under a later meal (found running at 6:30 am).
  const logLen = () => p.evaluate(() => window.__shred.S.food.log.length);
  const before = await logLen();
  // Photo recognition is adults only (js/aigate.js, Gemini terms): this test user skipped their age, so set an adult one.
  await p.evaluate(() => { const el = document.querySelector('#pAge'); el.value = '30'; el.dispatchEvent(new Event('change')); });
  await p.evaluate(async () => { (await import('/js/foodphoto.js')).PHOTO_CONFIG.endpoint = '/food-vision'; });
  await p.setInputFiles('#foodPhoto', path.join(ROOT, 'tests/pose.jpg'));
  await p.waitForSelector('#snapUndo', { timeout: 8000 });
  // 19 Dec 2026, deliberate change (QK final brief §6, "results stay editable drafts until Log meal"): the button reads
  // "Log meal". Was: "Log it".
  check('plate check: nothing saved before "Log meal"', (await logLen()) === before && /Nothing is saved yet/.test(await p.textContent('#foodPhotoBox')) && /Log meal/.test(await p.textContent('#snapDone')), `${before} → ${await logLen()}`);
  const names = await p.$$eval('#foodPhotoBox .row b', els => els.map(e => e.textContent));
  check('photo: consensus keeps karahi and naan, drops the one-off raita', names.join() === 'Chicken karahi,Naan', names.join());
  check('photo: remembered style used for karahi (restaurant)', /1 katori \(≈240 g\) · restaurant/.test(await p.textContent('#foodPhotoBox')));
  check('photo: asks once who usually cooks', await p.isVisible('[data-usual=home]'));
  await shot('3-snap');
  await p.click('[data-usual=home]');
  check('…and never asks again', !(await p.isVisible('[data-usual=home]')));
  await p.click('#foodPhotoBox [data-sedit]:nth-of-type(1)');
  check('tap a photo dish → same sheet to fix it', await p.isVisible('#fsSave'));
  check('photo meals can be weighed (optional)', await p.isVisible('#fsWeighed'));
  await p.fill('#fsWeighed', '260'); await p.dispatchEvent('#fsWeighed', 'input');
  await p.click('#fsSave');
  check('plate check: still nothing saved after fixing a dish', (await logLen()) === before);
  await p.click('#snapDone'); await p.waitForTimeout(150);
  check('"Log it" saves the checked dishes', (await logLen()) === before + 2 && (await p.isHidden('#foodPhotoBox')), `${before} → ${await logLen()}`);
  check('weighed meal shows in "Your portions"', /1 weighed photo meal/.test(await p.textContent('#calInfo')), await p.textContent('#calInfo'));
  check('photo sent with the client\'s usual dishes', Array.isArray(lastVision.usual) && lastVision.usual.length > 0, JSON.stringify(lastVision.usual?.slice(0, 3)));
  await p.evaluate(() => { const L = window.__shred.S.food.log; L.splice(L.length - 2, 2); }); // back to where we started
  await p.setInputFiles('#foodPhoto', path.join(ROOT, 'tests/pose.jpg'));
  await p.waitForSelector('#snapUndo');
  check('same photo again → from cache, no new server call', visionCalls === 1, `calls ${visionCalls}`);
  check('"or Roghni naan?" chip offered for the naan', /or Roghni naan\?/.test(await p.textContent('#foodPhotoBox')));
  await p.click('#foodPhotoBox [data-salt]');
  check('one tap swaps naan → roghni naan, and offers naan back', /Roghni naan/.test(await p.textContent('#foodPhotoBox .list')) && /or Naan\?/.test(await p.textContent('#foodPhotoBox')));
  const rowsBefore = (await rows()).length;
  await p.fill('#snapHint', 'restaurant karahi, 2 naan'); await p.click('#snapReread');
  await p.waitForFunction(() => /2 naans/.test(document.querySelector('#foodPhotoBox')?.textContent || ''), null, { timeout: 8000 });
  check('a note re-reads the photo and replaces the first try', lastVision.hint === 'restaurant karahi, 2 naan' && (await rows()).length === rowsBefore, `${rowsBefore} → ${(await rows()).length}`);
  // A whole pan for the table: logged, but asks whose share it is.
  await p.fill('#snapHint', 'whole pan for the table'); await p.click('#snapReread');
  await p.waitForSelector('[data-share="0.5"]', { timeout: 8000 });
  check('shared dish → "Is all of this yours?"', /Is all of this yours/.test(await p.textContent('#foodPhotoBox')));
  await p.click('[data-share="0.5"]');
  // 19 Dec 2026, deliberate change (QK final brief §6, quarter-serving defect): the share question stays, with the chosen
  // answer pressed, so it can be corrected; each answer applies to the photo's amount once. Was: hidden after one tap.
  check('"Half" scales the pan to 2 katori', /2 katori/.test(await p.textContent('#foodPhotoBox .list')) && (await p.getAttribute('[data-share="0.5"]', 'aria-pressed')) === 'true', await p.textContent('#foodPhotoBox .list'));
  await p.click('[data-share="0.25"]');
  check('"A quarter" after "Half" is a quarter of the pan (1 katori), not of the half', /(?<![\d½¼¾])1 katori/.test(await p.textContent('#foodPhotoBox .list')), await p.textContent('#foodPhotoBox .list'));
  // A stall's stack of naan: not logged unless the person says so.
  const beforeStall = (await rows()).length;
  await p.fill('#snapHint', 'naan stall'); await p.click('#snapReread');
  await p.waitForSelector('#snapForce', { timeout: 8000 });
  check('cooking/display photo is not logged automatically', /cooked or on display/.test(await p.textContent('#foodPhotoBox')));
  await p.click('#snapCancel');
  check('…and nothing was added', (await rows()).length <= beforeStall);
  { await p.fill('#snapHint', '').catch(() => {}); const L0 = await logLen();
    await p.setInputFiles('#foodPhoto', path.join(ROOT, 'tests/pose.jpg')); await p.waitForSelector('#snapUndo', { timeout: 8000 });
    await p.click('#foodPhotoBox [data-sdel]'); await p.waitForTimeout(100);
    check('plate check: ✕ takes one dish off', (await p.$$('#foodPhotoBox .list .row')).length === 1);
    await p.click('#snapUndo'); await p.waitForTimeout(100);
    check('plate check: Cancel saves nothing', (await logLen()) === L0, `${L0} → ${await logLen()}`); }
  await p.evaluate(() => { document.querySelector('#foodTargets').open = true; });
  await p.selectOption('#tPlate', '28');
  check('usual plate size is saved', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food.plateCm === '28'));

  // Weekly report: seed a week of meals and weigh-ins, then reload.
  await p.evaluate(async () => {
    const N = await import('/js/nutrition.js');
    const s = JSON.parse(localStorage.getItem('shred_qk_v1')), DAY = 864e5, now = Date.now();
    const E = (d, id, o, meal) => ({ id: Math.random().toString(36).slice(2), at: now - d * DAY, ref: { t: 'dish', id }, opts: o, meal, name: N.DISH[id].name, label: '', ...N.estimate({ t: 'dish', id }, o) });
    for (let d = 1; d < 7; d++) s.food.log.push(E(d, 'paratha', {}, 'Breakfast'), E(d, 'chai', {}, 'Breakfast'), E(d, 'chicken_karahi', { style: 'restaurant' }, 'Lunch'), E(d, 'roti', { servings: 2 }, 'Lunch'), E(d, 'chicken_biryani', {}, 'Dinner'));
    s.food.weights = [0, 7, 14].map(d => ({ at: now - d * DAY, kg: 80 + d * 0.04 }));
    localStorage.setItem('shred_qk_v1', JSON.stringify(s));
  });
  await p.reload(); await p.click('.tabs [data-tab=food]');
  const wk = await p.textContent('#foodWeek');
  check('weekly report appears', /QK's food report/.test(wk) && /days logged/.test(wk));
  check('report opens with what went well', (await p.$$('#foodWeek .wins li')).length >= 1);
  check('report gives at most two things for next week', (await p.$$('#foodWeek .focus')).length <= 2 && (await p.$$('#foodWeek .focus')).length >= 1);
  check('report suggests more veg with the nutrients it brings', /colour/.test(wk) && /Vitamin C/.test(wk));
  check('report tone has no blaming words', !/\b(bad|fail|poor|deficien|too much|junk)/i.test(wk));
  await p.$eval('#foodWeek', el => el.scrollIntoView()); await shot('4-week');
  await p.fill('#wkKg', '79.6'); await p.click('#wkSave');
  check('weigh-in saved and updates the target weight', (await p.inputValue('#tWeight')) === '79.6');
  // UAE: calories printed on the menu become that item's numbers, now and next time.
  await p.fill('#foodSearch', 'bait al mandi'); await p.waitForTimeout(200);
  await p.click('#foodResults [data-menu]');
  check('a UAE place item offers "Menu shows calories?"', !!(await p.$('#fsMenuKcal')));
  await p.fill('#fsMenuKcal', '820');
  check('the menu number replaces the estimate', (await sheetKcal()) === 820, String(await sheetKcal()));
  await p.click('#fsSave');
  await p.fill('#foodSearch', 'bait al mandi'); await p.waitForTimeout(200);
  await p.click('#foodResults [data-menu]');
  check('next time it remembers the menu calories', (await sheetKcal()) === 820 && (await p.inputValue('#fsMenuKcal')) === '820');
  await p.click('#foodSheet .grab').catch(() => {}); await p.evaluate(() => { document.querySelector('#foodSheet').hidden = true; });
  await p.fill('#foodSearch', '');
  check('reminders default to just the essentials', (await p.inputValue('#tNotify')) === 'essential');
  check('meal reminders: default waits for usual times, says how it learns', (await p.inputValue('#tMealRemind')) === '' && /learns your usual meal times|You usually log/.test(await p.textContent('#mealRemindInfo')), await p.textContent('#mealRemindInfo'));
  await p.$eval('#tMealRemind', (el, v) => { el.value = v; el.dispatchEvent(new Event('change')); }, 'off'); await p.waitForTimeout(100);
  check('meal reminders can be turned off', /^Off\./.test(await p.textContent('#mealRemindInfo')), await p.textContent('#mealRemindInfo'));
  await p.$eval('#tMealRemind', (el, v) => { el.value = v; el.dispatchEvent(new Event('change')); }, ''); await p.waitForTimeout(100);
  // Web catch-up (js/mealremind.js catchUp): a meal's reminder time passed while the app was closed → one in-app nudge on open.
  { const set = await p.evaluate(() => {
      const S = window.__shred.S, now = Date.now(), d0 = new Date(now), m = d0.getHours() * 60 + d0.getMinutes();
      if (m < 9 * 60 || m >= 23 * 60) return null; // the reminder time (usual + 45 min) must fall outside quiet hours, today
      window.__mrOld = { log: S.food.log.slice(), sent: S.food.remindSent, seen: S.food.remindSeen };
      S.food.log = S.food.log.filter(e => e.meal !== 'Breakfast');
      for (let n = 1; n <= 5; n++) { const d = new Date(now - n * 864e5); d.setHours(0, m - 60, 17, 0); S.food.log.push({ at: d.getTime(), meal: 'Breakfast', name: 'Paratha', kcal: 300, protein: 6, ref: { t: 'dish', id: 'paratha' }, opts: {} }); }
      S.food.remindSent = {}; S.food.remindSeen = now - 3 * 3600e3; // closed 3 hours ago
      const flip = h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); };
      window.__mrFlip = flip; S.food.remindSeen = now - 3 * 3600e3; flip(false); return true;
    });
    if (set) {
      await p.waitForTimeout(300);
      const t = await p.textContent('#toast');
      check('opening the app after a missed reminder: one gentle in-app nudge', /Breakfast isn't logged yet today\. .*No worries if you skipped it\./.test(t), t);
      await p.evaluate(() => { document.querySelector('#toast').textContent = ''; window.__shred.S.food.remindSeen = Date.now() - 3 * 3600e3; window.__mrFlip(false); });
      await p.waitForTimeout(300);
      check('…only once that day', !/Breakfast isn't logged/.test(await p.textContent('#toast')), await p.textContent('#toast'));
      await p.evaluate(() => { const S = window.__shred.S, o = window.__mrOld; S.food.log = o.log; S.food.remindSent = o.sent || {}; S.food.remindSeen = o.seen; delete document.hidden; });
    } else console.log('skip catch-up nudge check: run inside quiet hours / before 9 am');
  }
  // Diet plan: QK's questionnaire → exact amounts → one tap logs a meal.
  check('diet plan card offers the questionnaire', /Breakfast you like/.test(await p.textContent('#foodPlan')));
  // 2026-12-04 (QK): no mic or free text in the plan form, just the questions; before a plan the card sits at the top.
  check('diet plan: the questions only, no mic or typing box', !(await p.$('#planVoiceText')) && !(await p.$('#planVoiceMic')));
  // 15 Dec 2026 (launch brief §05): the plan card no longer jumps above the calendar. "My diet plan" at the top, right
  // under the day's progress, offers "Make my diet plan" until a plan exists; the form itself opens in the plan card.
  // 19 Dec 2026, deliberate change (QK final brief §6): Snap and the other ways to add come first under the day's
  // progress; My diet plan follows them, still above the food log. Was: directly under the progress (#foodLeftBar).
  check('diet plan: before a plan exists, My diet plan near the top offers to make one', await p.evaluate(() => { const all = [...document.querySelectorAll('#food > *')], at = id => all.indexOf(document.getElementById(id)); return !!document.querySelector('#planToday [data-plan=start]') && at('foodAddBar') < at('planNow') && at('planNow') < at('foodOut'); }));
  await p.click('#foodPlan [data-pdiet=nobeef]'); await p.click('#foodPlan [data-pmeals="3"]'); await p.click('#foodPlan [data-plan=make]'); await p.waitForTimeout(300);
  { const fp = await p.textContent('#foodPlan');
    check('plan made: no "All meal options" list; the meals are in Today\'s food', !/All meal options/.test(fp) && !(await p.$('#foodPlan .plan-meal')) , fp.slice(0, 200));
    check('plan made: the card moves below Today\'s food', await p.evaluate(() => document.querySelector('#foodPlan').closest('.plan-card').compareDocumentPosition(document.querySelector('#foodLog')) & 2 ? true : false));
    check('plan made: 3 meals, no beef', await p.evaluate(() => { const pl = window.__shred.S.food.plan; return pl.meals.length === 3 && !JSON.stringify(pl).includes('Beef'); })); }
  // 2026-11-28 food memory: plan meals wait in the diary; Swap gives same-macro meals; the memory card learns.
  { const diary = await p.textContent('#foodLog');
    check('diary: plan meals still to eat today (under their empty meal), with Ate it and Swap', /still to eat today|From your plan/i.test(diary) && (await p.$$('#foodLog [data-planate]')).length >= 1 && (await p.$$('#foodLog [data-planswap]')).length >= 1, diary.slice(0, 200)); }
  { const amts = await p.$$eval('#foodLog .planned-what li', ls => ls.map(l => l.textContent));
    check('diary: every planned food says its grams (or ml)', amts.length > 0 && amts.every(t => /\d+ (g|ml)\b/.test(t)), amts.join(' | ')); }
  const planned0 = await p.textContent('#foodLog .planned-row b');
  await p.click('#foodLog [data-planswap] >> nth=0'); await p.waitForTimeout(200);
  const swaps = await p.$$('#foodLog .swap-opt');
  check('Swap: 2–3 meals with the same calories and protein', swaps.length >= 2, `${swaps.length}`);
  if (swaps.length) { await swaps[0].click(); await p.waitForTimeout(200); }
  check('Swap: the planned meal changes, and QK remembers it was swapped away', (await p.textContent('#foodLog .planned-row b')) !== planned0 && await p.evaluate(() => (window.__shred.S.food.memEvents || []).some(e => e.t === 'skip')), await p.textContent('#foodLog .planned-row b'));
  await p.click('#foodLog [data-planate] >> nth=0'); await p.waitForTimeout(200);
  check('Ate it: logged from the plan, remembered as a pick', await p.evaluate(() => (window.__shred.S.food.memEvents || []).some(e => e.t === 'pick')) && /from your plan|kcal/.test(await p.textContent('#foodLog')));
  // QK's phone (2026-12-05): a Mighty Zinger for lunch after 4 pm went in Snack and the plan's lunch stayed up.
  { const r = await p.evaluate(async () => { const S = window.__shred.S, F = S.food, t = new Date(); t.setHours(16, 30, 0, 0);
      const keep = F.log.slice(); F.log = F.log.filter(e => !(new Date(e.at).toDateString() === t.toDateString() && ['Lunch', 'Snack'].includes(e.meal)));
      const lunch = F.plan.meals.find(m => m.name === 'Lunch'); if (!lunch) return { skip: true };
      const before = !!document.querySelector('#foodLog [data-planate]'); const base = keep[0] || {};
      F.log.push({ ...base, id: 'zinger', at: t.getTime(), meal: 'Snack', name: 'Mighty Zinger', kcal: Math.round(lunch.options[0].total.kcal * 0.8), protein: 40 });
      (await import('/js/food.js')).renderFood(); const txt = document.querySelector('#foodLog').textContent;
      F.log = keep; (await import('/js/food.js')).renderFood(); return { txt, before }; });
    check('a big Snack after lunch time counts as lunch: the plan\'s lunch is hidden and says why', r.skip || /Your snack counts as lunch, so the plan's lunch is hidden/.test(r.txt), (r.txt || '').slice(0, 300)); }
  check('memory card: what the app has learned, from this phone\'s food', /What the app has learned about you/.test(await p.textContent('#foodMemory')));
  // Day tags (js/daytags.js): one tap per tag for the day, stored per day; the patterns block says what it needs.
  { const tg = await p.textContent('#foodTags');
    check('day tags: desi tags for today, no alcohol', /Anything different today\?/.test(tg) && /Late dinner/.test(tg) && /Dawat/.test(tg) && /Chai after 6pm/.test(tg) && /Sweets \/ mithai/.test(tg) && !/alcohol/i.test(tg), tg.slice(0, 200));
    await p.click('#foodTags [data-daytag="dawat"]'); await p.waitForTimeout(100);
    const saved = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')).food.dayTags || {}; return Object.values(s).flat(); });
    check('day tags: a tap is saved on that day', saved.includes('dawat') && await p.$eval('#foodTags [data-daytag="dawat"]', b => b.getAttribute('aria-pressed') === 'true'), saved);
    await p.click('#foodTags [data-daytag="dawat"]'); await p.waitForTimeout(100);
    check('day tags: a second tap takes it off', !(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('shred_qk_v1')).food.dayTags || {}).flat())).includes('dawat'));
    // 6 tagged days with a higher next-morning weight, among 30 days of weigh-ins → a pattern line, worded as a pattern.
    await p.evaluate(() => {
      const S = window.__shred.S, D = 864e5, k = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
      const old = { tags: S.food.dayTags, w: S.food.weights.slice() }; window.__tagsOld = old;
      S.food.dayTags = {}; S.food.weights = [];
      for (let n = 30; n >= 1; n--) { if (n % 4 === 0) S.food.dayTags[k(Date.now() - n * D)] = ['late-dinner']; }
      for (let n = 30; n >= 0; n--) { const d = new Date(Date.now() - n * D); d.setHours(7, 0, 0, 0); const prev = (S.food.dayTags[k(d.getTime() - D)] || []).includes('late-dinner'); S.food.weights.push({ at: d.getTime(), kg: 80 + (prev ? 0.6 : 0) + (n % 3) * 0.05 }); }
    });
    await p.click('#foodTags [data-daytag="late-dinner"]'); await p.click('#foodTags [data-daytag="late-dinner"]'); await p.waitForTimeout(100);
    const pat = await p.textContent('#foodTags');
    check('day patterns: "On late-dinner days, your next-morning weight was usually … higher", never "cause" as a claim', /On late-dinner days, your next-morning weight was usually [\d.]+ kg higher/.test(pat) && /doesn't prove one thing causes another/.test(pat), pat.match(/On late-dinner.{0,90}/)?.[0]);
    await p.evaluate(() => { const S = window.__shred.S; S.food.dayTags = window.__tagsOld.tags || {}; S.food.weights = window.__tagsOld.w; }); }
  // Supplement guide: from their training and food log; what they tell the app changes it.
  // 23 Dec 2026 (audit fixes, nutrition): vitamin D is no longer offered to everyone. It shows only for little sun or a
  // low result (Endocrine Society 2024, PMID 38828931: no routine supplement for healthy adults under 75). The list
  // for this member is now creatine and caffeine, so the check looks for creatine and for vitamin D being absent.
  { const sg = await p.textContent('#foodSupp');
    // 28 Dec 2026, deliberate (QK: "too much explanation… just magnesium, taken, not taken"): names first; the dose and why open under each.
    check('supplement guide: a short list with doses, no evidence labels', /Suggested for you/.test(sg) && /Creatine/.test(sg) && !/Vitamin D3/.test(sg) && !/evidence/i.test(sg) && !/prescription/.test(sg), sg.slice(0, 200)); }
  await p.click('#foodSupp [data-suppflag=pmos]'); await p.waitForTimeout(100);
  // 20 Dec 2026: QK's final decision (pre-launch brief §4) — a declared condition closes the dose gate, so PMOS still
  // adds myo-inositol and berberine by name, with their warnings, but neither shows a number any more. Stricter than
  // before: the "ask your doctor" warning must stay AND no dose figure may appear for either.
  { const all = await p.textContent('#foodSupp'), bb = await p.textContent('#foodSupp [data-supp=berberine]'), ino = await p.textContent('#foodSupp [data-supp=inositol]');
    check('supplement guide: PCOS adds myo-inositol, and berberine only as "ask your doctor", with no dose figures', /Myo-inositol/.test(all) && /Ask your doctor/.test(bb) && !/\d\s*(mg|g)\b/.test(bb + ino), (bb + ' | ' + ino).slice(0, 300)); }
  await p.click('#foodSupp [data-suppflag=pregnant]'); await p.waitForTimeout(100);
  check('supplement guide: pregnant → no list, the doctor or midwife decides', (await p.$$('#foodSupp .supp')).length === 0 && /doctor or midwife/.test(await p.textContent('#suppBlocked')));
  await p.click('#foodSupp [data-suppflag=pregnant]'); await p.click('#foodSupp [data-suppflag=pmos]');
  // My supplements (QK, 2026-12-05): Take on each guide item, one "+ Add another", daily totals against the limits.
  check('my supplements: an empty list says so, with the doctor or pharmacist line', /None saved/.test(await p.textContent('#mySupp')) && /doctor or pharmacist/.test(await p.textContent('#mySupp')));
  // 13 Dec 2026 review (clinical.md medication): Take waits for an explicit "no conditions, no regular medicines" answer.
  if (await p.$('#foodSupp [data-suppconfirm]')) { await p.click('#foodSupp [data-suppconfirm]'); await p.waitForTimeout(100); }
  await p.click('#foodSupp [data-supp=creatine] [data-supptake]'); await p.waitForTimeout(100);
  // 28 Dec 2026, deliberate (QK: "it comes twice"): Add puts it on the list; Taken is ticked in the one list on Nutrition.
  const mk = async v => { await p.waitForTimeout(750); await p.click(`#suppToday .supp-row:has-text("Creatine") [data-suppmark$="|${v}"]`); await p.waitForTimeout(100); };
  { const st = await p.evaluate(() => { const s = window.__shred.S.food.supp; return { n: s.mine.length, name: s.mine[0]?.name, ticked: Object.values(s.ticks || {}).flat().length, saved: JSON.parse(localStorage.getItem('shred_qk_v1')).food.supp.mine.length }; });
    check('Add on a guide item: it goes on the list, saved, and is not counted as taken', st.n === 1 && st.saved === 1 && st.ticked === 0 && st.name === 'Creatine monohydrate', JSON.stringify(st));
    check('…it shows once (in the list), not again in the suggestions', (await p.$$('#mySupp .supp.mine')).length === 1 && !(await p.$('#foodSupp [data-supp=creatine]'))); }
  await mk('taken'); check('Taken: one tap on Nutrition, saved for today', await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('shred_qk_v1')).food.supp; return Object.values(f.ticks).flat().includes(f.mine[0].id); }));
  await mk('undo'); check('a second tap un-ticks; it stays on the list', /Not taken/.test(await p.textContent('#suppToday')) && await p.evaluate(() => { const f = window.__shred.S.food.supp; return !Object.values(f.ticks).flat().length && f.mine.length === 1; }));
  await p.fill('#suppName', 'Turmeric'); await p.fill('#suppDose', '500 mg'); await p.click('#foodSupp [data-suppsave]'); await p.waitForTimeout(100);
  check('my supplements: something not in the research table → "the app doesn\'t have enough research … or ask QK"', /doesn't have enough research to judge this one\. Ask a pharmacist or your doctor, or ask QK/.test(await p.textContent('#mySupp')));
  await p.fill('#suppName', 'Vitamin D3'); await p.fill('#suppDose', '3500 IU'); await p.click('#foodSupp [data-suppsave]'); await p.waitForTimeout(100);
  await p.fill('#suppName', 'Multivitamin'); await p.fill('#suppDose', '1 tablet'); await p.fill('#suppContains', 'Magnesium 100 mg, vitamin D3 1000 IU'); await p.click('#foodSupp [data-suppsave]'); await p.waitForTimeout(100);
  { const t = await p.textContent('#suppTotals');
    check('daily totals: vitamin D from D3 and the multivitamin adds up, and 4,500 IU is flagged over the 4,000 IU limit', /Vitamin D: 4,500 IU/.test(t) && /Vitamin D3 \+ Multivitamin/.test(t) && /above the usual daily upper limit of 4,000 IU/.test(t) && /doctor or pharmacist/.test(t) && !!(await p.$('#suppTotals [data-supptot=vitd].over')), t);
    check('daily totals: never says "take less", only to consider and check', !/take less|stop taking/i.test(t)); }
  await mk('taken');
  // QK's phone (2026-12-05): ticked today, and Sunday and Monday showed "Taken" too. Ticks belong to the day shown.
  if (await p.$('#foodCal [data-calday="-1"]')) {
    await p.click('#foodCal [data-calday="-1"]'); await p.waitForTimeout(150);
    check('my supplements: a coming day shows no Take buttons and nothing taken', !(await p.$('#foodSupp [data-supptake]')) && !(await p.$('#suppToday [data-suppmark]')) && !/taken/i.test(await p.textContent('#suppToday')));
    await p.click('#foodCal [data-calday="1"]'); await p.waitForTimeout(150);
    check('my supplements: yesterday has its own ticks (none yet)', (await p.$$('#suppToday [data-suppmark$="|taken"]')).length === 4 && !(await p.$('#suppToday [data-suppmark$="|undo"]')), await p.textContent('#suppToday'));
    await p.click('#foodCal [data-calday="0"]'); await p.waitForTimeout(150);
  }
  check('my supplements: back on today, today\'s tick is still there', (await p.$$('#suppToday [data-suppmark$="|undo"]')).length === 1, await p.textContent('#suppToday'));
  await p.click('#foodSupp [data-suppflag=kidney]'); await p.waitForTimeout(100);
  check('my supplements: kidney disease → creatine leaves the guide and goes to the kidney doctor', !(await p.$('#foodSupp [data-supp=creatine]')) && /kidney doctor/.test(await p.textContent('#mySupp')));
  await p.click('#foodSupp [data-suppflag=kidney]');
  check('my supplements: Muhammad sees the list with the check', await p.evaluate(async () => { const m = await import('/js/food.js'); const c = m.chatSupplements(); return c.mine.length === 4 && c.mine.every(x => x.check); }));
  { const del = await p.$$('#mySupp .supp.mine'); let i = 0; for (; i < del.length; i++) if (/Turmeric/.test(await del[i].textContent())) break;
    await p.click(`#mySupp .supp.mine >> nth=${i} >> [data-suppdel]`); await p.waitForTimeout(100); }
  check('my supplements: the remove button takes it off the list', !/Turmeric/.test(await p.textContent('#mySupp')));
  // Back to a blank questionnaire for the checks below (they start from the default answers).
  await p.evaluate(() => { const F = window.__shred.S.food; delete F.plan; delete F.planAnswers; delete F.planHeard; localStorage.setItem('shred_qk_v1', JSON.stringify(window.__shred.S)); });
  await p.reload(); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300);
  await p.click('#foodPlan [data-pdiet=nobeef]');
  await p.click('#foodPlan [data-plike="breakfast|cornflakes"]');
  for (const k of ['paratha', 'bread', 'peanutButter']) await p.click(`#foodPlan [data-plike="breakfast|${k}"]`); // untick: cereal, eggs and roti mornings
  await p.click('#foodPlan [data-plan=make]');
  await p.waitForTimeout(300);
  { const pl = await p.evaluate(() => window.__shred.S.food.plan), txt = JSON.stringify(pl), diary = await p.textContent('#foodLog');
    check('plan has 4 meals with options', pl.meals.length === 4 && pl.meals.reduce((n, m) => n + m.options.length, 0) >= 6);
    check('plan gives exact amounts (grams, rotis)', /\d+ g raw/.test(txt) && /[\d½] rotis?/.test(txt), txt.slice(0, 200));
    check('plan includes the cereal they asked for', /Cereal and milk/.test(txt));
    check('no beef when they said no beef', !/Beef/.test(txt));
    check('the plan is in Today\'s food, still to eat', /still to eat today|From your plan/i.test(diary));
    const want = await p.evaluate(() => (document.querySelector('#tSummary')?.textContent.match(/[\d,]{4,6}(?= kcal)/) || [])[0]);
    check('plan was built for the client\'s current target', !!want && +want.replace(/,/g, '') === pl.target.kcal, `${want} | ${pl.target.kcal}`); }
  await p.$eval('#foodPlan', el => el.scrollIntoView()); await shot('5-plan');
  await p.click('#foodPlan [data-plan=edit]');
  check('answers can be changed', /How many meals a day/.test(await p.textContent('#foodPlan')) && (await p.$eval('#foodPlan [data-pdiet=nobeef]', el => el.classList.contains('on'))));
  await p.click('#foodPlan [data-plan=cancel]');
  // Weight graph over years, and the weekly check-in.
  await p.evaluate(() => {
    const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)), D = 864e5, now = Date.now();
    // 18 months of weigh-ins from 92 kg down, then a flat last fortnight (a plateau).
    S.food.weights = Array.from({ length: 50 }, (_, i) => ({ at: now - (540 - i * 10.5) * D, kg: +(92 - i * 0.2).toFixed(1) }))
      .concat([{ at: now - 13 * D, kg: 82.2 }, { at: now - 9 * D, kg: 82.0 }, { at: now - 5 * D, kg: 82.3 }]);
    S.profile.dietGoal = 'lose'; S.profile.job = 'desk'; S.profile.trainDays = 4;
    S.food.adapt = { lastAt: now - 15 * D };
    // 30 Dec 2026, deliberate: "eat less" needs 7 full, finished days in the last 14. The log had six and today, which used
    // to count as the seventh; one more full day, a week before the newest one.
    const back = n => { const d = new Date(now); d.setDate(d.getDate() - n); return d.toDateString(); };
    S.food.log.push(...S.food.log.filter(e => new Date(e.at).toDateString() === back(1)).map((e, i) => ({ ...e, id: 'full7-' + i, at: e.at - 7 * D })));
    localStorage.setItem(k, JSON.stringify(S));
  });
  await p.reload(); await p.click('.tabs [data-tab=food]');
  // 29 Dec 2026, deliberate: the weight graph moved from this card to the page behind the Weight trend tile (one page for every number).
  await p.click('#foodTrend [data-num=weight]');
  check('the weight page shows a graph', !!(await p.$('#numBody svg.wchart')));
  await p.click('#numBody [data-range=all]');
  const wAll = await p.textContent('#numBody');
  check('"All" range spans the whole history', /in 5\d\d days/.test(wAll), wAll.match(/[−+-]?[\d.]+ kg in \d+ days/)?.[0]);
  check('check-in day is announced', /Check-in day/.test(await p.textContent('#foodWeight')));
  await p.fill('#wkKg', '82.1'); await p.click('#wkSave');
  const ci = await p.textContent('#foodWeight');
  check('plateau while cutting → kind message, steps offered first', /paused/.test(ci) && /more steps a day/.test(await p.textContent('#foodWeight [data-choice]')), ci.slice(0, 160));
  // A note on the check-in (js/weeknote.js): "Travelling" holds the targets and says so in one line.
  check('check-in note: reasons offered on check-in day', /Note for this week/.test(ci) && /Travelling/.test(ci) && /Family event \/ shaadi/.test(ci));
  await p.click('#foodWeight [data-wnote=travel]'); await p.waitForTimeout(100);
  { const held = await p.textContent('#foodWeight');
    check('travelling week: targets kept, one plain line, only "keep"', /This week was marked travelling, so the app kept your targets the same\./.test(held) && (await p.$$('#foodWeight [data-choice]')).length === 1, held.match(/An unusual week.{0,140}/)?.[0]); }
  await p.fill('#wkNoteText', 'Lahore for a wedding'); await p.press('#wkNoteText', 'Enter'); await p.$eval('#wkNoteText', el => el.dispatchEvent(new Event('change', { bubbles: true }))); await p.waitForTimeout(100);
  check('note text is saved for the coach', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food.adapt.note?.text === 'Lahore for a wedding'));
  await p.click('#foodWeight [data-wnote=travel]'); await p.waitForTimeout(100);
  check('reason removed: the normal check-in is back', /paused/.test(await p.textContent('#foodWeight')));
  const tk = async () => +(await p.textContent('#tSummary')).match(/([\d,]+) kcal/)[1].replace(/,/g, '');
  const kcalBefore = await tk();
  await p.click('#foodWeight [data-choice=kcal]');
  const kcalAfter = await tk();
  check('choosing "eat 150 less" lowers the target by 150', kcalBefore - kcalAfter === 150, `${kcalBefore} → ${kcalAfter}`);
  check('next check-in is in a week', /Next check-in in [67] days/.test(await p.textContent('#foodWeight')));
  await p.$eval('#foodWeight', el => el.scrollIntoView()); await shot('7-weight');
  check('weight shows the trend next to the scale', /trend \d/.test(await p.textContent('#foodWeight')));
  check('burn is explained from logs and weight (never "accurate")', /burn/i.test(await p.textContent('#foodWeight')) && !/accurate/i.test(await p.textContent('#foodWeight')));
  // 2026-12-05 (MyFitnessPal ease, MacroFactor science): fixed meals with + Add, Quick add, stars, recipes, nutrients, groceries, big meals.
  await p.$eval('#foodToday', el => el.scrollIntoView());
  await p.click('#foodCal [data-calday="0"]'); await p.waitForTimeout(100); // back to today (› now also goes ahead into coming days)
  check('diary: every meal shown with + Add, even empty ones', (await p.$$('#foodLog [data-addmeal]')).length >= 4);
  check('no red "Over": the top says left or above', /left|above/i.test(await p.textContent('#foodToday')) && !/\bOver\b/.test(await p.textContent('#foodToday')));
  await p.click('#foodLog [data-addmeal=Snack]'); await p.waitForTimeout(150);
  check('+ Add opens the add panel for that meal', await p.isVisible('#foodAdd') && /Adding to Snack/.test(await p.textContent('#foodAdd')));
  await p.click('#foodAdd [data-plus=quick]');
  await p.fill('#qkKcal', '320'); await p.fill('#qkP', '25'); await p.click('[data-psave=quick]'); await p.waitForTimeout(150);
  { const log = await p.textContent('#foodLog'), i = log.indexOf('Snack'), j = log.indexOf('Dinner');
    check('Quick add logs straight to the meal tapped', /Quick add · 320 kcal/.test(log.slice(i, j > i ? j : undefined)), log.slice(i, i + 120)); }
  check('the add panel closes after adding', await p.isHidden('#foodAdd') || !/Adding to/.test(await p.textContent('#foodAdd')));
  await p.fill('#foodSearch', 'roti'); await p.waitForTimeout(250); await p.click('#foodResults [data-ref]'); await p.click('#fsStar');
  check('star a food in its sheet', await p.getAttribute('#fsStar', 'aria-pressed') === 'true');
  await p.click('#foodSheet', { position: { x: 5, y: 5 } }); await p.fill('#foodSearch', ''); await p.focus('#foodSearch'); await p.waitForTimeout(150);
  check('favourites and recent show when adding', /Favourites/.test(await p.textContent('#foodAdd')) && /Recent/.test(await p.textContent('#foodAdd')));
  await p.click('#foodAdd [data-plus=recipes]'); await p.click('[data-precipe-new]');
  await p.fill('#prName', 'Ammi pulao'); await p.fill('#prServ', '4'); await p.fill('#prSearch', 'chicken'); await p.waitForTimeout(450);
  await p.click('#foodSheetBody [data-padd]');
  // 26 Dec 2026 (Brief 01 section 2D, deliberate test change): a recipe with no oil row now asks whether any was used,
  // and is kept as a draft (not counted) until that is answered. This cook used none, so she says so, then saves.
  check('a recipe with no oil row asks about oil, and would only be a draft until answered', /Oil or ghee in the pot\?/.test(await p.textContent('#foodSheetBody')) && /Save as a draft/.test(await p.textContent('[data-psave=recipe]')));
  await p.click('#foodSheetBody [data-key="proil"] [data-v="none"]'); await p.waitForTimeout(100);
  await p.click('[data-psave=recipe]'); await p.waitForTimeout(150);
  check('recipe saved with kcal a plate', /Ammi pulao/.test(await p.textContent('#foodSheetBody')) && /kcal · P \d+ g a plate · makes 4/.test(await p.textContent('#foodSheetBody')));
  await p.click('[data-precipe-log]'); await p.waitForTimeout(150);
  check('log a plate of your recipe', /Ammi pulao/.test(await p.textContent('#foodLog')));
  await p.fill('#foodSearch', 'pulao'); await p.waitForTimeout(250);
  check('your recipe is in search', /Your recipe/.test(await p.textContent('#foodResults')));
  await p.fill('#foodSearch', ''); await p.click('#foodDayTitle');
  // Changed 16 Dec 2026 (UX master brief P0 §4, deliberate): the fifth "Calories" cell repeated the calorie summary and
  // overflowed its fifth of the card at 320–430 px (tests/nutrition-overlap.cjs). Calories now appear once, in the
  // summary with eaten, target and left/above; protein, carbs, fat and fibre are four labelled bars, nothing folded.
  // 27 Dec 2026, deliberate (QK: simplify Nutrition): the summary reads "1,591 kcal left, Eaten 469 / 2,060".
  check('one calorie summary, then protein, carbs, fat and fibre as four bars, nothing folded away', (await p.$$('#macroLine .vt')).length === 4 && !(await p.$('#foodToday .sum-more')) && /Protein.*Carbs.*Fat.*Fibre/s.test(await p.textContent('#macroLine')) && !/Calories/.test(await p.textContent('#macroLine')) && /kcal (left|above)[^/]*\d\s*\/\s*[\d,]+/.test(await p.textContent('#foodToday .food-sum')));
  check('no nutrient picker on the Nutrition screen', !(await p.$('#foodToday [data-nutrient]')));
  if (await p.$('#foodPlan [data-plan=grocery]')) {
    await p.click('#foodPlan [data-plan=grocery]');
    check('shopping list from the plan, by aisle', /Shopping list/.test(await p.textContent('#foodSheetBody')) && (await p.$$('#foodSheetBody [data-pgot]')).length > 2);
    await p.click('#foodSheetBody [data-pback]');
  }
  if ((await p.getAttribute('#foodMore', 'open')) === null) await p.click('#foodMore > summary');
  await p.selectOption('#evExtra', '500'); await p.selectOption('#evDay', { index: 5 }); await p.click('#evAdd'); await p.waitForTimeout(150);
  check('big meal planned: extra that day, a little less the days before', /\+500 kcal that day/.test(await p.textContent('#foodEvents')) && /less on the \d days? before/.test(await p.textContent('#foodEvents')), await p.textContent('#foodEvents'));
  check('targets offer diet style and training-day calories', (await p.$$('#tStyle option')).length === 4 && (await p.$$('#tTrainShift option')).length === 2);
  { const day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][(new Date().getDay() + 3) % 7];
    await p.$eval('#foodTargets', d => { d.open = true; }); await p.selectOption('#tCheckinDay', { label: day }); await p.waitForTimeout(150);
    const w = await p.textContent('#foodWeight');
    check('pick a check-in day: the next check-in names it', w.includes(`Next check-in ${day}, in `), (w.match(/Next check-in[^.]*/) || [])[0]); }
  { // What your week was made of, and pre-period weigh-ins (QK, 2026-12-05)
    await p.evaluate(async () => {
      const N = await import('/js/nutrition.js'), S = window.__shred.S, D = 864e5;
      for (let i = 1; i <= 4; i++) for (const [id, sv] of [['paratha', 2], ['chicken_karahi', 1]]) {
        const ref = { t: 'dish', id }, est = N.estimate(ref, { servings: sv });
        S.food.log.push({ id: 'wk' + i + id, at: Date.now() - i * D, meal: 'Lunch', source: 'search', ref, opts: { servings: sv }, name: N.DISH[id].name, kcal: est.kcal, protein: est.protein, carbs: est.carbs, fat: est.fat, low: est.low, high: est.high, label: '' });
      }
      S.profile.sex = 'female'; S.food.cycleOn = false;
      (await import('/js/food.js')).renderFood();
    });
    const wk = await p.textContent('#foodWeek');
    check('weekly report: "what your week was made of" with a desi swap from dish values', /What your week was made of/.test(wk) || /made of/.test(await p.innerHTML('#foodWeek')), wk.slice(0, 200));
    const html = await p.innerHTML('#foodWeek');
    check('made of: names the paratha swap as a number, not a rule', /Parathas were \d+% of your calories\. The same number of rotis in their place/.test(html) && !/should|must|unhealthy/i.test(html));
    check('period line off by default; wording "can read higher"', /Mark the days before my period/.test(await p.textContent('#foodWeight')) && /scale can read higher on these days/.test(await p.textContent('#foodWeight')));
    await p.click('#cyOn'); await p.waitForTimeout(100);
    await p.click('#cyMark'); await p.waitForTimeout(100);
    check('marking today: weigh-ins today are marked, targets not lowered', /weigh-ins today are marked, and the app won.t lower your targets/.test(await p.textContent('#foodWeight')));
    await p.click('#cyOff'); await p.waitForTimeout(100);
    await p.evaluate(async () => { const S = window.__shred.S; S.food.log = S.food.log.filter(e => !String(e.id).startsWith('wk')); S.profile.sex = 'male'; S.food.preDays = []; (await import('/js/food.js')).renderFood(); }); }
  { // Day calendar (QK's phone, 2026-12-05: birthday tomorrow +1,000 kcal, "how do I know where it has been added?")
    const cells = await p.$$('#foodCal .fcal-d');
    check('calendar: two weeks back, today, one week ahead', cells.length === 21, String(cells.length));
    check('calendar: today is picked to start', /Today/.test(await p.textContent('#foodCal .fcal-d.sel')));
    await p.evaluate(async () => {
      const FP = await import('/js/foodplus.js'), S = window.__shred.S, t = new Date(Date.now() + 864e5);
      const k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
      S.food.events = [FP.makeEvent(k, 1000, 'Birthday')]; (await import('/js/food.js')).renderFood();
    });
    const tom = await p.$('#foodCal [data-calday="-1"]');
    const lab = await tom.getAttribute('aria-label');
    check('calendar: tomorrow shows its bigger calories and the event', /Tomorrow/.test(lab) && /Birthday/.test(lab) && /ev/.test(await tom.getAttribute('class')), lab);
    await tom.click(); await p.waitForTimeout(150);
    const sum = await p.textContent('#foodToday');
    check('tapping tomorrow: the calories card shows that day and why', /Tomorrow · Calories/.test(sum) && /Birthday today: \+1,000 kcal/.test(sum), sum.slice(0, 200));
    check('tapping tomorrow: the food list says food is logged on the day', /logged on the day you eat it/.test(await p.textContent('#foodLog')));
    check('tapping tomorrow: "Back to today" shows', await p.isVisible('#foodCal .fcal-key [data-calday="0"]'));
    await p.click('#foodCal [data-calday="2"]'); await p.waitForTimeout(150);
    check('tapping a past day: its food is shown', /food/.test(await p.textContent('#foodDayTitle')) && !/Today/.test(await p.textContent('#foodDayTitle')));
    await p.click('#foodCal .fcal-key [data-calday="0"]'); await p.waitForTimeout(150);
    check('"Back to today" returns to today', /Today/.test(await p.textContent('#foodCal .fcal-d.sel')));
    // Months back (QK, 2026-12-05: "3 months back… it should have that yearly calendar as well").
    const old3 = await p.evaluate(async () => { const t = new Date(); t.setDate(10); t.setMonth(t.getMonth() - 3); /* day first: on the 31st, 3 months back landed in the next month (31 Dec 2026) */ t.setHours(13, 0, 0, 0);
      const S = window.__shred.S; S.food.log.push({ id: 'old3', at: t.getTime(), meal: 'Lunch', ref: S.food.log[0]?.ref, opts: S.food.log[0]?.opts || {}, name: 'Old lunch', kcal: 500, protein: 20, carbs: 50, fat: 15 });
      (await import('/js/food.js')).renderFood(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-10`; });
    await p.click('#foodCal [data-calpick]'); await p.waitForTimeout(150);
    check('calendar: the month title opens a month calendar', (await p.$$('#foodCal .cp-d')).length >= 28 && (await p.$$('#foodCal .cp-d.now')).length === 1);
    for (let i = 0; i < 3; i++) { await p.click('#foodCal [data-cpnav="-1"]'); await p.waitForTimeout(80); }
    check('calendar: three months back, the day with food logged is dotted', (await p.$$(`#foodCal .cp-d.on[data-cpday="${old3}"]`)).length === 1);
    await p.click('#foodCal [data-cpview="year"]'); await p.waitForTimeout(80);
    check('calendar: the year view shows 12 months', (await p.$$('#foodCal .cp-mini')).length === 12);
    await p.click(`#foodCal [data-cpmonth="${+old3.slice(0, 4)}-${+old3.slice(5, 7) - 1}"]`); await p.waitForTimeout(80);
    await p.click(`#foodCal [data-cpday="${old3}"]`); await p.waitForTimeout(200);
    check('calendar: picking that day shows its food, selected in the strip', !(await p.$('#foodCal .cp')) && /food/.test(await p.textContent('#foodDayTitle')) && !/Today/.test(await p.textContent('#foodDayTitle')) && (await p.$$('#foodCal .fcal-d.sel')).length === 1, await p.textContent('#foodDayTitle'));
    await p.click('#foodCal .fcal-key [data-calday="0"]'); await p.waitForTimeout(150);
    const n0 = (await p.$$('#foodCal .fcal-d')).length;
    await p.$eval('#foodCal .fcal-strip', s => { s.scrollLeft = 0; s.dispatchEvent(new Event('scroll')); }); await p.waitForTimeout(200);
    check('calendar: swiping to the start loads two more weeks', (await p.$$('#foodCal .fcal-d')).length === n0 + 14, `${n0} → ${(await p.$$('#foodCal .fcal-d')).length}`);
    await p.evaluate(async () => { const S = window.__shred.S; S.food.log = S.food.log.filter(e => e.id !== 'old3'); (await import('/js/food.js')).renderFood(); });
    // QK's phone (2026-12-05): "Shadi tomorrow" told to Muhammad left today and tomorrow at NaN kcal.
    { const r = await p.evaluate(async () => { const F = await import('/js/food.js'), S = window.__shred.S, k = d => { const t = new Date(Date.now() + d * 864e5); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
        S.food.events = [{ day: k(0), meal: 'dinner', kind: 'wedding', said: 'old' }]; F.renderFood(); // saved before the fix
        const old = document.querySelector('#foodCal').textContent;
        S.food.events = []; const said = F.chatEatOut('Shadi tomorrow, build my plan'); F.renderFood();
        return { old, cal: document.querySelector('#foodCal').textContent, tom: document.querySelector('#foodCal [data-calday="-1"]').getAttribute('aria-label'), said: said.events[0], ev: S.food.events[0] }; });
      check('an event saved without extra calories: no NaN on the calendar', !/NaN/.test(r.old), r.old.slice(0, 120));
      check('Muhammad "Shadi tomorrow": +700 kcal, labelled Shaadi, for tomorrow', r.ev?.extra === 700 && r.ev.label === 'Shaadi' && r.said.dayKcal > 0, JSON.stringify(r.ev));
      check('…the calendar shows tomorrow\'s bigger number and the Shaadi, and no NaN anywhere', !/NaN/.test(r.cal) && /Shaadi/.test(r.tom) && /kcal planned/.test(r.tom), r.tom); }
    // QK's phone (2026-12-05): a wedding today showed three plans (Today's food, the wedding card, the diet plan card). Now one.
    { const r = await p.evaluate(async () => { const F = await import('/js/food.js'), S = window.__shred.S, t = new Date(), k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
        window.__evLog = S.food.log; const d0 = new Date(); d0.setHours(0, 0, 0, 0); S.food.log = S.food.log.filter(e => e.at < d0.getTime());
        S.food.events = [{ day: k, meal: 'dinner', kind: 'wedding', extra: 700, label: 'Shaadi' }]; S.food.outDay = null; F.renderFood();
        const out = document.querySelector('#foodOut'), log = document.querySelector('#foodLog');
        return { shown: !out.hidden, outMeals: out.querySelectorAll('.plan-meal, [data-outate]').length, cardMeals: document.querySelectorAll('.plan-card .plan-meal').length,
          inline: log.querySelector('[data-outmeal]')?.textContent || '', swaps: log.querySelectorAll('[data-planswap]').length, ate: log.querySelectorAll('[data-planate]').length,
          before: out.nextElementSibling?.querySelector('#foodLog') ? true : false, text: out.textContent }; });
      check('wedding today: one short card above Today\'s food, with no meal list of its own', r.shown && r.outMeals === 0 && r.before && /Not going/.test(r.text), JSON.stringify(r));
      check('…Today\'s food carries the day\'s lighter meals, and dinner shows "Wedding · up to N kcal"', /Wedding · up to [\d,]+ kcal/.test(r.inline) && r.ate >= 1, r.inline);
      check('…no second plan in the diet plan card, and no Swap on the reshaped day', r.cardMeals === 0 && r.swaps === 0, JSON.stringify(r));
      await p.evaluate(() => { const S = window.__shred.S; S.food.log = window.__evLog; S.food.outDay = null; }); }
    await p.evaluate(async () => { window.__shred.S.food.events = []; (await import('/js/food.js')).renderFood(); }); }
  { // Pace of loss and bigger-meal days (QK, 2026-12-05)
    const kcalNow = () => p.evaluate(async () => (await import('/js/nutrition.js')).targets(window.__shred.S.profile)?.kcal);
    await p.selectOption('#tGoal', 'lose'); await p.waitForTimeout(100);
    const k0 = await kcalNow();
    await p.selectOption('#tPace', 'relaxed'); await p.waitForTimeout(150);
    const k1 = await kcalNow();
    check('pace: relaxed eats more than the usual cut', k1 > k0, `${k0} → ${k1}`);
    await p.selectOption('#tPace', ''); await p.waitForTimeout(100);
    const today = String(new Date().getDay());
    await p.selectOption('#tBig1', today); await p.waitForTimeout(150);
    check('bigger-meal day: today says why it is higher', /Your bigger-meal day: \+\d+ kcal/.test(await p.textContent('#food')), (await p.textContent('#food')).match(/bigger-meal[^.]*/)?.[0]);
    await p.selectOption('#tBig1', String((new Date().getDay() + 2) % 7)); await p.waitForTimeout(150);
    check('other days give a little, same weekly total', /kcal less today, so your bigger-meal day gets more; the weekly total stays the same/.test(await p.textContent('#food')));
    await p.selectOption('#tBig1', ''); await p.waitForTimeout(100); }
  // Scores on Today: shown with what unlocks them; tapping one explains it.
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(200);
  // 15 Dec 2026 (Home, daily wins and leaderboard brief §2): the card shows a summary; the scores are one tap away.
  if (await p.$('#scoreCard .hs-sum[aria-expanded=false]')) { await p.click('#scoreCard .hs-sum'); await p.waitForTimeout(200); }
  // 19 Dec 2026 (journey brief §2 step 4): Home shows a compact strip; the eight tiles are under "All scores", one tap away.
  await p.waitForFunction(() => document.querySelector('#scoreCard [data-lgring] .num')?.textContent, null, { timeout: 20000 }).catch(() => {});
  const sc = await p.textContent('#scoreCard');
  // 19 Dec 2026 (final brief §4): one grid of eight tiles labelled Health, Nutrition, Activity, Workout, Sleep, Recovery,
  // Brain and Fitness age (no 'Health score' heading any more).
  check('Today shows every score as a ring', ['Fitness Age', 'Biological Age', 'Metabolic', 'Recovery', 'Sleep', 'Nutrition', 'Workout', 'Brain'].every(x => sc.includes(x)), sc.slice(0, 160)); // 26 Dec 2026, deliberate (QK)
  await p.click('#scoreCard [data-score=nutrition]'); await p.waitForTimeout(300); check('tapping a score opens its page', await p.isVisible('#foodToday')); await p.click('.tabs [data-tab=today]');
  await p.$eval('#scoreCard', el => el.scrollIntoView()); await shot('8-scores');
  await p.click('.tabs [data-tab=food]');
  // Coach dashboard (sample mode): this phone's food shows on its card.
  await p.goto('https://shred.local/coach.html'); await p.waitForTimeout(700);
  await p.click('.cd-row'); await p.waitForTimeout(200);
  check('coach dashboard shows the client\'s food week', /Food · last 7 days/.test(await p.textContent('#cdDetail')) && /QK suggested/.test(await p.textContent('#cdDetail')));
  check('coach dashboard shows the client\'s scores', /Health/.test(await p.textContent('#cdDetail .cd-scores')));
  check('coach dashboard shows the client\'s diet plan', /Diet plan\s*[\d,]+ kcal/.test(await p.textContent('#cdDetail')), (await p.textContent('#cdDetail')).match(/Diet plan.{0,60}/)?.[0]);
  // QK edits the plan on the dashboard → the client's app shows it.
  check('dashboard shows the plan editor', !!(await p.$('#cdDetail .cd-plan input[data-amt]')));
  const firstOpt = async () => (await p.textContent('#cdDetail .cdp-opt .cdp-head')).match(/([\d,]+) kcal/)[1];
  const kBefore = await firstOpt();
  const amt = await p.$('#cdDetail .cd-plan input[data-amt]');
  const v = +(await amt.inputValue());
  await amt.fill(String(v * 2)); await amt.dispatchEvent('change');
  check('changing an amount updates the totals', (await firstOpt()) !== kBefore, `${kBefore} → ${await firstOpt()}`);
  check('save is enabled after an edit', !(await p.$eval('#cdPlanSave', b => b.disabled)));
  await p.click('#cdDetail .cdp-x');
  await p.fill('#cdPlanNote', 'More protein at breakfast');
  await p.click('#cdPlanSave');
  check('saved plan is marked as edited by QK', /edited by you/.test(await p.textContent('#cdDetail .cd-plan')));
  await p.goto('https://shred.local/'); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300);
  const fp = await p.textContent('#foodPlan');
  check('client app shows QK\'s plan and note', /Edited by QK/.test(fp) && /More protein at breakfast/.test(fp), fp.slice(0, 120));
  // Fewer taps: your usual meals, yesterday, copy, save, shared plates, extras, fibre.
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(200);
  check('Fibre bar on Food', /Fibre/.test(await p.textContent('#foodToday')));
  const slot = await p.evaluate(async () => (await import('/js/foodquick.js')).mealFor(Date.now()));
  if (slot !== 'Snack') {
    check(`"One tap" usual ${slot} offered from the past week`, !(await p.$eval('#foodQuick', el => el.hidden)) && /One tap/.test(await p.textContent('#foodQuick')), await p.textContent('#foodQuick'));
    const before = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food.log.length);
    await p.click('#foodQuick [data-qusual="0"]'); await p.waitForTimeout(200);
    check('one tap logs the whole usual meal', (await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food.log.length)) > before);
    check('"Anything else?" extras after the meal', /Anything else\?/.test(await p.textContent('#foodLog')));
    await p.click('#foodLog [data-extra^="chai|"], #foodLog [data-extra]'); await p.waitForTimeout(200);
  }
  await p.click('#foodCal [data-calday="1"]'); /* 27 Dec 2026: the ‹ › pair is gone, the day strip does it in one tap */ await p.waitForTimeout(200);
  check('yesterday on the day strip shows yesterday\'s food', /Yesterday’s food/.test(await p.textContent('#foodDayTitle')) && /Paratha|paratha/.test(await p.textContent('#foodLog')));
  await p.check('#dayIncomplete'); await p.waitForTimeout(100);
  check('"I didn\'t log everything" marks the day', await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('shred_qk_v1')).food.incomplete || {}).length === 1));
  await p.uncheck('#dayIncomplete');
  p.once('dialog', d => d.accept("Ammi's lunch"));
  await p.click('#foodLog [data-savemeal="Lunch"]'); await p.waitForTimeout(200);
  const todayBefore = await p.evaluate(async () => { const N = await import('/js/nutrition.js'); return N.dayTotals(JSON.parse(localStorage.getItem('shred_qk_v1')).food.log).items.length; });
  await p.click('#foodLog [data-copy="Lunch"]'); await p.waitForTimeout(200);
  const todayAfter = await p.evaluate(async () => { const N = await import('/js/nutrition.js'); return N.dayTotals(JSON.parse(localStorage.getItem('shred_qk_v1')).food.log).items.length; });
  check('copy yesterday\'s lunch to today (karahi + roti)', todayAfter === todayBefore + 2 && /Today’s food/.test(await p.textContent('#foodDayTitle')), `${todayBefore} → ${todayAfter}`);
  await p.fill('#foodSearch', 'ammi'); await p.waitForTimeout(150);
  check('saved meal found in search', /Ammi's lunch/.test(await p.textContent('#foodResults')) && /Your saved meal/.test(await p.textContent('#foodResults')));
  await p.fill('#foodSearch', 'hum 4 the, karahi aur 2 roti'); await p.waitForTimeout(150);
  check('"hum 4 the": karahi divided by 4, rotis stay yours', /Shared by 4/.test(await p.textContent('#foodResults')) && /2 roti/i.test(await p.textContent('#foodResults')), (await p.textContent('#foodResults')).slice(0, 200));
  check('"hum 4 the" is not read as a food, the karahi reads ¼ katori, no "No match" line', !/Didn’t catch/.test(await p.textContent('#foodResults')) && /¼ katori/.test(await p.textContent('#foodResults')) && !/No match for/.test(await p.textContent('#foodResults')), (await p.textContent('#foodResults')).slice(0, 220));
  await p.fill('#foodSearch', '');
  const sel = await p.$('#foodLog [data-sharemeal]');
  if (sel) { const k0 = await p.textContent('#foodToday .kbig'); await sel.selectOption('3'); await p.waitForTimeout(200); check('"Shared? 3 people" lowers the meal', (await p.textContent('#foodToday .kbig')) !== k0, `${k0} → ${await p.textContent('#foodToday .kbig')}`); }
  // Which meal: log lunch late
  await p.fill('#foodSearch', 'roti'); await p.click('#foodResults [data-ref*=\'"roti"\']'); await p.waitForTimeout(100);
  check('sheet asks which meal', /Which meal\?/.test(await p.textContent('#foodSheetBody')));
  await p.click('#foodSheetBody .fseg[data-key="meal"] [data-v="Breakfast"]');
  check('save button follows the meal', /breakfast/i.test(await p.textContent('#fsSave')));
  await p.click('#fsSave'); await p.waitForTimeout(150);
  check('the roti went to breakfast', await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('shred_qk_v1')).food.log; return l[l.length - 1].meal === 'Breakfast'; }));
  // Diet breaks: 13 weeks into a cut with no break, QK suggests one; starting it moves the target to maintenance.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); s.profile.dietGoal = 'lose'; s.profile.breakMode = 'auto'; s.profile.dietBreak = null;
    s.food.adapt = { ...(s.food.adapt || {}), cutStart: Date.now() - 13 * 7 * 864e5, lastAt: Date.now(), breakSnoozeUntil: null };
    // 27 Dec 2026: past days left by the steps above are cleared. With the corrected dish calories they averaged near
    // maintenance, and the app rightly does not count such a week as cutting (js/phase.js weekPattern), so it said 12.
    { const d0 = new Date(); d0.setHours(0, 0, 0, 0); s.food.log = (s.food.log || []).filter(e => e.at >= d0.getTime()); }
    s.food.weights = [Date.now() - 864e5]. map(at => ({ at, kg: 80 })); localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
  await p.reload(); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300);
  const ft = await p.textContent('#foodToday');
  check('13 weeks of cutting: the app suggests a diet break', /Take a diet break/.test(ft) && /13 weeks of cutting/.test(ft), ft.slice(Math.max(0, ft.indexOf('Take a diet'))).replace(/\s+/g, ' ').slice(0, 200)); // 26 Dec 2026: shorter card, one phase decision (js/diet-phase.js)
  check('diet breaks setting is there (QK suggests by default)', (await p.$eval('#tBreaks', el => el.value)) === 'auto');
  const cutK = await p.evaluate(async () => (await import('/js/nutrition.js')).targets(JSON.parse(localStorage.getItem('shred_qk_v1')).profile).kcal);
  await p.click('#foodToday [data-brk="start"]'); await p.waitForTimeout(250);
  const ft2 = await p.textContent('#foodToday');
  check('on the break: day 1, maintenance calories, water-weight heads-up', /Diet break · day 1 of 14/.test(ft2) && /not fat/.test(ft2), ft2.match(/Diet break.{0,120}/)?.[0]);
  const brkK = await p.evaluate(async () => (await import('/js/nutrition.js')).targets(JSON.parse(localStorage.getItem('shred_qk_v1')).profile).kcal);
  check('the calorie target rises to maintenance during the break', brkK > cutK, `${cutK} → ${brkK}`);
  p.once('dialog', d => d.accept());
  await p.click('#foodToday [data-brk="end"]'); await p.waitForTimeout(250);
  const back = await p.evaluate(async () => (await import('/js/nutrition.js')).targets(JSON.parse(localStorage.getItem('shred_qk_v1')).profile).kcal);
  check('ending early goes back to the cut', back === cutK && !/Diet break · day/.test(await p.textContent('#foodToday')), `${back}`);
  check('the break is remembered for learning', await p.evaluate(() => (JSON.parse(localStorage.getItem('shred_qk_v1')).food.adapt.breaks || []).length === 1));
  // Weekends that undo the week: weekdays on target, Fri–Sun far over. No break; the weekend card with three choices.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); s.profile.dietBreak = null; s.profile.bigDays = []; s.food.adapt = { ...s.food.adapt, cutStart: Date.now() - 13 * 7 * 864e5, breaks: [], breakSnoozeUntil: null, weekendSnoozeUntil: null };
    const end = new Date(); end.setHours(0, 0, 0, 0); const log = [];
    for (let d = 1; d <= 28; d++) { const t = new Date(end); t.setDate(t.getDate() - d); t.setHours(13); log.push({ id: 'wk' + d, at: t.getTime(), name: 'Day total', ref: { t: 'dish', id: 'chicken_karahi' }, opts: { servings: 1 }, kcal: [0, 5, 6].includes(t.getDay()) ? 4000 : 1500, p: 100, c: 100, f: 50, fibre: 5, meal: 'Lunch' }); }
    s.food.log = [...(s.food.log || []).filter(e => e.at >= end.getTime()), ...log]; localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
  await p.reload(); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300);
  const wkT = await p.textContent('#foodToday');
  check('weekends cancel the deficit: "Your weekends" card, not a break', /Your weekends/.test(wkT) && /Fri–Sun/.test(wkT) && !/Take a diet break/.test(wkT), wkT.match(/Your weekends.{0,200}/)?.[0] || wkT.slice(0, 300));
  await p.click('#foodToday [data-brk="spread"]'); await p.waitForTimeout(250);
  check('"Give my weekends more" sets Sat + Sun as bigger days and hides the card', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).profile.bigDays.join() === '6,0') && !/Your weekends/.test(await p.textContent('#foodToday')));
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); s.profile.bigDays = []; s.food.log = s.food.log.filter(e => !String(e.id).startsWith('wk')); localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); s.profile.dietGoal = 'maintain'; localStorage.setItem('shred_qk_v1', JSON.stringify(s)); });
  await p.reload(); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(200);
  // Chat: the client messages QK (preview mode on this phone); Muhammad answers or hands over to QK.
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(200);
  // 19 Dec 2026 (journey brief §2 step 5): Talk to Muhammad is the one entry on every screen; Muhammad is opened from it.
  await p.click('#talkBtn'); await p.waitForTimeout(400);
  check('Talk to Muhammad (on every screen) reaches Muhammad, labelled as the app\'s assistant', /Muhammad/.test(await p.textContent('#talkAssistant')) && /automated assistant/.test(await p.textContent('#talkAssistant')));
  await p.click('#talkAssistant [data-talk-chat]');
  check('chat introduces Muhammad as QK\'s assistant', /Muhammad, QK's assistant/.test(await p.textContent('#chatNote')));
  check('mic languages: Urdu, English, Arabic…', /اردو/.test(await p.textContent('#chatMicLang')) && /العربية/.test(await p.textContent('#chatMicLang')));
  await p.fill('#chatText', 'My knee hurts when I squat'); await p.click('#chatForm .cta'); await p.waitForTimeout(1100);
  const th = await p.textContent('#chatThread');
  // 1 Jan 2027, deliberate: no coach is connected on this phone, so it says so and names a doctor instead of sending them to QK (js/assistant-policy.js, 31 Dec 2026).
  check('injury, no coach connected → says nobody else has seen it, and to see a doctor; no "contact QK"', /No coach is connected on this phone/.test(th.slice(-420)) && /skip anything that hurts/.test(th) && /see a doctor/.test(th.slice(-260)) && !/contact QK directly/.test(th), th.slice(-420));
  check('chat: "my knee hurts" is remembered so QK can check on it in a few days (js/care.js)', await p.evaluate(() => (JSON.parse(localStorage.getItem('shred_qk_v1')).care?.heard || []).some(h => h.kind === 'pain' && h.key === 'knee' && h.nextAt > Date.now() + 2 * 864e5)));
  // Offline Muhammad (assistCtx → chatFoodToday().notes): the day-tag pattern lines and this week's check-in note.
  await p.evaluate(() => {
    const S = window.__shred.S, D = 864e5, k = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    window.__notesOld = { tags: S.food.dayTags, w: S.food.weights.slice(), note: S.food.adapt?.note };
    S.food.dayTags = {}; S.food.weights = [];
    for (let n = 30; n >= 1; n--) { if (n % 4 === 0) S.food.dayTags[k(Date.now() - n * D)] = ['late-dinner']; }
    for (let n = 30; n >= 0; n--) { const d = new Date(Date.now() - n * D); d.setHours(7, 0, 0, 0); const prev = (S.food.dayTags[k(d.getTime() - D)] || []).includes('late-dinner'); S.food.weights.push({ at: d.getTime(), kg: 80 + (prev ? 0.6 : 0) + (n % 3) * 0.05 }); }
    (S.food.adapt ||= {}).note = { reasons: ['travel'], text: 'Lahore for a wedding', at: Date.now() };
  });
  await p.fill('#chatText', 'any patterns in my tags?'); await p.press('#chatText', 'Enter'); await p.waitForTimeout(1100);
  { const th = await p.textContent('#chatThread');
    check('Muhammad on the phone gives the tag patterns and the week\'s note', /patterns, not causes/.test(th) && /On late-dinner days, your next-morning weight was usually/.test(th) && /This week was marked travelling, so the app kept your targets the same\. Your note: "Lahore for a wedding"/.test(th), th.slice(-300)); }
  await p.evaluate(() => { const S = window.__shred.S, o = window.__notesOld; S.food.dayTags = o.tags || {}; S.food.weights = o.w; if (o.note) S.food.adapt.note = o.note; else delete S.food.adapt.note; });
  // Since fx-muhammad5k the offline knowledge base answers this one directly ("roti, daal, chawal aur chai sab fit hote
  // hain..."); before it, the general warm reply ("Acha sawal hai") was the answer. Either is a real answer.
  await p.fill('#chatText', 'kitni roti kha sakta hoon?'); await p.press('#chatText', 'Enter'); await p.waitForTimeout(1100);
  check('other questions get a real, warm answer (no "preview" or "once connected")', /Acha sawal hai|roti[^.]*fit hote hain/.test(await p.textContent('#chatThread')) && !/\(Preview\)|once your coach is connected/i.test(await p.textContent('#chatThread')), (await p.textContent('#chatThread')).slice(-200));
  // Food is never logged from chat without a tap (QK, 2026-11-30: a misheard meal means wrong calories).
  const logBefore = await p.evaluate(() => window.__shred.S.food?.log?.length || 0);
  await p.fill('#chatText', 'maine 2 roti aur daal khayi'); await p.press('#chatText', 'Enter'); await p.waitForTimeout(900);
  const heard = await p.textContent('#chatThread');
  check('chat food: Muhammad says what he heard, with calories, and asks first', /Suna: .*roti/i.test(heard) && /kcal/.test(heard) && await p.isVisible('[data-chatact]'), heard.slice(-220));
  check('chat food: nothing is logged before the tap', (await p.evaluate(() => window.__shred.S.food?.log?.length || 0)) === logBefore);
  await p.click('[data-chatact]'); await p.waitForTimeout(300);
  check('chat food: "Add to today" logs it and says so', (await p.evaluate(() => window.__shred.S.food?.log?.length || 0)) > logBefore && /Added/.test(await p.textContent('#chatThread')));
  // Muhammad as PA: "I play cricket, I'm a fast bowler" sets the plan up himself (QK, 2026-11-30).
  await p.fill('#chatText', "I'm an athlete, I play cricket and I'm a fast bowler"); await p.press('#chatText', 'Enter'); await p.waitForTimeout(900);
  check('PA: Muhammad sets the sport plan up himself and says so', /Done/.test(await p.textContent('#chatThread')) && /Fast bowler/.test(await p.textContent('#chatThread')) && /^ath-cricket-fast/.test(await p.evaluate(() => window.__shred.S.program?.id || '')), (await p.textContent('#chatThread')).slice(-260));
  check('PA: one tap to start today\'s session, or change it', /Start today's session/.test(await p.textContent('#chatThread')) && /Change/.test(await p.textContent('#chatThread')));
  // Muhammad knows who he's talking to, even on "hi" (QK, 2026-11-30): this client is now a cricket fast bowler.
  await p.fill('#chatText', 'salam Muhammad'); await p.press('#chatText', 'Enter'); await p.waitForTimeout(900);
  { const th = await p.textContent('#chatThread');
    check('PA: "salam" gets Wa alaikum salam, their sport and the Performance Lab', /Wa alaikum salam/.test(th.slice(-400)) && /Cricket/.test(th.slice(-400)) && /Performance Lab/.test(th.slice(-300)), th.slice(-300)); }
  check('the app never labels Muhammad "AI"', !/\bAI\b/.test(await p.textContent('#chatSheet')) && !/\bAI\b/.test(await p.textContent('#talkAssistant')));
  await p.fill('#chatText', 'میرے گھٹنے میں درد ہے'); await p.click('#chatForm .cta'); await p.waitForTimeout(1100);
  { const th = await p.textContent('#chatThread'); check('Urdu in → Urdu reply: no coach connected, see a doctor', /اس فون پر کوئی کوچ منسلک نہیں ہے/.test(th) && /ڈاکٹر کو دکھائیں/.test(th) && !/QK سے براہِ راست رابطہ کریں/.test(th), th.slice(-300)); }
  // Play a reply aloud: no server here, so the phone's own voice reads it in the message's language.
  await p.evaluate(() => { window.__spoke = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ lang: 'ur-PK', name: 'Urdu' }, { lang: 'en-IN', name: 'English' }], cancel() {}, speak: u => window.__spoke.push([u.lang, u.text]) } }); });
  await p.evaluate(() => [...document.querySelectorAll('#chatThread .chat-msg.assistant [data-play]')].pop().click()); await p.waitForTimeout(100);
  const spoke = await p.evaluate(() => window.__spoke);
  check('▶ Play reads the Urdu reply in an Urdu voice', spoke.length === 1 && spoke[0][0] === 'ur-PK' && /کوئی کوچ منسلک نہیں/.test(spoke[0][1]), JSON.stringify(spoke).slice(0, 120));
  await p.check('#chatSpeak'); await p.waitForTimeout(100);
  await p.fill('#chatText', 'protein?'); await p.click('#chatForm .cta'); await p.waitForTimeout(1100);
  check('"Read replies aloud" plays new replies by itself', (await p.evaluate(() => window.__spoke.length)) >= 3);
  await p.uncheck('#chatSpeak');
  await shot('9-chat');
  await p.click('#chatClose');
  // The dashboard: the conversation, flagged for QK; QK replies and it's handled.
  await p.goto('https://shred.local/coach.html'); await p.waitForTimeout(800);
  const inbox = await p.textContent('#ccInbox');
  check('dashboard inbox: this phone\'s chat needs QK', /Needs you · Pain or injury/.test(inbox) && /1 needs you|2 need you/.test(await p.textContent('#ccCount')), inbox.slice(0, 200));
  await p.click('#ccInbox .cc-row.needs >> nth=0'); await p.waitForTimeout(300);
  check('opening it shows the whole conversation', /\(AI\)/.test(await p.textContent('#ccChat')) && /Mark handled/.test(await p.textContent('#ccChat')));
  const who = await p.textContent('#cdDetail h2');
  await p.fill('#ccReply', 'Rest it 3 days, then we test it together.'); await p.click('#ccSend'); await p.waitForTimeout(200);
  check('QK replies; the flag is handled', /Rest it 3 days/.test(await p.textContent('#ccChat')) && !/Mark handled/.test(await p.textContent('#ccChat')), who);
  await p.click('#ccOff'); await p.waitForTimeout(100);
  check('QK can switch Muhammad off for one client', !(await p.$eval('#ccOff', b => b.checked)));
  await p.fill('#ccStyle', 'Short, Roman Urdu, call them champ.'); await p.click('#ccSave'); await p.waitForTimeout(100);
  check('Muhammad\'s style saves', /Short, Roman Urdu/.test(await p.evaluate(() => localStorage.getItem('qk_demo_assistant'))));
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await p.click('#talkBtn'); await p.waitForTimeout(400); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForTimeout(300); // 19 Dec 2026: via Talk to Muhammad
  check('client sees QK\'s own reply, labelled QK', /QK\s*Rest it 3 days/.test(await p.textContent('#chatThread')), (await p.textContent('#chatThread')).slice(-120));
  await p.click('#chatClose');
  await p.goto('https://shred.local/coach.html'); await p.waitForTimeout(800);
  check('handled stays handled after a reload (only the sample client still needs QK)', (await p.textContent('#ccCount')).trim() === '1 needs you', await p.textContent('#ccCount'));
  await p.click('.cd-row'); await p.waitForTimeout(200);
  await shot('6-coach');
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nfood e2e passed');
  process.exit(fails ? 1 : 0);
})();
