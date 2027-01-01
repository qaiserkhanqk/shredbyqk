// Rehab: one Start for today's whole session (27 Dec 2026). The step logic.
//
// Before this, Start opened the first exercise and every other one had to be found and opened by hand. This file decides
// only WHERE the person is in today's list: which exercise and set comes next, what a skip, a stop or a block does, and
// when the session is over. It decides nothing clinical:
//   - the list, its order and every dose come from the caller (js/app.js rehabRows, after range, scan, flare and limit
//     rules) and are read again before each step, so an exercise taken out half-way is never offered;
//   - whether exercise may start is asked by the caller of the existing guards; a "no" ends the walk-through here;
//   - rest is the caller's existing value. No dose, order, rest or phase rule is made up here.
// Kept on the running programme (plan.sess), so it is deleted, backed up and kept private with it. Optional: a plan
// without it behaves as before.
// Pure: no DOM, no storage, the day and time are passed in. Tests: tests/rehab-session.test.mjs.
import { readDose } from './ir-prescription.js';

const MIN = /^\s*(\d+)(?:\s*[–-]\s*\d+)?\s*min\b/i;
const BOTH = /\beach (side|leg|arm)\b/i, EACH = /\beach\b/i;

/**
 * What one row asks for, read from its own dose words:
 *   { kind: 'hold', sets, secs, sides }  a timed hold ("3×30 s each side": both sides make one set)
 *   { kind: 'time', sets: 1, secs }      minutes ("20–30 min": the lower figure, as js/ir-daily.js minutesOf reads it)
 *   { kind: 'reps', sets, reps }         repetitions ("3×12")
 *   { kind: 'tap', sets }                words only ("as able"): the person says when it is done. Never a guessed number.
 */
export function readStep(dose = '') {
  const t = String(dose), m = MIN.exec(t), d = readDose(t);
  if (m && +m[1] > 0) return { kind: 'time', sets: 1, secs: +m[1] * 60 };
  const r = /^\s*(\d+)\s*rounds?\b\s*(?:[×x]\s*(\d+)\s*s\b)?/i.exec(t);
  if (r) return r[2] ? { kind: 'hold', sets: +r[1], secs: +r[2], sides: BOTH.test(t) ? 2 : 1 } : { kind: 'tap', sets: Math.max(1, +r[1]) };
  if (d.sets >= 1 && d.holdSecs > 0) {
    // "each direction": how many directions is not written, so nothing is counted for the person.
    if (EACH.test(t) && !BOTH.test(t)) return { kind: 'tap', sets: d.sets };
    return { kind: 'hold', sets: d.sets, secs: d.holdSecs, sides: BOTH.test(t) ? 2 : 1 };
  }
  // "3×20 m" is a distance, not twenty repetitions.
  if (d.sets >= 1 && d.reps > 0) return /^m\b/i.test(d.extra) ? { kind: 'tap', sets: d.sets } : { kind: 'reps', sets: d.sets, reps: d.reps };
  const one = /^\s*(\d+)\s+(?:gentle\s+|slow\s+)?reps?\b/i.exec(t);
  return one && +one[1] > 0 ? { kind: 'reps', sets: 1, reps: +one[1] } : { kind: 'tap', sets: 1 };
}

/** Today's prescriptions (js/ir-prescription.js resolveRows), in the plan's order, as steps. */
export function stepsOf(rx = []) {
  const seen = new Map();
  return rx.map(x => {
    const n = (seen.get(x.id) || 0) + 1; seen.set(x.id, n);
    return { key: n > 1 ? `${x.id}#${n}` : x.id, id: x.id, name: x.name, dose: x.dose, guide: x.guide || '', variant: !!x.variant, ...readStep(x.dose) };
  });
}

/** One session belongs to one day, programme and phase. */
export const signOf = (plan = {}) => `${plan.cond || ''}:${plan.startedAt ?? ''}:${plan.phase ?? 0}`;
const mine = (s, { day, sign }) => !!s && typeof s === 'object' && s.day === day && s.sign === sign;
export const fresh = ({ day, sign, now }) => ({ day, sign, startedAt: now, sets: {}, skipped: [], end: null });

/**
 * Where today's session stands: 'new' | 'open' (half-way: Continue) | 'stopped' | 'finished'.
 * stops: plan.stops. A stop recorded anywhere (the Rehab screen's own Stop button too) after this session began ends it.
 */
export function statusOf(s, { day, sign, stops = [] } = {}) {
  if (!mine(s, { day, sign })) return 'new';
  if (s.end === 'stopped' || (stops || []).some(x => x?.at >= s.startedAt)) return 'stopped';
  return s.end === 'finished' ? 'finished' : 'open';
}
/** Start or Continue: today's half-done session as it was left, or a new one. Yesterday's is never carried over. */
export const begin = (s, ctx) => (statusOf(s, ctx) === 'new' ? fresh(ctx) : s);

