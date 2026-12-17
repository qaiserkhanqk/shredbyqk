// Brisk walking plan (research 2026-12-10, feature 10; inspired by the NHS Active 10 idea of counting brisk walking in
// 10-minute spells, and by walking programmes for arthritis). Not the NHS app: no name, logo or text is copied.
//
// What counts: a "brisk 10" is 10 minutes in a row at about 100 steps a minute or faster. About 100 steps a minute is
// roughly moderate-intensity walking for most adults (Tudor-Locke et al., Br J Sports Med 2018 "How fast is fast
// enough?"; CADENCE-Adults, Tudor-Locke et al., Int J Behav Nutr Phys Act 2019). It is an estimate, not a measurement
// of effort, and it varies with height, age and fitness [J].
// Where the minutes come from:
//   • Apple Health step samples (iPhone, Apple Watch), read through the existing Health plugin (js/health.js
//     readStepSamples). Steps per minute are worked out from each sample's span. Samples longer than 15 minutes are
//     too coarse to judge pace and are left out. Phone and watch both write steps: per minute the HIGHER source is
//     used, never the sum, so nothing is counted twice.
//   • Otherwise a manual timer: the person starts it at the start of a brisk walk and stops it at the end.
//   On a day with both, the higher of the two counts (never the sum) [J].
// Weekly plan: starts at 5 brisk 10s a week. Met the target → +2 next week (up to 21, three a day). Did at least 60% →
// same again. Less → 2 fewer (never below 3) [J: start, step, cap and the 60% hold rule]. Only recorded days can lower
// it: a week with no record keeps the target (13 Dec 2026 review, T03). No promise of any result.
// Pure functions; tested by tests/walking.test.mjs.

export const BRISK_CADENCE = 100;   // steps a minute
export const BOUT_MIN = 10;         // minutes in a row
export const MAX_SPAN_MIN = 15;     // longer samples can't show pace
export const PLAN = Object.freeze({ start: 5, step: 2, cap: 21, floor: 3, holdShare: 0.6 });
const MIN = 60e3, DAY = 864e5;

/** Local date key (YYYY-MM-DD) for a time, using a sample's own UTC offset when it has one. */
export function dayKeyOf(t, tzOffsetMin = null) {
  if (tzOffsetMin == null) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  return new Date(t + tzOffsetMin * MIN).toISOString().slice(0, 10);
}

/**
 * Step samples → steps per wall-clock minute ({ minuteIndex: steps }). Each sample's steps are spread evenly over the
 * minutes it covers; per minute the highest source wins. Returns { minutes, coarse } where coarse counts samples left
 * out for being longer than MAX_SPAN_MIN.
 */
export function minuteSteps(samples = [], { maxSpanMin = MAX_SPAN_MIN } = {}) {
  const bySource = new Map(); let coarse = 0;
  for (const s of samples) {
    if (!(s?.value > 0) || !(s.end >= s.start) || s.mine) continue;
    const span = Math.max(s.end - s.start, MIN / 2); // a 0-length sample counts as half a minute
    if (span > maxSpanMin * MIN) { coarse++; continue; }
    const src = s.source?.bundleId || s.source?.name || 'unknown';
    const m = bySource.get(src) || new Map(); bySource.set(src, m);
    const start = s.start, end = s.start + span;
    for (let k = Math.floor(start / MIN); k * MIN < end; k++) {
      const overlap = Math.min(end, (k + 1) * MIN) - Math.max(start, k * MIN);
      if (overlap > 0) m.set(k, (m.get(k) || 0) + s.value * overlap / span);
    }
  }
  const minutes = new Map();
  for (const m of bySource.values()) for (const [k, v] of m) minutes.set(k, Math.max(minutes.get(k) || 0, v));
  return { minutes, coarse };
}

/**
 * Runs of brisk minutes. A run is consecutive minutes at BRISK_CADENCE or more; one slower minute inside a run (a road
 * crossing) doesn't break it but isn't counted [J]. Each full 10 brisk minutes in a run is one brisk 10.
 */
export function briskRuns(minutes, { cadence = BRISK_CADENCE } = {}) {
  const keys = [...minutes.keys()].filter(k => minutes.get(k) >= cadence - 0.5).sort((a, b) => a - b);
  const runs = []; let cur = null;
  for (const k of keys) {
    if (cur && k - cur.last <= 2) { cur.brisk++; cur.last = k; continue; }
    cur = { start: k * MIN, last: k, brisk: 1 }; runs.push(cur);
  }
  return runs.map(r => ({ start: r.start, end: (r.last + 1) * MIN, briskMin: r.brisk, bouts: Math.floor(r.brisk / BOUT_MIN) }));
}

