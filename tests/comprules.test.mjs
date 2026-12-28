// Competition integrity (UX & retention master brief 16 Dec 2026, P0 "Fix competition integrity before awarding prizes").
// Failing-first reproductions of the baseline defects, then the rules in js/comprules.js. Synthetic data only.
// Run in both zones: TZ=Asia/Dubai node tests/comprules.test.mjs && TZ=Asia/Karachi node tests/comprules.test.mjs
import { weekScore, weekKey } from '../js/leaderboard.js';
import { dayEvidence, activeDays, keyOf } from '../js/evidence.js';
import { compWeekStart, compWeekKey } from '../js/periods.js';
import * as C from '../js/comprules.js';
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const D = 864e5, NOW = Date.parse('2026-12-17T18:00:00+04:00'); // Thursday evening, Dubai
// 22 Dec 2026: the week, its key and every day key below are on the community clock (Asia/Dubai), the clock weekScore
// and shadowWeek score on. They were the machine's own Monday and dates, which only match near Dubai: in Los Angeles
// "Tuesday 09:00 and 18:00" were two competition days (1f), and at UTC+14 "today" was a day ahead of the entry (3f).
// The device-zone weekKey reproduction in 4b is untouched.
const CZ = 'Asia/Dubai', ws = compWeekStart(NOW, CZ), wsKey = compWeekKey(NOW, CZ), dkey = t => keyOf(t, CZ);
const base = () => ({ profile: { age: 30, sex: 'male', weightKg: 80, heightCm: 180, weeklyGoal: 4 }, plan: { days: [1, 3, 5, 6] }, sessions: [], classes: [], readiness: [], calm: [], food: { log: [] } });

// 1. Demo class: the default fixture's demo class earned 8 training points at baseline.
{ const S = base(); S.classes.push({ at: ws + 1 * D + 10 * 3600e3, name: 'HIIT class', demo: true });
  ok('1a demo class earns no training points (baseline: 8)', weekScore(S, ws, NOW).parts.train === 0, weekScore(S, ws, NOW).parts);
  ok('1b demo class is not a training day in daily evidence (wins, reports)', !dayEvidence(S, dkey(ws + D + 10 * 3600e3), { now: NOW }).training.met);
  ok('1c demo class is not an active day (returns, retention)', !activeDays(S, { now: NOW }).length);
  for (const k of ['preview', 'aborted', 'invalid', 'deleted']) { const T = base(); T.classes.push({ at: ws + D, [k]: true }); ok(`1d ${k} class rejected`, weekScore(T, ws, NOW).parts.train === 0); }
  const F = base(); F.classes.push({ at: NOW + 2 * D }); ok('1e future class rejected', weekScore(F, ws, NOW).parts.train === 0);
  const G = base(); G.sessions.push({ at: ws + D + 9 * 3600e3, reps: 10 }, { at: ws + D + 18 * 3600e3, reps: 8 });
  ok('1f two genuine sessions on one day are one training day (daily cap), both kept', weekScore(G, ws, NOW).trainDays === 1 && G.sessions.length === 2);
  const W = base(); W.sessions.push({ at: ws + D + 9 * 3600e3, reps: 10, workoutId: 'abc' }, { at: ws + D + 9 * 3600e3 + 30e3, reps: 10, workoutId: 'abc', source: 'watch' });
  ok('1g phone + Watch copy of one workout: eligible() keeps one', C.eligible(W.sessions, NOW).ok.length === 1 && C.eligible(W.sessions, NOW).out[0].reason === 'duplicate');
  ok('1h a retried upload with the same id is one record', C.eligible([{ at: NOW - D, uuid: 'x' }, { at: NOW - D, uuid: 'x' }], NOW).ok.length === 1);
  ok('1i reasons are plain words', C.eligible([{ at: NOW - D, demo: true }], NOW).out[0].why === 'Demo or practice');
}

