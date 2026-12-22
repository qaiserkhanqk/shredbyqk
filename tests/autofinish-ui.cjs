// Every planned set logged = done, in the real app (QK, 22 Dec 2026; js/app.js wlAutoFinish, js/workout-evidence.js
// autoOutcome): start Mass Monster, tick every set of every exercise, never tap Finish. Run: NODE_PATH=... node tests/autofinish-ui.cjs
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
    const last = S => (S.opportunities || []).filter(x => x.workoutId === S.wl?.identity?.workoutId).sort((a, b) => b.rev - a.rev)[0] || null;
    const open = () => p.$$eval('#wlList .wl-row', rs => rs.filter(r => !r.classList.contains('done') && r.querySelector('[data-wltick]')).map(r => [r.dataset.wlk, r.dataset.wln]));
    const tick = async ([k, n]) => { await p.evaluate(([k, n]) => document.querySelector(`#wlList .wl-row[data-wlk="${k}"][data-wln="${n}"] [data-wltick]`).click(), [k, n]); await p.waitForTimeout(700); };
    let rows = await open(); const total = rows.length;
    check('the workout has several exercises and sets to log', total >= 6 && new Set(rows.map(r => r[0])).size >= 3, total);
    for (let i = 0; i < 80 && (rows = await open()).length > 1; i++) await tick(rows[0]);
    let S = await state();
    check('one planned set left: not done, no finish record', (await open()).length === 1 && !last(S) && !S.wl.done && !S.wl.autoDone, JSON.stringify(last(S)));
    const lastRow = (await open())[0]; await tick(lastRow); S = await state();
    // Mass Monster's day has a timed hold (side plank) that is started from its own button, not ticked: a skipped exercise.
    const skipped = S.wl.ids.filter(k => !S.sessions.some(x => x.ex === k && x.workoutId === S.wl.identity.workoutId));
    check('every tick row done but one exercise never started: not done', skipped.length >= 1 && !last(S) && !S.wl.autoDone, JSON.stringify({ skipped, last: last(S) }));
    // Do the skipped exercise (its saved form: a guided entry with this workout's stamp), with one lift set still open.
    await p.waitForTimeout(700); await p.evaluate(([k, n]) => document.querySelector(`#wlList .wl-row[data-wlk="${k}"][data-wln="${n}"] [data-wltick]`).click(), lastRow); await p.waitForTimeout(500);
    await p.evaluate(ks => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), t = Date.now();
      ks.forEach((k, i) => { for (let n = 0; n < 4; n++) S.sessions.push({ ...S.wl.identity, at: t - 1000 * (1 + n + 10 * i), ex: k, name: k, reps: 30, good: 0, guided: true, kind: 'gym' }); });
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, skipped);
    await p.reload(); await p.waitForTimeout(1500); await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200); S = await state();
    check('hold done, one lift set still open: not done yet', (await open()).length === 1 && last(S)?.status !== 'completed' && !S.wl.autoDone, JSON.stringify(last(S)));
    await tick(lastRow); S = await state();
    check('last planned set logged: saved as done with no Finish tap', last(S)?.status === 'completed' && S.wl.autoDone === last(S).rev && !S.wl.done, JSON.stringify(last(S)));
    check('…and the app says so', /All planned sets logged\. Workout saved as done\./.test(await p.evaluate(() => document.body.innerText)));
    await p.click('#wlBack'); await p.waitForTimeout(600); await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(800);
    const home = await p.evaluate(() => document.querySelector('.screen.on')?.innerText || '');
    check('Home does not offer to resume or continue it', !/Resume workout|Continue workout|Pick up where you left off/.test(home), home.replace(/\s+/g, ' ').slice(0, 300));
    check('no "Did you finish" or "Did you train" card', !(await p.isVisible('#trainAsk').catch(() => false)));
    await p.reload(); await p.waitForTimeout(1500); S = await state();
    check('after a restart: still done, one record', last(S)?.status === 'completed' && S.opportunities.filter(x => x.workoutId === S.wl.identity.workoutId && x.status === 'completed').length === 1);
    // Undo the last set from the workout screen: not all planned sets are logged any more.
    await p.evaluate(() => (document.querySelector('#planStart') || document.querySelector('#hwStart'))?.click()); await p.waitForTimeout(1200);
    if (!(await p.isVisible('#workout'))) { await p.evaluate(() => window.__shred?.resume?.()); await p.waitForTimeout(800); }
    check('the workout can still be opened', await p.isVisible('#wlList .wl-row.done'));
    await p.waitForTimeout(700); await p.evaluate(([k, n]) => document.querySelector(`#wlList .wl-row[data-wlk="${k}"][data-wln="${n}"] [data-wltick]`).click(), lastRow); await p.waitForTimeout(500); S = await state();
    check('a set undone: back to started (not done)', last(S)?.status === 'unknown' && !S.wl.autoDone, JSON.stringify(last(S)));
    await p.waitForTimeout(700); await tick(lastRow); S = await state();
    check('logged again: done again', last(S)?.status === 'completed' && S.wl.autoDone === last(S).rev, JSON.stringify(last(S)));
  } catch (e) { check('run completed', false, e.message.replace(/\s+/g, ' ').slice(0, 280)); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `autofinish-ui: ${fails} FAILED` : 'autofinish-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
