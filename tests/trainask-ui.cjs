// Browser test: "Did you train today?" on Home (js/trainask-ui.js), with the clock fixed at 21:00 on a planned day.
// Asked with nothing logged; "Yes, I trained" records a done day; "Not now" records nothing; not asked on other days.
// Run: NODE_PATH=<playwright> node tests/trainask-ui.cjs  (SHOT=/path/prefix for screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1', DAY = 864e5;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  /* 27 Dec 2026, deliberate: since QK's simpler screens (26-27 Dec) these cards wait in a closed fold; the test opens the folds, as the others do. */
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch { /* opaque page */ } });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(); await p.clock.install({ time: new Date('2026-12-14T21:00:00') }); // a Monday evening
  p.on('pageerror', e => errs.push(e.message));
  const S = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
  const setS = f => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); new Function('S', f)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, f]);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const tap = async s => { await p.click(s); await p.waitForTimeout(250); };
  const shot = async (n, sel) => { if (!process.env.SHOT) return; const el = sel && await p.$(sel); await (el || p).screenshot({ path: `${process.env.SHOT}-${n}.png`, ...(el ? {} : { fullPage: true }) }); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    await setS(`S.plan ||= {}; S.plan.days = [1]; S.plan.time = '18:30'; S.sessions = (S.sessions || []).filter(x => x.demo); for (const k of ['quickStart', 'startedAt', 'signedUpAt']) if (S.profile[k]) S.profile[k] -= 864e5;`); // not day one (master brief)
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    const t0 = await text('#trainAsk');
    check('Monday 21:00, planned 18:30, nothing logged: Home asks "Did you train today?"', await vis('#trainAsk') && /Did you train today\?/.test(t0) && /Yes, I trained/.test(t0) && /Moved it/.test(t0) && /Skipped it/.test(t0) && /Not now/.test(t0), t0);
    await shot('ask', '#trainAsk');
    await tap('#trainAsk [data-trask=later]');
    check('"Not now": the card goes, nothing is recorded', !(await vis('#trainAsk')) && !((await S()).oppLog || []).length && (await S()).trainAsk?.['2026-12-14'] === 'later');
    await setS(`delete S.trainAsk;`); await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    await tap('#trainAsk [data-trask=completed]');
    const s1 = await S();
    check('"Yes, I trained": saved as done for today, card gone', s1.oppLog?.[0]?.status === 'completed' && s1.oppLog[0].day === '2026-12-14' && !(await vis('#trainAsk')), JSON.stringify(s1.oppLog));
    check('…the learning model has today as done', (s1.pmodel?.rows?.['2026-12-14']?.opps || []).some(o => o.status === 'completed'), JSON.stringify(s1.pmodel?.rows?.['2026-12-14'] || null));
    await setS(`S.oppLog = []; S.plan.days = [3];`); await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    check('not a planned day: no question', !(await vis('#trainAsk')));
    // 22 Dec 2026 (QK): real sets, no Finish → "Did you finish this workout?" (js/personal-model-app.js finishAsk).
    const open = `S.oppLog = []; S.trainAsk = {}; S.opportunities = []; S.plan.days = [1]; const t = new Date('2026-12-14T18:30:00').getTime(), w = { workoutId: 'w-ui1', opportunityId: 'o-ui1', workoutStart: t, workoutDay: '2026-12-14', workoutSlot: 'pm' };
      S.sessions = [{ ...w, at: t + 6e5, ex: 'squat', kg: 40, reps: 8 }, { ...w, at: t + 12e5, ex: 'squat', kg: 40, reps: 8 }]; S.wl = { day: new Date(t).toDateString(), start: t, ids: ['squat'], extra: {}, edit: {}, next: {}, identity: w };`;
    await setS(open); await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    const f = await text('#trainAsk');
    check('sets logged, no Finish, 21:00: Home asks "Did you finish this workout?" and not "Did you train"', await vis('#trainAsk') && /Did you finish this workout\?/.test(f) && /2 sets today/.test(f) && !/Did you train/.test(f), f);
    check('…both answers are at least 44 px tall', await p.evaluate(() => [...document.querySelectorAll('#trainAsk [data-trfin]')].length === 2 && [...document.querySelectorAll('#trainAsk [data-trfin]')].every(b => b.getBoundingClientRect().height >= 44)));
    await shot('finish', '#trainAsk');
    await tap('#trainAsk [data-trfin=no]'); const n1 = await S();
    check('"No": card gone, no finish record, workout still open', !(await vis('#trainAsk')) && !n1.opportunities.length && !n1.wl.done);
    await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    check('"No" is remembered after a restart', !(await vis('#trainAsk')));
    await setS(open); await p.goto('https://shred.local/'); await p.waitForTimeout(1500);
    await tap('#trainAsk [data-trfin=yes]'); const y1 = await S();
    check('"Yes, I finished": one finish record for that workout, card gone, Resume gone', y1.opportunities.length === 1 && y1.opportunities[0].status === 'completed' && y1.opportunities[0].workoutId === 'w-ui1' && y1.wl.done === true && !(await vis('#trainAsk')), JSON.stringify(y1.opportunities));
    check('…and the learning model has today as done', (y1.pmodel?.rows?.['2026-12-14']?.opps || []).some(o => o.status === 'completed'), JSON.stringify(y1.pmodel?.rows?.['2026-12-14'] || null));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `trainask-ui: ${fails} of ${count} FAILED` : `trainask-ui: all ${count} pass`);
  process.exit(fails ? 1 : 0);
})();

