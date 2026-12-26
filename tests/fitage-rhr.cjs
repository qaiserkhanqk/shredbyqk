// Fitness Age resting heart rate in the real app (20 Dec 2026, pre-launch brief §3).
// Each scenario runs in its own browser context with its own fixture, and checks: the box, the saved heart rate and its
// source, and the Fitness Age, after calculating and again after a reload.
// Synthetic profile: male, 40, waist 100 cm, not active. 72 bpm → Fitness Age 57, 77 → 59, 68 → 55, 70 → 56.
// 26 Dec 2026, deliberate change (Longevity brief, section 02): the screen shows the age group and the estimate, never a
// whole-year age. All four figures are in the 50–59 group; the stored figure is still checked exactly.
// The rule (SCIENCE.md "Fitness Age" step 1): the lowest camera reading in the last 30 days, or a fresh one.
// Run: node tests/fitage-rhr.cjs   (optional: FA_SCENARIO=<name> runs one; FA_REPEAT=<n> repeats the whole set)
const { launch, fixClock, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0, checks = 0;
const check = (name, ok, detail = '') => { checks++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1';

(async () => {
  const b = await launch({ chromiumArgs: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } });
  const camPerm = b.browserType().name() === 'webkit' ? { permissions: ['camera', 'microphone'] } : {};
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  const newCtx = async seed => {
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block', ...camPerm });
    await fixClock(ctx, undefined, { dateOnly: true });
    await ctx.route('https://shred.local/**', serve);
    await ctx.addInitScript(() => { try { localStorage.setItem('qk_unfold', '1'); } catch {} });
    // The fixture is written once per tab, before the app's first script runs, so the app can never write over it
    // (the e2e race: a fixture written while the app was still starting could be replaced by the app's own save).
    // Reading times are given as "ms ago" and turned into times on the page's own clock here.
    if (seed) await ctx.addInitScript(([k, s]) => { if (!sessionStorage.getItem('fa-seeded')) { const S = JSON.parse(s); (S.vitals || []).forEach(v => { if (v.ago != null) { v.at = Date.now() - v.ago; delete v.ago; } }); localStorage.setItem(k, JSON.stringify(S)); sessionStorage.setItem('fa-seeded', '1'); } }, [KEY, seed]);
    return ctx;
  };

  // One signed-up member, copied into every scenario.
  const base = await newCtx(null), bp = await base.newPage();
  await bp.goto('https://shred.local/'); await finishSignUp(bp);
  const signed = await bp.evaluate(k => localStorage.getItem(k), KEY);
  await base.close();
  if (!signed) { console.log('FAIL sign-up left no saved state'); process.exit(1); }

  const DAY = 864e5;
  const hr = (bpm, daysAgo, source) => ({ daysAgo, kind: 'hr', bpm, source });
  const scenarios = [
    { name: 'camera 72 + newer tap 77', vitals: [hr(72, 1, 'camera'), hr(77, 0, 'taps')], box: '72', src: 'camera', fa: 57 },
    { name: 'camera 72 + newer tap 68', vitals: [hr(72, 1, 'camera'), hr(68, 0, 'taps')], box: '72', src: 'camera', fa: 57 },
    { name: 'reversed: tap 77, then camera 72', vitals: [hr(77, 2, 'taps'), hr(72, 0.5, 'camera')], box: '72', src: 'camera', fa: 57 },
    { name: 'reversed: tap 68, then camera 72', vitals: [hr(68, 2, 'taps'), hr(72, 0.5, 'camera')], box: '72', src: 'camera', fa: 57 },
    { name: 'several camera readings (80, 74, 72, 75)', vitals: [hr(80, 6, 'camera'), hr(74, 4, 'camera'), hr(72, 3, 'camera'), hr(75, 1, 'camera'), hr(66, 40, 'camera')], box: '72', src: 'camera', fa: 57 },
    { name: 'no camera reading (tap 77 only): client types 77', vitals: [hr(77, 0, 'taps')], box: '', type: '77', src: 'manual', fa: 59, reloadBox: '77' },
    { name: 'manual: camera 72, client corrects to 68', vitals: [hr(72, 1, 'camera'), hr(77, 0, 'taps')], box: '72', type: '68', src: 'manual', fa: 55, reloadBox: '68' },
    { name: 'delayed update: a newer tap reading and a late render while typing 68', vitals: [hr(72, 1, 'camera')], box: '72', type: '68', late: { bpm: 66, source: 'taps' }, src: 'manual', fa: 55, reloadBox: '68' },
    { name: 'delayed update: a lower camera reading arrives before typing', vitals: [hr(72, 1, 'camera')], box: '72', late: { bpm: 70, source: 'camera' }, lateBox: '70', src: 'camera', fa: 56 },
  ].filter(s => !process.env.FA_SCENARIO || s.name.includes(process.env.FA_SCENARIO));

  const runScenario = async sc => {
    const S0 = JSON.parse(signed);
    Object.assign(S0.profile ||= {}, { age: 40, sex: 'male' }); delete S0.profile.waistCm;
    S0.vitals = sc.vitals.map(v => ({ ago: Math.round(v.daysAgo * DAY), kind: v.kind, bpm: v.bpm, source: v.source }));
    S0.fitage = []; (S0.prefs ||= {}).hideFitnessAge = false;
    const ctx = await newCtx(JSON.stringify(S0)), p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://shred.local/'); await finishSignUp(p);
    const open = async () => {
      await p.evaluate(() => window.__shred.tab('longevity')); await p.waitForSelector('#lgBio [data-go=fitage]', { timeout: 15000 });
      await p.evaluate(() => window.__shred.tab('fitage')); await p.waitForSelector('#faRhr', { state: 'visible', timeout: 15000 });
    };
    await open();
    const stored = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).vitals.map(v => v.bpm + ':' + v.source).join(','), KEY);
    check(`${sc.name}: fixture present`, stored === S0.vitals.map(v => v.bpm + ':' + v.source).join(','), stored);
    check(`${sc.name}: box starts at ${sc.box || '(empty)'}`, (await p.inputValue('#faRhr')) === sc.box, await p.inputValue('#faRhr'));
    if (!sc.box) { // nothing to calculate with yet: no estimate is saved
      await p.fill('#faWaist', '100'); await p.click('#faAct input[value=neither]'); // 26 Dec 2026, deliberate: the shared activity question replaced Yes / Not yet
      await p.click('#faGo'); await p.waitForTimeout(150);
      check(`${sc.name}: empty box → nothing saved`, await p.evaluate(k => (JSON.parse(localStorage.getItem(k)).fitage || []).length === 0, KEY));
    }
    if (sc.late && !sc.type) {
      await p.evaluate(l => { window.__shred.S.vitals.push({ at: Date.now(), kind: 'hr', bpm: l.bpm, source: l.source }); }, sc.late);
      await open();
      check(`${sc.name}: re-render takes the new lowest camera reading`, (await p.inputValue('#faRhr')) === sc.lateBox, await p.inputValue('#faRhr'));
    }
    if (sc.type) {
      await p.fill('#faRhr', ''); await p.type('#faRhr', sc.type);
      if (sc.late) { // a store update and a late render while the client is typing
        await p.evaluate(l => { window.__shred.S.vitals.push({ at: Date.now(), kind: 'hr', bpm: l.bpm, source: l.source }); }, sc.late);
        await open();
        check(`${sc.name}: a late render keeps what the client typed`, (await p.inputValue('#faRhr')) === sc.type, await p.inputValue('#faRhr'));
      }
    }
    await p.fill('#faWaist', '100'); await p.click('#faAct input[value=neither]'); // 26 Dec 2026, deliberate: the shared activity question replaced Yes / Not yet
      await p.click('#faGo'); await p.waitForTimeout(200);
    const want = String(sc.type || sc.lateBox || sc.box);
    const saved = await p.evaluate(k => (JSON.parse(localStorage.getItem(k)).fitage || []).at(-1) || null, KEY);
    const shown = (await p.textContent('#faResult [data-fitband]').catch(() => '')).trim();
    check(`${sc.name}: saved ${want} bpm (${sc.src}), Fitness Age ${sc.fa}, shown 50–59`, saved && String(saved.rhr) === want && saved.rhrSource === sc.src && saved.fitnessAge === sc.fa && shown === '50–59', JSON.stringify(saved && { rhr: saved.rhr, rhrSource: saved.rhrSource, fitnessAge: saved.fitnessAge }) + ' shown ' + shown);
    check(`${sc.name}: no tap reading was stored as camera`, await p.evaluate(([k, n]) => JSON.parse(localStorage.getItem(k)).vitals.filter(v => v.source === 'camera').length === n, [KEY, S0.vitals.filter(v => v.source === 'camera').length + (sc.late?.source === 'camera' ? 1 : 0)]));
    await p.reload(); await finishSignUp(p); await open();
    const box2 = await p.inputValue('#faRhr'), shown2 = (await p.textContent('#faResult [data-fitband]').catch(() => '')).trim();
    check(`${sc.name}: after reload the box shows ${sc.reloadBox || want} and the 50–59 group`, box2 === (sc.reloadBox || want) && shown2 === '50–59', `box ${box2}, shown ${shown2}`);
    check(`${sc.name}: no page errors`, !errs.length, errs.join(' | '));
    await ctx.close();
  };

  // The Fitness Age measure button: when the camera finds no pulse and the client uses tap-along, the reading is
  // saved as a tap reading (it was saved as 'camera').
  const runTapButton = async () => {
    const S0 = JSON.parse(signed); Object.assign(S0.profile ||= {}, { age: 40, sex: 'male' }); S0.vitals = []; S0.fitage = [];
    const ctx = await newCtx(JSON.stringify(S0)), p = await ctx.newPage();
    await p.goto('https://shred.local/'); await finishSignUp(p);
    await p.evaluate(() => window.__shred.tab('fitage')); await p.waitForSelector('#faRhrBtn', { state: 'visible', timeout: 15000 });
    await p.click('#faRhrBtn');
    await p.waitForSelector('#mTap:not([hidden])', { timeout: 30000 }).catch(() => {});
    await p.click('#mTap');
    for (let i = 0; i < 12; i++) { await p.click('#tpArea'); await p.waitForTimeout(750); }
    await p.waitForSelector('#tpDone:not([hidden])', { timeout: 20000 }).catch(() => {});
    const tapBpm = parseInt(await p.textContent('#tpCount'));
    await p.click('#tpDone'); await p.waitForTimeout(200);
    const last = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).vitals.at(-1) || null, KEY);
    check('measure button, tap-along: saved as a tap reading, not camera', last && last.source === 'taps' && Math.round(last.bpm) === tapBpm, JSON.stringify(last));
    check('measure button, tap-along: the fresh reading fills the box', (await p.inputValue('#faRhr')) === String(tapBpm), await p.inputValue('#faRhr'));
    await p.fill('#faWaist', '100'); await p.click('#faAct input[value=neither]'); // 26 Dec 2026, deliberate: the shared activity question replaced Yes / Not yet
      await p.click('#faGo'); await p.waitForTimeout(200);
    const saved = await p.evaluate(k => (JSON.parse(localStorage.getItem(k)).fitage || []).at(-1) || null, KEY);
    check('measure button, tap-along: the estimate records the tap source', saved && saved.rhr === tapBpm && saved.rhrSource === 'taps', JSON.stringify(saved && { rhr: saved.rhr, rhrSource: saved.rhrSource }));
    await ctx.close();
  };

  const reps = Math.max(1, +process.env.FA_REPEAT || 1);
  for (let r = 0; r < reps; r++) {
    for (const sc of scenarios) await runScenario(sc).catch(e => check(`${sc.name}: ran`, false, e.message.split('\n')[0]));
    if (!process.env.FA_SCENARIO || 'tap button'.includes(process.env.FA_SCENARIO)) await runTapButton().catch(e => check('measure button: ran', false, e.message.split('\n')[0]));
  }
  await b.close();
  console.log(`\n${checks - fails} / ${checks} passed`);
  process.exit(fails ? 1 : 0);
})();
