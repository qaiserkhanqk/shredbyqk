// Two checks of the same joint: the camera, then the phone held on the limb (or the other way round). QK, 30 Dec 2026:
// "Yes, build them" (camera accuracy, step 4) and 31 Dec 2026: "build everything".
// One phone cannot film and sit on the limb at once, so the two readings are taken one after the other and compared:
//  - they are within the app's own margin: nothing changes, and the result says so;
//  - they differ by more: the disagreement stays OPEN until both are done again and match, or a clinician's reading is
//    added. While it is open, phase checks (js/rehab.js) and the range plan (js/rehab-range.js) use the most cautious
//    reading of the newest pair and anything after it. Someone whose two ways always differ is judged on the worse of
//    the newest two, so they can still move on. Waiting, an uploaded clip or a typed-in number does not close it.
// This can only make a phase check harder to pass or a plan more careful. The two are never averaged: that hides the bad
// one. Goals that accept only measured readings (sensorOnly) already ignore the camera, and still do.
import { errorFor } from './assess.js';
import { notAResult } from './ir-range-hold.js';

/** Knee and shoulder only: the joints both ways can measure. */
export const TWO_CHECK = Object.freeze(['kneeFlexion', 'kneeExtension', 'shoulderFlexion', 'shoulderAbduction']);
/** [J] Two readings further apart than this are two different moments (warmer joint, more pain), not one check done twice. */
export const TOGETHER_MS = 15 * 60e3;
const way = t => (t?.method === 'sensor' ? 'sensor' : t && (t.method == null || t.method === 'camera') ? 'camera' : null);
/** A result's value for one side: the camera's sideways shoulder raise measures both arms at once, the phone one at a time. */
export const valueOn = (t, side) => (!t || !side ? null : Number.isFinite(t[side]) ? t[side] : t.side === side && Number.isFinite(t.value) ? t.value : null);
const usable = (t, side) => !!t && TWO_CHECK.includes(t.test) && !t.skipped && Number.isFinite(t.at) && t.source !== 'file' && !!way(t) && !notAResult(t) && valueOn(t, side) != null;

/** Every comparison made for one joint and side, in order, and the disagreement still open (null when there is none). */
export function history(tests = [], test, side) {
  const rows = (tests || []).filter(t => t?.test === test && Number.isFinite(t.at)).map((t, i) => [t, i]).sort((a, b) => a[0].at - b[0].at || a[1] - b[1]).map(x => x[0]);
  const band = Math.max(errorFor(test, 'camera'), errorFor(test, 'sensor')), pairs = []; let cur = {}, open = null;
  for (const t of rows) {
    if (t.method === 'clinician' && valueOn(t, side) != null) { cur = {}; open = null; continue; } // measured by a clinician: settled
    if (!usable(t, side)) continue;
    const w = way(t), o = cur[w === 'camera' ? 'sensor' : 'camera']; cur = { ...cur, [w]: t };
    if (!o || t.at - o.at > TOGETHER_MS) continue;
    const diff = Math.round(Math.abs(valueOn(o, side) - valueOn(t, side)) * 10) / 10, agree = diff <= band;
    pairs.push({ agree, diff, band, camera: valueOn(cur.camera, side), sensor: valueOn(cur.sensor, side), rows: [cur.camera, cur.sensor] });
    if (agree) open = null; else { open = { since: Math.min(o.at, t.at) }; cur = {}; } // both have to be done again; a newer pair replaces the older one, so nobody is held by an old reading
  }
  return { pairs, open };
}
/** The latest comparison rec took part in, or null. */
export const compare = (tests, rec, side = rec?.side) => (rec ? history(tests, rec.test, side).pairs.filter(p => p.rows.includes(rec)).slice(-1)[0] || null : null);
/**
 * The readings as a decision may use them: while a disagreement is open, every reading of that side since it opened
 * counts as the most cautious of them. Stored records are never changed. op: '>=' when more is better, else '<='.
 */
export function settled(tests = [], test, op, sides = ['L', 'R']) {
  if (!TWO_CHECK.includes(test)) return tests;
  let out = tests;
  for (const side of sides) {
    const { open } = history(tests, test, side); if (!open) continue;
    const since = t => t?.test === test && t.at >= open.since && valueOn(t, side) != null;
    const worst = tests.filter(since).reduce((a, b) => ((op === '>=' ? valueOn(b, side) < valueOn(a, side) : valueOn(b, side) > valueOn(a, side)) ? b : a)), v = valueOn(worst, side);
    out = out.map((t, i) => (!since(tests[i]) ? t : Number.isFinite(t[side]) ? { ...t, [side]: v } : { ...t, value: v, method: worst.method || 'camera' }));
  }
  return out;
}
export const isOpen = (tests, test, side) => !!history(tests, test, side).open;
/** What the person reads after the second check. */
export const twoCheckLine = c => (!c ? '' : c.agree ? `The two checks are close: camera ${c.camera}°, phone ${c.sensor}°.` : `The two checks are ${c.diff}° apart: camera ${c.camera}°, phone ${c.sensor}°. Do both again.`);
/** The way still to do for this result, or null: 'sensor' | 'camera'. */
export const otherWay = (tests, rec, side = rec?.side) => (usable(rec, side) && !compare(tests, rec, side) ? (way(rec) === 'camera' ? 'sensor' : 'camera') : null);
/** Which side a result is talked about on: its own; when both arms were filmed, one that has a second check (the one that differs first), else the injured one, else the stiffer. */
export function sideFor(tests, rec, injured = null) {
  if (rec.side) return rec.side;
  const got = ['L', 'R'].map(s => [s, compare(tests, rec, s)]).filter(x => x[1]);
  return (got.find(x => !x[1].agree) || got[0])?.[0] || injured || (rec.L != null && rec.R != null ? (rec.L <= rec.R ? 'L' : 'R') : null);
}
/** The same pair as two readings for the learning record (js/clip-mark.js): the phone is a second reading, never the truth. */
export const asReadings = (key, c) => (c ? [{ model: 'camera', answers: { [key]: c.camera } }, { model: 'phone on limb', answers: { [key]: c.sensor } }] : []);
