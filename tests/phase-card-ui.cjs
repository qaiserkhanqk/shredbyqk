// The one phase card on Home and Nutrition, and the phase ring (js/diet-phase.js, 26 Dec 2026). Synthetic member.
// Run: NODE_PATH=<playwright> TZ=Asia/Dubai node tests/phase-card-ui.cjs [folder for screenshots]
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : ' — ' + d}`); };
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(500);
  const text = s => p.evaluate(q => document.querySelector(q)?.innerText || '', s);
  // 28 Dec 2026: the ring moved into "Weight and weekly report" (shorter Nutrition page), so it is read there, opened the way a member opens it.
  const openWeight = async () => { if (!(await p.evaluate(() => document.querySelector('#foodMore').open))) await p.click('#foodMore > summary'); await p.waitForTimeout(300); };
  const setup = async (weeks) => { await p.evaluate(w => { const S = window.__shred.S, D = 864e5, now = Date.now(); Object.assign(S.profile, { sex: 'male', age: 34, heightCm: 178, weightKg: 84, goal: 'lose', dietGoal: 'lose', dietBreak: null, breakMode: 'auto' });
    S.food = { ...(S.food || {}), weights: [28, 21, 14, 7, 1].map(d => ({ at: now - d * D, kg: 84 + d * 0.06 })), hunger: [{ at: now, level: 2 }], adapt: { goalSeen: 'lose', dietFrom: now - w * 7 * D, cutStart: now - w * 7 * D, lastAt: now } };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, weeks); await p.reload(); await p.waitForTimeout(900); };
  await setup(6); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500); await openWeight();
  check('six weeks in: the ring says so and nothing is asked', /Cutting/.test(await text('#phaseRing')) && /Week 7 of 16/.test(await text('#phaseRing')) && !(await text('#phaseCard')), await text('#phaseRing'));
  if (OUT) { await p.locator('#phaseRing').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, 'phase-ring.png') }); }
  await setup(17);
  check('17 weeks: Home offers a hold, once', /17 weeks of cutting/.test(await text('#phaseOffer')) && /Start holding/.test(await text('#phaseOffer')) && !(await text('#breakOffer')), await text('#phaseOffer'));
  if (OUT) { await p.locator('#phaseOffer').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, 'phase-home.png') }); }
  const k = () => p.evaluate(async () => (await import('/js/nutrition.js')).targets(window.__shred.S.profile).kcal), before = await k();
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(400);
  check('Nutrition shows the same step', /17 weeks of cutting/.test(await text('#phaseCard')), await text('#phaseCard'));
  if (OUT) { await p.locator('#phaseCard').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, 'phase-food.png') }); }
  await p.click('#phaseCard [data-brk=phaseyes]'); await p.waitForTimeout(500); await openWeight();
  check('one tap: food rises, the card goes, the ring says Holding', await k() > before && !(await text('#phaseCard')) && /Holding/.test(await text('#phaseRing')) && /Week 1 of 11/.test(await text('#phaseRing')), `${before} ${await k()} ${await text('#phaseRing')}`);
  check('it fits the phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  check('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
