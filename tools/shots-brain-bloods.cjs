// Screenshots for QK: Home brain card, Bloods page, "Tests to request" card, monthly report.
// Phone-sized browser on the same web build, with demo data in a fresh throwaway profile (never QK's phone data).
// Run: NODE_PATH=$PWD/node_modules node tools/shots-brain-bloods.cjs   → docs/screenshots/brain-bloods/*.png
const { launch, finishSignUp } = require('../tests/browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/screenshots/brain-bloods');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const DAY = 864e5;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = async (name, sel) => { const el = sel ? await p.$(sel) : null; if (el) await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await (el ? el.screenshot({ path: path.join(OUT, name) }) : p.screenshot({ path: path.join(OUT, name) })); console.log('saved', name, sel ? (el ? '' : '(element missing: full page)') : ''); };

  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
  // Demo person: a short night, low ferritin and low vitamin D, a few sessions this month, mood check-ins.
  await p.evaluate(DAY => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(), pad = n => String(n).padStart(2, '0');
    const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    Object.assign(S.profile ||= {}, { name: 'Demo Sara', sex: 'female', age: 29 });
    S.longevity = { ...(S.longevity || {}), bloods: [
      { id: 'ferritin', si: 22, unit: 'µg/L', at: now - 70 * DAY, lo: 30, hi: 400 }, { id: 'ferritin', si: 18, unit: 'µg/L', at: now - 6 * DAY, lo: 30, hi: 400 },
      { id: 'vitd', si: 42, unit: 'nmol/L', at: now - 6 * DAY, lo: 50, hi: 150 }, { id: 'b12', si: 310, unit: 'pmol/L', at: now - 6 * DAY }] };
    S.moodLog = [0, 1, 2, 3, 5, 8].map(d => ({ day: dk(now - d * DAY), at: now - d * DAY, mood: d ? 4 : 2, x: d ? {} : { ill: true } }));
    S.sessions = (S.sessions || []).concat([2, 4, 7, 9, 11].flatMap(d => [0, 1, 2].map(i => ({ at: now - d * DAY - i * 600e3, ex: 'squat', name: 'Squat', kg: 50 + d, reps: 5 }))));
    S.dayBrain = { reportOpen: dk(now).slice(0, 7) };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, DAY);
  await p.goto('https://shred.local/'); await p.waitForTimeout(2000);
  await shot('1-home-brain-card.png', '#brainHome');

  await p.click('.tabs [data-tab=health]').then(() => p.click('#health [data-hub=longevity]')) /* 4 tabs since 16 Dec 2026 */; await p.waitForTimeout(300); await p.click('#lgBio [data-bio=bloods]'); await p.waitForTimeout(900);
  await p.evaluate(() => window.scrollTo(0, 0)); await shot('2-bloods-page.png');
  await p.evaluate(() => { const d = document.getElementById('bdWhat'); if (d) d.open = true; }); await p.waitForTimeout(300);
  await shot('3-tests-to-request.png', '#bdLabCard');

  await p.click('.tabs [data-tab=today]', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(600);
  if (await p.$('#bxReportBtn')) { await p.click('#bxReportBtn'); await p.waitForTimeout(900); }
  await shot('4-monthly-report.png', '#bxReport');
  console.log(errs.length ? `page errors: ${errs.join(' | ')}` : 'no page errors');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
