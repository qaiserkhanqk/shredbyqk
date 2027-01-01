// Posture, walking and landing findings on screen (QK, 30 Dec 2026: "Yes, add them"): one card on Home, the exercises in
// the workout, no exercise asked for twice in the daily posture routine, and Undo bringing it back there.
// Run: node tests/findings-to-plan-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };
(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.textContent || '', s);
  const seed = f => p.evaluate(`(${f})()`), open = async () => { await p.goto('https://shred.local/'); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  try {
    await open();
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await seed(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), at = Date.now() - 6e4;
      S.program = { id: 'strengthBuilder', start: Date.now(), blockStart: Date.now(), block: 1, log: [], days: 4 }; S.profile.age ||= 30;
      S.scans = [{ at, view: 'side', findings: ['Forward head posture'] }];
      S.posture = { at, views: {}, findings: ['Forward head posture'], routine: [['chinTuck', '2×10'], ['thoracicExt', '1×10'], ['deadBug', '2×8 each side']], physio: false, done: [] };
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await open();
    check('there is a workout plan to add to', await p.evaluate(() => !!window.__shred.S.program));
    const home = await text('#wlHome');
    check('Home: one card with what the photo showed and what was added', /We noticed your head sitting forward in your posture photo/.test(home) && /Chin Tuck/.test(home), home);
    check('…with Undo, and a re-check by repeating the photo', !!(await p.$('#wlHome [data-wl="undo"]')) && /repeat your posture photo/.test(home), home);
    check('the exercise is in the workout', /Chin Tuck/.test(await text('#todayList')), await text('#todayList'));
    const routine = await text('#homePosture');
    check('the daily posture routine does not ask for it again, and keeps the rest', !/Chin Tuck/.test(routine) && /Dead Bug/.test(routine), routine);
    await p.evaluate(() => window.__shred.tab('home')); await p.waitForTimeout(600);
    await p.click('#wlHome [data-wl="undo"]'); await p.waitForTimeout(700);
    check('Undo: out of the workout', !/Chin Tuck/.test(await text('#todayList')));
    check('Undo: back in the daily posture routine', /Chin Tuck/.test(await text('#homePosture')), await text('#homePosture'));
    // Pregnancy: moves on the back leave the routine and are never added (js/train-guard.js pregnancyOut).
    await seed(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.sex = 'f'; S.profile.pregnant = true; S.scans = [{ at: Date.now(), view: 'side', findings: ['Hips pushed forward (sway-back)'] }]; delete S.weakLinks; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await open();
    const preg = await p.evaluate(() => ({ items: (window.__shred.S.weakLinks?.active?.posture?.items || []).map(i => i.id), card: document.querySelector('#homePosture')?.textContent || '', day: document.querySelector('#todayList')?.textContent || '' }));
    check('pregnant: no Dead Bug or Glute Bridge from a posture photo', !preg.items.includes('deadBug') && !preg.items.includes('gluteBridge') && !/Dead Bug|Glute Bridge/.test(preg.card), JSON.stringify(preg));
    // Walking and landing, saved as the checks save them.
    await seed(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), at = Date.now(); S.profile.sex = 'm'; delete S.profile.pregnant; delete S.weakLinks; S.scans = []; delete S.posture;
      S.gaits = [{ at, mode: 'walk', view: 'front', findings: ['Hip drop on the left'], level: 'fair', angles: 'good', cadence: 110 }]; S.landings = [{ at, L: 14, R: 13, asym: 1, n: 3, level: 'good' }]; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await open();
    const act = await p.evaluate(() => Object.keys(window.__shred.S.weakLinks?.active || {}));
    check('landing reaches the plan, walking does not (1 Jan 2027: results only)', !act.includes('walking') && act.includes('landing'), act);
    const day = await text('#todayList'); check('…and the workout shows them', /Hip Abduction|Lateral Walk/.test(day), day);
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('run completed', false, e.message); }
  await b.close(); console.log(fails ? `${fails} FAILED` : 'findings-to-plan-ui: all pass'); process.exit(fails ? 1 : 0);
})();
