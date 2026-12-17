// The week and the month told from ONE evidence source (Connected coaching brief §5, 17 Dec 2026). The weekly review,
// the monthly report's "Small wins" and its new first screen all read here, and here reads only js/evidence.js
// (dayEvidence, the same day facts Home's daily wins use) and js/acts.js (canonical walks). Every eligible event is
// counted, including ones that were never shown or celebrated; a congratulation is never counted.
// Pure; no browser APIs; tested in tests/winstory.test.mjs.
//
// Defensible numbers only:
//   • "Last month you logged N" only when both months are fully inside the time the person has used the app, the
//     earlier month had walk records, and the two months' recorded days are close (within 20% [J]). Otherwise a plain
//     count, never a decline made out of missing data.
//   • A first or partial month says "Since you joined" with the dates.
//   • The current month is a preview, marked as such.
//   • Up to three wins, each from a different area; the same walks are never counted as a second achievement.
import { dayEvidence, addDays, keyOf, trainGoal, weekday } from './evidence.js';
import { habitOf, walks, weeksOfMonth, times, inWords } from './acts.js';

export const STORY_VERSION = 1;
// [J] months whose recorded days differ by more than this are not compared head to head (a rate is shown instead).
export const COVERAGE_GAP = 0.2;
// [J] a monthly win needs at least this many occasions: one walk is a walk, not a monthly story.
export const MIN_MONTH = { walks: 2, sleep: 3, strength: 2 };
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = n => String(n).padStart(2, '0');
export const prevMonth = mk => { let [y, m] = mk.split('-').map(Number); if (--m < 1) { m = 12; y--; } return `${y}-${pad(m)}`; };
export const lastDay = mk => { const [y, m] = mk.split('-').map(Number); return `${mk}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`; };
const nice = key => { const [y, m, d] = key.split('-').map(Number); return `${d} ${MONTHS[m - 1].slice(0, 3)}`; };

/** When the person started (local key): profile start, the brain's start, or the earliest record. */
export function joinedKey(S = {}, tz) {
  const t = [S.profile?.startedAt, S.dayBrain?.since, S.profile?.createdAt].map(Number).filter(x => x > 0);
  if (t.length) return keyOf(Math.min(...t), tz);
  const firsts = [...(S.sessions || []), ...(S.food?.log || []), ...(S.readiness || [])].map(x => +x?.at).filter(x => x > 0);
  return firsts.length ? keyOf(Math.min(...firsts), tz) : null;
}

/** Days of a month to count: from the later of the 1st and the joining day, to the earlier of month end and today. */
export function monthWindow(S, mk, { now = Date.now(), tz } = {}) {
  const today = keyOf(now, tz), joined = joinedKey(S, tz), first = `${mk}-01`, last = lastDay(mk);
  const from = joined && joined > first ? joined : first, to = today < last ? today : last;
  return { from, to, partial: from > first, preview: today <= last && today >= first, before: to < from, joined };
}

