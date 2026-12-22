// Training guards on the real Training screen (23 Dec 2026): an active rehab programme, a paused one, the sign-up
// limit, a declared condition and a learned swap each change today's session. Run: node tests/train-guards-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const all = s => p.evaluate(s => document.querySelector(s)?.textContent || '', s);
  const shot = n => process.env.SHOTS ? p.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null;
  // Change the saved state (src is the body of a function of S), reload, open Training, and read today's session.
  const withState = async src => {
    await p.evaluate(src => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); (new Function('S', src))(S); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, src);
    await p.reload(); await p.waitForTimeout(700); await p.click('.tabs [data-tab=train]'); await p.waitForTimeout(500);
    return p.evaluate(async () => {
      const P = await import('./js/personal.js'), { LIB } = await import('./js/library.js'); const raw = window.__shred.dayItems() || [];
      return { ids: raw.map(x => x[0]), reps: raw.map(x => [x[0], String(x[2]), LIB[x[0]]?.kind || 'gym', LIB[x[0]]?.equipment]),
        hurts: Object.fromEntries(Object.keys(P.PAIN).map(k => [k, raw.filter(x => !/^Rehab/.test(x[4] || '') && P.hurts(LIB, x[0], [k])).map(x => x[0])])) };
    });
  };

  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const RESET = `S.readiness = []; delete S.checkin; S.checkinLog = []; S.program = { id: 'strengthBuilder', start: Date.now(), blockStart: Date.now(), block: 1, log: [], days: 4 }; S.prefs.logMode = 'quick'; S.profile.weightKg = 80; S.profile.equip = []; delete S.profile.setup;
    S.profile.pain = []; delete S.profile.limitation; delete S.profile.limitationNone; S.profile.healthFlags = []; delete S.profile.pregnant; S.rehab = { active: null, history: [] }; S.profile.experience = 'some'; S.profile.trainingAge = 'regular'; S.profile.age = 30; S.trainLearn = { swaps: {}, lens: [] };`;

  /* 1. Baseline */
  const base = await withState(RESET);
  check('baseline: a session with knee-led lifts', base.ids.length >= 4 && base.hurts.knee.length > 0, base.ids.join());
  check('baseline: no "For your health" fold', !(await p.$('#condNote')));

  /* 2. An active knee rehab programme changes the gym session */
  const REHAB = `S.rehab = { active: { cond: 'pfp', startedAt: Date.now(), phase: 0, phaseStartedAt: Date.now(), acts: [], psfs: [], checkins: [], tests: [], kneeTests: [], notes: [] }, history: [] };`;
  const rehabOn = await withState(REHAB);
  check('active knee rehab: nothing in the session loads the knee', rehabOn.hurts.knee.length === 0, rehabOn.hurts.knee.join());
  check('…the lifts were swapped, not just dropped', rehabOn.ids.length >= base.ids.length - 1 && /sore/i.test(await all('#swapNote')), rehabOn.ids.join() + ' | ' + await all('#swapNote'));
  await shot('rehab-gym');

  /* 3. A paused programme holds the loaded session */
  await withState(`S.rehab.active.paused = { at: Date.now(), where: 'Session stopped', by: 'pain' };`);
  const note = await text('#readyNote');
  check('paused rehab: Training says there are no weights today', /paused/i.test(note) && /no weights/i.test(note), note);
  await shot('rehab-paused');

  /* 4. The sign-up answer (stored as the label "Knee", not the builder's key) is applied after sign-up */
  const lim = await withState(`S.rehab = { active: null, history: [] }; S.profile.limitation = { area: 'Knee', at: Date.now() };`);
  check('sign-up limit "Knee": nothing in the session loads the knee', lim.hurts.knee.length === 0 && lim.ids.length >= base.ids.length - 1, lim.hurts.knee.join());
  const none = await withState(`S.profile.limitationNone = true;`);
  check('…and "nothing to work around" leaves the plan alone', none.ids.join() === base.ids.join(), none.ids.join());

  /* 5. Declared blood pressure: moderate reps and one fold */
  const loadedLow = d => d.reps.filter(([, r, kind, eq]) => kind === 'gym' && !['Bodyweight', 'None', 'No equipment'].includes(eq) && parseInt(r, 10) < 8);
  const bp = await withState(`delete S.profile.limitation; delete S.profile.limitationNone; S.profile.healthFlags = ['bp'];`);
  check('blood pressure: no loaded set under 8 reps (the plan had some)', loadedLow(bp).length === 0 && loadedLow(base).length > 0, JSON.stringify(loadedLow(bp)) + ' base ' + JSON.stringify(loadedLow(base)));
  const fold = await all('#condNote');
  check('…one "For your health" fold: what changed, general information marked, "Not a diagnosis"', /For your health/.test(fold) && /8 reps or more/.test(fold) && /General information:/.test(fold) && /Not a diagnosis/.test(fold), fold);
  check('…the fold is closed until tapped', (await p.$('#condNote')) && !(await p.$eval('#condNote', d => d.open)));
  check('…no banned word on it', !/\b(accurate|validated|diagnose|treat|cure|risk)\b/i.test(fold.replace('Not a diagnosis', '')), fold);
  await shot('cond-fold');

  /* 6. A learned swap is applied with a way to stop it */
  const first = base.reps.find(r => r[2] === 'gym')[0];
  const alt = await p.evaluate(async from => { const P = await import('./js/personal.js'), { alternatives } = await import('./js/refresh.js'), { LIB } = await import('./js/library.js'); const today = window.__shred.dayItems().map(x => x[0]); return alternatives(from, LIB, { n: 12, exclude: today }).find(id => P.canDo(LIB, id, P.equipNow({}))) || null; }, first);
  const learned = await withState(`S.profile.healthFlags = []; S.trainLearn = { swaps: { ${JSON.stringify(first + '>' + alt)}: { days: ['a', 'b', 'c'] } }, lens: [] };`);
  check('a swap picked on three days is made for her', !!alt && learned.ids.includes(alt) && !learned.ids.includes(first), `${first} > ${alt}: ${learned.ids.join()}`);
  check('…it says why, and offers to stop', /you usually pick this/.test(await all('#swapNote')) && !!(await p.$('#learnedSwapStop')), await all('#swapNote'));
  if (await p.$('#learnedSwapStop')) { await p.$eval('#learnedSwapStop', e => e.click()); await p.waitForTimeout(500); }
  const after = await p.evaluate(() => window.__shred.dayItems().map(x => x[0]));
  check('…"Stop swapping" puts the plan\'s exercise back', after.includes(first) && !after.includes(alt), after.join());

  /* 7. The run plan reads the same things */
  const g = await p.evaluate(async () => { const { runAdjust } = await import('./js/run-guard.js'); return typeof runAdjust; });
  check('run guard module loads in the page', g === 'function');

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `train-guards-ui: ${fails} FAILED` : 'train-guards-ui: all pass'); process.exit(fails ? 1 : 0);
})();
