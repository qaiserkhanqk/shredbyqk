// Codex regression brief, 23 Dec 2026, Phase 6: privacy and notification trust.
//   A. Cohort report (js/cohort.js): a count of 1 to minCell-1 people must not be readable from any field: the
//      numerator, its complement, the percentage, the median, a weekly row, a pooled figure or a filtered report.
//   B. Notifications: preference "Off" is obeyed where reminders are scheduled and where they are shown; a reminder
//      has an end (an 18:00 training reminder does not show at 23:55); approved held days are not missed sessions.
// Production functions only; delivery is mocked (nothing is sent). Synthetic members only.
// Run: node tests/codex-p6-privacy-notify.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import { readFileSync } from 'node:fs';
import * as C from '../js/cohort.js';
import * as R from '../js/reminders.js';
import * as RR from '../js/rehab-remind.js';
import { activityGate } from '../js/activity-gate.js';

let fails = 0, n = 0;
const ok = (name, pass, detail) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`); };
const at = (key, h = 12) => Date.parse(`${key}T${String(h).padStart(2, '0')}:00:00+04:00`);
const M = (start, rel, extra = {}) => ({ start, days: rel.map(r => C.addDaysKey(start, r)), route: 'physical', onboarded: true, ...extra });
const body = r => { const { definitions, ...rest } = r || {}; return JSON.stringify(rest); };
const NOW = at('2026-12-17');

/* ---------- A. Cohort privacy ---------- */
{ // The brief's own case: 20 people, one of them came back on day 7.
  const members = Array.from({ length: 20 }, (_, i) => M('2026-11-02', i === 0 ? [7] : []));
  const r = C.cohortReport(members, { now: NOW, minCohort: 10 });
  ok('P6-A01 one returner in 20: the D7 numerator is not published', r.D7.num == null && r.D7.status === 'suppressed', r.D7);
  ok('P6-A02 one returner in 20: no 5 percent rate', r.D7.rate == null, r.D7);
  ok('P6-A03 one returner in 20: no median from one person', r.medianDaysToFirst == null, r.medianDaysToFirst);
  ok('P6-A04 the week-two figure (the same one person) is not published either', r.week2.num == null && r.week2.rate == null, r.week2);
  ok('P6-A05 the weekly row carries no rate for that person', r.cohorts.every(c => c.D7.rate == null && c.week2.rate == null), r.cohorts);
  ok('P6-A06 nothing in the report object reads as "1 person" or "5 percent"', !/"num":1[,}]/.test(body(r)) && !/"rate":5[,}]/.test(body(r)) && !/"medianDaysToFirst":7/.test(body(r)), body(r).slice(0, 400));
  ok('P6-A07 the group size itself (20) is still shown', r.members === 20 && r.D7.den === 20, { m: r.members, d: r.D7 });
}
{ // Complement: 19 of 20 came back, so the one who did not is just as exposed.
  const members = Array.from({ length: 20 }, (_, i) => M('2026-11-02', i === 0 ? [0] : [0, 7]));
  const r = C.cohortReport(members, { now: NOW, minCohort: 10 });
  ok('P6-A08 19 of 20: suppressed, because the one left over is a small group', r.D7.num == null && r.D7.rate == null && r.D7.status === 'suppressed', r.D7);
  ok('P6-A09 19 of 20: the weekly row gives no 95 percent', r.cohorts.every(c => c.D7.rate == null), r.cohorts.map(c => c.D7));
}
{ // Zero and full groups name nobody; a large enough cell on both sides is shown.
  const none = C.cohortReport(Array.from({ length: 20 }, () => M('2026-11-02', [0])), { now: NOW, minCohort: 10 });
  ok('P6-A10 nobody returned: 0 of 20 is shown (zero names nobody)', none.D7.status === 'final' && none.D7.num === 0 && none.D7.rate === 0, none.D7);
  const half = C.cohortReport(Array.from({ length: 24 }, (_, i) => M('2026-11-02', i < 12 ? [0, 7] : [0])), { now: NOW, minCohort: 10 });
  ok('P6-A11 12 of 24: both sides are 10 or more, so it is shown', half.D7.status === 'final' && half.D7.num === 12 && half.D7.rate === 50, half.D7);
  ok('P6-A12 a median over 10 or more people is shown', half.medianDaysToFirst === 0, half.medianDaysToFirst);
}
{ // Elapsed 24-hour activation uses the same rule.
  const s0 = at('2026-11-02', 9);
  const members = Array.from({ length: 20 }, (_, i) => ({ ...M('2026-11-02', i === 0 ? [0] : []), startAt: s0, firstActionAt: i === 0 ? s0 + 3600e3 : null }));
  const r = C.cohortReport(members, { now: NOW, minCohort: 10 });
  ok('P6-A13 one activation in 20 (from timestamps): not published', r.activation24h.num == null && r.activation24h.rate == null, r.activation24h);
  ok('P6-A14 the calendar measure of the same person: not published', r.activationDay01.num == null && r.activationDay01.rate == null, r.activationDay01);
}
{ // Subtraction between two published measures: day 7 sits inside week two.
  const members = Array.from({ length: 24 }, (_, i) => M('2026-11-02', i < 10 ? [0, 7] : i < 12 ? [0, 9] : [0]));
  const r = C.cohortReport(members, { now: NOW, minCohort: 10 });
  ok('P6-A15 week two (12) minus day 7 (10) would give 2 people away: only one of the two is published', (r.D7.num == null) !== (r.week2.num == null) || (r.D7.num == null && r.week2.num == null), { D7: r.D7, w2: r.week2 });
  ok('P6-A16 the wider figure (week two, 12 of 24) is the one kept', r.week2.num === 12 && r.D7.num == null, { D7: r.D7, w2: r.week2 });
}
{ // Subtraction between the pooled figure and the weekly rows.
  const a = Array.from({ length: 20 }, (_, i) => M('2026-11-02', i < 3 ? [0, 7] : [0]));
  const b = Array.from({ length: 30 }, (_, i) => M('2026-11-09', i < 15 ? [0, 7] : [0]));
  const r = C.cohortReport(a.concat(b), { now: NOW, minCohort: 10 });
  const rowA = r.cohorts.find(c => c.week === '2026-11-02'), rowB = r.cohorts.find(c => c.week === '2026-11-09');
  ok('P6-A17 a weekly row with 3 returners carries no rate', rowA.D7.rate == null, rowA);
  ok('P6-A18 the other row is withheld too (pooled 18 minus its 15 would give the 3 away)', r.D7.num == null || rowB.D7.rate == null, { pooled: r.D7, rowB });
}
{ // Subtraction between a filtered report and the whole.
  const phys = Array.from({ length: 25 }, (_, i) => M('2026-11-02', i < 12 ? [0, 7] : [0], { route: 'physical' }));
  const rehab = Array.from({ length: 15 }, (_, i) => M('2026-11-02', i < 2 ? [0, 7] : [0], { route: 'rehab' }));
  const all = phys.concat(rehab);
  const whole = C.cohortReport(all, { now: NOW, minCohort: 10 });
  const fp = C.cohortReport(all, { now: NOW, minCohort: 10, filter: { route: 'physical' } });
  const fr = C.cohortReport(all, { now: NOW, minCohort: 10, filter: { route: 'rehab' } });
  ok('P6-A19 the small route\'s own figure (2 of 15) is not published', fr.suppressed || fr.D7.num == null, fr.D7);
  ok('P6-A20 whole (14) minus the other route (12) cannot be worked out: one of the two is withheld', whole.D7.num == null || fp.suppressed || fp.D7.num == null, { whole: whole.D7, physical: fp.D7 });
}

/* ---------- B. Notifications ---------- */
const local = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const plan = { days: [1, 3, 5], time: '18:00' }; // Mon, Wed, Fri at 18:00
const MON = [2026, 12, 7];
const baseS = (over = {}) => ({ profile: { remind: true, notify: 'essential', ...over.profile }, plan, prog: { remindSince: local(2026, 11, 1) }, sessions: [], checkins: [],
  rehab: { active: { startedAt: local(2026, 12, 1), checkins: [], remind: { on: true, days: [1, 3, 5], time: '18:00' } } }, ...over.rest });
// Mock delivery: what the two handlers of each kind would ask the phone for. Nothing is sent.
const deliver = (S, now) => {
  const out = { web: 0, native: 0 };
  if (R.trainAlertNow?.(S, { now })) out.web++;
  if (RR.rehabAlertNow?.(S, { now })) out.web++;
  out.native += (R.trainSchedule?.(S, { now }) || []).length;
  out.native += (RR.rehabSchedule?.(S, { now }) || []).length;
  return out;
};
ok('P6-B01 the shared decisions exist (training and rehab, shown now and scheduled)', [R.trainAlertNow, R.trainSchedule, RR.rehabAlertNow, RR.rehabSchedule].every(f => typeof f === 'function'));
{
  const now = local(...MON, 18, 5);
  const on = deliver(baseS(), now), off = deliver(baseS({ profile: { notify: 'off' } }), now);
  ok('P6-B02 preference on: there is something to show and to schedule (the test is not vacuous)', on.web === 2 && on.native >= 5, on);
  ok('P6-B03 preference Off: no web alert is requested', off.web === 0, off);
  ok('P6-B04 preference Off: no native notification is scheduled', off.native === 0, off);
  ok('P6-B05 Off reaches the rehab list itself (an empty list is what cancels the pending ones)', RR.rehabReminders(baseS().rehab.active, { now, off: true }).length === 0);
  ok('P6-B06 Off reaches the rehab "due now" answer', RR.reminderDue(baseS().rehab.active, { now, off: true }) === null);
}
{ // Expiry and quiet hours.
  ok('P6-B07 an 18:00 training reminder is due at 17:45', R.dueToday(plan, { now: local(...MON, 17, 45) }) === true);
  ok('P6-B08 it is still due at 19:00', R.dueToday(plan, { now: local(...MON, 19, 0) }) === true);
  ok('P6-B09 it does not fire at 23:55', R.dueToday(plan, { now: local(...MON, 23, 55) }) === false);
  ok('P6-B10 it has ended by 21:00 (two hours after the planned time [J])', R.dueToday(plan, { now: local(...MON, 21, 0) }) === false);
  const late = { ...baseS().rehab.active, remind: { on: true, days: [1], time: '21:30' } };
  ok('P6-B11 a 21:30 rehab reminder shows at 22:00', RR.reminderDue(late, { now: local(...MON, 22, 0) })?.kind === 'session');
  ok('P6-B12 the same reminder does not appear at 23:55 (quiet hours)', RR.reminderDue(late, { now: local(...MON, 23, 55) }) === null, RR.reminderDue(late, { now: local(...MON, 23, 55) }));
  const own = { ...baseS().rehab.active, remind: { on: true, days: [1], time: '23:30' } };
  ok('P6-B13 a time the person chose inside quiet hours is still theirs (23:30 shows at 23:40)', RR.reminderDue(own, { now: local(...MON, 23, 40) })?.kind === 'session');
}
{ // Two approved held days are not two missed sessions.
  const since = local(2026, 11, 30, 9), mon14 = local(2026, 12, 14, 9); // planned days before: Fri 11 and Wed 9 Dec
  const S = { holdDays: ['2026-12-09', '2026-12-11'], sessions: [{ at: local(2026, 12, 7, 18, 30), reps: 8 }] }; // trained Mon 7, then two held days
  const trained = new Set([new Date(2026, 11, 7).toDateString()]);
  const skip = d => activityGate(S, { now: d.getTime() }).exercise === false;
  ok('P6-B14 the gate holds both days (the fixture is real)', skip(new Date(2026, 11, 9, 17, 30)) && skip(new Date(2026, 11, 11, 17, 30)), activityGate(S, { now: local(2026, 12, 9, 17, 30) }));
  ok('P6-B15 without the gate they read as two misses (the old count)', R.missesInRow(plan, { trainedDays: trained, since, now: mon14 }) === 2);
  ok('P6-B16 with the gate, two held days are not two missed sessions', R.missesInRow(plan, { trainedDays: trained, since, now: mon14, skip }) < 2, R.missesInRow(plan, { trainedDays: trained, since, now: mon14, skip }));
  ok('P6-B17 so reminders are still scheduled after the hold', (R.trainSchedule?.({ ...baseS(), ...S, prog: { remindSince: since } }, { now: mon14, skip }) || []).length > 0 && (R.trainSchedule?.({ ...baseS(), ...S, prog: { remindSince: since } }, { now: mon14 }) || [1]).length === 0);
}
{ // Pause and programme end.
  const now = local(...MON, 12);
  ok('P6-B18 a paused rehab programme schedules nothing', (RR.rehabSchedule?.({ ...baseS(), rehab: { active: { ...baseS().rehab.active, paused: true } } }, { now }) || [1]).length === 0);
  ok('P6-B19 an ended rehab programme schedules nothing and shows nothing', (RR.rehabSchedule?.({ ...baseS(), rehab: { active: null } }, { now }) || [1]).length === 0 && !RR.rehabAlertNow?.({ ...baseS(), rehab: { active: null } }, { now: local(...MON, 18, 5) }));
  ok('P6-B20 training reminders switched off in settings: nothing shown, nothing scheduled', !R.trainAlertNow?.(baseS({ profile: { remind: false } }), { now: local(...MON, 18, 5) }) && (R.trainSchedule?.(baseS({ profile: { remind: false } }), { now }) || [1]).length === 0);
}
{ // Wiring: the handlers in js/app.js use the shared decisions, so they cannot drift from what is tested here.
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const fn = name => { const i = src.indexOf(`async function ${name}(`); return i < 0 ? '' : src.slice(i, src.indexOf('\n}\n', i)); };
  ok('P6-B21 checkReminder asks trainAlertNow', /trainAlertNow\(/.test(fn('checkReminder')));
  ok('P6-B22 syncTrainReminders asks trainSchedule', /trainSchedule\(/.test(fn('syncTrainReminders')));
  ok('P6-B23 syncRehabReminders asks rehabSchedule', /rehabSchedule\(/.test(fn('syncRehabReminders')));
  ok('P6-B24 checkRehabReminder asks rehabAlertNow', /rehabAlertNow\(/.test(fn('checkRehabReminder')));
}

console.log(`\ncodex-p6-privacy-notify: ${n - fails} PASS, ${fails} FAIL`);
if (fails) process.exit(1);
