// Screenshots of the nine-stage sign-up at 390×844 (synthetic member), for QK's review.
// Run: NODE_PATH=<node_modules> node tools/capture-signup.cjs <outdir>
const { launch } = require('../tests/browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.resolve(process.argv[2] || 'docs/signup-captures');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  let n = 0; const shot = async name => { await p.waitForTimeout(250); await p.screenshot({ path: path.join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`) }); };
  await shot('welcome');
  await p.click('#obMake'); await p.fill('#aboutName', 'Sana'); await p.click('#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '29'); await shot('about-you');
  await p.click('#aboutNext'); await p.fill('#obHeightCm', '165'); await shot('height-weight');
  await p.click('#obBodyNext'); await shot('primary-goal');
  await p.click('#obAreas [data-area=hybrid]'); await p.click('#obWork [data-work=seated]'); await p.click('#obExp [data-exp=returning]'); await p.click('#obLimit [data-limit=none]'); await shot('lifestyle');
  await p.click('#obLifeNext'); await shot('gym-and-running');
  await p.click('#obHybridNext'); await p.click('#obAllergy [data-allergy=known]'); await p.click('#obAllergyItems [data-allergen=nuts]'); await shot('food-allergies');
  await p.click('#obFoodNext'); await shot('optional-health-private-cycle');
  await p.click('#obMindSkip'); await p.click('#obBloodsLater'); await shot('health-question');
  await p.click('#obHealth [data-hpc=asthma]'); await p.click('#hpNext'); await shot('safety-check'); // 23 Dec 2026: the health step
  await p.click('#obHealth [data-hps=none]'); await shot('does-this-fit-your-week');
  await p.click('#obDone'); await p.waitForTimeout(900); await shot('home-first-action');
  await b.close(); console.log(`${n} captures in ${OUT}`);
})();
