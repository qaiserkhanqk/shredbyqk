// QK's 2026-12-09 phone test, section A (items 1-5) in the real app: set done stays in the workout, Finish and Done
// land on Training (never Home), the reaction test has a back button, a glute bridge never gets a heavy 6-rep range,
// the training calendar runs Monday to Sunday, and a missed day moves the key session in with a note.
// Run: NODE_PATH=... node tests/nav-fixes.cjs   (SHRED_ROOT=<dir> runs it against another copy of the app)
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const screen = () => p.evaluate(() => document.querySelector('.screen.on')?.id);
  // Change the saved state with the app closed (an open app saves its own copy on the way out), then open it again.
  const setS = async (fn, arg) => {
    await p.goto('https://shred.local/__blank__');
    await p.evaluate(([f, a]) => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); new Function('S', 'a', f)(S, a); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [fn, arg]);
  };
  const reload = async () => { await p.goto('https://shred.local/'); await p.waitForTimeout(1300); };
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });

    // ---- 1+2: the workout list, a coached exercise, Done → back in the workout ----
    await setS(`const t = Date.now() - 2 * 864e5; S.program = { id: 'strengthBuilder', start: t, blockStart: t, block: 1, log: [], days: 4 };
      S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true }; S.plan = { ...(S.plan || {}), days: [] };
      S.todaySwap = { day: new Date().toDateString(), map: { abWheel: 'plank' } }; // a timed hold: QK coaches it from the list`);
    await reload();
    await p.click('[data-tab="train"]'); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
    check('Start workout opens the workout list', await screen() === 'workout', await screen());
    await p.click('#wlList .wl-row[data-wln="1"] [data-wltick]'); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-wlcoach="plank"]').click()); await p.waitForTimeout(500);
    check('a coached exercise opens its setup over the workout', await p.isVisible('#setup'));
    await p.evaluate(() => document.querySelector('#startGuided').click()); await p.waitForTimeout(800);
    await p.evaluate(() => document.querySelector('#endLive')?.click()); await p.waitForSelector('#summary:not([hidden])', { timeout: 10000 }).catch(() => {});
    check('ending it shows the set summary', await p.isVisible('#summary'));
    await p.evaluate(() => document.querySelector('#doneBtn').click()); await p.waitForTimeout(600);
    check('set done returns to the workout, not Home', await screen() === 'workout', await screen());
    await p.click('#wlBack'); await p.waitForTimeout(400);
    check('back from the workout goes to Training', await screen() === 'train', await screen());

    // Camera logging: a set from Training, then Done → Training, not Home.
    await setS(`S.wl = null; S.prefs.logMode = 'camera';`); await reload();
    await p.click('[data-tab="train"]'); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1000);
    await p.evaluate(() => { const s = document.querySelector('#startGuided:not([hidden])') || document.querySelector('#startDemo:not([hidden])'); if (s) s.click(); else document.querySelector('#setup').hidden = true; });
    await p.waitForTimeout(600);
    await p.evaluate(() => { document.querySelector('#endLive')?.click(); document.querySelector('#summary').hidden = false; });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#doneBtn').click()); await p.waitForTimeout(600);
    check('camera mode: Done lands on Training, not Home', await screen() === 'train', await screen());

    // ---- 3: reaction test back button ----
    await p.click('.tabs [data-tab=health]'); await p.click('#health [data-hub=brain]'); /* 4 tabs since 16 Dec 2026 */ await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector('[data-brain="gonogo"]').click()); await p.waitForTimeout(500);
    const back = await p.evaluate(() => { const b = document.querySelector('#brainPlay .back'); return b && b.offsetParent ? b.textContent.trim() : null; });
    check('reaction test shows a back button like other test screens', back === '‹ Mind', back);
    await p.click('#brainPlay .back'); await p.waitForTimeout(400);
    check('back closes the test and stays on Mind', await p.evaluate(() => document.querySelector('#brainPlay').hidden) && await screen() === 'brain', await screen());

    // ---- 4: glute bridge swapped into a 5-rep squat slot gets bodyweight reps ----
    await setS(`S.wl = null; S.prefs.logMode = 'quick'; S.program.log = []; S.todaySwap = { day: new Date().toDateString(), map: { squat: 'gluteBridge' } };`); await reload();
    await p.click('[data-tab="train"]'); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
    const gb = await p.evaluate(() => { const e = [...document.querySelectorAll('#wlList .wl-ex')].find(x => /Glute Bridge/.test(x.textContent)); const r = e && e.querySelector('[data-wlf="reps"]'); return e ? { reps: r?.value || r?.placeholder || '', text: e.textContent.replace(/\s+/g, ' ').slice(0, 160) } : null; });
    check('glute bridge is in today\'s workout', !!gb, gb);
    check('glute bridge target is a bodyweight range (12+ reps), not 5-6', gb && +gb.reps >= 12, JSON.stringify(gb));

    // ---- 5: Monday-to-Sunday weeks and the missed-day swap (Race Ready, Mon/Wed/Fri/Sat) ----
    await setS(`const D = 864e5, t0 = new Date(); t0.setHours(10, 0, 0, 0); const T = t0.getTime();
      const mon = new Date(T); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7) - 7); // last week's Monday
      S.wl = null; S.todaySwap = null; S.program = { id: 'raceReady', start: mon.getTime() - 7 * D, blockStart: mon.getTime() - 7 * D, block: 1, days: 4, log: [{ day: 0, at: mon.getTime() }] };
      S.plan = { ...(S.plan || {}), days: [1, 3, 5, 6] };`);
    await reload();
    await p.click('[data-tab="train"]'); await p.waitForTimeout(600);
    const cal = await p.evaluate(() => { const s = document.querySelector('#trainCal .tcal-strip'), r = s.getBoundingClientRect(); const vis = [...s.children].filter(x => { const b = x.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right + 1; }); return { first: s.children[0].getAttribute('aria-label'), vis: vis.map(x => x.querySelector('.tcal-w').textContent) }; });
    check('calendar starts on a Monday', /^Monday/.test(cal.first), cal.first);
    check('calendar opens on this week, Monday to Sunday, all seven days in view', cal.vis.length === 7 && /Mon/.test(cal.vis[0] === 'Today' ? 'Mon' : cal.vis[0]) && /Sun/.test(cal.vis[6] === 'Today' ? 'Sun' : cal.vis[6]), cal.vis.join(','));
    await p.click('[data-tab="today"]'); await p.waitForTimeout(600);
    const note = await p.evaluate(() => { const n = document.querySelector('#rescueNews'); return n && !n.hidden ? n.textContent.replace(/\s+/g, ' ') : ''; });
    check('missed day: a short note says what moved (no session logged, not "missed": review 12 Dec 2026)', /your week moved/.test(note) && /No session logged on/.test(note) && /Compromised run/.test(note) && /left out this week/.test(note), note);
    check('no error on the page', !errs.length, errs.join(' | '));
  } catch (e) { check('suite ran', false, e.stack); }
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nnav fixes: all pass'); process.exit(fails ? 1 : 0);
})();
