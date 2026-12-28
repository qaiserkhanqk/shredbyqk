// "Review my body": Shred's records → the review's inputs (js/twin/records.js) and the journeys the brief lists
// (first use, dropout, restart, goal reached, injury, two workouts a day, duplicate sync, time zones, missing data,
// unit conversions, account switch). Synthetic people only; nothing here is an observed outcome.
// Run: TZ=Asia/Dubai node tests/twin-records.test.mjs
import { subjectOf, observationsFrom, sessionsFrom, reportFor, savedOrSummary, lapse, sleepMethod, GROUP_OF } from '../js/twin/records.js';
import { snapshot, trend, compare, muscle, review, month, results } from '../js/twin/core.js';
import { connect } from '../js/twin/bridge.js';
import { attach } from '../js/twin/host.js';
import { readResult } from '../js/bloods.js';
import { summaryLines } from '../js/brain-report.js';
import { bodyReviewOn, readProtoFlags, PROTO_KEY } from '../js/proto-flags.js';
import { LIB } from '../js/library.js';
let n = 0, f = 0; const ok = (m, c, d = '') => { n++; if (!c) { f++; console.log('FAIL', m, d === '' ? '' : JSON.stringify(d).slice(0, 500)); } else console.log('ok  ', m); };
// 22 Dec 2026: T() is on the machine's own clock (was fixed at Dubai time, UTC+4). The review groups workouts, moods
// and timer minutes by the phone's own day (the rule J6 checks), so the records must sit on the days named here on
// whatever machine runs this. Fixed at Dubai time, 20:00 on the 17th was the 18th at UTC+14 and 07:00 was still the
// 16th in Los Angeles, so O4, W1 and W2 failed there. J6b still checks the Dubai and Karachi wall clocks explicitly.
const T = (k, h = 12) => new Date(`${k}T00:00:00`).getTime() + h * 3600e3;
const DAY = '2026-12-18', NOW = T(DAY, 15);
const add = (k, nd) => new Date(Date.parse(k) + nd * 864e5).toISOString().slice(0, 10);
const mem = (o = {}) => ({ getItem: k => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; } });
const view = (S, persona = null) => { const subject = subjectOf(S, persona); return snapshot({ subject, day: DAY, consent: true, rows: observationsFrom(S, { subject, day: DAY, now: NOW }), sessions: sessionsFrom(S, { subject, day: DAY, lib: LIB }) }); };

/* ---- 1. Gate ---- */
{
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app") and confirmed the Atlas licences. Was: off by default / unverified.
  ok('G1 on by default, and switchable off on a phone', readProtoFlags(mem()).bodyReview === true && bodyReviewOn({}, mem()) === true && bodyReviewOn({}, mem({ [PROTO_KEY]: JSON.stringify({ bodyReview: false }) })) === false);
  const on = mem({ [PROTO_KEY]: JSON.stringify({ bodyReview: true }) });
  ok('G2 on when this phone switched it on', bodyReviewOn({ profile: {} }, on) === true);
  ok('G3 never for a known under-18 (age or age band)', bodyReviewOn({ profile: { age: 16 } }, on) === false && bodyReviewOn({ profile: { ageBand: 'under18' } }, on) === false);
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app") and confirmed the Atlas licences. Was: off by default / unverified.
  // 19 Dec 2026 (final brief §3): listeningPractice now defaults OFF, so "no other flag off" is checked against each flag's
  // own default instead of assuming every default is on. Same intent: switching bodyReview off changes nothing else.
  { const base = readProtoFlags(mem({})), off = readProtoFlags(mem({ [PROTO_KEY]: JSON.stringify({ bodyReview: false }) }));
    ok('G4 switching it off turns no other prototype off', Object.entries(off).filter(([k, v]) => k !== 'bodyReview' && v !== base[k]).length === 0); }
}

