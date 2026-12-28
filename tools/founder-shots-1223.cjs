// Screenshot set for the 23 Dec 2026 founder report (master brief section 16). Not a test: it asserts nothing.
// Each screen is tried on its own; one that cannot be reached is listed as MISSED and the rest still run.
// Run: node tools/founder-shots-1223.cjs   (writes PNGs to docs/founder/2026-12-23/screenshots/)
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('../tests/browser.cjs');
const { signUp } = require('../tests/lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/founder/2026-12-23/screenshots');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await launch(), done = [], missed = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  await fixClock(c);
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(); p.on('dialog', d => d.accept()); p.setDefaultTimeout(8000);
  const wait = ms => p.waitForTimeout(ms), tab = id => p.evaluate(i => window.__shred.tab(i), id);
  const shot = async (name, steps) => {
    try { await steps(); await wait(500); await p.screenshot({ path: path.join(OUT, name + '.png') }); done.push(name); console.log('shot   ' + name); }
    catch (e) { missed.push(name); console.log('MISSED ' + name + ' — ' + String(e.message).split('\n')[0].slice(0, 160)); }
    await p.keyboard.press('Escape').catch(() => {});
  };
  const edit = async src => { // change the saved state, reload
    await p.evaluate(src => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); (new Function('S', src))(S); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, src);
    await p.reload(); await wait(900);
  };

  await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
  await signUp(p, { route: 'physical', gender: 'woman', age: 34, name: 'Noor' }); await wait(900);

  await shot('01-home', async () => { await p.click('.tabs [data-tab=today]'); });
  await shot('02-short-on-time-20-min', async () => {
    await p.click('#tcChange'); await wait(300); await p.click('#rsheetBody [data-chg="pick:time"]'); await wait(200);
    await p.click('#rsheetBody [data-chg=minutes]'); await wait(300); await p.click('#rsheetBody [data-dt="mins:20"]');
  });
  await p.reload(); await wait(900);
  await shot('03-training', async () => { await p.click('.tabs [data-tab=train]'); });
  await shot('04-food', async () => { await p.click('.tabs [data-tab=food]'); });
  await shot('05-longevity', async () => { await p.click('.tabs [data-tab=longevity]'); });
  await shot('06-skin-and-hair-entry', async () => { await p.click('.tabs [data-tab=longevity]'); await wait(300); await p.click('#lgSkinHair'); });
  await shot('07-scalp', async () => { await tab('scalp'); });
  await shot('08-mind', async () => { await p.click('.tabs [data-tab=brain]'); });
  await shot('09-help', async () => { await tab('help'); });
  await shot('10-talk-voice-note', async () => { await tab('talk'); await wait(400); await p.locator('#vnCard').scrollIntoViewIfNeeded(); });
  await shot('11-talk-to-a-person-no-coach', async () => { await tab('talk'); await wait(300); await p.click('#talkModes [data-tmode=person]'); });
  await shot('12-body-review-twin-consent', async () => { await tab('progress'); await wait(500); await p.locator('[data-twin-entry]').scrollIntoViewIfNeeded(); await p.click('[data-twin-entry]'); });
  await p.reload(); await wait(900);
  await shot('13-cycle-privacy', async () => { await p.evaluate(async () => { (await import('/js/cycle/flags.js')).setFlag('cycleTracking', true); }); await tab('cycle'); await wait(900); await p.waitForSelector('#cyAgree'); });
  await edit(`S.profile.healthFlags = ['bp']; S.profile.limitation = { area: 'Knee', at: Date.now() };`);
  await shot('14-restricted-training', async () => { await p.click('.tabs [data-tab=train]'); });

  console.log(`\n${done.length} captured, ${missed.length} missed${missed.length ? ': ' + missed.join(', ') : ''}`);
  await b.close();
})();
