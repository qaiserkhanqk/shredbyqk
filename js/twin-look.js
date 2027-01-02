// What the twin on Home may show (QK, 27 Dec 2026). Pure: no DOM, storage, network or clock of its own.
//   bodyFor(S)     which saved measurements shape the body, or the neutral body and why
//   thenNow(S)     the first and newest real measurement, for the slider; never a guess for a missing one
//   signalsFor(S)  the areas that light up, each from one record the member gave or the app measured
//   unchecked(S)   what nobody has checked yet, said plainly
// It says what is recorded, never what is failing. It gives no score, no "ideal" and no opinion of a size. Cycle,
// pregnancy, blood results, mental health and genes never light up on Home (js/twin-consent.js NEVER_JOINED unchanged).
import { healthFlagsOf, conditionOf, FOOD_DETAILS } from './health-profile.js';
import { sexOf } from './person.js'; // a sex counts only when the person gave it: sign-up stores 'male' for "prefer not to say"
import { maternalNow } from './lifestage.js';
import { allWeights } from './adapt.js';
import { waistLog } from './whtr.js';
import { SORE_MUSCLES, WORKED_MUSCLES } from './twin-muscles.js';
import { painAreas } from './train-guard.js';

const DAY = 864e5;
export const TRAINED_H = 48; // [J] how long worked muscles stay lit
export const MAX_ON_HOME = 5; // [J] more than this and the picture stops being readable; the list holds the rest
export const minorOf = S => { const p = S?.profile || {}; return p.ageBand === 'under18' || (+p.age > 0 && +p.age < 18); };
/** Why the body must stay neutral: 'minor', 'stage', 'choice', or ''. */
export function neutralWhy(S) {
  if (minorOf(S)) return 'minor'; if (maternalNow(S)) return 'stage';
  if (S?.prefs?.twin?.neutral === true || [...healthFlagsOf(S)].some(f => /eating|anorex|bulimi/i.test(f))) return 'choice'; return '';
}
const weightsOf = S => { const p = S?.profile || {}, l = allWeights(S || {}).filter(w => +w.kg >= 30 && +w.kg <= 250 && w.at > 0).map(w => ({ at: +w.at, kg: +w.kg })).sort((a, b) => a.at - b.at); return l.length ? l : +p.weightKg > 0 ? [{ at: 0, kg: +p.weightKg }] : []; };
/** → { m: what js/twin-body.js shapeFor reads, neutral: '' | why } */
export function bodyFor(S) {
  const p = S?.profile || {}, why = neutralWhy(S); if (why === 'minor') return { m: {}, neutral: why }; if (why) return { m: { sex: sexOf(p) }, neutral: why };
  return { m: { sex: sexOf(p), age: +p.age || null, heightCm: +p.heightCm || null, weightKg: weightsOf(S).at(-1)?.kg ?? null, waistCm: waistLog(S).at(-1)?.cm ?? (+p.waistCm || null) }, neutral: '' };
}
/** Two real points in time at least two weeks apart, or null. A waist is used only when one was saved within 14 days of that weight. */
export function thenNow(S) {
  if (neutralWhy(S)) return null; const w = weightsOf(S).filter(x => x.at > 0); if (w.length < 2 || w.at(-1).at - w[0].at < 14 * DAY) return null;
  const base = bodyFor(S).m, near = at => waistLog(S).filter(x => Math.abs(x.at - at) <= 14 * DAY).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0]?.cm ?? null;
  const a = near(w[0].at), b = near(w.at(-1).at), both = a && b; // a waist at one end only would invent a change
  const at = (x, cm) => ({ at: x.at, m: { ...base, weightKg: x.kg, waistCm: both ? cm : null } }); return { then: at(w[0], a), now: at(w.at(-1), b) };
}
/* ---------- Areas ---------- */
// js/personal.js PAIN keys → [name, joint on the mesh, radius in metres, forward, up]. Side 'mid' has no left or right.
const SPOT = Object.freeze({ shoulder: ['Shoulder', 'shoulder', 0.10], elbow: ['Elbow', 'elbow', 0.075], wrist: ['Wrist', 'hand', 0.07], hip: ['Hip', 'hip', 0.11, 0.05], groin: ['Groin', 'hip', 0.08, 0.06, -0.05], knee: ['Knee', 'knee', 0.095, 0.03], ankle: ['Ankle', 'ankle', 0.075, 0.02],
  shin: ['Shin', 'shin', 0.09, 0.03], calf: ['Calf', 'shin', 0.09, -0.03, 0.05], hamstring: ['Hamstring', 'thigh', 0.11, -0.06], back: ['Lower back', 'belly', 0.12, -0.10, -0.03], neck: ['Neck', 'neck', 0.08, -0.02], upperback: ['Upper back', 'upper', 0.13, -0.11, 0.04] });