/* ---- 2. Subject: opaque, per person ---- */
{
  const a = subjectOf({ ownerUid: 'user-123@example.com' }), b = subjectOf({ ownerUid: 'user-456' });
  ok('P1 subject is opaque: never the account id or an email', /^u-[0-9a-z]+$/.test(a) && !a.includes('user') && !a.includes('@'), a);
  ok('P2 two accounts, two subjects; no account is "local"; owner preview has its own', a !== b && subjectOf({}) === 'local' && subjectOf({ ownerUid: 'x' }, 'ayesha') === 'p-ayesha');
  // Records belong to the subject they were built for: another subject's rows are dropped by the review.
  const S = { food: { steps: { [add(DAY, -1)]: 5000 } } };
  const rows = observationsFrom(S, { subject: 'u-1', day: DAY, now: NOW });
  ok('P3 rows built for one person are refused for another (account switch mid-load)', snapshot({ subject: 'u-2', day: DAY, consent: true, rows }).rows.length === 0 && snapshot({ subject: 'u-1', day: DAY, consent: true, rows }).rows.length === 1);
}

/* ---- 3. Observations: missing is not zero; partial days; units; sources ---- */
{
  const S = { food: { steps: { [DAY]: 3000, [add(DAY, -1)]: 8000, [add(DAY, -2)]: '', [add(DAY, -3)]: null, [add(DAY, -4)]: 0, [add(DAY, 2)]: 9000 } } };
  const s = view(S), steps = s.rows.filter(r => r.key === 'steps');
  ok('O1 steps: today (still counting) left out; blank and null are not 0; a real 0 kept; future refused', steps.length === 2 && steps.map(r => r.value).join() === '0,8000', steps);
  const res = readResult({ id: 'hba1c', value: '42', unit: 'mmol/mol', at: T('2026-06-01') }).entry, res2 = readResult({ id: 'hba1c', value: '5.4', unit: '%', at: T('2026-11-01') }).entry;
  const S2 = { longevity: { bloods: [res, res2, { id: 'hba1c', si: 99, unit: '%', at: T('2026-11-02') }, { id: 'ldl', si: 3, unit: 'mmol/L', at: T('2026-11-03') }] } };
  const r = results(view(S2), 'a1c');
  ok('O2 HbA1c: mmol/mol converted to % by js/bloods.js; an implausible stored value refused; other markers not mixed in', r.length === 2 && Math.abs(r[0].value - 6.0) < 0.05 && r[1].value === 5.4 && r[1].change < 0, r);
  const S3 = { fitage: [{ at: T('2026-10-01'), vo2: 38.5, fitnessAge: 40, age: 41, sex: 'male', restingHr: 60 }] };
  const v3 = view(S3).rows;
  ok('O3 fitness-age VO₂ max is an estimate, never a lab VO₂ max', v3.every(x => x.key !== 'vo2lab') && (v3.length === 0 || (v3[0].key === 'vo2est' && v3[0].source === 'estimate')), v3);
  const S4 = { scans: [{ at: T('2026-11-01'), waistCm: 88.4 }, { at: T('2026-12-10'), waistCm: '' }, { at: T('2026-12-12'), waistCm: 86 }], moodLog: [{ at: T('2026-12-17', 9), mood: 4 }, { at: T('2026-12-17', 20), mood: 2 }, { at: T('2026-12-16'), mood: 7 }],
    health: { data: { daily: { resting_hr: { '2026-12-17': { value: 58 }, '2026-12-16': { value: null } } } } }, workouts: [{ day: '2026-12-17', minutes: 52 }, { day: '2026-12-16', minutes: 0 }] };
  const k = view(S4).rows.map(x => `${x.key}:${x.day}:${x.value}:${x.source}`).sort();
  ok('O4 waist (tape, blank skipped), mood (later check-in wins, 7 refused), pulse (null skipped), training time (0 skipped)',
    JSON.stringify(k) === JSON.stringify(['load:2026-12-17:52:device', 'mood:2026-12-17:2:manual', 'pulse:2026-12-17:58:device', 'waist:2026-11-01:88.4:manual', 'waist:2026-12-12:86:manual']), k);
  ok('O5 sleep method keys are opaque and stable per input kind', sleepMethod(DAY, 'recorded') === 'sleep-wearable' && sleepMethod(DAY, 'reported') === 'sleep-checkin' && sleepMethod(DAY, null) === null);
  ok('O6 an empty phone gives an empty review, not zeros', view({}).rows.length === 0 && view({}).sessions.length === 0);
}

