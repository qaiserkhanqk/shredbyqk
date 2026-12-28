// Screenshots of the main journeys for QK (2026-12-06): a woman tracking her cycle, someone in knee rehab, an athlete.
// Run: node tests/screens-flow.cjs [cycle|rehab|athlete]   → docs/screenshots/flow-2026-12-06/*.png
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/screenshots/flow-2026-12-06');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const ONLY = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function fresh() {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); return { c, p }; // short sign-up (2026-12-12): opens on the focus question; the name is typed on the plan screen
  }
  const tap = async (p, sel) => { await p.click(sel); await p.waitForTimeout(200); };
  // complete brief 13 Dec 2026 §2: the nine-stage sign-up via the shared helper; a woman who wants her cycle picks
  // "Explore Cycle" in the private offer (stage 7) instead of answering a period question on About you.
  const walk = async (p, o) => { await signUp(p, { name: 'Sara', ...o }); await p.waitForTimeout(1000); };
  // Whole page in one image with the tab bar where it really sits (a full-page capture paints fixed bars mid-page).
  const shot = async (p, name) => { await p.waitForTimeout(400); const h = Math.min(6000, await p.evaluate(() => document.documentElement.scrollHeight));
    await p.setViewportSize({ width: 390, height: Math.max(844, h) }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, name + '.png') });
    await p.setViewportSize({ width: 390, height: 844 }); console.log('saved', name); };
  // Longevity and Mind open from Health since 16 Dec 2026 (four tabs).
  // 17 Dec 2026 (five tabs restored, QK): Longevity and Mind are bottom tabs again; Cycle opens from its Home card.
  const go = async (p, t) => { if (t === 'cycle') { await p.click('.tabs [data-tab=today]'); await p.evaluate(() => { const c = document.querySelector('#homeCycle'); if (c) c.hidden = false; }); await p.click('#homeCycle .hc-open'); } else await p.click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(500); await p.evaluate(() => window.scrollTo(0, 0)); };
  try {
    if (!ONLY || ONLY === 'cycle') { // A woman who tracks her periods
      const { c, p } = await fresh();
      await walk(p, { goal: 'lose', gender: 'woman', age: 29, cycle: 'explore' });
      await shot(p, '01-cycle-consent');
      await p.check('#cyAgree'); await tap(p, '[data-act=consent]'); await p.waitForTimeout(500);
      await p.fill('#cyZaraLast', day(-5)); await p.fill('#cyZaraBefore', day(-33)); await tap(p, '[data-act=zaraFirstSave]'); await p.waitForTimeout(800);
      await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, '02-cycle-home');
      await go(p, 'today'); await shot(p, '03-home-woman');
      await go(p, 'cycle'); await shot(p, '04-cycle-tab');
      await c.close();
    }
    if (!ONLY || ONLY === 'rehab') { // Knee rehab
      const { c, p } = await fresh();
      await walk(p, { route: 'rehab', injury: 'Knee' });
      await p.evaluate(() => { window.__shred.S.profile.age = 30; });
      await shot(p, '05-rehab-start');
      await tap(p, '#condList [data-cond=mcl]');
      for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
      await tap(p, '#safetyGo'); await tap(p, '#seePlan'); await shot(p, '06-rehab-plan-preview');
      await tap(p, '#startPlan'); await p.waitForTimeout(800); await p.evaluate(() => window.scrollTo(0, 0));
      await shot(p, '07-rehab-dashboard');
      await go(p, 'today'); await shot(p, '08-home-rehab');
      await go(p, 'train'); await shot(p, '09-training-rehab');
      await c.close();
    }
    if (!ONLY || ONLY === 'athlete') { // Performance: football midfielder
      const { c, p } = await fresh();
      await tap(p, '#obMake'); await p.fill('#aboutName', 'Sara'); await tap(p, '#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '30'); await tap(p, '#aboutNext'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */ await tap(p, '#obBodySkip');
      await tap(p, '#obAreas [data-area=performance]'); await tap(p, '#obLifeSkip'); await tap(p, '#obSports [data-obsport=football]');
      const roles = await p.$$eval('#obRoles [data-obrole]', bs => bs.map(x => x.dataset.obrole)); await tap(p, `#obRoles [data-obrole="${roles.find(r => /mid/i.test(r)) || roles[0]}"]`);
      for (const sel of ['#obTrainNext', '#obFoodSkip', '#obMindSkip', /* 23 Dec 2026 (female brief, deliberate): the health step now comes before bloods */ '#obHealth [data-hpc=none]', '#obHealth [data-hps=none]', '#obBloodsLater', '#obDone']) await tap(p, sel);
      await p.waitForTimeout(1000);
      await go(p, 'today'); await shot(p, '10-home-athlete');
      await go(p, 'train'); await shot(p, '11-training-athlete');
      await p.click('#athleteTools [data-go=combine]'); await p.waitForTimeout(600); await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, '12-performance-lab-combine');
      await c.close();
    }
    if (!ONLY || ONLY === 'tour') { // Every tab for a woman who tracks her periods, with the default features
      const { c, p } = await fresh();
      await walk(p, { goal: 'lose', gender: 'woman', age: 29, cycle: 'explore' });
      await p.check('#cyAgree'); await tap(p, '[data-act=consent]'); await p.waitForTimeout(500);
      await p.fill('#cyZaraLast', day(-5)); await p.fill('#cyZaraBefore', day(-33)); await tap(p, '[data-act=zaraFirstSave]'); await p.waitForTimeout(800);
      for (const [t, n] of [['today', '21-tour-home'], ['train', '22-tour-training'], ['food', '23-tour-nutrition'], ['longevity', '24-tour-longevity'], ['brain', '25-tour-mind'], ['cycle', '26-tour-cycle']]) { await go(p, t); await shot(p, n); }
      await c.close();
    }
  } catch (e) { console.log('ERROR', e.message); }
  console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors');
  await b.close();
})();
