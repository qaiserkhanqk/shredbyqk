// The weekly review (QK intelligence brief, area 21): readable in under a minute. Four short lines: what changed,
// what helped, what is uncertain, and one optional next step. Built only from what the app already holds; when the
// data cannot support a line, the line says so instead of guessing. Pure; tested by tests/weekreview.test.mjs.
//   • "What helped" only names something the person actually did and kept (a lighter day they did not undo, sessions
//     done after a short-on-time choice). Never a cause it cannot show.
//   • The next step is optional and singular. No step at all is a valid answer ("keep the same week").
//   • At most 110 words in total (about 30 seconds at a normal reading speed).
import { RULE, TIER } from './brain-rules.js';
import { sleepRecent } from './daily-inputs.js';
import { underRange } from './whtr.js';
import { pregnantNow } from './lifestage.js'; // pregnancy said on any screen (25 Dec 2026, Twin brief 05)

const DAY = 864e5;
export const MAX_WORDS = 110;
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// A confirmed training day needs a real workout: demo sets, warm-up-only sets (type 'W') and deleted sets never count,
// the same rule as the local model (js/personal-model-app.js opportunities; 13 Dec 2026 review, coach.md C4).
export const isWorkout = s => !!s && !s.demo && !s.deleted && s.type !== 'W';
const real = (S, from, to) => [...(S.sessions || []).filter(isWorkout), ...(S.classes || []).filter(c => c && !c.deleted), ...(S.checkins || []).filter(c => c && !c.deleted)].filter(s => s && s.at >= from && s.at < to);
/** A safety hold on that stored day (illness, urgent bloods...): a safety-tier rule set rest, or the day is marked ill. */
export function holdOn(day) {
  if (!day) return false;
  if (day.ill || day.hold) return true;
  return Object.entries(day.rules || {}).some(([setting, id]) => RULE[id]?.tier <= TIER.safety && ['rest', 'rest-day'].includes(day.set?.[setting]));
}
const days = list => new Set(list.map(s => dk(s.at))).size;
export const words = t => String(t).trim().split(/\s+/).filter(Boolean).length;

/** Weekly weight change from weigh-ins in the last 21 days, or null when there are too few to say. */
function weightPerWeek(points, now) {
  const p = (points || []).filter(x => x.kg > 0 && x.at > now - 21 * DAY && x.at <= now).sort((a, b) => a.at - b.at);
  if (p.length < 3 || p[p.length - 1].at - p[0].at < 10 * DAY) return null;
  const xs = p.map(x => x.at / (7 * DAY)), ys = p.map(x => x.kg), mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  return xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
}

// 22 Dec 2026 (whole-app audit, journey finding 4): nights with a sleep figure this week come from the shared sleep
// resolver (check-ins, the Sleep screen, a watch), not only from the one sign-up question in S.mindLog. Before this the
// review said "not sure about sleep" for someone who logged every night.
const sleepNights = (S, now) => { try { return sleepRecent(S, { now, days: 7 }).n; } catch { return 0; } };

/**
 * @param S app state; o = { now, weights: [{at, kg}], planned: sessions planned per week }
 * @returns { changed, helped, uncertain, next, text, words }
 */
