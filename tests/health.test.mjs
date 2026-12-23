// Apple Health / Health Connect: normalisation, nightly summaries, the person's own normal, and the effect on
// readiness and training load. Synthetic data only (tests/fixtures/fake-health.mjs). Run: node tests/health.test.mjs
import * as H from '../js/health.js';
import { recommendToday, readiness, withBandSleep } from '../js/load.js';
import { mergeNights, nightTable } from '../js/cycle/wearables.js';
import { fakeHealth, fakePlugin } from './fixtures/fake-health.mjs';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const today = '2026-12-04', now = Date.parse('2026-12-04T08:00:00Z');
const build = o => H.summariseHealth(H.normaliseHealth(fakeHealth({ today, ...o }), { now }).samples);
const sig = o => H.healthSignals(build(o), today);

/* ---- Normalisation ---- */
{
  const src = { name: 'Watch', bundleId: 'w' }, t = Date.parse('2026-12-01T03:00:00Z');
  const raw = [
    { type: 'resting_hr', value: 55, unit: 'bpm', start: t, end: t, tzOffsetMin: 240, source: src },
    { type: 'resting_hr', value: 55, unit: 'bpm', start: t, end: t, tzOffsetMin: 240, source: src },      // exact resend
    { type: 'resting_hr', value: 400, unit: 'bpm', start: t + 1, end: t + 1, tzOffsetMin: 240, source: src }, // impossible
    { type: 'resting_hr', value: 55, unit: 'bpm', start: t + 2, end: t + 2, tzOffsetMin: 7, source: src },    // not a real time zone
    { type: 'hrv_sdnn', value: NaN, unit: 'ms', start: t, end: t, tzOffsetMin: 240, source: src },
    { type: 'hrv_sdnn', value: 40, unit: 's', start: t + 3, end: t + 3, tzOffsetMin: 240, source: src },
    { type: 'skin_temp', value: -0.3, unit: 'degC', tempKind: 'deviation', start: t, end: t + 6 * 3600e3, tzOffsetMin: 240, source: src },
    { type: 'skin_temp', value: 93.2, unit: 'degF', tempKind: 'absolute', start: t, end: t + 6 * 3600e3, tzOffsetMin: 240, source: src },
    { type: 'blood_glucose', value: 5, unit: 'mmol', start: t, end: t, tzOffsetMin: 240, source: src },
    { type: 'resting_hr', value: 55, unit: 'bpm', start: now + 864e5, end: now + 864e5, tzOffsetMin: 240, source: src }, // in the future
    null,
  ];
  const { samples, stats } = H.normaliseHealth(raw, { now });
  check('normalise keeps only checked samples', samples.length === 2, JSON.stringify(stats.rejected));
  check('normalise counts each rejection reason', stats.rejected.duplicate === 1 && stats.rejected.out_of_range === 1 && stats.rejected.tz_invalid === 1 && stats.rejected.invalid === 1 && stats.rejected.unit_unknown === 1 && stats.rejected.deviation_only === 1 && stats.rejected.unknown_type === 2 && stats.rejected.bad_timestamp === 1, JSON.stringify(stats.rejected));
  check('°F skin temperature converted to °C', Math.abs(samples.find(s => s.type === 'skin_temp').value - 34) < 0.01);
}

/* ---- Sleep ---- */
{
  const h = build({ days: 3, sleepH: 7 });
  const n = h.nights['2026-12-03'];
  check('a night is labelled by its evening; pieces with a short wake join into one sleep', !!n && h.nights['2026-12-01'] && !h.nights['2026-12-04']);
  check('asleep minutes leave out the time awake', n && Math.abs(n.asleepMin - 7 * 60) <= 20, n?.asleepMin);
  // Two sources the same night: the longest sleep wins, they are never added together.
  const a = fakeHealth({ today, days: 2, sleepH: 7 }), b = fakeHealth({ today, days: 2, sleepH: 5, source: { name: 'Phone', bundleId: 'p' } });
  const two = H.summariseHealth(H.normaliseHealth([...a, ...b], { now }).samples).nights['2026-12-03'];
  check('two sources: the longer sleep counts, not the sum', two.sourceName === 'Oura' && two.asleepMin < 8 * 60, JSON.stringify(two));
  const miss = build({ days: 10, missing: ['2026-11-30'] });
  check('a missing night stays missing (nothing filled in)', !('2026-11-30' in miss.nights) && !('2026-11-30' in miss.nightly.hrv_sdnn));
  const stray = H.normaliseHealth([...fakeHealth({ today, days: 2 }), { type: 'hrv_sdnn', value: 999 / 10, unit: 'ms', start: Date.parse('2026-12-03T10:00:00Z'), end: Date.parse('2026-12-03T10:01:00Z'), tzOffsetMin: 240, source: { name: 'Oura', bundleId: 'com.ouraring.oura' } }], { now }).samples;
  check('HRV taken outside the night\'s sleep is not used', H.summariseHealth(stray).nightly.hrv_sdnn['2026-12-03'].n === 3);
}

