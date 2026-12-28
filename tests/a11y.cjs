// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Accessibility audit of the cycle screens, sign-up and the main tabs with axe-core (WCAG 2.0/2.1 A and AA rules). Synthetic data only.
// Needs axe-core:  npm install --no-save axe-core@4.10.2   (or set AXE_PATH to axe.min.js)
// If axe-core is missing the run FAILS (exit 1) and says so; it never reports a skipped audit as passed.
// Critical and serious violations fail; moderate and minor ones are listed. Run: node tests/a11y.cjs
const { launch, openCycle } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch { /* reported below */ }
if (!AXE || !fs.existsSync(AXE)) { console.log('FAIL axe-core is not installed. Install it with: npm install --no-save axe-core@4.10.2 (or set AXE_PATH)'); console.log('1 FAILED of 1'); process.exit(1); }
const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const ALL = { cycleTracking: true, phaseEducation: true, patternInsights: true, symptomForecast: true, quickSuggestions: true, sensorPrompts: true, temperatureResearch: true, lhTests: true, comfortSuggestions: true, midlifeMode: true, companion: true, temperatureEstimate: true };

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function page(flags) {
    const c = await b.newContext({ serviceWorkers: 'block' }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(f => localStorage.setItem('shred_flags_v1', JSON.stringify(f)), flags);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await openCycle(p); await p.waitForTimeout(600);
    return { c, p };
  }
  async function audit(p, label) {
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); // audit hidden sections too
    if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ path: AXE });
    const r = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
    const bad = r.violations.filter(v => ['critical', 'serious'].includes(v.impact)), soft = r.violations.filter(v => !['critical', 'serious'].includes(v.impact));
    const fmt = vs => vs.map(v => `${v.id} (${v.impact}, ${v.nodes.length}): ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`).join(' ;; ');
    check(`${label}: no critical or serious WCAG A/AA violations (${r.passes.length} rules passed)`, bad.length === 0, fmt(bad));
    if (soft.length) console.log(`note ${label}: moderate/minor: ${fmt(soft)}`);
  }
  try {
    { // Self-check: the audit must catch a planted error (an image without a text alternative), or it proves nothing.
      const { c, p } = await page(ALL); await p.addScriptTag({ path: AXE });
      const v = await p.evaluate(async () => { const i = document.createElement('img'); i.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; document.body.append(i); const r = await axe.run(document, { runOnly: ['image-alt'] }); i.remove(); return r.violations.map(x => x.id); });
      check('self-check: the audit detects a planted image without alt text', v.includes('image-alt'), v.join(','));
      await c.close();
    }
    { const { c, p } = await page(ALL); await audit(p, 'consent screen'); await c.close(); }
    {
      const { c, p } = await page(ALL);
      await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(500);
      await p.click('#cySettings summary'); await p.check('[data-cat=pain]'); await p.waitForTimeout(400);
      await p.click('[data-act=logStart]'); await p.waitForTimeout(600);
      await audit(p, 'cycle screen, every feature on');
      await c.close();
    }
    {
      const { c, p } = await page({ cycleTracking: true, pregnancyMode: true, companion: true });
      await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(500);
      await p.click('#cySituation summary'); await p.fill('#cyPregDue', plus(140)); await p.click('[data-act=pregStart]'); await p.waitForTimeout(700);
      await audit(p, 'pregnancy mode');
      await p.fill('#cyBirthDate', plus(0)); await p.click('[data-act=pregBirth]'); await p.waitForTimeout(700);
      await audit(p, 'postpartum mode');
      await c.close();
    }
    { // Sign-up steps and the four main tabs (ease-of-use pass, 2026-12-09), on a 390 px phone.
      const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
      await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
      const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
      const cl = async s => { await p.click(s); await p.waitForTimeout(250); };
      await p.goto('https://shred.local/'); await p.waitForTimeout(700);
      // complete brief 13 Dec 2026 §2: nine-stage sign-up; every stage is audited, including the new welcome, route,
      // usual week, food, optional health (with the private Cycle offer for an adult woman), bloods and plan review.
      await audit(p, 'sign-up: welcome'); await cl('#obMake');
      await p.fill('#aboutName', 'Sara'); await cl('#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '31'); await p.dispatchEvent('#aboutYears', 'change'); await p.waitForTimeout(150);
      await audit(p, 'sign-up: about you'); await cl('#aboutNext');
      await audit(p, 'sign-up: height and weight'); await p.fill('#obHeightCm', '163'); await p.fill('#obWeight', '70'); await cl('#obBodyNext');
      await audit(p, 'sign-up: what are you training for'); await cl('#obAreas [data-area=physical]');
      await audit(p, 'sign-up: your usual week'); await cl('#obLifeSkip');
      await audit(p, 'sign-up: goal'); await cl('#obGoals [data-goal=lose]');
      await audit(p, 'sign-up: training'); await cl('#obTrainNext');
      await audit(p, 'sign-up: food'); await cl('#obFoodSkip');
      await audit(p, 'sign-up: optional health and private Cycle offer'); await cl('#obMindSkip');
      // 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan.
      // 23 Dec 2026 (female brief, deliberate): an adult woman is shown the optional Cycle & life stage card first. It is audited too, then skipped.
      if (await p.$('#obHealth [data-lc=skip]')) { await audit(p, 'sign-up: Cycle and life stage card'); await cl('#obHealth [data-lc=skip]'); }
      await audit(p, 'sign-up: health question'); await cl('#obHealth [data-hpc=diabetes]'); await cl('#hpNext');
      await audit(p, 'sign-up: safety check'); await cl('#obHealth [data-hps=none]');
      // 23 Dec 2026 (female brief, deliberate): bloods now follows the health step. Still audited.
      await audit(p, 'sign-up: bloods'); await cl('#obBloodsLater');
      await audit(p, 'sign-up: plan'); await cl('#obDone'); await p.waitForTimeout(600);
      await p.goto('https://shred.local/'); await p.waitForTimeout(900);
      for (const [t, label] of [['today', 'Home'], ['train', 'Training'], ['food', 'Nutrition'], ['brain', 'Mind']]) {
        await p.click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(600); await audit(p, `${label} tab`);
      }
      // Longevity overview and its sub-pages (QK 2026-12-10: biology tiles, Bloods screen, Skin and Hair).
      await p.evaluate(() => { const S = window.__shred.S, n = Date.now(); S.longevity = { bloods: [{ id: 'vitd', si: 40, unit: 'nmol/L', at: n - 9e8 }, { id: 'hba1c', si: 6.1, unit: '%', at: n - 9e8 }] }; });
      await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(600); await audit(p, 'Longevity tab');
      for (const [id, label] of [['bloods', 'Bloods'], ['skin', 'Skin'], ['hair', 'Hair']]) {
        await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300); await p.click(`#lgBio [data-bio=${id}]`); await p.waitForTimeout(600); await audit(p, `${label} page`);
      }
      await c.close();
    }
    { // Rehab page: joints, flares and medicines (js/joints-ui.js), every section, on a 390 px phone.
      const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
      await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
      const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
      const cl = async s => { await p.click(s); await p.waitForTimeout(250); };
      await p.goto('https://shred.local/'); await p.waitForTimeout(500);
      await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); // complete brief 13 Dec 2026 §2: nine-stage sign-up via the shared helper
      await p.evaluate(() => { window.__shred.S.profile.age = 40; window.__shred.S.profile.ageSetAt = Date.now(); });
      await p.waitForSelector('#jtCard', { timeout: 5000 });
      for (const sec of ['diary', 'map', 'meds', 'bone', 'fn', 'review', 'about']) {
        await cl(`[data-jsec=${sec}]`);
        if (sec === 'map') { await cl('svg.jt-fig [data-joint=knee_L]'); await cl('#jmPick [data-jmark=tender]'); }
        await audit(p, `rehab joints: ${sec}`);
      }
      await c.close();
    }
  } catch (e) { check('run completed', false, e.stack); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