/**
 * Sets of today's exercises already logged one at a time (opened from the list), so the session does not ask for them
 * again. sessions: S.sessions; from: the start of today. A gym workout's sets carry its stamp and are not rehab sets.
 */
export function loggedSets(sessions = [], { from, now } = {}) {
  const out = {};
  for (const x of sessions || []) if (x && x.at >= from && x.at <= now && !x.demo && !x.workoutId && typeof x.ex === 'string') out[x.ex] = (out[x.ex] || 0) + 1;
  return out;
}
/**
 * Has the person TRAINED since `from`? Rehab sets do not count: on a day with both, rehab comes first and the workout next,
 * and finishing the rehab used to close the day (28 Dec 2026). rehabIds: the exercises of today's rehab.
 */
export function trainedSince(sessions = [], { from, now, rehabIds = [] } = {}) {
  const ids = new Set(rehabIds);
  return (sessions || []).some(x => x && !x.demo && !x.deleted && x.at >= from && x.at <= now && x.rehab !== true && !(!x.workoutId && ids.has(x.ex)));
}
const setsDone = (s, st, logged = {}) => Math.max(s.sets?.[st.key] || 0, st.key === st.id ? logged[st.id] || 0 : 0);

/** The next thing to do, in order: { step, set (1-based), at (1-based place in the list), of } or null when all are dealt with. */
export function nextOf(s, steps = [], logged = {}) {
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i]; if ((s.skipped || []).includes(st.key)) continue;
    const d = setsDone(s, st, logged); if (d < st.sets) return { step: st, set: d + 1, at: i + 1, of: steps.length };
  }
  return null;
}
/** 0 to 1, for the bar: each exercise counts the same; a skipped one is dealt with. */
export function progressOf(s, steps = [], logged = {}) {
  if (!steps.length) return 0;
  return steps.reduce((a, st) => a + ((s.skipped || []).includes(st.key) ? 1 : Math.min(1, setsDone(s, st, logged) / st.sets)), 0) / steps.length;
}
/** One set done. logged: as it stood before this set was written to the log. */
export function setDone(s, st, logged = {}) { return { ...s, sets: { ...s.sets, [st.key]: Math.min(st.sets, setsDone(s, st, logged) + 1) } }; }
export function skip(s, st) { return (s.skipped || []).includes(st.key) ? s : { ...s, skipped: [...(s.skipped || []), st.key] }; }
export const stop = s => ({ ...s, end: 'stopped' });

/**
 * Moves on. blocked: the existing guards' answer for the exercise that would come next (true = they said no and have
 * shown their own message).
 *   { do: 'step', sess, next }    show this exercise
 *   { do: 'blocked', sess }       end here; what was done is kept and nothing else is offered
 *   { do: 'checkin', sess }       every exercise is dealt with: open the pain check-in. Given once.
 *   { do: 'nothing', sess: null } every exercise was skipped: there is no session to check in
 *   { do: 'over', sess }          already stopped or finished
 */
export function advance(s, steps, { logged = {}, blocked = () => false } = {}) {
  if (s.end) return { do: 'over', sess: s };
  const next = nextOf(s, steps, logged);
  if (next) return blocked(next.step.id) ? { do: 'blocked', sess: s } : { do: 'step', sess: s, next };
  const did = Object.values(s.sets || {}).some(n => n > 0) || steps.some(st => setsDone(s, st, logged) > 0);
  return did ? { do: 'checkin', sess: { ...s, end: 'finished' } } : { do: 'nothing', sess: null };
}

// "Easier" (31 Dec 2026): one tap halves what is left of THIS exercise, today only. It can never add anything, change the
// exercise, or move a phase. Half is judgement [J], and the physio has not seen the button yet, so it stays OFF
// (docs/clinical-review/training-rehab.md). Pain is still "Stop / This hurts", never this.
export const EASIER_REVIEWED = false;
export const canEase = st => ['reps', 'hold', 'time'].includes(st?.kind) && (st.reps > 1 || st.secs > 1);
export const easier = (s, st) => (canEase(st) ? { ...s, easier: { ...(s.easier || {}), [st.key]: true } } : s);
export const isEased = (s, st) => !!s?.easier?.[st?.key];
export const easeStep = (s, st) => (!isEased(s, st) ? st : { ...st, ...(st.reps ? { reps: Math.ceil(st.reps / 2) } : {}), ...(st.secs ? { secs: Math.ceil(st.secs / 2) } : {}) });
