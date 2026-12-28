// Daily mood check-in (STATUS.md row 16: Mind scored 5.5 against Headspace's 9 because there was no daily mood log).
// One tap a day: five faces, plus an optional energy level and a one-line note. Editable until midnight.
// A 7-day and 30-day chart, and, from 14 logged days, "patterns": mood on training days vs other days, and after
// short vs normal sleep. These are patterns in the person's own log with the number of days behind them, never causes.
// Three days in a row on the lowest face → a gentle card from Muhammad with the crisis numbers (js/safety.js).
// Stored in S.moodLog = [{ day: 'YYYY-MM-DD', at, edited?, moodAt?, mood: 1–5, energy?: 1–3, note?: string }], one per day.
// It is part of S, so it is in the backup file and removed by "Delete all my data". The note never leaves the phone:
// the coach link gets only forSync() (a count of low days in a row), through careSummary in js/dash.js.
// Pure; tests/mood.test.mjs. Screen: js/moodui.js.

const DAY = 864e5;
import * as DIN from './daily-inputs.js'; // 20 Dec 2026: the one sleep resolver (QK decision D)
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
// Days back from a day key, by calendar (safe across clock changes).
const back = (now, i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return dayKey(d); };

export const MOODS = Object.freeze([
  { v: 1, face: '😞', word: 'Very low' },
  { v: 2, face: '🙁', word: 'Low' },
  { v: 3, face: '😐', word: 'Okay' },
  { v: 4, face: '🙂', word: 'Good' },
  { v: 5, face: '😄', word: 'Great' },
]);
export const ENERGY = Object.freeze([{ v: 1, word: 'Low' }, { v: 2, word: 'Steady' }, { v: 3, word: 'High' }]);
export const MOOD = Object.freeze({ lowest: 1, noteMax: 120, patternDays: 14, groupMin: 3, careStreak: 3, keepDays: 400, shortSleepH: 6, window: 90, eveningHour: 18 });

const okMood = m => Number.isInteger(m) && m >= 1 && m <= 5;
const okEnergy = e => Number.isInteger(e) && e >= 1 && e <= 3;
const cleanNote = n => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, MOOD.noteMax);

/** Today's entry, or null. */
export const todayEntry = (log, now = Date.now()) => (log || []).find(e => e.day === dayKey(now)) || null;

/**
 * Save today's check-in. Only today can be set or changed (once a day, editable that day). Any field left undefined
 * keeps what was saved earlier today; energy: null or note: '' clear them. A bad mood value changes nothing.
 * Returns a new list (the one passed in is not changed), oldest first, at most 400 days.
 */
export function logMood(log, { mood, energy, note } = {}, now = Date.now()) {
  const list = [...(log || [])], k = dayKey(now), i = list.findIndex(e => e.day === k), prev = i >= 0 ? list[i] : null;
  const m = mood === undefined ? prev?.mood : mood;
  if (!okMood(m)) return list;
  const e = { day: k, at: prev?.at ?? now, mood: m };
  if (prev) e.edited = now;
  // 26 Dec 2026: when the face itself was changed. `edited` also moves for a note or energy, which is nobody else's business.
  const ch = prev && m !== prev.mood ? now : prev?.moodAt; if (Number.isFinite(ch)) e.moodAt = ch;
  const en = energy === undefined ? prev?.energy : energy;
  if (okEnergy(en)) e.energy = en;
  const nt = note === undefined ? prev?.note : cleanNote(note);
  if (nt) e.note = nt;
  if (prev?.x) e.x = prev.x; // check-in extras (js/brain-checkin.js)
  if (i >= 0) list[i] = e; else list.push(e);
  list.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const oldest = back(now, MOOD.keepDays);
  return list.filter(x => x.day > oldest);
}

/** The last `days` days, oldest first: [{ day, mood | null, energy | null }]. */
export function series(log, days = 7, now = Date.now()) {
  const by = new Map((log || []).map(e => [e.day, e]));
  return Array.from({ length: days }, (_, j) => { const k = back(now, days - 1 - j), e = by.get(k); return { day: k, mood: e?.mood ?? null, energy: e?.energy ?? null }; });
}
const mean = xs => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10 : null;
/** Average mood over the logged days of a series, with how many days it covers. */
export const seriesAverage = s => { const xs = s.map(x => x.mood).filter(okMood); return { avg: mean(xs), n: xs.length }; };

/** Lowest-face days in a row, ending today (or yesterday while today isn't logged yet). Gaps break the run. */
export function lowStreak(log, now = Date.now()) {
  const by = new Map((log || []).map(e => [e.day, e.mood]));
  let i = by.has(dayKey(now)) ? 0 : 1, n = 0;
  while (by.get(back(now, i + n)) === MOOD.lowest) n++;
  return { days: n, since: n ? back(now, i + n - 1) : null };
}

