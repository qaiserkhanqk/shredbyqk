// "30 days of consistency" (Implementation Brief 03 §08, A4). Pure: no screen, no network, no writes.
//
// One shared theme and dates; every member's part is their OWN current plan. Joining writes nothing to a plan, adds no
// exercise, changes no target and overrides no hold. A day counts once, the same for everyone, whatever was done in it.
// Nothing here touches the leaderboard, wins, awards or prizes.
//
// A day can be counted in two ways, and the server stores which:
//   'local-check'       the member's phone holds a finished planned session for that day (js/opportunity.js, built on
//                       js/evidence.js). Checked on the phone. Never called "verified".
//   'self-report-rest'  a rest day in the plan, and the member tapped "I followed my rest plan". Self-reported.
// Doing nothing never counts as rest by itself. A hold or a pause is neutral: nothing is owed and nothing is shown.
import * as OPP from '../opportunity.js';

export const CHALLENGE_DAYS = 30;
export const BACKFILL_DAYS = 10; // the server's own limit for a late upload (club_claim)
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const list = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] || '');

/** The member's own part, in plain words, from the plan they already have. Read only. */
export function commitment(S, f = null, now = Date.now()) {
  const days = OPP.daysOn(S, OPP.todayKey(now)) || [];
  if ((f?.gate && !f.gate.exercise) || f?.brain?.hold || OPP.pauseOn(S, OPP.todayKey(now))) return { kind: 'neutral', lines: ['You can join and read along. Nothing is asked of you while training is on hold.'], stays: ['Your plan and any hold, exactly as they are'] };
  if (!days.length) return { kind: 'no-plan', lines: ['You have no training plan yet. You can still read your coach\'s responses, or set up a plan first.'], routes: [{ go: 'train', label: 'Set up my plan' }], stays: ['Nothing is added for you'] };
  return { kind: 'plan', days, lines: [`Your part is your own plan: ${days.length} training day${days.length === 1 ? '' : 's'} a week (${list(days.map(d => NAMES[d]))}), and your rest days.`,
    'A finished planned session counts as one day. A rest day counts if you say you followed it.', 'Every day counts the same. Doing more does not count more.'],
    stays: ['Your plan, exactly as it is', 'Your leaderboard points, wins and awards', 'Any hold or pause'] };
}

/**
 * May this local day be counted, and how? Read only.
 *   { ok:true, basis:'local-check' }                         a finished planned session is on the phone
 *   { ok:true, basis:'self-report-rest', ask:true }          a rest day: counted only if the member says so
 *   { ok:false, neutral:true }                               a hold or a pause: nothing owed
 *   { ok:false, reason:'not-yet'|'unfinished'|'no-record'|'outside'|'future' }
 */
export function dayClaim(S, key, { now = Date.now(), startsOn = null, endsOn = null, joinedOn = null } = {}) {
  const today = OPP.todayKey(now);
  if (key > today) return { ok: false, reason: 'future' };
  if ((startsOn && key < startsOn) || (endsOn && key > endsOn) || (joinedOn && key < OPP.keyAdd(joinedOn, -1)) || key < OPP.keyAdd(today, -BACKFILL_DAYS)) return { ok: false, reason: 'outside' };
  if (OPP.pauseOn(S, key)) return { ok: false, neutral: true };
  const d = OPP.range(S, key, key, now)[0];
  if (!d) return { ok: true, basis: 'self-report-rest', ask: true };                    // not a training day in the plan of that date
  if (d.status === 'held' || d.status === 'void') return { ok: false, neutral: true };
  if (d.status === 'rest') return { ok: true, basis: 'self-report-rest', ask: true };   // an approved rest instead of the session
  if (d.status === 'completed' && (d.done === 'app' || d.done === 'watch')) return { ok: true, basis: 'local-check', adjusted: !!d.adjustment };
  if (d.status === 'completed') return { ok: false, reason: 'no-record' };              // said so, but nothing on the phone to check
  if (d.status === 'partial' || d.started) return { ok: false, reason: 'unfinished' };
  return { ok: false, reason: key === today ? 'not-yet' : 'no-record' };
}
export const WHY_NOT = Object.freeze({ 'not-yet': 'Today\'s session is not finished yet.', unfinished: 'That session was started but not finished.', 'no-record': 'There is no finished session on this phone for that day.', outside: 'That day is outside the challenge, or too long ago.', future: 'That day has not come yet.' });

/** Days already counted with 'local-check' whose finished session is no longer on the phone (deleted, or a duplicate removed). */
export function revoked(S, counted = [], now = Date.now()) {
  return counted.filter(c => c.basis === 'local-check').filter(c => { const d = OPP.range(S, c.day, c.day, now)[0]; return !(d && d.status === 'completed' && (d.done === 'app' || d.done === 'watch')); }).map(c => c.day);
}
/** My own progress. Never anyone else's. */
export function progress(response, joined, now = Date.now()) {
  if (!response?.starts_on) return null;
  const today = OPP.todayKey(now), total = CHALLENGE_DAYS, n = (joined?.days || []).length;
  const dayNo = today < response.starts_on ? 0 : Math.min(total, Math.round((Date.parse(today) - Date.parse(response.starts_on)) / 864e5) + 1);
  return { total, mine: n, dayNo, over: today > response.ends_on, paused: !!joined?.paused, line: joined ? `${n} of ${total} days counted${joined.paused ? ' · paused' : ''}` : `Day ${dayNo} of ${total}` };
}
/** Exactly what a shared win shows, and to whom, before anything is sent. */
export function winPreview(club, name) {
  const n = (club?.people || []).length, who = club?.club?.kind === 'group' ? `the ${n} ${n === 1 ? 'person' : 'people'} in "${club.club.name}"` : `members of "${club?.club?.name || 'your club'}"`;
  return { audience: who, text: `${String(name || '').trim() || 'Teammate'} showed up today`, lines: [`Shown to: ${who}.`, 'They see your chosen name, today\'s date and "showed up today". Nothing about your plan, your session or your numbers.', 'You can remove it at any time.'] };
}
/** "Start together": the time on this phone's own clock, for one shared instant. */
export function startLabel(atUtc, { now = Date.now(), locale = undefined } = {}) {
  const t = Date.parse(atUtc); if (!Number.isFinite(t)) return '';
  const d = new Date(t), same = OPP.todayKey(t) === OPP.todayKey(now), tomorrow = OPP.todayKey(t) === OPP.keyAdd(OPP.todayKey(now), 1);
  const hm = d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  return `${same ? 'Today' : tomorrow ? 'Tomorrow' : NAMES[d.getDay()]} at ${hm}`;
}
