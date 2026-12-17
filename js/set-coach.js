// Everyday coaching around one set (QK movement brief, 15 Dec 2026, section 2): what the person hears during the set,
// what they read in the rest timer, which reps are worth replaying, and what the app may change before the next set.
//
//  • During a rep: only timely cues and tracking. Nothing about load is ever changed while a set is under way.
//  • Between sets: low-consequence, reversible changes the person has pre-allowed (a longer rest, within bounds)
//    happen on their own; anything consequential (load, reps) is a proposal with Accept / Keep original / Edit / Undo.
//  • Evidence that is invalid (camera blocked, tracking lost) or missing (no wearable data) has no influence. Missing
//    sleep is unknown, not poor. Discomfort follows the existing pain route before any progression.
//  • No automatic fatigue label, no exact reps-in-reserve, one-rep max or physiological fatigue inferred from video.
//  • A cue is tried, then judged on the next comparable reps; useful cues are remembered, failing ones are dropped.
//    A change that followed a cue is not proof the cue caused it: the record says "followed", not "caused".
//
// Pure: no DOM, storage or clock reads. Tested by tests/set-coach.test.mjs (Q04, Q05). Every number is [J].
import { liftClass, stepKg, roundLoad, fmtW } from './progression.js';

export const COACH_VERSION = 'set-coach-1';
export const SHALLOWER_DEG = 10; // [J] "shallower" only beyond this, never on one rep
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };

/**
 * The one line in the rest timer. reps: [{ assessed, minAngle?, durationMs? }]. Never padded: when nothing stands out
 * it says only the counts. Example: "10 reps completed. I could check 8. Your last two were shallower."
 */
export function setReview({ completed = 0, reps = [], deeperIsLower = true } = {}) {
  const a = reps.filter(r => r.assessed && Number.isFinite(r.minAngle));
  const parts = [`${completed} ${completed === 1 ? 'rep' : 'reps'} completed.`];
  if (a.length < completed) parts.push(a.length ? `I could check ${a.length}.` : 'I couldn\'t check these reps, so there is no form note this time.');
  let note = null;
  if (a.length >= 4) {
    const early = median(a.slice(0, -2).map(r => r.minAngle)), last2 = a.slice(-2).map(r => r.minAngle);
    const shallower = last2.every(v => (deeperIsLower ? v - early : early - v) >= SHALLOWER_DEG);
    if (shallower) note = 'Your last two were shallower.';
  }
  if (note) parts.push(note, 'Watch the replay or continue.');
  return { text: parts.join(' '), note, checked: a.length, completed };
}

/** First, last, most consistent and most changed of the reps that were checked. No picks from unchecked reps. */
export function replayPicks(reps = []) {
  const a = reps.map((r, i) => ({ ...r, i })).filter(r => r.assessed && Number.isFinite(r.minAngle));
  if (!a.length) return [];
  const m = median(a.map(r => r.minAngle)), dev = r => Math.abs(r.minAngle - m);
  const picks = [['first', a[0]], ['last', a[a.length - 1]]];
  const rest = a.slice(1, -1); // most consistent / most changed are chosen from the reps in between, so they add something
  if (rest.length) {
    picks.push(['most consistent', [...rest].sort((x, y) => dev(x) - dev(y))[0]]);
    const ch = [...a].sort((x, y) => dev(y) - dev(x))[0]; if (dev(ch) >= SHALLOWER_DEG) picks.push(['most changed', ch]);
  }
  const seen = new Set();
  return picks.filter(([, r]) => !seen.has(r.i) && seen.add(r.i)).map(([why, r]) => ({ why, rep: r.i }));
}

/**
 * Cue decisions for one set. state is plain data (kept between sets for preferences).
 * ev: { safety?: string, tracking?: 'ok'|'lost', faults: [faultId|null per comparable rep so far], tempoSlowOk?: bool }.
 * prefs.mode: 'voice+visual' | 'visual' | 'minimal' (safety and tracking only) | 'tracking' (tracking only).
 * cues: { [faultId]: [primaryCue, alternativeCue?] } reviewed exercise cues.
 */
