// Acceptance journey 15 (docs/founder/2026-12-23/acceptance-journeys.md): "Night shift, Karachi to Dubai, a nap,
// duplicate sleep", walked as ONE synthetic person through the real modules:
//   js/health.js syncHealth (normaliseHealth -> summariseHealth -> mergeHealth, with a stand-in for the phone's Health
//   plugin) -> js/daily-inputs.js sleepByWakeDay -> js/sleep-core.js (the main sleep list, typing and correcting a
//   night) -> js/cycle/sleepdates.js and js/cycle/sleepstreak.js (the cycle module's label and duplicate rules).
//
// Every instant is built from a fixed UTC time and the zone the band recorded it in (Karachi +300, Dubai +240), so
// the result must not depend on the zone this test runs in. Run it in both and compare the DIGEST line:
//   TZ=Asia/Dubai   node tests/journey-15-night-shift-travel.test.mjs
//   TZ=Asia/Karachi node tests/journey-15-night-shift-travel.test.mjs
//
// A check whose name starts "GAP:" states what the journey requires where the product does not do it today. Those
// fail honestly. The person, her band and every reading are invented.
import * as H from '../js/health.js';
import * as DIN from '../js/daily-inputs.js';
import * as SC from '../js/sleep-core.js';
import { labelEpisode } from '../js/cycle/sleepdates.js';
import { dedupeEpisodes } from '../js/cycle/sleepstreak.js';
import { dayTable } from '../js/brain-patterns.js';
import { recommendToday } from '../js/load.js';

const tz = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
let pass = 0, fail = 0, gaps = 0;
const ok = (name, cond, got) => {
  if (cond) { pass++; return; }
  fail++; if (/^GAP:/.test(name)) gaps++;
  console.log('FAIL ' + name + (got === undefined ? '' : '\n     got: ' + (typeof got === 'string' ? got : JSON.stringify(got))));
};
const info = s => console.log('INFO ' + s);

const KHI = 300, DXB = 240; // minutes east of UTC
/** The instant of a wall-clock time on a December 2026 day in a zone. */
const at = (day, hm, zone) => { const [h, m] = hm.split(':').map(Number); return Date.UTC(2026, 11, day, 0, 0) + (h * 60 + m - zone) * 60e3; };
const D = d => `2026-12-${String(d).padStart(2, '0')}`;
const BAND = { name: 'Band', bundleId: 'com.example.band' }, PHONE = { name: 'Phone', bundleId: 'com.example.phone' };
const sleep = (d1, t1, d2, t2, zone, source = BAND) => ({ type: 'sleep', stage: 'asleep', start: at(d1, t1, zone), end: at(d2, t2, zone), tzOffsetMin: zone, source });

// Her sleeps. Karachi: night shifts, so she sleeps in the day. Then a normal night, the flight, and Dubai.
const DAY15 = sleep(15, '08:30', 15, '15:30', KHI);            // after the 14 to 15 Dec night shift: 7 h
const DAY15_PHONE = sleep(15, '08:40', 15, '15:10', KHI, PHONE); // the phone's own guess at the same sleep: 6 h 30
const DAY16 = sleep(16, '08:30', 16, '15:00', KHI);            // 6 h 30
const NIGHT17 = sleep(17, '01:00', 17, '08:00', KHI);          // day off, a normal night: 7 h
const PLANE = sleep(17, '12:10', 17, '13:00', KHI);            // 50 min on the Karachi to Dubai flight
const NIGHT18 = sleep(17, '23:30', 18, '06:30', DXB);          // first night in Dubai: 7 h
const NAP18 = sleep(18, '17:00', 18, '17:45', DXB);            // 45 min before the 18 to 19 Dec night shift
const DAY19 = sleep(19, '11:30', 19, '18:30', DXB);            // after that shift: 7 h
const DAY20 = sleep(20, '11:40', 20, '18:10', DXB);            // after the 19 to 20 Dec shift: 6 h 30

