// Community, the pure core (Implementation Brief 03 §04–05, A1). No screen, no network, no clock of its own.
//
// A coach's published response carries WORDS and the NAME of one allowlisted action. It can run nothing. What the
// action means for one member is worked out here, on that member's phone, from the same facts the daily decision
// already uses (js/decision.js; the app's decisionFacts()). The only way anything changes is the existing proposal
// path: js/decision.js timeProposal → applyTime for time, js/barrier.js proposal → applyToday for kit.
//
// Passive use writes nothing: option() and peek() never touch S. A preview is computed on a scratch copy of the
// decision state, so an unrelated open proposal is never replaced by looking (tests/club.test.mjs: zero writes).
//
// The member's private record is one key, S.club (personal: js/owner.js), kept on the phone:
//   ops      { [responseId]: { op, state, at, account, v, day, what, changeId } }   which responses I used
//   reviews  [ ... ]   small references for "How did this change work?" (js/community/change-review.js)
// Nothing in it is sent anywhere. The server knows only "this member used this response once" (an opaque key).
import * as D from '../decision.js';
import * as BRK from '../barrier.js';

export const CLUB_VERSION = 1;
/** The weekly question and its fixed answers (the server refuses anything else; there is no free text). */
export const QUESTIONS = Object.freeze({ 'next-week-barrier': 'What might get in your way next week?' });
export const POLL_CHOICES = Object.freeze([
  { id: 'time', label: 'Time' }, { id: 'travel', label: 'Travel' }, { id: 'equipment', label: 'Equipment' },
  { id: 'food-cost', label: 'Food cost' }, { id: 'family', label: 'Family events' }, { id: 'other', label: 'Something else' }, { id: 'skip', label: 'Skip' },
]);
/** The actions a response may name. A response naming anything else, or a newer version, shows its words only. */
export const TEMPLATES = Object.freeze({
  'time-short': { v: 1, action: 'time', label: 'Time is short', button: 'See my option' },
  'equipment-out': { v: 1, action: 'equipment', label: 'Equipment is unavailable', button: 'See my option' },
  'routine-off': { v: 1, action: 'routes', label: 'A routine is disrupted', button: 'See my options' },
  note: { v: 1, action: null, label: 'A note from your coach' },
  'consistency-30': { v: 1, action: 'challenge', label: '30 days of consistency', button: 'See my commitment' },
});
export const FEEDBACK = Object.freeze([{ id: 'helped', label: 'It helped' }, { id: 'too-much', label: 'Too much' }, { id: 'no-difference', label: 'No difference' }, { id: 'unclear', label: 'Not sure' }]);
const OPS_KEEP = 40, OPS_DAYS = 120; // [J] used-response markers kept about four months, the same as one-off exceptions (js/opportunity.js EX_KEEP_DAYS)

const EMPTY = Object.freeze({ v: CLUB_VERSION, ops: Object.freeze({}), reviews: Object.freeze([]) });
/** Read-only view of the member's community record. Never creates it. */
export const peek = S => (S?.club && typeof S.club === 'object' ? { ...EMPTY, ...S.club, ops: S.club.ops || EMPTY.ops, reviews: S.club.reviews || EMPTY.reviews } : EMPTY);
/** The record, created on first WRITE only. */
export function state(S) { const c = (S.club ||= {}); c.v = CLUB_VERSION; c.ops ||= {}; c.reviews ||= []; return c; }
export function prune(S, now) {
  const c = S?.club; if (!c?.ops) return;
  const ids = Object.keys(c.ops).filter(k => now - (c.ops[k].at || 0) > OPS_DAYS * 864e5);
  for (const k of ids) delete c.ops[k];
  const rest = Object.keys(c.ops).sort((a, b) => (c.ops[a].at || 0) - (c.ops[b].at || 0));
  while (rest.length > OPS_KEEP) delete c.ops[rest.shift()];
}