export { SORE_MUSCLES, WORKED_MUSCLES };
/** Places seen only from behind: the twin turns round to show them. */
export const BEHIND = Object.freeze(['hamstring', 'calf', 'back', 'neck', 'upperback']);
// Muscles that cover the whole place light on their own; the others also glow at the joint or bone beneath.
const WHOLE = ['hamstring', 'calf', 'groin'];
/** Muscle name (with |L or |R when a side is known) → colour. The first signal wins, and an injury is always first. */
export function litOf(list) { const m = new Map(); for (const s of list) for (const n of s.lit || []) if (!m.has(n)) m.set(n, COLOUR[s.kind]); return m; }
/** The glowing points: none for a signal whose muscles already show the whole place. */
export const glowsOf = list => list.filter(s => !s.whole);
const MUSCLE = Object.freeze({ Chest: [['chest', 0.13, 0.10, 0.02]], Back: [['upper', 0.15, -0.11, 0.08]], Shoulders: [['shoulderL', 0.08], ['shoulderR', 0.08]], Biceps: [['armL', 0.07, 0.03], ['armR', 0.07, 0.03]], Triceps: [['armL', 0.07, -0.03], ['armR', 0.07, -0.03]], Forearms: [['foreL', 0.06], ['foreR', 0.06]],
  Quads: [['thighL', 0.12, 0.05], ['thighR', 0.12, 0.05]], Hamstrings: [['thighL', 0.11, -0.06], ['thighR', 0.11, -0.06]], Glutes: [['hipL', 0.11, -0.09], ['hipR', 0.11, -0.09]], Calves: [['shinL', 0.08, -0.04, 0.05], ['shinR', 0.08, -0.04, 0.05]], Core: [['belly', 0.12, 0.10, 0.02]] });
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** A named place on a body: the joints, plus the middles between them. */
export function placeOf(J, name) {
  const side = name.slice(-1), k = name.slice(0, -1);
  if (k === 'arm') return mix(J['shoulder' + side], J['elbow' + side], 0.55); if (k === 'fore') return mix(J['elbow' + side], J['hand' + side], 0.45); if (k === 'thigh') return mix(J['hip' + side], J['knee' + side], 0.5); if (k === 'shin') return mix(J['knee' + side], J['ankle' + side], 0.4);
  return J[name];
}
/** The glowing points of one signal on this body. */
export const spotsOf = (sig, J) => sig.spots.map(([n, r, z = 0, y = 0]) => { const p = placeOf(J, n); return { at: [p[0], p[1] + y, p[2] + z], r }; });
export const COLOUR = Object.freeze({ care: [1, 0.13, 0.10], told: [1, 0.70, 0.28], worked: [0.25, 0.95, 0.62], result: [0.50, 0.66, 1] });
const TUMMY = Object.freeze({ gut: ['Digestion', 'food'], ibs: ['Digestion', 'food'], coeliac: ['Digestion', 'food'], diabetes: ['Blood sugar', 'food'], diabetesT1: ['Blood sugar', 'food'], diabetesT2: ['Blood sugar', 'food'], prediabetes: ['Blood sugar', 'food'] });
const flagName = id => FOOD_DETAILS.find(d => d.id === id)?.label || conditionOf(id)?.label || id;
/**
 * o: { rehab: { area, side: 'L' | 'R' | null } of an active plan, muscles: { exerciseId: [groups] }, results: [{ id: 'sleep' | 'brain' | 'heart', text }] }
 * → [{ id, kind: 'care' | 'told' | 'worked' | 'result', icon, name, line, go, spots }], most important first.
 */
