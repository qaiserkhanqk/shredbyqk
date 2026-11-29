// Keeping people going: a weekly promise they set themselves, where they stand against it, a way back after days off,
// and a count of weeks kept. Product owner, 2026-11-29: "making client follow the plans, keeping them accountable and
// motivated: this is main."
// Rules: it uses the person's own numbers, never invented ones. No guilt and no fear. The ask after time off is always
// the smallest useful step. A week is Monday to Sunday.
// Pure; tested by tests/motivate.test.mjs. Notifications to a closed app need the server (tools/push-checkins.mjs).
const DAY = 864e5;
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const weekStart = t => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
export const weekKey = t => { const d = new Date(weekStart(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** The days someone trained: gym sets (not demos), classes and runs. Returns sorted day-start times. */
export function trainedDays(S = {}, now = Date.now()) {
  const at = [...(S.sessions || []).filter(x => !x.demo), ...(S.classes || []), ...(S.run?.log || [])].map(x => x.at).filter(t => t > 0 && t <= now);
  return [...new Set(at.map(startOfDay))].sort((a, b) => a - b);
}
const inWeek = (days, t) => { const a = weekStart(t), b = a + 7 * DAY; return days.filter(d => d >= a && d < b).length; };

/* ---------- The weekly promise ---------- */
export const COMMIT_CHOICES = [2, 3, 4, 5, 6];
export const targetFor = (S, now = Date.now()) => +S.commit?.[weekKey(now)] || null;
/** Ask at the start of each week (any day, until answered), once they have signed up. */
export const commitDue = (S, now = Date.now()) => !!S.profile?.startedAt && !targetFor(S, now);
export const commitAsk = S => ({ text: 'How many sessions are you promising yourself this week?', suggest: Math.max(2, Math.min(6, +S.profile?.weeklyGoal || +S.profile?.trainDays || 3)) });
export function commit(S, n, now = Date.now()) { const k = Math.max(1, Math.min(7, Math.round(n))); (S.commit ||= {})[weekKey(now)] = k; return k; }

/**
 * Where they stand this week.
 * @returns { target, done, left, daysLeft (including today), state, text }
 * state: 'kept' | 'ahead' | 'onTrack' | 'tight' (must train every remaining day) | 'short' (cannot all fit now) | 'none'
 */
export function weekStatus(S, now = Date.now()) {
  const target = targetFor(S, now); if (!target) return { target: null, state: 'none' };
  const days = trainedDays(S, now), done = inWeek(days, now), left = Math.max(0, target - done);
  const trainedToday = days.includes(startOfDay(now)), daysLeft = 7 - ((new Date(now).getDay() + 6) % 7) - (trainedToday ? 1 : 0);
  const s = n => `${n} session${n === 1 ? '' : 's'}`;
  let state, text;
  if (!left) { state = 'kept'; text = done > target ? `${done} done this week: more than the ${target} you promised.` : `All ${target} done. You kept your word this week.`; }
  else if (left > daysLeft) { state = 'short'; text = daysLeft > 0 ? `${done} of ${target} done. ${s(daysLeft)} still fit${daysLeft === 1 ? "s" : ""} this week: do ${daysLeft === 1 ? 'that one' : 'those'}, and it is a better week than stopping here.` : `${done} of ${target} this week. A new week starts tomorrow.`; }
  else if (left === daysLeft) { state = 'tight'; text = `${done} of ${target} done, ${s(left)} to go and ${daysLeft} day${daysLeft === 1 ? '' : 's'} left. ${trainedToday ? 'Every remaining day counts.' : 'Today is one of them.'}`; }
  else { const expected = target * (((new Date(now).getDay() + 6) % 7) + 1) / 7; state = done >= expected ? 'ahead' : 'onTrack'; text = `${done} of ${target} done, ${s(left)} to go with ${daysLeft} day${daysLeft === 1 ? '' : 's'} left.`; }
  return { target, done, left, daysLeft, state, text, pct: Math.min(100, Math.round(100 * done / target)) };
}

/** Weeks in a row (before this one) in which the promise was kept. Weeks with no promise use the usual weekly goal. */
export function weeksKept(S, now = Date.now()) {
  const days = trainedDays(S, now); let n = 0;
  for (let t = weekStart(now) - 7 * DAY; n < 520; t -= 7 * DAY) {
    const target = +S.commit?.[weekKey(t)] || +S.profile?.weeklyGoal || 0;
    if (!target || inWeek(days, t) < target) break; n++;
  }
  return n;
}

/* ---------- The way back after days off ---------- */
/**
 * @returns null (trained in the last 2 days, or never trained) or { daysOff, level, title, text, cta }
 * The numbers in the text are the person's own (sessions so far, weeks kept).
 */
export function comeback(S, now = Date.now()) {
  const days = trainedDays(S, now); if (!days.length) return null;
  const daysOff = Math.round((startOfDay(now) - days[days.length - 1]) / DAY); if (daysOff < 3) return null;
  const total = days.length, own = total >= 5 ? ` You have ${total} sessions behind you: that work is still there.` : '';
  if (daysOff < 7) return { daysOff, level: 1, title: `${daysOff} days since your last session`, text: `One short session today puts this week back on track.${own}`, cta: 'Start today\'s session' };
  if (daysOff < 14) return { daysOff, level: 2, title: 'A week off', text: `It happens to everyone. Do 10 minutes today: the first one back is the only hard one.${own}`, cta: 'Do 10 minutes' };
  return { daysOff, level: 3, title: `${Math.round(daysOff / 7)} weeks away`, text: `Welcome back whenever you are ready. Your first sessions back start lighter, then build up again.${own}`, cta: 'Start an easy session' };
}

/** One line for the coach's dashboard, or null: who needs a message from QK himself. */
export function coachFlag(S, now = Date.now()) {
  const c = comeback(S, now); if (c && c.level >= 2) return `No training for ${c.daysOff} days`;
  const days = trainedDays(S, now); let missed = 0;
  for (let t = weekStart(now) - 7 * DAY, i = 0; i < 2; i++, t -= 7 * DAY) { const target = +S.commit?.[weekKey(t)]; if (target && inWeek(days, t) < target) missed++; }
  return missed === 2 ? 'Missed their weekly promise two weeks running' : null;
}