/* ---- 4. Workouts ---- */
const set = (at, ex, extra = {}) => ({ at, ex, reps: 8, kg: 40, ...extra });
{
  const S = { sessions: [
    set(T('2026-12-17', 7), 'squat', { workoutId: 'w-a' }), set(T('2026-12-17', 7.2), 'squat', { workoutId: 'w-a', type: 'W' }), set(T('2026-12-17', 7.3), 'benchPress', { workoutId: 'w-a' }),
    set(T('2026-12-17', 18), 'deadlift', { workoutId: 'w-b' }),
    set(T('2026-12-16', 9), 'squat', { demo: true, workoutId: 'w-demo' }), set(T('2026-12-15', 9), 'squat', { workoutId: 'w-del', deleted: true }), set(T('2026-12-14', 9), 'squat', { workoutId: 'w-zero', reps: 0 }),
    set(T('2026-11-20', 9), 'squat'), set(T('2026-11-20', 10), 'benchPress'),
  ], workouts: [{ day: '2026-12-17', minutes: 70 }, { day: '2026-11-20', minutes: 45 }], jointFlags: [{ ex: 'deadlift', area: 'lowBack', at: T('2026-12-17', 19) }],
  workoutContext: { 'w-a': { effort: 7, feel: 'sore', surface: null, shoe: null, sport: 'gym' } } };
  const ss = sessionsFrom(S, { subject: 's', day: DAY, lib: LIB });
  ok('W1 two workouts on one day stay two; demo, deleted and empty sets are not workouts; old sets grouped by day', ss.length === 3 && ss.map(x => x.id).join() === 'd-2026-11-20,w-a,w-b', ss.map(x => x.id));
  const a = ss.find(x => x.id === 'w-a'), b = ss.find(x => x.id === 'w-b'), old = ss.find(x => x.id === 'd-2026-11-20');
  ok('W2 the day\'s timer minutes are not split or copied when two workouts share the day', a.minutes === null && b.minutes === null && old.minutes === 45, [a.minutes, b.minutes, old.minutes]);
  ok('W3 effort and feel only from the optional details; pain only from the joint-pain path (wins over "sore")', a.effort === 7 && a.feel === 'sore' && b.feel === 'pain' && b.effort === null, [a, b]);
  ok('W4 muscle groups from the exercise library (squat → Quads/Glutes; bench → Chest/Arms…)', a.groups.includes('Quads') && a.groups.includes('Chest'), a.groups);
  const s = view(S);
  const dg = b.groups[0];
  ok('W5 pain logged this week: the review says so first, and the deadlift\'s muscles carry the pain note', /^Pain/.test(review(s)) && !!dg && muscle(s, dg).note.startsWith('Pain'), [review(s), dg && muscle(s, dg)]);
  ok('W6 month count matches the training log (2 completed workouts in December)', month(s).sessions === 2, month(s));
  ok('W7 library groups map covers every library muscle except Full body', Object.keys(GROUP_OF).length === 11);
}