/** No streak pressure on a hard day (ux audit 18 Dec 2026, QK's brief: "no streak pressure on distressed users"):
 *  true when the latest mood logged in the last three days was Low or Very low, or the latest check of any one
 *  questionnaire in the last 14 days came out moderate or higher or had the self-harm item above 0. Mind screens then leave out "days in a row" and "same time tomorrow".
 *  Thresholds are a [J] judgement, not a clinical cut-off. */
export function distressed(S, now = Date.now()) {
  const recent = new Set([0, 1, 2].map(i => back(now, i)));
  const last = (S?.moodLog || []).filter(e => recent.has(e.day) && okMood(e.mood)).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  if (last && last.mood <= 2) return true;
  // 25 Dec 2026 (twin brief, requirement 09): each questionnaire is read by ITSELF. Before this date only the newest
  // entry of any form was read, so a zero GAD-7 a minute after a PHQ-9 with the self-harm item above 0 brought streak
  // pressure back. Now the newest entry PER FORM in the last 14 days counts: a positive self-harm item stays in force
  // until a later PHQ-9 answers that item 0 (or 14 days pass), and a moderate-or-higher band on one form is not
  // cleared by a different form. "Newest per form" and 14 days are [J] judgement, not clinical cut-offs.
  const latest = new Map();
  for (const e of S?.brainCheck?.mood || []) if (e && Number.isFinite(+e.at) && now - e.at <= 14 * 864e5 && now >= e.at && (!latest.has(e.form) || latest.get(e.form).at <= e.at)) latest.set(e.form, e);
  const phq = latest.get('phq9');
  if (phq && (phq.answers?.[8] ?? 0) > 0) return true; // self-harm item above 0 (21 Dec 2026)
  return [...latest.values()].some(e => ['moderate', 'moderately severe', 'severe'].includes(e.band));
}

/* ---------- Sustained low mood: ONE definition for Mind and Home (23 Dec 2026 audit, fixes-mind-cycle.md §1) ----------
 * Before this, three rules disagreed: the care card needed 3 days running on the very lowest face, Mind's "talk" card
 * needed more than half of 7+ logged days in 14 at Low or Very low, and Home's support card needed 80%. Two weeks of
 * "Low" reached none of the stronger ones. Now Mind and Home read sustainedLow() below, and it is the broadest of the
 * three (so support is never shown later or less often than before).
 * Every number here is [J], our judgement, not a clinical cut-off, and is listed for therapist review in
 * docs/clinical-review/mind.md (rule ids mind.care.streak, mind.care.sustained-share, mind.care.sustained-run). The
 * 14-day window echoes the two-week period the PHQ-9 asks about (Kroenke 2001, PMID 11556941); a daily one-tap face is
 * not that questionnaire and nothing here is a diagnosis. */
export const SUSTAINED = Object.freeze({
  lowMax: 2,        // Low or Very low
  days: 14,         // look-back window
  minLogged: 7,     // share rule: at least this many logged days in the window [J]
  share: 0.5,       // ...with MORE than this share of them low [J]
  run: 5,           // or: the latest this-many check-ins in a row all low [J]
  freshDays: 3,     // the run counts only when its latest check-in is this recent [J]
  closeDays: 7,     // "Thanks" hides the sustained card for this long, then it may show again [J]
});
/** Low or Very low over a sustained stretch. Returns null, or { kind: 'sustained', low, logged, run, by: 'share'|'run' }. */
export function sustainedLow(log, now = Date.now()) {
  const T = SUSTAINED, from = back(now, T.days - 1), today = dayKey(now);
  const rows = (log || []).filter(e => e && okMood(e.mood) && e.day >= from && e.day <= today).sort((a, b) => (a.day < b.day ? -1 : 1));
  if (!rows.length) return null;
  const low = rows.filter(e => e.mood <= T.lowMax).length;
  let run = 0; for (let i = rows.length - 1; i >= 0 && rows[i].mood <= T.lowMax; i--) run++;
  const fresh = rows[rows.length - 1].day >= back(now, T.freshDays - 1);
  const byShare = rows.length >= T.minLogged && low / rows.length > T.share, byRun = run >= T.run && fresh;
  return byShare || byRun ? { kind: 'sustained', low, logged: rows.length, run, by: byShare ? 'share' : 'run' } : null;
}

/** The care card is due. First the original trigger, unchanged: 3+ lowest days in a row, unless they closed the card
 *  for this run already. Then the broader one (23 Dec 2026): a sustained stretch of Low or Very low days, unless she
 *  closed it in the last 7 days. The streak result keeps its old shape ({ days, since }); the sustained one carries
 *  kind: 'sustained'. */
