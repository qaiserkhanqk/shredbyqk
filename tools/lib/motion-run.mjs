// Runs synthetic (or exported) landmark frames through the live coach's own code, the way js/app.js formFrame() does:
// map-me-first lock (standing exercises), One Euro smoothing, the per-joint visibility gate, the confidence gate (lost
// frames → engine.gap / disarm), the plausibility check, then RepEngine.update(). Anything that only draws or speaks
// is left out. Keep this in step with formFrame() when that changes (it is a copy of the order of the steps, not of
// the thresholds: every threshold is read from the app's own modules).
import { RepEngine, standingFor } from '../../js/exercises.js';
import { viewOf, OneEuro, jointVisibility, VIS_MIN } from '../../js/angles.js';
import { standingInView, proportions, plausible, lockStep, LOCK_FRAMES } from '../../js/lockon.js';
import { toLandmarks } from '../../js/arlive.js';

const SMOOTH_KEYS = ['knee', 'hip', 'elbow', 'torsoLean', 'heelLift', 'shY', 'hipY', 'spineBend', 'leanBack', 'shoulder']; // as js/app.js formFrame

/**
 * frames: [{ t, px }] or [{ t, ar }] (ARKit frames, converted with toLandmarks at w × h).
 * Returns { reps: [{ t, faults: [ids], unsure, live }], events (all, with t), engine, locked }.
 */
export function runSet(frames, ex, { w = 720, h = 1280, lock = true, P = null, onFrame = null, collect = false, model = true, film = false } = {}) {
  const smooth = new OneEuro();
  let engine = null, lost = 0, locked = !lock || !standingFor(ex), lockN = 0, bodyRef = null;
  const reps = [], events = [];
  for (const f of frames) {
    const t = f.t, px = f.px || toLandmarks(f.ar, w, h);
    const view = viewOf(px);
    if (!engine) engine = new RepEngine(ex, ex.view === 'either' ? view : ex.view, P, { autoView: true, collect, model, film });
    const raw = ex.metrics(px, engine.view, engine.lockedSide?.()), m = { ...raw };
    for (const k of SMOOTH_KEYS) if (raw[k] != null) m[k] = smooth.push(k, raw[k], t);
    m.unsure = jointVisibility(px, ex.primary, engine.view) < VIS_MIN;
    if (raw.s.conf < 0.55) {
      engine.gap(t);
      if ((++lost === 10 && !engine.midRep()) || lost === 45) engine.disarm();
      continue;
    }
    lost = 0;
    if (!locked) {
      lockN = lockStep(lockN, standingInView(px, w, h).ok);
      if (lockN >= LOCK_FRAMES) { locked = true; bodyRef = proportions(px); engine.disarm(); }
      continue;
    }
    if (bodyRef && !plausible(bodyRef, px)) { engine.gap(t); events.push({ t, type: 'implausible' }); continue; }
    if (bodyRef) engine.standRef = bodyRef.standH;
    onFrame?.(t, m, engine);
    // A continuous fault is cued once while it lasts (alwaysCount reaching 10); for scoring, every rep it lasts through
    // shows it.
    if ((events.length + Math.round(t / 100)) % 3 === 0) for (const [id, n] of Object.entries(engine.alwaysCount || {})) if (n >= 10) events.push({ t, type: 'active', ids: [id] });
    for (const ev of engine.update(m, t)) {
      events.push({ ...ev, t, ids: (ev.faults || []).map(x => x.id) });
      if (ev.type === 'rep') reps.push({ t, faults: ev.faults.map(x => x.id), checks: (ev.checks || []).map(x => x.id), unsure: !!ev.unsure, live: ev.live || [], model: ev.model, modelUnsure: !!ev.modelUnsure, ruleFlag: ev.ruleFlag, rows: ev.modelRows });
    }
  }
  return { reps, events, engine, locked };
}

/**
 * Score one set against its labels. seg: the timeline's rep windows (motion-synth timeline().seg).
 * expect(rep) → { counted: bool, faults: [rule ids that should fire] }. early: see owner().
 * Returns { expected, counted, perRep: [{ i, expected, got: bool, faults: [ids], want: [ids], unsure }] }.
 */
export function scoreSet(run, seg, expect, { early = false } = {}) {
  const perRep = seg.map(g => ({ i: g.i, rep: g.rep, ...expect(g.rep), got: 0, faults: new Set(), unsure: false }));
  // Each counted rep belongs to the latest rep whose drive-up had started when it was counted.
  // early: exercises that start at the bottom (hip thrust) count at the far end of the timeline's first half.
  const owner = tMs => { let o = null; for (const g of seg) if ((early ? g.start + 0.3 : g.upAt) * 1000 < tMs) o = g; return o; };
  // Faults reported outside a rep event (continuous "always" faults) belong to the rep in progress.
  const during = tMs => { let o = null; for (const g of seg) if (g.start * 1000 - 300 <= tMs) o = g; return o; };
  for (const r of run.reps) {
    const g = owner(r.t); if (!g) continue;
    const p = perRep[g.i]; p.got++; p.unsure ||= r.unsure;
    for (const id of [...r.faults, ...(r.checks || [])]) p.faults.add(id);
  }
  for (const ev of run.events) if (ev.type === 'fault' || ev.type === 'active') { const g = during(ev.t); if (g) for (const id of ev.ids) perRep[g.i].faults.add(id); }
  const expected = perRep.filter(p => p.counted).length;
  return { expected, counted: run.reps.length, perRep: perRep.map(p => ({ ...p, faults: [...p.faults] })) };
}
