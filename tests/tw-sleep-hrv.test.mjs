// Twin brief, requirement 15 (25 Dec 2026): sleep, HRV and cognition.
//   • one circular clock calculation (js/health.js clockSpread) shared by Sleep, the month report and the day signals
//   • the regularity label is the less steady of bed and wake time
//   • HRV is one metric from one source: SDNN, RMSSD, camera pulse and different devices are never blended
//   • habit scores and practice results are labelled as that, not as measured brain function
// Synthetic records only. Runs the same in TZ=Asia/Dubai and TZ=Asia/Karachi (records are built in local time).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as H from '../js/health.js';
import * as Sl from '../js/sleep-core.js';
import * as SI from '../js/sleep-insight.js';
import * as Rep from '../js/brain-report.js';
import { gather } from '../js/brain-signals.js';
import { RULES, test as ruleTest, applies } from '../js/brain-rules.js';
import { dayKey } from '../js/mood.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
const now = new Date(2026, 11, 25, 12).valueOf();
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const recovery = r => Object.fromEntries((r.features.find(f => f.id === 'recovery')?.metrics || []).map(m => [m.label, m]));
const month = S => Rep.buildReport(S, { now, month: '2026-12' });

/* ---------- 1. one clock calculation ---------- */
ok(Sl.clockSpread === H.clockSpread, 'Sleep uses the function in js/health.js, not a copy');
ok(/clockSpread\(wake\)/.test(src('brain-report.js')) && /clockSpread\(mins\)/.test(src('brain-signals.js')), 'the month report and the day signals call it too');
ok(!/getHours\(\)\s*\*\s*60/.test(src('brain-report.js')) && !/getHours\(\)\s*\*\s*60/.test(src('brain-signals.js')) && !/getHours\(\)\s*\*\s*60/.test(src('sleep-core.js')), 'no second reading of a clock time in the three callers');
{ const near = [1435, 5, 1435, 5, 1435, 5, 1435, 5], s = H.clockSpread(near);
  ok(Math.abs(s.sd - 5.345) < 0.01, `eight times at 23:55 and 00:05 spread about 5 minutes (got ${s.sd})`);
  ok(s.mean < 1 || s.mean > 1439, 'their mean is midnight');
  ok(Math.abs(H.clockSpread([420, 480, 540]).sd - 60) < 1e-9, 'positive control: 07:00, 08:00, 09:00 spread 60 minutes');
  eq(H.clockSpread([400]), null, 'one value has no spread');
  eq(H.clockSpread([NaN, undefined, 400]), null, 'missing values are not zero'); }

/* ---------- 2. bed fixed, wake anywhere from 03:00 to 08:00 ---------- */
{ const rows = Array.from({ length: 7 }, (_, i) => ({ h: i % 2 ? 5 : 10, bedMin: 1320, wakeMin: i % 2 ? 180 : 480 })), reg = Sl.regularity(rows);
  eq([reg.bedLabel, reg.wakeLabel, reg.label], ['Very steady', 'Very uneven', 'Very uneven'], 'a fixed bed time with wake times five hours apart is not "Very steady"');
  ok(reg.bedSd === 0 && Math.abs(reg.wakeSd - 160.4) < 0.1, 'the two spreads are still reported separately');
  eq(SI.takeaway({ n: 7, rows, usual: { status: 'learning' }, reg })?.line, 'Your wake time moved around this week. One steady wake time is the simplest place to start.', 'the one-line takeaway names the wake time');
  const steady = Sl.regularity(rows.map(r => ({ ...r, wakeMin: 420 })));
  eq([steady.bedLabel, steady.wakeLabel, steady.label], ['Very steady', 'Very steady', 'Very steady'], 'positive control: both fixed is "Very steady"');
  const bedMoves = Sl.regularity(rows.map((r, i) => ({ ...r, wakeMin: 420, bedMin: i % 2 ? 1260 : 1400 })));
  eq([bedMoves.bedLabel, bedMoves.wakeLabel, bedMoves.label], ['Uneven', 'Very steady', 'Uneven'], 'an uneven bed time still shows (about 75 minutes of spread)');
  eq(Sl.regularity(rows.slice(0, 3)).status, 'few', 'three nights are too few for any label'); }

