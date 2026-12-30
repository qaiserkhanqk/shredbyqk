// Hold to compare through a whole set (audit brief of 28 Dec 2026, part 4). Reproduced before the fix: an 80 s set kept
// by the app's own buffer showed the bones at 81 of 161 pauses (first miss 20.5 s), and never on the last kept picture.
// The body is made up (tests/fixtures/live-body.mjs); nothing here is a measurement. Run: node tests/audit28-hold-compare.test.mjs
import { readFileSync } from 'node:fs';
import { film, MOVES } from './fixtures/live-body.mjs';
import { pushPose, newPoseBuffer, POSE_KEEP } from '../js/move-contract.js';
import { pointsAt, frameAt, createCompare } from '../js/live-skeleton-replay.js';
let n = 0, fails = 0; const check = (name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, JSON.stringify(extra)); } };
const warn = console.warn; console.warn = () => {};
const manifest = JSON.parse(readFileSync(new URL('../models/skeleton/manifest.json', import.meta.url), 'utf8')), CAM = { w: 720, h: 1280 };
const set = (secs, { move = MOVES.squat, step = 67, cam = CAM, skip = () => false, world = true } = {}) => { const buf = newPoseBuffer(); for (let t = 0; t <= secs * 1000; t += step) { if (skip(t)) continue; const p = film(move(t / 1000, { yaw: 45 }), typeof cam === 'function' ? cam(t) : cam); if (!world) delete p.world; pushPose(buf, p, t); } return buf; };
const pauses = (F, every = 500) => { const end = F.at(-1).t, r = { ok: 0, all: 0, miss: [] }; for (let t = 0; t <= end; t += every) { r.all++; pointsAt(F, t) ? r.ok++ : r.miss.push(t); } return r; };

/* the reported case, and short and long sets around it */
for (const s of [10, 20, 60, 80, 120, 138]) { const b = set(s), r = pauses(b.frames, 370);
  check(`${s} s set: every pause has its points`, r.ok === r.all, { ...r, miss: r.miss.slice(0, 5) });
  check(`${s} s set: the last kept picture has its points`, !!pointsAt(b.frames, b.frames.at(-1).t));
  check(`${s} s set: the memory limit is unchanged`, b.frames.length <= POSE_KEEP.maxFrames && POSE_KEEP.maxFrames === 900 && POSE_KEEP.head === 300 && POSE_KEEP.thinMs === 190 && POSE_KEEP.thinMaxMs === 225); }
{ const b = set(80), truth = t => film(MOVES.squat(t / 1000, { yaw: 45 }), CAM), trunk = p => Math.hypot((p[11].x + p[12].x - p[23].x - p[24].x) / 2, (p[11].y + p[12].y - p[23].y - p[24].y) / 2);
  let worst = 0; for (let t = 21000; t < 79000; t += 333) { const a = pointsAt(b.frames, t), q = truth(t); if (a) for (const i of [11, 12, 23, 24, 25, 26, 27, 28]) worst = Math.max(worst, Math.hypot(a.px[i].x - q[i].x, a.px[i].y - q[i].y) / trunk(q)); }
  check('in the thinned stretch the points stay on the picture (within 7% of the trunk)', worst < 0.07, worst);
  const last = b.frames.at(-1).t; let drawn = 0, all = 0; for (let t = 1000; t < last; t += 4100) { all++; if (frameAt(manifest, b.frames, t, CAM)) drawn++; }
  check('the bones are really drawn, early and late', drawn === all, [drawn, all]); check('and on the last kept picture', !!frameAt(manifest, b.frames, last, CAM)); }
{ const b = set(80, { move: MOVES.run }), truth = t => film(MOVES.run(t / 1000, { yaw: 45 }), CAM); let worst = 0, shown = 0;
  for (let t = 21000; t < 79000; t += 333) { const a = pointsAt(b.frames, t), q = truth(t), tr = Math.hypot(q[11].x - q[23].x, q[11].y - q[23].y); if (!a) continue; shown++; for (const i of [25, 26, 27, 28]) worst = Math.max(worst, Math.hypot(a.px[i].x - q[i].x, a.px[i].y - q[i].y) / tr); }
  check('too quick to blend in the thinned stretch: left out, not drawn in the wrong place', worst < 0.12, { worst, shown }); }

