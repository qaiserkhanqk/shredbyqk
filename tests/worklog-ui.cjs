// Workout list in the real app (js/worklog.js + js/app.js): start Mass Monster, see every set, tick, undo, edit,
// skip ahead, finish; then the month lock when changing programme early. Run: NODE_PATH=... node tests/worklog-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const change = el => el.dispatchEvent(new Event('change', { bubbles: true }));
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    // Mass Monster, started 5 days ago; check-in and warm-up off so the list opens straight away; quick logging (the default).
    await p.evaluate(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), t = Date.now() - 5 * 864e5;
      S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 };
      S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.reload(); await p.waitForTimeout(1500);
    await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
    check('Start workout opens the workout list', await p.isVisible('#workout'));
    const nEx = (await p.$$('#wlList .wl-ex')).length, nRows = (await p.$$('#wlList .wl-row')).length;
    check('every exercise and every set row is on one screen', nEx >= 3 && nRows >= nEx * 2, `${nEx} exercises, ${nRows} rows`);
    // 29 Dec 2026: the day now opens with McGill's Big 3 (two sets, no weight), so this follows the first weighted lift with
    // three sets instead of the first row.
    const k = await p.evaluate(() => [...document.querySelectorAll('#wlList .wl-row[data-wln="3"]')].find(r => r.querySelector('[data-wlf="kg"]')).dataset.wlk);
    const first = `#wlList .wl-row[data-wlk="${k}"][data-wln="1"]`;
    const kg0 = await p.$eval(`${first} [data-wlf="kg"]`, el => el.value).catch(() => '');
    check('weights come filled in from the plan', kg0 !== '' && +kg0 > 0, kg0);
    await p.click(`${first} [data-wltick]`); await p.waitForTimeout(400);
    let S = await state(); const today = S.sessions.filter(s => s.ex === k);
    check('✓ logs the set (no camera, no feel question needed)', today.length === 1 && today[0].manual && today[0].rir === 2.5, JSON.stringify(today));
    check('rest timer starts on its own', await p.isVisible('#wlRest'));
    check('the ticked row shows as done with an optional feel row', await p.isVisible(`${first}.done`) && await p.isVisible(`${first} [data-wlfeel="1"]`));
    await p.click(`${first} [data-wlfeel="1"]`); await p.waitForTimeout(300);
    S = await state(); check('Hard is saved on that set', S.sessions.find(s => s.ex === k).rir === 1);
    // Skip ahead: log set 3 of the same exercise before set 2.
    const third = `#wlList .wl-row[data-wlk="${k}"][data-wln="3"]`;
    await p.fill(`${third} [data-wlf="reps"]`, '5'); await p.$eval(`${third} [data-wlf="reps"]`, change);
    await p.click(`${third} [data-wltick]`); await p.waitForTimeout(400);
    S = await state(); check('sets can be done in any order, with edited reps', S.sessions.filter(s => s.ex === k).length === 2 && S.sessions.some(s => s.ex === k && s.reps === 5));
    // Edit a logged set: the weight changes on the saved record.
    const d1 = `#wlList .wl-row[data-wlk="${k}"][data-wln="1"]`;
    await p.fill(`${d1} [data-wlf="kg"]`, String(+kg0 + 5)); await p.$eval(`${d1} [data-wlf="kg"]`, change); await p.waitForTimeout(300);
    S = await state(); check('a logged set can be edited', S.sessions.filter(s => s.ex === k).some(s => Math.abs(s.kg - (+kg0 + 5)) < 0.6), JSON.stringify(S.sessions.filter(s => s.ex === k).map(s => s.kg)));
    // Undo: tap the tick on a done set.
    await p.click(`${d1} [data-wltick]`); await p.waitForTimeout(300);
    S = await state(); check('tapping a ticked set undoes it', S.sessions.filter(s => s.ex === k).length === 1);
    await p.click(`#wlList [data-wladd="${k}"]`); await p.waitForTimeout(200);
    check('+ Add set adds a row', (await p.$$(`#wlList .wl-row[data-wlk="${k}"]`)).length >= 5);
    check('Form check is an option on the exercise, not a step', (await p.$$('#wlList [data-wlcam]')).length >= 1);
    // Form check from the workout, end the set, Done: back to the workout, not Home.
    await p.click('#wlList [data-wlcam]'); await p.waitForTimeout(1500);
    await p.evaluate(() => document.querySelector('#endLive').click()); await p.waitForTimeout(600);
    check('ending a form-check set shows the set summary', await p.isVisible('#summary'));
    await p.evaluate(() => document.querySelector('#doneBtn').click()); await p.waitForTimeout(400);
    check('Done after a form check returns to the workout', await p.evaluate(() => document.querySelector('#workout').classList.contains('on')) && await p.isVisible('#wlList'));
    check('volume and set count update', /\d+\/\d+/.test(await p.textContent('#wlDone')) && +(await p.textContent('#wlVol')) > 0);
    // Back to Today and in again: nothing lost.
    await p.click('#wlBack'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(800);
    check('leaving and coming back keeps the logged sets', await p.isVisible(`#wlList .wl-row[data-wlk="${k}"].done`));
    await p.click('#wlFinish'); await p.waitForTimeout(800);
    const done = await p.textContent('#done').catch(() => '');
    check('Finish ends the workout: the workout-complete screen shows the logged sets', await p.isVisible('#done') && /1\s*sets?/.test(done.replace(/\s+/g, ' ')), done.replace(/\s+/g, ' ').slice(0, 200));
    // Reward loop on the done screen (js/reward-loop.js): streak + weekly goal, what it unlocked, next time.
    check('done screen shows streak and weekly goal', await p.isVisible('#done .done-streak') && await p.isVisible('#done .done-goal'));
    check('done screen says what this session unlocked', /Session \d of \d in week \d of 4/.test(await p.textContent('#done .done-unlock').catch(() => '')));
    check('done screen teases the next session', await p.isVisible('#done .done-teaser'));
    const obj = await p.textContent('#done .done-obj').catch(() => '');
    check('any lift comparison shows its arithmetic (count × kg)', !obj || /\d(\.5)? × [\d,]+ kg/.test(obj), obj);
    S = await state(); check('the comparison shown is remembered so the next one differs', !obj || (S.liftSeen || []).length >= 1, S.liftSeen);
    await p.evaluate(() => document.querySelector('#done button.cta, #doneGo, #doneBtn')?.click()); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('#cdSkip')?.click()); await p.waitForTimeout(300);
    await p.evaluate(() => { const d = document.querySelector('#done'); if (d) d.hidden = true; });
    // Month lock: changing to another programme in week 1 asks why.
    await p.click('[data-tab="train"]'); await p.waitForTimeout(800);
    const opened = await p.evaluate(() => { const b = [...document.querySelectorAll('#train [data-prog], #train [data-showprog], #train [data-program]')].find(e => !/massMonster/.test(e.outerHTML)); if (b) { b.click(); return true; } return false; });
    await p.waitForTimeout(600);
    const start = await p.$('[data-progstart]');
    if (opened && start) {
      await start.click(); await p.waitForTimeout(500);
      const t = await p.textContent('#rsheet');
      check('changing programme in week 1 asks the reason first', /Week 1 of 4/.test(t) && /What's the reason/.test(t), t);
      await p.click('[data-lockwhy="equipment"]'); await p.waitForTimeout(300);
      S = await state(); check('equipment → keep the programme, swap instead', S.program.id === 'massMonster' && S.prog.changeLog.at(-1).act === 'swap');
    } else check('found another programme to try switching to', false, 'no programme card selector matched');
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close(); console.log(fails ? `worklog-ui: ${fails} FAILED` : 'worklog-ui: all pass'); process.exitCode = fails ? 1 : 0;
})();
