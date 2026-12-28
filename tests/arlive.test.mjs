// ARKit live 3D tracking (js/arlive.js, js/tracker-table.js) on synthetic skeletons: joint mapping into the coach's 33
// landmarks, 2D and 3D angle maths (squats at known knee angles), the real rep engine fed from ARKit joints, the
// tracker table and device rules, fallback timing, leg length and the comparison log.
// Run: node tests/arlive.test.mjs
import { pickTracker, toLandmarks, angles2d, angles3d, SLOTS, fallbackReason, LOST_MS, NOBODY_MS, legLength, legScale, validLegs,
  metresPerPixel, CompareLog, saveCompare, COMPARE_KEY, ArSession, FALLBACK_LINE } from '../js/arlive.js';
import { TRACKER_TABLE, tableEntry } from '../js/tracker-table.js';
import { RepEngine } from '../js/exercises.js';
import { exFor } from '../js/library.js';
import { readFileSync } from 'node:fs';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const rad = d => d * Math.PI / 180, near = (a, b, tol = 0.6) => a != null && Math.abs(a - b) <= tol;

/**
 * A side-on person (left side to the camera) in ARKit camera space (metres; x right, y up, z towards the viewer),
 * knee bent to `knee` degrees (included angle). The body's plane is parallel to the picture, so the projected 2D angle
 * equals the 3D one. Left joints 3.0 m away, right joints 3.25 m (the far side, partly hidden).
 */
function arFrame(knee, { t = 0, W = 390, H = 700, F = 520, untrackedRight = true } = {}) {
  const bend = (180 - knee) / 90, s = rad(Math.min(30, 25 * bend)), shin = 0.42, thigh = 0.44, torso = 0.5;
  const A = { x: 0, y: 0.08 };
  const K = { x: A.x + shin * Math.sin(s), y: A.y + shin * Math.cos(s) };
  const ta = Math.atan2(-Math.cos(s), -Math.sin(s)) - rad(knee); // knee→hip: knee→ankle turned by the knee angle
  const Hh = { x: K.x + thigh * Math.cos(ta), y: K.y + thigh * Math.sin(ta) };
  const lean = rad(Math.min(45, 40 * bend));
  const Sh = { x: Hh.x + torso * Math.sin(lean), y: Hh.y + torso * Math.cos(lean) };
  const El = { x: Sh.x + 0.1, y: Sh.y - 0.25 }, Wr = { x: Sh.x + 0.2, y: Sh.y - 0.1 }, Hd = { x: Sh.x + 0.05, y: Sh.y + 0.25 }, To = { x: A.x + 0.15, y: 0 };
  const j = {}, p = {}, tr = {};
  const put = (name, q, z, trk = true) => { j[name] = [q.x, q.y, z]; p[name] = [(W / 2 + F * q.x / -z) / W, (H / 2 - F * (q.y - 0.9) / -z) / H]; tr[name] = trk; };
  for (const [side, z, trk] of [['l', -3, true], ['r', -3.25, !untrackedRight]]) {
    put(side + 'Shoulder', Sh, z, trk); put(side + 'Elbow', El, z, trk); put(side + 'Wrist', Wr, z, trk);
    put(side + 'Hip', Hh, z, trk); put(side + 'Knee', K, z, trk); put(side + 'Ankle', A, z, trk); put(side + 'Toe', To, z, trk);
  }
  put('hips', Hh, -3.125); put('spine', { x: (Hh.x + Sh.x) / 2, y: (Hh.y + Sh.y) / 2 }, -3.125); put('neck', Sh, -3.125); put('head', Hd, -3.125);
  return { t, j, p, tr };
}

