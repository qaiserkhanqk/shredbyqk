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
  /* 27 Dec 2026, deliberate: since QK's simpler screens (26-27 Dec) these cards wait in a closed fold; the test opens the folds, as the others do. */
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch { /* opaque page */ } });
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
  // 17 Dec 2026 (owner's brief §5A): typed check-in hours keep their line when old watch nights exist. Before, seven
  // watch nights from 40+ days ago outnumbered six typed hours all-time, so the watch was picked and the line vanished.
  await p.evaluate(() => {
    const k = 'shred_qk_v1', s = JSON.parse(localStorage.getItem(k) || '{}'), now = Date.now(), d = 864e5;
    s.moodLog = [];
    s.readiness = [0, 1, 2].map(n => ({ at: now - n * d, sleepH: 8 })).concat([7, 8, 9].map(n => ({ at: now - n * d, sleepH: 7 })));
    const nights = {}; for (const n of [40, 41, 42, 43, 44, 45, 46]) { const end = now - n * d - 6 * 3600e3, x = new Date(end - d); nights[`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`] = { asleepMin: 360, start: end - 6 * 3600e3, end, source: 'watch', sourceName: 'Apple Watch' }; }
    s.health = { ...(s.health || {}), data: { ...(s.health?.data || {}), nights } };
    localStorage.setItem(k, JSON.stringify(s));
  });
  await p.reload(); await p.waitForTimeout(800);
  await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(600);
  const txt2 = await p.textContent('#mindRecent').catch(() => '');
  check('typed sleep this week and last still shows with old watch nights, labelled as typed', /Sleep up to 8\.0 h this week/.test(txt2) && /7\.0 h the week before/.test(txt2) && /typed in check-ins/.test(txt2), txt2);
  if (process.argv[2]) { await p.evaluate(() => document.querySelector('#mindRecent').scrollIntoView({ block: 'center' })); await p.screenshot({ path: process.argv[2] }); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `mind-recent: ${fails} FAILED` : 'mind-recent: all pass'); process.exit(fails ? 1 : 0);
})();
