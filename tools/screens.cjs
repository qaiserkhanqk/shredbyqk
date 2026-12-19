// Full-page screenshots of each main tab on an iPhone-sized screen, with a realistic client (sign-up done, height and
// weight set, a diet plan made, a few foods logged). For layout reviews; not a test.
// Run: NODE_PATH=<playwright> node tools/screens.cjs <out-dir>
const { launch, finishSignUp } = require('../tests/browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = process.argv[2] || path.join(ROOT, 'screens');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: 428, height: 926 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const p = await ctx.newPage();
  await p.goto('https://shred.local/'); await p.waitForTimeout(600);
  await finishSignUp(p);
  // Height, weight and age so targets and a plan exist.
  await p.evaluate(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k) || '{}'); S.profile = { ...(S.profile || {}), heightCm: 178, weightKg: 82, age: 30, sex: 'male' }; localStorage.setItem(k, JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(800);
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(300);
  if (await p.isVisible('#foodPlan [data-plan=start]')) { await p.click('#foodPlan [data-plan=start]'); await p.waitForTimeout(200); }
  if (await p.isVisible('#planVoiceText')) { await p.fill('#planVoiceText', 'I like chicken, daal, roti and fruit, no beef, 4 meals'); await p.click('#foodPlan [data-plan=voice]'); await p.waitForTimeout(400); }
  await p.fill('#foodSearch', 'do roti aur chicken karahi'); await p.waitForTimeout(300);
  if (await p.isVisible('#mealAddAll')) await p.click('#mealAddAll');
  for (const tab of ['today', 'train', 'food', 'health', 'longevity', 'brain', 'progress']) {
    if (tab === 'longevity' || tab === 'brain') { await p.click('.tabs [data-tab=health]'); await p.click(`#health [data-hub=${tab}]`); } // inside Health since 16 Dec 2026
    else await p.click(tab === 'progress' ? '#meBtn' : `.tabs [data-tab=${tab}]`); await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: path.join(OUT, `${tab}.png`), fullPage: true });
    const h = await p.evaluate(() => document.scrollingElement.scrollHeight);
    console.log(`${tab}: ${h}px tall (${(h / 926).toFixed(1)} screens)`);
  }
  // Brain and Performance lab (top of the screen only)
  for (const [id, sel] of [['brain', '[data-go=brain]'], ['combine', '[data-go=combine]']]) {
    await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(200);
    await p.evaluate(s => { const b = [...document.querySelectorAll(s)].find(x => x.offsetParent); if (b) b.click(); else { const any = document.querySelector(s); any?.click(); } }, sel);
    await p.waitForTimeout(900); await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: path.join(OUT, `${id}.png`) });
  }
  await b.close();
})();
