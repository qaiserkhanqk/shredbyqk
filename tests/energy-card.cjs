// Energy days on the Training screen (js/cycle/energy.js, flag energyTraining): asked on her period days, a lighter
// session offered after she logs lower energy, and the choice reaching today's session. Synthetic person, loaded
// through the scenario viewer so nothing touches a real cycle store. Run: NODE_PATH=... node tests/energy-card.cjs
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
(async () => {
  const M = await import(path.join(ROOT, 'js/cycle/model.js'));
  // Local calendar date, like the app (toISOString gives the UTC date, a day behind in the UAE between midnight and 4 a.m.).
  const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, now = Date.now(), DAY = 864e5;
  // Her period started yesterday; energy tracking on; nothing logged today.
  const cyc = M.blankState('scenario'); M.giveConsent(cyc); M.setCategory(cyc, 'energy', true); M.setCategory(cyc, 'pain', true);
  M.logPeriodStart(cyc, iso(now - DAY), { today: iso(now) });
  const SNAP = { __meta: { simNow: now }, __cycle: cyc, profile: { name: 'Sim Runner', sex: 'female', age: 27, heightCm: 165, weightKg: 60, goal: 'maintain' },
    sessions: [], scans: [], checkins: [], plan: { days: [1, 3, 5], time: '', place: '' } };
  const INDEX = { personas: [{ id: 'energy-test', title: 'Energy test', summary: 'Synthetic', weeks: [1] }] };
  const b = await launch(), c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.addInitScript(() => { localStorage.setItem('shred_flags_v1', JSON.stringify({ cycleTracking: true, energyTraining: true })); });
  await c.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    if (p === '/data/scenarios/index.json') return r.fulfill({ status: 200, body: JSON.stringify(INDEX), headers: { 'content-type': 'application/json' } });
    if (p.startsWith('/data/scenarios/energy-test/')) return r.fulfill({ status: 200, body: JSON.stringify(SNAP), headers: { 'content-type': 'application/json' } });
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(async () => { const s = await import('/js/scenarios.js'); await s.loadScenario({ id: 'energy-test', week: 1, title: 'Energy test' }); });
    await p.waitForLoadState('load'); await p.waitForSelector('#scenBanner', { timeout: 20000 });
    // Open the cycle screen once so the scenario's cycle store is seeded, then go to Training.
    await p.evaluate(async () => { const u = await import('/js/cycle/ui.js'); await u.renderCycle?.(); });
    await p.click('[data-tab="train"]'); await p.waitForTimeout(1200);
    const ask = await p.textContent('#energyCard').catch(() => '');
    check('day 2 of her period: Training asks how her energy is', await p.isVisible('#energyCard') && /How's your energy today/.test(ask) && /Day 2 of the period you logged/.test(ask), ask);
    await p.click('#energyCard [data-energy="energy"][data-v="low"]'); await p.waitForTimeout(900);
    const offer = await p.textContent('#energyCard').catch(() => '');
    // 23 Dec 2026 (audit, fixes-mind-cycle.md §3): the offer now sits on the one cycle care card (js/cycle-care.js). Its line
    // reads "You logged low energy today" (was "…lower energy…"), and what can help is behind a fold on the same card.
    check('she answers "lower than usual": a lighter session is offered, the plan can be kept', /low energy/.test(offer) && await p.isVisible('#energyCard [data-energy="lighter"]') && await p.isVisible('#energyCard [data-energy="keep"]') && (await p.locator('#energyCard .cta').count()) === 1 && (await p.locator('#careHelps').count()) === 1, offer);
    await p.click('#energyCard [data-energy="lighter"]'); await p.waitForTimeout(900);
    check('after choosing, the card goes for the day', !(await p.isVisible('#energyCard')));
    check('the lighter day is set for today only', await p.evaluate(async () => (await import('/js/cycle/ui.js')).lighterToday()));
    const inS = await p.evaluate(() => /energy|period|lighter/i.test(JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1')).energyDays || '')) || 'energyDays' in JSON.parse(localStorage.getItem('shred_qk_v1')));
    check('no cycle data in the main app store', !inS);
    await p.evaluate(() => localStorage.setItem('shred_flags_v2', JSON.stringify({ ...JSON.parse(localStorage.getItem('shred_flags_v2') || '{}'), cycleTracking: true, energyTraining: false })) /* flags moved to v2 (js/cycle/flags.js); energyTraining is not carried from v1 */);
    check('flag off: no lighter day applied', !(await p.evaluate(async () => (await import('/js/cycle/ui.js')).lighterToday())));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `energy-card: ${fails} FAILED` : 'energy-card: all pass');
  process.exitCode = fails ? 1 : 0;
})();
