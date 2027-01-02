// Activities on the training day panel (js/activities-ui.js; 1 Jan 2027): add one by hand, open one, its steps and heart rate
// (a stand-in for Apple Health answers, as the phone would), at 375 and 320 wide. SHOTS=folder saves pictures.
// Run: TZ=Asia/Dubai node tests/activities-ui.cjs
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
  const openDay = async n => { await p.reload({ timeout: 40000 }); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('[data-tab="train"]').click()); await p.waitForTimeout(700); await p.evaluate(n => document.querySelector(`#trainCal [data-tcal="${n}"]`).click(), n); await p.waitForTimeout(400); };
  const day0 = new Date(Date.now() - 864e5); day0.setHours(9, 0, 0, 0); const T = +day0;
  const health = () => p.evaluate(T => { const M = 60000; window.__asked = []; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Health: { read: async q => { window.__asked.push(q); if (!/^\d{4}-\d{2}-\d{2}$/.test(q.from) || !/^\d{4}-\d{2}-\d{2}$/.test(q.to)) throw new Error('Bad dates');
    return { samples: q.types.includes('steps') ? [{ type: 'steps', start: T, end: T + 45 * M, value: 3932, source: { name: 'Apple Watch', model: 'Watch7,1' } }, { type: 'steps', start: T, end: T + 45 * M, value: 3400, source: { name: 'iPhone', model: 'iPhone' } }] : Array.from({ length: 45 }, (_, i) => ({ type: 'heart_rate', start: T + i * M, end: T + i * M, value: i < 30 ? 112 : 131, source: { name: 'Apple Watch', model: 'Watch7,1' } })) }; } } } }; }, T);
  try {
    await p.goto('https://shred.local/', { timeout: 40000 }); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(T => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.prefs = { ...(S.prefs || {}), checkin: false }; S.profile = { ...S.profile, age: 40, weightKg: 80 }; delete S.profile.health;
      S.outside = [{ id: `walking|${T}|${T + 45 * 60000}`, activity: 'walking', label: 'Walk', start: T, end: T + 45 * 60000, mins: 45, kcal: 190, source: 'Apple Watch' }]; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, T);
    for (const w of [375, 320]) {
      await p.setViewportSize({ width: w, height: 812 }); await openDay(-1);
      check(`${w}: the day lists its activity`, /Walk[\s\S]*09:00[\s\S]*45 min/.test(await text('#trainDay')), await text('#trainDay')); await p.evaluate(() => document.querySelector('#trainDay').scrollIntoView({ block: 'center' })); await shot(`act-day-${w}`);
      await health(); await p.click('[data-actopen]'); await p.waitForTimeout(600); const t = await text('#acOne');
      check(`${w}: steps (the fuller source), heart rate and zones show for that activity`, /3,932\s*steps/.test(t) && /118 bpm/.test(t) && /131 bpm/.test(t) && /30 min/.test(t) && /15 min/.test(t), [t, await p.evaluate(() => window.__asked)]);
      check(`${w}: none of the banned words, and it fits`, !BAD.test(t) && await fits('#rsheetBody'), t); await shot(`act-one-${w}`);
    }
    await openDay(-1); await p.click('[data-actadd]'); await p.waitForTimeout(300); await shot('act-add-320');
    await p.selectOption('#acKind', 'physio'); await p.fill('#acMins', '0'); await p.click('#acSave'); check('no minutes: refused, in words', /Check the minutes/.test(await text('#acBad')));
    await p.fill('#acMins', '40'); await p.click('#acSave'); await p.waitForTimeout(500);
    check('physical therapy is on that day, with no calorie number', /Physical therapy/.test(await text('#trainDay')) && /40 min/.test(await text('#trainDay')) && !/kcal/.test(await p.evaluate(() => [...document.querySelectorAll('[data-actopen]')].find(e => /Physical/.test(e.textContent)).innerText)), await text('#trainDay'));
    await p.evaluate(() => [...document.querySelectorAll('[data-actopen]')].find(e => /Physical/.test(e.textContent)).click()); await p.waitForTimeout(300);
    await p.click('#acGone'); await p.waitForTimeout(400); check('it can be removed', !/Physical therapy/.test(await text('#trainDay')));
    check('no errors on the page', !errs.length, errs);
  } catch (e) { check('the test ran to the end', false, e.stack); }
  await b.close(); console.log(fails ? `activities-ui: ${fails} FAILED` : 'activities-ui: all pass'); process.exitCode = fails ? 1 : 0;
})();
