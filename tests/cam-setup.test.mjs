// Set-up check before a camera test (js/cam-setup.js). Run: node tests/cam-setup.test.mjs
import { setupIssue, SetupGate, SETUP, SAY, levelCap, phoneMoved, lightBehind, wantsSetup } from '../js/cam-setup.js';
import { canDrive } from '../js/measure-quality.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); if (!ok) fails++; };
const W = 720, H = 1280;
/** A standing person: centre x, top of head y, height in px, tilt in degrees. */
function person({ x = 360, top = 200, tall = 900, tilt = 0, wide = 90, v = 0.95 } = {}) {
  const px = Array.from({ length: 33 }, () => ({ x, y: top, v })), foot = top + tall, r = tilt * Math.PI / 180;
  const put = (i, dx, k) => { const y = tall * (1 - k); px[i] = { x: x + dx * Math.cos(r) + y * Math.sin(r), y: foot - y * Math.cos(r) + dx * Math.sin(r), v }; };
  [[0, 0, 0.05], [11, -wide, 0.18], [12, wide, 0.18], [13, -wide, 0.34], [14, wide, 0.34], [23, -wide * .7, 0.5], [24, wide * .7, 0.5], [25, -wide * .7, 0.73], [26, wide * .7, 0.73], [27, -wide * .7, 0.95], [28, wide * .7, 0.95], [29, -wide * .7, 0.97], [30, wide * .7, 0.97], [31, -wide * .7, 0.98], [32, wide * .7, 0.98]].forEach(a => put(...a));
  return px;
}
const at = o => setupIssue({ w: W, h: H, px: person(), view: 'front', seenView: 'front', ...o });
check('a good set-up has nothing to fix', at({}) === null);
check('nobody in the picture', at({ px: null }) === 'nobody');
check('dark room comes first', at({ light: 'dark', px: null }) === 'dark');
check('phone moving', at({ moved: true }) === 'move');
check('wrong view: side wanted', at({ view: 'side' }) === 'side');
check('wrong view: front wanted', at({ seenView: 'side' }) === 'front');
check('feet cut off', at({ px: person({ top: 400 }) }) === 'back');
check('at the edge', at({ px: person({ x: 60 }) }) === 'middle');
check('far away', at({ px: person({ tall: 330, top: 500, wide: 35 }) }) === 'close');
check('leaning phone', at({ px: person({ tilt: 18 }) }) === 'lean' && at({ px: person({ tilt: 6 }) }) === null);
check('the wrong side is named as that', at({ view: 'side', seenView: 'side', wrongSide: true }) === 'other');
{ const px = person(); px[25].v = 0.3; check('an unclear knee is asked for only when the test uses it', at({ px }) === 'joints' && at({ px, joints: [11, 12, 13, 14] }) === null); }
check('light behind matters only when it hides joints', at({ behind: true }) === null && at({ behind: true, px: person({ v: 0.4 }) }) === 'behind');
check('a lying test is not told to stand the phone up', setupIssue({ w: W, h: H, px: person({ tilt: 85, x: 100, top: 100, tall: 500 }), joints: [11], standing: false }) !== 'lean');
{ const g = new SetupGate(); let r; for (let t = 0; t <= 800; t += 50) r = g.push(null, t); check('not ready before the hold time', !r.ready); for (let t = 850; t <= 1000; t += 50) r = g.push(null, t); check('ready after it', r.ready && r.say === SAY.ok); }
{ const g = new SetupGate(); let r; for (let t = 0; t <= 3000; t += 50) r = g.push(t === 1000 || t === 1050 ? 'back' : 'side', t); check('one wrong frame does not change the words', r.issue === 'side'); }
{ const g = new SetupGate(); let r; for (let t = 0; t < SETUP.stuckMs; t += 100) r = g.push('joints', t); check('no way past at first', !r.stuck); r = g.push('joints', SETUP.stuckMs + 10); check('then a way past, never "ready"', r.stuck && !r.ready); }
{ const g = new SetupGate(); g.push(null, 0); g.push('back', 700); const r = g.push(null, 1000); check('a slip restarts the hold', !r.ready); }
check('started anyway: a guide, never changes a plan', levelCap({ level: 'good', reasons: [] }, true).level === 'fair' && !canDrive(levelCap({ level: 'good' }, true)));
check('started anyway: poor stays poor; not skipped stays as it was', levelCap({ level: 'poor' }, true).level === 'poor' && levelCap({ level: 'good' }, false).level === 'good');
{ const w = 32, a = new Float32Array(32 * 18).fill(100), b = a.map((v, i) => v + (i % 2 ? 40 : 0)), c = a.map((v, i) => (i % 32 > 9 && i % 32 < 22 ? 200 : v));
  check('phone moved: the whole room changes; a moving person does not count', phoneMoved(a, b, w) && !phoneMoved(a, c, w));
  const back = a.map((v, i) => (i % 32 < 8 || i % 32 >= 24 ? 230 : 60)); check('light behind', lightBehind(back, w) && !lightBehind(a, w)); }
check('walking, sprint and uploads skip it; jumps and range tests have it', !wantsSetup('gait') && !wantsSetup('jump', { source: 'file' }) && !wantsSetup('c_x', { moving: true }) && wantsSetup('jump') && wantsSetup('rom'));
{ // "Start anyway" is never stored, in any test. The Combine is run for real with a stub test that writes a result.
  const U = await import('../js/combine/ui.js'), S = { profile: {}, jumps: [{ at: 1, cm: 30 }], combine: { results: { nordic: { value: 40 } }, checks: {}, history: {} } };
  globalThis.document ??= { querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, getElementById: () => null };
  const el = new Proxy(() => el, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : el), set: () => true, apply: () => el });
  try { U.initCombine({ S, $: () => el, persist() {}, lib: {}, toast() {}, esc: x => x }); } catch (e) { console.log('init', e.message); }
  const write = () => { S.combine.results.nordic = { value: 90 }; S.jumps.push({ at: 2, cm: 50 }); return { ok: true, say: 'x', html: 'y' }; };
  let out = null; try { out = U.finishCombineTrial('c_nordic', [], { score: 79, uncapped: {} }, {}, write); } catch (e) { out = { err: e.message }; }
  check('Combine: a guide leaves the earlier result and the jump list as they were', S.combine.results.nordic.value === 40 && S.jumps.length === 1 && /Guide only/.test(out?.html || ''), JSON.stringify(out));
  const { readFileSync } = await import('node:fs'), app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), fin = app.slice(app.indexOf('function finishTest()'), app.indexOf('/** A check\'s findings go through'));
  check('other tests: skipped counts as "not for keeping", and every store asks that', /setupSkipped\).*demo = true/.test(fin) && !/^\s*(S\.\w+\.push|addJump\()/m.test(fin) && ['S.gaits.push', 'addJump(S', '(S[key] ||= []).push', 'S.knees.push'].every(x => fin.split('\n').filter(l => l.includes(x)).every(l => l.slice(0, l.indexOf(x)).includes('if (!demo)')))); }
{ const { rangeOfTries } = await import('../js/measure-quality.js'); const f = r => rangeOfTries(r);
  check('three tries show as a range, never as one figure', /12[\s\S]*18/.test(String(f({ value: 15, trials: [12, 15, 18] }) || '')), String(f({ value: 15, trials: [12, 15, 18] })));
  check('nothing read gives no range', !/NaN/.test(String(f({ value: NaN, trials: [NaN, NaN] })))); }
check('every line is short', Object.values(SAY).every(s => s.length <= 45));
check('no banned words', !Object.values(SAY).some(s => /accura|validat|diagnos/i.test(s)));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