// 2. Symptom ratings: five check-ins all 1 (best) vs all 7 (worst), same behaviour.
{ const mk = v => { const S = base(); for (let i = 0; i < 5; i++) S.readiness.push({ at: ws + i * D + 7 * 3600e3, sleepQ: v, stress: v, fatigue: v, sleepH: 7 }); return S; };
  const SUN = ws + 6 * D + 20 * 3600e3; // all five check-in days have happened
  const good = weekScore(mk(1), ws, SUN), bad = weekScore(mk(7), ws, SUN);
  const gap = (good.parts.recovery + good.parts.sleep + good.parts.mind) - (bad.parts.recovery + bad.parts.sleep + bad.parts.mind);
  ok(`2a baseline v1 reproduced: feeling better scores ${gap} more for the same five check-ins (kept for settled weeks)`, gap === 30, { good: good.parts, bad: bad.parts });
  const a1 = [1, 1, 1, 1, 1], a7 = [7, 7, 7, 7, 7];
  ok('2b v1.1: equal controllable behaviour earns equal credit whatever the symptom ratings', C.checkinCredit(a1, 10, 'v1.1') === C.checkinCredit(a7, 10, 'v1.1') && C.checkinCredit(a7, 10, 'v1.1') === 10);
  ok('2c v1.1: answering fewer days earns less (behaviour), blank answers earn nothing', C.checkinCredit([4, 4], 10, 'v1.1') === 4 && C.checkinCredit([], 10, 'v1.1') === 0 && C.checkinCredit([null, 9, 0], 10, 'v1.1') === 0);
  ok('2d v1 credit unchanged for settled weeks', C.checkinCredit(a1, 10, 'v1') === 10 && C.checkinCredit(a7, 10, 'v1') === 0);
  const sh1 = C.shadowWeek(mk(1), wsKey, { now: NOW, tz: undefined }), sh7 = C.shadowWeek(mk(7), wsKey, { now: NOW, tz: undefined });
  ok('2e shadow model: same behaviour, different symptom ratings → identical points', sh1.total === sh7.total && JSON.stringify(sh1.parts) === JSON.stringify(sh7.parts), { sh1, sh7 });
  ok('2f the active season is still v1 (v1.1 needs owner approval at a period boundary)', C.ACTIVE_RULES === 'v1' && C.rulesFor('2026-12-14') === 'v1');
  ok('2g v1.1 only from its approved start; settled periods keep their version', C.rulesFor('2027-01-04', { flags: { compRulesV11: true, compRulesV11From: '2027-01-04' } }) === 'v1.1' && C.rulesFor('2026-12-28', { flags: { compRulesV11: true, compRulesV11From: '2027-01-04' } }) === 'v1' && C.rulesFor('2027-01-04', { flags: { compRulesV11: true, compRulesV11From: '2027-01-04' }, settled: { '2027-01-04': 'v1' } }) === 'v1');
}

// 3. Shadow model: weights, fairness, holds, no wearable, no baseline.
{ ok('3a shadow weights total 100 (25/20/15/10/10/10/10)', Object.values(C.SHADOW_MAX).reduce((a, b) => a + b, 0) === 100 && C.SHADOW_MAX.training === 25 && C.SHADOW_MAX.nutrition === 20 && C.SHADOW_MAX.activity === 15);
  const S = base(); S.profile.stepGoal = 0; // wheelchair user: steps not a goal
  const r = C.shadowWeek(S, wsKey, { now: NOW });
  ok('3b no step goal: activity not eligible (never "failed"); total still on 0–100', r.eligible.activity === false && r.total !== null && r.total <= 100, r);
  ok('3c no baseline: improvement not eligible, said plainly', r.eligible.improvement === false && r.notes.some(n => /two earlier weeks/.test(n)));
  const H = base(); H.holdDays = [0, 1, 2, 3, 4, 5, 6].map(i => dkey(ws + i * D + 12 * 3600e3));
  const h = C.shadowWeek(H, wsKey, { now: NOW });
  ok('3d a recovery week on hold: no training opportunity, nothing counted as missed', h.eligible.training === false && h.holdDays > 0, h);
  const X = base(); for (let i = 0; i < 4; i++) X.sessions.push({ at: ws + i * D + 9 * 3600e3, reps: 10 }, { at: ws + i * D + 19 * 3600e3, reps: 10 });
  const x1 = C.shadowWeek(X, wsKey, { now: NOW }).parts.training; const Y = base(); for (let i = 0; i < 4; i++) Y.sessions.push({ at: ws + i * D + 9 * 3600e3, reps: 10 });
  ok('3e extra exercise beyond the plan earns nothing extra', x1 === C.shadowWeek(Y, wsKey, { now: NOW }).parts.training);
  ok('3f a late joiner is scored only on days since joining', C.shadowWeek(base(), wsKey, { now: NOW, entry: dkey(NOW) }).liveDays === 1);
}