export const CUE = { persist: 2, window: 3, gapReps: 3, maxFails: 2 }; // [J]
export function newCueState(prefs = {}) { return { prefs: { mode: 'voice+visual', ...prefs }, pending: null, lastAt: -Infinity, fails: {}, helped: {}, stopped: {} }; }
export function nextCue(state, ev, cues = {}) {
  const st = structuredClone(state), rep = ev.faults.length, mode = st.prefs.mode;
  const out = (cue, kind) => ({ state: st, cue: cue ? { text: cue, kind, voice: mode === 'voice+visual' } : null });
  if (ev.safety) return out(ev.safety, 'safety'); // the existing safety handling always comes first
  if (ev.tracking === 'lost') return out(mode === 'minimal' || mode === 'tracking' || mode === 'visual' || mode === 'voice+visual' ? 'Step back into view.' : null, 'tracking');
  // Judge a cue already given: did the next comparable reps change? ("followed", never "caused")
  if (st.pending && rep - st.pending.at >= CUE.window) {
    const after = ev.faults.slice(st.pending.at, st.pending.at + CUE.window), f = st.pending.fault;
    const still = after.filter(x => x === f).length >= CUE.persist;
    if (still) { st.fails[f] = (st.fails[f] || 0) + 1; if (st.fails[f] >= CUE.maxFails) st.stopped[f] = true; }
    else st.helped[f] = st.pending.text;
    st.pending = null;
  }
  if (mode === 'minimal' || mode === 'tracking') return out(null);
  if (st.pending || rep - st.lastAt < CUE.gapReps) return out(null); // one cue at a time, with space between
  const recent = ev.faults.slice(-CUE.window).filter(Boolean);
  const top = Object.entries(recent.reduce((m, f) => ({ ...m, [f]: (m[f] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0];
  if (!top || top[1] < CUE.persist) return out(null); // one poor rep is not a pattern
  const f = top[0];
  if (f === 'slow' && ev.tempoSlowOk) return out(null); // a prescribed slow tempo is never "fatigue" and never hurried
  if (st.stopped[f] || !cues[f]) return out(null);
  const text = st.helped[f] || (st.fails[f] ? cues[f][1] : cues[f][0]);
  if (!text) { st.stopped[f] = true; return out(null); } // no reviewed alternative: stop prompting
  st.pending = { fault: f, at: rep, text }; st.lastAt = rep;
  return out(text, 'technique');
}

export const REST = { extraMax: 120, step: 60 }; // [J] seconds a longer rest may add on its own

/**
 * Between two sets. target: { kg, reps }, done: { reps, rir (the person's own answer, or null) },
 * evidence: [{ id, kind: 'camera'|'wearable'|'manual', valid, slowing?, sleep? }], discomfort: bool, item, unit, rest (s).
 * Returns { auto: [...applied on their own], proposals: [...need a choice], used: [evidence ids], ignored: [...], explain }.
 */
export function betweenSets({ target, done, evidence = [], discomfort = false, item = null, unit = 'kg', rest = 120, inSet = false, prefs = { autoRest: true } } = {}) {
  if (inSet) return { auto: [], proposals: [], used: [], ignored: [], explain: [], note: 'No changes during a set.' };
  const used = evidence.filter(e => e.valid !== false && e.kind !== 'wearable'); // a wearable alone never changes a set
  const ignored = evidence.filter(e => !used.includes(e)).map(e => ({ id: e.id, why: e.valid === false ? 'not reliable this time' : 'not used for set changes' }));
  if (discomfort) return { auto: [], proposals: [], used: [], ignored, safety: 'pain-check', explain: ['You said something hurts. Let\'s do the quick pain check before anything else.'] };
  const short = target.reps - done.reps, slowing = used.some(e => e.kind === 'camera' && e.slowing);
  const hard = done.rir === 0 || short >= 2; // [J]
  const auto = [], proposals = [], explain = [];
  if (hard && prefs.autoRest) {
    const add = Math.min(REST.extraMax, REST.step * (short >= 2 ? 2 : 1));
    auto.push({ kind: 'rest', from: rest, to: rest + add, undo: { kind: 'rest', to: rest } });
    explain.push(`Rest set to ${rest + add} s (you can change it).`);
  }
  if (short >= 2 && done.rir != null && done.rir <= 1) {
    const cls = liftClass(item) || 'mid', st = stepKg(cls, unit);
    const kg = roundLoad(target.kg - st * (short >= 3 ? 2 : 1), cls, unit);
    const why = [`${done.reps} of ${target.reps} reps`, `you said ${done.rir} left in the tank`, ...(slowing ? ['your last reps the camera checked were slower'] : [])];
    proposals.push({ kind: 'load', options: ['accept', 'keep', 'edit'], default: 'keep', from: { kg: target.kg, reps: target.reps }, to: { kg, reps: target.reps }, text: `Next set: ${fmtW(kg, unit)} × ${target.reps}?`, why, evidence: used.map(e => e.id) });
    explain.push(`Because: ${why.join(', ')}.`);
  } else if (short >= 2 && done.rir == null) {
    proposals.push({ kind: 'ask', question: 'How many more good reps could you have done?', options: ['0', '1', '2', '3+'] }); // the one question needed
  } else if (short >= 2) {
    explain.push('You had reps left, so the weight stays. Aim for the target again.');
  }
  return { auto, proposals, used: used.map(e => e.id), ignored, explain };
}

/** A reply computed for the rest before set N (reply.beforeSet = N) is dropped once set N has started: a late server
 *  answer can never change a set already begun. startedSets: how many sets of this exercise have begun. */
export const acceptReply = (reply, { startedSets = 0 } = {}) => Number.isInteger(reply?.beforeSet) && startedSets < reply.beforeSet;