/* ---- Your own normal ---- */
{
  const s = sig({ days: 10 });
  check('under 14 nights: learning your normal, nothing changes', s.learning.length === 2 && !s.lighter && s.lines.some(l => /Learning your normal/.test(l)), JSON.stringify(s.learning));
  const ok = sig({});
  check('a steady person: no reason to go lighter', ok.any && !ok.lighter && ok.rhr.normal && ok.hrv.normal, JSON.stringify({ rhr: ok.rhr, hrv: ok.hrv }));
  const hi = sig({ rhrToday: 64 });
  check('resting HR 9 bpm above normal → go lighter, with the reason in plain words', hi.lighter && hi.rhr.high && /Resting heart rate is \d+ bpm above your usual/.test(hi.reasons[0]), hi.reasons[0]);
  const small = sig({ rhrToday: 58 });
  check('resting HR 3 bpm above normal → no change (under 5 bpm)', !small.lighter, JSON.stringify(small.rhr));
  const low = sig({ hrvLast7Factor: 0.7 });
  check('HRV 30% below normal over the last 7 nights → go lighter', low.lighter && low.hrv.low && /HRV this week/.test(low.reasons.join(' ')), JSON.stringify(low.hrv));
  const one = sig({ hrvLastNightFactor: 0.6 }); // one low night inside an otherwise steady week
  check('the 7-night average is used, not one night', !one.hrv.low);
  // One source at a time: a second source's high resting HR doesn't count against the main source's normal.
  const main = fakeHealth({ today }), other = fakeHealth({ today, days: 5, rhr: 75, source: { name: 'Other watch', bundleId: 'x' } });
  const mixed = H.healthSignals(H.summariseHealth(H.normaliseHealth([...main, ...other], { now }).samples), today);
  check('resting HR normal comes from one source only', mixed.rhr.source === 'Oura' && !mixed.rhr.high, JSON.stringify(mixed.rhr));
  // Apple's SDNN and Google's RMSSD are never compared with each other.
  const both = [...fakeHealth({ today, hrvType: 'hrv_sdnn', hrv: 50 }), ...fakeHealth({ today, days: 8, hrvType: 'hrv_rmssd', hrv: 20, source: { name: 'Pixel', bundleId: 'g' } })];
  const sb = H.healthSignals(H.summariseHealth(H.normaliseHealth(both, { now }).samples), today);
  check('SDNN and RMSSD are kept apart (no false HRV drop)', sb.hrv.type === 'hrv_sdnn' && !sb.hrv.low && sb.hrv.normal > 40, JSON.stringify(sb.hrv));
  const br = sig({});
  check('breathing rate is shown only', br.breathing && br.lines.some(l => /Breathing rate/.test(l)) && !br.reasons.some(r => /Breathing/i.test(r)));
}

/* ---- Readiness and training load ---- */
{
  const good = { sleepQ: 2, fatigue: 2, stress: 2, soreness: 2, sleepH: 8 };
  const noBand = recommendToday({ check: good, now });
  const lighter = recommendToday({ check: good, band: sig({ rhrToday: 64 }), now });
  check('Health off its normal moves a good day to "go lighter"', noBand.level === 'go' && lighter.level === 'adjust' && lighter.reasons.some(r => /Resting heart rate/.test(r)), lighter.level);
  const worst = recommendToday({ check: good, band: { ...sig({ rhrToday: 70, hrvLast7Factor: 0.5 }) }, now });
  check('Health alone never makes it a recovery day', worst.level === 'adjust', worst.level);
  const rough = { sleepQ: 6, fatigue: 7, stress: 6, soreness: 6, sleepH: 5 };
  check('the check-in can still make it a recovery day', recommendToday({ check: rough, band: sig({}), now }).level === 'recover');
  const noCheck = recommendToday({ check: null, band: sig({ rhrToday: 64 }), now });
  check('without a check-in, Health can still say go lighter', noCheck.level === 'adjust');
  const short = sig({ lastNightSleepH: 5 });
  const untyped = { sleepQ: 2, fatigue: 2, stress: 2, soreness: 2 };
  check('band sleep fills in hours slept when not typed (short-sleep rule applies)', readiness(withBandSleep(untyped, short)).score === readiness({ ...untyped, sleepH: 5 }).score, `${short.sleep?.hours}`);
  const rs = recommendToday({ check: untyped, band: short, now });
  check('the reason says where the sleep came from', rs.reasons.some(r => /h of sleep \(from Oura\)/.test(r)), rs.reasons.join(' | '));
  // 20 Dec 2026: QK decision D (pre-launch brief) changed this rule. Before: any typed number won over the band. Now the
  // recorded night is preferred and a typed number wins only as an explicit correction (sleepFix) of that night; the
  // typed figure is kept (sleepTyped), never added. Both halves are asserted, so the old behaviour cannot return unseen.
  check('a routine typed number does not replace the recorded night (decision D)', withBandSleep({ ...untyped, sleepH: 8 }, short).sleepH === 5 && withBandSleep({ ...untyped, sleepH: 8 }, short).sleepTyped === 8);
  check('an explicit correction of the night wins over the band (decision D)', withBandSleep({ ...untyped, sleepH: 8, sleepFix: { from: 5, at: now } }, short).sleepH === 8);
  check('band sleep is never written into the stored check-in', !('sleepH' in untyped));
}

