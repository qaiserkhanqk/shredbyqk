// Browser test of rate of gain, own calories and protein, and the check-in that follows the chosen pace (26 Dec 2026).
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 320, height: 700 } }); await c.route('https://shred.local/**', serve);
  // Home folds its lower cards behind "More" since the 2026-12 redesign (js/ux-fold.js): open the folds, as the other suites do.
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p, { route: 'physical' }) /* complete brief 13 Dec 2026 stage 3: wellbeing has no programme; this test needs one */; await p.waitForTimeout(500);
  const text = sel => p.evaluate(s => document.querySelector(s)?.innerText || '', sel), has = sel => p.evaluate(s => !!document.querySelector(s), sel);
  const set = async fn => { await p.evaluate(fn); await p.evaluate(() => { const S = window.__shred.S; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }); await p.reload(); await p.waitForTimeout(700); };
  const noSide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  const open = async () => { await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(400); await p.evaluate(() => { for (let d = document.querySelector('#tOwnKcal'); d; d = d.parentElement) { if (d.tagName === 'DETAILS') d.open = true; } }); await p.waitForTimeout(150); };
  const target = () => p.evaluate(async () => (await import('/js/nutrition.js')).targets(window.__shred.S.profile));
  const val = (id, v) => p.$eval(id, (el, x) => { el.value = x; el.dispatchEvent(new Event('change', { bubbles: true })); }, v).then(() => p.waitForTimeout(250));
  await set(() => { const S = window.__shred.S; S.profile.startedAt = Date.now() - 60 * 864e5; Object.assign(S.profile, { sex: 'male', age: 30, heightCm: 178, weightKg: 80, goal: 'muscle', dietGoal: 'gain', job: 'desk' }); });
  await open(); const t0 = await target();
  check('the pace text says 0.7%, the number the app uses', /0\.7% a week/.test(await text('#tPace')) && !/0\.75%/.test(await p.evaluate(() => document.querySelector('#tPace').textContent)));
  await val('#tGainPace', 'slow'); const slow = await target(); await val('#tGainPace', 'steady'); const steady = await target();
  check('rate of gain moves the target and is saved', slow.kcal < steady.kcal && (await p.evaluate(() => window.__shred.S.profile.gainPace)) === 'steady', `${t0.kcal} ${slow.kcal} ${steady.kcal}`);
  await val('#tOwnKcal', '2700'); await val('#tOwnProtein', '150'); let t = await target();
  check('own calories and protein become the day\'s numbers', t.kcal === 2700 && t.protein === 150 && /2,700 kcal/.test(await text('#tSummary')), await text('#tSummary'));
  await p.reload(); await p.waitForTimeout(700); await open();
  check('they are still there after a restart', await p.$eval('#tOwnKcal', e => e.value) === '2700' && await p.$eval('#tOwnProtein', e => e.value) === '150');
  await val('#tOwnKcal', '500'); t = await target();
  check('a number that is too low goes up to the app\'s limit, and the field says so', t.kcal >= t.floor && t.kcal > 1500 && +(await p.$eval('#tOwnKcal', e => e.value)) === t.kcal, String(t.kcal));
  const wide = await p.evaluate(() => { const a = document.querySelector('#tOwnKcal').getBoundingClientRect(), g = document.querySelector('#tGainPace').getBoundingClientRect(); return { a: a.width, g: g.right, w: innerWidth }; });
  check('fields fit a 320 px phone', wide.a > 90 && wide.g <= wide.w && await noSide(), JSON.stringify(wide));
  if (process.env.SHOT) { await p.$eval('#tOwn', e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await p.screenshot({ path: process.env.SHOT }); }
  await val('#tOwnKcal', ''); check('clearing it goes back to the app\'s number', (await target()).kcal === steady.kcal);
  await val('#tOwnKcal', '2700'); await val('#tGoal', 'maintain'); check('a new goal drops the old own calories, keeps own protein', await p.evaluate(() => { const o = window.__shred.S.profile.ownTargets; return !o.kcal && o.protein === 150; }));
  await set(() => { const S = window.__shred.S; S.profile.healthFlags = ['pregnant']; S.profile.sex = 'female'; S.profile.ownTargets = { kcal: 1500, protein: 170 }; }); await open();
  check('pregnancy: the fields are closed, with one line and no reason named', await p.$eval('#tOwnKcal', e => e.disabled && !e.value) && (await text('#tOwnNote')) === 'The app sets these for you.');
  await set(() => { const S = window.__shred.S; S.profile.healthFlags = []; S.profile.sex = 'male'; }); await open();
  await p.$eval('#tNoCal', e => e.click()); await p.waitForTimeout(400); await open();
  check('calorie-free mode: no calorie field, protein stays', await p.$eval('#tOwnKcalF', e => e.hidden) && !(await p.$eval('#tOwnProtein', e => e.closest('label').hidden)));
  await p.$eval('#tNoCal', e => e.click()); await p.waitForTimeout(400); check('and it comes back when calories do', !(await p.$eval('#tOwnKcalF', e => e.hidden)));
  // The check-in reads the pace they chose.
  await set(() => { const S = window.__shred.S, D = 864e5, n = Date.now(); delete S.profile.ownTargets; Object.assign(S.profile, { goal: 'lose', dietGoal: 'lose', pace: 'relaxed', kcalAdjust: 0 });
    S.food.weights = Array.from({ length: 22 }, (_, i) => ({ at: n - (21 - i) * D - 6e4, kg: Math.round((82 - 0.09 * i) * 100) / 100 })); S.food.adapt = { lastAt: n - 8 * D, history: [] }; });
  await open(); await p.evaluate(() => { document.querySelector('#foodMore').open = true; }); // 28 Dec 2026, deliberate: targets left this section, so opening them no longer opens the weekly check-in's
  const ci = await text('.checkin');
  check('Relaxed, losing about 0.8% a week: says it is faster than chosen, offers no less food', /Faster than you chose/.test(ci) && !/less a day/.test(ci), ci.slice(0, 300));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close(); console.log(`${count - fails} of ${count} passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL run completed  —', e.message); process.exit(1); });
