// Usage counts and "Was this useful?" (js/usage.js, brief §8). Run: TZ=Asia/Dubai node tests/usage.test.mjs
import assert from 'node:assert/strict';
import * as U from '../js/usage.js';
const { track, uploadRows, markUploaded, canAsk, answer, summary, consented, KEEP_DAYS, setSharing } = U, refine = U.refine;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
// 22 Dec 2026: times are on the machine's own clock (no +04:00). js/usage.js counts on the phone's own day when no tz
// is passed, and the day keys checked below are the dates written here, so the times must be on the same clock. Fixed
// at Dubai time the file failed far from Dubai (Los Angeles: 10:00 on the 14th Dubai is still the 13th on the phone).
const at = (k, h = 10) => new Date(`${k}T${String(h).padStart(2, '0')}:00:00`).getTime();
let S = { profile: { startedAt: at('2026-11-01') }, prefs: {} };
ok(track(S, 'home_open', { now: at('2026-12-14') }) === 1 && track(S, 'home_open', { now: at('2026-12-14', 11) }) === 2, 'counts per day');
ok(track(S, 'weight_kg', { now: at('2026-12-14') }) === 0 && !S.measure.days['2026-12-14'].weight_kg, 'only whitelisted kinds (no health values)');
ok(!consented(S) && uploadRows(S, { uid: 'u', now: at('2026-12-15') }).length === 0, 'nothing leaves the phone without consent');
// 17 Dec 2026 (brief §1B): changed deliberately. Sharing is turned on through setSharing at a moment, for an account,
// and only counts made after that moment are uploaded: the two Home opens at 10:00 and 11:00 above stay on the phone.
// The id now carries the consent period (epoch) so a second phone never overwrites this one.
setSharing(S, true, at('2026-12-14', 12), { uid: 'u' });
track(S, 'home_open', { now: at('2026-12-14', 13) }); track(S, 'home_open', { now: at('2026-12-14', 14) });
let rows = uploadRows(S, { uid: 'u', now: at('2026-12-14', 20) }); ok(rows.length === 0, 'today is still counting');
rows = uploadRows(S, { uid: 'u', now: at('2026-12-15') });
ok(rows.length === 1 && rows[0].id === `u:${S.measure.share.epoch}:2026-12-14:home_open` && rows[0].count === 2 && S.measure.days['2026-12-14'].home_open === 4, 'closed day, stable id, only after consent');
markUploaded(S, rows); ok(uploadRows(S, { uid: 'u', now: at('2026-12-15') }).length === 0, 'sent once');
/* 17 Dec 2026: 22:00 Dubai (was 23:00, which is already the 15th in Karachi; same intent: late on the 14th) */ track(S, 'home_open', { now: at('2026-12-14', 22) }); ok(uploadRows(S, { uid: 'u', now: at('2026-12-15') })[0].count === 3, 'a late count re-sends the same id with the new total (upsert, no double count)');
track(S, 'home_open', { now: at('2026-12-15') }); track(S, 'home_open', { now: at('2027-03-01') });
ok(!S.measure.days['2026-12-14'] && KEEP_DAYS === 60, 'old days dropped after 60 days');

S = { profile: { startedAt: at('2026-12-14') } };
ok(!canAsk(S, 'home_wins', { now: at('2026-12-15') }).ok, 'not in the first 3 days');
ok(canAsk(S, 'home_wins', { now: at('2026-12-18') }).ok, 'from day 4');
answer(S, 'home_wins', 'no', { now: at('2026-12-18'), reason: 'Score looks wrong', note: 'my run did not count' });
ok(S.feedback.answers[0].reason === 'Score looks wrong' && S.feedback.answers[0].note === 'my run did not count' && !JSON.stringify(uploadRows({ ...S, prefs: { shareUsage: true } }, { uid: 'u', now: at('2026-12-25') })).includes('my run') && !canAsk(S, 'board', { now: at('2026-12-25') }).ok, 'one question per 14 days across surfaces');
ok(canAsk(S, 'board', { now: at('2027-01-01') }).ok, 'asks again after 14 days');
answer(S, 'board', 'yes', { now: at('2027-01-01'), reason: 'free text <script>' }); ok(S.feedback.answers[1].reason === null, 'only listed reasons are kept');
answer(S, 'board', 'never', { now: at('2027-02-01') }); ok(!canAsk(S, 'board', { now: at('2027-06-01') }).ok, '"Don\'t ask again" is final');
ok(!canAsk(S, 'nowhere').ok, 'unknown surface');

S = { profile: { startedAt: at('2026-12-01') } };
for (const k of ['2026-12-01', '2026-12-02', '2026-12-09', '2026-12-14']) track(S, 'home_open', { now: at(k) });
answer(S, 'home_wins', 'yes', { now: at('2026-12-10') });
const s = summary(S, { now: at('2026-12-15') });
ok(s.active7 === 2 && s.active28 === 4 && s.returnedWeek2 === true && s.useful === 1, JSON.stringify(s));
// 19 Dec 2026 (follow-up brief Phase 4, recheck of the feedback fix): the global question settings apply to
// "Was this useful?" too: "Don't ask me optional questions", a muted topic, "just listen" today, and the one optional
// question a day/week allowance (js/askbudget.js) that the Home question also uses.
{ const F = { profile: { startedAt: at('2026-11-01') }, prefs: { askNone: true } };
  ok(!canAsk(F, 'home_wins', { now: at('2026-12-18') }).ok, 'askNone: never asked');
  F.prefs = { mutedTopics: ['feedback'] }; ok(!canAsk(F, 'home_wins', { now: at('2026-12-18') }).ok, 'muted topic: never asked');
  F.prefs = { listenUntil: at('2026-12-18', 23) }; ok(!canAsk(F, 'home_wins', { now: at('2026-12-18') }).ok, '"just listen" today: not asked');
  F.prefs = {}; F.askLog = [{ topic: 'sleep', day: '2026-12-18', at: at('2026-12-18', 8) }];
  ok(!canAsk(F, 'home_wins', { now: at('2026-12-18') }).ok, 'another optional question already asked today: not asked');
  F.askLog = []; ok(canAsk(F, 'home_wins', { now: at('2026-12-18') }).ok, 'otherwise asked');
  // A "Not really" is kept the moment it is tapped; the reason and note are optional and can be added to that answer.
  const a = answer(F, 'home_wins', 'no', { now: at('2026-12-18') });
  ok(F.feedback.answers.length === 1 && F.feedback.answers[0].ans === 'no' && F.feedback.answers[0].reason === null, 'negative kept at once, no reason needed');
  ok(typeof refine === 'function' && refine(F, at('2026-12-18'), { reason: 'Confusing', note: 'long' }) === true, 'reason added later');
  ok(F.feedback.answers.length === 1 && F.feedback.answers[0].reason === 'Confusing' && F.feedback.answers[0].note === 'long', 'one answer, not two');
  ok(Object.values(F.measure.days)[0].feedback_no === 1, 'counted once');
  ok(refine(F, at('2026-12-18'), { reason: 'not a listed reason' }) === true && F.feedback.answers[0].reason === 'Confusing', 'only listed reasons');
  ok(refine(F, 12345, { reason: 'Confusing' }) === false, 'no such answer'); void a; }
console.log(`usage: all pass (${n})`);
