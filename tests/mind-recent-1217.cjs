// Recent changes card in Mind (17 Dec 2026, QK: "move the recent changes panel into Mind"). Synthetic data only.
// Run: node tests/mind-recent-1217.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-17T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const vis = s => p.isVisible(s).catch(() => false);
  await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(600);
  check('no data yet: no Recent changes card in Mind', !(await vis('#mindRecent .hh-recent')));
  // Seed mood check-ins: 4 days this week at 4/5, 4 days the week before at 3/5.
  await p.evaluate(() => {
    const k = 'shred_qk_v1', s = JSON.parse(localStorage.getItem(k) || '{}'), now = Date.now(), d = 864e5;
    const e = (n, mood) => { const t = now - n * d, x = new Date(t); return { day: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`, at: t, mood }; }; // same shape as js/mood.js
    s.moodLog = [0, 1, 2, 3].map(n => e(n, 4)).concat([7, 8, 9, 10].map(n => e(n, 3)));
    localStorage.setItem(k, JSON.stringify(s));
  });
  await p.reload(); await p.waitForTimeout(800);
  await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(600);
  const txt = await p.textContent('#mindRecent').catch(() => '');
  check('Mind shows Recent changes with the mood line', await vis('#mindRecent .hh-recent') && /Mood up to 4\.0\/5 this week/.test(txt) && /3\.0\/5 the week before/.test(txt), txt);
  check('it sits inside Mental Health, after the mood check-in', await p.evaluate(() => { const m = document.querySelector('#moodMind'), r = document.querySelector('#mindRecent'); return !!(m && r && r.closest('#mindMental') && (m.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING)); }));
  if (process.argv[2]) { await p.evaluate(() => document.querySelector('#mindRecent').scrollIntoView({ block: 'center' })); await p.screenshot({ path: process.argv[2] }); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `mind-recent: ${fails} FAILED` : 'mind-recent: all pass'); process.exit(fails ? 1 : 0);
})();