/* ---- Settings status ---- */
{
  const h = build({});
  check('status: data in the last 14 days → Connected', H.typeStatus('resting_hr', { p: 'ios', health: h, today }) === 'connected');
  check('status: asked on iPhone but nothing came → No data', H.typeStatus('breathing_rate', { p: 'ios', asked: { breathing_rate: true }, health: {}, today }) === 'nodata');
  check('status: never asked → Not connected', H.typeStatus('sleep', { p: 'ios', asked: {}, health: {}, today }) === 'off');
  check('status: Android uses what Health Connect allowed', H.typeStatus('hrv_rmssd', { p: 'android', granted: ['hrv_rmssd'], health: {}, today }) === 'nodata' && H.typeStatus('sleep', { p: 'android', granted: [], health: {}, today }) === 'off');
  check('status: website', H.typeStatus('sleep', { p: null, today }) === 'web');
  check('iPhone types use SDNN, Android types use RMSSD', H.typesFor('ios').includes('hrv_sdnn') && !H.typesFor('ios').includes('hrv_rmssd') && H.typesFor('android').includes('hrv_rmssd'));
}

/* ---- Sync, merge, keep summaries only ---- */
{
  const P = fakePlugin(fakeHealth({ today }));
  const r = await H.syncHealth({}, { types: H.TODAY_TYPES, today, now, P });
  check('sync reads through the plugin and stores summaries', r.status === 'ok' && Object.keys(r.health.nights).length >= 39 && P.calls[0][0] === 'read');
  check('only summaries are stored, no raw samples', !JSON.stringify(r.health).includes('"stage"') && !('samples' in r.health));
  // QK, 2026-12-10 ("Yes, everyone"): wrist temperature is read for everyone, for the daily brain's illness check.
  check('skin temperature is read for Today (everyone, not only cycle trackers)', P.calls[0][1].includes('skin_temp'));
  const old = { nights: { '2026-01-01': { asleepMin: 400, source: 'x' } }, daily: { resting_hr: {} }, nightly: {} };
  check('summaries older than 120 days are dropped', !('2026-01-01' in H.mergeHealth(old, r.health, { today }).nights));
  const bad = await H.syncHealth({ keep: 1 }, { today, P: { read: async () => { throw new Error('Health data unavailable'); } } });
  check('an unavailable store keeps what was stored', bad.status === 'unavailable' && bad.health.keep === 1);
  check('a website has no plugin', (await H.syncHealth({}, { today })).status === 'web');
}

/* ---- Cycle page: skin temperature stays research-only ---- */
{
  const samples = H.normaliseHealth(fakeHealth({ today, days: 10 }), { now }).samples;
  const nights = H.cycleTempNights(samples);
  check('one vendor-derived temperature per night', nights.length === 10 && nights.every(n => n.kind === 'vendor_derived' && n.status === 'ok' && n.metric === 'skin_temp' && n.flags.includes('vendor_nightly')));
  const merged = mergeNights([], nights), table = nightTable(merged, '2026-11-20', '2026-12-03');
  check('fits the cycle store; nights with no reading show "no_data"', table.filter(n => n.status === 'no_data').length === 4, table.map(n => n.status).join(','));
  const shortSpan = H.cycleTempNights([{ ...samples[samples.findIndex(s => s.type === 'skin_temp')], end: samples.find(s => s.type === 'skin_temp').start + 90 * 60e3 }]);
  check('a reading covering under 3 hours is "too little wear", no value', shortSpan[0].status === 'insufficient_wear' && shortSpan[0].value == null);
  const A = new H.HealthAdapter(fakePlugin(fakeHealth({ today, days: 3 })), 'ios');
  check('adapter follows the contract and is not marked verified', A.id === 'health' && A.verified === false && A.capabilities().skinTemp === 'vendor_derived');
  await A.connect(); const pk = await A.fetchPackets({ from: '2026-11-30', to: today });
  check('adapter packets are labelled vendor-derived with the source\'s own night', pk.length === 3 && pk.every(p => p.kind === 'vendor_derived' && p.sleepSessionId && p.metric === 'skin_temp'));
}

