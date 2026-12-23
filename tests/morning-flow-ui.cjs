// One morning flow (js/morning-flow.js, js/morning-flow-ui.js, 23 Dec 2026). After Home's one tap, the same card asks the
// mood and, on a period day, flow and pain: once each, saved to the stores they always used. Synthetic people only; the
// woman is loaded through the scenario viewer so nothing touches a real cycle store.
// Run (through the shared lock): run-browser.sh "$PWD" tests/morning-flow-ui.cjs Asia/Dubai
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1', NOW = new Date('2026-12-23T09:00:00+04:00').getTime(), DAY = 864e5;
(async () => {
  const M = await import(path.join(ROOT, 'js/cycle/model.js'));
  const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  // Her period started yesterday; pain tracking on; nothing logged today.
  const cyc = M.blankState('scenario'); M.giveConsent(cyc); M.setCategory(cyc, 'pain', true);
  M.logPeriodStart(cyc, iso(NOW - DAY), { today: iso(NOW) });
  const SNAP = { __meta: { simNow: NOW }, __cycle: cyc, profile: { name: 'Sim Morning', sex: 'female', age: 27, heightCm: 165, weightKg: 60, goal: 'maintain' }, sessions: [], scans: [], checkins: [], plan: { days: [1, 3, 5], time: '', place: '' } };
  const INDEX = { personas: [{ id: 'morning-test', title: 'Morning test', summary: 'Synthetic', weeks: [1] }] };
  const b = await launch(), errs = [];
  async function ctx({ w = 390, h = 844, flags = null } = {}) {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    if (flags) await c.addInitScript(f => { localStorage.setItem('shred_flags_v1', f); }, JSON.stringify(flags));
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      if (u === '/data/scenarios/index.json') return r.fulfill({ status: 200, body: JSON.stringify(INDEX), headers: { 'content-type': 'application/json' } });
      if (u.startsWith('/data/scenarios/morning-test/')) return r.fulfill({ status: 200, body: JSON.stringify(SNAP), headers: { 'content-type': 'application/json' } });
      const f = path.join(ROOT, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.clock.install({ time: new Date(NOW) });
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(k => localStorage.getItem(k), KEY, { timeout: 20000 });
    return { c, p };
  }
  const S = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const vis = (p, s) => p.isVisible(s).catch(() => false);
  const today = iso(NOW);
  const cyDay = p => p.evaluate(async () => { const u = await import('/js/cycle/ui.js'); const x = await u.morningInfo(); return x ? { flow: x.flow, pain: x.pain } : null; });
  try {
    /* ---- 1. A man: body, then mood, on the same card ---- */
    { const { c, p } = await ctx();
      await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(600);
      check('before the one tap: no extra rows and no link', !(await vis(p, '#morningRest')) && !(await vis(p, '#morningMore')));
      await p.click('#readyCard [data-feel=rough]'); await p.waitForTimeout(700);
      const s1 = await S(p);
      check('the one tap is saved as before (S.readiness, feel rough)', (s1.readiness || []).some(r => r.feel === 'rough'), JSON.stringify(s1.readiness));
      check('a poor answer changed nothing by itself: no easier session accepted', !s1.readyOffer && !s1.checkin, JSON.stringify([s1.readyOffer, s1.checkin]));
      check('the card now asks the mood, once, with no period rows for him', await vis(p, '#morningRest #mfMoodRow') && !(await p.$('#mfFlowRow')) && !(await p.$('#mfPainRow')) && /Also today · 1 quick tap$/.test((await p.textContent('#mfHead')).trim()), await p.textContent('#morningRest'));
      check('no sheet opened: Home is not covered', await p.evaluate(() => document.querySelector('#rsheet').hidden));
      check('still one filled button in the check-in card at most', (await p.$$eval('#readyCard .cta', els => els.filter(e => e.getClientRects().length).length)) <= 1);
      const sizes = await p.$$eval('#morningRest button', bs => bs.map(x => Math.round(x.getBoundingClientRect().height)));
      check('every tap target in the rows is at least 44 px tall', sizes.length >= 6 && sizes.every(h => h >= 44), sizes.join(','));
      await p.click('#mfLater'); await p.waitForTimeout(300);
      check('"Not now" folds the rows to a one-line link', !(await vis(p, '#morningRest')) && (await p.textContent('#morningMore')).trim() === 'Add today\'s mood' && await vis(p, '#morningMore'));
      await p.reload(); await p.waitForTimeout(900);
      check('after a reload the rows stay put away today', !(await vis(p, '#morningRest')) && await vis(p, '#morningMore'));
      await p.click('#morningMore'); await p.waitForTimeout(500);
      await p.click('#mfFace4'); await p.waitForTimeout(600);
      const s2 = await S(p), m = (s2.moodLog || []).find(e => e.day === today);
      check('a mood tap is saved in the mood log, as from the mood card', !!m && m.mood === 4, JSON.stringify(s2.moodLog));
      check('all answered: the rows and the link are gone', !(await vis(p, '#morningRest')) && !(await vis(p, '#morningMore')));
      await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(800);
      check('Mind does not ask the mood again: it shows it saved', /Saved · change it until midnight/.test(await p.textContent('#moodMind')), (await p.textContent('#moodMind')).slice(0, 120));
      await c.close(); }

    /* ---- 2. A woman on day 2 of her period: body, mood, flow and pain on the one card ---- */
    { const { c, p } = await ctx({ flags: { cycleTracking: true, energyTraining: true } });
      await p.evaluate(async () => { const s = await import('/js/scenarios.js'); await s.loadScenario({ id: 'morning-test', week: 1, title: 'Morning test' }); });
      await p.waitForLoadState('load'); await p.waitForSelector('#scenBanner', { timeout: 20000 });
      await p.evaluate(async () => { const u = await import('/js/cycle/ui.js'); await u.renderCycle?.(); }); // seeds the scenario's cycle store
      await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(1200);
      check('her period is open and nothing is logged for today', JSON.stringify(await cyDay(p)) === '{"flow":null,"pain":null}', JSON.stringify(await cyDay(p)));
      await p.click('#readyCard [data-feel=ok]'); await p.waitForTimeout(1200);
      check('one card asks mood, flow and pain: three quick taps', await vis(p, '#mfMoodRow') && await vis(p, '#mfFlowRow') && await vis(p, '#mfPainRow') && /3 quick taps/.test(await p.textContent('#mfHead')), await p.textContent('#morningRest').catch(() => 'no rows'));
      await p.click('#morningRest [data-mfcy="flow:heavy"]'); await p.waitForTimeout(900);
      check('a flow tap is saved in the Cycle log for today, and its row is done', (await cyDay(p))?.flow === 'heavy' && !(await p.$('#mfFlowRow')), JSON.stringify(await cyDay(p)));
      await p.click('#morningRest [data-mfcy="pain:moderate"]'); await p.waitForTimeout(900);
      check('a pain tap is saved in the Cycle log for today', (await cyDay(p))?.pain === 'moderate', JSON.stringify(await cyDay(p)));
      const st = await S(p);
      check('no cycle answer was written to the app state', !/heavy|moderate/.test(JSON.stringify({ ...st, __cycle: undefined, scenario: undefined })), '');
      check('her plan is untouched: no easier session set without her tap', !st.readyOffer);
      await p.click('#mfFace3'); await p.waitForTimeout(700);
      check('after the last answer the rows are gone', !(await vis(p, '#morningRest')) && !(await vis(p, '#morningMore')));
      // Hidden Cycle details on Home: the period rows never show there.
      await p.evaluate(() => localStorage.setItem('qk_cycle_home_discreet', '1'));
      await p.evaluate(async () => { const u = await import('/js/cycle/ui.js'); await u.morningLog({ flow: null }); });
      await p.reload(); await p.waitForSelector('#scenBanner', { timeout: 20000 }); await p.waitForTimeout(1500);
      check('with "Hide details on Home" on, no period row is drawn on Home', !(await p.$('#mfFlowRow')) && !(await vis(p, '#morningMore')), await p.textContent('#morningRest').catch(() => ''));
      await c.close(); }

    /* ---- 3. Small phone ---- */
    { const { c, p } = await ctx({ w: 375, h: 667 });
      await p.evaluate(() => window.__shred.tab('today')); await p.waitForTimeout(600);
      await p.click('#readyCard [data-feel=great]'); await p.waitForTimeout(700);
      const o = await p.evaluate(() => ({ over: document.scrollingElement.scrollWidth - innerWidth, faces: [...document.querySelectorAll('#morningRest .mood-face')].map(b => Math.round(b.getBoundingClientRect().width)) }));
      check('375 px wide: nothing wider than the screen, five faces at least 44 px wide', o.over <= 1 && o.faces.length === 5 && o.faces.every(w => w >= 44), JSON.stringify(o));
      await c.close(); }
    check('no JavaScript errors', !errs.length, errs.slice(0, 3).join(' | '));
  } catch (e) { check('the test ran to the end', false, e.stack); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