/* ---- 5. Journeys (synthetic) ---- */
{
  // Dropout and restart: last workout 30 days ago → no small win yet; after returning, the win shows.
  const ses = d => ({ day: d });
  const away = lapse([ses('2026-11-10'), ses('2026-11-18')], DAY);
  ok('J1 dropout: 30 days since the last workout, no "you are back" yet', away.since === 30 && away.returnedAfter === null, away);
  const back = lapse([ses('2026-11-10'), ses('2026-11-18'), ses('2026-12-16')], DAY);
  ok('J2 restart: back after 28 days counts as a small win', back.returnedAfter === 28 && back.since === 2, back);
  ok('J3 first use: no workouts at all', lapse([], DAY).since === null);
  // Report: the saved monthly report's own lines, this month only, private.
  const S = { dayBrain: { reports: { '2026-12': { lines: ['You trained 9 times.', 'What improved', '• Squat 5 kg up'] }, '2026-11': { lines: ['Old'] } } } };
  const rep = reportFor(S, DAY);
  const m = connect({ enabled: true, consent: true, subject: 's', day: DAY, observations: [], sessions: [], report: rep, summaryLines: savedOrSummary(summaryLines) });
  ok('J4 monthly report: the same lines the report shows, this month only (no second report)', m.lines.length === 3 && m.lines[0] === 'You trained 9 times.', m.lines);
  ok('J5 no report this month: no lines, nothing invented', reportFor({ dayBrain: { reports: { '2026-11': { lines: ['x'] } } } }, DAY) === null);
  // Time zones: a set at 23:30 local time on 17 Dec is 17 Dec, not the UTC date.
  // 19 Dec 2026 (follow-up Phase 8): fixture fix, not a behaviour change. The set was built at 23:30 *Dubai* (T() is
  // UTC+4), which is 00:30 on 18 Dec for a phone in Karachi, so the case failed there although the rule (personal
  // history uses the member's own local day) held. It now builds 23:30 on the running phone's own clock, and checks
  // the Dubai and Karachi wall clocks explicitly. Was: T('2026-12-17', 23.5) only, Dubai-only.
  const local = new Date(2026, 11, 17, 23, 30).getTime();
  const late = sessionsFrom({ sessions: [set(local, 'squat', { workoutId: 'w-late' })] }, { subject: 's', day: DAY, lib: LIB });
  ok('J6 time zone: a late-evening workout belongs to the local day', late[0]?.day === '2026-12-17', late);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, at = Date.parse('2026-12-17T19:30:00Z'); // 23:30 Dubai · 00:30 Karachi
  const here = sessionsFrom({ sessions: [set(at, 'squat', { workoutId: 'w-z' })] }, { subject: 's', day: DAY, lib: LIB })[0]?.day;
  ok('J6b the same instant is 17 Dec on a Dubai phone and 18 Dec on a Karachi phone', zone === 'Asia/Dubai' ? here === '2026-12-17' : zone === 'Asia/Karachi' ? here === '2026-12-18' : true, { zone, here });
  // Travel: the workout keeps the day it was frozen to at start (js/worklog.js workoutStamp workoutDay).
  const trav = sessionsFrom({ sessions: [set(T('2026-12-17', 23.5), 'squat', { workoutId: 'w-t', workoutDay: '2026-12-16' })] }, { subject: 's', day: DAY, lib: LIB });
  ok('J7 travel: the workout\'s own start day wins over the phone\'s current zone', trav[0]?.day === '2026-12-16');
  // Consent withdrawn or switch off while open: the next action does nothing.
  let current = true, acted = 0, got = null;
  attach(null, { enabled: true, consent: true, subject: 's', day: DAY, isCurrent: () => current, openReview: () => acted++ }, {}, (_, __, o) => { got = o; return () => {}; });
  got.onAction(); current = false; got.onAction();
  ok('J8 consent withdrawn mid-view: later actions are refused', acted === 1);
  // Goal reached → the choices use js/goalrecord.js NEXT (maintain, new goal, fewer check-ins, pause, finish).
  const { NEXT } = await import('../js/goalrecord.js');
  ok('J9 goal reached: keep, new, less, pause and finish are all offered (no guilt wording)', NEXT.map(x => x.id).join() === 'keep,new,less,pause,finish' && !NEXT.some(x => /fail|lazy|quit/i.test(x.label)));
  // 28-day comparison on a realistic month with gaps.
  const steps = {}; for (let i = 1; i <= 56; i++) if (i % 4) steps[add(DAY, -i)] = 6000 + (i <= 28 ? 1000 : 0);
  const c = compare(view({ food: { steps } }), 'steps', 28);
  ok('J10 gaps lower coverage but the 28-day comparison still shows when 20+ days are logged', c.delta === 1000 && c.now.count === 21, c);
}

console.log(f ? `twin-records: ${f} FAILED of ${n}` : `twin-records: all ${n} pass`); if (f) process.exit(1);
