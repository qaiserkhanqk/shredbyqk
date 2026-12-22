// Readiness and training load: the injury-prevention layer.
//
// 1. Morning readiness (Hooper index; Hooper & Mackinnon 1995): sleep quality, fatigue, stress and
//    muscle soreness, each 1–7 (1 = very good, 7 = very bad), plus hours slept. Judged against the
//    athlete's OWN rolling baseline once 7+ days exist, because "normal" differs between people.
// 2. Session load (session-RPE; Foster et al. 2001): effort 0–10 × minutes = arbitrary units (AU).
//    Weekly load, monotony (mean ÷ SD of daily load) and strain (weekly load × monotony) follow Foster 1998.
// 3. Spike warning: this week's load against the average of the previous 3 weeks. Rapid load increases
//    are linked to injury, but the exact ratio thresholds (ACWR) are contested (Impellizzeri et al. 2020),
//    so the app warns and suggests rather than forbidding.
// 4. Today's recommendation combines readiness, load spike, recent sleep, jump readiness and rehab pain.

const DAY = 864e5;
const memo1 = (f, max = 4096) => { const m = new Map(); return x => { if (typeof x !== 'number' && typeof x !== 'string') return f(x); let v = m.get(x); if (v === undefined) { if (m.size >= max) m.clear(); v = f(x); m.set(x, v); } return v; }; }; // 14 Dec 2026: small cache for hot date helpers (same answers, much faster; profiled in tools/study3y)
export const dayKey = memo1(t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });

/** Hooper index: sum of the four 1–7 items (4 = excellent, 28 = very poor). */
export const hooper = c => c.sleepQ + c.fatigue + c.stress + c.soreness;
/** All four answers present. A part-answered check-in (js/checkin-entry.js, 22 Dec 2026) has no Hooper sum and no
 *  readiness score: a question she did not answer is missing, never a number (QK one-phone brief §2). */
export const isFullCheck = c => !!c && ['sleepQ', 'fatigue', 'stress', 'soreness'].every(k => Number.isFinite(c[k]));

/**
 * Readiness 0–100 for a check-in, relative to the athlete's own baseline when available.
 * @param c today's check-in {sleepQ, fatigue, stress, soreness, sleepH}
 * @param history earlier check-ins (most recent last)
 */
/**
 * Resting heart rate's part in the readiness score (Apple Health / Health Connect, js/health.js healthSignals().rhr).
 * Compared only with the person's own normal, and only once that normal exists (14 days of readings); until then it
 * changes nothing ("learning your normal"). From 3 bpm above normal, 2 points off for each bpm past 2, at most 15.
 * A resting heart rate below normal adds nothing: it is a pattern to watch, not a reason to push harder.
 */
export const RHR_POINTS = Object.freeze({ fromBpm: 3, perBpm: 2, max: 15 });
export function rhrAdjust(rhr) {
  if (!rhr || rhr.normal == null || !Number.isFinite(rhr.value)) return { points: 0, learning: !!rhr && rhr.normal == null };
  const diff = Math.round(rhr.value - rhr.normal);
  return { points: diff >= RHR_POINTS.fromBpm ? -Math.min(RHR_POINTS.max, RHR_POINTS.perBpm * (diff - 2)) : 0, diff, learning: false };
}

export function readiness(c, history = [], { rhr = null } = {}) {
  if (!isFullCheck(c)) return { score: null, hooper: null, basis: 'incomplete', rhr: rhrAdjust(rhr) };
  const h = hooper(c);
  const base = history.filter(isFullCheck).slice(-28).map(hooper); // part-answered days are not part of her baseline
  let score, basis;
  if (base.length >= 7) {
    const mean = base.reduce((s, v) => s + v, 0) / base.length;
    const sd = Math.sqrt(base.reduce((s, v) => s + (v - mean) ** 2, 0) / base.length) || 1.5;
    const z = (h - mean) / sd; // positive = worse than usual
    score = Math.round(Math.max(0, Math.min(100, 70 - z * 20)));
    basis = 'baseline';
  } else {
    score = Math.round(100 - ((h - 4) / 24) * 100); // absolute scale until a personal baseline exists
    basis = 'absolute';
  }
  if (c.sleepH != null && c.sleepH < 6) score = Math.max(0, score - 10); // short sleep penalty. Under 6 h and the 10 points are judgement [J] (23 Dec 2026, docs/clinical-review/mind.md)
  const ra = rhrAdjust(rhr);
  if (ra.points) score = Math.max(0, Math.min(100, score + ra.points));
  return { score, hooper: h, basis, rhr: ra };
}

/** Session load in AU from effort (0–10 CR-10) and minutes. */
export const sessionLoad = s => Math.round((s.rpe || 0) * (s.minutes || 0));

/** Weekly figures for the 7 days ending at `endT`. */
export function weekStats(sessions, endT = Date.now()) {
  const days = [];
  for (let i = 6; i >= 0; i--) { const k = dayKey(endT - i * DAY); days.push(sessions.filter(s => dayKey(s.at) === k).reduce((a, s) => a + sessionLoad(s), 0)); }
  const load = days.reduce((a, v) => a + v, 0), mean = load / 7;
  const sd = Math.sqrt(days.reduce((a, v) => a + (v - mean) ** 2, 0) / 7);
  const monotony = sd > 0 ? mean / sd : (load > 0 ? 7 : 0);
  return { load, days, monotony: +monotony.toFixed(2), strain: Math.round(load * monotony) };
}

