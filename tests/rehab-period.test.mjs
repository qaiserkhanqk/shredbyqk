// Injury & Recovery reports: the read model, the words, the reminder and privacy (brief 02 and 04 C, 25 Dec 2026).
// Fictional people and figures only. Instants are written with their own UTC offset, so the result is the same whatever
// zone the test machine is in. Run in both:
//   TZ=Asia/Dubai node tests/rehab-period.test.mjs && TZ=Asia/Karachi node tests/rehab-period.test.mjs
import fs from 'fs';
import * as RP from '../js/rehab-period.js';
import * as RV from '../js/rehab-period-view.js';
import { closedWindow, periodSummary } from '../js/rehab-period.js';
import { coachWeek, coachLimits, COACH_WEEK_KEYS, COACH_LIMIT_CODES } from '../js/sync.js';
import { buildReport as weekReport, saveWeek, snapshot } from '../js/report.js';
import * as BR from '../js/brain-report.js';
import { coachReport, brainForSync } from '../js/brain-today.js';
import { LAUNCH_FLAGS } from '../js/launch-flags.js';
import { lookup } from '../js/ur-cards.js';
import { memberStrings } from './lib/js-strings.mjs';

let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 700) : ''}`); };
const eq = (n, got, want) => ok(n, JSON.stringify(got) === JSON.stringify(want), { got, want });
const throws = (n, fn, re) => { let m = null; try { fn(); } catch (e) { m = e.message; } ok(n, m != null && re.test(m), m); };
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const DXB = 'Asia/Dubai', KHI = 'Asia/Karachi', NYC = 'America/New_York';
const at = (local, off = '+04:00') => Date.parse(`${local}:00${off}`);
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };

/* ================= 1. The kit's tests (progress/period.test.mjs), assertions unchanged ================= */
{ const base = { tenant: 'tenant', member: 'member', episode: 'episode', side: 'L' };
  const event = (id, t, extra = {}) => ({ ...base, id, at: Date.parse(t), recordedAt: Date.parse(t), rev: 0, kind: 'session', status: 'completed', sessionId: id, ...extra });
  const count = (cadence, zone, asOf, events) => periodSummary({ ...base, zone, asOf: Date.parse(asOf), cadence, events }).completedSessions;
  { const events = [event('a', '2026-12-30T08:00:00Z'), event('b', '2027-01-02T08:00:00Z')]; events.push({ ...events[0] });
    for (const zone of [KHI, DXB]) {
      eq(`kit: week across two years, ${zone}: weekly 2`, count('week', zone, '2027-01-04T05:00:00Z', events), 2);
      eq(`kit: ${zone}: December 1`, count('month', zone, '2027-01-04T05:00:00Z', events), 1);
      eq(`kit: ${zone}: January 1`, count('month', zone, '2027-02-01T05:00:00Z', events), 1);
    } }
  { const events = [event('midnight', '2026-12-31T19:00:00Z')];
    eq('kit: month splits at local midnight, Karachi 0', count('month', KHI, '2027-01-04T05:00:00Z', events), 0);
    eq('kit: month splits at local midnight, Dubai 1', count('month', DXB, '2027-01-04T05:00:00Z', events), 1); }
  { const ck = { kind: 'checkin', status: 'recorded', sessionId: undefined };
    const r = periodSummary({ ...base, zone: KHI, asOf: Date.parse('2027-01-04T05:00:00Z'), cadence: 'week',
      events: [event('zero', '2026-12-29T08:00:00Z', { ...ck, pain: 0, timepoint: 'during' }), event('missing', '2026-12-30T08:00:00Z', ck)] });
    eq('kit: check-ins 2', r.checkins, 2); eq('kit: completed sessions 0', r.completedSessions, 0);
    eq('kit: missing pain stays missing and zero survives', r.painByTimepoint, { during: { count: 1, min: 0, max: 0 } }); }
  { const good = event('good', '2026-12-30T08:00:00Z');
    const rejected = [event('deleted', '2026-12-30T09:00:00Z', { rev: 2, deleted: true }), event('deleted', '2026-12-30T09:00:00Z', { rev: 1 }),
      event('member', '2026-12-30T10:00:00Z', { member: 'other' }), event('side', '2026-12-30T11:00:00Z', { side: 'R' }),
      event('episode', '2026-12-30T12:00:00Z', { episode: 'other' }), event('tenant', '2026-12-30T13:00:00Z', { tenant: 'other' }), event('hold', '2026-12-30T14:00:00Z', { status: 'held' })];
    eq('kit: scope, hold, revisions and arrival order', count('week', DXB, '2027-01-04T05:00:00Z', [...rejected].reverse()), 0);
    throws('kit: a conflicting revision is refused', () => count('week', DXB, '2027-01-04T05:00:00Z', [good, { ...good, sessionId: 'other' }]), /Reconcile/); }
  eq('kit: a local week across a clock change', (({ start, end }) => [start, end])(closedWindow('week', NYC, Date.parse('2026-03-09T04:01:00Z'))), ['2026-03-02', '2026-03-09']);
}

/* ================= 2. Fictional fixtures on the app's own store ================= */
const START = at('2026-12-01T09:00');
const knee = (over = {}) => ({ cond: 'kneeCheck', startedAt: START, phase: 0, phaseStartedAt: START, injured: 'L', acts: ['Walking downstairs'], sessionsPerWeek: 3, painLimit: 3, usualMorning: 2,
  psfs: [{ at: START, score: 4, ratings: [4] }], checkins: [], tests: [], notes: [], lastReassessAt: at('2026-12-28T09:00'), ...over });
const state = (active, extra = {}) => ({ profile: { name: 'Test Member (fictional)' }, rehab: { active, history: [] }, sessions: [], ...extra });
const ck = (local, during, after = null, nextMorning = null, more = {}) => ({ at: at(local), during, after, nextMorning, ...more });
const build = (S, o = {}) => RP.buildRehabPeriod(S, { zone: DXB, asOf: at('2027-01-04T09:00'), ...o });
const S1 = () => state(knee({ checkins: [ck('2026-12-30T18:00', 2, 1, 1), ck('2027-01-02T18:00', 3, 2, null)] }));

/* ---- The 28 Dec 2026 – 3 Jan 2027 example ---- */
{ const S = S1(), w = build(S), dec = build(S, { cadence: 'month' }), jan = build(S, { cadence: 'month', asOf: at('2027-02-01T09:00') });
  eq('example: the week is 28 Dec to 3 Jan', [w.start, w.end, w.status], ['2026-12-28', '2027-01-04', 'final']);
  eq('example: weekly sessions 2', w.totals.sessions, 2);
  eq('example: December 1', [dec.start, dec.totals.sessions], ['2026-12-01', 1]);
  eq('example: January 1', [jan.start, jan.totals.sessions], ['2027-01-01', 1]);
  const wk = dec.weeks.find(x => x.start === '2026-12-28'), wj = jan.weeks.find(x => x.start === '2026-12-28');
  ok('example: the week that crosses the month end is split at local midnight, never added whole', wk.spansMonths && wk.sessions === 1 && wj.spansMonths && wj.sessions === 1 && wk.to === '2027-01-01' && wj.from === '2027-01-01', { wk, wj });
  ok('example: a month is not the sum of its weeks', dec.totals.sessions + jan.totals.sessions === 2 && dec.weeks.reduce((a, x) => a + x.sessions, 0) === 1);
  const t1 = RP.reportTick(S, { now: at('2027-01-04T09:00'), zone: DXB }), t2 = RP.reportTick(S, { now: at('2027-01-04T09:05'), zone: DXB }), t3 = RP.reportTick(S, { now: at('2027-01-06T21:00'), zone: DXB });
  const weekRecs = RP.listRecords(S.rehabReports, 'local', 'week').filter(r => r.start === '2026-12-28');
  ok('example: exactly one weekly record on 4 Jan, however often the app is opened', weekRecs.length === 1 && t1.made.filter(x => x.start === '2026-12-28' && x.cadence === 'week').length === 1 && !t2.made.length && !t3.made.length && !t2.revised.length, { t1: t1.made.length, t2: t2.made.length });
  ok('example: the record states the real time it was made and that it was made on open', weekRecs[0].generatedAt === at('2027-01-04T09:00') && weekRecs[0].generatedBy === 'open');
  ok('example: the protected record carries scope, period, zone, cadence, episodes, pinned revision, status, schema and rules', ['member', 'tenant', 'start', 'end', 'zone', 'cadence', 'episodes', 'sourceRevision', 'generatedAt', 'status', 'schema', 'rules', 'counts', 'revisions'].every(k => k in weekRecs[0]), Object.keys(weekRecs[0]));
}

/* ---- Karachi, Dubai and a zone with clock changes ---- */
{ const S = state(knee({ checkins: [{ at: Date.parse('2026-12-31T19:30:00Z'), during: 2, after: null, nextMorning: null }] }));
  const asOf = Date.parse('2027-02-01T06:00:00Z');
  eq('zones: 31 Dec 19:30 UTC is December in Dubai', RP.buildRehabPeriod(S, { cadence: 'month', zone: DXB, asOf, start: '2026-12' }).totals.sessions, 1);
  eq('zones: the same instant is January in Karachi', [RP.buildRehabPeriod(S, { cadence: 'month', zone: KHI, asOf, start: '2026-12' }).totals.sessions, RP.buildRehabPeriod(S, { cadence: 'month', zone: KHI, asOf, start: '2027-01' }).totals.sessions], [0, 1]);
  const N = state(knee({ startedAt: Date.parse('2026-02-20T15:00:00Z'), phaseStartedAt: Date.parse('2026-02-20T15:00:00Z'), psfs: [], lastReassessAt: null,
    checkins: [{ at: Date.parse('2026-03-07T06:30:00Z'), during: 1 }, { at: Date.parse('2026-03-09T03:30:00Z'), during: 1 }, { at: Date.parse('2026-03-09T04:30:00Z'), during: 1 }] }));
  const r = RP.buildRehabPeriod(N, { zone: NYC, asOf: Date.parse('2026-03-09T16:00:00Z') });
  eq('zones: the week of a clock change keeps local Monday to Sunday (23-hour Sunday included)', [r.start, r.end, r.totals.sessions, r.episodes[0].domains.plan.coverage.days], ['2026-03-02', '2026-03-09', 2, 7]);
  eq('zones: 09:00 on Monday is found on both sides of the change', [RP.zonedInstant(NYC, '2026-03-09', 9, 0), RP.zonedInstant(NYC, '2026-03-02', 9, 0), RP.zonedInstant(KHI, '2027-01-04', 9, 0)], [Date.parse('2026-03-09T13:00:00Z'), Date.parse('2026-03-02T14:00:00Z'), Date.parse('2027-01-04T04:00:00Z')]);
  const Z = S1(); RP.reportTick(Z, { now: at('2027-01-04T09:00'), zone: DXB });
  ok('zones: the reporting zone is pinned at the first report, so travel does not move old weeks', Z.rehabReports.zone === DXB && RP.reportZone(Z, { device: 'Europe/London' }) === DXB && RP.reportZone({}, { device: 'Not/AZone' }) === 'UTC');
}

/* ---- A rehab-only account: no plan, no logs, one check-in, zero sessions ---- */
{ const S = { rehab: { active: knee({ psfs: [], checkins: [{ at: at('2026-12-30T08:00'), during: null, after: null, nextMorning: null, symptomOnly: true }] }), history: [] } };
  const w = build(S), t = RP.reportTick(S, { now: at('2027-01-04T09:00'), zone: DXB });
  ok('rehab-only: a weekly report exists with 0 sessions and 1 check-in', w && w.totals.sessions === 0 && w.totals.checkins === 1, w?.totals);
  ok('rehab-only: it is made on open although the general weekly review has nothing to save', t.made.some(x => x.cadence === 'week' && x.start === '2026-12-28') && saveWeek(structuredClone(S), at('2027-01-04T09:00')) === null);
  const text = RV.exportText(RV.reportView(w), { sections: RP.DOMAINS });
  ok('rehab-only: it says what is missing instead of inventing it', /Pain during exercise was not recorded this week\./.test(text) && /No activity rating this week/.test(text) && /No measurement on record\./.test(text) && !/\b0\/10/.test(text), text.slice(0, 400));
}

/* ---- A true zero is kept; a missing answer stays missing ---- */
{ const S = state(knee({ checkins: [ck('2026-12-29T18:00', 0, null, null), ck('2026-12-31T18:00', null, null, null, { symptomOnly: true }), { at: at('2027-01-01T18:00'), during: '', after: undefined }] }));
  const s = build(S).episodes[0].domains.symptoms, text = RV.exportText(RV.reportView(build(S)), { sections: ['symptoms'] });
  eq('pain: a true 0 during exercise survives', s.pain.during, { n: 1, min: 0, max: 0, values: [0] });
  ok('pain: an unanswered after and next-morning are absent, not 0', !('after' in s.pain) && !('nextMorning' in s.pain) && /Pain after exercise: Not recorded this week\./.test(text) && /Every answer was 0\/10\. Answers: 1\./.test(text), text);
  eq('pain: the empty and symptom-only entries are check-ins, not sessions', [s.checkins, build(S).totals.sessions], [3, 1]);
  const none = build(state(knee({ checkins: [ck('2026-12-29T18:00', null, null, null, { symptomOnly: true })] }))).episodes[0].domains.symptoms;
  ok('pain: with no pain answer the over-limit count is unknown, not none', !none.pain.during && /Unknown: pain during exercise was not recorded\./.test(RV.exportText(RV.reportView(build(state(knee({ checkins: [ck('2026-12-29T18:00', null, null, null, { symptomOnly: true })] })))), { sections: ['symptoms'] })));
}

/* ---- Planned sessions: partial weeks, holds, no schedule ---- */
{ const partial = build(state(knee({ startedAt: at('2026-12-30T09:00'), phaseStartedAt: at('2026-12-30T09:00'), psfs: [], checkins: [ck('2027-01-01T18:00', 2)] }))).episodes[0].domains.plan;
  eq('partial week: only the days the programme existed are planned (Wed and Fri of Mon, Wed, Fri)', [partial.coverage.days, partial.sessions.planned, partial.sessions.towardPlan, partial.coverage.from], [5, 2, 1, '2026-12-30']);
  const held = knee({ checkins: [ck('2026-12-28T18:00', 2), ck('2026-12-30T18:00', 2)], notes: [{ at: at('2026-12-29T10:00'), text: 'Programme paused. Check-in: warning sign reported (urgent).', kind: 'safety' }, { at: at('2026-12-31T10:00'), text: 'You restarted the paused programme.' }] });
  const h = build(state(held)).episodes[0].domains;
  eq('hold: held days are not planned and a session on a held day is listed apart', [h.plan.coverage.heldDays, h.plan.sessions.planned, h.plan.sessions.towardPlan, h.plan.sessions.whileHeld, h.plan.sessions.completed], [2, 2, 1, 1, 2]);
  ok('hold: the hold is in the clinical status and the safety log', h.clinical.holds.length === 1 && h.clinical.holds[0].from === '2026-12-29' && h.clinical.holds[0].to === '2026-12-31' && h.decisions.log.some(l => l.type === 'hold'));
  const all = build(state(knee({ paused: { at: at('2026-12-20T10:00'), reason: 'Check-in: warning sign reported (urgent).', where: 'Check-in', level: 'urgent' }, notes: [{ at: at('2026-12-20T10:00'), text: 'Programme paused. Check-in: warning sign reported (urgent).', kind: 'safety' }] })));
  const a = all.episodes[0].domains, av = RV.reportView(all).episodes[0];
  eq('hold: a whole week on hold has no planned sessions and no percentage', [a.plan.sessions.planned, a.plan.sessions.reason, a.plan.coverage.heldDays], [null, 'on-hold', 7]);
  ok('hold: the member is told it is on hold and that nothing starts until it is cleared', av.summary.attention.some(x => /on hold since 20 Dec 2026/.test(x)) && av.summary.next.some(x => /Exercises stay hidden until the hold is cleared/.test(x)) && !av.summary.changed.some(x => /of \d+ planned/.test(x)), av.summary);
  const nos = build(state(knee({ sessionsPerWeek: undefined, checkins: [ck('2026-12-30T18:00', 2)] }))).episodes[0];
  ok('no schedule: sessions are counted but no "of" is shown', nos.domains.plan.sessions.planned === null && nos.domains.plan.sessions.reason === 'schedule-unavailable' && RV.reportView(build(state(knee({ sessionsPerWeek: undefined, checkins: [ck('2026-12-30T18:00', 2)] })))).episodes[0].summary.changed.some(x => /Sessions completed: 1\. Schedule unavailable/.test(x)));
  const extra = build(state(knee({ sessionsPerWeek: 1, checkins: [ck('2026-12-28T18:00', 1), ck('2026-12-30T18:00', 1), ck('2027-01-01T18:00', 1)] }))).episodes[0].domains.plan.sessions;
  eq('extra sessions never push the count past the plan', [extra.planned, extra.towardPlan, extra.extra], [1, 1, 2]);
  const mine = build(state(knee({ sessionsPerWeek: 2, remind: { on: true, days: [2, 6], time: '18:00' } }))).episodes[0].domains.plan.sessions;
  eq('the member\'s own reminder days are the planned days when they match the weekly number', [mine.scheduleSource, mine.planned], ['reminder-days', 2]);
}

/* ---- An episode that ends midweek; two injuries; a shared session ---- */
{ const ended = knee({ startedAt: at('2026-11-10T09:00'), phaseStartedAt: at('2026-11-10T09:00'), endedAt: at('2026-12-30T12:00'), injured: 'R', cond: 'kneeCheck', checkins: [ck('2026-12-28T18:00', 1)], psfs: [] });
  const S = state(null); S.rehab.history.push(ended);
  const w = build(S), e = w.episodes[0];
  eq('ended midweek: still reported, planned only up to the day it ended', [w.episodes.length, e.open, e.endedInPeriod, e.domains.plan.coverage.days, e.domains.plan.sessions.planned, e.domains.plan.sessions.towardPlan], [1, false, true, 3, 2, 1]);
  ok('ended midweek: next step says it ended and schedules nothing', RV.reportView(w).episodes[0].summary.next.join(' ') === 'This programme ended on 30 Dec 2026. Nothing is scheduled.', RV.reportView(w).episodes[0].summary.next);
  ok('ended midweek: no report for a week after it ended, and no reminder', build(S, { asOf: at('2027-01-11T09:00') }) === null && RP.weeklyReminder({ ...S, prefs: { rehabReportNote: true } }, { now: at('2027-01-05T09:00'), zone: DXB }) === null);
  const two = state(knee({ startedAt: at('2026-12-31T09:00'), phaseStartedAt: at('2026-12-31T09:00'), psfs: [], checkins: [ck('2027-01-02T18:00', 2)] })); two.rehab.history.push(ended);
  const tw = build(two), mo = build(two, { cadence: 'month' });
  eq('two injuries: one report, one section each, sides kept apart', [tw.episodes.length, tw.episodes.map(x => x.side), tw.episodes.map(x => x.domains.plan.sessions.completed), tw.totals.sessions], [2, ['R', 'L'], [1, 1], 2]);
  ok('two injuries: the one that ended earlier in the month is in the monthly chapter', mo.episodes.length === 2 && mo.episodes[0].open === false && RV.chapterHtml(RV.reportView(mo)).includes('Ended on 30 Dec 2026'));
  const sh = state(knee({ startedAt: at('2026-12-20T09:00'), psfs: [], checkins: [{ ...ck('2026-12-30T18:00', 2), sessionId: 'visit-1' }] }));
  sh.rehab.history.push(knee({ startedAt: at('2026-12-21T09:00'), injured: 'R', psfs: [], checkins: [{ ...ck('2026-12-30T18:05', 1), sessionId: 'visit-1' }] }));
  const shr = build(sh);
  eq('a session that serves two injuries shows in both sections and once in the total', [shr.episodes.map(x => x.domains.plan.sessions.completed), shr.totals.sessions, RP.periodFigures(sh, { cadence: 'week', start: '2026-12-28', asOf: at('2027-01-04T09:00'), zone: DXB }).sessions], [[1, 1], 1, 1]);
}

/* ---- Missed opens, late entries, duplicates, an edited instruction, restored history ---- */
{ const S = state(knee({ checkins: [ck('2026-12-09T18:00', 2), ck('2026-12-16T18:00', 2), ck('2026-12-23T18:00', 2), ck('2026-12-30T18:00', 2)] }));
  const t = RP.reportTick(S, { now: at('2027-01-06T09:00'), zone: DXB }), weeks = t.made.filter(x => x.cadence === 'week');
  ok('missed opens: the missed weeks are caught up, bounded, oldest marked as caught up', weeks.length === 5 && weeks.length <= RP.CATCH_UP_WEEKS && weeks.filter(x => x.caughtUp).length === 4 && !t.latestWeek.caughtUp, weeks.map(x => x.start));
  ok('missed opens: every caught-up report states the time it was really made', weeks.every(x => x.generatedAt === at('2027-01-06T09:00')));
  ok('missed opens: a second open makes nothing more', RP.reportTick(S, { now: at('2027-01-06T10:00'), zone: DXB }).made.length === 0);
  const old = state(knee({ startedAt: at('2026-06-01T09:00'), checkins: [ck('2026-06-03T18:00', 2)] }));
  ok('missed opens: months away does not produce a burst', RP.reportTick(old, { now: at('2027-01-06T09:00'), zone: DXB }).made.length <= RP.CATCH_UP_WEEKS + RP.CATCH_UP_MONTHS);

  const L = S1(), first = RP.reportTick(L, { now: at('2027-01-04T09:00'), zone: DXB }).latestWeek, rev0 = first.sourceRevision;
  L.rehab.active.checkins.push(ck('2026-12-29T18:00', 1)); // arrives late, dated inside the closed week
  const second = RP.reportTick(L, { now: at('2027-01-05T09:00'), zone: DXB });
  const entry = RP.listRecords(L.rehabReports, 'local', 'week').find(r => r.start === '2026-12-28');
  ok('late entry: the same report gets a dated revision, not a second report', second.made.length === 0 && second.revised.filter(x => x.cadence === 'week').length === 1 && entry.revisions.length === 2 && entry.revisions[0].sessions === 2 && entry.counts.sessions === 3 && entry.sourceRevision !== rev0 && entry.generatedAt === at('2027-01-04T09:00') && entry.revisedAt === at('2027-01-05T09:00'), entry);
  ok('late entry: the report says it was updated and what it showed before', /Updated on 5 Jan 2027, 09:00: a late or corrected entry changed it\. Before that it showed 2 sessions and 2 check-ins\./.test(RV.reportView(build(L, { start: '2026-12-28', asOf: at('2027-01-05T09:00') }), { entry }).revised));

  const P = S1(), a0 = build(P).sourceRevision; P.rehab.active.phase = 1; P.rehab.active.phaseStartedAt = at('2027-01-04T08:00'); P.rehab.active.lastReassessAt = at('2027-01-04T08:00');
  eq('pinned: what the plan says today does not rewrite a closed week', build(P).sourceRevision, a0);

  const evs = RP.eventsFromState(S1(), { zone: DXB }), base = build(S1(), { events: evs });
  eq('duplicates: the same events twice, in reverse order, count once', build(S1(), { events: [...evs, ...evs].reverse() }).totals, base.totals);
  throws('duplicates: the same id and revision with different content is refused', () => build(S1(), { events: [...evs, { ...evs.find(e => e.kind === 'checkin'), pains: { during: 9 } }] }), /Reconcile/);
  const twin = S1(); twin.rehab.active.notes.push({ at: at('2026-12-30T09:00'), text: 'Started the programme.' }, { at: at('2026-12-30T09:00'), text: 'Pain limit set to 3/10.' });
  ok('two notes written in the same millisecond are two records, not a conflict (found in the real app)', build(twin).episodes[0].domains.decisions.log.length === 2 && new Set(RP.eventsFromState(twin, { zone: DXB }).map(e => e.id)).size === RP.eventsFromState(twin, { zone: DXB }).length);
  const sc = { tenant: 'self', member: 'local', episode: RP.episodeId(S1().rehab.active), side: 'L' }, win = RP.windowAt('week', DXB, '2026-12-28'), asOf = at('2027-01-04T09:00');
  const order = (rev, text, recordedAt = at('2026-12-29T10:00')) => ({ ...sc, id: 'order-1', rev, at: at('2026-12-29T10:00'), recordedAt, deleted: false, kind: 'order', text });
  const col = RP.collectPeriodEvidence({ events: [order(2, 'No stairs for two weeks'), order(1, 'No stairs'), order(3, 'From a later sync', at('2027-01-09T10:00'))], scope: sc, window: win, asOf });
  eq('edited order: the latest revision recorded by then wins, whatever order they arrive in', [col.inPeriod.map(e => e.text), col.left.future], [['No stairs for two weeks'], 1]);
  const wrong = RP.collectPeriodEvidence({ events: [{ ...order(1, 'x'), member: 'someone-else' }, { ...order(1, 'x'), side: 'R' }, { ...order(1, 'x'), episode: 'ep:1' }, { ...order(1, 'x'), tenant: 't2' }, { ...order(1, 'x'), id: 'future', at: at('2027-01-03T10:00'), recordedAt: at('2027-01-08T10:00') }, { ...order(1, 'x'), id: 'gone', deleted: true }], scope: sc, window: win, asOf });
  eq('scope: another member, side, episode or tenant, a future record and a deletion are all left out', [wrong.inPeriod.length, wrong.left.scope, wrong.left.future, wrong.left.deleted], [0, 4, 1, 1]);
  const E = S1(); E.rehab.active.restrictions = { at: at('2026-12-29T10:00'), by: 'Dr Example (fictional)', text: 'No stairs' };
  RP.reportTick(E, { now: at('2027-01-04T09:00'), zone: DXB });
  E.rehab.active.restrictions = { at: at('2027-01-06T10:00'), by: 'Dr Example (fictional)', text: 'Stairs allowed with a rail' };
  const e2 = RP.reportTick(E, { now: at('2027-01-07T09:00'), zone: DXB });
  ok('edited instruction: the closed week is marked revised with a date, never rewritten in silence', e2.revised.some(x => x.start === '2026-12-28' && x.revisions.length === 2) && e2.made.length === 0);

  const R = S1(); R.rehab.history.push(structuredClone(R.rehab.active), { ...structuredClone(R.rehab.active), endedAt: at('2026-12-15T09:00') });
  eq('restored history: the same programme held twice counts once, the open copy wins', [build(R).episodes.length, build(R).totals.sessions, build(R).episodes[0].open], [1, 2, true]);
  RP.reportTick(R, { now: at('2027-01-04T09:00'), zone: DXB }); delete R.rehabReports;
  const again = RP.reportTick(R, { now: at('2027-01-20T09:00'), zone: DXB });
  ok('restored history: a report remade after a restore carries the time it was remade, not a claimed earlier time', again.made.every(x => x.generatedAt === at('2027-01-20T09:00')) && again.made.length > 0);
}

/* ---- A closed month against the month still running ---- */
{ const S = S1(), now = at('2027-01-15T09:00');
  const jan = RP.buildRehabPeriod(S, { cadence: 'month', zone: DXB, asOf: now, start: '2027-01' }), dec = RP.buildRehabPeriod(S, { cadence: 'month', zone: DXB, asOf: now });
  const vj = RV.reportView(jan), vd = RV.reportView(dec);
  eq('month: before it closes it is a preview labelled "Month to date"; after, "Final"', [jan.status, vj.status, dec.status, vd.status], ['preview', 'Month to date', 'final', 'Final']);
  ok('month: a preview is never saved as the month\'s report', RP.savePeriodRevision(RP.storeOf(S), jan).created === false && !Object.keys(S.rehabReports.records).length && RP.savePeriodRevision(RP.storeOf(S), dec).created === true);
  ok('month: the preview says it can still change, and a week still running has no link', /It can still change\./.test(vj.made) && RV.chapterHtml(vj).includes('This week is still running.') && RV.chapterHtml(vj).includes('data-rr-week="2027-01-04"'));
  ok('month: a period that has not begun has no report', RP.buildRehabPeriod(S, { cadence: 'month', zone: DXB, asOf: now, start: '2027-03' }) === null);
  const html = RV.chapterHtml(vd);
  ok('month: the chapter is named, at full depth (all eight sections per injury), with a link back to each closed week', html.includes('>Injury &amp; Recovery<') && RP.DOMAINS.every(d => html.includes(`data-rr-dom="${d}"`)) && html.includes('data-rr-week="2026-12-28"') && /across two months/.test(html));
}

/* ---- The words: three answers first, eight labelled sections, only what the records support ---- */
{ const start = at('2026-11-20T09:00');
  const S = state(knee({ startedAt: start, phaseStartedAt: at('2026-11-27T09:00'), phase: 1, sessionsPerWeek: 4, lastReassessAt: at('2026-12-09T09:00'),
    psfs: [{ at: start, score: 3, ratings: [3] }, { at: at('2026-12-02T09:00'), score: 4, ratings: [4] }, { at: at('2026-12-09T09:00'), score: 6, ratings: [6] }],
    checkins: [ck('2026-12-07T18:00', 2, 2, 1), ck('2026-12-09T18:00', 2, 1, null), ck('2026-12-11T18:00', 1, 1, null)],
    tests: [{ at: at('2026-12-05T10:00'), test: 'kneeFlexion', side: 'L', value: 105, method: 'camera' }],
    restrictions: { at: at('2026-11-21T10:00'), by: 'Physio Example (fictional)', text: 'No running until reviewed' } }));
  const rec = RP.buildRehabPeriod(S, { zone: DXB, asOf: at('2026-12-14T09:00') }), v = RV.reportView(rec), e = v.episodes[0], text = RV.exportText(v, { sections: RP.DOMAINS });
  eq('words: the brief\'s example week is 7 to 13 December, left knee', [v.range, e.title], ['7 Dec 2026 – 13 Dec 2026', 'Left knee']);
  ok('words: the example lines appear because this fixture supports each of them', e.summary.changed.includes('By your own rating, Walking downstairs felt easier.') && e.summary.changed.includes('You completed 3 of 4 planned sessions.') && e.summary.changed.includes('You rated it 6/10 on 9 Dec and 4/10 on 2 Dec.')
    && /Knee bend, left side: Last measured: about 105° on 5 Dec 2026\. No comparable retest this week\. \[Camera estimate\]/.test(text) && /Pain or stiffness next morning: Every answer was 1\/10\. Answers: 1\./.test(text) && /Next weekly check-in: Due on 16 Dec 2026\./.test(text) && /Recorded instruction: No running until reviewed\. \[Entered in clinician mode\]/.test(text), text);
  eq('words: the three questions, in order', Object.keys(e.summary), ['changed', 'attention', 'next']);
  eq('words: the eight sections, in order', e.domains.map(d => d.id), ['goal', 'symptoms', 'movement', 'plan', 'clinical', 'decisions', 'connected', 'next']);
  const srcs = new Set(Object.values(RV.SOURCES));
  ok('words: every figure row names a known source or is an explanation', e.domains.every(d => d.rows.every(r => r.source === '' || srcs.has(r.source))) && ['Member-reported', 'Camera estimate', 'Clinician-measured', 'Imported device', 'Calculated', 'Verified order'].every(x => srcs.has(x)));
  const html = RV.weeklyHtml(v);
  ok('words: the summary comes before the technical fold, which is a native closed <details>', html.indexOf('What changed in my everyday activity') < html.indexOf('<details class="rr-tech">') && html.includes('<summary>View technical details</summary>') && !html.includes('<details class="rr-tech" open'));
  ok('words: a clinician-entered figure says the app cannot check who entered it', (() => { const C = structuredClone(S); C.rehab.active.tests.push({ at: at('2026-12-10T10:00'), test: 'kneeFlexion', side: 'L', value: 110, method: 'clinician', by: 'Physio Example (fictional)' }); const t2 = RV.exportText(RV.reportView(RP.buildRehabPeriod(C, { zone: DXB, asOf: at('2026-12-14T09:00') })), { sections: ['movement'] }); return /Measured 110° on 10 Dec 2026\. First reading: nothing earlier to compare it with\. \[Clinician-measured\]/.test(t2) && /The app cannot check who entered them\./.test(t2) && /about 105° on 5 Dec 2026\. No comparable retest this week\./.test(t2); })());
  // The second example: pain missing and no movement retest. None of the first example's claims may appear.
  const M = state(knee({ startedAt: start, phaseStartedAt: start, sessionsPerWeek: 4, psfs: [{ at: start, score: 3, ratings: [3] }], checkins: [ck('2026-12-08T18:00', null, null, null, { symptomOnly: true })], tests: [] }));
  const mt = RV.exportText(RV.reportView(RP.buildRehabPeriod(M, { zone: DXB, asOf: at('2026-12-14T09:00') })), { sections: RP.DOMAINS });
  ok('words: with pain missing and no retest, the report says so and makes none of the example\'s claims', /Pain during exercise was not recorded this week\./.test(mt) && /No comparable movement retest this week\./.test(mt) && /No measurement on record\. No comparable retest this week\./.test(mt) && /You completed 0 of 4 planned sessions\./.test(mt) && !/felt easier|105|\b\d+\/10\. Answers/.test(mt) && /Days over your limit: Unknown/.test(mt), mt);
  const banned = /\b(accurate|validated|diagnose[ds]?|treat(s|ed|ment)?|cure[ds]?|unlock|elevate|revolutionise|game-changer)\b/i;
  const strings = ['rehab-period-view', 'rehab-period-ui'].flatMap(m => memberStrings(src(`js/${m}.js`), m).map(x => x.seg));
  ok('words: none of the words the app never uses', strings.length > 200 && !strings.some(x => banned.test(x)) && !banned.test(text) && !banned.test(mt), strings.filter(x => banned.test(x)));
  ok('words: no score, grade or percentage of adherence is shown', !/%|score|grade/i.test(RV.weeklyHtml(v).replace(/<[^>]+>/g, ' ')));
  // Urdu: the sentences a member reads have Urdu, figures kept.
  const ur = [...e.summary.changed, ...e.summary.attention, ...e.summary.next, v.made, v.zoneLine, 'View technical details', 'What still needs attention', 'Month to date', 'No comparable retest this week.'].map(x => [x, lookup(x)]);
  ok('Urdu: every summary sentence of this report has Urdu, with its figures kept', ur.every(([, u]) => u && /[\u0600-\u06FF]/.test(u)) && /3/.test(lookup('You completed 3 of 4 planned sessions.')) && /4/.test(lookup('You completed 3 of 4 planned sessions.')), ur.filter(([, u]) => !u).map(x => x[0]));
  ok('Urdu: "not a diagnosis" keeps saying so, and the address is "aap"', /تشخیص نہیں/.test(lookup('This report repeats your own records. It is not a diagnosis and it does not change your plan.')) && /آپ/.test(lookup('Your recorded instruction still applies.')));
}

/* ---- Read-only: a report changes nothing ---- */
{ const S = S1(); S.rehab.active.paused = { at: at('2027-01-03T10:00'), reason: 'Session stopped: sharp pain.', where: 'Session stopped', level: 'assess' };
  S.rehab.active.notes.push({ at: at('2027-01-03T10:00'), text: 'Programme paused. Session stopped: sharp pain.', kind: 'safety' });
  const before = JSON.stringify(S), frozen = freeze(structuredClone(S));
  let threw = null;
  try { const w = build(frozen), m = build(frozen, { cadence: 'month' }); for (const r of [w, m]) { const v = RV.reportView(r); RV.weeklyHtml(v, { open: true }); RV.chapterHtml(v); RV.exportText(v, { sections: RP.DOMAINS }); } RP.periodFigures(frozen, { asOf: at('2027-01-04T09:00'), zone: DXB }); RP.weeklyReminder(frozen, { now: at('2027-01-04T09:00'), zone: DXB, optIn: true }); RP.attachPrivateRehabChapter({ month: '2026-12', lines: [], features: [] }, m); }
  catch (e) { threw = e.message; }
  ok('read-only: building, drawing, printing and exporting work on a frozen store (nothing is written to it)', threw === null, threw);
  build(S); RV.reportView(build(S));
  ok('read-only: the plan is byte-for-byte the same afterwards: no phase move, no hold released, no session started', JSON.stringify(S) === before);
  RP.reportTick(S, { now: at('2027-01-04T09:00'), zone: DXB });
  const after = JSON.parse(JSON.stringify(S)); delete after.rehabReports;
  ok('read-only: making the due reports writes only the private index', JSON.stringify(after) === before && !!S.rehabReports.records);
  ok('read-only: a stopped session and the hold are reported, and the hold stays on', build(S).episodes[0].domains.plan.sessions.stopped === 1 && build(S).episodes[0].domains.clinical.paused?.day === '2027-01-03' && !!S.rehab.active.paused);
  const code = ['js/rehab-period.js', 'js/rehab-period-view.js', 'js/rehab-period-ui.js'].map(src).join('\n').replace(/\/\/.*$/gm, '');
  ok('read-only: the report code never assigns a phase, a hold, a dose, a restriction or a check-in', !/\.(phase|phaseStartedAt|paused|doseLevel|restrictions|signOffs|lastReassessAt|endedAt|discharge)\s*=[^=]/.test(code) && !/\.(checkins|tests|notes|psfs)\.(push|splice|pop|shift)\(/.test(code));
  const ui = src('js/rehab-period-ui.js'), app = src('js/app.js');
  ok('read-only: the one button back to training asks today\'s safety check first (rehabStopGuard, which asks DEC.mayDo)', /blocked = !!host\.mayOpenPlan\?\.\(\)/.test(ui) && /mayOpenPlan: \(\) => rehabStopGuard\(\)/.test(app) && /function rehabStopGuard\(\)[\s\S]{0,900}DEC\.mayDo\('start-rehab'\)/.test(app) && !/start-rehab|startSession|openCheckin/.test(ui));
  // 27 Dec 2026 (safety brief, phase 3): js/evidence.js, the app's own session rule, joins the list.
  ok('no language model: the report code imports only the app\'s own rule and data files', (code.match(/from '\.\/[a-z-]+\.js'/g) || []).every(i => /(rehab|rehab-adherence|rehab-remind|rom|assess|rehab-period|rehab-period-view|launch-flags|evidence)\.js/.test(i)) && !/assistant|fetch\(|XMLHttpRequest|openai|anthropic|claude/i.test(code));
}

/* ---- The one reminder ---- */
{ const S = S1(), now = at('2027-01-05T12:00');
  ok('reminder: none without the member\'s own opt-in', RP.weeklyReminder(S, { now, zone: DXB }) === null && RP.weeklyReminder({ ...S, prefs: {} }, { now, zone: DXB }) === null);
  const r = RP.weeklyReminder({ ...S, prefs: { rehabReportNote: true } }, { now, zone: DXB });
  eq('reminder: opted in, it is one generic line at 09:00 next Monday in the reporting zone', [r.title, r.body, r.at, r.key], ['Your weekly report is ready.', 'Open the app to read it.', at('2027-01-11T09:00'), 'rehab-week:2027-01-04']);
  ok('reminder: no health detail in it', !/knee|pain|rehab|injur|session|phase|\d/i.test(r.title + r.body));
  ok('reminder: none with notifications off, none on top of the general weekly reminder, none with no open programme', RP.weeklyReminder({ ...S, prefs: { rehabReportNote: true } }, { now, zone: DXB, off: true }) === null && RP.weeklyReminder({ ...S, prefs: { rehabReportNote: true } }, { now, zone: DXB, general: true }) === null && RP.weeklyReminder({ rehab: { active: null, history: [S.rehab.active] }, prefs: { rehabReportNote: true } }, { now, zone: DXB }) === null);
  const store = RP.storeOf(S);
  eq('reminder: claimed once per week, never repeated on a second open', [RP.claimReminder(store, r), RP.claimReminder(store, r), RP.claimReminder(store, RP.weeklyReminder({ ...S, prefs: { rehabReportNote: true } }, { now: at('2027-01-06T08:00'), zone: DXB }))], [true, false, false]);
  const app = src('js/app.js');
  ok('reminder: the app uses the one existing weekly notification id, cancelled first, so two can never be pending', /await LN\.cancel\(\{ notifications: \[\{ id: WEEK_NOTE_ID \}\] \}\);[\s\S]{0,1600}RRUI\.reminder\(\{ off: notifyLevel\(S\) === 'off' \|\| motivate\.optionalHeld\(S\) \}\)[\s\S]{0,300}id: WEEK_NOTE_ID, title: rr\.title, body: rr\.body/.test(app));
  ok('reminder: nothing in the report code claims a background job or a push that ran', !/background job ran|was sent to you|we sent|pushed to/i.test(src('js/rehab-period-view.js') + src('js/rehab-period-ui.js')) && /Made on this phone on \{\}, when the app was opened\./.test(src('js/rehab-period-view.js')));
}

/* ---- Privacy: nothing reaches a coach, a general sync, a share card or another account ---- */
{ const S = S1(); S.sessions = []; S.rehab.active.share = { on: true };
  const now = at('2027-01-04T09:00'), secret = ['kneeCheck', 'Knee pain', 'Walking downstairs', 'ep:', 'rehabReports', 'sourceRevision', 'painLimit'];
  const r = weekReport(S, at('2026-12-28T00:00'), { now });
  eq('privacy: the weekly review\'s own rehab line now counts sessions, not check-ins', [r.rehab.sessions, r.rehab.checkins, r.rehab.pain, r.rehab.before, r.rehab.range], [2, 2, 2.5, null, { n: 2, min: 2, max: 3, mean: 2.5 }]);
  const snap = snapshot(r), sent = coachWeek({ ...snap, rehab: r.rehab, private: { rehab: build(S) }, pain: 3, episode: 'ep:1', limits: ['x'], stress: 2, calm: 1 });
  ok('privacy: the saved weekly snapshot (the coach\'s copy) has no rehab in it', !('rehab' in snap) && !secret.some(k => JSON.stringify(snap).includes(k)));
  ok('privacy: the coach copy is a positive allowlist, so an unknown field cannot leave', Object.keys(sent).every(k => COACH_WEEK_KEYS.includes(k)) && !('rehab' in sent) && !('private' in sent) && !('pain' in sent) && !('episode' in sent) && !('limits' in sent) && !('stress' in sent) && !('calm' in sent) && sent.week === snap.week && sent.days === snap.days, Object.keys(sent));
  eq('privacy: the allowlist is exactly the weekly snapshot minus stress and calm', [...COACH_WEEK_KEYS].sort(), Object.keys(snap).filter(k => k !== 'stress' && k !== 'calm').sort());
  ok('privacy: functional limits go to a coach only as fixed codes, only with the member\'s share on, and the switch ships on', LAUNCH_FLAGS.rehabLimitsToCoach === true && coachLimits(S, { flag: false }).length === 0 && coachLimits({ rehab: { active: { ...S.rehab.active, paused: { at: 1 }, share: { on: false } } } }, { flag: true }).length === 0
    && JSON.stringify(coachLimits({ rehab: { active: { ...S.rehab.active, paused: { at: 1, reason: 'Left knee: sharp pain' }, share: { on: true } } } }, { flag: true })) === '["exercise-on-hold"]' && COACH_LIMIT_CODES.every(c => /^[a-z-]+$/.test(c)));
  const month = BR.buildReport(S, { now: at('2026-12-31T20:00'), month: '2026-12' });
  const chapter = RP.buildRehabPeriod(S, { cadence: 'month', zone: DXB, asOf: at('2026-12-31T20:00'), start: '2026-12' });
  RP.attachPrivateRehabChapter(month, chapter);
  const kept = BR.saveReport(S, month), toCoach = coachReport(month), synced = JSON.stringify(brainForSync(S, { now: at('2026-12-31T20:00') }) ?? null), card = BR.shareCard(month, { areas: ['training', 'rehab', 'recovery'] });
  ok('privacy: the chapter sits under report.private and never in features or lines', month.private.rehab === chapter && !JSON.stringify(month.features).includes('ep:') && !month.lines.some(l => /ep:|kneeCheck/.test(l)));
  ok('privacy: the saved monthly copy, the coach\'s monthly copy, the brain sync and the share card carry no chapter and no rehab', !('private' in kept) && !secret.some(k => JSON.stringify(S.dayBrain.reports).includes(k)) && !('private' in toCoach) && !toCoach.features.some(f => f.id === 'rehab') && !toCoach.lines.some(l => /rehab|pain/i.test(l)) && !secret.some(k => synced.includes(k)) && !/rehab|pain|knee/i.test(card.lines.join(' ')), { kept: Object.keys(kept), toCoach });
  const f = month.features.find(x => x.id === 'rehab');
  ok('privacy and counts: the monthly card shows sessions (1 in December), check-ins apart, and recorded pain only', f && f.metrics.find(m => m.label === 'Rehab sessions').value === 1 && f.metrics.find(m => m.label === 'Rehab check-ins').value === 1 && f.metrics.find(m => m.label === 'Highest pain during exercise').value === 2, f?.metrics);
  const noPain = BR.buildReport(state(knee({ checkins: [ck('2026-12-10T18:00', null, null, null, { symptomOnly: true })] })), { now: at('2026-12-31T20:00'), month: '2026-12' }).features.find(x => x.id === 'rehab');
  ok('counts: a month with a check-in and no pain answer shows no pain figure and no session (it used to show 0/10 and 1 session)', !!noPain && !noPain.metrics.some(m => /pain/i.test(m.label)) && !noPain.metrics.some(m => m.label === 'Rehab sessions') && noPain.metrics.find(m => m.label === 'Rehab check-ins').value === 1, noPain?.metrics);
  const sync = src('js/sync.js'), bt = src('js/brain-today.js');
  ok('privacy: no sync, coach, community or push code reads the private report store', ![sync, bt, src('js/report.js'), src('js/brain-report.js'), src('js/leaderboard.js'), src('js/rehab-share.js')].some(c => /rehabReports|report\.private|\.private\.rehab|rehab-period-view|rehab-period-ui/.test(c)) && !/updateMe|upsert|fetch\(|cloud\./.test(src('js/rehab-period.js') + src('js/rehab-period-view.js') + src('js/rehab-period-ui.js')));
  // Two accounts on one phone.
  const A = S1(); RP.reportTick(A, { now, zone: DXB, member: 'user-a' });
  ok('privacy: one account\'s reports are never listed for another on the same phone', RP.listRecords(A.rehabReports, 'user-a', 'week').length > 0 && RP.listRecords(A.rehabReports, 'user-b', 'week').length === 0 && RP.listRecords(A.rehabReports, 'local', 'week').length === 0);
  const forB = RP.buildRehabPeriod(A, { zone: DXB, asOf: now, member: 'user-b', events: RP.eventsFromState(A, { zone: DXB, member: 'user-a' }) });
  eq('privacy: events that belong to another member are never counted', [forB.totals.sessions, forB.totals.checkins, forB.episodes[0].left.scope > 0], [0, 0, true]);
  // The private copy.
  const v = RV.reportView(build(S)), def = RV.exportText(v), full = RV.exportText(v, { sections: RP.DOMAINS, recipient: 'Physio Example (fictional)' });
  ok('export: clinical status, safety and connected factors are left out unless the member ticks them', !/-- Clinical status --|-- Safety and decisions --|-- Connected factors --/.test(def) && /-- Goal and daily function --/.test(def) && /-- Clinical status --/.test(full) && /Prepared by the member for: Physio Example \(fictional\)/.test(full) && !/Prepared by/.test(def));
  ok('export: the member can leave an injury or the summary out, and the file name gives nothing away', !/Left knee/.test(RV.exportText(v, { episodes: [] })) && !/What changed/.test(RV.exportText(v, { summary: false })) && RV.exportName(v) === 'recovery-report-week-2026-12-28.txt' && !/knee|rehab|injur/i.test(RV.exportName(v)));
  const ui = src('js/rehab-period-ui.js');
  ok('export: saving needs the tick-box every time, shows a preview first, and nothing is emailed', /if \(!shown \|\| !\$\('#rrOk'\)\?\.checked\) return;/.test(ui) && /id="rrSave" data-rr="save" disabled/.test(ui) && /id="rrPreview"/.test(ui) && /id="rrExportPeriod"/.test(ui) && !/mailto:|navigator\.share|sendBeacon/.test(ui));
  ok('switches: reports ship on (read-only) and can be turned off; the outward limit codes ship on (26 Dec 2026, QK)', LAUNCH_FLAGS.rehabReports === true && LAUNCH_FLAGS.rehabLimitsToCoach === true && /if \(!host \|\| !on\(\)\) return none;/.test(ui) && /if \(!on\(\) \|\| !hasAny\(S\)\) return '';/.test(ui));
}

console.log(`\n${fail ? fail + ' FAILED' : 'ALL PASS'} (${pass + fail})`); process.exit(fail ? 1 : 0);
