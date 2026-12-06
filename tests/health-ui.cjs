// Apple Health on screen, with a FAKE Health plugin and synthetic data (tests/fixtures/fake-health.mjs): the settings
// card's Connected / Not connected / No data states, the "From Apple Health" lines on Today, and Today going lighter
// when resting heart rate is clearly above the person's normal. Also: the website says it needs the phone app, and
// nothing from Health goes into what the app sends to a coach.
// Run: NODE_PATH=/path/to/node_modules node tests/health-ui.cjs (Chromium)
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };

async function page(b, { native, samples, time }) {
  const c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  // Pin the page's clock: the fake night ends ~07:00 and today's resting HR is stamped 07:00, and the app drops
  // samples from the future, so a real clock before 07:00 made this test fail.
  if (time != null) await c.clock.setFixedTime(time);
  if (native) await c.addInitScript(([samples]) => {
    // A fake Capacitor shell: only the Health plugin exists (no Steps, no camera).
    const asked = [];
    window.__healthAsked = asked;
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Health: {
      async requestAuthorization({ types }) { asked.push(...types); return { granted: null }; },
      // Like iPhone: a type that was never asked for returns nothing.
      async read({ types }) { return { samples: samples.filter(s => types.includes(s.type) && asked.includes(s.type)) }; },
    } } };
  }, [samples]);
  await c.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
  return { c, p, errs };
}
const statuses = p => p.$$eval('#healthBody .hrow[data-htype]', rows => Object.fromEntries(rows.map(r => [r.dataset.htype, r.querySelector('.hstatus')?.dataset.status || null])));

(async () => {
  const { fakeHealth } = await import(path.join(ROOT, 'tests/fixtures/fake-health.mjs'));
  const d = new Date(); d.setHours(12, 0, 0, 0); // midday today, local: after the fake night and morning reading
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tz = -d.getTimezoneOffset();
  // A steady month, then this morning's resting heart rate 10 bpm above normal. No breathing data from this "band".
  const samples = fakeHealth({ today, tz, rhrToday: 65 }).filter(s => s.type !== 'breathing_rate');
  const b = await launch();
  try {
    const { c, p, errs } = await page(b, { native: true, samples, time: d.getTime() });
    await p.evaluate(() => document.querySelector('#meBtn')?.click()); await p.waitForTimeout(400);
    await p.evaluate(() => { const h = document.querySelector('#healthCard'); h.open = true; h.scrollIntoView(); });
    check('settings card is named after the phone\'s store', /Apple Health/.test(await p.textContent('#healthTitle')));
    let st = await statuses(p);
    check('before connecting: every type "Not connected"', ['resting_hr', 'hrv_sdnn', 'breathing_rate', 'sleep'].every(t => st[t] === 'off') && !('hrv_rmssd' in st), JSON.stringify(st));
    check('wrist temperature is listed as cycle-page only', /cycle page/.test(await p.textContent('#healthBody [data-htype=skin_temp]')));
    await p.click('#healthConnect'); await p.waitForTimeout(1200);
    const asked = await p.evaluate(() => window.__healthAsked);
    check('permission is asked per type, and not for temperature here', asked.includes('resting_hr') && asked.includes('sleep') && asked.includes('hrv_sdnn') && !asked.includes('skin_temp'), asked.join(','));
    st = await statuses(p);
    check('after connecting: types with data "Connected", a type with none "No data"', st.resting_hr === 'connected' && st.hrv_sdnn === 'connected' && st.sleep === 'connected' && st.breathing_rate === 'nodata', JSON.stringify(st));
    check('"No data" explains Apple doesn\'t say if reading was refused', /Data Access & Devices/.test(await p.textContent('#healthBody [data-htype=breathing_rate]')));
    await p.evaluate(() => document.querySelector('[data-tab=today]')?.click()); await p.waitForTimeout(800);
    const band = await p.textContent('#readyBand').catch(() => '');
    check('Today shows the lines from Apple Health, next to the person\'s normal', await p.isVisible('#readyBand') && /From Apple Health/.test(band) && /Resting heart rate 65 bpm; your normal is about 55/.test(band) && /Sleep last night/.test(band), band);
    const eyebrow = await p.textContent('#nextEyebrow');
    check('resting HR well above normal, no check-in yet: Today says go lighter', /lighter/i.test(eyebrow), eyebrow);
    await p.click('[data-feel=great]'); await p.waitForTimeout(800);
    const reasons = await p.textContent('#readyReasons'), title = await p.textContent('#readyTitle');
    check('after "Great": still lighter, never a recovery day, with the reason in plain words', /lighter/i.test(title) && !/Recovery day/.test(title) && /Resting heart rate is 10 bpm above your usual/.test(reasons), `${title} | ${reasons}`);
    const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
    check('only summaries are stored on the phone', stored.health && stored.health.data.nights && !JSON.stringify(stored.health).includes('"stage"'));
    check('check-ins stay as typed: band sleep not written into them', (stored.readiness || []).every(r => !('sleepFrom' in r)));
    check('no page errors', !errs.length, errs.join(' | '));
    await c.close();

    const web = await page(b, { native: false, samples: [] });
    await web.p.evaluate(() => document.querySelector('#meBtn')?.click()); await web.p.waitForTimeout(300);
    await web.p.evaluate(() => { document.querySelector('#healthCard').open = true; });
    const ws = await statuses(web.p), wt = await web.p.textContent('#healthBody');
    check('website: says it works in the phone app, no connect button', Object.values(ws).filter(Boolean).every(s => s === 'web') && /A website can't/.test(wt) && !(await web.p.$('#healthConnect')), JSON.stringify(ws));
    check('website: Today shows nothing from Health', !(await web.p.isVisible('#readyBand')));
    check('website: no page errors', !web.errs.length, web.errs.join(' | '));
    await web.c.close();
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `health-ui: ${fails} failed` : 'health-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