/* ---------- 3. a shift worker waking either side of midnight: Sleep, the month report and the day signals agree ---------- */
const nights = {}, hrv_rmssd = {};
for (let i = 0; i < 8; i++) {
  const end = new Date(2026, 11, 1 + 3 * i, i % 2 ? 23 : 0, i % 2 ? 55 : 5).valueOf(), k = dayKey(end);
  nights[k] = { start: end - 8 * 3600000, end, asleepMin: 480, source: 'mock' };
  hrv_rmssd[k] = { value: 44, source: 'mock', sourceName: 'mock watch' };
}
const S = { profile: { age: 28 }, health: { data: { nights, nightly: { hrv_sdnn: {}, hrv_rmssd } } } };
{ const core = Sl.regularity(Sl.nights(S, { now, days: 26 })).wakeSd, rep = month(S), m = recovery(rep);
  ok(Math.abs(core - 5.345) < 0.01, `Sleep: about 5 minutes (got ${core})`);
  eq(m['Wake-time spread']?.value, 5, 'month report: 5 minutes, not 764');
  ok(!rep.summary.next.some(l => /Wake time varied/.test(l)), 'no "keep the same wake time" advice for a five-minute spread');
  // positive control: wake times really two hours apart do bring the advice
  const wide = structuredClone(S); Object.values(wide.health.data.nights).forEach((x, i) => { x.end += (i % 2 ? -1 : 1) * 3600000; });
  const w = month(wide);
  ok(recovery(w)['Wake-time spread'].value > 60 && w.summary.next.some(l => /Wake time varied by about \d+ minutes/.test(l)), 'positive control: a real two-hour spread is reported and advised on'); }
{ // the day signals: 14 nights ending yesterday, alternating 23:55 and 00:05
  const ns = {}; for (let i = 1; i <= 10; i++) { const end = new Date(2026, 11, 25 - i, i % 2 ? 23 : 0, i % 2 ? 55 : 5).valueOf(); ns[dayKey(new Date(2026, 11, 25 - i, 12).valueOf())] = { start: end - 8 * 3600000, end, asleepMin: 480, source: 'mock' }; }
  const g = gather({ profile: { age: 28 }, health: { data: { nights: ns, nightly: {} } } }, { now });
  ok(g.signals.wakeSpread && g.signals.wakeSpread.value <= 6, `day signals: about 5 minutes (got ${g.signals.wakeSpread?.value})`);
  ok(!g.ctx.shift, 'a five-minute spread is not read as shift work');
  const wake = RULES.find(r => r.id === 'habits.wake-time');
  ok(!(applies(wake, g.ctx, g.signals) && ruleTest(wake.when, g.signals, g.ctx)), 'the "wake time moves around a lot" card does not fire'); }