/* ---- Blood oxygen and the watch's VO2 max estimate: read and shown, never used by a rule (23 Dec 2026) ---- */
{
  const src = { name: 'Watch', bundleId: 'w' }, n0 = Date.parse('2026-12-02T20:00:00Z'), n1 = Date.parse('2026-12-03T03:00:00Z'), mid = Date.parse('2026-12-02T23:00:00Z');
  const raw = [
    { type: 'sleep', stage: 'core', start: n0, end: n1, tzOffsetMin: 240, source: src },
    { type: 'spo2', value: 96, unit: '%', start: mid, end: mid, tzOffsetMin: 240, source: src },
    { type: 'spo2', value: 98, unit: '%', start: mid + 60e3, end: mid + 60e3, tzOffsetMin: 240, source: src },
    { type: 'spo2', value: 0.97, unit: 'fraction', start: mid + 120e3, end: mid + 120e3, tzOffsetMin: 240, source: src }, // wrong unit: refused, never guessed
    { type: 'spo2', value: 40, unit: '%', start: mid + 180e3, end: mid + 180e3, tzOffsetMin: 240, source: src },           // not a plausible reading
    { type: 'vo2max', value: 44.2, unit: 'ml/kg/min', start: mid, end: mid, tzOffsetMin: 240, source: src },
    { type: 'vo2max', value: 140, unit: 'ml/kg/min', start: mid + 1, end: mid + 1, tzOffsetMin: 240, source: src },       // not a plausible reading
  ];
  const { samples, stats } = H.normaliseHealth(raw, { now });
  check('blood oxygen and VO2 max: plausible readings in the right unit are kept, the rest refused', samples.filter(x => x.type === 'spo2').length === 2 && samples.filter(x => x.type === 'vo2max').length === 1 && stats.rejected.unit_unknown === 1 && stats.rejected.out_of_range === 2, JSON.stringify(stats.rejected));
  const sum = H.summariseHealth(samples), night = Object.keys(sum.nights)[0];
  check('blood oxygen goes to the night it was measured in (median of that night)', sum.nightly.spo2[night]?.value === 97 && sum.nightly.spo2[night].n === 2, JSON.stringify(sum.nightly.spo2));
  check('VO2 max is kept by day', Object.values(sum.daily.vo2max)[0]?.value === 44.2);
  const merged = H.mergeHealth({ nights: {}, daily: { resting_hr: { '2026-12-01': { value: 55, sourceName: 'Watch' } } }, nightly: {} }, sum, { today });
  check('merging keeps the new readings and what was stored before them', merged.nightly.spo2[night]?.value === 97 && Object.keys(merged.daily.vo2max).length === 1 && merged.daily.resting_hr['2026-12-01'].value === 55);
  check('a store saved before these readings existed still merges', !!H.mergeHealth({ nights: {}, daily: { resting_hr: {} }, nightly: { hrv_sdnn: {} } }, H.summariseHealth([]), { today }).nightly.spo2);
  const last = H.lastReadings(merged);
  check('the last reading carries its value for the settings row', last.spo2?.value === 97 && last.vo2max?.value === 44.2 && last.resting_hr?.value === undefined);
  check('status: connected when a reading is recent', H.typeStatus('spo2', { p: 'ios', asked: { spo2: true }, health: merged, today }) === 'connected' && H.typeStatus('vo2max', { p: 'ios', asked: { vo2max: true }, health: merged, today }) === 'connected');
  check('both are in the list the phone asks for on iPhone, and not on Android yet', H.typesFor('ios').includes('spo2') && H.typesFor('ios').includes('vo2max') && !H.typesFor('android').includes('spo2'));
  // Shown only: the same readiness signals with and without them.
  const base = build({}), withNew = { ...base, nightly: { ...base.nightly, spo2: { [today]: { value: 80, source: 'w', sourceName: 'Watch', n: 1 } } }, daily: { ...base.daily, vo2max: { [today]: { value: 20, source: 'w', sourceName: 'Watch', n: 1 } } } };
  check('no rule reads them: readiness signals are identical with a low blood oxygen and a low VO2 max added', JSON.stringify(H.healthSignals(base, today)) === JSON.stringify(H.healthSignals(withNew, today)));
}

/* ---- Nothing from Health goes to the coach ---- */
{
  const { readFileSync } = await import('node:fs');
  const sent = ['js/sync.js', 'js/foodsync.js', 'js/dash.js'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  check('the coach sync code never reads S.health', !/\.health\b|health\.js|health-ui/.test(sent));
}

console.log(fails ? `health: ${fails} failed` : 'health: all pass');
process.exit(fails ? 1 : 0);