export function review(S = {}, o = {}) {
  const now = o.now ?? Date.now(), from = now - 7 * DAY, prevFrom = now - 14 * DAY;
  const tw = days(real(S, from, now)), lw = days(real(S, prevFrom, from)), planned = Math.max(0, +o.planned || 0);
  const bdays = Object.entries(S.dayBrain?.days || {}).filter(([k]) => k >= dk(from) && k <= dk(now));
  const adj = bdays.filter(([, d]) => Object.keys(d.set || {}).length);
  // "Kept" needs a record of that day: a logged workout. A change that was simply not undone, with nothing logged, is
  // not something the person can be said to have kept (13 Dec 2026 review, coach.md C4).
  const loggedOn = new Set(real(S, from - DAY, now + 1).map(x => dk(x.at)));
  const kept = adj.filter(([k, d]) => loggedOn.has(k) && Object.keys(d.set).some(s => !d.undone?.[s]));
  const short = (S.firstChoices || []).filter(c => c.at >= from && c.mins && c.mins <= 20).length;
  const wpw = weightPerWeek(o.weights, now), sleeps = Math.max((S.mindLog || []).filter(m => m.at >= from && m.sleep != null).length, sleepNights(S, now));

  const changed = [`${tw} training day${tw === 1 ? '' : 's'} this week${lw || tw ? ` (${lw} the week before)` : ''}${planned ? `, ${planned} planned` : ''}.`,
    adj.length ? `The plan was adjusted on ${adj.length} day${adj.length === 1 ? '' : 's'}.` : '',
    wpw != null ? `Weight ${Math.abs(wpw) < 0.1 ? 'held steady' : `${wpw > 0 ? 'rose' : 'fell'} about ${Math.abs(Math.round(wpw * 10) / 10)} kg a week`}.` : ''].filter(Boolean).join(' ');

  const helpedBits = [kept.length ? `You kept ${kept.length} of ${adj.length} adjusted day${adj.length === 1 ? '' : 's'}.` : '',
    short && tw ? `Short sessions still counted: you chose 20 minutes or less ${short === 1 ? 'once' : `${short} times`}.` : ''].filter(Boolean);
  const helped = helpedBits.join(' ') || 'Not enough this week to say what helped.';

  const gaps = [wpw == null && /lose|gain|recomp/.test(S.profile?.goal || '') ? 'weight (fewer than 3 weigh-ins over 10 days)' : '',
    sleeps < 3 ? 'sleep (logged on fewer than 3 nights)' : '', !tw && !lw ? 'training (nothing logged for two weeks)' : ''].filter(Boolean);
  const uncertain = gaps.length ? `Not sure yet about ${gaps.join(' and ')}.` : 'Nothing important is missing.';

  let next = 'Nothing to change: keep the same week.';
  // Below the healthy range for their height: point to a doctor, never "nothing to change" (compliance review, 2026-12-12).
  // Weight-for-height index under 18.5 = underweight in adults: WHO, Obesity: preventing and managing the global
  // epidemic, WHO Technical Report Series 894, 2000 (PubMed 11234459). A safety check a waist cannot replace: kept
  // (23 Dec 2026, js/whtr.js underRange).
  let doctor = '';
  { if (!(+S.profile?.age < 18) && underRange(S.profile || {})) doctor = 'Your weight is below the healthy range for your height. Please talk to your doctor before changing anything else.'; }
  // Under 18 the adult cut-off does not apply; a steady fall is enough to point to a parent and a doctor.
  if (+S.profile?.age < 18 && wpw != null && wpw <= -0.25) doctor = 'Your weight has been going down. Please tell a parent and check with your doctor before changing anything else.';
  // A safety hold always wins: no session, no loading, on every screen (13 Dec 2026 review, coach.md C4). o.hold lets the
  // caller pass today's live decision (js/brain-today.js decideToday().hold) as well as the stored day.
  const hold = !!o.hold || holdOn(S.dayBrain?.days?.[dk(now)]);
  if (hold || (pregnantNow(S) && !S.profile?.pregnancyCleared)) next = 'Nothing to add this week. Rest and recovery come first.';
  else if (planned && tw < planned) { const d = new Date(now + DAY); next = `Optional: one short session on ${WD[d.getDay()]}, even 10 minutes.`; }
  else if (gaps[0]?.startsWith('weight')) next = 'Optional: weigh in on two mornings this week, same time, after the toilet.';
  else if (gaps.some(g => g.startsWith('sleep'))) next = 'Optional: tap how you slept on three mornings.';
  if (doctor) next = doctor; // a doctor prompt is never replaced by an optional tip

  const text = [`What changed: ${changed}`, `What helped: ${helped}`, `Uncertain: ${uncertain}`, `Next: ${next}`].join('\n');
  return { changed, helped, uncertain, next, text, words: words(text), hold };
}

/**
 * The four-week look back (review 12 Dec 2026, Ayesha day 28). Counts planned days against confirmed completions only:
 * a planned day with no log and no answer stays "unknown", never "missed" (silence is not a failure). A day the
 * person said they skipped is a skip; "doing it another day" is neither. Never claims the app caused anything.
 * @param plannedDays ['YYYY-MM-DD'] the days a session was planned in the window
 * @param o { now, days: 28, shortMins: 20 }
 * @returns { planned, confirmed, short, skipped, unknown, offerShort, text }
 */
export function monthReview(S = {}, plannedDays = [], o = {}) {
  const now = o.now ?? Date.now(), span = o.days ?? 28, shortMins = o.shortMins ?? 20, from = now - span * DAY;
  const inWin = [...new Set(plannedDays)].filter(d => d >= dk(from) && d <= dk(now));
  const doneBy = new Map();
  for (const s of real(S, from, now + 1)) { const d = dk(s.at); doneBy.set(d, [...(doneBy.get(d) || []), s]); }
  const answer = new Map((S.oppLog || []).filter(e => e?.day).map(e => [e.day, e.status]));
  const short = d => (S.firstChoices || []).some(c => dk(c.at) === d && c.mins && c.mins <= shortMins);
  let confirmed = 0, shortN = 0, skipped = 0, unknown = 0;
  for (const d of inWin) {
    if (doneBy.has(d) || answer.get(d) === 'completed') { confirmed++; if (short(d)) shortN++; }
    else if (answer.get(d) === 'missed') skipped++;
    else if (answer.get(d) !== 'rescheduled') unknown++;
  }
  const offerShort = shortN > 0;
  const text = [`${confirmed} of ${inWin.length} planned sessions are confirmed${shortN ? `, ${shortN} of them short` : ''}.`,
    unknown ? `${unknown} ${unknown === 1 ? 'has' : 'have'} no record, so ${unknown === 1 ? 'it is' : 'they are'} left as unknown.` : '',
    skipped ? `You skipped ${skipped} on purpose.` : '',
    offerShort ? 'Keep the shorter option available next week? You can change it any day.' : ''].filter(Boolean).join(' ');
  return { planned: inWin.length, confirmed, short: shortN, skipped, unknown, offerShort, text };
}

/** Planned dates in the last `span` days from the training days now set (weekday numbers), from the person's start.
 *  Today is left out (it is not over yet). Returns [] for someone who started less than 21 days ago: a four-week view
 *  needs most of the four weeks first. The plan may have changed in the window, which the screen says. */
export function plannedDays(plan = {}, startedAt = null, now = Date.now(), span = 28) {
  const days = Array.isArray(plan.days) ? plan.days : [];
  if (!days.length || !(startedAt > 0) || now - startedAt < 21 * DAY) return [];
  const out = [], t0 = new Date(now); t0.setHours(12, 0, 0, 0);
  for (let i = 1; i <= span; i++) { const t = t0.getTime() - i * DAY; if (t >= startedAt - DAY / 2 && days.includes(new Date(t).getDay())) out.push(dk(t)); }
  return out.reverse();
}