/* ---------- 4. HRV: one metric, one source ---------- */
{ const h = Sl.heartTrend(S, { now }).hrv, m = recovery(month(S));
  eq([h?.type, h?.n, h?.last?.value], ['hrv_rmssd', 8, 44], 'Sleep: an empty SDNN object does not hide eight RMSSD nights');
  eq(m['Average HRV (RMSSD), mock watch']?.value, 44, 'month report: the same, with the metric and the source in the label');
  const noKey = structuredClone(S); delete noKey.health.data.nightly.hrv_sdnn;
  eq(recovery(month(noKey))['Average HRV (RMSSD), mock watch']?.value, 44, 'the same with the SDNN key absent');
  // SDNN and RMSSD present together: the metric with more valid nights is used alone
  const both = structuredClone(S); both.health.data.nightly.hrv_sdnn = Object.fromEntries(Object.keys(hrv_rmssd).slice(0, 6).map(k => [k, { value: 90, source: 'w2', sourceName: 'other watch' }]));
  const mb = recovery(month(both));
  eq(mb['Average HRV (RMSSD), mock watch']?.value, 44, 'SDNN 90 and RMSSD 44 are never averaged together (it would read 64)');
  ok(!Object.keys(mb).some(k => /SDNN/.test(k)), 'the other metric is not shown as if it were the same line');
  // two devices reporting the same metric: the device with more nights, alone
  const two = structuredClone(S); const ks = Object.keys(hrv_rmssd); ks.slice(0, 3).forEach(k => { two.health.data.nightly.hrv_rmssd[k] = { value: 120, source: 'ring', sourceName: 'mock ring' }; });
  eq(recovery(month(two))['Average HRV (RMSSD), mock watch']?.value, 44, 'a second device is not blended in (five watch nights at 44)');
  eq(H.hrvSeries(two.health.data.nightly).others, ['mock ring'], 'and is named as left out');
  // camera pulse is its own line and never enters the night figure
  const cam = structuredClone(S); cam.vitals = ks.map(k => ({ kind: 'hrv', rmssd: 150, at: new Date(`${k}T08:00:00`).valueOf() }));
  eq(recovery(month(cam))['Average HRV (RMSSD), mock watch']?.value, 44, 'camera readings of 150 do not move the watch average');
  const t = Sl.heartTrend(cam, { now });
  ok(t.camera && t.camera.name === 'Morning HRV by camera (RMSSD)' && t.hrv.last.value === 44, 'camera HRV is a separate, named series');
  // last month in a different metric is not compared with this month
  const prev = structuredClone(S); prev.health.data.nightly.hrv_sdnn = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`2026-11-${String(2 + 3 * i).padStart(2, '0')}`, { value: 90, source: 'mock', sourceName: 'mock watch' }]));
  const mp = recovery(month(prev))['Average HRV (RMSSD), mock watch'];
  ok(mp?.value === 44 && mp.change === 'new' && !/\d/.test(`${mp.change}${mp.arrow}`), `November SDNN is not the baseline for December RMSSD (got change "${mp?.change}")`);
  // positive control: the same metric from the same source last month IS compared
  const same = structuredClone(S); for (let i = 0; i < 8; i++) same.health.data.nightly.hrv_rmssd[`2026-11-${String(2 + 3 * i).padStart(2, '0')}`] = { value: 40, source: 'mock', sourceName: 'mock watch' };
  ok(/\d/.test(String(recovery(month(same))['Average HRV (RMSSD), mock watch']?.change)), 'positive control: November RMSSD from the same watch is compared');
  // invalid and missing readings are skipped, never counted as zero
  eq(H.hrvSeries({ hrv_sdnn: { '2026-12-01': { value: 0, source: 'a' }, '2026-12-02': { value: 'x', source: 'a' } }, hrv_rmssd: {} }), null, 'no valid reading means no series');
  eq(H.hrvSeries(undefined), null, 'no data means no series');
  ok(recovery(month({ profile: { age: 28 }, health: { data: { nights, nightly: { hrv_sdnn: {}, hrv_rmssd: {} } } } }))['Average sleep'] && !Object.keys(recovery(month({ profile: { age: 28 }, health: { data: { nights, nightly: {} } } }))).some(k => /HRV/.test(k)), 'no HRV line at all without HRV data'); }

/* ---------- 5. habit scores and practice results are labelled as that ---------- */
{ const ui = src('brainui.js'), home = src('homecard.js');
  // 1 Jan 2027: the short Mind page says the same in fewer words; both must say it.
  ok(/Scores habits, not game points, and doesn\\?'t measure how well your brain works\./.test(ui) && /Scores your habits\. It doesn\\?'t measure how well your brain works\./.test(ui), 'the Brain score card says it scores habits and does not measure the brain');
  ok(/Game practice; not a test of brain health/.test(ui), 'a game result is called game practice');
  ok(/None of this diagnoses or treats any condition\./.test(ui), 'the screen says it names no condition');
  ok(/label: `Brain habits, /.test(home), 'the Home tile is read out as "Brain habits"');
  for (const f of ['brainui.js', 'brain.js', 'homecard.js', 'scoreview.js', 'braincheck-ui.js', 'longevity-plan.js']) {
    const lines = src(f).split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l));
    const bad = lines.filter(l => /\b(?:your IQ is|IQ score|brain age|measures? your brain|brain function (?:score|test)|neurological health)\b/i.test(l) && !/cannot|does not|doesn't|do not|never|not a /i.test(l));
    eq(bad, [], `${f} claims no measured brain function, IQ or neurological health`);
  } }

console.log(`tw-sleep-hrv: all ${n} pass`);