const S = { profile: { name: 'Hina', sex: 'female' }, health: { data: {} }, readiness: [] };
/** One Health sync, through the real import path. The stand-in plugin only hands over the samples. */
const sync = async (raw, now) => { const r = await H.syncHealth(S.health.data, { P: { read: async () => ({ samples: raw }) }, today: DIN.localDay(now), now }); S.health.data = r.health; return r; };
const rows = now => SC.nights(S, { now });
const rowOf = (now, d) => rows(now).find(r => r.day === D(d));
const digest = now => rows(now).filter(r => r.h != null).map(r => `${r.day.slice(8)}:${r.h}${r.src[0]}`).join(' ');
const stored = () => Object.keys(S.health.data.nights || {}).sort();

console.log(`Journey 15 · night shift, Karachi to Dubai, a nap, duplicate sleep · ${tz}`);

/* ------------------------------------------------------------------------------------------------------------- *
 * 1. Karachi. Two day sleeps after night shifts; the first import delivers each one twice, and the phone adds its own.
 * ------------------------------------------------------------------------------------------------------------- */
let now = at(16, '18:00', KHI);
const r1 = await sync([DAY15, DAY15, DAY16, DAY16, DAY15_PHONE], now);
ok('1.1 the import ran and threw away the two repeated samples', r1.status === 'ok' && r1.stats.received === 5 && r1.stats.rejected.duplicate === 2 && r1.stats.kept === 3, r1.stats);
ok('1.2 two device nights are stored, one per sleep', stored().join() === [D(14), D(15)].join(), stored());
ok('1.3 the band and the phone are not added together: 7 h, from the band', S.health.data.nights[D(14)].asleepMin === 420 && S.health.data.nights[D(14)].sourceName === 'Band', S.health.data.nights[D(14)]);
ok('1.4 each night keeps the zone it was recorded in', S.health.data.nights[D(14)].tz === KHI && S.health.data.nights[D(15)].tz === KHI);
{ const a = rowOf(now, 15), b = rowOf(now, 16);
  ok('1.5 the day sleep after the 14 Dec night shift belongs to the day she woke, 15 Dec: 7 h', a.h === 7 && a.src === 'recorded' && a.source === 'Band', a);
  ok('1.6 its bed and wake times read 08:30 and 15:30, Karachi time, wherever this phone is', SC.fmtClock(a.bedMin) === '08:30' && SC.fmtClock(a.wakeMin) === '15:30' && a.timesFrom === 'device', [SC.fmtClock(a.bedMin), SC.fmtClock(a.wakeMin)]);
  ok('1.7 the next day sleep is 16 Dec: 6 h 30', b.h === 6.5 && SC.fmtClock(b.bedMin) === '08:30' && SC.fmtClock(b.wakeMin) === '15:00', b);
  ok('1.8 neither day sleep reads as a short night (under 6 h)', a.h >= SC.RULES.shortH && b.h >= SC.RULES.shortH);
  ok('1.9 Today reads the same 6 h 30 for last night, not a short night', H.healthSignals(S.health.data, D(16)).sleep?.hours === 6.5 && !recommendToday({ check: null, band: H.healthSignals(S.health.data, D(16)), now }).reasons.some(x => /Only .* of sleep/.test(x)), H.healthSignals(S.health.data, D(16)).sleep);
  ok('1.10 one figure per wake day: exactly two rows hold hours', rows(now).filter(r => r.h != null).length === 2, digest(now)); }
{ const l = labelEpisode({ start: DAY15.start, end: DAY15.end, tzOffsetMin: KHI });
  ok('1.11 the cycle module labels the same day sleep after the 14 Dec night shift, woke 15 Dec, not ambiguous', l.night === D(14) && l.wakeDate === D(15) && l.ambiguous === false, l); }

/* ------------------------------------------------------------------------------------------------------------- *
 * 2. A normal night, the flight to Dubai (a doze on the plane across the zone change), the first night there.
 * ------------------------------------------------------------------------------------------------------------- */