/** Health samples → per local day { briskMin, bouts, coarse }. briskMin counts only minutes inside 10-minute runs. */
export function daysFromSamples(samples = []) {
  const byDay = new Map();
  for (const s of samples) { const k = dayKeyOf(s.start, s.tzOffsetMin); (byDay.get(k) || byDay.set(k, []).get(k)).push(s); }
  const out = {};
  for (const [k, list] of byDay) {
    const { minutes, coarse } = minuteSteps(list), runs = briskRuns(minutes);
    const counted = runs.filter(r => r.bouts > 0);
    out[k] = { bouts: counted.reduce((a, r) => a + r.bouts, 0), briskMin: counted.reduce((a, r) => a + r.briskMin, 0), coarse };
  }
  return out;
}

/** A finished timer walk → { minutes, bouts }. Under 10 minutes counts no bout. Over 3 hours is treated as a mistake. */
export function timerWalk(start, stop) {
  const minutes = Math.floor((stop - start) / MIN);
  if (!(minutes > 0) || minutes > 180) return { minutes: 0, bouts: 0 };
  return { minutes, bouts: Math.floor(minutes / BOUT_MIN) };
}

/** Brisk 10s on one day: the higher of Apple Health and the timer, never both added. */
export function dayBouts(day = {}) {
  const timer = (day.timer || []).reduce((a, w) => a + (w.bouts || 0), 0);
  return Math.max(day.health?.bouts || 0, timer);
}

/** Start a plan (or keep the one there). */
export function startWalking(W, now = Date.now()) {
  if (W?.on) return W;
  return { on: true, startedAt: now, days: { ...(W?.days || {}) }, timerStart: null };
}

/** Next week's target from this week's target and what was done. */
export function nextTarget(target, done, plan = PLAN) {
  if (done >= target) return Math.min(plan.cap, target + plan.step);
  if (done >= Math.ceil(target * plan.holdShare)) return target;
  return Math.max(plan.floor, target - plan.step);
}

/** Was anything recorded for this day (an Apple Health read that found step samples, or a timer walk)? A day with no
 *  record is unknown, not zero: no permission, phone left at home, travel or a manual-only week all look the same. */
export function dayObserved(day) {
  return !!(day && (day.health || (day.timer || []).length));
}
/** Days with a record needed before a week's shortfall may lower the next target: more than half the week [J]. */
export const MIN_OBSERVED_DAYS = 4;

/**
 * The plan week by week, from the start day in 7-day blocks up to now. Each: { week (1-based), from, to, target, done,
 * observedDays, basis, change, why }. The last entry is the current week; its why explains its target.
 * Only recorded data can lower a target (13 Dec 2026 review, training.md T03: a blank week cut 5 → 3). A week with
 * nothing recorded keeps the target ("no data"). A week recorded on most days that fell short may lower it, and says so.
 * Too few recorded days to judge: the target holds. Meeting the target always counts, whatever the coverage.
 */
export function walkingWeeks(W, now = Date.now(), plan = PLAN) {
  if (!W?.startedAt) return [];
  const d0 = new Date(W.startedAt); d0.setHours(0, 0, 0, 0);
  const out = []; let target = plan.start, why = null, change = 'start';
  for (let i = 0, from = d0.getTime(); from <= now; i++, from += 7 * DAY) {
    let done = 0, observedDays = 0;
    for (let j = 0; j < 7; j++) { const day = W.days?.[dayKeyOf(from + j * DAY + 12 * 3600e3)]; done += dayBouts(day); if (dayObserved(day)) observedDays++; }
    const basis = !observedDays ? 'none' : observedDays < MIN_OBSERVED_DAYS ? 'partial' : 'observed';
    out.push({ week: i + 1, from, to: from + 7 * DAY, target, done, observedDays, basis, change, why });
    const next = nextTarget(target, done, plan);
    if (next >= target || basis === 'observed') {
      change = next > target ? 'up' : next < target ? 'down' : 'same';
      why = change === 'down' ? `Last week's record shows ${done} of ${target} brisk 10s across ${observedDays} days, so this week asks for ${next}, a gentler step.` : null;
      target = next;
    } else {
      change = 'held';
      why = basis === 'none' ? `Nothing was recorded last week, so the target stays at ${target}. If you walked, update from Apple Health or log it with the timer.`
        : `Only ${observedDays} ${observedDays === 1 ? 'day was' : 'days were'} recorded last week, which isn't enough to change the target, so it stays at ${target}.`;
    }
  }
  return out;
}

/** Plain words for the card. */
export function weekWords(w) {
  if (!w) return '';
  return `Week ${w.week}: ${w.done} of ${w.target} brisk 10s${w.done >= w.target ? ' ✓' : ''}`;
}
