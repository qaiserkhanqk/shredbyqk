// "How did this change work?" (Implementation Brief 03 §07, A3). Pure: no screen, no network.
//
// A private look back at one accepted change, inside the weekly review. It reports what was recorded, never why:
// "what happened", "not enough information yet" or "no longer applies". No causal words, no score.
//
// Where the facts come from (nothing is copied, the plan is not duplicated):
//   • S.decision.log     today-only time changes made through js/decision.js (accept, keep, undo)
//   • S.barrier.undo     the last recurring change the member reviewed and committed (js/barrier.js commit)
//   • S.club.reviews     a small reference this module adds when a change came from a coach's published response,
//                        because the decision log is short (js/decision.js LOG_KEEP) and does not say where a change
//                        came from. Kept REVIEW_KEEP entries / REVIEW_DAYS days, on the phone only, deleted with the
//                        member's data (S.club is a personal key, js/owner.js).
//   • js/opportunity.js  what was planned and what was recorded on each day, judged against the plan of that day
// Sources are kept apart: 'coach-response' (a published QK coach response the member chose to use), 'app' (the app's
// own proposal), 'member' (the member's own edit). A coach marking something "reviewed" is not a source of anything.
import * as OPP from '../opportunity.js';

export const REVIEW_KEEP = 60, REVIEW_DAYS = 120;   // [J] the same four months as one-off exceptions (js/opportunity.js)
export const WINDOW_DAYS = 7;                        // [J] seven days before and after a repeated change (brief §07)
export const EXPIRE_DAYS = 30;                       // [J] a change older than this is "no longer applies" for review
export const SOURCES = Object.freeze({ 'coach-response': 'From a QK coach response you chose to use', app: 'Suggested by the app', member: 'Your own change' });
export const ANSWERS = Object.freeze([{ id: 'helped', label: 'It helped' }, { id: 'too-much', label: 'Too much' }, { id: 'no-difference', label: 'No difference' }, { id: 'unclear', label: 'Not sure' }]);
const DAY = 864e5, NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dayText = k => { const [y, m, d] = k.split('-').map(Number); return `${NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`; };

/** Add the small reference for one accepted change. Called at the moment of acceptance only. */
export function note(S, r) {
  if (!S || !r?.changeId || !r.day) return null;
  const c = (S.club ||= {}); c.reviews ||= [];
  if (c.reviews.some(x => x.changeId === r.changeId)) return null;
  const rec = { changeId: String(r.changeId), source: r.source in SOURCES ? r.source : 'app', ref: r.ref || null, version: r.version || 1, owner: S.ownerUid || S.cloud?.uid || 'local',
    scope: r.scope === 'recurring' ? 'recurring' : 'day', day: r.day, what: r.what || 'time', intent: String(r.intent || '').slice(0, 80), at: r.at || Date.now(),
    reviewOn: OPP.keyAdd(r.day, r.scope === 'recurring' ? WINDOW_DAYS : 1), expires: OPP.keyAdd(r.day, EXPIRE_DAYS), reversal: null, answer: null };
  c.reviews.push(rec);
  const cut = OPP.keyAdd(OPP.todayKey(rec.at), -REVIEW_DAYS);
  c.reviews = c.reviews.filter(x => x.day >= cut).slice(-REVIEW_KEEP);
  return rec;
}

/** Every change that can be looked back on, newest first. Read only. */
export function collect(S, now = Date.now()) {
  const out = [], seen = new Set(), owner = S?.ownerUid || S?.cloud?.uid || 'local';
  const log = S?.decision?.log || [], undone = new Set(log.filter(x => x.decision === 'undo').map(x => x.day));
  for (const r of S?.club?.reviews || []) { if (r.owner !== owner) continue; seen.add(r.changeId); out.push({ ...r, reversed: r.scope === 'day' && undone.has(r.day) }); }
  for (const x of log) {
    if (x.decision !== 'accept' || seen.has(x.id)) continue; seen.add(x.id);
    out.push({ changeId: x.id, source: 'app', ref: null, version: 1, owner, scope: 'day', day: x.day, what: 'time', intent: 'fit today\'s session into the time you had', at: x.at, from: x.from || null, to: x.to || null,
      reviewOn: OPP.keyAdd(x.day, 1), expires: OPP.keyAdd(x.day, EXPIRE_DAYS), reversal: null, answer: null, reversed: undone.has(x.day) });
  }
  const u = S?.barrier?.undo;
  if (u?.id && !seen.has(u.id) && (!u.account || u.account === owner)) {
    const day = OPP.todayKey(u.at), still = OPP.planSig(S) === u.sigAfter;
    out.push({ changeId: u.id, source: 'member', ref: null, version: 1, owner, scope: 'recurring', day, what: u.field === 'days' ? 'days' : 'minutes', intent: u.field === 'days' ? 'train on days that fit' : 'sessions that fit your time', at: u.at,
      reviewOn: OPP.keyAdd(day, WINDOW_DAYS), expires: OPP.keyAdd(day, EXPIRE_DAYS), reversal: u.id, answer: S?.club?.answers?.[u.id] || null, reversed: false, superseded: !still, rev: u.rev });
  }
  for (const r of out) if (!r.answer && S?.club?.answers?.[r.changeId]) r.answer = S.club.answers[r.changeId];
  return out.sort((a, b) => b.at - a.at);
}

