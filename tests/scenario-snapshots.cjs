// Every scenario snapshot in data/scenarios loads in the real app through js/scenarios.js (the same path QK's phone
// uses: real data backed up, the snapshot moved to today, page reload, store.load()) and its main screens open
// without a JavaScript error. Slow (about 100 page loads): not in `npm test`; run it after regenerating the snapshots.
//   NODE_PATH=<a checkout's node_modules> node tests/scenario-snapshots.cjs [persona-id ...]
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/scenarios/index.json'), 'utf8'));
const only = process.argv.slice(2), people = idx.personas.filter(p => !only.length || only.includes(p.id));
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const cloud = [];
  await c.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, decodeURIComponent(p)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co/, r => { cloud.push(r.request().url()); r.fulfill({ status: 200, body: '[]' }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); let errs = []; p.on('pageerror', e => errs.push(e.message));
  // A render that throws inside the app's try/catch only warns; Today then shows without that card (pickingWeek, 2026-12-03).
  p.on('console', m => { if (m.type() === 'warning' && /^(life cards|posture card)\b/.test(m.text())) errs.push(m.text()); });
  await p.goto('https://shred.local/'); await p.waitForLoadState('load');
  for (const per of people) for (const week of per.weeks) {
    errs = []; const name = `${per.id} week ${week}`;
    try {
      await Promise.all([p.waitForEvent('load', { timeout: 30000 }), p.evaluate(a => import('/js/scenarios.js').then(m => m.loadScenario(a)), { id: per.id, week, title: per.title })]);
      await p.waitForSelector('#scenBanner', { state: 'visible', timeout: 15000 });
      const welcome = await p.isVisible('#welcome').catch(() => false);
      const screens = [];
      for (const t of ['train', 'food', 'today']) { const tab = await p.$(`.tabs [data-tab=${t}]`); if (tab && await tab.isVisible()) { await tab.click(); await p.waitForTimeout(250); screens.push(t); } }
      if (await p.isVisible('#meBtn').catch(() => false)) { await p.click('#meBtn'); await p.waitForTimeout(250); screens.push('progress'); }
      const st = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
      const lastAt = Math.max(0, ...(st.food?.weights || []).map(w => w.at));
      check(`${name}: loads on Today with its banner, ${screens.join(', ')} open, no JS errors`, !welcome && !errs.length && screens.length >= 3 && Math.abs(lastAt - Date.now()) < 400 * 864e5, welcome ? 'sign-up shown' : errs.join(' | ') || screens.join(','));
    } catch (e) { check(name, false, e.message); }
  }
  check('nothing went to the coach server', cloud.length === 0, cloud.join(' '));
  await b.close();
  console.log(fails ? `scenario-snapshots: ${fails} FAILED` : 'scenario-snapshots: all pass');
  process.exitCode = fails ? 1 : 0;
})();