now = at(18, '08:00', DXB);
await sync([DAY15, DAY16, NIGHT17, PLANE, NIGHT18, DAY15_PHONE], now);
{ const a = rowOf(now, 17), b = rowOf(now, 18);
  ok('2.1 the Karachi night ending 17 Dec is 7 h, read in Karachi time (01:00 to 08:00)', a.h === 7 && SC.fmtClock(a.bedMin) === '01:00' && SC.fmtClock(a.wakeMin) === '08:00', a);
  ok('2.2 the first Dubai night ending 18 Dec is 7 h, read in Dubai time (23:30 to 06:30)', b.h === 7 && SC.fmtClock(b.bedMin) === '23:30' && SC.fmtClock(b.wakeMin) === '06:30', b);
  ok('2.3 the 50 minutes on the plane are kept for display and NOT added to a night', b.napMin === 50 && b.h === 7 && a.h === 7, { nap: b.napMin, h17: a.h, h18: b.h });
  ok('2.4 the night after the flight keeps the Dubai zone; the nights before keep Karachi', S.health.data.nights[D(17)].tz === DXB && S.health.data.nights[D(16)].tz === KHI, [S.health.data.nights[D(16)].tz, S.health.data.nights[D(17)].tz]);
  ok('2.5 four wake days, four figures', digest(now) === '15:7r 16:6.5r 17:7r 18:7r', digest(now)); }
{ const l = labelEpisode({ start: PLANE.start, end: PLANE.end, tzOffsetMin: KHI, endTzOffsetMin: DXB });
  ok('2.6 the doze across the zone change is marked ambiguous by the cycle module, not guessed', l.ambiguous === true && l.reasons.includes('time_zone_changed'), l); }

/* ------------------------------------------------------------------------------------------------------------- *
 * 3. Dubai. A 45-minute nap before the night shift. She opens the app after the shift, before her day sleep.
 * ------------------------------------------------------------------------------------------------------------- */
now = at(19, '07:30', DXB);
await sync([DAY15, DAY16, NIGHT17, PLANE, NIGHT18, NAP18, DAY15_PHONE], now);
{ const b = rowOf(now, 18);
  ok('3.1 the nap is not added to the night she woke from that morning: 18 Dec stays 7 h', b.h === 7 && b.recordedH === 7, b);
  ok('3.2 still one figure for 18 Dec, and none yet for 19 Dec', digest(now) === '15:7r 16:6.5r 17:7r 18:7r' && rowOf(now, 19).h === null, digest(now));
  const sig = H.healthSignals(S.health.data, D(19)), rec = recommendToday({ check: null, band: sig, now });
  ok('GAP: 3.3 a 45-minute nap before the shift is not reported as "Sleep last night" on Today',
    sig.sleep == null && !sig.lines.some(x => /Sleep last night/.test(x)), { sleep: sig.sleep, lines: sig.lines });
  ok('GAP: 3.4 Today does not offer a lighter session for "only 0.8 h of sleep" when that figure is a nap',
    !rec.reasons.some(x => /Only .* of sleep/.test(x)), rec.reasons); }

/* ------------------------------------------------------------------------------------------------------------- *
 * 4. The day sleep after that shift, then the next one. The nap shows beside the night; it is never added.
 * ------------------------------------------------------------------------------------------------------------- */
now = at(20, '19:00', DXB);
const ALL = [DAY15, DAY16, NIGHT17, PLANE, NIGHT18, NAP18, DAY19, DAY20, DAY15_PHONE];
await sync(ALL, now);
{ const c = rowOf(now, 19), d = rowOf(now, 20);
  ok('4.1 the day sleep ending 19 Dec is 7 h in Dubai time (11:30 to 18:30)', c.h === 7 && SC.fmtClock(c.bedMin) === '11:30' && SC.fmtClock(c.wakeMin) === '18:30', c);
  ok('4.2 the nap shows (45 min) and is not in the hours: 7 h, not 7 h 45', c.napMin === 45 && c.h === 7 && H.nightSleepMin(S.health.data.nights[D(18)]) === 420, { nap: c.napMin, h: c.h, stored: S.health.data.nights[D(18)] });
  ok('4.3 the day sleep ending 20 Dec is 6 h 30', d.h === 6.5 && d.src === 'recorded', d);
  ok('4.4 six wake days, six figures', digest(now) === '15:7r 16:6.5r 17:7r 18:7r 19:7r 20:6.5r', digest(now)); }