{ const b = set(10), e = b.frames.at(-1).t; check('the recording ends a moment after the last kept picture: still shown when the body is slow there', !!pointsAt(b.frames, e + 50)); const r = set(10, { move: MOVES.run }).frames; check('and left out when it is moving fast', !pointsAt(r, r.at(-1).t + 60)); }

/* Independent review, 29 Dec 2026: a landing between two kept moments was drawn 39% of the trunk off the body. */
for (const [name, move] of Object.entries(MOVES)) for (const yaw of [0, 45, 90]) for (const sp of [1, 1.5]) {
  const b = newPoseBuffer(), truth = t => film(move(t / 1000 * sp, { yaw }), CAM); for (let t = 0; t <= 80000; t += 67) pushPose(b, truth(t), t);
  const off = (from, to) => { const r = { worst: 0, shown: 0, all: 0 }; for (let t = from; t < to; t += 41) { r.all++; const a = pointsAt(b.frames, t); if (!a) continue; r.shown++; const q = truth(t), tr = Math.hypot((q[11].x + q[12].x - q[23].x - q[24].x) / 2, (q[11].y + q[12].y - q[23].y - q[24].y) / 2); for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) r.worst = Math.max(r.worst, Math.hypot(a.px[i].x - q[i].x, a.px[i].y - q[i].y) / tr); } return r; };
  // The limit is not a guess: thinning may add nothing to what two neighbouring camera frames already miss by in the first
  // 20 s, which are never thinned. Below 12% (this file's limit for running) counts as on the body either way.
  const first = off(500, 19500), thin = off(20500, b.frames.findLast(f => f.every).t);
  if (process.env.SHOW) console.log(name, yaw, sp, first.worst.toFixed(3), thin.worst.toFixed(3), `${thin.shown}/${thin.all}`);
  check(`${name}, seen from ${yaw}, speed ${sp}: thinning never draws it further off the body`, thin.worst <= Math.max(0.12, first.worst), [first.worst, thin.worst]); }

/* real holes are still holes */
{ const px = [...Array(33)].map((_, i) => ({ x: i, y: i, visibility: 1 })), F = [0, 67, 134, 334, 401].map(t => ({ t, px }));
  check('an unmarked 200 ms hole is not filled', !pointsAt(F, 234)); check('the kept pictures on each side of it are shown', !!pointsAt(F, 134) && !!pointsAt(F, 334));
  check('nothing before the first or well after the last picture', !pointsAt(F, -100) && !pointsAt(F, 401 + 100)); check('empty list', pointsAt([], 0) === null);
  const G = F.map((f, i) => (i === 3 ? { ...f, every: 190 } : f)); check('a hole left by thinning is blended', !!pointsAt(G, 234));
  check('never across a dropped stretch, thinned or not', !pointsAt(G.map((f, i) => (i === 3 ? { ...f, gapBefore: true } : f)), 234));
  check('a thinned mark does not excuse a longer hole', !pointsAt([{ t: 0, px }, { t: 300, px, every: 190 }], 150)); }
{ const b = set(200), g = b.frames.findIndex(f => f.gapBefore); check('a very long set still has its explicit gap, and nothing is drawn in it', g > 0 && !pointsAt(b.frames, (b.frames[g - 1].t + b.frames[g].t) / 2), g); }
{ const b = set(80, { skip: t => t > 40000 && t < 42000 }); check('a pause of the camera in a long set is not filled', !pointsAt(b.frames, 41000)); }
{ const b = set(80, { cam: t => (t > 50000 && t < 53000 ? { ...CAM, vis: Object.fromEntries([...Array(33)].map((_, i) => [i, 0.1])) } : CAM) }); check('a hidden body is not drawn', !frameAt(manifest, b.frames, 51500, CAM)); check('and is drawn again later', !!frameAt(manifest, b.frames, 60000, CAM)); }
{ const b = set(80, { world: false }); check('no depth: nothing is drawn', !frameAt(manifest, b.frames, 30000, CAM)); }
{ const b = set(4, { move: (k, o) => MOVES.squat(0, o), cam: { ...CAM, noise: 0.4 } }); check('someone standing almost still is drawn too', !!frameAt(manifest, b.frames, 3000, CAM) && !!frameAt(manifest, b.frames, b.frames.at(-1).t, CAM)); }

