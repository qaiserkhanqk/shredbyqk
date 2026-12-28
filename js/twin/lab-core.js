// Twin laboratory extras, pure logic (QK's laboratory brief §8, §12, §18, §21-22; 18 Dec 2026). No DOM, no storage.
// Reads only the snapshot built by js/twin/core.js (the person's own rows and completed workouts). Never invents a
// reading for a missing date, never turns workload into a recovery percentage, never writes the plan.
// Thresholds marked [J] are judgement calls, listed in docs/twin/LAB-REPORT.md.
import { fields, SPARSE, groups, shift, trend, compare, baseline, LAB_WINDOWS } from './core.js';

export const NEAR_DAYS = 3;          // [J] a daily reading counts for a chosen date if it is at most this many days before it
// Measures where a percentage change means something (ratio scale). Ratings, lab percentages and estimates: absolute only.
export const PCT_OK = Object.freeze(['steps', 'sleep', 'waist', 'load', 'pulse']);
// Which way is the person's usual aim, for "biggest improvement" only. Never used to judge a reading as good or bad.
export const BETTER = Object.freeze({ steps: 1, sleep: 1, mood: 1, load: 1, pulse: -1, waist: -1, a1c: -1, vo2est: 1, vo2lab: 1 });

const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const r1 = x => Math.round(x * 10) / 10;

/** The reading that stands for `day`: the latest comparable one on or before it (sparse measures: any age, with its age). */
export function atDate(s, key, day) {
  if (!day || day > s.day) return null;
  const { last } = trend(s, key, day);
  if (!last) return null;
  const age = dayDiff(last.day, day);
  if (!SPARSE.includes(key) && age > NEAR_DAYS) return null;
  return { value: last.value, day: last.day, age, source: last.source };
}

/** Before/after for two chosen dates: both readings, the absolute change and a percentage only where it means something. */
export function beforeAfter(s, key, a, b) {
  const A = atDate(s, key, a), B = atDate(s, key, b);
  if (!A || !B) return { A, B, change: null, pct: null, why: !A && !B ? 'No reading near either date.' : !A ? 'No reading near the first date.' : 'No reading near the second date.' };
  if (A.day === B.day) return { A, B, change: null, pct: null, why: 'Both dates fall on the same reading.' };
  const change = r1(B.value - A.value), pct = PCT_OK.includes(key) && A.value > 0 ? Math.round((B.value - A.value) / A.value * 100) : null;
  return { A, B, change, pct, why: null };
}

/** The timeline rows for one measure: first comparable reading, the latest, then 7-365-day comparisons with coverage. */
export function timeline(s, key) {
  const bl = baseline(s, key), out = [{ id: 'baseline', label: 'First reading', first: bl.first, count: bl.count }, { id: 'today', label: 'Latest', last: bl.last }];
  if (!SPARSE.includes(key)) for (const n of LAB_WINDOWS) out.push({ id: 'd' + n, label: `${n} days`, ...compare(s, key, n) });
  return out;
}

/**
 * Front/back muscle map rows, one per group: last exposure, sessions and days this week, reported effort, how it felt,
 * and the next planned exposure when the plan names one. state is a word, shown with a symbol and text, never a score.
 * opts: { next: group → 'YYYY-MM-DD' | null, unwell: bool }
 */
export function muscleMap(s, { next = () => null, unwell = false } = {}) {
  const from = shift(s.day, -6), from28 = shift(s.day, -27);
  return groups.map(g => {
    const all = s.sessions.filter(r => r.groups.includes(g)), week = all.filter(r => r.day >= from), month = all.filter(r => r.day >= from28);
    const last = all.at(-1) || null, efforts = week.map(r => r.effort).filter(Number.isFinite);
    const pain = week.some(r => r.feel === 'pain'), sore = !pain && last && week.some(r => r.day === last.day && r.feel === 'sore');
    const state = pain ? 'pain' : sore ? 'sore' : week.length ? 'trained' : month.length ? 'rested' : 'none';
    return { group: g, state, last: last?.day || null, since: last ? dayDiff(last.day, s.day) : null, sessions: week.length, days: new Set(week.map(r => r.day)).size,
      month: month.length, effort: efforts.length ? r1(efforts.reduce((a, b) => a + b, 0) / efforts.length) : null, effortCount: efforts.length,
      next: next(g) || null, unwell };
  });
}
export const MAP_WORDS = Object.freeze({
  pain: { symbol: '!', words: 'Pain logged this week: talk to your coach before training it again' },
  sore: { symbol: '~', words: 'Soreness logged at the last session' },
  trained: { symbol: '●', words: 'Trained this week' },
  rested: { symbol: '○', words: 'Not this week; trained in the last 4 weeks' },
  none: { symbol: '·', words: 'No workout logged in the last 4 weeks' },
});