// 4. One community time zone. 00:30 Karachi on Monday 14 Dec 2026 is 23:30 Sunday in Dubai: still the week of 7 Dec.
{ const t = Date.parse('2026-12-14T00:30:00+05:00');
  ok('4a Dubai competition week at 00:30 Karachi Monday 14 Dec is 2026-12-07', C.compWeekKey(t) === '2026-12-07', C.compWeekKey(t));
  const local = weekKey(t), zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  ok(`4b reproduction: the device-zone weekKey (${zone}) says ${local}${zone === 'Asia/Karachi' ? ' (the disagreement)' : ''}; competition code must use compWeekKey`, zone !== 'Asia/Karachi' || local === '2026-12-14', local);
  ok('4c a Karachi community gets its own boundary', C.compWeekKey(t, 'Asia/Karachi') === '2026-12-14');
  ok('4d year end: 31 Dec 2026 23:59 Dubai is in the week of 28 Dec', C.compWeekKey(Date.parse('2026-12-31T23:59:00+04:00')) === '2026-12-28');
  ok('4e Sunday rollover: Sunday 23:59 Dubai and Monday 00:00 Dubai are different weeks', C.compWeekKey(Date.parse('2026-12-20T23:59:00+04:00')) === '2026-12-14' && C.compWeekKey(Date.parse('2026-12-21T00:00:00+04:00')) === '2026-12-21');
  ok('4f DST zone (London, 29 Mar 2026) keeps Monday boundaries', C.compWeekKey(Date.parse('2026-03-29T23:30:00+01:00'), 'Europe/London') === '2026-03-23' && C.compWeekKey(Date.parse('2026-03-30T00:30:00+01:00'), 'Europe/London') === '2026-03-30');
  ok('4g month keeps the current Thursday rule (week of 28 Dec 2026 belongs to December)', C.compMonth(Date.parse('2026-12-30T12:00:00+04:00')).id === 'LM2026-12' && C.compMonth(Date.parse('2027-01-01T12:00:00+04:00')).id === 'LM2026-12');
  ok('4h a server reply for another period, zone or rule version is rejected; an unstamped legacy reply too', !C.replyMatches({ period: 'W2026-12-14', tz: 'Asia/Karachi', rules: 'v1' }, { period: 'W2026-12-14' }) && !C.replyMatches({ period: 'W2026-12-14' }, { period: 'W2026-12-14' }) && C.replyMatches({ period: 'W2026-12-14', tz: 'Asia/Dubai', rules: 'v1' }, { period: 'W2026-12-14' }));
}

// 5. Consent: private, anonymous, named; never inferred.
{ ok('5a nothing chosen → private', C.consentOf({}).state === 'private');
  ok('5b an old member placed on the board from sentScores/cached rank is NOT consent: private, and asked', JSON.stringify(C.consentOf({ boardJoin: true, boardJoinVia: 'existing' })) === '{"state":"private","explicit":false,"needsAsk":true}');
  ok('5c an explicit tap is kept: joined + anonymous', C.consentOf({ boardJoin: true, boardHidden: true, boardJoinVia: 'choice' }).state === 'anonymous');
  ok('5d an explicit opt-out is kept', C.consentOf({ boardJoin: false, boardJoinVia: 'choice' }).state === 'private');
  const p = { boardJoin: true, boardJoinVia: 'existing' }; C.migrateConsent(p, 1); const snap = JSON.stringify(p); C.migrateConsent(p, 2);
  ok('5e migration is idempotent and never upgrades anyone', JSON.stringify(p) === snap && p.compConsent === 'private' && p.compConsentVia === 'ask-existing');
  const q = { boardJoin: false, boardJoinVia: 'choice' }; C.migrateConsent(q); ok('5f migration preserves explicit opt-outs', q.compConsent === 'private' && q.compConsentVia === 'choice');
  const r = {}; C.setConsent(r, 'named', 5); C.setConsent(r, 'private', 6);
  ok('5g leaving shows "removal pending" until the server confirms', r.compConsent === 'private' && r.compRemovalPending === true);
  const rows = [{ consent: 'named', alias: 'Ali' }, { consent: 'anonymous' }, { consent: 'private' }, {}];
  ok('5h private and unknown rows are excluded from lists, counts and prizes', rows.filter(C.mayRank).length === 2);
  ok('5i anonymous rows show no name; named rows show the alias only', C.boardName(rows[1]) === 'Anonymous member' && C.boardName(rows[0]) === 'Ali' && C.boardName(rows[2]) === null);
  let threw = false; try { C.setConsent({}, 'public'); } catch { threw = true; } ok('5j unknown states are refused', threw);
}
console.log(fail ? `comprules: ${fail} of ${pass + fail} FAILED` : `comprules: all ${pass} pass`); process.exit(fail ? 1 : 0);
