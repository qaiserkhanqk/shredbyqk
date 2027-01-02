// The early signal's card on Home (js/early-signal.js; 1 Jan 2027, switched on by QK): an offer, never a hold. 375 and 320
// wide. SHOTS=folder saves pictures. Run: TZ=Asia/Dubai node tests/early-signal-ui.cjs
const path = require('path'), fs = require('fs'), { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got) ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const BAD = /\baccurate|validated|diagnos|\btreat|\bcure|unlock|elevate|revolutionise|game-changer|guarantee|undefined|NaN|\bnull\b/i;
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }) : r.fulfill({ status: 404, body: '' }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s), shot = n => (process.env.SHOTS ? p.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null);
  const fits = s => p.evaluate(s => { const e = document.querySelector(s), w = innerWidth; return !!e && [...e.querySelectorAll('*')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.right <= w + 1 && r.left >= -1); }); }, s);
  try {
    await p.goto('https://shred.local/', { timeout: 60000 }); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), pad = n => String(n).padStart(2, '0');
      const key = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
      const nights = {}, hr = {}, v = {}, t = {};
      for (let i = 1; i <= 40; i++) { const w = (i % 3) - 1, on = i <= 2 ? 1 : 0, source = 'w', sourceName = 'Apple Watch', end = new Date(key(i - 1) + 'T07:00:00').getTime();
        nights[key(i)] = { asleepMin: 450 + w * 15, start: end - 8 * 3600e3, end, source, sourceName }; hr[key(i - 1)] = { value: 55 + w + on * 4, source, sourceName }; v[key(i)] = { value: 60 + w * 4, source, sourceName }; t[key(i)] = { value: 34 + w * 0.1 + on * 0.4, source, sourceName }; }
      S.profile = { ...S.profile, sex: 'male', age: 32, ageBand: '18+' };
      S.health = { ...(S.health || {}), data: { nights, daily: { resting_hr: hr, vo2max: {} }, nightly: { hrv_sdnn: {}, hrv_rmssd: v, breathing_rate: {}, skin_temp: t, spo2: {} } } };
      delete S.dayBrain; localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.goto('https://shred.local/'); await p.waitForTimeout(2200);
    const CARD = '[data-bxcard="recovery.early-signal"]';
    // 1 Jan 2027, deliberate: on Home the day's suggestions wait in "More for today" (QK, 27 Dec 2026), or behind "Show another" from
    // version 353 (first in line there, tests/home-simple-ui.cjs). The card is reached by those taps, as a member reaches it; it must then really be on screen.
    const reach = async () => { for (let i = 0; i < 12 && !(await p.isVisible(CARD)); i++) { const s = await p.$('#homeMore:not([open]) > summary'), n = await p.$('#homeNext'); if (!s && !n) break; await (s || n).click(); await p.waitForTimeout(300); } return p.isVisible(CARD); };
    await reach(); const t = await text(CARD);
    check('Home shows the offer', await p.isVisible(CARD) && /off your normal two nights running/.test(t) && /Ask a doctor about anything that worries you/.test(t), await text('#brainHome'));
    check('no illness words and no banned words', !/\b(ill|illness|sick|infection|fever|will)\b/i.test(t) && !BAD.test(t), t);
    check('it is the only offer on Home', await p.$$eval('#today [data-bx^="offer:"][data-bx$=":easier"]', x => x.length) === 1);
    for (const w of [375, 320]) { await p.setViewportSize({ width: w, height: 812 }); await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), CARD); await p.waitForTimeout(300); check(`${w}: it fits`, await fits(CARD)); await shot(`early-${w}`); }
    await p.click(`${CARD} [data-bx$=":easier"]`); await p.waitForTimeout(700);
    check('"easier" sets a lighter session, with Undo, not a rest day', /Lighter session/.test(await text('#bxPlan')) && !/Rest/.test(await text('#bxPlan')) && !(await p.$(CARD)), await text('#brainHome'));
    await p.click('#bxPlan [data-bx^="offerundo:"]'); await p.waitForTimeout(700); check('Undo brings the plan and the question back', await reach());
    check('no errors on the page', !errs.length, errs);
  } catch (e) { check('the test ran to the end', false, e.stack); }
  await b.close(); console.log(fails ? `early-signal-ui: ${fails} FAILED` : 'early-signal-ui: all pass'); process.exitCode = fails ? 1 : 0;
})();