/**
 * One joined-up response when several things slip in the same week (§18): less sleep, lower mood, fewer steps, harder
 * sessions, fewer sessions. Needs at least MIN_SIGNALS. Returns null otherwise. The response is a suggestion the person
 * can accept, edit, postpone or decline; nothing changes until they choose, and the plan itself is never written here.
 */
export const MIN_SIGNALS = 2;        // [J]
export const LIMITS = Object.freeze({ sleepMin: -30, mood: -0.5, stepsPct: -15, effort: 1, sessions: -2 }); // [J] per week vs the week before
// 23 Dec 2026 (Codex regression brief, Phase 1): opts.gate is the one activity decision for today
// (js/activity-gate.js activityGate, passed in by js/twin/twin-ui.js; this file stays pure). When it says no exercise,
// the session line is left out; when it says no step challenge, the walk line is left out. What is still allowed
// stays (bedtime, the Mind check-in), and the gate's own sentence explains the rest once. Nothing new is prescribed.
export function coordinated(s, { gate = null, plan = null } = {}) {
  // Pain logged this week goes to the existing pain check with the coach first; no training suggestion competes with it.
  if (s.sessions.some(r => r.day >= shift(s.day, -6) && r.feel === 'pain')) return null;
  const sig = [], c = k => { try { return compare(s, k, 7); } catch { return null; } };
  const sl = c('sleep'); if (sl && sl.delta != null && sl.delta <= LIMITS.sleepMin) sig.push({ key: 'sleep', words: `Sleep averaged ${Math.abs(Math.round(sl.delta))} min less than the week before (${sl.now.count} and ${sl.before.count} nights recorded).` });
  const md = c('mood'); if (md && md.delta != null && md.delta <= LIMITS.mood) sig.push({ key: 'mood', words: `Your mood ratings averaged ${Math.abs(md.delta)} lower (${md.now.count} and ${md.before.count} check-ins).` });
  const st = c('steps'); if (st && st.delta != null && st.before.avg > 0 && st.delta / st.before.avg * 100 <= LIMITS.stepsPct) sig.push({ key: 'steps', words: `Steps averaged ${Math.round(-st.delta / st.before.avg * 100)}% fewer (${st.now.count} and ${st.before.count} days).` });
  const wk = r => r.day >= shift(s.day, -6), pw = r => r.day >= shift(s.day, -13) && r.day < shift(s.day, -6);
  const eff = f => { const v = s.sessions.filter(f).map(r => r.effort).filter(Number.isFinite); return v.length >= 2 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const e1 = eff(wk), e0 = eff(pw); if (e1 != null && e0 != null && e1 - e0 >= LIMITS.effort) sig.push({ key: 'effort', words: `Sessions felt harder: effort ${r1(e1)} out of 10, up from ${r1(e0)}.` });
  const n1 = s.sessions.filter(wk).length, n0 = s.sessions.filter(pw).length; if (n0 && n1 - n0 <= LIMITS.sessions) sig.push({ key: 'sessions', words: `${n1} workout${n1 === 1 ? '' : 's'} this week, ${n0} the week before.` });
  if (sig.length < MIN_SIGNALS) return null;
  const has = k => sig.some(x => x.key === k);
  // 23 Dec 2026 (master brief §12 G): no workout in these two weeks means there are no sessions to shorten, so that
  // line is left out; sessions are never imagined. (This file does not know the plan; js/twin/twin-ui.js could pass it.)
  const trained = s.sessions.some(r => r.day >= shift(s.day, -13));
  const steps = [
    // 25 Dec 2026 (requirement 17, G07): `plan` is whether a training plan really exists (true / false; null = the
    // caller did not say). Logged workouts are not a plan, so "planned sessions" is only said when one exists.
    trained && gate?.exercise !== false ? (plan === true ? 'Keep your planned sessions, but make them shorter this week, with the same exercises.' : 'If you train this week, keep sessions shorter, with the same exercises.') : null,
    has('sleep') ? 'Protect a regular bedtime for the next five nights.' : null,
    (has('steps') || has('sessions')) && gate?.exercise !== false && gate?.steps !== false ? 'On busy days, a 10-minute walk still counts.' : null,
    has('mood') ? 'If low mood carries on, Mind has a short check-in, and talking to someone you trust helps.' : null,
    gate?.restricted && gate.text ? gate.text : null,
  ].filter(Boolean);
  return { signals: sig, title: 'One plan for this week', steps, ...(gate?.restricted ? { gate: { reason: gate.reason, exercise: gate.exercise, steps: gate.steps } } : {}),
    uncertainty: 'Based on your own records for two weeks. Short weeks vary a lot; this is a suggestion, not a finding. Your plan does not change unless you choose.' };
}

/** The monthly story (§22): one headline, a small win, the biggest improvement, the next priority and the next check. */
export const RECHECK = Object.freeze({ waist: 28, a1c: 90, vo2est: 56 }); // [J] days until a measure is worth repeating
export function story(s) {
  const start = s.day.slice(0, 7) + '-01', done = s.sessions.filter(r => r.day >= start), days = new Set(done.map(r => r.day)).size;
  let best = null, worst = null;
  for (const k of Object.keys(BETTER)) {
    if (SPARSE.includes(k) || !s.rows.some(r => r.key === k)) continue;
    let c; try { c = compare(s, k, 30); } catch { continue; }
    if (c.withheld || c.delta == null || !c.before.avg) continue;
    const rel = BETTER[k] * c.delta / Math.abs(c.before.avg);
    const item = { key: k, name: fields[k][0], unit: fields[k][1], delta: c.delta, rel };
    if (rel > 0 && (!best || rel > best.rel)) best = item;
    if (rel < 0 && (!worst || rel < worst.rel)) worst = item;
  }
  const win = days ? `${days} training day${days === 1 ? '' : 's'} this month` : null;
  const checks = Object.entries(RECHECK).map(([k, n]) => { const b = baseline(s, k).last; return b ? { key: k, name: fields[k][0], due: shift(b.day, n) } : null; }).filter(Boolean).sort((a, b) => (a.due < b.due ? -1 : 1));
  const headline = best ? `${best.name} moved the way you wanted this month.` : days ? `You trained on ${days} day${days === 1 ? '' : 's'} this month.` : 'A quiet month so far. One session restarts the story.';
  return { headline, win, best, priority: worst ? `${worst.name}: ${worst.delta > 0 ? '+' : ''}${worst.delta} ${worst.unit} over 30 days. Worth a look with your coach.` : 'Keep the routine that is working.', next: checks[0] || null };
}

/** Brain regions for learning (§14). Each links to practice the person can do, never to a measurement of their brain. */
export const BRAIN_REGIONS = Object.freeze([
  { id: 'prefrontal', name: 'Prefrontal cortex', does: 'Planning, holding a goal in mind and stopping an action you started.', practice: 'Go/no-go style drills in Mind, where you hold back on some cues.' },
  { id: 'frontal', name: 'Frontal lobe', does: 'Decisions, movement planning and speech production.', practice: 'Sport-style decision drills: choose quickly, then check.' },
  { id: 'motor', name: 'Motor cortex', does: 'Sends the signals that start a voluntary movement.', practice: 'Reaction practice: tapping the side you see.' },
  { id: 'somatosensory', name: 'Somatosensory cortex', does: 'Maps touch and where your body is.', practice: 'Balance and single-leg work in Training.' },
  { id: 'parietal', name: 'Parietal lobe', does: 'Joins what you see, hear and feel into a sense of space.', practice: 'Choice drills with left and right cues.' },
  { id: 'temporal', name: 'Temporal lobe and auditory cortex', does: 'Hearing and making sense of sounds and speech.', practice: 'The six-cue practice with stereo tones (optional, headphones).' },
  { id: 'occipital', name: 'Occipital lobe and visual cortex', does: 'Processes what you see.', practice: 'The six-cue practice with arrows.' },
  { id: 'hippocampus', name: 'Hippocampus', does: 'Helps form new memories and find your way.', practice: 'Short memory drills in Mind.' },
  { id: 'amygdala', name: 'Amygdala', does: 'Takes part in noticing threat and emotion.', practice: 'Breathing and calm-down tools in Mind.' },
  { id: 'thalamus', name: 'Thalamus', does: 'A relay for most senses on their way to the cortex.', practice: null },
  { id: 'hypothalamus', name: 'Hypothalamus', does: 'Takes part in sleep timing, hunger, thirst and temperature.', practice: 'A regular bedtime.' },
  { id: 'basal', name: 'Basal ganglia', does: 'Help start, stop and smooth movements and habits.', practice: 'Repeating a skill the same way builds a habit.' },
  { id: 'cerebellum', name: 'Cerebellum', does: 'Coordination, timing and balance.', practice: 'Coordination and balance drills.' },
  { id: 'brainstem', name: 'Brainstem', does: 'Breathing, heart rate and alertness.', practice: 'Slow breathing practice.' },
]);
export const BRAIN_NOTE = 'Textbook summaries for learning. Practice drills train the task; they do not measure your brain or any region of it.';
