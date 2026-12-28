// Joint pain flags after a workout (QK, 2026-12-05: "like RP Hypertrophy"). Pure; tested by tests/jointflag.test.mjs.
//
// After a session the lifter can mark one exercise with "joint pain" and the area (elbow, shoulder, wrist, knee,
// lower back, hip). This is a note from the lifter, not a measurement and not a diagnosis. What the app does with it:
//  - next time that exercise comes up, it offers a related exercise for the same muscles that loads that joint
//    differently (different equipment, grip or movement), and the lifter can keep the original;
//  - the same joint flagged in 2 or more training sessions in a row is a pattern worth checking, so a calm note points
//    to the Rehab area and to a qualified professional;
//  - the flags go in the weekly message to the coach.
// Areas use the keys of personal.js PAIN, so the same "keep load away from this area" rules pick the swap.
import { PAIN, hurts } from './personal.js';
import { alternatives } from './refresh.js';

const DAY = 864e5;
export const AREAS = Object.freeze([
  { key: 'elbow', label: 'Elbow' }, { key: 'shoulder', label: 'Shoulder' }, { key: 'wrist', label: 'Wrist' },
  { key: 'knee', label: 'Knee' }, { key: 'back', label: 'Lower back' }, { key: 'hip', label: 'Hip' },
]);
export const areaLabel = key => AREAS.find(a => a.key === key)?.label || key;
/** How long a flag still prompts a swap offer (6 weeks). */
export const FRESH_DAYS = 42;

/** Joint-pain flags for the coach (profiles.pain_flags): the last `days` days, newest first, with the exercise's name and
 *  the area in words, in the { at, ex, joint } shape the weekly summary reads. */
export function forSync(list, lib = {}, { now = Date.now(), days = 14 } = {}) {
  return (list || []).filter(f => f && f.at <= now && now - f.at <= days * 864e5)
    .sort((a, b) => b.at - a.at).slice(0, 40)
    .map(f => ({ at: f.at, ex: lib[f.ex]?.name || f.ex, joint: areaLabel(f.area).toLowerCase() }));
}
const dayOf = t => new Date(t).toDateString();

/* ---------- The weight hold (27 Dec 2026: one rule for every place that fills in a weight) ---------- */
/** How long a flag holds that exercise at the last weight. */
export const HOLD_DAYS = 14;
export const HOLD_WHY = 'No increase today: joint pain was flagged on this exercise. Same as last time.';
export const holds = (list, ex, now = Date.now()) => (list || []).some(x => x.ex === ex && now - x.at < HOLD_DAYS * DAY);
/** The held weight: the last working set before today. null = no hold, or nothing lifted yet to hold it at. */
export function heldKg(list, sessions, ex, now = Date.now()) {
  if (!holds(list, ex, now)) return null;
  const t0 = new Date(now).setHours(0, 0, 0, 0);
  return [...(sessions || [])].reverse().find(s => s.ex === ex && s.kg > 0 && !s.demo && s.type !== 'W' && s.at < t0)?.kg ?? null;
}
/** Was this set done while its exercise was held? Such a set, lighter than the member's own weight, does not end that weight. */
export const doneHeld = (list, s) => (list || []).some(x => x.ex === s.ex && x.at <= s.at && s.at - x.at < HOLD_DAYS * DAY);

/** Record a flag: one per exercise per day (tapping another area changes it; area null removes it). New list. */
export function record(list, ex, area, at = Date.now()) {
  const rest = (list || []).filter(x => !(x.ex === ex && dayOf(x.at) === dayOf(at)));
  return (area && PAIN[area] ? [...rest, { at, ex, area }] : rest).slice(-200);
}
/** The flag on one exercise on the day of `at`, or null. */
export const flagOn = (list, ex, at = Date.now()) => (list || []).find(x => x.ex === ex && dayOf(x.at) === dayOf(at)) || null;

/** The newest flag for this exercise from an EARLIER day, within FRESH_DAYS, unless the lifter chose to keep the
 *  exercise after it (keep = time of that choice). */
export function openFlag(list, ex, { now = Date.now(), keep = 0 } = {}) {
  const t0 = new Date(now).setHours(0, 0, 0, 0);
  const f = (list || []).filter(x => x.ex === ex && x.at < t0 && now - x.at < FRESH_DAYS * DAY).sort((a, b) => b.at - a.at)[0];
  return f && !(keep > f.at) ? f : null;
}

/**
 * Up to n related exercises for the same muscles that keep load away from the flagged area: first the usual close
 * alternatives, best when the equipment or movement differs from the original (that is what changes the load on the
 * joint); then anything with the same main muscle. `ok(id)` filters for the lifter's equipment and other limits.
 */
export function swapFor(lib, id, area, { avoid = [], exclude = [], ok = () => true, n = 3 } = {}) {
  const me = lib[id]; if (!me) return [];
  const fine = x => x && x !== id && lib[x] && !lib[x].rehab && !exclude.includes(x) && !avoid.includes(x) && !hurts(lib, x, [area]) && ok(x);
  const differs = x => (lib[x].equipment !== me.equipment ? 2 : 0) + (lib[x].pattern !== me.pattern ? 1 : 0);
  const close = alternatives(id, lib, { avoid, exclude, n: 30 }).filter(fine);
  const wide = Object.values(lib).filter(x => (x.kind || 'gym') === (me.kind || 'gym') && x.muscles?.[0] === me.muscles?.[0]).map(x => x.id).filter(x => fine(x) && !close.includes(x));
  const rank = xs => xs.map((x, i) => ({ x, s: differs(x) * 10 - i })).sort((a, b) => b.s - a.s).map(o => o.x);
  return [...rank(close), ...rank(wide)].slice(0, n);
}

/**
 * Areas flagged in the last `min` training sessions in a row (2 by default), newest session first.
 * @param days training day timestamps (any time in each day), e.g. one per logged session.
 * @returns [{ area, count }] where count = sessions in a row ending with the most recent session.
 */
export function streaks(list, days, { min = 2 } = {}) {
  const order = [...new Set((days || []).map(dayOf))].map(d => new Date(d).getTime()).sort((a, b) => b - a).map(dayOf);
  const byDay = new Map(); for (const f of list || []) { const d = dayOf(f.at); if (!byDay.has(d)) byDay.set(d, new Set()); byDay.get(d).add(f.area); }
  const out = [];
  for (const a of AREAS) {
    let c = 0; for (const d of order) { if (byDay.get(d)?.has(a.key)) c++; else break; }
    if (c >= min) out.push({ area: a.key, count: c });
  }
  return out;
}
/** The calm note for a repeated area. No diagnosis; points to Rehab and to a professional. */
export const patternNote = ({ area, count }) => `${areaLabel(area)} pain flagged in your last ${count} sessions. That is a pattern worth checking. The Rehab area has gentle options, and a physiotherapist or doctor can take a proper look.`;

/** Lines for the weekly coach message: exercises flagged in the last 7 days and the area, with how many sessions. */
export function coachLines(list, lib, { now = Date.now(), days = 7 } = {}) {
  const g = new Map();
  for (const f of list || []) {
    if (now - f.at > days * DAY || f.at > now) continue;
    const k = `${f.ex}|${f.area}`; g.set(k, (g.get(k) || new Set()).add(dayOf(f.at)));
  }
  return [...g.entries()].map(([k, s]) => { const [ex, area] = k.split('|'); return `${lib[ex]?.name || ex}: ${areaLabel(area).toLowerCase()} pain flagged${s.size > 1 ? ` (${s.size} sessions)` : ''}`; });
}