// 1. Joint mapping
{
  const f = arFrame(90), px = toLandmarks(f, 390, 700);
  check('33 landmarks, all numbers', px.length === 33 && px.every(q => Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.v)));
  check('left knee → slot 25, right knee → 26', near(px[25].x, f.p.lKnee[0] * 390, 1e-6) && near(px[26].y, f.p.rKnee[1] * 700, 1e-6));
  check('wrist fills the hand points, ankle the heel, head the face', px[17].x === px[15].x && px[29].y === px[27].y && px[0].x === px[7].x);
  check('tracked joints visible, untracked far side low visibility', px[25].v > 0.9 && px[26].v < 0.5);
  check('every BlazePose slot used by the coach is mapped', [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32].every(i => Object.values(SLOTS).some(s => s.includes(i))));
  check('world: hips at the origin, y down, metres', near(px.world[23].x, 0, 1e-6) && px.world[25].y > 0 && near(Math.hypot(px.world[25].x - px.world[23].x, px.world[25].y - px.world[23].y), 0.44, 1e-3));
  check('world: the near side is nearer the camera (smaller z), as in MediaPipe', px.world[25].z < px.world[26].z);
  check('marked as ARKit, with 3D angles attached', px.arkit === true && near(px.a3.kneeL, 90));
  const missing = toLandmarks({ t: 0, j: { hips: [0, 0, -3] }, p: { hips: [0.5, 0.5] }, tr: {} }, 100, 100);
  check('joints ARKit didn\'t send: invisible placeholders, no NaN', missing.every(q => q.v === 0 && Number.isFinite(q.x)));
}

// 2. Angle maths on known squats
for (const k of [175, 140, 110, 90, 70]) {
  const f = arFrame(k), px = toLandmarks(f, 390, 700), a2 = angles2d(px), a3 = angles3d(f.j);
  check(`squat at ${k}°: 3D knee angle ${a3.kneeL}°, projected 2D ${a2.kneeL}°`, near(a3.kneeL, k) && near(a2.kneeL, k) && near(a3.kneeR, k));
}
{
  // Same knee, body turned 40° away from side-on: the 3D angle stays, the projected 2D one doesn't (why 3D helps).
  const f = arFrame(90), turn = rad(40), hz = -3.125;
  for (const [n, q] of Object.entries(f.j)) { const x = q[0], z = q[2] - hz; f.j[n] = [x * Math.cos(turn), q[1], hz + x * Math.sin(turn) + z]; }
  check('turned body: 3D knee angle unchanged', near(angles3d(f.j).kneeL, 90, 0.6));
}

// 3. The real rep engine, fed from ARKit joints (goblet squat, side-on): 3 reps to 85° count, 3 to 120° don't.
function runSet(bottoms) {
  const ex = exFor('gobletSquat'), eng = new RepEngine(ex, 'side', null), events = []; let t = 0;
  const feed = k => { const px = toLandmarks(arFrame(k, { t }), 390, 700); events.push(...eng.update({ ...ex.metrics(px, eng.view, eng.lockedSide()), unsure: false }, t)); t += 1000 / 30; };
  for (let i = 0; i < 30; i++) feed(178);
  for (const b of bottoms) {
    for (let f = 0; f <= 45; f++) feed(178 + (b - 178) * f / 45);
    for (let f = 0; f < 6; f++) feed(b);
    for (let f = 0; f <= 30; f++) feed(b + (178 - b) * f / 30);
    for (let f = 0; f < 15; f++) feed(178);
  }
  return { reps: events.filter(e => e.type === 'rep').length, notDeep: events.filter(e => e.notDeep).length };
}
{ const r = runSet([85, 85, 85]); check('rep engine on ARKit joints: 3 deep squats → 3 reps', r.reps === 3, JSON.stringify(r)); }
{ const r = runSet([120, 120, 120]); check('rep engine on ARKit joints: 3 shallow squats → 0 reps, told "not deep"', r.reps === 0 && r.notDeep >= 1, JSON.stringify(r)); }

// 4. Tracker table and pick rules
const yes = { supported: true, thermal: 'nominal' };
const ex = id => ({ ...exFor(id), id });
check('table: squat → 3D', pickTracker({ mode: 'form', ex: ex('gobletSquat'), support: yes }).tracker === 'arkit');
check('table: glute bridge / hip thrust (floor) → standard', pickTracker({ mode: 'form', ex: { id: 'x', patternKey: 'hipThrust', name: 'Glute bridge' }, support: yes }).tracker === 'standard');
check('table: standing overhead press → 3D; seated press → standard',
  pickTracker({ mode: 'form', ex: { id: 'ohp', patternKey: 'press', name: 'Overhead press' }, support: yes }).tracker === 'arkit' &&
  pickTracker({ mode: 'form', ex: { id: 'sp', patternKey: 'press', name: 'Seated dumbbell press' }, support: yes }).tracker === 'standard');