const once = { digest: digest(now), store: JSON.stringify(S.health.data), week: JSON.stringify(SC.weekSummary(S, { now }).lines) };

/* ------------------------------------------------------------------------------------------------------------- *
 * 5. The same night imported twice.
 * ------------------------------------------------------------------------------------------------------------- */
// 5a. The whole read arrives again, unchanged (the app is opened twice).
now = at(20, '20:00', DXB);
await sync(ALL, now);
ok('5.1 the same read again changes nothing that is stored', JSON.stringify(S.health.data) === once.store);
ok('5.2 the same read again changes no figure on the sleep list', digest(now) === once.digest, digest(now));
// 5b. Health hands the last day sleep over again, this time stamped with the Karachi offset (a phone whose Health
// record carries no zone of its own re-reads old sleep in whatever zone it is told). Same sleep, same instants.
now = at(20, '21:00', DXB);
await sync(ALL.map(s => (s === DAY20 ? { ...s, tzOffsetMin: KHI } : s)), now);
{ const d = rowOf(now, 20), by = DIN.sleepByWakeDay(S, { now });
  ok('5.3 MAIN SLEEP LIST: the sleep imported twice is one row for 20 Dec, 6 h 30, not 13 h', d.h === 6.5 && d.recordedH === 6.5 && rows(now).filter(r => r.day === D(20)).length === 1, d);
  ok('5.4 MAIN SLEEP LIST: every other figure is unchanged by the second import', digest(now) === once.digest, digest(now));
  // 23 Dec 2026, deliberate change: the store itself now keeps the sleep once (GAP 5.7 closed in js/health.js mergeHealth), so
  // the resolver has no copy left to drop. The check still requires one recorded row and one day for 20 Dec.
  ok('5.5 the resolver counts 20 Dec once (the store holds the sleep once, so no copy reaches it)', by.recorded.filter(x => x.day === D(20)).length === 1 && by.days.filter(x => x.day === D(20)).length === 1, { dropped: by.dropped, days: by.days.map(x => x.day) });
  ok('5.6 the week in words is the same as before the second import', JSON.stringify(SC.weekSummary(S, { now }).lines) === once.week, SC.weekSummary(S, { now }).lines);
  const copies = Object.entries(S.health.data.nights).filter(([, n]) => n.start === DAY20.start && n.end === DAY20.end).map(([k]) => k);
  ok('GAP: 5.7 the sleep imported twice is stored once, not under two night labels', copies.length === 1, copies);
  const T = dayTable(S, now), days = Object.entries(T).filter(([, r]) => r.sleepH != null).map(([k, r]) => `${k.slice(8)}:${r.sleepH}`);
  ok('GAP: 5.8 the pattern table (js/brain-patterns.js) has that sleep on one day only: nothing on 21 Dec, which has not happened', T[D(21)]?.sleepH == null, days);
  // The cycle module's own rule, for comparison: one episode id, one night.
  const eps = copies.map(k => ({ id: `band:${DAY20.start}`, night: k, quality: 'ok', source: 'import', at: String(S.health.data.nights[k].end) }));
  ok('5.9 the cycle module counts the same episode once (same id)', dedupeEpisodes(eps).length === 1, dedupeEpisodes(eps).map(e => e.night));
  const a = labelEpisode({ start: DAY20.start, end: DAY20.end, tzOffsetMin: DXB }), b = labelEpisode({ start: DAY20.start, end: DAY20.end, tzOffsetMin: KHI });
  ok('5.10 the cycle module marks this sleep ambiguous in both zones (its label is 19 Dec in Dubai, 20 Dec in Karachi)', a.night === D(19) && b.night === D(20) && a.ambiguous && b.ambiguous && a.wakeDate === D(20) && b.wakeDate === D(20), { dubai: [a.night, a.reasons], karachi: [b.night, b.reasons] }); }
