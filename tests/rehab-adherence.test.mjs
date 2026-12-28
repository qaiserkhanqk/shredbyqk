// Rehab adherence view (js/rehab-adherence.js): planned against done, week by week, without blame.
// Five-star build-out, rehab, 22 Dec 2026. Synthetic data only.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/rehab-adherence.test.mjs
import assert from 'node:assert/strict';
import * as A from '../js/rehab-adherence.js';
import { pauseForFlag, applyClinician, checkinDays } from '../js/rehab.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok   ' + m); };
// 23 Dec 2026 (Codex regression brief, Phase 11), deliberate fixture change: these modules date things by the phone's
// own calendar day, so the fixtures are wall-clock times where the test runs (a date-time with no offset is local
// time). They carried a fixed +04:00, which only meant "local" in Dubai, so the file failed in Karachi with the
// product code unchanged. No assertion is weakened; the cross-midnight and travel checks below are added.
const at = s => new Date(s).getTime(), DAY = 864e5;
const NOW = at('2026-12-16T10:00:00'); // Wednesday; its week starts Monday 14 Dec
const ck = (iso, during = 2, extra = {}) => ({ at: at(iso), during, after: during, nextMorning: null, ...extra });
const plan = (extra = {}) => ({ cond: 'lbp', phase: 0, startedAt: at('2026-11-23T09:00:00'), checkins: [], notes: [], sessionsPerWeek: 3, ...extra }); // a Monday

ok(A.adherence(null) === null && A.adherence({}) === null, 'no programme or no start time: null, no crash');
ok(new Date(A.weekStart(NOW)).getDay() === 1 && new Date(A.weekStart(at('2026-12-20T23:30:00'))).getDate() === 14, 'weeks run Monday to Sunday (Sunday night belongs to the week before)');
ok(new Date(A.weekStart(at('2026-12-21T00:10:00'))).getDate() === 21 && A.weekStart(at('2026-12-20T23:59:00')) !== A.weekStart(at('2026-12-21T00:01:00')), 'cross-midnight: ten past midnight on Monday starts the new week');
{ // Travel: one instant, read on a phone in Dubai and on a phone in Karachi (an hour ahead). 23:30 on Sunday in Dubai
  // is 00:30 on Monday in Karachi, so the week it falls in follows the phone's own calendar, in whichever zone this runs.
  const instant = Date.parse('2026-12-20T23:30:00+04:00'), here = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instant));
  ok(new Date(A.weekStart(instant)).getDate() === (here === '2026-12-20' ? 14 : 21), `travel: the same instant is in the week of its local day here (${here})`);
}

// ---------- empty ----------
{ const a = A.adherence(plan(), { now: NOW }), w = A.adherenceWords(a);
  ok(a.total === 0 && a.weeks.length === 4 && a.run === 0 && a.weeksMet === 0, 'no check-ins: 4 weeks listed, nothing counted');
  ok(w.empty && /0 of 3 planned sessions done/.test(w.headline) && /No session checked in yet/.test(w.lines[0]), 'empty state says what counts as a session'); }

// ---------- what counts ----------
{ const p = plan({ checkins: [ck('2026-12-14T08:00:00'), ck('2026-12-14T19:00:00'), ck('2026-12-15T08:00:00', 3, { symptomOnly: true }), { at: at('2026-12-15T09:00:00'), during: null }, ck('2026-12-15T10:00:00', 1, { deleted: true }), ck('2026-12-18T10:00:00')] });
  const a = A.adherence(p, { now: NOW });
  ok(a.thisWeek.done === 1, 'two check-ins on one day count once; symptom-only, deleted and number-less entries are not sessions; a future one is ignored');
  ok(A.sessionDays(p, NOW).length === 1, 'sessionDays agrees');
  const q = plan({ checkins: [ck('2026-12-14T08:00:00'), ck('2026-12-15T08:00:00', 0)] });
  ok(A.adherence(q, { now: NOW }).thisWeek.done === 2, 'a 0/10 session is still a session');
  ok(A.adherence(q, { now: NOW }).thisWeek.done === checkinDays(q.checkins, A.weekStart(NOW)).length, 'same count as the programme screen\'s "this week" line'); }