check('table: jump, sprint, combine CMJ → 3D', ['jump', 'sprint', 'c_cmj', 'c_chk_lunge'].every(m => pickTracker({ mode: m, support: yes }).tracker === 'arkit'));
check('table: cone-tap sprints and Nordic stay standard', ['c_fly10', 'c_s505', 'c_nordic'].every(m => pickTracker({ mode: m, support: yes }).tracker === 'standard'));
check('table: wrist / ankle / shoulder rotation range tests → standard', ['wristFlexion', 'ankleDorsiflexion', 'shoulderER', 'kneeFlexion'].every(r => pickTracker({ mode: 'rom', romId: r, support: yes }).tracker === 'standard'));
check('table: hop range test → 3D', pickTracker({ mode: 'rom', romId: 'hop', support: yes }).tracker === 'arkit');
check('table: 3D Lab → 3D; skin → standard', tableEntry({ screen: 'lab3d' }) === 'arkit' && pickTracker({ screen: 'skin', support: yes }).tracker === 'standard');
check('table: unknown screen → standard', tableEntry({ mode: 'whatever' }) === 'standard' && pickTracker({ mode: 'form', ex: null, support: yes }).tracker === 'standard');
check('table: every value is arkit, arkit-standing or standard', Object.values(TRACKER_TABLE).every(v => ['arkit', 'arkit-standing', 'standard'].includes(v)));
const sq = { mode: 'form', ex: ex('gobletSquat') };
check('rule: Settings "Use standard tracking" wins', pickTracker({ ...sq, support: yes, prefs: { standardTracking: true } }).reason === 'setting');
check('rule: phone without ARKit body tracking → standard', pickTracker({ ...sq, support: { supported: false } }).reason === 'unsupported' && pickTracker({ ...sq, support: null }).tracker === 'standard');
check('rule: front camera → standard', pickTracker({ ...sq, support: yes, facing: 'user' }).reason === 'front-camera');
check('rule: uploaded file or demo → standard', pickTracker({ ...sq, support: yes, source: 'file' }).tracker === 'standard' && pickTracker({ ...sq, support: yes, source: 'demo' }).tracker === 'standard');
check('rule: hot phone → standard', pickTracker({ ...sq, support: { supported: true, thermal: 'serious' } }).reason === 'hot');

// 5. Fallback timing
const st = (o = {}) => ({ startedAt: 0, lastFrameAt: null, failed: false, thermal: 'nominal', hidden: false, ...o });
check('no body yet: wait, then give up after 8 s', fallbackReason(st(), NOBODY_MS - 1) === null && fallbackReason(st(), NOBODY_MS + 1) === 'nobody');
check('body lost for ≤1 s: keep ARKit; >1 s: fall back', fallbackReason(st({ lastFrameAt: 5000 }), 5000 + LOST_MS) === null && fallbackReason(st({ lastFrameAt: 5000 }), 5000 + LOST_MS + 1) === 'lost');
check('session error → fall back at once', fallbackReason(st({ failed: true, lastFrameAt: 1 }), 2) === 'failed');
check('phone serious or critical → fall back; fair → keep', fallbackReason(st({ thermal: 'serious', lastFrameAt: 1 }), 2) === 'hot' && fallbackReason(st({ thermal: 'critical', lastFrameAt: 1 }), 2) === 'hot' && fallbackReason(st({ thermal: 'fair', lastFrameAt: 1 }), 2) === null);
check('app in the background: not "lost"', fallbackReason(st({ lastFrameAt: 0, hidden: true }), 60000) === null);
check('each fallback has one short line', Object.values(FALLBACK_LINE).every(l => l.length < 70 && /standard tracking/.test(l)));
{
  // The session object: native frames re-timed to the page clock, frame spacing kept; lost → fallback after 1 s.
  let now = 10000; const fake = { addListener: async () => ({ remove: async () => {} }), start: async () => ({ started: true }), stop: async () => {}, setRect: async () => {} };
  const s = new ArSession(fake, () => now); await s.start({ x: 0, y: 0, width: 1, height: 1 });
  s.push({ t: 500000, j: {}, p: {} }); const a = s.take(); now += 33; s.push({ t: 500033.3, j: {}, p: {} }); const b = s.take();
  check('session: native time mapped to the page clock, spacing kept', near(a.t, 10000, 1e-6) && near(b.t - a.t, 33.3, 1e-6) && s.take() === null);
  now += 900; check('session: 0.9 s without a body → still ARKit', s.fallbackReason() === null);
  now += 200; check('session: 1.1 s without a body → fallback "lost"', s.fallbackReason() === 'lost');
  s.state({ thermal: 'serious' }); check('session: thermal state logged and acted on', s.thermalLog.length === 1 && s.fallbackReason() === 'hot');
}

