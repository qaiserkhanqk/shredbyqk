// "Review my body" (js/twin/, QK My Body kit, 18 Dec 2026): the kit's own 18 checks, its 100,000-case generated run,
// the host contract against Shred's real modules (not doubles), and the Shred additions. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/twin.test.mjs
// Deliberate differences from the kit's test/core.test.mjs (18 Dec 2026): (a) 'invalid sources…' now also expects a
// skin row to be refused (the field was removed); (b) the kit's attach() test passes its render as the 4th argument,
// unchanged; (c) the replay test uses js/anatomy-4d.js bendSeries itself (the kit's QK_HOST option, always on here).
import { snapshot, shift, trend, environment, pattern, muscle, month, review, scenario, validDay, compare, baseline, results, needed, fields, HISTORY_DAYS } from '../js/twin/core.js';
import { connect, dailyRow } from '../js/twin/bridge.js';
import { attach, sleepRows } from '../js/twin/host.js';
import { sleepByWakeDay, pickSleepSource } from '../js/daily-inputs.js';
import { summaryLines } from '../js/brain-report.js';
import { bendSeries } from '../js/anatomy-4d.js';
import { openFor } from '../js/anatomy-viewer.js';
let n = 0, f = 0; const ok = (m, c, d = '') => { n++; if (!c) { f++; console.log('FAIL', m, d === '' ? '' : JSON.stringify(d).slice(0, 400)); } else console.log('ok  ', m); };
const throws = fn => { try { fn(); return false; } catch { return true; } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const day = '2026-12-18', subject = 'p', base = { day, subject, consent: true };
const row = (i, val, key = 'steps', method = 'a') => dailyRow(subject, shift(day, -i), key, val, 'device', method);
const snap = (rows = [], sessions = []) => snapshot({ ...base, rows, sessions });
const log = { ...base, id: 's', ok: true, sport: 'run', minutes: 40, effort: 4, shoe: 'A', surface: 'road', groups: ['Quads'], feel: 'clear' };
const days = Array.from({ length: 14 }, (_, i) => row(i, i < 7 ? 5000 : 4000));

/* ---- 1. The kit's 18 checks (test/core.test.mjs), on the ported files ---- */
ok('K1 valid calendar dates', shift('2024-03-01', -1) === '2024-02-29' && !validDay('2026-02-30'));
ok('K2 default deny', connect(base) === null && throws(() => snapshot({ ...base, consent: 0 })));
ok('K3 no cross-account or future rows', snap([{ ...row(0, 1), subject: 'x' }, row(-1, 8)]).rows.length === 0);
{ const a = row(0, 2), b = row(0, 3); ok('K4 dedupe and exclude conflicts independent of order', snap([a, a]).rows.length === 1 && [[a, b, a], [b, a, b]].every(x => snap(x).conflicts === 1)); }
ok('K5 zero is meaningful', trend(snap([row(0, 0)]), 'steps').last.value === 0);
ok('K6 invalid sources, units, numbers, unverified lab data and the removed skin field',
  snap([row(0, NaN), row(1, Infinity), row(2, 5, 'a1c'), { ...row(3, 2), unit: 'km' }, { ...row(4, 1), ok: false }, { ...row(5, 80), key: 'skin', unit: '%' }]).rows.length === 0);
ok('K7 comparable windows', trend(snap(days), 'steps').delta === 1000);
ok('K8 separate methods', trend(snap([row(0, 2, 'steps', 'b'), ...days.slice(1)]), 'steps').delta === null);
{ const x = days.flatMap((_, i) => [row(i, i < 7 ? 400 : 500, 'sleep'), row(i, i < 7 ? 2 : 4, 'energy')]); ok('K9 same day pairs only', pattern(snap(days)) === null && eq(pattern(snap(x)).means, [2, 4])); }
ok('K10 tied sleep values suppressed', pattern(snap(days.flatMap((_, i) => [row(i, 420, 'sleep'), row(i, 3, 'energy')]))) === null);
ok('K11 effort dose counted once', muscle(snap([], [log, log]), 'Quads').exposure === 160);
ok('K12 same sport only', eq(environment(snap([], [log, { ...log, id: 'b', day: shift(day, -1), sport: 'swim', shoe: 'B' }, { ...log, id: 'c', day: shift(day, -3), surface: 'sand' }])).changes, ['surface']));
ok('K13 pain takes precedence', /Pain/.test(review(snap([], [{ ...log, feel: 'pain' }]))));
ok('K14 month excludes last month', month(snap([], [log, { ...log, id: 'old', day: '2026-11-30' }])).minutes === 40);
ok('K15 hypothetical totals', scenario(3, 45).fourWeeks === 540 && throws(() => scenario(8, 60)));
{
  const frames = [{ t: 0, a: { kneeL: 38 }, approved: true }, { t: 10, a: { kneeL: 22 } }, { t: 20, a: { kneeL: 45 }, approved: true, hidden: ['kneeL'] }];
  const opts = { ...base, enabled: true, side: 'L', frames, bendSeries };
  ok('K16 replay gaps preserved (real js/anatomy-4d.js bendSeries): unapproved and hidden frames stay blank', eq(connect(opts).replay.map(x => x.v), [38, null, null]), connect(opts).replay);
  ok('K16b out-of-order frames give no replay', eq(connect({ ...opts, frames: [...frames].reverse() }).replay, []));
}
{
  let off = 0, calls = 0; const ac = new AbortController();
  const ctx = { ...base, enabled: true, isCurrent: id => id === subject, reportOwner: 'other', privateReportAllowed: true, report: { month: '2026-12', summary: {} }, signal: ac.signal };
  const render = (_, m) => { calls++; if (m.lines.length) throw Error('leaked'); return () => off++; };
  attach(null, { ...ctx, enabled: false }, {}, render);
  const stop = attach(null, ctx, { summaryLines: () => ['private'] }, render);
  ac.abort(); stop();
  ok('K17 private route blocks a mismatched report owner and disposes once', calls === 1 && off === 1, { calls, off });
}
{
  const nights = { recorded: [{ day, h: 7.5 }, { day: shift(day, -1), h: 8 }] };
  const out = sleepRows(subject, day, nights, () => 'recorded', d => (d === day ? 'watch' : null));
  ok('K18 sleep hours converted once, absent protocol excluded', out.length === 1 && out[0].value === 450);
}

/* ---- 2. The kit's 100,000-case generated run (test/simulate.mjs), same seed and classes ---- */
{
  let seed = 287, passed = 0; const random = k => Math.floor((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296 * k), counts = {};
  const KINDS = ['valid', 'future', 'conflict', 'wrong unit', 'missing', 'nonfinite', 'method change', 'pain', 'denied', 'unapproved'];
  let bad = null;
  for (let i = 0; i < 100000 && !bad; i++) {
    const subj = 's' + i, d = shift('2026-12-18', -random(1500)), value = random(16001);
    const a = dailyRow(subj, d, 'steps', value, 'device', 'a');
    const input = { subject: subj, day: d, consent: true, rows: [a, { ...a, subject: 'foreign' }, a] };
    const mode = i % 10; counts[KINDS[mode]] = (counts[KINDS[mode]] || 0) + 1;
    if (mode === 1) a.day = shift(d, 1);
    if (mode === 2) input.rows.push({ ...a, value: value + 1 });
    if (mode === 3) a.unit = 'm';
    if (mode === 4) a.value = null;
    if (mode === 5) a.value = Infinity;
    if (mode === 6) input.rows.push({ ...a, day: shift(d, -7), protocol: 'b' });
    if (mode === 7) input.sessions = [{ subject: subj, day: d, ok: true, shoe: 'A', surface: 'road', sport: 'run', id: 'x', groups: ['Quads'], effort: 4, minutes: 25, feel: 'pain' }];
    if (mode === 8) { input.consent = false; if (!throws(() => snapshot(input))) bad = [i, 'denied']; passed++; continue; }
    if (mode === 9) a.ok = false;
    const s = snapshot(input), r = trend(s, 'steps');
    const want = [0, 6, 7].includes(mode) ? value : undefined;
    if (r.last?.value !== want || r.delta !== null || (mode === 6 && r.series.length !== 1) || month(s).sessions !== (mode === 7 ? 1 : 0)) bad = [i, KINDS[mode]];
    if (mode === 7 && (!/Pain/.test(review(s)) || muscle(s, 'Quads').exposure !== 100)) bad = [i, 'pain'];
    const dd = random(8), mm = random(121); if (scenario(dd, mm).fourWeeks !== 4 * dd * mm) bad = [i, 'scenario'];
    passed++;
  }
  ok(`S1 kit simulation: ${passed} of 100000 generated cases pass (seed 287, ten classes of 10000)`, !bad && passed === 100000 && Object.values(counts).every(c => c === 10000), { bad, counts });
}

/* ---- 3. Host contract with Shred's own modules ---- */
{
  // Real js/daily-inputs.js: watch nights (by wake day) and typed hours are never added; the larger source wins.
  const T = (k, h) => Date.parse(`${k}T00:00:00Z`) + (h - 4) * 3600e3; // Dubai local
  const nights = {}; for (let b = 1; b <= 10; b++) { const wake = shift(day, -b); nights[shift(wake, -1)] = { asleepMin: 420 + b, start: T(wake, 7) - 7 * 3600e3, end: T(wake, 7), tz: 240 }; }
  const readiness = [1, 2].map(b => ({ at: T(shift(day, -b), 9), sleepH: 5 }));
  const S = { health: { data: { nights } }, readiness };
  const got = sleepByWakeDay(S, { now: T(day, 12) });
  const rows = sleepRows(subject, day, got, pickSleepSource, (d, sel) => (sel === 'recorded' ? 'sleep-wearable' : 'sleep-checkin'));
  ok('H1 real sleepByWakeDay + pickSleepSource: 10 watch nights by wake day, typed hours not added', rows.length === 10 && rows.every(r => r.source === 'device' && r.protocol === 'sleep-wearable') && rows[0].value === 430, rows.slice(0, 2));
  // Real js/brain-report.js summaryLines: at most 12 lines, private only.
  const summary = { line: 'You trained 12 times.', improved: ['a', 'b', 'c', 'd'], wins: ['e', 'f', 'g', 'h'], next: ['i', 'j'], coming: ['k'] };
  const m = connect({ ...base, enabled: true, report: { month: '2026-12', summary }, summaryLines });
  ok('H2 real summaryLines: the month\'s lines, at most 12', m.lines.length > 0 && m.lines.length <= 12 && m.lines[0] === 'You trained 12 times.', m.lines);
  ok('H3 another month\'s report is not shown', connect({ ...base, enabled: true, report: { month: '2026-11', summary }, summaryLines }).lines.length === 0);
  // Real js/anatomy-viewer.js openFor: reference anatomy, never "your scan".
  const ref = connect({ ...base, enabled: true, side: 'R', openFor }).reference;
  ok('H4 real openFor: right knee reference, labelled reference anatomy', ref?.kind === 'reference' && /Right/.test(ref.title) && /not a scan/.test(ref.note), ref);
  // attach(): isCurrent checked before mount and before every action; abort disposes once; aborted signal never mounts.
  const ac = new AbortController(); let who = subject, calls = 0, off = 0, acted = 0, opts = null;
  const render = (_, __, o) => { calls++; opts = o; return () => off++; };
  const ctx = { ...base, enabled: true, isCurrent: id => id === who, signal: ac.signal, openReview: () => acted++ };
  attach(null, ctx, {}, render, { onNav: () => acted++ });
  opts.onAction(); opts.onNav('x'); who = 'someone-else'; opts.onAction(); opts.onNav('x');
  ok('H5 actions run only while the same person is current (account switch mid-view)', acted === 2, acted);
  ac.abort(); ac.abort();
  ok('H6 abort disposes exactly once', calls === 1 && off === 1);
  const dead = new AbortController(); dead.abort();
  ok('H7 an already-aborted load never mounts (no flash of a previous account)', attach(null, { ...ctx, isCurrent: () => true, signal: dead.signal }, {}, () => { calls++; return () => {}; }) && calls === 1);
  ok('H8 isCurrent false at mount: nothing drawn', (attach(null, { ...ctx, isCurrent: () => false }, {}, () => { calls++; return () => {}; }), calls === 1));
  ok('H9 a render error disposes cleanly instead of throwing into the app', typeof attach(null, { ...ctx, signal: undefined, isCurrent: () => true }, {}, () => { throw Error('x'); }) === 'function');
}

/* ---- 4. Shred additions ---- */
{
  // Comparisons: 7/28/90/365 with coverage and plain reasons.
  const daily = Array.from({ length: 400 }, (_, i) => row(i, i < 28 ? 6000 : 5000));
  const s = snap(daily);
  const c28 = compare(s, 'steps', 28);
  ok('A1 28-day comparison: 6000 vs 5000, 28 days each', c28.delta === 1000 && c28.now.count === 28 && c28.before.count === 28, c28);
  ok('A2 365-day comparison uses the year before (history kept 730 days)', compare(s, 'steps', 365).withheld?.includes('The 365 days before'), compare(s, 'steps', 365));
  ok('A3 7-day minimum is the kit\'s 5 days; 28 days needs 20; 90 needs 65', needed('steps', 7) === 5 && needed('steps', 28) === 20 && needed('steps', 90) === 65);
  const gappy = snap(Array.from({ length: 14 }, (_, i) => row(i, 5000)).filter((_, i) => i % 3));
  ok('A4 too few days: withheld with a reason, never a change', compare(gappy, 'steps', 7).delta === null && /of 5 days needed/.test(compare(gappy, 'steps', 7).withheld), compare(gappy, 'steps', 7));
  const old = snap([row(30, 5000), ...Array.from({ length: 14 }, (_, i) => row(i + 20, 5000))]);
  ok('A5 a daily reading older than 14 days is flagged as out of date', compare(old, 'steps', 7).stale === true);
  const w = snap([dailyRow(subject, shift(day, -200), 'waist', 90, 'manual', 'tape'), dailyRow(subject, shift(day, -3), 'waist', 86, 'manual', 'tape'), dailyRow(subject, shift(day, -100), 'waist', 95, 'device', 'scale')]);
  const b = baseline(w, 'waist');
  ok('A6 baseline: first and latest of the same method only, dated; the other method left out and counted', b.first.value === 90 && b.last.value === 86 && b.change === -4 && b.other === 1 && b.days === 197, b);
  const one = baseline(snap([dailyRow(subject, day, 'waist', 90, 'manual', 'tape')]), 'waist');
  ok('A7 one reading: no change claimed', one.count === 1 && one.change === null);
  const lab = snap([dailyRow(subject, shift(day, -300), 'a1c', 5.9, 'lab', 'hba1c-lab'), dailyRow(subject, shift(day, -10), 'a1c', 5.6, 'lab', 'hba1c-lab'), dailyRow(subject, shift(day, -5), 'a1c', 5.5, 'estimate', 'x')]);
  const r = results(lab, 'a1c');
  ok('A8 HbA1c: lab results only, result to result; an estimate is refused', r.length === 2 && r[1].change === -0.3 && r[0].change === null && lab.rows.filter(x => x.key === 'a1c').length === 2, r);
  const vo = snap([dailyRow(subject, day, 'vo2est', 40, 'estimate', 'e'), dailyRow(subject, day, 'vo2lab', 45, 'lab', 'l'), dailyRow(subject, day, 'vo2lab', 41, 'estimate', 'e'), dailyRow(subject, day, 'vo2est', 47, 'lab', 'l')]);
  ok('A9 VO₂ max: estimate and lab kept apart; each refuses the other source', eq(vo.rows.map(x => [x.key, x.value]).sort(), [['vo2est', 40], ['vo2lab', 45]]), vo.rows);
  ok('A10 fields: no skin-quality field exists', !('skin' in fields));
  ok('A11 history window is 730 days', HISTORY_DAYS === 730 && snap([row(729, 1)]).rows.length === 1 && snap([row(730, 1)]).rows.length === 0);
}
{
  // Sessions: the base workout survives missing context; unknown never implies a change or a dose.
  const bare = { ...base, id: 'w1', ok: true, groups: ['Quads'], feel: 'unknown' };
  const s = snap([], [bare, { ...bare, id: 'w2', day: shift(day, -2), sport: 'run', surface: 'road', shoe: 'A', minutes: 30, effort: 6 }, { ...bare, id: 'w3', sport: 'run', surface: 'unknown', shoe: 'B' }]);
  ok('B1 workouts without effort, minutes, sport, surface or shoes still count', s.sessions.length === 3 && month(s).sessions === 3, s.sessions);
  const m = muscle(s, 'Quads');
  ok('B2 dose only where minutes and effort are both known; minutes never summed across groups', m.exposure === 180 && m.dosed === 1 && m.sessions === 3 && m.timed === 1, m);
  const env = environment(snap([], [{ ...bare, id: 'a', day: shift(day, -3), sport: 'run', surface: 'road', shoe: 'A' }, { ...bare, id: 'b', sport: 'run', surface: 'unknown', shoe: 'B' }]));
  ok('B3 unknown surface is not a change; a known shoe change is', eq(env.changes, ['shoe']), env);
  ok('B4 two workouts on one day are two workouts', snap([], [{ ...bare, id: 'x' }, { ...bare, id: 'y' }]).sessions.length === 2);
  ok('B5 the same workout twice (watch and phone) is one; a conflicting copy is withheld', snap([], [bare, bare]).sessions.length === 1 && snap([], [bare, { ...bare, minutes: 20 }]).conflicts === 1);
  ok('B6 nothing logged: trend and muscle answer instead of throwing', trend(snap(), 'steps').last === null && muscle(snap(), 'Quads').note === 'No recent log' && /sleep/.test(review(snap())));
  ok('B7 feel "clear" only when said; missing stays "Check-in missing"', muscle(snap([], [bare]), 'Quads').note === 'Check-in missing' && muscle(snap([], [{ ...bare, feel: 'clear' }]), 'Quads').note === 'No discomfort reported at last log');
}

console.log(f ? `twin: ${f} FAILED of ${n}` : `twin: all ${n} pass`); if (f) process.exit(1);
