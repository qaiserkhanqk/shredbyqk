// Strength logging extras in the real app (js/strength-ui.js, js/resttimer.js, js/platecalc.js, js/lifthistory.js):
// tap Previous to fill a set, type over a selected number, plates under the next set and the plates sheet, the
// new-best note and badge, the rest timer on the clock with −15 s / +15 s, your own rest per exercise and the end
// beeps, and the trend and records on an exercise's history sheet.
// Run through the shared lock: run-browser.sh "$PWD" tests/strength-ui.cjs Asia/Dubai
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got) ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const BAD = /\baccurate|validated|diagnos|\btreat|\bcure|unlock|elevate|revolutionise|game-changer|guarantee|undefined|NaN|\bnull\b/i;
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  // A stand-in for the phone's sound and vibration, counted; and a clock the test can move forward.
  await c.addInitScript(() => {
    window.__beeps = 0; window.__buzz = 0; window.__skew = 0;
    const real = Date.now.bind(Date); Date.now = () => real() + window.__skew;
    window.AudioContext = class { constructor() { this.currentTime = 0; this.destination = {}; } resume() {}
      createOscillator() { window.__beeps++; return { frequency: {}, connect() {}, start() {}, stop() {} }; }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; } };
    try { navigator.vibrate = () => { window.__buzz++; return true; }; } catch {}
  });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const startWorkout = async () => { await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200); };
  const secs = t => { const m = String(t).match(/(\d+):(\d\d)/); return m ? +m[1] * 60 + +m[2] : -1; };
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    const seed = hist => p.evaluate(hist => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), t = Date.now() - 20 * 864e5;
      S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 };
      S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick', warmFirst: false }; S.prog = { ...(S.prog || {}), skipDrills: true };
      delete S.wl; S.sessions = hist || [];
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    }, hist);
    await seed(null); await p.reload(); await p.waitForTimeout(1500); await startWorkout();
    check('the workout list opens', await p.isVisible('#workout'));
    // The first barbell lift of the day: it has a plates line under its next set.
    const k = await p.evaluate(() => document.querySelector('#wlList .wl-hint [data-wlplates]')?.dataset.wlplates || '');
    check('a barbell lift shows its plates under the next set', !!k, await text('#wlList'));
    const name = await p.evaluate(k => document.querySelector(`#wlList [data-wlex="${k}"] .wl-name b`)?.textContent || '', k);
    // History for that lift: three earlier sessions, going up.
    const D = 864e5, now = Date.now(), mk = (d, kg, reps, m) => ({ at: now - d * D + m * 60000, ex: k, name, kg, reps, rir: 2.5, manual: true, target: 5, planSets: 3 });
    await seed([mk(15, 60, 5, 0), mk(15, 60, 5, 3), mk(8, 65, 5, 0), mk(8, 65, 5, 3), mk(8, 65, 4, 6), mk(1, 70, 5, 0), mk(1, 70, 4, 3)]);
    await p.reload(); await p.waitForTimeout(1500); await startWorkout();
    const card = `#wlList [data-wlex="${k}"]`, r1 = `${card} .wl-row[data-wln="1"]`, r2 = `${card} .wl-row[data-wln="2"]`;
    // 1. Tap Previous.
    check('"Previous" shows last time\'s first set and can be tapped', /70 kg × 5/.test(await text(`${r1} .prev`)) && await p.$eval(`${r1} .prev`, e => e.getAttribute('role') === 'button' && e.tabIndex === 0 && /Tap to use/.test(e.getAttribute('aria-label'))), await text(`${r1} .prev`));
    await p.fill(`${r1} [data-wlf="kg"]`, '40'); await p.fill(`${r1} [data-wlf="reps"]`, '12');
    await p.click(`${r1} .prev`); await p.waitForTimeout(250);
    check('one tap on Previous fills last time\'s weight and reps', await p.$eval(`${r1} [data-wlf="kg"]`, e => e.value) === '70' && await p.$eval(`${r1} [data-wlf="reps"]`, e => e.value) === '5');
    await p.fill(`${r1} [data-wlf="kg"]`, '45'); await p.fill(`${r1} [data-wlf="reps"]`, '9');
    await p.focus(`${r1} .prev`); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    check('…and from the keyboard (Enter)', await p.$eval(`${r1} [data-wlf="kg"]`, e => e.value) === '70' && await p.$eval(`${r1} [data-wlf="reps"]`, e => e.value) === '5');
    check('the second set shows its own Previous (70 kg × 4)', /70 kg × 4/.test(await text(`${r2} .prev`)), await text(`${r2} .prev`));
    // 2. Plates under the next set follow the weight typed.
    check('plates for 70 kg: 20 kg bar + 25 each side', /20 kg bar \+ 25 each side/.test(await text(`${card} .wl-hint`)), await text(`${card} .wl-hint`));
    await p.click(`${r1} [data-wlf="kg"]`); await p.keyboard.type('100'); await p.waitForTimeout(200);
    check('tapping a number selects it: typing 100 replaces 70 (no clearing first)', await p.$eval(`${r1} [data-wlf="kg"]`, e => e.value) === '100', await p.$eval(`${r1} [data-wlf="kg"]`, e => e.value));
    check('the plates line follows as you type', /20 kg bar \+ 25 \+ 15 each side/.test(await text(`${card} .wl-hint`)), await text(`${card} .wl-hint`));
    check('the hint sits right under the next set to do', await p.evaluate(s => document.querySelector(s)?.nextElementSibling?.classList.contains('wl-hint'), r1));
    // 3. New-best note: only for the set as planned.
    check('100 kg × 5 would beat 70 kg: the note says so', /Done as planned, this set would be your heaviest weight/.test(await text(`${card} .wl-hint`)), await text(`${card} .wl-hint`));
    await p.fill(`${r1} [data-wlf="kg"]`, '61'); await p.waitForTimeout(200);
    check('61 kg × 5 beats nothing: no note, and never a request for more reps', !/new best|would be/.test(await text(`${card} .wl-hint`)), await text(`${card} .wl-hint`));
    check('61 kg cannot be loaded: the nearest weight is shown', /Nearest: 60 kg · 20 kg bar \+ 20 each side/.test(await text(`${card} .wl-hint`)), await text(`${card} .wl-hint`));
    // 4. The plates sheet.
    await p.click(`${card} [data-wlplates]`); await p.waitForTimeout(300);
    let sheet = await text('#rsheetBody');
    check('the plates sheet opens with the weight and both nearest weights', await p.isVisible('#pcRoot') && await p.$eval('#pcKg', e => e.value) === '61' && /cannot be loaded/.test(sheet) && /Use 60 kg/.test(sheet) && /Use 62\.5 kg/.test(sheet), sheet);
    await p.click('[data-pcuse="62.5"]'); await p.waitForTimeout(200);
    check('"Use 62.5 kg" sets the weight: 20 + 1.25 each side', /20 kg bar \+ 20 \+ 1\.25 each side/.test(await text('#pcOut')) && await p.$eval(`${r1} [data-wlf="kg"]`, e => e.value) === '62.5', await text('#pcOut'));
    check('the bar is drawn with its plates', (await p.$$('#pcOut .pc-plate')).length === 2);
    await p.click('[data-pcbar="15"]'); await p.waitForTimeout(200);
    let S = await state();
    check('choosing the 15 kg bar is remembered', S.prefs.plateCalc?.kg?.bar === 15 && /15 kg bar/.test(await text('#pcOut')), S.prefs.plateCalc);
    await p.click('[data-pcplate="1.25"]'); await p.waitForTimeout(200);
    S = await state(); check('un-ticking a plate the gym lacks is remembered', !S.prefs.plateCalc.kg.plates.includes(1.25) && S.prefs.plateCalc.kg.plates.includes(20), S.prefs.plateCalc);
    await p.fill('#pcKg', '55'); await p.waitForTimeout(200);
    check('55 kg on the 15 kg bar: 20 each side', /15 kg bar \+ 20 each side/.test(await text('#pcOut')), await text('#pcOut'));
    check('the sheet uses none of the banned words', !BAD.test(await text('#rsheetBody')), await text('#rsheetBody'));
    await p.click('#pcDone'); await p.waitForTimeout(300);
    check('back on the list, the line uses the 15 kg bar', /15 kg bar/.test(await text(`${card} .wl-hint`)), await text(`${card} .wl-hint`));
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); return S; });
    // 5. Log a best: badge at once, rest starts on its own.
    await p.fill(`${r1} [data-wlf="kg"]`, '75'); await p.$eval(`${r1} [data-wlf="kg"]`, el => el.dispatchEvent(new Event('change', { bubbles: true })));
    await p.fill(`${r1} [data-wlf="reps"]`, '5'); await p.$eval(`${r1} [data-wlf="reps"]`, el => el.dispatchEvent(new Event('change', { bubbles: true })));
    await p.click(`${r1} [data-wltick]`); await p.waitForTimeout(500);
    S = await state(); const logged = S.sessions.filter(s => s.ex === k && s.at > now - 3600e3);
    check('one tap on ✓ logs 75 kg × 5', logged.length === 1 && logged[0].kg === 75 && logged[0].reps === 5, logged);
    check('the new best is shown the moment it happens', /New best/.test(await text('#toast')) && /New best · Heaviest weight/.test(await text(`${r1} .wl-pbline`)), await text('#toast'));
    check('the next set carries 75 kg forward: repeating it is one tap', await p.$eval(`${r2} [data-wlf="kg"]`, e => e.value) === '75' && await p.evaluate(s => document.querySelector(s).classList.contains('wl-next'), r2), { kg: await p.$eval(`${r2} [data-wlf="kg"]`, e => e.value), cls: await p.$eval(r2, e => e.className) });
    // 6. Rest timer: on its own, on the clock, −15 / +15 remembered, beeps at the end.
    check('the rest timer starts by itself', await p.isVisible('#wlRest') && secs(await text('#wlRestT')) > 30, await text('#wlRestT'));
    const plan = secs(await text('#wlRestT')) + 1; // the planned rest, give or take the second already gone
    await p.click('#wlRestAdd'); await p.waitForTimeout(300);
    S = await state(); const kept = S.prefs.restBy?.[k];
    check('+15 s adds 15 s and is remembered for this exercise', kept >= plan + 13 && kept <= plan + 16 && /rest from now on/.test(await text('#toast')), { kept, plan, toast: await text('#toast') });
    await p.click('#wlRestLess'); await p.waitForTimeout(300);
    S = await state(); check('−15 s takes it back to the planned rest: nothing kept', !S.prefs.restBy && /back to the planned/.test(await text('#toast')), S.prefs.restBy);
    await p.click('#wlRestAdd'); await p.waitForTimeout(200); S = await state(); const own = S.prefs.restBy[k];
    const before = secs(await text('#wlRestT'));
    await p.evaluate(() => { window.__skew += 40000; }); await p.waitForTimeout(600);
    const after = secs(await text('#wlRestT'));
    check('40 s with the phone locked: the timer shows 40 s less (it reads the clock)', before - after >= 40 && before - after <= 42, { before, after });
    check('no beep before the end', await p.evaluate(() => window.__beeps) === 0);
    await p.evaluate(left => { window.__skew += (left - 1) * 1000; }, after); await p.waitForTimeout(2200);
    check('at the end: "Ready", two beeps and a vibration', /Ready/.test(await text('#wlRestT')) && await p.evaluate(() => window.__beeps) === 2 && await p.evaluate(() => window.__buzz) === 1, { t: await text('#wlRestT'), beeps: await p.evaluate(() => window.__beeps), buzz: await p.evaluate(() => window.__buzz) });
    // The remembered rest is used next time; a rest that ended while the phone was locked makes no noise.
    await p.fill(`${r2} [data-wlf="reps"]`, '4'); await p.$eval(`${r2} [data-wlf="reps"]`, el => el.dispatchEvent(new Event('change', { bubbles: true })));
    await p.click(`${r2} [data-wltick]`); await p.waitForTimeout(500);
    check('the next rest starts at your own rest for this exercise', Math.abs(secs(await text('#wlRestT')) - own) <= 2, { shown: await text('#wlRestT'), own });
    await p.evaluate(() => { window.__skew += 600000; }); await p.waitForTimeout(700);
    check('a rest that ran out while the phone was locked shows Ready, without a late beep', /Ready/.test(await text('#wlRestT')) && await p.evaluate(() => window.__beeps) === 2, { beeps: await p.evaluate(() => window.__beeps) });
    // 7. History sheet.
    await p.click(`${card} [data-wlhist]`); await p.waitForTimeout(400);
    sheet = await text('#rsheetBody');
    check('history still shows the best set and the estimated 1-rep max', /Best set: 75 kg × 5/.test(sheet) && /Estimated 1-rep max/.test(sheet), sheet);
    check('trend: the last sessions, first to last, going up, with a line', /Trend · last 4 sessions/i.test(sheet) && /→/.test(await text('#lhTrend')) && /up \d+%/.test(await text('#lhTrend')) && await p.$eval('#lhTrend', e => e.dataset.dir === 'up' && !!e.querySelector('svg path')), await text('#lhTrend'));
    const e1 = k2 => Math.round(k2 * (1 + 5 / 30) * 2) / 2;
    check('the trend figures are the Epley estimates of the first and last session', (await text('#lhTrend')).includes(`${e1(60)} kg → ${e1(75)} kg`), await text('#lhTrend'));
    check('records: heaviest, estimated 1-rep max, most reps, most in a session', /Heaviest\s+75 kg × 5/.test(await text('#lhRecs')) && /Est\. 1-rep max/.test(await text('#lhRecs')) && /Most reps/.test(await text('#lhRecs')) && /Most in a session\s+910 kg/.test(await text('#lhRecs')), await text('#lhRecs'));
    check('best weight for 1, 3 and 5 reps', /1\+ rep\s+75 kg/.test(await text('#lhReps')) && /5\+ reps\s+75 kg/.test(await text('#lhReps')) && !/8\+ reps/.test(await text('#lhReps')), await text('#lhReps'));
    check('the estimate is called an estimate, not a tested max', /estimate from your logged sets \(Epley formula/.test(sheet) && /not a tested max/.test(sheet));
    check('the history sheet uses none of the banned words', !BAD.test(sheet), sheet);
    await p.click('#rsheetBack').catch(() => {}); await p.waitForTimeout(300);
    // 8. Superset (Mass Monster, Upper mass: barbell curl A1 with skull crusher A2): labels, and no rest inside the pair.
    const labs = await p.evaluate(() => [...document.querySelectorAll('#wlList .wl-ex .wl-ss')].map(e => `${e.closest('[data-wlex]').dataset.wlex}:${e.textContent}`));
    // 31 Dec 2026 (QK: 75 minutes of lifting at most): two more extras may be paired (B1, B2) to fit the time. The plan's own pair is checked by name.
    check('superset labels show on the two cards (A1, A2), and every other label is a full pair', labs.includes('barbellCurl:A1') && labs.includes('skullCrusher:A2') && labs.every(l => labs.some(m => m.slice(-2) === l.slice(-2, -1) + (l.endsWith('1') ? '2' : '1'))), labs);
    if (labs.length >= 2) {
      const [a1, a2] = ['barbellCurl', 'skullCrusher'], row1 = id => `#wlList [data-wlex="${id}"] .wl-row[data-wln="1"]`;
      const setRow = async (id, kg, reps) => { for (const [f, v] of [['kg', kg], ['reps', reps]]) { await p.fill(`${row1(id)} [data-wlf="${f}"]`, String(v)); await p.$eval(`${row1(id)} [data-wlf="${f}"]`, el => el.dispatchEvent(new Event('change', { bubbles: true }))); } };
      await setRow(a1, 20, 10); await p.click(`${row1(a1)} [data-wltick]`); await p.waitForTimeout(500);
      S = await state();
      check('A1 logged: straight on to A2, no rest timer', S.sessions.some(x => x.ex === a1 && x.kg === 20) && await p.isHidden('#wlRest') && /Superset: straight on to/.test(await text('#toast')), { rest: await p.isVisible('#wlRest'), toast: await text('#toast') });
      await setRow(a2, 20, 10); await p.click(`${row1(a2)} [data-wltick]`); await p.waitForTimeout(500);
      check('A2 logged: the round is done, the rest starts', await p.isVisible('#wlRest') && secs(await text('#wlRestT')) > 20, await text('#wlRestT'));
      await p.click('#wlRestSkip'); await p.waitForTimeout(200);
    }
    check('the workout list uses none of the banned words', !BAD.test(await p.evaluate(() => [...document.querySelectorAll('#wlList .wl-hint, #wlRest')].map(e => e.innerText).join(' '))));
    check('the hint and Previous fit the screen (no sideways scroll at 390 px)', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), await p.evaluate(() => document.documentElement.scrollWidth));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close(); console.log(fails ? `strength-ui: ${fails} FAILED` : 'strength-ui: all pass'); process.exitCode = fails ? 1 : 0;
})();
