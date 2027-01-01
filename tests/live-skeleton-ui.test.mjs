// The live skeleton's on-screen part (js/live-skeleton-ui.js) with a stand-in page and renderer: what loads when, what
// clears it, what happens when something breaks, and that nothing is left behind. Also the switches, and that counting,
// form and rehab measurements are the same with the layer fed and not fed. Run: node tests/live-skeleton-ui.test.mjs
import { readFileSync } from 'node:fs';
import { LIVE_SKELETON_FLAGS, liveSkeletonFlag, setLiveSkeletonFlag, livePath, focusOf, focusOfArea, emphasisFor } from '../js/live-skeleton-flags.js';
import { film, MOVES } from './fixtures/live-body.mjs';
let n = 0, fails = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, extra); } };
const store = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
globalThis.localStorage = store();
const { createLiveLayer, nextLayer, openingLayer, savedLayer, LAYER_KEY, STATS_KEY } = await import('../js/live-skeleton-ui.js');
const manifest = JSON.parse(readFileSync(new URL('../models/skeleton/manifest.json', import.meta.url), 'utf8'));
const quiet = console.warn, talk = console.log; console.warn = () => {};

/* ---- a page small enough to count ---- */
function page() {
  const doc = { hidden: false, on: {}, addEventListener(k, f) { (this.on[k] ||= new Set()).add(f); }, removeEventListener(k, f) { this.on[k]?.delete(f); }, fire(k) { this.on[k]?.forEach(f => f()); } };
  const node = tag => ({ tag, kids: [], style: {}, attrs: {}, ownerDocument: doc, setAttribute(k, v) { this.attrs[k] = v; }, insertBefore(c, b) { const i = this.kids.indexOf(b); this.kids.splice(i < 0 ? this.kids.length : i, 0, c); c.up = this; }, appendChild(c) { this.insertBefore(c, null); }, remove() { if (this.up) this.up.kids = this.up.kids.filter(x => x !== this); } });
  doc.createElement = node; const media = node('div'), viewport = node('div'), actions = node('div'), video = node('video'), overlay = node('canvas'), flip = node('button'), angles = node('button');
  media.appendChild(video); media.appendChild(overlay); actions.appendChild(flip); actions.appendChild(angles);
  return { doc, video, els: { media, viewport, actions, overlay } };
}
const CAM = { w: 720, h: 1280 }, tick = () => new Promise(r => setTimeout(r, 0));
async function open(o = {}) {
  const pg = page(), log = { load: 0, loadM: 0, draw: 0, clear: 0, destroy: 0, targets: null, emph: null }, clock = { t: 1000 }; let onLost = null;
  const R = { lost: false, draw(f, q) { if (log.boom) throw new Error('gpu'); log.draw++; log.targets = q.targets; log.emph = q.emph; log.only = q.only; clock.t += log.cost || 1; return 1; }, clear() { log.clear++; }, destroy() { log.destroy++; }, addMuscles(g, names) { log.muscles = names; } };
  const L = createLiveLayer({ els: pg.els, path: 'workout', now: () => clock.t, make: (c, g, k) => { if (o.make) return o.make(); onLost = k.onLost; return R; },
    load: async () => { log.load++; if (o.loadFails) throw new Error('404'); return { glb: { segments: {} }, manifest }; }, loadM: async () => { log.loadM++; if (o.muscleFails) throw new Error('404'); return { segments: {} }; }, lod: 'low', ...o.opts });
  await tick(); await tick();
  const run = (k0, k1, mv = k => MOVES.squat(k, { yaw: 45 }), hz = 30, cam = CAM) => { for (let k = k0; k < k1 - 1e-9; k += 1 / hz) { clock.t = Math.max(clock.t, 1000 + k * 1000 + (log.lag ?? 40)); L.push(film(mv(k), cam), 1000 + k * 1000, cam); } };
  const canvas = () => pg.els.media.kids.find(x => x.id === 'liveAnatomy'), btn = () => pg.els.viewport.kids.find(x => x.id === 'liveLayerBtn'), chip = () => pg.els.viewport.kids.find(x => x.id === 'liveAnatLabel');
  return { L, log, clock, run, pg, canvas, btn, chip, lose: () => onLost(), wait: ms => new Promise(r => setTimeout(r, ms)) };
}

