// Body stress card on Home (js/bodyload-ui.js, drawn by js/brain-today-ui.js): seeded watch nights → the card with its
// score, level, each part against the person's own normal, "not measured" for a missing part, the reason line with the
// check-in link, and the "How this is worked out" fold. Then the two other states: still learning, and from the check-in.
// Run: node tests/bodyload-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  /* 27 Dec 2026, deliberate: since QK's simpler screens (26-27 Dec) these cards wait in a closed fold; the test opens the folds, as the others do. */
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch { /* opaque page */ } });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  // Seed the saved state: `mode` 'watch' (40 nights, last night HRV down and resting heart rate up), 'young' (10 nights),
  // or 'checkin' (10 four-answer check-ins, today's clearly worse, no watch).
  const seed = mode => p.evaluate(mode => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(), DAY = 864e5, pad = n => String(n).padStart(2, '0');
    const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    delete S.health; S.readiness = []; S.moodLog = []; S.loads = []; S.dayBrain = {};
    if (mode === 'checkin') {
      for (let i = 1; i <= 10; i++) { const v = 2 + (i % 2); S.readiness.push({ at: now - i * DAY, sleepQ: v, fatigue: v, stress: v, soreness: v, detailed: true }); }
      S.readiness.push({ at: now, sleepQ: 6, fatigue: 6, stress: 6, soreness: 6, detailed: true });
    } else {
      const days = mode === 'young' ? 10 : 40, nights = {}, hrv = {}, rhr = {};
      for (let i = 0; i < days; i++) {
        const k = dk(now - (i + 1) * DAY), wake = dk(now - i * DAY), wob = (i % 3) - 1;
        nights[k] = { asleepMin: (7.5 + wob * 0.3) * 60, start: now - (i + 1) * DAY, end: now - (i + 1) * DAY + 8 * 3600e3, source: 'w', sourceName: 'Apple Watch' };
        hrv[k] = { value: i === 0 ? 45 : 60 + wob * 4, source: 'w', sourceName: 'Apple Watch' };
        rhr[wake] = { value: i === 0 ? 62 : 55 + wob, source: 'w' };
      }
      S.health = { data: { nights, nightly: { hrv_rmssd: hrv }, daily: { resting_hr: rhr } } };
    }
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, mode);
  const BAD = /stress level|diagnos|accura|validat|optimal|\btreat|\bcure|undefined|NaN|\bnull\b/i;
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });

    // 1. Watch version.
    await seed('watch'); await p.goto('https://shred.local/'); await p.waitForTimeout(1800);
    const card = await text('#bodyStressCard');
    check('the Body stress card is on Home', await vis('#bodyStressCard') && /Body stress/i.test(card), card);
    // 27 Dec 2026, deliberate (QK, 26 Dec: extremely simple): it waits in "More for today", not on the open page above the brain's cards.
    check('it waits in "More for today", never in the way on Home', await p.evaluate(() => !!document.querySelector('#bodyLoadHome')?.closest('#homeMore')));
    check('a score out of 100 and a level word', /\b\d{1,3} of 100 · (Low|Moderate|High|Very high)\b/.test(card), card);
    check('this seeded night reads high or very high', /· (High|Very high)/.test(card), card);
    check('HRV and resting heart rate are shown against her own normal', /HRV last night[\s\S]*your normal/.test(card) && /Resting heart rate[\s\S]*bpm above your normal/.test(card), card);
    check('sleep is shown against her usual', /Sleep last night[\s\S]*your usual/.test(card), card);
    check('a missing part says "not measured" (never 0)', /Wrist temperature\s+not measured/.test(card) && (await p.$$('#blParts [data-blmissing]')).length === 1, card);
    check('no known cause: asks how she feels, with a link to the check-in', /No clear physical cause\. How are you feeling\?/.test(card) && await vis('#blCheckin'), card);
    check('watch version is not labelled as a check-in score', !(await p.$('#bodyStressCard [data-blfrom]')));
    check('the fold is closed to start with', await p.evaluate(() => document.querySelector('#blHow') && !document.querySelector('#blHow').open));
    await p.click('#blHow summary'); await p.waitForTimeout(200);
    const how = await text('#blHow');
    check('"How this is worked out" opens with the plain paragraph', /How this is worked out/.test(how) && /your own normal/.test(how) && /cannot tell which/.test(how) && /not a measure of mental stress/.test(how), how);
    check('"Not a medical test."', /Not a medical test\./.test(how), how);
    check('none of the words we never use, and no empty values', !BAD.test(await text('#bodyStressCard')), (await text('#bodyStressCard')).match(BAD));
    check('it uses the brain\'s card classes', await p.evaluate(() => { const e = document.querySelector('#bodyStressCard'); return e.classList.contains('card') && e.classList.contains('bx-card') && !!e.querySelector('.eyebrow') && !!e.querySelector('table.bx-table'); }));
    check('the brain still shows at most 3 of its own cards', (await p.$$('#brainHome .bx-card:not([data-bxcard="report"])')).length <= 3);
    await p.click('#blCheckin'); await p.waitForTimeout(600);
    check('the link takes her to the morning check-in', await p.evaluate(() => { const r = document.querySelector('#readyCard')?.getBoundingClientRect(); return !!r && r.top < innerHeight && r.bottom > 0; }));
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).dayBrain);
    const day = Object.keys(st.bodyLoad?.days || {}).sort().pop();
    check('today\'s score is remembered on the phone', !!day && Number.isFinite(st.bodyLoad.days[day].s) && /high/.test(st.bodyLoad.days[day].l), st.bodyLoad);
    const sync = JSON.stringify(st.sync || {});
    check('the coach copy carries one word only', /"bodyStress":"(low|moderate|high)"/.test(sync) && !/bodyLoad|"score"|"parts"|"reasons"|of 100/.test(sync), sync);

    // 2. Not enough nights yet.
    await seed('young'); await p.goto('https://shred.local/'); await p.waitForTimeout(1800);
    const young = await text('#bodyStressCard');
    check('10 nights: "Still learning your normal (10 of 14 nights)" and no number', /Still learning your normal \(10 of 14 nights\)/.test(young) && !/of 100/.test(young), young);
    check('learning state keeps the fold and the wording rules', /How this is worked out/.test(young) && !BAD.test(young), young);

    // 3. No watch: from the check-in.
    await seed('checkin'); await p.goto('https://shred.local/'); await p.waitForTimeout(1800);
    const ci = await text('#bodyStressCard');
    check('no watch: the same card, labelled "from your check-in"', /\d{1,3} of 100/.test(ci) && /from your check-in/.test(ci) && await vis('#bodyStressCard [data-blfrom]'), ci);
    check('check-in version shows her answers against her usual', /Morning check-in[\s\S]*your usual/.test(ci) && /Muscle soreness\s+6 of 7/.test(ci), ci);
    await p.click('#blHow summary'); await p.waitForTimeout(200);
    check('check-in version explains itself', /four check-in answers/.test(await text('#blHow')) && /Not a medical test\./.test(await text('#blHow')));
    check('check-in version: wording rules', !BAD.test(await text('#bodyStressCard')), (await text('#bodyStressCard')).match(BAD));
    // Accessibility (axe), when available.
    if (process.env.AXE_PATH && fs.existsSync(process.env.AXE_PATH)) {
      await p.addScriptTag({ content: fs.readFileSync(process.env.AXE_PATH, 'utf8') });
      const v = await p.evaluate(async () => (await window.axe.run('#bodyStressCard', { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(x => `${x.id}: ${x.nodes.length}`));
      check('no accessibility violations on the card (axe, WCAG A and AA)', v.length === 0, v.join(' | '));
    }
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `bodyload-ui: ${fails} FAILED` : 'bodyload-ui: all pass');
  process.exitCode = fails ? 1 : 0;
})();
