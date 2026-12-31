// Tracker test (31 Dec 2026, camera accuracy step 1): the same set read by both trackers, beside a reference that is
// not a tracker: the reps counted by a person, or a held angle measured with a goniometer or the phone on the limb.
// Two trackers agreeing is not proof that either is right, so nothing is worked out without a reference.
//
// Numbers only, on this phone (js/arlive.js CompareLog feeds it): no video, no picture, no name. It changes nothing in
// the app: js/tracker-table.js is edited by hand, and only once there are real results. Settings → App health.
// `readings` has the shape the clip review expects: { model, answers: { reps, 'fault:<id>': true } }.
// Pure apart from the two storage helpers. Tests: tests/trackertest.test.mjs.
import { RepEngine } from './exercises.js';
import { OneEuro, jointVisibility, VIS_MIN } from './angles.js';

export const KEY = 'qk_trackertest';
export const MODELS = Object.freeze({ arkit: '3D tracker', standard: 'Standard tracker' });
/** [J] Sets with a reference before a line is called more than "too few to say". Not a statistical claim. */
export const ENOUGH = 10;
export const JOINTS = Object.freeze({ knee: 'Knee', hip: 'Hip', elbow: 'Elbow' });
const SMOOTHED = ['knee', 'hip', 'elbow', 'torsoLean', 'heelLift', 'shY', 'hipY', 'spineBend', 'leanBack', 'shoulder'];

/** The live rep counter, run on one tracker's points. Both trackers get the same rules, so only the points differ. */
export class SideCount {
  constructor(ex, view = 'side') { this.ex = ex; this.eng = new RepEngine(ex, ex.view === 'either' ? view : ex.view, null, { autoView: true }); this.f = new OneEuro(); this.n = 0; this.last = null; }
  push(t, px) {
    const e = this.eng, raw = this.ex.metrics(px, e.view, e.lockedSide?.()), m = { ...raw };
    for (const k of SMOOTHED) if (raw[k] != null) m[k] = this.f.push(k, raw[k], t);
    m.unsure = jointVisibility(px, this.ex.primary, e.view) < VIS_MIN;
    if (this.last != null && t <= this.last) return;
    e.update(m, t); this.first ??= t; this.n++; this.last = t;
  }
  /** Pictures a second this counter got. */
  rate() { return this.n > 1 ? (this.n - 1) * 1000 / (this.last - this.first) : 0; }
  answers() {
    const e = this.eng, a = { reps: e.reps };
    for (const [id, n] of Object.entries(e.faultTally || {})) if (n > 0) a['fault:' + id] = true;
    return a;
  }
}

/** The rep counter needs about 20 pictures a second (at 15 it misses reps, at 10 it counts none: tests/trackertest.test.mjs). */
export const MIN_RATE = 18; // [J] just under 20, for ordinary timing wobble
/** Did both trackers get enough of the set for their counts to be compared? */
export const fair = c => !!c && ['arkit', 'standard'].every(m => c[m].n > 40 && c[m].rate() >= MIN_RATE);

const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
/**
 * A held angle from paired readings (CompareLog.pairs()): the steadiest `ms` of the recording, judged on both trackers
 * together, and each tracker's middle reading in that same stretch. As a bend: 0 = straight, like a goniometer.
 */
export function heldAngle(pairs, joint, side, { ms = 2000, steady = 6 } = {}) {
  const k = joint + side, P = (pairs || []).map(p => ({ t: p.t, a: p.arkit3d?.[k], s: p.standard2d?.[k] })).filter(p => Number.isFinite(p.a) && Number.isFinite(p.s));
  let best = null;
  for (let i = 0; i < P.length; i++) {
    const w = []; for (let j = i; j < P.length && P[j].t - P[i].t <= ms; j++) w.push(P[j]);
    if (w.length < 8 || w[w.length - 1].t - w[0].t < ms * 0.8) continue;
    const span = f => Math.max(...w.map(f)) - Math.min(...w.map(f)), wob = Math.max(span(p => p.a), span(p => p.s));
    if (!best || wob < best.wob) best = { wob, w };
  }
  if (!best || best.wob > steady * 2) return null; // never still enough: no reading, not a guess
  return { arkit: Math.round(180 - med(best.w.map(p => p.a))), standard: Math.round(180 - med(best.w.map(p => p.s))), n: best.w.length };
}

/** One saved line. ref: { reps } or { angle, how: 'goniometer'|'phone' }. Null without a usable reference. */
export function record({ ex, name, person = 1, kind, counts = null, held = null, joint = null, side = null, ref = {}, at }) {
  const base = { at, ex, name, person: Math.max(1, Math.round(+person) || 1), kind };
  if (kind === 'reps') {
    if (!Number.isInteger(ref.reps) || ref.reps < 0 || ref.reps > 100 || !counts) return null;
    return { ...base, ref: { reps: ref.reps, how: 'counted' }, readings: Object.keys(MODELS).map(m => ({ model: m, answers: counts[m] })) };
  }
  if (!Number.isFinite(ref.angle) || ref.angle < 0 || ref.angle > 180 || !held || !JOINTS[joint]) return null;
  return { ...base, joint, side, ref: { angle: ref.angle, how: ref.how === 'phone' ? 'phone' : 'goniometer' }, angles: { arkit: held.arkit, standard: held.standard } };
}

const mean = a => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : null);
/** Per exercise (and joint, for held angles): how each tracker did against the reference. No winner is named. */
export function results(list = []) {
  const g = new Map();
  for (const r of list) { const k = `${r.ex}|${r.kind}|${r.joint || ''}`; if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
  return [...g.values()].map(rs => {
    const { ex, name, kind, joint = null } = rs[0], by = {};
    for (const m of Object.keys(MODELS)) {
      const off = rs.map(r => (kind === 'reps' ? r.readings.find(x => x.model === m)?.answers?.reps - r.ref.reps : r.angles[m] - r.ref.angle)).filter(Number.isFinite);
      by[m] = { n: off.length, exact: off.filter(x => x === 0).length, off: mean(off.map(Math.abs)), lean: mean(off) };
    }
    return { ex, name, kind, joint, sets: rs.length, people: new Set(rs.map(r => r.person)).size, enough: rs.length >= ENOUGH, by };
  });
}
/** One result as a short line. */
export const lineOf = (r, m) => { const b = r.by[m]; return r.kind === 'reps' ? `${b.exact} of ${b.n} counts right` : `off by ${b.off}° on average`; };

export const load = (st = globalThis.localStorage) => { try { const a = JSON.parse(st.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
export const save = (rec, st = globalThis.localStorage) => { if (!rec) return false; try { st.setItem(KEY, JSON.stringify([...load(st), rec].slice(-300))); return true; } catch { return false; } };
