// How each muscle felt after a workout → next sessions' sets for that muscle; and one lift that has stalled.
// QK, 2026-12-05 ("like RP Hypertrophy"). Pure; tested by tests/musclefeel.test.mjs.
//
// Weekly sets per muscle: more hard sets build more muscle up to a point (Schoenfeld et al. 2017, J Sports Sci
// 35:1073), and how many a person recovers from differs. So after a workout the lifter rates each main muscle
// trained: Easy (+1), Just right (0) or Too much (−1). Within this month's block the answers add up, capped at
// ±2 sets, and the change goes on the first exercise for that muscle in each session. It starts again at 0 each
// month, and light / deload weeks ignore it. Never below 1 set.
//
// A stalled lift: its best estimated 1-rep max hasn't gone up for 3 sessions in a row (sets of 12 reps or fewer,
// warm-ups left out). Then the lifter is offered a reset (10% lighter, build back up: the usual fix for a stalled
// linear progression) or a swap to a similar exercise.
import { e1rm } from './bests.js';
import { isVoid } from './evidence.js';

export const FEEL = Object.freeze([{ v: 1, label: 'Easy' }, { v: 0, label: 'Just right' }, { v: -1, label: 'Too much' }]);
export const MAX_ADJ = 2;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** The main muscles of today's exercises (each exercise's first muscle), in order, at most `max`. */
export function mainMuscles(exIds, lib, max = 4) {
  const out = [];
  for (const id of exIds) { const m = lib[id]?.muscles?.[0]; if (m && m !== 'Full body' && !out.includes(m)) out.push(m); }
  return out.slice(0, max);
}
/** Record one answer: one per muscle per day (a second tap changes it). Returns the new list. */
export function record(list, muscle, v, at = Date.now()) {
  const day = new Date(at).toDateString();
  return [...(list || []).filter(x => !(x.muscle === muscle && new Date(x.at).toDateString() === day)), { at, muscle, v }].slice(-300);
}
/** Overall feel of the workout from the muscle answers (for the existing "how was it" memory). */
export function overall(answers) {
  const vs = Object.values(answers || {}); if (!vs.length) return null;
  return vs.includes(-1) ? 'hard' : vs.every(v => v === 1) ? 'easy' : 'right';
}
/** Set change per muscle since `since` (this month's block): { Chest: 1, Back: -1 } (zeros left out). */
export function setAdjust(list, since = 0) {
  const sum = {};
  for (const x of list || []) if (x.at >= since) sum[x.muscle] = clamp((sum[x.muscle] || 0) + x.v, -MAX_ADJ, MAX_ADJ);
  return Object.fromEntries(Object.entries(sum).filter(([, v]) => v));
}
/**
 * 27 Dec 2026 (best-app gaps, no new question): the same answers, with a memory longer than one month and a check against
 * the lifts themselves. Rules, all [J] for QK:
 *   - a muscle that ended last month at the limit (+2 or -2) starts this month one set that way, not from zero;
 *   - no set is added for a muscle whose lifts are going down, however easy it felt. Cuts always stand.
 * Still at most MAX_ADJ sets either way, and light weeks, condition guards and rehab limits apply afterwards as before.
 */
export const CARRY_DAYS = 35;
export function blockAdjust(list, since = 0, { dropping: down = [] } = {}) {
  const cur = setAdjust(list, since), out = {};
  const prev = since > 0 ? setAdjust((list || []).filter(x => x.at < since), since - CARRY_DAYS * 864e5) : {};
  for (const m of new Set([...Object.keys(cur), ...Object.keys(prev)])) {
    let v = clamp((cur[m] || 0) + Math.trunc((prev[m] || 0) / MAX_ADJ), -MAX_ADJ, MAX_ADJ);
    if (v > 0 && down.includes(m)) v = 0;
    if (v) out[m] = v;
  }
  return out;
}
/** Muscles whose lifts are going down: the last 2 sessions of a lift both 5% or more under its best of the 6 weeks before. [J] */
export function dropping(sessions, lib, now = Date.now()) {
  const from = now - 42 * 864e5, mine = (sessions || []).filter(s => s.at >= from && s.kg > 0), out = new Set();
  for (const ex of new Set(mine.map(s => s.ex))) {
    const m = lib[ex]?.muscles?.[0]; if (!m || m === 'Full body' || out.has(m)) continue;
    const b = sessionBests(mine, ex); if (b.length < 4 || now - b[b.length - 1].at > 14 * 864e5) continue;
    const best = Math.max(...b.slice(0, -2).map(x => x.e1));
    if (b.slice(-2).every(x => x.e1 <= best * 0.95)) out.add(m);
  }
  return [...out];
}
/** Today's items with the change applied to the first exercise for each muscle: [[id, sets, ...], ...]. */
/** 26 Dec 2026 (audit M06): "no added sets" (a condition guard or an active rehab plan) keeps the cuts and drops the extras. */
export const capAdjust = (adj, noAdd) => (noAdd ? Object.fromEntries(Object.entries(adj || {}).filter(([, v]) => v < 0)) : adj || {});
/** The line after "how did that muscle feel?", true to what the plan will do. */
export function feelLine(muscle, d, { noAdd = false, held = false } = {}) {
  const m = muscle.toLowerCase();
  if (held && !noAdd) return `Noted. Your ${m} lifts have dipped lately, so no set is added yet.`;
  if (d > 0 && noAdd) return `Noted. No sets are added while your plan is being careful, so ${m} stays as planned.`;
  return d > 0 ? `Next ${m} sessions: +${d} set${d > 1 ? 's' : ''} on the first ${m} exercise.` : d < 0 ? `Next ${m} sessions: ${-d} set${d < -1 ? 's' : ''} fewer, for more recovery time.` : `${muscle}: staying with the plan.`;
}
export function applyAdjust(items, adj0, lib, { noAdd = false } = {}) {
  const adj = capAdjust(adj0, noAdd);
  const seen = new Set();
  const changed = [];
  const out = items.map(it => {
    const m = lib[it[0]]?.muscles?.[0], d = adj?.[m], sets = parseInt(it[1], 10);
    if (!d || seen.has(m) || !(sets > 0) || /^Sport · /.test(it[4] || '')) return it; // sport extras keep their dose
    seen.add(m);
    const ns = clamp(sets + d, 1, sets + MAX_ADJ);
    if (ns === sets) return it;
    changed.push({ id: it[0], muscle: m, from: sets, to: ns });
    return [it[0], ns, ...it.slice(2)];
  });
  return { items: out, changed };
}

/** Best estimated 1-rep max per training day for one lift, oldest first: [{ day, at, e1 }]. */
export function sessionBests(sessions, ex) {
  const by = new Map();
  for (const s of sessions || []) {
    if (s.ex !== ex || isVoid(s) || s.guided || s.type === 'W' || !(s.kg > 0)) continue;
    const e = e1rm(s.kg, s.reps); if (!e) continue;
    const d = new Date(s.at).toDateString(), cur = by.get(d);
    if (!cur || e > cur.e1) by.set(d, { day: d, at: s.at, e1: e });
  }
  return [...by.values()].sort((a, b) => a.at - b.at);
}
/** Stalled: the last 3 sessions all failed to beat the best before them by 1%. Returns { since, best } or null. */
export function stalled(sessions, ex, { n = 3 } = {}) {
  const b = sessionBests(sessions, ex); if (b.length < n + 1) return null;
  const before = Math.max(...b.slice(0, -n).map(x => x.e1)), recent = b.slice(-n);
  return recent.every(x => x.e1 <= before * 1.01) ? { since: recent[0].at, last: recent[n - 1].at, best: before } : null;
}
