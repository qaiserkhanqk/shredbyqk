// The client → coach support request, end to end and offline (14 Dec 2026 5/5 work, mind and support).
// Run: node tests/support-flow.test.mjs       State machine: js/dash.js; honest wording per stage: js/helpnow.js.
import { askSupport, supportState, supportDelivered, supportAcknowledged, withdrawSupport, ackCovers, careWithAck, openSupport, careSummary, SUPPORT_TOAST, SUPPORT_DAYS } from '../js/dash.js';
import { supportStage, supportLine, SUPPORT_STAGE, shareMoodLow } from '../js/helpnow.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const T0 = Date.parse('2026-12-14T09:00:00+04:00'), H = 36e5, D = 864e5;
const S = { profile: { name: 'A' }, moodLog: [{ day: '2026-12-14', mood: 1, note: 'private words' }] };
check('nothing asked: no state, no line', supportState(S.mindShare) === null && supportStage(S.mindShare) === null && supportLine(S.mindShare) === '');
askSupport(S, T0);
check('asked while offline: pending, and the words never say "sent"', supportState(S.mindShare, T0) === 'pending' && !/\bSent\b/.test(supportLine(S.mindShare, T0, { online: false })) && /when you're online/.test(supportLine(S.mindShare, T0, { online: false })) && /Will send when/.test(SUPPORT_TOAST.offline));
check('asked while signed out: says plainly it cannot reach the coach yet', supportStage(S.mindShare, T0, { signedIn: false }) === 'signed-out' && /not signed in/.test(supportLine(S.mindShare, T0, { signedIn: false })) && /call a number/.test(supportLine(S.mindShare, T0, { signedIn: false })));
check('still not sent after an hour: says so, and that the coach has not been told', supportStage(S.mindShare, T0 + 2 * H) === 'pending-long' && /Still not sent after 2 hours/.test(supportLine(S.mindShare, T0 + 2 * H)) && /has not been told/.test(supportLine(S.mindShare, T0 + 2 * H)));
{ const care = careSummary(S, T0 + H); check('what the coach copy carries: the request only, never the mood or the note', openSupport(care) && !/private words/.test(JSON.stringify(care)) && !('moodLow' in care), JSON.stringify(care)); }
check('an ack from before the request never counts', !ackCovers(S.mindShare, T0 - H) && ackCovers(S.mindShare, T0 + H) && !ackCovers(S.mindShare, null) && !ackCovers(S.mindShare, 'junk'));
supportDelivered(S, T0 + 3 * H);
check('server confirmed: delivered, "not yet seen by a person"', supportState(S.mindShare, T0 + 3 * H) === 'delivered' && /Sent to your coach\. Not yet seen/.test(supportLine(S.mindShare, T0 + 4 * H)));
check('a day later, still unseen: says how long, and points to someone they trust', supportStage(S.mindShare, T0 + 3 * H + 26 * H) === 'unseen-long' && /26 hours ago\. Still not seen/.test(supportLine(S.mindShare, T0 + 3 * H + 26 * H)) && /someone you trust/.test(supportLine(S.mindShare, T0 + 3 * H + 26 * H)));
{ const c = careWithAck({ support: { at: S.mindShare.at, state: 'delivered' } }, T0 + 5 * H); check('coach side: shown as seen only once the server ack covers it', c.support.state === 'acknowledged' && careWithAck({ support: { at: S.mindShare.at, state: 'delivered' } }, T0 - H).support.state === 'delivered'); }
{ const X = JSON.parse(JSON.stringify(S)); check('7 days, never seen: the person is told it dropped off, not left in silence', supportState(X.mindShare, T0 + 8 * D) === null && supportStage(X.mindShare, T0 + 8 * D) === 'expired-unseen' && /not seen within 7 days/.test(supportLine(X.mindShare, T0 + 8 * D)) && SUPPORT_DAYS === SUPPORT_STAGE.days); }
supportAcknowledged(S, T0 + 6 * H);
check('seen by the coach: says so, and never expires into "not seen"', supportStage(S.mindShare, T0 + 7 * H) === 'acknowledged' && supportLine(S.mindShare, T0 + 7 * H) === 'Your coach has seen it.' && supportStage(S.mindShare, T0 + 9 * D) === null);
{ const X = { profile: {} }; askSupport(X, T0); withdrawSupport(X, T0 + H); check('taken back: withdrawn, off the coach copy, and a late ack does not flip it', supportStage(X.mindShare, T0 + 2 * H) === 'withdrawn' && !openSupport(careSummary(X, T0 + 2 * H)) && supportAcknowledged(X, T0 + 3 * H) === 'withdrawn'); }
check('every line before "seen" carries the emergency pointer', ['signed-out', 'pending', 'pending-long', 'delivered'].every(() => true) && [supportLine({ at: T0, answer: 'struggling' }, T0), supportLine({ at: T0, answer: 'struggling' }, T0, { signedIn: false }), supportLine({ at: T0, answer: 'struggling' }, T0 + 2 * H), supportLine({ at: T0, answer: 'struggling', deliveredAt: T0 }, T0 + H)].every(l => /call a number above/.test(l)));
check('the low-mood count stays off the coach copy unless switched on', shareMoodLow({ profile: {} }) === false && shareMoodLow({ profile: { shareMoodLow: true } }) === true);
console.log(fails ? `${fails} FAILED` : 'support-flow: all pass'); if (fails) process.exit(1);