const count = s => ({ planned: s.due + s.rest + s.held, done: s.completed, partial: s.partial, unknown: s.unknown, missed: s.missed, held: s.held });
/**
 * What was recorded for one change. Returns { state, lines, offers }.
 *   state  'day' | 'compared' | 'early' (not enough information yet) | 'gone' (no longer applies) | 'reversed' | 'mixed'
 */
export function result(S, r, now = Date.now()) {
  const today = OPP.todayKey(now), src = SOURCES[r.source] || SOURCES.app;
  if (r.reversed) return { state: 'reversed', lines: [`${dayText(r.day)}: you took this change back the same day.`, src + '.'], offers: [] };
  if (today > r.expires || r.superseded) return { state: 'gone', lines: ['No longer applies. Your plan has changed since.', src + '.'], offers: [] };
  if (r.scope === 'day') {
    if (today <= r.day) return { state: 'early', lines: ['Not enough information yet. The day is not over.'], offers: [] };
    const d = OPP.range(S, r.day, r.day, now)[0];
    const what = r.what === 'time' ? `a shorter session${r.to?.minutes ? ` (about ${r.to.minutes} minutes)` : ''}` : 'a session with the kit you had';
    const happened = !d ? 'There is no record for that day.' : d.status === 'completed' ? 'That session was recorded as done.' : d.status === 'partial' ? 'That session was recorded as partly done.'
      : d.status === 'held' ? 'Training was on hold that day.' : d.status === 'missed' ? 'You said that session did not happen.' : 'Nothing was recorded for that session, so the app does not know.';
    return { state: d && ['completed', 'partial', 'missed', 'held'].includes(d.status) ? 'day' : 'early', lines: [`${dayText(r.day)}: you chose ${what}, for that day only.`, happened, src + '.'], offers: ['keep'], status: d?.status || 'unknown' };
  }
  // A repeated change: the same number of days before and after, each judged against the plan of its own day.
  const from = r.day, afterEnd = OPP.keyAdd(from, WINDOW_DAYS - 1);
  if (today <= afterEnd) return { state: 'early', lines: [`Not enough information yet. This looks at the ${WINDOW_DAYS} days after the change.`], offers: [] };
  const b = OPP.summary(S, OPP.keyAdd(from, -WINDOW_DAYS), OPP.keyAdd(from, -1), now), a = OPP.summary(S, from, afterEnd, now), cb = count(b), ca = count(a);
  const revs = (S?.opps?.revs || []).filter(v => v.from > from && v.from <= afterEnd).length; // another plan edit inside the window
  const line = (label, c, s) => `${label}: ${c.done} of ${s.due} planned sessions recorded as done${c.partial ? `, ${c.partial} partly` : ''}${c.unknown ? `, ${c.unknown} with no record` : ''}${c.held ? `, ${c.held} on hold` : ''}.`;
  const lines = [line(`The ${WINDOW_DAYS} days before`, cb, b), line(`The ${WINDOW_DAYS} days after`, ca, a)];
  if (revs) return { state: 'mixed', lines: [...lines, 'Your plan was changed again in that time, so the two changes cannot be told apart.', src + '.'], offers: ['coach'], before: cb, after: ca };
  if (a.unknown + b.unknown > 0 && (a.known < 2 || b.known < 2)) return { state: 'early', lines: [...lines, 'Not enough information yet: too many days have no record.'], offers: [], before: cb, after: ca };
  if (a.held || b.held) lines.push('Days on hold are not counted either way.');
  lines.push('This is what was recorded. It does not say what caused it.', src + '.');
  return { state: 'compared', lines, offers: ['keep', 'another', 'coach'], before: cb, after: ca };
}

/** The single most useful item for this week's review, or null. Read only. */
export function due(S, now = Date.now()) {
  const today = OPP.todayKey(now);
  const xs = collect(S, now).filter(r => !r.answer && r.reviewOn <= today && today <= r.expires && !r.reversed);
  return xs.sort((a, b) => (a.scope === b.scope ? b.at - a.at : a.scope === 'recurring' ? -1 : 1))[0] || null;
}
/** Save the member's own answer, on the phone. Returns what (if anything) may be counted for the coach's summary. */
export function answer(S, r, id) {
  if (!ANSWERS.some(a => a.id === id) || !r?.changeId) return null;
  const c = (S.club ||= {}); c.answers ||= {}; c.answers[r.changeId] = id;
  const mine = (c.reviews || []).find(x => x.changeId === r.changeId); if (mine) mine.answer = id;
  const ks = Object.keys(c.answers); while (ks.length > REVIEW_KEEP) delete c.answers[ks.shift()];
  return r.source === 'coach-response' && r.ref ? { response: r.ref, value: id } : null;
}