/** May this response be shown with its action? Words are shown for any live response; the action needs a known template. */
export function usable(response) {
  const t = TEMPLATES[response?.template];
  return !!response && response.state === 'live' && !!t && (response.template_v || 1) <= t.v;
}
/** What the daily decision calls today, in the shape its functions take. */
export const ctxOf = f => ({ now: f.now, day: f.day, account: f.member, planRev: f.planRev, gate: f.gate || null, session: f.session || null, locked: !!f.brain?.locked, items: f.items || [], also: f.also || [] });
const STAYS = Object.freeze(['Your programme', 'Your other training days', 'Sets you already logged']);
const none = (reason, text) => ({ kind: 'none', reason, text, stays: ['Your plan, exactly as it was'] });
const keep = (reason, text) => ({ kind: 'keep', reason, text, stays: ['Your plan, exactly as it was'] });

/**
 * This member's own option for a response, today. Pure: nothing is written, whatever is returned.
 *   S         the member's state (read only)
 *   f         today's facts (the app's decisionFacts()), or null when they cannot be read
 *   response  { id, template, template_v, state, ... } as the server sent it
 *   minutes   the minutes the member says they have, or null to use the app's usual shorter version
 * Returns one of:
 *   { kind: 'words' }                         nothing to do: the response is words only (or needs a newer app)
 *   { kind: 'routes', routes }                existing screens to open; nothing is changed here
 *   { kind: 'challenge' }                     handled by js/community/challenge.js
 *   { kind: 'used', day }                     already used once (this phone)
 *   { kind: 'none', reason, text }            a restriction or a hold stands: no offer of any kind
 *   { kind: 'keep', reason, text }            rest day, done, in progress, already short: the plan stays
 *   { kind: 'coach', reason, text }           the coach set today's session: only the private contact route
 *   { kind: 'move-or-rest', text, routes }    under the shortest session: move it or rest, never an invented workout
 *   { kind: 'preview', what, changes, stays, day, minutes?, from?, choices? }   a private preview to accept or decline
 */
export function option(S, f, response, minutes = null) {
  const t = TEMPLATES[response?.template];
  if (!t || (response.template_v || 1) > t.v) return { kind: 'words', update: !!response && (!t || (response.template_v || 1) > t.v) };
  if (!t.action) return { kind: 'words' };
  if (t.action === 'challenge') return { kind: 'challenge' };
  if (t.action === 'routes') return { kind: 'routes', routes: [{ go: 'changed', label: 'Change today\'s session' }, { go: 'meal', label: 'Log a meal' }], text: 'These open screens you already have. Nothing changes until you choose it there.' };
  const used = peek(S).ops[response.id];
  if (used && (used.state === 'applied' || used.state === 'committed')) return { kind: 'used', day: used.day || null, what: used.what || t.action, text: 'You have used this once. It cannot be used again.' };
  if (used?.state === 'elsewhere') return { kind: 'used', elsewhere: true, text: 'You have already used this on another device.' };
  if (!f) return none('unknown', 'Today\'s plan could not be read, so nothing is offered. Open Training to see it.');
  // Safety and care first: a restriction or a hold means no offer of any kind, and no reason is shown to anyone else.
  if ((f.gate && !f.gate.exercise) || f.brain?.hold) return none('restricted', 'Training is off for you today, so there is nothing to change.');
  const s = f.session;
  if (!s?.planned) return keep('rest', (f.also || []).some(a => !a.done) ? 'Today\'s plan is not a gym session, so this does not apply. Nothing changes.' : 'Today is a rest day in your plan. It stays a rest day.');
  if (s.done) return keep('done', 'Today\'s session is already done. Nothing changes.');
  if (s.started) return keep('started', 'A workout is in progress. Use "Short on time?" inside it.');
  if (f.brain?.locked) return { kind: 'coach', reason: 'coach-lock', text: 'Your coach set today\'s session, so the app will not change it. Message your coach if it needs to change.', stays: ['Today\'s session, as your coach set it'], routes: [{ go: 'coach', label: 'Message my coach' }] };

  if (t.action === 'equipment') {
    const p = BRK.proposal(S, 'place', { scope: 'today', now: f.now });
    if (p.kind !== 'exception') return keep('no-option', 'There is no kit change to offer today. Nothing changes.');
    return { kind: 'preview', what: 'equipment', day: f.day, changes: ['Today only: moves for the kit you have with you, same muscles.'], stays: STAYS, why: 'You said kit is the problem today.', note: 'This reviews your kit for today. It is not a swap chosen by your coach.' };
  }
  // Time. The floor and every refusal come from the live rule (js/decision.js), never from a copy kept here.
  const full = s.fullMinutes || s.minutes || 0, ctx = ctxOf(f);
  const choices = [...new Set([D.MIN_MINUTES, 30, 45])].filter(n => !full || n < full);
  let want = minutes;
  if (want == null) { const rec = BRK.proposal(S, 'time', { scope: 'today', now: f.now }); want = rec.kind === 'exception' ? rec.ex.mins : choices[0] ?? null; if (want != null && full && want >= full) want = choices[0] ?? null; }
  if (want == null) return keep('fits', full ? `Your session is already short: about ${full} minutes. Nothing changes.` : 'Your session is already short. Nothing changes.');
  const probe = D.timeProposal({ decision: {} }, want, ctx); // a scratch state: the member's own pending preview is untouched
  if (!probe.ok) {
    if (probe.reason === 'too-short') return { kind: 'move-or-rest', reason: 'too-short', floor: D.MIN_MINUTES, text: `The shortest session is ${D.MIN_MINUTES} minutes. With less time than that, move the session or rest today.`, stays: ['Your plan, unless you choose to move or rest'], routes: [{ go: 'todayChange', label: 'Move it or rest today' }], choices };
    if (probe.reason === 'fits') return keep('fits', probe.text);
    if (probe.reason === 'coach-lock') return { kind: 'coach', reason: 'coach-lock', text: probe.text, routes: [{ go: 'coach', label: 'Message my coach' }] };
    return probe.reason === 'restricted' ? none('restricted', 'Training is off for you today, so there is nothing to change.') : keep(probe.reason, probe.text);
  }
  return { kind: 'preview', what: 'time', day: f.day, minutes: want, from: full, choices,
    changes: [`Today only: about ${want} minutes${full ? ` instead of ${full}` : ''}.`, 'Main lifts stay; extras go first.'], stays: STAYS, why: 'You said time is short today.' };
}
/** The minutes this response would use with no question asked (so two taps can be enough), or null. */
export const knownMinutes = (S, f, response) => { const o = option(S, f, response, null); return o.kind === 'preview' && o.what === 'time' ? o.minutes : null; };

