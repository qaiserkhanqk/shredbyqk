// Browser test: calorie-free mode on the Food tab (js/nocal.js, ledger 12). With a meal logged, switching it on takes
// every calorie number off the Food screen and keeps protein; switching it off brings them back.
// Run: NODE_PATH=<playwright> node tests/nocal-ui.cjs  (SHOT=/path/prefix for screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1', DAY = 864e5;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message));
  const S = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
  const setS = f => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); new Function('S', f)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, f]);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const tap = async s => { await p.click(s); await p.waitForTimeout(250); };
  const shot = async (n, sel) => { if (!process.env.SHOT) return; const el = sel && await p.$(sel); await (el || p).screenshot({ path: `${process.env.SHOT}-${n}.png`, ...(el ? {} : { fullPage: true }) }); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    await setS(`S.food ||= { log: [], prefs: {}, style: 'home' }; S.food.log ||= []; S.food.log.push({ id: 'n1', at: Date.now() - 36e5, meal: 'Lunch', source: 'search', ref: { t: 'dish', id: 'daal' }, opts: { servings: 1 }, name: 'Daal', label: '1 katori', kcal: 230, protein: 12, carbs: 30, fat: 7, fibre: 6, low: 200, high: 260 });`);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('[data-tab=food]')?.click()); await p.waitForTimeout(800);
    const before = await text('#food');
    check('Food screen shows calories normally', /kcal/i.test(before), before.slice(0, 200));
    await p.evaluate(() => { document.getElementById('foodTargets').open = true; }); await p.waitForTimeout(200);
    await p.evaluate(() => document.getElementById('tNoCal').click()); await p.waitForTimeout(700);
    const after = await text('#food');
    check('calorie-free on: no calorie numbers anywhere on the Food screen', !/kcal/i.test(after), (after.match(/.{0,40}kcal.{0,20}/gi) || []).slice(0, 5).join(' | '));
    check('…protein is still shown', /Protein/i.test(after));
    check('…saved as a preference', (await S()).prefs?.noCalories === true);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('[data-tab=food]')?.click()); await p.waitForTimeout(800);
    check('after a restart still calorie-free', !/kcal/i.test(await text('#food')));
    await p.evaluate(() => { document.getElementById('foodTargets').open = true; }); await p.evaluate(() => document.getElementById('tNoCal').click()); await p.waitForTimeout(400);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('[data-tab=food]')?.click()); await p.waitForTimeout(800);
    check('switched off: calories come back', /kcal/i.test(await text('#food')));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `nocal-ui: ${fails} of ${count} FAILED` : `nocal-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();
