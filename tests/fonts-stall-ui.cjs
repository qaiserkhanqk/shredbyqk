// The fonts never hold up the app (30 Dec 2026). Every font file, and anything asked of another site, is held open for 30
// seconds, as on a stalled signal: sign-up and Home must still appear, in the phone's own font, and nothing asks Google. Run: node tests/fonts-stall-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..'), HELD = 30000, SOON = 8000;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff': 'font/woff', '.woff2': 'font/woff2' };
let fails = 0; const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', locale: 'en-GB' });
  await fixClock(c, undefined, { dateOnly: true }); // 31 Dec 2026: the full pretend clock empties the browser's paint records, so "really painted" could never pass
  let held = 0, open = 0; const google = [], hold = async () => { held++; open++; await new Promise(x => setTimeout(x, HELD)); open--; };
  await c.route('https://shred.local/**', async r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (u.startsWith('/fonts/')) await hold();
    return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }) : r.fulfill({ status: 404, body: '' }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, async r => { google.push(r.request().url()); await hold(); r.abort().catch(() => {}); });
  const p = await c.newPage(), seen = async sel => { const t = Date.now(); try { await p.waitForSelector(sel, { state: 'visible', timeout: SOON }); } catch { return null; }
    const drawn = await p.evaluate(() => new Promise(r => { setTimeout(() => r(false), 3000); requestAnimationFrame(() => requestAnimationFrame(() => r(true))); })); return drawn && open > 0 ? Date.now() - t : null; };
  await p.goto('https://shred.local/', { waitUntil: 'commit' });
  const a = await seen('#welcome'); check('sign-up appears while the fonts are held', a != null, `held ${held}, open ${open}`);
  const paint = () => p.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null);
  const f1 = await paint(); check('and is really painted', f1 != null && f1 < SOON, f1);
  await signUp(p); await p.goto('about:blank'); await p.goto('https://shred.local/', { waitUntil: 'commit' });
  const h = await seen('#today'); check('Home appears for a member while they are held', h != null && !(await p.isVisible('#welcome')), `open ${open}`);
  const f2 = await paint(); check('and is really painted', f2 != null && f2 < SOON, f2);
  check('nothing is asked of Google', !google.length, google.join());
  const came = await p.waitForFunction(() => [...document.fonts].some(f => f.status === 'loaded'), null, { timeout: HELD + 8000 }).then(() => true, () => false);
  check('when the font files do arrive, they are used', came, `held ${held}`);
  await b.close(); console.log(fails ? `${fails} FAILED` : 'fonts stall: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