/* ---- switches ---- */
{
  check('workouts, rehab, running, sport and the slow-motion camera are on (QK, 26 Dec 2026)', ['workout', 'rehab', 'running', 'sport'].every(k => LIVE_SKELETON_FLAGS[k] === true) && LIVE_SKELETON_FLAGS.native === true && Object.keys(LIVE_SKELETON_FLAGS).join() === 'workout,rehab,running,sport,scan,replay,native');
  const s = store(); check('one path can be turned off by itself', liveSkeletonFlag('workout', s) && (setLiveSkeletonFlag('workout', false, s), !liveSkeletonFlag('workout', s)) && liveSkeletonFlag('rehab', s) && !liveSkeletonFlag('nope', s));
  s.m.shred_live_skeleton_v1 = 'broken{'; check('a broken saved switch means the shipped one', liveSkeletonFlag('workout', s) === LIVE_SKELETON_FLAGS.workout);
  check('camera sessions map to their path', livePath({ mode: 'form', source: 'camera' }) === 'workout' && livePath({ mode: 'form', source: 'camera', rehab: true }) === 'rehab' && livePath({ mode: 'rom', source: 'camera' }) === 'rehab' && livePath({ mode: 'gait', source: 'camera' }) === 'running' && livePath({ mode: 'sprint', source: 'camera' }) === 'running' && livePath({ mode: 'c_landSide', source: 'camera' }) === 'sport' && livePath({ mode: 'land', source: 'camera' }) === 'sport');
  // QK, 30 Dec 2026: "Skeleton should be added everywhere, no matter if it's a live video or an uploaded video." Before, uploads had none.
  check('an uploaded video has the same layer as the camera', ['form', 'rom', 'gait', 'sprint', 'jump', 'land', 'sls', 'bowl', 'c_landSide'].every(mode => livePath({ mode, source: 'file' }) && livePath({ mode, source: 'file' }) === livePath({ mode, source: 'camera' })) && livePath({ mode: 'form', source: 'file', rehab: true }) === 'rehab');
  check('never on the demo or the body scan', ['form', 'rom', 'gait', 'jump'].every(mode => livePath({ mode, source: 'demo' }) === null) && ['camera', 'file'].every(source => livePath({ mode: 'bodymap', source }) === null));
}
{ // an uploaded video is read frame by frame: the drawing waits for the next frame instead of blinking off
  const camera = await open(); camera.run(0, 1); const was = camera.L.active; camera.clock.t += 1000;
  const file = await open({ opts: { hold: true } }); file.run(0, 1); const on = file.L.active; file.clock.t += 1000;
  check('camera: gone after a second without a frame', was && !camera.L.active); check('upload: still there while the next frame is read', on && file.L.active);
  file.L.clear(); check('upload: cleared when no body is found in a frame', !file.L.active); camera.L.destroy(); file.L.destroy();
}
{ // the wrong side and the wrong joint stay out
  const f = focusOf({ joints: [11, 13, 23], side: 'R' }); check('a right shoulder check lights the right arm: no left arm, no knee', f.emph.join() === 'humerusR,forearmR' && f.trace.join() === 'humerusR');
  check('a left knee check lights the left leg only', focusOf({ joints: [23, 25, 27], side: 'L' }).emph.join() === 'femurL,shankL');
  check('both arms when both sides are checked together', focusOf({ joints: [11, 12, 13, 14] }).emph.includes('humerusL') && focusOf({ joints: [11, 12, 13, 14] }).emph.includes('humerusR'));
  check('a forward bend lights the trunk', focusOf({ joints: [11, 23] }).emph.join() === 'lumbar,torso'); check('no joints, no filter', focusOf({}) === null && emphasisFor(null).length === 0 && emphasisFor('elbow').includes('forearmL'));
}
/* ---- loading and choosing ---- */
{
  const a = await open(); check('the drawing sits between the camera and the corrections', a.pg.els.media.kids.map(x => x.id || x.tag).join() === 'video,liveAnatomy,canvas'); check('the button sits on the picture and leaves the bottom row (End set) as it was', !!a.btn() && a.pg.els.actions.kids.length === 2);
  check('nothing shows before a body is followed', a.chip().hidden && !a.L.active && a.log.load === 1);
  a.run(0, 1); check('it shows, with its label', a.L.active && !a.chip().hidden && a.chip().textContent === 'Illustrative anatomy' && a.canvas().style.visibility === 'visible');
  check('muscles are not loaded unless asked', a.log.loadM === 0);
  a.btn().onclick(); check('with no muscle list the button goes to off', a.L.layer === 'off' && !a.L.active && a.chip().hidden && savedLayer('workout') === 'off'); const d = a.log.draw; a.run(1, 1.3); check('off draws nothing', a.log.draw === d); a.L.destroy();
  const b = await open(); check('off is remembered, and then nothing is downloaded', b.L.layer === 'off' && b.log.load === 0); b.btn().onclick(); await tick(); check('turning it back on loads it', b.log.load === 1 && b.L.layer === 'skeleton'); b.L.destroy();
  localStorage.setItem(LAYER_KEY, '{}'); const c = await open({ opts: { muscles: ['Quads', 'Glutes'] } }); await tick(); await tick(); c.run(0, 1);
  check('a workout opens with the exercise\'s own muscles lit', c.L.layer === 'muscles' && c.log.loadM === 1 && c.log.targets.groups.main.join() === 'Quads' && c.log.targets.groups.also.join() === 'Glutes');
  c.L.exercise(['Biceps'], ['humerusL']); check('another exercise clears the picture at once and takes its own muscles', !c.L.active && c.chip().hidden); await tick(); await tick(); c.run(1, 2); check('…', c.L.active && c.log.targets.groups.main.join() === 'Biceps');
  c.L.exercise([], []); check('an exercise with no muscle list goes back to bones', c.L.layer === 'skeleton'); c.L.exercise(['Quads'], []); check('and the next one with a list lights it again', c.L.layer === 'muscles'); c.L.destroy();
  const m = await open({ muscleFails: true, opts: { muscles: ['Quads'] } }); await tick(); await tick(); m.run(0, 1); check('muscles that cannot load leave the bones', m.L.layer === 'skeleton' && m.L.active && !m.L.failed); m.L.destroy();
  check('the choice goes round', nextLayer('skeleton', true) === 'muscles' && nextLayer('skeleton', false) === 'off' && nextLayer('muscles', true) === 'off' && nextLayer('off', true) === 'skeleton' && nextLayer('muscles', true, true) === 'focus' && nextLayer('skeleton', false, true) === 'focus' && nextLayer('focus', true, true) === 'off');
}
/* ---- what each department opens on (QK, 27 Dec 2026) ---- */
{
  const knee = focusOf({ joints: [23, 25, 27], side: 'R' }), q = { muscles: ['Quads'] };
  check('a workout opens on the working muscles, or the bones when there is no list', openingLayer('workout', { muscles: true }) === 'muscles' && openingLayer('workout') === 'skeleton');
  check('a rehab check opens on the injured joint, or the whole skeleton when no side is chosen', openingLayer('rehab', { focus: knee }) === 'focus' && openingLayer('rehab', { focus: focusOf({ joints: [23, 25, 27] }), muscles: true }) === 'skeleton' && openingLayer('rehab') === 'skeleton');
  check('a set for another part of the body during a rehab plan shows the whole skeleton', openingLayer('rehab', { focus: knee, emph: emphasisFor('elbow') }) === 'skeleton' && openingLayer('rehab', { focus: knee, emph: emphasisFor('knee') }) === 'focus');
  check('the Performance Lab opens on the skeleton', ['running', 'sport'].every(p => openingLayer(p, { muscles: true, focus: knee }) === 'skeleton'));
  localStorage.setItem(LAYER_KEY, '{}'); const a = await open({ opts: q }); a.btn().onclick(); a.L.destroy();
  check('a pick is kept for its own department only', savedLayer('workout') === 'off' && savedLayer('rehab') === null && savedLayer('sport') === null);
  const b = await open({ opts: { path: 'sport' } }); check('so turning it off in a workout leaves the Performance Lab on', b.L.layer === 'skeleton'); b.L.destroy();
  localStorage.setItem(LAYER_KEY, 'off'); const c = await open({ opts: { ...q, path: 'rehab' } }); check('someone who had it off before this change still has it off everywhere', c.L.layer === 'off' && savedLayer('workout') === 'off'); c.btn().onclick(); check('and turning it on in one place leaves the others off', savedLayer('rehab') === 'skeleton' && savedLayer('workout') === 'off'); c.L.destroy();
  let bad = 0; for (const v of ['names', 'skeleton', '{', 'null', '7', '{"workout":"names"}', '{"workout":7}']) { localStorage.setItem(LAYER_KEY, v); const x = await open({ opts: q }); if (x.L.layer !== 'muscles') bad++; x.btn().onclick(); if (savedLayer('workout') !== 'off') bad++; x.L.destroy(); } check('an old or broken saved word means the opening view', bad === 0, bad);
  localStorage.setItem(LAYER_KEY, '{}');
}
{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8'), view = html.slice(html.indexOf('id="viewport"'), html.indexOf('id="liveTags"'));
  check('the small labels sit under the picture, not on the body', view.length > 100 && !view.includes('privacy-chip') && /id="liveTags"><div class="privacy-chip"/.test(html));
  check('the rep line and the depth line each have a full row, so a rep never shrinks the picture', /\.rep-line \{[^}]*flex: 0 0 100%/.test(css) && /\.meter \.depth-meter \{ flex: 0 0 100%/.test(css));
  check('the tracking line goes once the person is found', /\.track-chip\.on \{ visibility: hidden; \}/.test(css));
}
/* ---- clearing ---- */
{
  const a = await open(); a.run(0, 1); a.clock.t += 400; check('an old picture no longer counts as shown', !a.L.active); await a.wait(120); check('and it is cleared although no new frame ever came', a.log.clear >= 1 && a.canvas().style.visibility === 'hidden' && a.chip().hidden);
  a.run(1.5, 2.6); check('it comes back when the person is followed again', a.L.active); const same = film(MOVES.squat(2.6), CAM); a.L.push(same, 3650, CAM); const d = a.log.draw; for (let i = 1; i < 20; i++) { a.clock.t += 33; a.L.push(same, 3650 + i * 33, CAM); } check('a frozen camera picture stops being drawn', a.log.draw === d && !a.L.active);
  a.run(5, 6); a.L.clear(); check('another person: cleared at once', !a.L.active && a.canvas().style.visibility === 'hidden');
  a.run(6, 7); a.pg.doc.hidden = true; a.pg.doc.fire('visibilitychange'); check('app in the background: cleared', !a.L.active); a.pg.doc.hidden = false;
  a.run(7.5, 8.6); const wide = { w: 1280, h: 720, f: 1.4 }; a.L.push(film(MOVES.squat(8.6), wide), 9600, wide); check('phone turned: cleared, and it learns the picture again', !a.L.active);
  const lowVis = { ...CAM, vis: Object.fromEntries([11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].map(i => [i, 0.2])) }; a.run(10, 11); const on = a.L.active; a.L.push(film(MOVES.squat(11), lowVis), 12000, CAM); check('the body lost: cleared on that frame', on && !a.L.active);
  const nodes = a.pg.els.media.kids.length; a.L.destroy(); a.L.destroy(); check('closing takes everything away', nodes === 3 && a.pg.els.media.kids.length === 2 && a.pg.els.actions.kids.length === 2 && !a.pg.els.viewport.kids.length && a.log.destroy === 1 && a.pg.doc.on.visibilitychange.size === 0);
  a.L.push(film(MOVES.squat(1), CAM), 20000, CAM); a.L.clear(); a.L.exercise(['Quads']); check('late calls after closing do nothing', !a.L.active);
  const s = JSON.parse(localStorage.getItem(STATS_KEY)); check('what is kept is numbers about speed only: no points, no picture', s.lagMs.median > 0 && s.drawn > 0 && !/"x"|landmark|px/.test(JSON.stringify(s)));
}
/* ---- breaking ---- */
for (const [name, o, why, act] of [['no WebGL2', { make: () => null }, 'gpu'], ['a shader that will not build', { make: () => { throw new Error('x'); } }, 'gpu'], ['missing files', { loadFails: true }, 'files'], ['a lost graphics context', {}, 'lost', a => a.lose()], ['a drawing error', {}, 'gpu', a => { a.log.boom = true; a.run(1, 1.2); }], ['a phone that cannot keep up', {}, 'slow', a => { for (let k = 2; k < 25; k += 0.24) { a.clock.t = 1000 + k * 1000 + 40; a.L.push(film(MOVES.squat(k * 0.1), CAM), 1000 + k * 1000, CAM); } }]]) {
  const a = await open(o); let threw = false; try { a.run(0, 1); act?.(a); a.run(26, 27); } catch { threw = true; }
  check(`${name}: the layer ends and says so, the session does not`, !threw && a.L.failed === why && !a.L.active && a.btn().disabled && a.btn().textContent === 'Skeleton off', `${a.L.failed} ${threw}`); a.L.destroy(); check(`${name}: and it still closes`, a.pg.els.media.kids.length === 2);
}
{ const a = await open(); a.L.destroy(); const b = page(); let made = 0; const L = createLiveLayer({ els: b.els, path: 'workout', make: () => { made++; return null; }, load: () => new Promise(r => setTimeout(() => r({ glb: { segments: {} }, manifest }), 20)), lod: 'low' }); L.destroy(); await new Promise(r => setTimeout(r, 40)); check('closed while the bones were still loading: nothing is made afterwards', made === 0); }

/* ---- the same numbers with the layer on and off ---- */
console.log = () => {};
const { RepEngine } = await import('../js/exercises.js'); const EX = await import('../js/exercises.js'); const { runRomTest } = await import('../js/rom.js'); const { viewOf } = await import('../js/angles.js');
console.log = talk;
const squatDef = (EX.EXERCISES || EX.PATTERNS || {}).squat;
const freeze = px => { px.forEach(Object.freeze); px.world.forEach(Object.freeze); return px; }; // a write would throw
async function set(on) {
  const a = await open(), e = new RepEngine(squatDef, 'side', null, { autoView: true }), out = [];
  for (let i = 0; i < 390; i++) { const k = i / 30, px = freeze(film(MOVES.squat(k < 1 ? 0 : k - 1, { yaw: 90 }), { ...CAM, noise: 1 })), t = 1000 + k * 1000; a.clock.t = t + 30; if (on) a.L.push(px, t, CAM); out.push(...e.update(squatDef.metrics(px, 'side', e.lockedSide?.()), t).map(v => ({ ...v }))); }
  const drawn = a.log.draw; a.L.destroy(); return { drawn, j: JSON.stringify({ out, reps: e.reps, good: e.goodReps, faults: e.faultTally, roms: e.roms, tempo: e.tempo }), reps: e.reps };
}
if (squatDef) { const { setSeed } = await import('./fixtures/live-body.mjs'); setSeed(5); const off = await set(false); setSeed(5); const on = await set(true); check('reps, clean reps, faults, range and tempo are identical with the layer on and off', on.drawn > 300 && off.drawn === 0 && off.reps >= 4 && on.j === off.j, `drawn ${on.drawn}, reps ${off.reps}/${on.reps}`); }
else check('found the squat definition', false, Object.keys(EX).join());
for (const [id, mv, side] of [['shoulderAbduction', k => MOVES.raiseR(k), null], ['kneeFlexion', k => MOVES.sit(k, { yaw: 90 }), 'R'], ['shoulderFlexion', k => MOVES.squat(k, { yaw: 90 }), null]]) {
  const { setSeed } = await import('./fixtures/live-body.mjs'); const go = async on => { setSeed(9); const a = await open({ opts: { path: 'rehab' } }), fr = []; for (let i = 0; i < 300; i++) { const t = 1000 + i * 33.3, px = freeze(film(mv(i / 30), { ...CAM, noise: 1 })); a.clock.t = t + 30; if (on) a.L.push(px, t, CAM); fr.push({ t, px }); } a.L.destroy(); let r; try { r = await runRomTest(id, fr, { side, view: viewOf }); } catch (e) { r = 'threw ' + e.message; } return JSON.stringify(r); };
  const off = await go(false), on = await go(true); check(`rehab check ${id}: the same result with the layer on and off`, off === on && off.length > 20 && !off.startsWith('"threw'), off.slice(0, 160));
}
console.warn = quiet;
/* ---- brief v2: the soft focus, and hold to compare ---- */
{
  const at = (joints, side) => focusOf({ joints, side })?.spot; check('the focus sits on the chosen side\'s own joint', at([11, 13, 23], 'R').at.join() === 'shoulderR' && at([23, 25, 27], 'L').at.join() === 'kneeL' && at([11, 23, 25], 'R').at.join() === 'hipR' && at([25, 27], 'L').at.join() === 'ankleL' && !at([23, 25, 27], 'R').near.some(n => /L$/.test(n)));
  check('no side chosen: no focus on a limb; the back needs none', at([23, 25, 27], null) === null && at([11, 23], null).at.join() === 'L1,L5' && focusOfArea('Knee', null).spot === null && focusOfArea('Shoulder', 'L').spot.at.join() === 'shoulderL' && focusOfArea('Neck', 'L') === null);
  localStorage.setItem(LAYER_KEY, '{"workout":"focus"}'); const w = await open(); check('a kept Focus choice means the whole body where there is no region', w.L.layer === 'skeleton'); w.L.destroy();
  localStorage.setItem(LAYER_KEY, '{}'); const o = await open({ opts: { path: 'rehab', focus: focusOf({ joints: [11, 13, 23], side: 'R' }) } }), mv = k => MOVES.raiseR(k), read = () => +/at ([\d.]+)px/.exec(o.canvas().style.maskImage || '')?.[1];
  o.run(0, 1, mv); const x0 = read(); check('the window is round, soft, and shows the chosen side only', /radial-gradient/.test(o.canvas().style.maskImage) && o.log.only.includes('humerusR') && !o.log.only.includes('humerusL') && !o.log.only.includes('femurR'));
  o.run(1, 2, k => ({ ...MOVES.raiseR(k) }), 30, { ...CAM, shift: 0 }); check('it stays on the shoulder while the arm goes up', Math.abs(read() - x0) < 25, `${x0} ${read()}`);
  const d = o.log.draw; o.run(2, 2.5, mv, 30, { ...CAM, vis: { 12: 0.1, 14: 0.1, 16: 0.1 } }); check('a joint that is not seen has no window at all', o.log.draw - d < 3 && o.canvas().style.visibility === 'hidden', o.log.draw - d); o.L.destroy(); localStorage.setItem(LAYER_KEY, 'skeleton');

  const { pushPose, newPoseBuffer } = await import('../js/move-contract.js'), { pointsAt, frameAt, createCompare } = await import('../js/live-skeleton-replay.js');
  const buf = newPoseBuffer(); for (let t = 0; t < 3000; t += 33) pushPose(buf, film(MOVES.squat(t / 1000, { yaw: 45 }), CAM), 5000 + t); const T = 5000 + 1730, truth = film(MOVES.squat(1.73, { yaw: 45 }), CAM), f = frameAt(manifest, buf.frames, T, CAM);
  const J = manifest.joints, knee = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], -(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13])], K = f && knee(f.segs.femurL.mat, J.kneeL);
  check('the bones match the paused picture, between two kept moments', f && Math.hypot(K[0] - truth[25].x, K[1] - truth[25].y) < f.trunkPx * 0.05, f && [K, truth[25]]);
  check('of the face only the nose and ears are kept, enough for the skull', !!f.segs.head && buf.frames.every(q => q.px[0] && !q.px[1] && !q.px[9]));
  check('nothing is drawn where nothing was kept', pointsAt(buf.frames, 99999) === null && frameAt(manifest, buf.frames, 4000, CAM) === null && pointsAt([buf.frames[0], { ...buf.frames[9] }], buf.frames[0].t + 200) === null);
  const el = () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }), style: {}, on: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(k, g) { this.on[k] = g; }, removeEventListener(k) { delete this.on[k]; }, remove() { this.gone = true; } }), cv = el(), vid = { ...el(), ownerDocument: { createElement: () => cv }, after() {}, pause() { this.paused = true; }, currentTime: 1.73, offsetWidth: 300, offsetHeight: 533, offsetLeft: 0, offsetTop: 0 }, b = el(), note = {}; let drew = 0, freed = 0;
  const c = createCompare({ video: vid, button: b, note, frames: buf.frames, rec: { t0: 5000, w: CAM.w, h: CAM.h }, unclear: 'no', load: async () => ({ manifest, glb: {} }), make: () => ({ draw() { drew++; }, destroy() { freed++; } }) });
  check('nothing shows until it is held', !c.shown && drew === 0); await b.on.pointerdown(); check('holding pauses the video and shows the bones on it', vid.paused && c.shown && drew === 1); b.on.pointerup(); check('letting go takes them away', !c.shown);
  vid.currentTime = 90; await b.on.pointerdown(); check('an unclear moment says so and draws nothing', !c.shown && note.textContent === 'no'); c.destroy(); check('leaving the summary frees it', freed === 1 && cv.gone && !Object.keys(b.on).length);
}

{ // One Scan (31 Dec 2026): always the skeleton, no button, and silent if it has to stop, so one instruction shows at a time
  localStorage.setItem(LAYER_KEY, 'off'); const a = await open({ opts: { path: 'scan', fixed: 'skeleton', cover: true } }); a.run(0, 1);
  check('One Scan shows bones whatever was picked for workouts, with no button', a.L.active && a.L.layer === 'skeleton' && !a.btn() && a.canvas() && a.chip().textContent === 'Illustrative anatomy' && !a.chip().hidden);
  check('One Scan leaves the saved pick alone', localStorage.getItem(LAYER_KEY) === 'off');
  a.lose(); check('One Scan: bones that stop say nothing', !a.L.active && a.L.failed === 'lost' && a.chip().hidden); a.L.destroy(); check('One Scan: nothing left behind', !a.canvas() && !a.chip());
  const b = await open({ loadFails: true, opts: { path: 'scan', fixed: 'skeleton' } }); check('One Scan: files that will not load say nothing', b.L.failed === 'files' && b.chip().hidden); b.L.destroy(); delete localStorage.m[LAYER_KEY];
}

if (fails) { console.log(`live-skeleton-ui: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`live-skeleton-ui: ${n} checks passed`);
process.exit(0);