/** Days with any record that could carry a walk (a walk, a timer walk, or a step count from a phone or watch). */
function recordedDays(S, ws, from, to) {
  const d = new Set(ws.filter(w => w.localDate >= from && w.localDate <= to).map(w => w.localDate));
  for (const k of Object.keys(S.food?.steps || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k >= from && k <= to && +S.food.steps[k] > 0) d.add(k);
  return d.size;
}

/** The walk part of a month: totals, weekly bars with exact numbers, the dated entries and a fair comparison. */
export function walkMonth(S, mk, opts = {}) {
  const { now = Date.now(), tz, uid = 'local' } = opts, habit = habitOf(S), w = monthWindow(S, mk, opts);
  const all = walks(S, { uid, now, tz });
  const inMonth = all.filter(x => x.month === mk && x.localDate >= w.from && x.localDate <= w.to);
  const dinner = habit?.after === 'Dinner' && inMonth.length > 0 && inMonth.every(x => x.afterMeal);
  const occ = x => (dinner ? x.localDate : x.id); // after-dinner habit counts evenings; otherwise each walk
  const count = new Set(inMonth.map(occ)).size;
  // Only weeks that touch the counted days: a preview never draws empty future weeks as if they were missed.
  const bars = weeksOfMonth(mk).filter(wk => wk <= w.to && addDays(wk, 6) >= w.from).map(wk => {
    const xs = inMonth.filter(x => x.week === wk);
    return { week: wk, label: `w/c ${nice(wk)}`, count: new Set(xs.map(occ)).size };
  });
  const weeks = bars.filter(b => b.count > 0).length;
  // Comparison with last month, only when it is fair.
  const pm = prevMonth(mk), pw = monthWindow(S, pm, opts), prevAll = all.filter(x => x.month === pm && x.localDate >= pw.from && x.localDate <= pw.to);
  const prevCount = new Set(prevAll.map(x => (dinner ? x.localDate : x.id))).size;
  const recNow = recordedDays(S, all, w.from, w.to), recPrev = recordedDays(S, all, pw.from, pw.to);
  const fullBoth = !w.partial && !pw.partial && !pw.before && pw.joined != null && pw.joined <= `${pm}-01`;
  const close = recNow > 0 && recPrev > 0 && Math.abs(recNow - recPrev) / Math.max(recNow, recPrev) <= COVERAGE_GAP;
  const compare = fullBoth && prevAll.length > 0 && close && !w.preview ? { prev: prevCount, month: pm } : null;
  return { month: mk, count, walks: inMonth.length, weeks, dinner, bars, compare, recordedDays: recNow, eligibleDays: daysBetween(w.from, w.to),
    entries: inMonth.map(x => ({ date: x.localDate, mins: x.mins, afterDinner: !!x.afterMeal, devices: x.devices, edited: x.edited })), window: w };
}
const daysBetween = (a, b) => (b < a ? 0 : Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5) + 1);

/** Day facts over the month window, using the same dayEvidence as Home's daily wins. */
export function dayFacts(S, mk, opts = {}) {
  const { now = Date.now(), tz } = opts, w = monthWindow(S, mk, opts), out = [];
  if (w.before) return out;
  for (let k = w.from; k <= w.to; k = addDays(k, 1)) out.push(dayEvidence(S, k, { now, tz }));
  return out;
}

/**
 * The month's story. Returns { month, title, preview, sinceJoined, headline, wins: [≤3], chart, next, details, empty }.
 * Each win: { id, cat, text, value, unit, goal, dates, quality, scope }.
 */