// 6. Leg length
{
  const f = arFrame(178);
  check('leg length from joints ≈ thigh + shank', near(legLength(f.j), 0.86, 0.01), legLength(f.j)?.toFixed(3));
  check('stored LiDAR legs scale a too-small skeleton', near(legScale({ thigh: 0.48, shank: 0.46 }, f.j), 0.94 / 0.86, 0.01));
  check('scale is clamped to a modest correction', legScale({ thigh: 2, shank: 2 }, f.j) === 1.25 && legScale(null, f.j) === 1);
  check('only LiDAR, plausible measurements are kept', validLegs({ lidar: true, thigh: 0.44, shank: 0.42 }) && !validLegs({ lidar: false, thigh: 0.44, shank: 0.42 }) && !validLegs({ lidar: true, thigh: 0.9, shank: 0.42 }));
  const px = toLandmarks(f, 390, 700), mpp = metresPerPixel(px, f.j, { thigh: 0.44, shank: 0.42 });
  check('metres per pixel from the leg (side-on) = distance ÷ focal length', near(mpp, 3 / 520, 0.0002), mpp?.toFixed(5));
}

// 7. Comparison log
{
  const log = new CompareLog({ mode: 'form' });
  for (let i = 0; i < 10; i++) { const f = arFrame(150 - i * 5); log.pushAr(i * 33, toLandmarks(f, 390, 700)); }
  for (let i = 0; i < 4; i++) { const f = arFrame(150 - i * 10 + 2); log.pushStd(i * 66 + 5, toLandmarks(f, 390, 700)); }
  const j = log.toJSON();
  check('comparison: each standard reading paired with the nearest ARKit one', j.pairs.length === 4 && j.pairs.every(p => Math.abs(p.dt) <= 33));
  check('comparison: mean difference per angle, no verdict', near(j.summary.diff.kneeL.meanAbsDiff, 2, 0.6) && !('accurate' in j.summary));
  const mem = new Map(), storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  for (let i = 0; i < 7; i++) saveCompare(log, storage);
  check('comparison: last 5 sets kept on the phone', JSON.parse(mem.get(COMPARE_KEY)).length === 5);
}

// 8. Wiring: the native plugin is registered and in the Xcode project; the new files are in the offline list.
{
  const mvc = readFileSync(new URL('../ios/App/App/MainViewController.swift', import.meta.url), 'utf8');
  const pbx = readFileSync(new URL('../ios/App/App.xcodeproj/project.pbxproj', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  check('plugin registered', /registerPluginInstance\(ARBodyLivePlugin\(\)\)/.test(mvc));
  check('plugin compiled in the app target', (pbx.match(/ARBodyLivePlugin\.swift in Sources/g) || []).length === 2);
  check('sw.js lists js/arlive.js and js/tracker-table.js', sw.includes("'js/arlive.js'") && sw.includes("'js/tracker-table.js'"));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const added = [...html.matchAll(/id="(pStdTrack|trackCompare)"[^<]*/g)].map(m => m[0]).join(' ') + Object.values(FALLBACK_LINE).join(' ');
  check('settings switch and testing switch present', /Use standard tracking/.test(html) && /Compare 3D and standard tracking/.test(html));
  check('no accuracy claims in the new UI text', added.length > 100 && !/accura|validat|diagnos|treat|cure/i.test(added));
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