// ---------- weeks, runs ----------
{ const p = plan({ checkins: [
    ck('2026-11-23T10:00:00'), ck('2026-11-25T10:00:00'), ck('2026-11-27T10:00:00'), // week 1: 3
    ck('2026-11-30T10:00:00'),                                                          // week 2: 1
    ck('2026-12-07T10:00:00'), ck('2026-12-09T10:00:00'), ck('2026-12-11T10:00:00'), ck('2026-12-12T10:00:00'), // week 3: 4
    ck('2026-12-14T10:00:00'),                                                          // week 4 (current): 1
  ] });
  const a = A.adherence(p, { now: NOW }), w = A.adherenceWords(a);
  ok(a.weeks.map(x => x.state).join() === 'full,part,full,open', 'states: full, part, full, and the week in progress is open — ' + a.weeks.map(x => `${x.done}/${x.planned}`).join(' '));
  ok(a.total === 9 && a.weeksMet === 2 && a.bestRun === 1 && a.run === 1, 'totals: 9 sessions, 2 full weeks, 1 in a row now (the open week does not end it)');
  ok(/1 of 3 planned sessions done/.test(w.headline) && /9 sessions checked in/.test(w.lines[0]) && /2 weeks with every planned session/.test(w.lines[1]) && !/in a row/.test(w.lines[1]), 'words: counts only; "in a row" is not shown for a run of 1');
  p.checkins.push(ck('2026-12-15T10:00:00'), ck('2026-12-16T09:00:00'));
  const b = A.adherence(p, { now: NOW });
  ok(b.weeks[3].state === 'full' && b.run === 2 && /2 in a row now/.test(A.adherenceWords(b).lines[1]), 'the open week, once full, adds to the run');
  const rows = A.adherenceRows(a);
  ok(rows.length === 4 && rows[0].weekOf === '2026-12-14' && rows[0].note === 'in progress' && rows[3].weekOf === '2026-11-23' && rows[3].done === 3, 'record rows: newest first, ISO week dates'); }

// ---------- first part-week ----------
{ const p = plan({ startedAt: at('2026-12-12T09:00:00'), checkins: [ck('2026-12-12T10:00:00'), ck('2026-12-13T10:00:00')] }); // started Saturday
  const a = A.adherence(p, { now: NOW });
  ok(a.weeks[0].planned === 2 && a.weeks[0].state === 'full' && a.weeks[0].first, 'a programme started on Saturday plans 2 sessions for that first week, not 3');
  ok(A.adherenceRows(a)[1].note === 'part week (start)' && A.adherenceRows(a)[1].weekOf === '2026-12-12', 'the record says it was a part week'); }

// ---------- paused weeks ----------
{ const p = plan({ checkins: [ck('2026-11-23T10:00:00'), ck('2026-11-25T10:00:00'), ck('2026-11-27T10:00:00')] });
  pauseForFlag(p, 'urgent', [{ q: 'x' }], 'Session stopped', at('2026-12-01T10:00:00'));
  let a = A.adherence(p, { now: NOW });
  ok(a.weeks.map(x => x.state).join() === 'full,paused,paused,paused', 'weeks from the pause onwards are "paused", not short');
  ok(a.run === 1 && /programme paused/.test(A.adherenceWords(a).headline) && A.adherenceWords(a).lines.some(l => /Paused weeks are not counted either way/.test(l)), 'a pause does not end the run, and the words say so');
  applyClinician(p, { type: 'resume', reason: 'checked in clinic' }, { name: 'Dr Test', role: 'Physiotherapist' }, at('2026-12-08T10:00:00'));
  p.checkins.push(ck('2026-12-14T10:00:00'));
  a = A.adherence(p, { now: NOW });
  ok(a.weeks.map(x => x.state).join() === 'full,paused,paused,open', 'after a clinician restarts it, the pause weeks stay "paused" and the new week is open');
  ok(A.pauseSpans(p).length === 1 && A.pauseSpans(p)[0].to === at('2026-12-08T10:00:00'), 'pause spans are rebuilt from the programme log'); }

// ---------- ended programme, odd input ----------
{ const p = plan({ endedAt: at('2026-12-06T12:00:00'), checkins: [ck('2026-11-23T10:00:00'), ck('2026-12-10T10:00:00')] });
  const a = A.adherence(p, { now: NOW });
  ok(a.weeks.length === 2 && a.total === 1 && a.weeks[1].state === 'none' && !a.weeks[1].current, 'an ended programme stops at its end date and ignores later entries');
  ok(A.adherence(plan({ sessionsPerWeek: 99 }), { now: NOW }).want === 7 && A.adherence(plan({ sessionsPerWeek: 0 }), { now: NOW }).want === 3 && A.adherence(plan({ sessionsPerWeek: undefined }), { now: NOW }).want === 3, 'sessions per week: capped at 7, default 3 as on the programme screen');
  ok(A.adherence(plan({ startedAt: NOW + DAY }), { now: NOW }).weeks.length >= 1, 'a start time in the future does not crash');
  ok(A.adherence(plan({ startedAt: at('2010-01-01T00:00:00') }), { now: NOW }).weeks.length === 520, 'a very old start is bounded (10 years of weeks)'); }

// ---------- no blame, no banned words ----------
{ const worst = plan({ checkins: [ck('2026-11-24T10:00:00')] });
  const text = JSON.stringify([A.adherenceWords(A.adherence(worst, { now: NOW })), A.adherenceWords(A.adherence(plan(), { now: NOW })), A.WEEK_WORDS, A.adherenceRows(A.adherence(worst, { now: NOW }))]);
  ok(!/\b(miss(ed|ing)?|fail(ed|ure)?|behind|lazy|lost|broke[n]?|streak|should have|only \d|poor|bad)\b/i.test(text), 'wording never blames: no missed, failed, behind, lost, broken, streak, poor');
  ok(!/\b(accurate|validated|diagnos\w*|treat\w*|cure[sd]?|heal\w*|prevent\w*|unlock\w*|elevate\w*)\b/i.test(text), 'no banned word'); }
console.log(`\nrehab-adherence: ${n} passed, 0 failed`);
