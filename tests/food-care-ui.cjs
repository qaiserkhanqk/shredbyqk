// Food screen, 23 Dec 2026 audit fixes (nutrition): halal by default in search, the Food settings fold (calorie-free,
// non-halal switch, health details), condition guards on the plan and targets, one water goal, food for a day with
// cravings, the Ramadan day, and learned ideas with Undo.
// Run: node tests/food-care-ui.cjs   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const pad = n => String(n).padStart(2, '0');

(async () => {
  const b = require('./browser.cjs').pinFullSignUp(await chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const patch = async fn => { await p.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('shred_qk_v1')); (${fn})(s); localStorage.setItem('shred_qk_v1', JSON.stringify(s)); })()`); await p.reload(); await p.waitForSelector('.tabs [data-tab=food]'); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500); };
  const search = async q => { await p.fill('#foodSearch', ''); await p.fill('#foodSearch', q); await p.waitForTimeout(500); return p.textContent('#foodResults'); };
  const openPrefs = async () => { await p.evaluate(() => { document.querySelector('#foodSettings').open = true; }); /* 27 Dec 2026, deliberate (QK: "way too crowded"): one "Food settings" fold holds every food setting */ if (!(await p.$eval('#foodPrefsFold', d => d.open))) await p.click('#foodPrefsFold > summary'); };

  await p.goto('https://shred.local/');
  await signUp(p, { goal: 'lose', name: 'Sara' });
  await patch(`s => { Object.assign(s.profile, { weightKg: 80, heightCm: 178, age: 30, sex: 'male', dietGoal: 'lose' }); }`);

  /* ---- halal by default ---- */
  // "Ham and bean soup" is a pork item in the food data. (Turkey and beef "bacon" at halal chains are cleared by name and stay.)
  const hasHam = () => p.$$eval('#foodResults button, #foodResults [data-ref]', els => els.some(e => /ham (and|&) bean/i.test(e.textContent)));
  let txt = await search('ham and bean');
  check('search "ham and bean": the pork soup is not offered by default', !(await hasHam()), txt.slice(0, 160));
  check('…and one line says results were hidden, with where to change it', await p.isVisible('#halalHidden'), txt.slice(0, 200));
  check('search "chicken karahi" is untouched', /karahi/i.test(await search('chicken karahi')) && !(await p.$('#halalHidden')));
  await p.fill('#foodSearch', '');

  /* ---- Food settings: one tap from the Food screen ---- */
  check('Food settings is a single fold on the Nutrition page (not inside another fold), with the halal and health choices in it', await p.evaluate(() => { const f = document.querySelector('#foodSettings'); return !!f && !f.parentElement.closest('details') && f.contains(document.querySelector('#foodPrefsFold')); }));
  await openPrefs();
  check('non-halal switch is off by default', !(await p.isChecked('#halalShow')));
  check('calorie-free mode is in Food settings', await p.isVisible('#foodNoCal') && !(await p.isChecked('#foodNoCal')));
  await p.check('#halalShow'); await p.waitForTimeout(300);
  check('switch on → saved on the phone', (await state()).food.showNonHalal === true);
  txt = await search('ham and bean');
  check('switch on → the pork soup shows in search', await hasHam() && !(await p.$('#halalHidden')), txt.slice(0, 160));
  await p.fill('#foodSearch', ''); await openPrefs(); await p.uncheck('#halalShow'); await p.waitForTimeout(300);
  check('switch off again → hidden again', (await state()).food.showNonHalal === false && await (async () => { await search('ham and bean'); return p.isVisible('#halalHidden') && !(await hasHam()); })());
  await p.fill('#foodSearch', '');

  /* ---- calorie-free mode from Food settings ---- */
  await openPrefs(); await p.check('#foodNoCal'); await p.waitForTimeout(400);
  check('calorie-free: saved, and the Your targets switch agrees', (await state()).prefs.noCalories === true && await p.isChecked('#tNoCal'));
  check('calorie-free: Food settings stays open after the tap', await p.$eval('#foodPrefsFold', d => d.open));
  await p.uncheck('#foodNoCal'); await p.waitForTimeout(300);

  /* ---- health details → guards ---- */
  // The day's calorie target, worked out by the app's own module from what is saved on the phone.
  const target = () => p.evaluate(async () => { const N = await import('/js/nutrition.js'); return N.targets(JSON.parse(localStorage.getItem('shred_qk_v1')).profile)?.kcal; });
  const kcal0 = await target();
  await openPrefs();
  check('nothing declared: no guard box, insulin not offered yet', !(await p.$('#guardBox')) && !(await p.$('[data-fooddetail=insulin]')));
  await p.click('[data-fooddetail=diabetesT2]'); await p.waitForTimeout(400);
  check('ticking type 2 diabetes stores it in the shared health profile', (await state()).profile.healthFlags.includes('diabetesT2'));
  check('…the guard lines show what the app now does', /doctor or dietitian/.test(await p.textContent('#guardBox')));
  check('…and insulin and sulfonylurea are now offered', await p.isVisible('[data-fooddetail=insulin]') && await p.isVisible('[data-fooddetail=sulfonylurea]'));
  check('…general information shows with the not-reviewed line (no reviewer is claimed)', /Not yet reviewed|not been reviewed|Ask your doctor or dietitian/i.test(await p.textContent('#patBox')) && !/Reviewed by a dietitian for the app/.test(await p.textContent('#patBox')), (await p.textContent('#patBox')).slice(0, 200));
  await p.click('[data-fooddetail=insulin]'); await p.waitForTimeout(500);
  const kcal1 = await target();
  check('insulin: the calorie cut is made gentler, and the screen says why', kcal0 > 0 && kcal1 > kcal0 && /doctor/.test(await p.textContent('#condHeld').catch(() => '')), `${kcal0} → ${kcal1}`);
  check('insulin: "My doctor has agreed my eating plan" appears, unticked', await p.isVisible('#docAgreed') && !(await p.isChecked('#docAgreed')));
  await p.check('#docAgreed'); await p.waitForTimeout(500);
  check('doctor agreed → the usual cut returns', (await target()) === kcal0 && !(await p.$('#condHeld')));
  await p.uncheck('#docAgreed'); await p.waitForTimeout(300);

  /* ---- the plan says what it took into account; coeliac keeps wheat out ---- */
  await p.click('[data-fooddetail=coeliac]'); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.querySelector('#foodPlan [data-plan=start], #food [data-plan=start]'); b && b.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const b = [...document.querySelectorAll('#foodPlan button')].find(x => /make|build|create/i.test(x.textContent)); b && b.click(); }); await p.waitForTimeout(900);
  const s1 = await state();
  if (s1.food.plan) {
    const ids = s1.food.plan.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.id)));
    check('plan made with coeliac ticked: no roti, paratha, bread, pasta or oats in any option', !ids.some(id => /roti|paratha|bread|naan|pasta|oats|suji|daliya/i.test(id)), ids.filter(id => /roti|paratha|bread|naan|pasta|oats|suji|daliya/i.test(id)).join());
    check('the plan card says in one line which conditions it took into account', /takes into account/.test(await p.textContent('#planCond')) && /coeliac/i.test(await p.textContent('#planCond')), await p.textContent('#planCond').catch(() => ''));
    check('the member\'s own saved answers are not rewritten by a guard', !(s1.food.plan.answers.avoid || []).includes('gluten'));
  } else check('a diet plan could be made from the form', false, 'no plan in state');

  /* ---- one water goal; fluid limit ---- */
  check('water bar shows a goal', / \/ [\d.]+ ?L/.test(await p.textContent('#waterNow')), await p.textContent('#waterNow'));
  await openPrefs();
  await patch(`s => { s.profile.healthFlags = [...new Set([...(s.profile.healthFlags || []), 'kidney'])]; }`);
  check('kidney disease: the water bar shows no goal and the doctor line', !/ \/ /.test(await p.textContent('#waterNow')) && /fluid amount your doctor gave you/.test(await p.textContent('#waterWhy')), await p.textContent('#waterNow'));
  check('kidney disease: no "protein left" ideas are pushed', !(await p.$('[data-pidea]')));

  /* ---- a day with cravings ---- */
  const today = (d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)(new Date());
  await patch(`s => { s.profile.healthFlags = (s.profile.healthFlags || []).filter(f => f !== 'kidney'); s.profile.sex = 'female'; s.moodLog = [...(s.moodLog || []).filter(e => e.day !== '${today}'), { day: '${today}', mood: 3, x: { cravings: 2 } }]; }`);
  check('cravings logged in the check-in → a kind food card on Nutrition', await p.isVisible('#cycleFood') && /Appetite often rises before a period/.test(await p.textContent('#cycleFood')));
  const care = await p.textContent('#cycleFood');
  check('…with no weight, calorie or "be careful" talk', !/\b(kcal|calorie|weight|careful|cheat|guilt|burn)\b/i.test(care), care.slice(0, 200));
  check('…and one-tap foods that respect coeliac (no oatmeal)', !/oatmeal/i.test(care));
  await p.click('.tabs [data-tab=home]').catch(() => {}); await p.waitForTimeout(400);
  check('Home: the Nutrition card carries the same kind line', /Appetite often rises/.test(await p.textContent('#homeFood').catch(() => '')), (await p.textContent('#homeFood').catch(() => '')).slice(0, 200));

  /* ---- learned ideas with Undo ---- */
  await patch(`s => { const now = Date.now(), d = t => { const x = new Date(t); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    s.food.learn = { seen: { 'dish:protein_shake': { days: [0, 1, 2, 3, 4].map(i => d(now - i * 864e5)), taps: 0 } }, undone: {} }; }`);
  await openPrefs();
  const learnTxt = await p.textContent('#learnBox');
  if (/never picked/.test(learnTxt)) {
    check('Food settings lists what quick ideas learned, each with Undo', await p.isVisible('[data-learnundo]'));
    await p.click('[data-learnundo]'); await p.waitForTimeout(300);
    check('Undo removes the learned change', !(await p.$('[data-learnundo]')));
  } else check('learning box shows with its switch (no shake idea in this build to drop)', await p.isVisible('#learnOn'), learnTxt.slice(0, 160));

  /* ---- layout: no sideways scroll, tap targets ---- */
  await openPrefs();
  check('no sideways scroll on Nutrition at 400 px', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  const small = await p.evaluate(() => [...document.querySelectorAll('#foodPrefs button, #foodPrefs label.check, #foodCare button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => (e.textContent || '').trim().slice(0, 24) + ':' + Math.round(e.getBoundingClientRect().height)));
  check('Food settings and the care card: every tap target is at least 44 px tall', small.length === 0, small.join(' | '));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));

  await b.close();
  console.log(fails ? `\n${fails} failed` : '\nfood-care-ui: all pass');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