/** One number for "a jump in training load" (23 Dec 2026 audit, fixes-mind-cycle.md §6). The morning recommendation
 *  used 1.3 and the daily brain 1.5 for the same ratio, so the two could disagree about the same week. Published work
 *  uses both (the 0.8–1.3 band and a 1.5 "spike", Gabbett 2016, PMID 26758673; the ratio itself is contested), so the
 *  app keeps the stricter 1.3 everywhere it changes a member's day. Treated as [J]: a prompt to ease, not a prediction. */
export const SPIKE_RATIO = 1.3;
/** This week vs the average of the 3 weeks before. ratio > SPIKE_RATIO is treated as a spike (a warning, not a rule). */
export function loadSpike(sessions, now = Date.now()) {
  const thisWeek = weekStats(sessions, now).load;
  const prev = [1, 2, 3].map(w => weekStats(sessions, now - w * 7 * DAY).load);
  const chronic = prev.reduce((a, v) => a + v, 0) / 3;
  if (chronic < 50) return { ratio: null, thisWeek, chronic, spike: false }; // not enough history
  const ratio = thisWeek / chronic;
  return { ratio: +ratio.toFixed(2), thisWeek, chronic: Math.round(chronic), spike: ratio > SPIKE_RATIO, low: ratio < 0.8 };
}

/**
 * Today's recommendation.
 * @returns { level: 'go'|'adjust'|'recover', title, reasons[] }
 */
/**
 * Morning check-in with hours slept filled in from Apple Health / Health Connect when the person didn't type them.
 * A typed number always wins. The band's sleep is never written into the stored check-in (check-ins sync to the coach).
 */
// 20 Dec 2026 (QK decision D, one sleep rule): recorded sleep is preferred; a typed figure wins only when it is an
// explicit correction of the device's night (readiness[].sleepFix, js/daily-inputs.js resolveSleepDay) or there is no
// recording. Before this a typed figure always won Training's readiness while Home showed the recorded night.
export const withBandSleep = (check, band) => {
  if (!check || band?.sleep?.hours == null) return check;
  if (check.sleepH == null || !check.sleepFix) return { ...check, sleepH: band.sleep.hours, sleepFrom: band.sleep.source, ...(check.sleepH != null ? { sleepTyped: check.sleepH } : {}) };
  return check;
};

export function recommendToday({ check, history = [], sessions = [], jumpStatus = null, rehabLight = null, band = null, now = Date.now() }) {
  const reasons = []; let level = 'go';
  const bump = l => { if (l === 'recover' || (l === 'adjust' && level === 'go')) level = l; };
  check = withBandSleep(check, band);
  const full = isFullCheck(check), incomplete = !!check && !full;
  if (check) {
    const r = readiness(check, history, { rhr: band?.rhr });
    // No score on a part-answered day (null < 40 is true in JavaScript, so the score is tested only when it exists).
    if (full && r.score < 40) { bump('recover'); reasons.push(`Readiness is low today (${r.score}/100).`); }
    else if (full && r.score < 60) { bump('adjust'); reasons.push(`Readiness is below your usual (${r.score}/100).`); }
    // Resting heart rate a little above normal lowers the score; the "clearly off" case already gives its own reason below.
    if (full && r.rhr.points && !band?.rhr?.high) reasons.push(`Resting heart rate is ${r.rhr.diff} bpm above your normal, so readiness is ${-r.rhr.points} points lower.`);
    if (check.sleepH != null && check.sleepH < 6) reasons.push(`Only ${check.sleepH} h of sleep${check.sleepFrom ? ` (from ${check.sleepFrom})` : ''}: short sleep is linked to higher injury risk.`);
  } else if (band?.sleep && band.sleep.hours < 6) reasons.push(`Only ${band.sleep.hours} h of sleep (from ${band.sleep.source}): short sleep is linked to higher injury risk.`);
  // Apple Health / Health Connect (js/health.js): resting heart rate or HRV clearly off the person's own normal can make
  // the day lighter, never a recovery day on its own. Only the morning check-in can make it a recovery day.
  if (band?.lighter) { bump('adjust'); reasons.push(...band.reasons); }
  if (check) {
    if (check.soreness >= 6) { bump('adjust'); reasons.push('Muscles are very sore: avoid heavy work on the sore areas.'); }
  }
  const sp = loadSpike(sessions, now);
  if (sp.spike) { bump('adjust'); reasons.push(`This week's training load is ${Math.round((sp.ratio - 1) * 100)}% above your recent average. Big jumps raise injury risk.`); }
  if (jumpStatus === 'fatigued') { bump('adjust'); reasons.push('Your jump height is well below your usual: a sign of fatigue.'); }
  if (rehabLight === 'red') { bump('adjust'); reasons.push('Your rehab pain went over the limit last time: keep the injured area light.'); }
  // A part-answered check-in with nothing else pointing either way gives no verdict: not "Train as planned", not "all good".
  const title = incomplete && level === 'go' ? 'Check-in part answered' : level === 'go' ? 'Train as planned' : level === 'adjust' ? 'Train, but lighter: cut volume by about a third' : 'Recovery day: walk, mobility, easy cardio';
  if (incomplete) reasons.push('Answer all four questions for a readiness score. The ones you left are not counted as anything.');
  if (!reasons.length) reasons.push(check ? 'Sleep, soreness, stress and load all look good.' : 'Do your morning check-in for a personalised recommendation.');
  return { level, title, reasons, spike: sp, incomplete };
}
/** Morning check-in "hours slept" box: what they typed, else the watch's night from Apple Health / Health Connect
 *  (to the nearest half hour), else nothing. Never a made-up default: a saved default overrode Health (2026-12-10). */
export const sleepPrefill = (typed, healthHours) => (typed != null && typed !== '' ? +typed : healthHours > 0 && healthHours < 24 ? Math.round(healthHours * 2) / 2 : null);
