// Meal reminders timed to this person's own logging habits (pure logic; the Food page schedules them).
//
// From the last 14 days of meal logs, the usual time for each main meal (breakfast, lunch, dinner) is the median of
// the first log of that meal on each day, once there are at least 5 such days. If that meal isn't logged by the usual
// time + 45 minutes, ONE gentle reminder goes out that day for that meal. Never more than one per meal per day,
// never in quiet hours (23:00–08:00), none while Ramadan mode is on (meal times change while fasting), and the client
// can turn it off. Default: on only once the app knows at least one usual time (and the phone allows notifications).
//
// Logs made for a past time ("I'm logging yesterday's lunch") get a fixed slot time (js/foodquick.js timeFor, exactly
// on the hour): those say nothing about habits and are skipped.

// [J] Every number here is a judgement about when a reminder is useful, not a finding (audit 2026-12-22, journey
// finding 8): 14 days looked back, 5 logged days before a usual time is trusted, 45 minutes of grace, 2 hours late at
// most, quiet hours 23:00–08:00.
const DAY = 864e5;
export const SLOTS = ['Breakfast', 'Lunch', 'Dinner'];
export const LOOKBACK_DAYS = 14;
export const MIN_LOGS = 5;
export const GRACE_MIN = 45;
export const LATE_MAX_MIN = 120; // while the app is open, a missed time still counts for up to 2 hours after it
export const QUIET = { start: 23 * 60, end: 8 * 60 };
const SLOT_HOUR = { Breakfast: 8, Lunch: 13, Dinner: 20 }; // js/foodquick.js timeFor's fixed hours

const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const minuteOf = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
/** A time made up for a log entered later (on the hour, to the millisecond), not a real logging time. */
const synthetic = e => { const d = new Date(e.at); return d.getMinutes() === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0 && d.getHours() === SLOT_HOUR[e.meal]; };
const median = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/**
 * Usual logging time per slot, in minutes after midnight (or null with fewer than MIN_LOGS days).
 * Returns { Breakfast: { min, n } | null, Lunch: …, Dinner: … }.
 */
export function usualTimes(log = [], now = Date.now(), { days = LOOKBACK_DAYS, min = MIN_LOGS } = {}) {
  const from = now - days * DAY, today = dayKey(now), first = {};
  for (const e of log) {
    if (!SLOTS.includes(e.meal) || !(e.at >= from && e.at <= now) || synthetic(e)) continue;
    const k = dayKey(e.at); if (k === today) continue; // today isn't over: it can't count towards the habit
    const key = `${e.meal}|${k}`;
    if (!(key in first) || e.at < first[key]) first[key] = e.at;
  }
  const out = {};
  for (const s of SLOTS) {
    const mins = Object.entries(first).filter(([k]) => k.startsWith(s + '|')).map(([, t]) => minuteOf(t));
    out[s] = mins.length >= min ? { min: Math.round(median(mins)), n: mins.length } : null;
  }
  return out;
}

/** Is any slot known well enough for reminders? */
export const hasHabits = usual => SLOTS.some(s => usual?.[s]);
/** On or off: the client's choice ('on' / 'off'), else on once the habits are known. */
/**
 * Week 1 (comparison doc 2026-12-06 fix #10): until the app has learned a usual time, the first 14 days after the first
 * food log use everyday starter times, so the habit gets a nudge while it is forming. Learned times always win, and
 * someone who has never logged food gets none.
 */
export const STARTER = Object.freeze({ Breakfast: 9 * 60, Lunch: 13 * 60 + 30, Dinner: 20 * 60 });
export function withStarter(usual, log = [], now = Date.now()) {
  const first = Math.min(...log.map(e => e.at).filter(Number.isFinite));
  if (!Number.isFinite(first) || now - first > LOOKBACK_DAYS * DAY) return usual;
  return Object.fromEntries(SLOTS.map(s => [s, usual[s] || { min: STARTER[s], n: 0, starter: true }]));
}
export const enabled = (setting, usual) => setting === 'off' ? false : setting === 'on' ? true : hasHabits(usual);
/** Inside quiet hours (23:00–08:00)? */
export const quiet = (min, q = QUIET) => (q.start > q.end ? min >= q.start || min < q.end : min >= q.start && min < q.end);