/* the button: hold, tap, keyboard, screen reader */
const el = () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }), style: {}, on: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(k, g) { this.on[k] = g; }, removeEventListener(k) { delete this.on[k]; }, remove() { this.gone = true; } });
const long = set(80).frames;
function stage(o = {}) { const cv = el(), video = { ...el(), on: {}, ownerDocument: { createElement: () => cv }, after() {}, pause() { this.paused = true; }, currentTime: 50.2, offsetWidth: 300, offsetHeight: 533, offsetLeft: 0, offsetTop: 0 }, b = el(), note = {};
  const c = createCompare({ video, button: b, note, frames: long, rec: { t0: 0, ...CAM }, unclear: 'no', load: async () => ({ manifest, glb: {} }), make: () => ({ draw() {}, destroy() {} }), ...o });
  let clock = 0; const fire = (k, after = 0, e = {}) => { clock += after; return b.on[k]?.({ timeStamp: clock, preventDefault() {}, type: k, ...e }); }; return { c, b, cv, video, note, fire }; }
{ const s = stage(); await s.fire('pointerdown'); check('held at 50 s of an 80 s set: the bones show', s.c.shown && s.b.attrs['aria-pressed'] === 'true'); s.fire('pointerup', 900); check('let go: gone', !s.c.shown && s.b.attrs['aria-pressed'] === 'false'); }
{ const s = stage(), p = s.fire('pointerdown'); s.fire('pointerup', 120); s.fire('pointerleave'); s.fire('click', 0, { detail: 1 }); await p; check('a tap keeps them, for anyone who cannot hold', s.c.shown && s.b.attrs['aria-pressed'] === 'true');
  s.fire('blur'); check('they stay when the focus moves', s.c.shown); s.fire('pointerdown', 900); s.fire('pointerup', 90); s.fire('click', 0, { detail: 1 }); check('a second tap takes them away', !s.c.shown && s.b.attrs['aria-pressed'] === 'false'); }
for (const key of [' ', 'Enter']) { const s = stage(); let p = s.fire('keydown', 0, { key }); await p; s.fire('keydown', 400, { key, repeat: true }); check(`held key "${key}" shows them`, s.c.shown); s.fire('keyup', 500, { key }); check(`letting go of "${key}" hides them`, !s.c.shown);
  await s.fire('keydown', 900, { key }); s.fire('keyup', 80, { key }); check(`one press of "${key}" keeps them`, s.c.shown); await s.fire('keydown', 900, { key }); s.fire('keyup', 80, { key }); check(`another press of "${key}" hides them`, !s.c.shown); }
{ const s = stage(); await s.fire('click', 0, { detail: 0 }); check('a screen reader press shows them', s.c.shown); await s.fire('click', 900, { detail: 0 }); check('and hides them', !s.c.shown); }
for (const k of ['play', 'seeking']) { const s = stage(), p = s.fire('pointerdown'); s.fire('pointerup', 100); await p; s.video.on[k]?.(); check(`kept bones go when the picture changes (${k})`, !s.c.shown && s.b.attrs['aria-pressed'] === 'false'); }
{ const s = stage(), p = s.fire('pointerdown'); s.fire('pointercancel', 50); await p; check('a scroll that starts on the button does not keep them', !s.c.shown); }
{ const s = stage(); s.video.currentTime = 500; const p = s.fire('pointerdown'); s.fire('pointerup', 80); await p; check('unclear after a tap: says so, and the button is off again', !s.c.shown && s.note.textContent === 'no' && s.b.attrs['aria-pressed'] === 'false'); s.video.currentTime = 50.2; await s.fire('pointerdown', 900); check('and the next press works', s.c.shown && s.note.textContent === ''); }
{ const s = stage({ make: () => { throw new Error('no WebGL'); } }); await s.fire('pointerdown'); check('no WebGL: the words, no picture, no crash', !s.c.shown && s.note.textContent === 'no'); }
{ const s = stage({ mirrored: true }); await s.fire('pointerdown'); check('a mirrored recording gets a mirrored drawing', s.c.shown && s.cv.style.transform === 'scaleX(-1)'); s.c.destroy(); check('leaving the summary leaves nothing behind', s.cv.gone && !Object.keys(s.b.on).length && !Object.keys(s.video.on).length); }
console.warn = warn; console.log(fails ? `audit28-hold-compare: ${fails} of ${n} FAILED` : `audit28-hold-compare: ${n} checks passed`); process.exit(fails ? 1 : 0);
