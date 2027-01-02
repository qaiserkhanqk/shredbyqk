// One load-spike rule (audit fixes, 23 Dec 2026). Before this file there were three: 1.3 in js/load.js, 1.5 in
// js/brain-rules.js and js/coachperf.js, and a banded 1.3 / 1.5 in js/trainload.js, each on different inputs.
// Now: ONE function for "this week against your recent weeks", ONE threshold, and ONE list of what counts as load.
// Pure: no DOM, storage or clock (pass `now`). Tested in tests/loadone.test.mjs.
//
// What the ratio is NOT. Research does not support the acute:chronic ratio as an injury gauge (Impellizzeri 2020,
// PMID 32502973; see docs/audit/2026-12-22/R1-sport-science-rehab.md §3d). The threshold is [J]: a PROMPT to hold
// increases this week, listed for review in docs/clinical-review/training-rehab.md. No member-facing line may call it
// injury risk. The 1.3 figure is the upper edge of the band reported for team sports (Gabbett 2016, PMID 26758673),
// kept because it is the stricter of the app's old thresholds, not because it predicts anything.
import { saysSession } from './record-void.js';
const DAY = 864e5;
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export const SPIKE = 1.3;        // [J] this week ÷ the average of the three weeks before, above which the app prompts
export const LOW = 0.8;          // [J] well under the recent weeks (shown, never acted on)
export const MIN_CHRONIC = 50;   // under about 50 points a week of history the ratio is noise: not known
// Estimates for sessions that carry no effort rating [J]. They are flagged `est` and never shown as measured.
export const EST = Object.freeze({ runMinPerKm: 6.5, runRpe: 4, rehabMinutes: 20, rehabRpe: 3 });

/** Points of one entry: its own `au` when given, else minutes × effort (0–10). */
export const pointsOf = s => (Number.isFinite(+s?.au) && s.au != null ? Math.round(+s.au) : Math.round((+s?.rpe || 0) * (+s?.minutes || 0)));

/**
 * This week (the 7 calendar days ending today) against the average of the three weeks before.
 * @param list [{ at, rpe, minutes }] or [{ at, au }]
 * @returns { ratio: number|null, thisWeek, chronic, spike, low, pct (whole % above or below, or null) }
 */
export function acuteChronic(list, now = Date.now()) {
  const by = new Map();
  for (const s of list || []) { if (!s || !(s.at <= now)) continue; const k = dayKey(s.at); by.set(k, (by.get(k) || 0) + pointsOf(s)); }
  const week = w => { let t = 0; for (let i = 0; i < 7; i++) t += by.get(dayKey(now - (w * 7 + i) * DAY)) || 0; return t; };
  const thisWeek = week(0), chronic = (week(1) + week(2) + week(3)) / 3;
  if (chronic < MIN_CHRONIC) return { ratio: null, thisWeek, chronic, spike: false, low: false, pct: null };
  const ratio = thisWeek / chronic;
  return { ratio: +ratio.toFixed(2), thisWeek, chronic: Math.round(chronic), spike: ratio > SPIKE, low: ratio < LOW, pct: Math.round((ratio - 1) * 100) };
}

/**
 * Everything that counts as training load, oldest first: the rated sessions (S.loads), plus plan runs ticked done
 * (S.run.log) and rehab sessions (S.rehab.active.checkins) that have no rating of their own, at an estimated load
 * flagged `est`. A ticked run or rehab session on a day that already has a rating of that kind is not counted twice.
 * rehab: false leaves rehab sessions out (the coach payload: a rehab programme reaches a coach only when the member shares it).
 */
export function loadEntries(S, { now = Date.now(), rehab = true } = {}) {
  const rated = (S?.loads || []).filter(l => l && l.at <= now), out = [...rated];
  const has = (at, re) => rated.some(l => dayKey(l.at) === dayKey(at) && (re.test(l.kind || '') || Math.abs(l.at - at) < 3 * 3600e3));
  for (const r of S?.run?.log || []) if (r && r.at <= now && +r.km > 0 && !has(r.at, /run/i)) out.push({ at: r.at, kind: 'run', minutes: Math.round(+r.km * EST.runMinPerKm), rpe: EST.runRpe, est: true });
  if (rehab) for (const c of S?.rehab?.active?.checkins || []) if (saysSession(c) && c.at <= now && !has(c.at, /rehab/i)) out.push({ at: c.at, kind: 'rehab', minutes: EST.rehabMinutes, rpe: EST.rehabRpe, est: true });
  return out.sort((a, b) => a.at - b.at);
}
export const real = (x, now) => x && !x.demo && !x.deleted && !x.internal && +x.at > 0 && +x.at <= now;
const asRun = (at, mins, now) => ({ activity: 'running', start: at, end: Math.min(now, at + mins * 60e3), mins: Math.round(mins) });
export const recorded = (S, now) => (S?.runs || []).filter(r => real(r, now) && +r.distM > 0).map(r => ({ ...asRun(+r.at, +r.movingSec > 0 ? +r.movingSec / 60 : +r.distM / 1000 * EST.runMinPerKm, now), km: +r.distM / 1000 }));
// A ticked plan run keeps the moment it was ticked, not when it was run, so it is the same run as a timed one when it was ticked
// during it or within 3 hours after (as loadEntries) at a pace a person can run, or on the same day at a recorded distance within 20% [J].
const TICK_AFTER = 3 * 3600e3, PACE = [3, 12], KM_NEAR = 0.2;
const sameRun = (t, w) => (t.at >= w.start - 5 * 60e3 && t.at <= w.end + TICK_AFTER && w.mins / t.km >= PACE[0] && w.mins / t.km <= PACE[1])
  || (w.km > 0 && dayKey(t.at) === dayKey(w.start) && Math.abs(w.km - t.km) <= KM_NEAR * w.km);
/** The ticked plan runs that are not one of `timed`. Each timed run answers for one tick, so two real runs in a day both count. */
export function otherTicks(S, timed, now) {
  const free = [...timed].sort((a, b) => b.start - a.start);
  return (S?.run?.log || []).filter(r => real(r, now) && +r.km > 0).map(r => ({ at: +r.at, km: +r.km })).filter(t => { const i = free.findIndex(w => sameRun(t, w)); if (i < 0) return true; free.splice(i, 1); return false; })
    .map(t => asRun(t.at, t.km * EST.runMinPerKm, now));
}
/** Runs as js/outside.js reads a workout, so they tire the legs like a watch run does. A run both recorded and ticked is one run. */
export const runWorkouts = (S, now = Date.now()) => { const rec = recorded(S, now); return [...rec, ...otherTicks(S, rec, now)]; };
/** The one answer for a person's state. */
export const spikeOf = (S, now = Date.now()) => acuteChronic(loadEntries(S, { now }), now);
/** The member's line. Never "risk", never "injury". */
export const spikeLine = sp => (sp?.spike ? `Your week is ${sp.pct}% above your recent weeks. A good week to hold steady, not add more.` : '');