export function careDue(S, now = Date.now()) {
  const st = lowStreak(S?.moodLog, now);
  if (st.days >= MOOD.careStreak && S?.moodCare?.closed !== st.since) return st;
  const su = sustainedLow(S?.moodLog, now);
  if (!su) return null;
  const c = +S?.moodCare?.sustainedAt;
  if (Number.isFinite(c) && c <= now && now - c < SUSTAINED.closeDays * 864e5) return null;
  return su;
}
/** Close the care card: for the current run of lowest days (a new run, after a better day, shows it again) and, when the
 *  sustained rule is what showed it, for 7 days. */
export function closeCare(S, now = Date.now()) {
  const st = lowStreak(S.moodLog, now), su = sustainedLow(S.moodLog, now);
  if (!st.since && !su) return;
  S.moodCare = { ...(st.since ? { closed: st.since } : S.moodCare?.closed ? { closed: S.moodCare.closed } : {}), at: now, ...(su ? { sustainedAt: now } : {}) };
}

/** Numbers only, for the coach link (profiles.care.moodLow via js/dash.js careSummary): never the note, faces or energy. */
export function forSync(S, now = Date.now()) {
  const st = lowStreak(S?.moodLog, now);
  return st.days >= MOOD.careStreak ? { lowDays: st.days } : null;
}

/** Evening on Home: after 18:00, not logged today, and signed up. */
export const eveningDue = (S, now = Date.now()) => !!S?.profile?.name && new Date(now).getHours() >= MOOD.eveningHour && !todayEntry(S.moodLog, now);

/* ---------- Patterns (14+ logged days) ---------- */
function trainingDays(S) {
  return new Set([...(S.sessions || []).filter(s => !s.demo), ...(S.classes || [])].map(s => dayKey(s.at)));
}
/** Hours slept the night before each day: the one sleep resolver (20 Dec 2026, QK decision D: recorded preferred, an
 *  explicit correction wins, never added). Before, the morning card only (the latest card that day won). */
function sleepByDay(S, now = Date.now()) {
  return Object.fromEntries(DIN.sleepByWakeDay(S, { now }).days.filter(d => d.h != null).map(d => [d.day, d.h]));
}
const group = xs => ({ n: xs.length, avg: mean(xs) });
const daysWord = n => `${n} day${n === 1 ? '' : 's'}`;
function compare(a, b) {
  const d = a.avg - b.avg;
  return Math.abs(d) < 0.3 ? 'about the same' : d > 0 ? 'higher' : 'lower';
}

/**
 * Patterns in their own log, from the last 90 days. null below 14 logged days (the card is hidden).
 * Each item: { id, a: { n, avg }, b: { n, avg }, dir: 'higher' | 'lower' | 'about the same', line }. An item needs 3+
 * days on each side. Worded as a pattern with the days behind it, never a cause.
 */
export function patterns(S, now = Date.now()) {
  const from = back(now, MOOD.window - 1), log = (S?.moodLog || []).filter(e => e.day >= from && e.day <= dayKey(now) && okMood(e.mood));
  if (log.length < MOOD.patternDays) return null;
  const items = [], tr = trainingDays(S), sl = sleepByDay(S, now);
  const t = group(log.filter(e => tr.has(e.day)).map(e => e.mood)), r = group(log.filter(e => !tr.has(e.day)).map(e => e.mood));
  if (t.n >= MOOD.groupMin && r.n >= MOOD.groupMin) {
    const dir = compare(t, r);
    items.push({ id: 'train', a: t, b: r, dir, line: `On the ${daysWord(t.n)} you trained, your mood averaged ${t.avg} out of 5; on the ${daysWord(r.n)} you didn't, ${r.avg}. ${dir === 'about the same' ? 'About the same either way.' : `A little ${dir} on training days.`}` });
  }
  const withSleep = log.filter(e => sl[e.day] != null);
  const sh = group(withSleep.filter(e => sl[e.day] < MOOD.shortSleepH).map(e => e.mood)), no = group(withSleep.filter(e => sl[e.day] >= MOOD.shortSleepH).map(e => e.mood));
  if (sh.n >= MOOD.groupMin && no.n >= MOOD.groupMin) {
    const dir = compare(sh, no);
    items.push({ id: 'sleep', a: sh, b: no, dir, line: `After the ${daysWord(sh.n)} with under ${MOOD.shortSleepH} hours' sleep, your mood averaged ${sh.avg} out of 5; after the ${daysWord(no.n)} with ${MOOD.shortSleepH} hours or more, ${no.avg}. ${dir === 'about the same' ? 'About the same either way.' : `A little ${dir} after short nights.`}` });
  }
  return { days: log.length, items };
}