/**
 * What to do for one day.
 * o: { usual, logged: Set of slots already logged that day, sent: slots already reminded that day, day (ms, any moment that
 *      day), now, ramadan, on }
 * Returns [{ slot, at (ms), due (true when it should fire now) }]: every reminder still to come today, plus any that
 * is due now (missed by up to LATE_MAX_MIN while the app is open).
 */
export function plan({ usual, logged = new Set(), sent = [], day = Date.now(), now = Date.now(), ramadan = false, on = true } = {}) {
  if (!on || ramadan || !usual) return [];
  const start = new Date(day); start.setHours(0, 0, 0, 0);
  const out = [];
  for (const s of SLOTS) {
    const u = usual[s]; if (!u || logged.has(s) || sent.includes(s)) continue;
    const m = u.min + GRACE_MIN; if (m >= 24 * 60 || quiet(m)) continue;
    const at = start.getTime() + m * 60e3;
    if (at > now) out.push({ slot: s, at, due: false });
    else if (now - at <= LATE_MAX_MIN * 60e3) out.push({ slot: s, at, due: true });
  }
  return out;
}

/**
 * Catching up when the app opens (web has no push without a server): reminders whose time came while the app was
 * closed, for meals still not logged today. Same rules: once per meal per day, none in quiet hours (nothing is shown
 * if the app is opened in quiet hours), none in Ramadan mode or when off.
 * o: { usual, logged: Set, sent: [], since (ms: when the app was last open; default the start of today), now, ramadan, on }
 * Returns the slots to nudge about (in meal order), or [].
 */
export function catchUp({ usual, logged = new Set(), sent = [], since, now = Date.now(), ramadan = false, on = true } = {}) {
  if (!on || ramadan || !usual || quiet(minuteOf(now))) return [];
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const from = Math.max(start.getTime(), since || 0);
  return SLOTS.filter(s => {
    const u = usual[s]; if (!u || logged.has(s) || sent.includes(s)) return false;
    const m = u.min + GRACE_MIN; if (m >= 24 * 60 || quiet(m)) return false;
    const at = start.getTime() + m * 60e3;
    // 19 Dec 2026 (journey brief): only within the window an open app would still show it (LATE_MAX_MIN, as in plan()),
    // so a skipped breakfast is never pushed at night when the app is next opened.
    return at > from && at <= now && now - at <= LATE_MAX_MIN * 60e3;
  });
}
/**
 * Which meals count as eaten on a day, for the reminders (journey brief, 19 Dec 2026). Reproduced on v306: one chai at
 * breakfast time marked Breakfast as logged, so its reminder never came. A drink on its own is a logged item, not a
 * completed meal; anything else in the slot is. isDrink(e) is supplied by the caller (Nutrition's dish kind 'drink').
 * entries: that day's food entries, already filtered to real ones (js/evidence.js eatenFood).
 */
export function mealsEaten(entries = [], isDrink = () => false) {
  return new Set(entries.filter(e => e?.meal && !isDrink(e)).map(e => e.meal));
}
/** One in-app nudge for the meals caught up on open. */
export function nudgeText(slots) {
  if (!slots?.length) return '';
  const names = slots.map(s => s.toLowerCase()), list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  const List = list[0].toUpperCase() + list.slice(1);
  return `${List} ${slots.length > 1 ? 'aren\'t' : 'isn\'t'} logged yet today. A quick photo or "say what you ate" does it. No worries if you skipped ${slots.length > 1 ? 'them' : 'it'}.`;
}

/** The notification's words: gentle, no guilt, no numbers. */
export function message(slot, starter = false) {
  const m = slot.toLowerCase();
  if (starter) return { title: `${slot} time`, body: `If you've eaten ${m}, a quick photo or "say what you ate" logs it. No worries if you skipped it.` };
  return { title: `${slot} not logged yet`, body: `You usually log ${m} around now. A quick photo or "say what you ate" does it. No worries if you skipped it.` };
}

/** "1:30 pm" for a minutes-after-midnight value. */
export function fmtMin(min) {
  const h = Math.floor(min / 60) % 24, mm = String(Math.round(min % 60)).padStart(2, '0');
  return `${h % 12 || 12}:${mm} ${h < 12 ? 'am' : 'pm'}`;
}

/** Stable notification ids: today's slots 7101–7103, tomorrow's 7104–7106 (one per meal per day, by construction). */
export const notifId = (slot, dayOffset = 0) => 7101 + SLOTS.indexOf(slot) + dayOffset * 3;
export const ALL_IDS = [0, 1].flatMap(d => SLOTS.map(s => notifId(s, d)));
