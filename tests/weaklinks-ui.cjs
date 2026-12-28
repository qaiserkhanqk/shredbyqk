// Weak links on screen (js/weaklinks-ui.js): the lower-back pattern seen in two sets of Bulgarian split squats → one
// short card on Home ("We noticed … so we've added …"), the core exercise in the day's plan, and Undo taking it out.
// Run: node tests/weaklinks-ui.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    // Two earlier sessions of Bulgarian split squats, each with the lower-back / trunk cue on 4 of 8 reps.
    await p.evaluate(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), D = 864e5, now = Date.now();
      S.sessions = [3, 1].map(d => ({ at: now - d * D, ex: 'bulgarian', name: 'Bulgarian Split Squat', reps: 8, good: 4, faults: { lu_torso: 4 } }));
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    const card = await text('#wlHome');
    check('Home shows one short card: what we noticed and what was added', await vis('#wlHome .wl-card') && /We noticed your lower back arching/.test(card) && /Bulgarian Split Squat/.test(card) && /Dead Bug/.test(card), card);
    check('only one card', (await p.$$('#wlHome .wl-card')).length === 1);
    check('the card has Undo and Not now', await vis('#wlHome [data-wl="undo"]') && await vis('#wlHome [data-wl="notnow"]'));
    check('no diagnosis or cause words', !/diagnosis shows|caus|cure|treat|prevent/i.test(card.replace(/not a diagnosis/i, '')), card);
    const st = await S();
    check('the weak link is saved with its re-check date', !!st.weakLinks?.active?.pelvicTilt && st.weakLinks.active.pelvicTilt.retestAt > Date.now() + 20 * 864e5);
    const plan = await p.evaluate(() => document.querySelector('#todayList')?.innerText || '');
    const hasProg = !!st.program;
    const train = await p.evaluate(() => document.querySelector('#wlTrain')?.textContent || '');
    check('the same card sits in the workout plan', /Dead Bug/.test(train) && /Undo/.test(train), train);
    if (hasProg) check('the core exercise is in the session plan', /Dead Bug/.test(plan), plan);
    await p.click('#wlHome [data-wl="undo"]'); await p.waitForTimeout(700);
    check('Undo: the card goes', !(await vis('#wlHome .wl-card')));
    const st2 = await S();
    check('Undo: the corrective is out and paused for a while', !st2.weakLinks.active.pelvicTilt && st2.weakLinks.snooze.pelvicTilt?.how === 'undo');
    if (hasProg) check('Undo: the exercise is out of the plan', !/Dead Bug/.test(await p.evaluate(() => document.querySelector('#todayList')?.innerText || '')));
    await p.goto('https://shred.local/'); await p.waitForTimeout(1200);
    check('after a reload it stays out (same sets do not bring it back)', !(await vis('#wlHome .wl-card')));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `weaklinks-ui: ${fails} FAILED` : 'weaklinks-ui: all pass');
  process.exitCode = fails ? 1 : 0;
})();