const deviceBefore = JSON.stringify(S.health.data);

/* ------------------------------------------------------------------------------------------------------------- *
 * 6. She corrects a night by hand, and uses "Use mine" on another.
 * ------------------------------------------------------------------------------------------------------------- */
now = at(20, '21:30', DXB);
// Refusals first: nothing may be written.
const refusals = [
  ['a night that has not happened', SC.saveNight(S, D(21), { hours: '7' }, { now })],
  ['a night older than the list', SC.saveNight(S, D(1), { hours: '7' }, { now })],
  ['more hours than bed-to-wake', SC.saveNight(S, D(18), { bed: '23:30', wake: '06:30', hours: '9' }, { now })],
  ['a time that is not a time', SC.saveNight(S, D(18), { bed: '25:00', wake: '06:30' }, { now })],
  ['only a bed time', SC.saveNight(S, D(18), { bed: '23:30' }, { now })],
];
ok('6.1 five wrong entries are each refused with a reason', refusals.every(([, r]) => r.ok === false && r.error), refusals.map(([n, r]) => [n, r.ok, r.error]));
ok('6.2 the refusals wrote nothing', S.sleepLog === undefined && digest(now) === once.digest, S.sleepLog);
// The first Dubai night: the band says 7 h, she was awake for an hour.
const fix = SC.saveNight(S, D(18), { bed: '23:30', wake: '06:30', hours: '6' }, { now });
{ const b = rowOf(now, 18);
  ok('6.3 her typed 6 h is saved as an explicit correction of the band\'s 7 h', fix.ok === true && fix.corrected === true && S.sleepLog.nights[D(18)].sleepH === 6 && S.sleepLog.nights[D(18)].sleepFix?.from === 7, S.sleepLog.nights[D(18)]);
  ok('6.4 18 Dec now reads her 6 h; the band\'s 7 h is kept beside it, never added', b.h === 6 && b.src === 'corrected' && b.recordedH === 7 && b.reportedH === 6, b);
  ok('6.5 the typed bed and wake times are the ones shown', b.timesFrom === 'typed' && SC.fmtClock(b.bedMin) === '23:30' && SC.fmtClock(b.wakeMin) === '06:30', b);
  ok('6.6 the plane nap still shows beside the corrected night and is still not added', b.napMin === 50 && b.h === 6, { nap: b.napMin, h: b.h }); }
// 20 Dec: an ordinary check-in typed 5 h 30 while the band says 6 h 30. A routine figure does not replace the band.
S.readiness.push({ at: at(20, '19:30', DXB), sleepH: 5.5, sleepQ: 3, fatigue: 4, soreness: 2, mood: 4 });
const checkin = JSON.stringify(S.readiness);
{ const d = rowOf(now, 20);
  ok('6.7 a typed figure without "Use mine" does not replace the band\'s night; the two are shown as disagreeing', d.h === 6.5 && d.src === 'recorded' && d.reportedH === 5.5 && d.disagree === true, d); }
ok('6.8 "Use mine" is accepted', SC.chooseFigure(S, D(20), 'mine', { now }) === true);
{ const d = rowOf(now, 20);
  ok('6.9 after "Use mine" her 5 h 30 is the figure for 20 Dec', d.h === 5.5 && d.src === 'corrected' && d.recordedH === 6.5, d);
  ok('6.10 the morning check-in itself is untouched', JSON.stringify(S.readiness) === checkin); }