export function signalsFor(S, o = {}, now = Date.now()) {
  const out = [], pain = painAreas(S, { rehabArea: o.rehab?.area || null }), own = o.rehab ? painAreas({ rehab: S?.rehab, profile: {} }, { rehabArea: o.rehab.area }) : [];
  // 'Upper back' is stored under the workout builder's 'neck' key; the picture must not show a neck for it.
  const p = S?.profile || {}, lim = p.limitationNone ? '' : p.limitation?.area || p.limitation, told = (p.pain || []).includes('neck') && !(p.painFromLimit || []).includes('neck'), said = S?.prefs?.twin?.sides || {};
  for (const key of pain) {
    const mine = own.includes(key), k = key === 'neck' && !told && (mine ? o.rehab.area : lim) === 'Upper back' ? 'upperback' : key, s = SPOT[k]; if (!s) continue; const [name, joint, r, z = 0, y = 0] = s, mid = ['neck', 'belly', 'upper'].includes(joint), side = mid ? null : (mine && o.rehab.side) || (['L', 'R'].includes(said[k]) ? said[k] : null), one = J => [J, r, z, y], names = SORE_MUSCLES[k] || [];
    out.push({ id: k, kind: 'care', icon: 'care', name, line: mine ? `${side ? `${side === 'L' ? 'Left' : 'Right'} side. ` : ''}In your rehab plan.` : side === 'L' ? 'Left side. You told us it is sore.' : side === 'R' ? 'Right side. You told us it is sore.' : mid ? 'You told us it is sore.' : 'You told us it is sore. No side was given.', go: 'rehab', ask: !mid && !(mine && o.rehab.side), side, lit: side ? names.map(n => `${n}|${side}`) : names, whole: WHOLE.includes(k), spots: mid ? [one(joint)] : side ? [one(joint + side)] : [one(joint + 'L'), one(joint + 'R')] });
  }
  const flags = healthFlagsOf(S), by = new Map(); for (const f of flags) if (TUMMY[f]) { const [name, go] = TUMMY[f]; if (!by.has(name)) by.set(name, { go, ids: [] }); by.get(name).ids.push(f); }
  for (const [name, { go, ids }] of by) { const best = ids.filter(i => !(i === 'diabetes' && ids.some(x => /^diabetesT/.test(x))) && !(i === 'gut' && ids.length > 1)); out.push({ id: name === 'Digestion' ? 'digestion' : 'sugar', kind: 'told', icon: name === 'Digestion' ? 'tummy' : 'drop', name, line: `You told us: ${(best.length ? best : ids).map(flagName).join(', ')}.`, go, spots: [['belly', 0.13, 0.12, name === 'Digestion' ? -0.05 : 0.03]] }); }
  const worked = new Map(); for (const x of S?.sessions || []) if (x && !x.demo && now - x.at < TRAINED_H * 36e5 && x.at <= now) for (const m of (o.muscles?.[x.ex] || []).slice(0, 1)) worked.set(m, (worked.get(m) || 0) + 1);
  const top = [...worked].filter(([m]) => MUSCLE[m]).sort((a, b) => b[1] - a[1]).slice(0, 2); // the main muscle of each set
  for (const [m] of top) out.push({ id: 'm-' + m.toLowerCase(), kind: 'worked', icon: 'worked', name: m, line: 'Trained in the last two days.', go: 'train', lit: WORKED_MUSCLES[m], whole: true, spots: MUSCLE[m] });
  for (const r of o.results || []) if (r?.text) out.push({ id: r.id, kind: 'result', icon: r.id, name: { sleep: 'Sleep', brain: 'Brain', heart: 'Heart' }[r.id], line: r.text, go: { sleep: 'sleep', brain: 'brain', heart: 'vitals' }[r.id], spots: r.id === 'heart' ? [['chest', 0.09, 0.10]] : [['head', 0.10, 0.04, 0.07]] });
  return out;
}
/** What Home draws: problems first; results stay in the list, because the rings beside the twin already show them. */
/** Labels on the twin never lie on each other (1 Jan 2027: "Hamstrings" was drawn over "Glutes"). at: [x, y] as shares of the
 *  stage, in order; the first keeps its place and a later one moves up or down to the nearest free height. */
export function spread(at, { dx = .45, dy = .13, top = .07, end = .82 } = {}) {
  const out = []; for (const [x, y0] of at) { let y = y0; for (let n = 0; n < 150; n++) { const k = n % 2 ? -(n + 1) / 2 : n / 2, t = y0 + k / 100; if (k && (t < top || t > end)) continue; if (out.every(q => Math.abs(q[0] - x) >= dx || Math.abs(q[1] - t) >= dy - 1e-9)) { y = t; break; } } out.push([x, y]); } return out;
}
export const onHome = list => list.filter(s => s.kind !== 'result').slice(0, MAX_ON_HOME);
/** Plain words for what has not been checked. Never a warning, only a gap. */
export function unchecked(S, o = {}) {
  const has = new Set((o.results || []).filter(r => r?.text).map(r => r.id)), b = bodyFor(S), out = []; if (!has.has('sleep')) out.push('sleep'); if (!has.has('brain')) out.push('brain'); if (!has.has('heart')) out.push('heart');
  if (!b.neutral) { if (!b.m.weightKg || !b.m.heightCm) out.push('height and weight'); if (!b.m.waistCm) out.push('waist'); } return out;
}