export function monthStory(S = {}, mk, opts = {}) {
  const { now = Date.now(), tz, uid = 'local' } = opts;
  mk ||= keyOf(now, tz).slice(0, 7);
  const w = monthWindow(S, mk, opts), name = MONTHS[+mk.slice(5) - 1], wins = [];
  const title = `${name} ${mk.slice(0, 4)}`;
  if (w.before) return { month: mk, title, preview: false, empty: true, headline: null, wins: [], chart: null, next: null, details: null, v: STORY_VERSION };
  const days = dayFacts(S, mk, opts), wm = walkMonth(S, mk, opts), habit = habitOf(S);

  // Walks (activity, from canonical walks).
  if (wm.count >= MIN_MONTH.walks) {
    const across = wm.weeks > 1 ? ` across ${wm.weeks} weeks` : '';
    const text = wm.dinner ? `You walked after dinner ${times(wm.count)}${across}.` : `You logged ${wm.count} walks${across}.`;
    const cmp = wm.compare ? ` Last month you logged ${wm.compare.prev}.` : '';
    wins.push({ id: `${uid}:month:${mk}:walks`, cat: 'activity', text: text + cmp, value: wm.count, unit: wm.dinner ? 'evenings' : 'walks', goal: habit?.perWeek ?? null,
      dates: wm.entries.map(e => e.date), quality: wm.entries.some(e => e.devices.includes('watch')) ? 'recorded' : 'mixed', scope: 'private' });
  }
  // Strength sessions against the written plan (planned days that had a logged session; self-reports kept apart).
  const tg = trainGoal(S);
  if (tg.days?.length) {
    const planned = days.filter(d => tg.days.includes(weekday(d.key)));
    const done = planned.filter(d => d.training.met && d.training.source === 'logged');
    if (planned.length >= MIN_MONTH.strength && done.length > 0)
      wins.push({ id: `${uid}:month:${mk}:strength`, cat: 'training', text: `You completed ${done.length} of ${planned.length} planned strength sessions.`, value: done.length, unit: 'sessions', goal: planned.length,
        dates: done.map(d => d.key), quality: 'recorded', scope: 'shareable' });
  }
  // Sleep regularity on recorded nights (against your own usual; never good or bad sleep).
  const reg = days.filter(d => d.sleep.met && d.sleep.usual != null);
  if (reg.length >= MIN_MONTH.sleep) wins.push({ id: `${uid}:month:${mk}:sleep`, cat: 'sleep', text: `Your sleep was close to your usual on ${reg.length} recorded nights.`, value: reg.length, unit: 'nights', goal: null,
    dates: reg.map(d => d.key), quality: 'self-reported', scope: 'private' });
  // A verified return in a difficult month: acknowledged, never dressed up.
  if (!wins.length) {
    const trained = days.filter(d => d.training.met);
    if (trained.length) wins.push({ id: `${uid}:month:${mk}:effort`, cat: 'training', text: `You trained on ${trained.length} day${trained.length === 1 ? '' : 's'}${w.partial ? ' since you joined' : ' this month'}.`, value: trained.length, unit: 'days', goal: null, dates: trained.map(d => d.key), quality: 'mixed', scope: 'shareable' });
  }

  const top = wins.slice(0, 3);
  const headline = !top.length ? null
    : wm.weeks >= 3 && wm.count >= MIN_MONTH.walks ? `You kept walking through ${name}.`
    : top[0].cat === 'training' && top[0].goal && top[0].value / top[0].goal >= 0.75 ? `You kept to your strength plan in ${name}.`
    : `${name} in a few lines.`;
  const perWeek = wm.count / Math.max(1, wm.bars.length);
  // Next focus: the goal, or what the month actually managed if that was lower (an achievable version, never more).
  // Mid-month (preview) the goal is kept as it is: half a month is too early to lower it.
  const keepN = habit ? (w.preview ? habit.perWeek : Math.max(1, Math.min(habit.perWeek, Math.round(perWeek)))) : 0;
  const next = habit ? { label: w.preview ? 'Rest of the month' : 'Next month', text: `Keep ${inWords(keepN)} ${habit.after === 'Dinner' ? 'after-dinner walk' : 'walk'}${keepN === 1 ? '' : 's'} each week.`, perWeek: keepN, actions: ['keep', 'adjust', 'details'] } : null;
  const chart = wm.walks ? { title: wm.dinner ? 'Walks after dinner, by week' : 'Walks, by week', bars: wm.bars, unit: wm.dinner ? 'evenings' : 'walks', alt: wm.bars.map(b => `${b.label}: ${b.count}`).join(', ') } : null;
  return {
    month: mk, title, preview: w.preview, sinceJoined: w.partial ? `Since you joined on ${nice(w.from)}` : null, empty: !top.length,
    headline, wins: top, chart, next,
    details: { from: w.from, to: w.to, recordedDays: wm.recordedDays, eligibleDays: wm.eligibleDays, walks: wm.entries,
      provenance: 'Walks you logged, your walk timer and walks Apple Health shared from your watch, each counted once. Sessions from your training log. Sleep from your morning check-in.' },
    v: STORY_VERSION,
  };
}

/** The story as plain lines (report text, VoiceOver, PDF). Private by default: the caller decides who sees it. */
export function storyLines(st) {
  if (!st || st.empty) return [];
  return [st.headline, ...(st.preview ? [`${st.title} so far (the month isn't finished)`] : []), ...(st.sinceJoined ? [st.sinceJoined] : []),
    ...st.wins.map(w => w.text), ...(st.next ? [`${st.next.label} · ${st.next.text}`] : [])].filter(Boolean);
}

/** The week in plan terms for the Monday review: "Walks after dinner: 2 of 3 planned." null without a record. */
export function weekWalkLine(S, weekKey, opts = {}) {
  const habit = habitOf(S), ws = walks(S, opts).filter(w => w.week === weekKey);
  if (!ws.length) return null;
  const dinner = habit?.after === 'Dinner' && ws.every(w => w.afterMeal);
  const count = dinner ? new Set(ws.map(w => w.localDate)).size : ws.length;
  const label = dinner ? 'Walks after dinner' : 'Walks';
  return habit && (dinner || !habit.after) ? `${label}: ${count} of ${habit.perWeek} planned.` : `${label}: ${count} logged.`;
}