/* ---------- Words for the coach's protected results (what the server sent, never recomputed here) ---------- */
/** One plain line for a closed question. A withheld result never shows a number or a false zero. */
export function pollLine(r) {
  if (!r) return '';
  if (r.status === 'open') return 'The question is still open. Totals show after it closes.';
  if (r.status !== 'released') return 'Not enough responses to share a result.';
  const top = POLL_CHOICES.find(c => c.id === r.top);
  return top ? `${r.answers} answers. Most chosen: ${top.label} (${r.cells[r.top]}).` : `${r.answers} answers. No single answer can be shown without giving a small group away.`;
}
export function pollCells(r) {
  if (r?.status !== 'released') return [];
  return POLL_CHOICES.map(c => ({ id: c.id, label: c.label, n: r.cells?.[c.id] ?? null, text: r.cells?.[c.id] == null ? 'Too few to show' : String(r.cells[c.id]) }));
}
export function summaryLines(s) {
  if (!s) return [];
  if (s.status === 'waiting') return ['The summary shows after the observation window closes.'];
  if (s.status !== 'released') return ['Not enough people to share a summary.'];
  const row = (label, k) => `${label}: ${s.figures?.[k] == null ? 'too few to show' : `${s.figures[k]} of ${s.eligible}`}`;
  const fb = s.feedback?.cells ? FEEDBACK.map(x => `${x.label}: ${s.feedback.cells[x.id] == null ? 'too few to show' : s.feedback.cells[x.id]}`).join(' · ') : '';
  return [`${s.eligible} members agreed to be counted.`, row('Opened', 'viewed'), row('Accepted their own option', 'accepted'), row('Started', 'started'), row('Completed', 'completed'),
    ...(fb ? [`Feedback (${s.feedback.answers} answers): ${fb}`] : []), 'This shows what happened, not why.'];
}