ok('6.11 she can go back to the band\'s figure, and her choice is kept as history', SC.chooseFigure(S, D(20), 'device', { now: now + 60e3 }) === true && rowOf(now + 60e3, 20).h === 6.5 && rowOf(now + 60e3, 20).src === 'recorded' && (S.sleepLog.nights[D(20)].sleepFixes || []).length === 1, S.sleepLog.nights[D(20)]);
ok('6.12 and choose hers again', SC.chooseFigure(S, D(20), 'mine', { now: now + 120e3 }) === true && rowOf(now + 120e3, 20).h === 5.5);
ok('6.13 "Use mine" on a day with nothing to choose between is refused', SC.chooseFigure(S, D(13), 'mine', { now }) === false && S.sleepLog.nights[D(13)] === undefined);
ok('6.14 correcting by hand changed nothing the device recorded', JSON.stringify(S.health.data) === deviceBefore);
// Another sync after the corrections must not undo them.
now = at(20, '22:00', DXB);
await sync(ALL, now);
const FINAL = '15:7r 16:6.5r 17:7r 18:6c 19:7r 20:5.5c';
ok('6.15 a later sync does not undo her corrections', digest(now) === FINAL, digest(now));
{ const all = rows(now);
  ok('6.16 fourteen rows, one per wake day, six with a figure and eight left empty (never filled in)', all.length === 14 && new Set(all.map(r => r.day)).size === 14 && all.filter(r => r.h != null).length === 6 && all.filter(r => r.h == null).every(r => r.src === null && r.recordedH === null && r.bedMin === null), all.map(r => [r.day, r.h]));
  ok('6.17 the list runs 7 Dec to 20 Dec in both zones', all[0].day === D(7) && all[13].day === D(20) && all[13].today === true, [all[0].day, all[13].day]);
  const w = SC.weekSummary(S, { now });
  ok('6.18 the week says where the hours came from: 4 from the device, 2 corrected by her', w.counts.recorded === 4 && w.counts.corrected === 2 && w.counts.typed === 0 && w.n === 6, w.counts);
  ok('6.19 the week\'s average is of six figures, one per day: 6 h 30', w.avg === 6.5, w.avg);
  ok('6.20 no "talk to a doctor about short sleep" line from one week of shift sleep', SC.persistentLine(S, { now }) === null); }

/* ------------------------------------------------------------------------------------------------------------- *
 * 7. No sensor reading is made up.
 * ------------------------------------------------------------------------------------------------------------- */
{ const h = S.health.data, heart = SC.heartTrend(S, { now }), sig = H.healthSignals(h, D(20));
  ok('7.1 her band sent sleep only: no heart-rate or HRV value exists anywhere in the store', Object.keys(h.daily.resting_hr).length === 0 && Object.values(h.nightly).every(o => Object.keys(o).length === 0), { daily: h.daily, nightly: h.nightly });
  ok('7.2 the sleep screen shows no heart series', heart.any === false && heart.rhr === null && heart.hrv === null && heart.camera === null, heart);
  ok('7.3 Today has no heart-rate or HRV signal and does not ease the day from one', sig.rhr === null && sig.hrv === null && sig.breathing === null && sig.lighter === false, { rhr: sig.rhr, hrv: sig.hrv, lighter: sig.lighter });
  // With no device at all: a typed night only.
  const S0 = { profile: { name: 'Hina' }, readiness: [] };
  const t = SC.saveNight(S0, D(20), { bed: '11:40', wake: '18:10' }, { now });
  const r0 = SC.nights(S0, { now }).find(r => r.day === D(20)), h0 = SC.heartTrend(S0, { now });
  ok('7.4 with no device, a typed day sleep is 6 h 30 for the day she woke, marked typed', t.ok === true && t.corrected === false && r0.h === 6.5 && r0.src === 'reported' && r0.recordedH === null && r0.source === null && r0.napMin === 0, r0);
  ok('7.5 with no device there is no heart-rate or HRV signal of any kind', h0.any === false && H.healthSignals(S0.health?.data, D(20)).any === false && S0.health === undefined, h0); }

info(`DIGEST (must be identical in Asia/Dubai and Asia/Karachi): ${digest(now)} | stored labels ${stored().join(',')}`);
info('Only a phone can show: the real Health plugin\'s time-zone stamp on re-read sleep (5b assumes it can change), the sleep list and "Use mine" buttons on screen (tests/sleep-ui.cjs, not run here).');
console.log(`\njourney-15-night-shift-travel (${tz}): ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} checks`);
process.exit(fail ? 1 : 0);
