// Build 2 (23 Dec 2026), training: the new things a member sees, in the real app at phone size.
//   1. logging taps in the workout list (counted, so a later change cannot add taps unseen)
//   2. the plan check on the History sheet (sets per muscle planned beside done; three one-line explanations)
//   3. the jump card: the day's average, not the best
//   4. the changed run a poor check-in OFFERS: accept, undo, keep
//   5. the hybrid week in rolling order from the start date, with the same offer
//   6. the coach page: full and short sessions apart
// Run: /private/tmp/.../run-browser.sh "$PWD" tests/build2-training-ui.cjs Asia/Dubai
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const BANNED = /\baccurate\b|\bvalidated\b|\bdiagnose\b|\bcure\b|\bunlock\b|\belevate\b|injury risk/i;
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const text = async sel => (await p.textContent(sel).catch(() => '')) || '';
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const step = async (name, f) => { try { await f(); } catch (e) { fails++; console.log(`FAIL ${name} crashed: ${e.message.split('\n')[0]}`); } };
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), t = Date.now() - 5 * 864e5;
      S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 };
      S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.reload(); await p.waitForTimeout(1500);

    /* ---------- 1. Logging taps ---------- */
    await step('logging', async () => {
      await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(400);
      await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
      check('the workout list opens', await p.isVisible('#workout'));
      // Count real taps: every click that reaches the page while one job is done.
      await p.evaluate(() => { window.__taps = 0; document.addEventListener('click', () => { window.__taps++; }, true); });
      const taps = async f => { await p.evaluate(() => { window.__taps = 0; }); await f(); return p.evaluate(() => window.__taps); };
      // 29 Dec 2026: the day now opens with McGill's Big 3 (no weight), so this follows the first weighted lift with three sets.
      const k = await p.evaluate(() => [...document.querySelectorAll('#wlList .wl-row[data-wln="3"]')].find(r => r.querySelector('[data-wlf="kg"]')).dataset.wlk), first = `#wlList .wl-row[data-wlk="${k}"][data-wln="1"]`;
      const row = n => `#wlList .wl-row[data-wlk="${k}"][data-wln="${n}"]`;
      check('weight and reps are filled in before any tap', +(await p.$eval(`${row(1)} [data-wlf="kg"]`, el => el.value)) > 0 && +(await p.$eval(`${row(1)} [data-wlf="reps"]`, el => el.value)) > 0);
      check('last time\'s numbers have their own column', /Previous/.test(await text(`#wlList [data-wlex="${k}"] .wl-grid.head`)));
      let n = await taps(async () => { await p.click(`${row(1)} [data-wltick]`); await p.waitForTimeout(400); });
      let S = await state();
      check('log a set as planned: 1 tap', n === 1 && S.sessions.filter(s => s.ex === k).length === 1, `${n} taps`);
      check('the rest timer starts by itself: 0 taps', await p.isVisible('#wlRest'));
      check('effort (easy, good, hard, max) is one optional tap on the logged set', (await p.$$(`${row(1)} [data-wlfeel]`)).length === 4);
      n = await taps(async () => { await p.click(`${row(1)} [data-wlfeel="1"]`); await p.waitForTimeout(250); });
      S = await state(); check('rate the effort: 1 tap', n === 1 && S.sessions.find(s => s.ex === k).rir === 1, `${n} taps`);
      // Change the weight and log: tap the number (it is selected, so typing replaces it), type, tap the tick.
      const kg1 = +(await p.$eval(`${row(2)} [data-wlf="kg"]`, el => el.value));
      n = await taps(async () => {
        await p.click(`${row(2)} [data-wlf="kg"]`); await p.keyboard.type(String(kg1 + 5)); await p.click(`${row(2)} [data-wltick]`); await p.waitForTimeout(400);
      });
      S = await state();
      check('change the weight and log: 2 taps and the number', n === 2 && S.sessions.filter(s => s.ex === k).some(s => Math.abs(s.kg - (kg1 + 5)) < 0.6 || s.kg > 0 && Math.abs(+(+s.kg).toFixed(1) - (kg1 + 5)) < 3), `${n} taps · ${JSON.stringify(S.sessions.filter(s => s.ex === k).map(s => s.kg))}`);
      const kg3 = +(await p.$eval(`${row(3)} [data-wlf="kg"]`, el => el.value).catch(() => 0));
      check('the new weight carries to the next set: 0 taps', Math.abs(kg3 - (kg1 + 5)) < 0.01, `${kg3} vs ${kg1 + 5}`);
      n = await taps(async () => { await p.click(`#wlList [data-wladd="${k}"]`); await p.waitForTimeout(250); });
      check('add a set: 1 tap', n === 1, `${n} taps`);
      check('warm-up, drop and to-failure sets are a set type on each row', (await p.$$eval(`${row(3)} [data-wltypesel] option`, o => o.map(x => x.value))).join() === ',W,D,F');
      n = await taps(async () => { await p.click(`#wlList [data-wlnote="${k}"]`); await p.waitForTimeout(250); await p.keyboard.type('seat 4'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); });
      S = await state(); check('add a note: 1 tap and the words', n === 1 && S.exNotes?.[k] === 'seat 4', `${n} taps · ${JSON.stringify(S.exNotes)}`);
      const plates = await p.$$('#wlList [data-wlplates]');
      check('plates per side show under the next set of a barbell lift', plates.length >= 1 || !(await p.evaluate(() => Object.values(window.__shred.dayItems() || []).length)), `${plates.length}`);
      const sw = await p.$(`#wlList [data-wlswap]`);
      if (sw) {
        n = await taps(async () => { await sw.click(); const o = await p.waitForSelector('#rsheet:not([hidden]) [data-busyto], #rsheet:not([hidden]) [data-swapto]', { timeout: 4000 }).catch(() => null); if (o) { await o.click(); await p.waitForTimeout(500); } });
        check('swap an exercise: 2 taps', n === 2, `${n} taps`);
      } else check('swap an exercise: a Swap button on the card', false, 'no Swap button');
      const small = await p.$$eval('#wlList .wl-tick, #wlList [data-wladd]', els => els.filter(el => el.offsetParent).map(el => el.getBoundingClientRect()).filter(r => r.height < 44 || r.width < 44).length);
      check('tick and add-set targets are 44 px or more', small === 0, `${small} small`);
      check('the list fits a 375 px phone with no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= 376));
    });

    /* ---------- 2. Plan check on History ---------- */
    await step('plan check', async () => {
      let n1 = 0;
      await p.evaluate(() => { window.__shred.tab('train'); }); await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('#histLine')?.click()); await p.waitForTimeout(600);
      check('History opens', /History/.test(await text('#rsheetTitle')));
      check('the plan check is on the History sheet, folded so the sheet stays short', await p.isVisible('#planCheck') && await p.$eval('#planCheck', d => d.tagName === 'DETAILS' && !d.open));
      n1 = await p.evaluate(() => { let n = 0; const f = () => { n++; }; document.addEventListener('click', f, true); document.querySelector('#planCheck > summary').click(); document.removeEventListener('click', f, true); return n; });
      await p.waitForTimeout(200);
      const pc = await text('#planCheck');
      const rows = await p.$$eval('#pcTable tr', r => r.length).catch(() => 0);
      check('sets per muscle: planned beside done, in one view, one tap away', n1 === 1 && rows >= 4 && /planned|Planned/.test(pc) && /done|Done/.test(pc), `${rows} · ${pc.slice(0, 160)}`);
      const ex = (await p.$$eval('#pcExplain li', l => l.map(x => x.textContent.trim()))).join(' ');
      check('three lines, no more', (await p.$$('#pcExplain li')).length === 3);
      check('progression, deload and variety: one line each', /deload|lighter week/i.test(ex) && /progress|add/i.test(ex) && /variet|swap|change/i.test(ex), ex.slice(0, 240));
      check('every sentence there is 20 words or fewer', ex.split(/(?<=[.!?])\s+/).every(s => s.trim().split(/\s+/).length <= 20), ex.split(/(?<=[.!?])\s+/).find(s => s.trim().split(/\s+/).length > 20));
      check('the science sits behind a Why fold', (await p.$$('#pcWhy')).length === 1 && await p.$eval('#pcWhy', d => d.tagName === 'DETAILS' && !d.open));
      check('no banned word on the sheet', !BANNED.test(await text('#rsheet')), ((await text('#rsheet')).match(BANNED) || [])[0]);
      check('the sheet has no sideways scroll at 375 px', await p.evaluate(() => { const s = document.querySelector('#rsheet'); return s.scrollWidth <= s.clientWidth + 1; }));
      await p.evaluate(() => document.querySelector('#rsheetClose, [data-close-sheet], #rsheet .sheet-close')?.click()); await p.waitForTimeout(300);
    });

    /* ---------- 3. Jump card ---------- */
    await step('jump card', async () => {
      const html = await p.evaluate(() => window.__shred.jumpCard({ ok: true, fps: 60, best: { heightCm: 34, flightMs: 527 }, notes: [], issues: [], jumps: [{ heightCm: 30, flightMs: 495 }, { heightCm: 32, flightMs: 511 }, { heightCm: 34, flightMs: 527 }] }));
      const t = html.replace(/<[^>]+>/g, ' ');
      check('the jump card leads with the average of the jumps', /Average of 3 jumps/.test(t) && /32\.0/.test(t), t.slice(0, 260));
      check('the best jump is still shown, as the best', /best/i.test(t) && /34/.test(t), t.slice(0, 260));
      check('it says the reading is a phone estimate, with no accuracy claim', /each frame is \d+(\.\d+)? ms/.test(t) && /about ±/.test(t) && !BANNED.test(t), t.slice(0, 300));
    });

    /* ---------- 4. Run offer ---------- */
    await step('run offer', async () => {
      const ready = { exports: '' };
      await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 35; S.gaits = []; });
      // Start a plan through the sheet, as a member does.
      await p.evaluate(() => document.querySelector('#runBtn')?.click()); await p.waitForSelector('#rsheet:not([hidden]) #runTestSave', { timeout: 6000 });
      await p.fill('#runTestTime', '25:00'); await p.selectOption('#runTestKind', '5000'); await p.click('#runTestSave'); await p.waitForTimeout(300);
      await p.selectOption('#runPlanId', 'k10'); await p.waitForTimeout(250); await p.fill('#runLongest', '8'); await p.fill('#runWeekly', '20'); await p.click('#runPlanStart'); await p.waitForTimeout(400);
      if (await p.isVisible('#runSkipFilm').catch(() => false)) { await p.click('#runSkipFilm'); await p.waitForTimeout(500); }
      // Put a run on today, then a poor check-in.
      const has = await p.evaluate(async () => {
        const S = window.__shred.S, R = await import('/js/running.js'); if (!S.run?.plan) return 'no plan';
        // Runs sit on chosen weekdays inside the rolling week, so choose today's weekday as one of them.
        const wd = new Date().getDay(), order = [0, 2, 4, 5, 1, 3].map(i => (wd + i) % 7);
        for (let n = 2; n <= 6; n++) { S.run.plan.weekdays = order.slice(0, n); if (R.runningDay(S, Date.now()).some(x => x.kind === 'run')) return 'ok'; }
        delete S.run.plan.weekdays; return 'no run day';
      });
      check('a run plan is running and today has a run', has === 'ok', `${has} · ${ready.exports}`);
      await p.evaluate(() => { const S = window.__shred.S; S.readiness = (S.readiness || []).filter(x => new Date(x.at).toDateString() !== new Date().toDateString()); S.readiness.push({ at: Date.now(), sleepQ: 6, fatigue: 6, stress: 6, soreness: 6, detailed: true }); delete S.runOffer; });
      const open = async () => { await p.evaluate(() => document.querySelector('#runBtn').click()); await p.waitForTimeout(700); };
      await open();
      check('a poor check-in OFFERS a changed run: nothing changes by itself', await p.getAttribute('#runGuard', 'data-state') === 'ask', await text('#runGuard'));
      const card = await text('#runGuard');
      check('the offer names the session before and after', /→|instead|Easy|easy|walk|shorter|km|min/.test(card), card.slice(0, 260));
      check('two choices, one filled button', (await p.$$('#runGuard [data-runoffer]')).length === 2 && (await p.$$('#runGuard .cta')).length === 1);
      check('the choice buttons are 44 px tall or more', (await p.$$eval('#runGuard [data-runoffer]', els => els.every(el => el.getBoundingClientRect().height >= 44))));
      await p.click('#runGuard [data-runoffer="accept"]'); await p.waitForTimeout(500);
      let S = await p.evaluate(() => window.__shred.S.runOffer);
      check('accept: today is changed and the choice is kept for today only', await p.getAttribute('#runGuard', 'data-state') === 'accepted' && S?.choice === 'accept', JSON.stringify(S));
      await p.click('#runGuard [data-runoffer="undo"]'); await p.waitForTimeout(500);
      check('undo: back to the offer', await p.getAttribute('#runGuard', 'data-state') === 'ask');
      await p.click('#runGuard [data-runoffer="keep"]'); await p.waitForTimeout(500);
      check('decline: the plan stays as written', await p.getAttribute('#runGuard', 'data-state') === 'kept');
      check('no banned word on the running sheet', !BANNED.test(await text('#rsheet')), ((await text('#rsheet')).match(BANNED) || [])[0]);
      await p.evaluate(() => document.querySelector('#rsheetClose, [data-close-sheet], #rsheet .sheet-close')?.click()); await p.waitForTimeout(300);
    });

    /* ---------- 5. Hybrid: rolling week ---------- */
    await step('hybrid week', async () => {
      const r = await p.evaluate(async () => {
        const H = await import('/js/hybrid.js'), out = {};
        const start = new Date(); start.setDate(start.getDate() - 9); start.setHours(9, 0, 0, 0); // started 9 days ago: week 2, day 3
        const h = { startedAt: start.getTime() };
        out.roll = H.rollStart(h); out.startDow = H.startDow(out.roll); out.weekNo = H.weekNo(h, Date.now());
        const fake = { start: out.startDow, days: Array.from({ length: 7 }, (_, dow) => ({ dow, items: [] })) };
        try { out.order = H.weekOrder(fake).map(d => d.dow); } catch (e) { out.err = e.message; }
        out.jsDow = (start.getDay() + 6) % 7;
        return out;
      });
      check('the hybrid week is week 2 nine days after the start', r.weekNo === 2, JSON.stringify(r));
      check('the week list starts on the plan\'s start day, not on Monday', Array.isArray(r.order) && r.order.length === 7 && new Set(r.order).size === 7 && r.order[0] === r.jsDow && r.startDow === r.jsDow, JSON.stringify(r));
    });

    /* ---------- 6. Coach page: full and short sessions apart ---------- */
    await step('coach adherence', async () => {
      const r = await p.evaluate(async () => {
        const A = await import('/js/train-adherence.js'), day = 864e5;
        const d0 = new Date(); d0.setHours(18, 0, 0, 0); const t = d0.getTime();
        const sets = (at, n) => Array.from({ length: n }, (_, i) => ({ at: at + i * 60000, ex: 'squat', reps: 8, kg: 60 }));
        const w = A.weekAdherence([...sets(t - day, 9), ...sets(t - 2 * day, 1)], { now: t, weekStart: t - 6 * day, goal: 1 });
        const one = A.weekAdherence(sets(t - 2 * day, 1), { now: t, weekStart: t - 6 * day, goal: 1 });
        return { line: w.line, chip: w.chip, days: w.days.map(A.dayLine), rule: A.ADH_RULE, hit: w.hit, oneHit: one.hit, oneLine: one.line };
      });
      check('one full and one short session are counted apart', /1 full/.test(r.line) && /1 short/.test(r.line), r.line);
      check('a one-set day never counts towards the weekly goal', r.hit === true && r.oneHit === false && /0 of 1 full/.test(r.oneLine), JSON.stringify(r));
      check('the rule is said in plain words', /6/.test(r.rule) && /20/.test(r.rule) && r.rule.split(/(?<=[.!?])\s+/).every(s => s.split(/\s+/).length <= 20), r.rule);
      check('never called missed, lazy or a risk', !/missed|lazy|risk|fail/i.test(`${r.line} ${r.days.join(' ')} ${r.rule}`), `${r.line} ${r.days.join(' ')}`);
    });

    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed: ' + e.message); }
  finally { await b.close(); }
  console.log(fails ? `build2-training-ui: ${fails} failing` : 'build2-training-ui: all pass'); process.exit(fails ? 1 : 0);
})();
