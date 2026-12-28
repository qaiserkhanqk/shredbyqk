// Cycle care on the Training screen (js/cycle-care.js, js/cycle-care-ui.js, 23 Dec 2026): one card for a hard cycle day,
// one easier-session offer a day, a doctor line, what can help behind a fold, and the hook for Food. Synthetic person, loaded
// through the scenario viewer so nothing touches a real cycle store. Run: NODE_PATH=... node tests/cycle-care-ui.cjs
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
  M.logDay(cyc, iso(now), { pain: 'severe', flow: 'very_heavy' }, { today: iso(now) });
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
    await p.click('[data-tab="train"]'); await p.waitForTimeout(1500);
    const card = await p.textContent('#energyCard').catch(() => '');
    check('severe pain and very heavy flow logged today: one card, "A harder day"', await p.isVisible('#energyCard') && /A harder day/.test(card), card);
    check('one filled button (lighter session); rest and keep beside it', (await p.locator('#energyCard .cta').count()) === 1 && await p.isVisible('#energyCard [data-energy="lighter"]') && await p.isVisible('#energyCard [data-energy="rest"]') && await p.isVisible('#energyCard [data-energy="keep"]'));
    check('a doctor line with the urgent signs is on the card', /check with a doctor before you train/.test(card) && (await p.locator('#energyCard [data-care="doctor"]').count()) >= 1, card);
    check('what can help sits behind a fold: heat, gentle movement, a pharmacist for pain relief', await p.locator('#careHelps').count() === 1 && !(await p.locator('#careHelps').evaluate(d => d.open)) && /Heat/.test(card) && /pharmacist/i.test(card) && !/ibuprofen/i.test(card), card);
    check('honest about phases: follows today, not the calendar', /not the calendar/.test(card));
    check('no banned words and no condition named', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock|elevate)\b/i.test(card) && !/you have|PCOS|RED-S|anaemi/i.test(card), card);
    const sizes = await p.$$eval('#energyCard button', bs => bs.map(x => Math.round(x.getBoundingClientRect().height)));
    check('buttons are at least 44 px tall', sizes.length >= 3 && sizes.every(h => h >= 44), sizes.join(','));
    const hook = await p.evaluate(async () => { const m = await import('/js/cycle-care.js'); return m.foodHook(JSON.parse(localStorage.getItem('shred_qk_v1')), Date.now()); });
    check('the hook for Food knows it is a hard day (memory only)', hook.hardDay === true && hook.kinds.includes('pain'), JSON.stringify(hook));
    // One offer a day: Home's cramps card stands down while Training's card owns the offer.
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; (S.moodLog ||= []).push({ day: k, mood: 3, energy: 2, at: Date.now(), x: { cramps: 3 } }); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForSelector('#scenBanner', { timeout: 20000 }); await p.waitForTimeout(2500);
    const home = await p.evaluate(() => document.querySelector('#home, #today, main')?.innerText || document.body.innerText);
    const offerCards = await p.locator('[data-bx^="offer:cycle.period-cramps"], [data-bxcard="cycle.period-cramps"]').count();
    check('Home shows no second easier-session offer for cramps', offerCards === 0, home.slice(0, 200));
    await p.click('[data-tab="train"]'); await p.waitForTimeout(1500);
    await p.click('#energyCard [data-energy="rest"]'); await p.waitForTimeout(1000);
    const after = await p.textContent('#energyCard').catch(() => '');
    check('after "Rest today": no offer buttons left; the doctor line stays', !(await p.isVisible('#energyCard [data-energy="lighter"]').catch(() => false)) && (!(await p.isVisible('#energyCard')) || /doctor/.test(after)), after);
    check('the rest day is remembered as a date only, so it never ends "days on plan"', await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('shred_rest_ok') || '[]'); return l.length === 1 && /^\d{4}-\d{2}-\d{2}$/.test(l[0]); }));
    const leak = await p.evaluate(() => /very_heavy|"pain"|severe/.test(localStorage.getItem('shred_qk_v1')));
    check('no cycle entry in the main app store', !leak);
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `cycle-care-ui: ${fails} FAILED` : 'cycle-care-ui: all pass');
  process.exitCode = fails ? 1 : 0;
})();
