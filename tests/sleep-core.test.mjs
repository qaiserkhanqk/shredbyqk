// Sleep: typed nights, regularity, "against your usual", the week in words, heart readings by day (js/sleep-core.js),
// and the one hook in the shared resolver (js/daily-inputs.js). Five-star build-out, 22 Dec 2026.
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/sleep-core.test.mjs
import * as C from '../js/sleep-core.js';
import * as DIN from '../js/daily-inputs.js';
import { recoveryScore } from '../js/scores.js';
import fs from 'fs';
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || d === undefined ? '' : '  — ' + JSON.stringify(d).slice(0, 500)}`); };
const NOW = new Date(2026, 11, 22, 10, 0).getTime(), DAY = 864e5, today = DIN.localDay(NOW), day = n => DIN.addDay(today, -n);
const at = (n, hh, mm = 0) => { const d = new Date(2026, 11, 22 - n, hh, mm); return d.getTime(); };
/** A device night waking n days ago: bed the evening before at bedH:bedM, asleep for h hours. */
const dev = (n, h, bedH = 23, bedM = 0, src = 'watch') => { const start = at(bedH < 12 ? n : n + 1, bedH, bedM), end = start + h * 3600e3; return [DIN.localDay(start - 12 * 3600e3), { asleepMin: Math.round(h * 60), start, end, source: src, sourceName: src === 'watch' ? 'Apple Watch' : 'Oura' }]; };
const health = list => ({ data: { nights: Object.fromEntries(list), daily: { resting_hr: {} }, nightly: {} } });

/* ---------- clock helpers and typing a night ---------- */
ok('parseClock reads 24-hour times and refuses others', C.parseClock('23:15') === 1395 && C.parseClock('7:05') === 425 && C.parseClock('24:00') === null && C.parseClock('7pm') === null && C.parseClock('') === null);
ok('fmtClock rounds to the minute and wraps midnight', C.fmtClock(1439.6) === '00:00' && C.fmtClock(59.6) === '01:00' && C.fmtClock(-30) === '23:30' && C.fmtClock(NaN) === '');
ok('fmtDur', C.fmtDur(6.5) === '6 h 30 min' && C.fmtDur(-1.25) === '1 h 15 min' && C.fmtDur(7.999) === '8 h 00 min');
ok('spanHours crosses midnight; same minute is no night', C.spanHours(1395, 405) === 7.5 && C.spanHours(60, 480) === 7 && C.spanHours(600, 600) === null);
{ const d = C.draftNight({ bed: '23:15', wake: '06:45' }); ok('bed and wake alone give the hours between them', d.ok && d.h === 7.5 && d.bed === '23:15' && d.wake === '06:45', d); }
{ const d = C.draftNight({ hours: '6.5' }); ok('hours alone are enough (the quickest entry)', d.ok && d.h === 6.5 && d.bed === null && d.wake === null, d); }
ok('hours may be lower than the time in bed, never higher', C.draftNight({ bed: '23:00', wake: '07:00', hours: '7' }).h === 7 && !C.draftNight({ bed: '23:00', wake: '07:00', hours: '9' }).ok);
ok('one time without the other is refused with a plain reason', /both/.test(C.draftNight({ bed: '23:00' }).error) && /both/.test(C.draftNight({ wake: '07:00', hours: 7 }).error));
ok('nothing typed, 0 hours, over 16 hours, nonsense: all refused', [{}, { hours: '0' }, { hours: '17' }, { hours: 'abc' }, { bed: '25:00', wake: '07:00' }, { bed: '07:00', wake: '07:00' }].every(x => !C.draftNight(x).ok && C.draftNight(x).error));

/* ---------- saving: bounds, corrections, history ---------- */
{ const S = {};
  ok('a night that has not happened is refused', !C.saveNight(S, DIN.addDay(today, 1), { hours: 7 }, { now: NOW }).ok && !S.sleepLog);
  ok('a night older than the list is refused', !C.saveNight(S, day(C.RULES.listDays), { hours: 7 }, { now: NOW }).ok && C.saveNight(S, day(C.RULES.listDays - 1), { hours: 7 }, { now: NOW }).ok);
  ok('a bad entry saves nothing', !C.saveNight(S, today, { hours: 30 }, { now: NOW }).ok && !S.sleepLog.nights[today]);
  const r = C.saveNight(S, today, { bed: '23:30', wake: '06:30' }, { now: NOW });
  ok('typed night is stored by wake day with its times, no correction mark without a device night', r.ok && !r.corrected && S.sleepLog.nights[today].sleepH === 7 && S.sleepLog.nights[today].bed === '23:30' && !S.sleepLog.nights[today].sleepFix, S.sleepLog);
  const d = DIN.sleepDays(S, { now: NOW, from: today, to: today })[0];
  ok('the shared resolver now reads it: one reported figure for that wake day', d?.h === 7 && d.src === 'reported', d);
  ok('…so every reader of sleep hours sees it (7-day window)', DIN.sleepWindow(S, { now: NOW, min: 1 }).h === 7);
  ok('removing it empties the day again', C.removeNight(S, today) && !DIN.sleepDays(S, { now: NOW, from: today }).length && !C.removeNight(S, today)); }
{ // typed on the Sleep screen and on the morning card for the same day: the later one wins, never the sum
  const S = { readiness: [{ at: at(0, 8), sleepH: 6 }] };
  C.saveNight(S, today, { hours: 8 }, { now: at(0, 9) });
  let d = DIN.sleepDays(S, { now: NOW })[0]; ok('Sleep screen entry after the morning card: the later entry is used', d.h === 8, d);
  S.readiness.push({ at: at(0, 9, 30), sleepH: 6.5 }); d = DIN.sleepDays(S, { now: NOW })[0];
  ok('a later morning card wins back; nothing is added', d.h === 6.5 && DIN.sleepByWakeDay(S, { now: NOW }).days.length === 1, d); }
{ // device night + typed figure
  const S = { health: health([dev(0, 6.5), dev(1, 7)]) };
  let r = C.saveNight(S, today, { hours: 6.6 }, { now: NOW });
  ok('typed within 15 min of the device: not a correction, the device night stays', r.ok && !r.corrected && DIN.sleepDays(S, { now: NOW, from: today })[0].src === 'recorded' && DIN.sleepDays(S, { now: NOW, from: today })[0].h === 6.5);
  r = C.saveNight(S, today, { hours: 8 }, { now: NOW + 1000 });
  const d = DIN.sleepDays(S, { now: NOW + 2000, from: today })[0];
  ok('typed 15+ min away: an explicit correction, the person\'s figure is used, never 6.5 + 8', r.corrected && d.src === 'corrected' && d.h === 8 && d.recordedH === 6.5 && S.sleepLog.nights[today].sleepFix.from === 6.5, d);
  C.saveNight(S, today, { hours: 7.5 }, { now: NOW + 3000 });
  ok('a second correction keeps the first as history', S.sleepLog.nights[today].sleepFixes?.length === 1 && S.sleepLog.nights[today].sleepFixes[0].from === 6.5 && S.sleepLog.nights[today].sleepH === 7.5);
  ok('choose the device again: the recorded night is back, the typed figure stays as history', C.chooseFigure(S, today, 'device', { now: NOW + 4000 }) && DIN.sleepDays(S, { now: NOW + 5000, from: today })[0].src === 'recorded' && DIN.sleepDays(S, { now: NOW + 5000, from: today })[0].reportedH === 7.5 && S.sleepLog.nights[today].sleepFixes.length === 2);
  ok('choose mine: the correction is back', C.chooseFigure(S, today, 'mine', { now: NOW + 6000 }) && DIN.sleepDays(S, { now: NOW + 7000, from: today })[0].src === 'corrected');
  ok('no choice to make on a night with one figure, or with a wrong word', !C.chooseFigure(S, day(1), 'mine', { now: NOW }) && !C.chooseFigure(S, today, 'both', { now: NOW })); }
{ // typed on the morning card before the watch synced: the choice is offered here and the check-in is not edited
  const chk = { at: at(0, 7), sleepH: 8 }, S = { readiness: [chk], health: health([dev(0, 6)]) }, snap = JSON.stringify(chk);
  const row = C.nights(S, { now: NOW }).at(-1);
  ok('disagreement of 30+ min is flagged, the device figure in use', row.disagree && row.src === 'recorded' && row.h === 6 && row.recordedH === 6 && row.reportedH === 8, row);
  C.chooseFigure(S, today, 'mine', { now: NOW });
  ok('"Use mine" makes the typed figure count; the morning check-in itself is untouched', C.nights(S, { now: NOW + 1 }).at(-1).src === 'corrected' && C.nights(S, { now: NOW + 1 }).at(-1).h === 8 && JSON.stringify(chk) === snap);
  const S2 = { readiness: [{ at: at(0, 7), sleepH: 6.25 }], health: health([dev(0, 6)]) };
  ok('15 min apart is not shown as a disagreement', !C.nights(S2, { now: NOW }).at(-1).disagree); }

/* ---------- the 14-night list: gaps stay gaps ---------- */
{ const S = { health: health([dev(0, 7, 23, 0), dev(2, 6, 0, 30), dev(3, 7.5, 22, 45)]) };
  C.saveNight(S, day(5), { bed: '23:50', wake: '06:20' }, { now: NOW });
  const rows = C.nights(S, { now: NOW });
  ok('14 rows, oldest first, today last', rows.length === 14 && rows[0].day === day(13) && rows[13].day === today && rows[13].today);
  ok('nights with no record are rows with no hours, not zero and not copied from a neighbour', rows.filter(r => r.h == null).length === 10 && rows.find(r => r.day === day(1)).h === null && rows.find(r => r.day === day(1)).bedMin === null);
  const r0 = rows[13], r2 = rows.find(r => r.day === day(2)), r5 = rows.find(r => r.day === day(5));
  ok('device night: hours, source and its own bed and wake clock times', r0.h === 7 && r0.src === 'recorded' && r0.source === 'Apple Watch' && r0.bedMin === 23 * 60 && r0.wakeMin === 6 * 60 && r0.timesFrom === 'device', r0);
  ok('a bed time after midnight is kept as it was', r2.bedMin === 30 && r2.wakeMin === 6 * 60 + 30, r2);
  ok('typed night: its own times, marked typed', r5.src === 'reported' && r5.h === 6.5 && r5.bedMin === 23 * 60 + 50 && r5.wakeMin === 6 * 60 + 20 && r5.timesFrom === 'typed' && r5.typedHere, r5);
  // a correction without times keeps no device times it did not confirm? It keeps the device's times (the night happened then).
  C.saveNight(S, today, { hours: 5 }, { now: NOW + 10 }); const rc = C.nights(S, { now: NOW + 20 }).at(-1);
  ok('correcting only the hours keeps the device\'s bed and wake times', rc.src === 'corrected' && rc.h === 5 && rc.timesFrom === 'device' && rc.bedMin === 23 * 60, rc);
  C.saveNight(S, today, { bed: '00:10', wake: '05:40' }, { now: NOW + 30 }); const rt = C.nights(S, { now: NOW + 40 }).at(-1);
  ok('correcting with times uses the typed times', rt.src === 'corrected' && rt.timesFrom === 'typed' && rt.bedMin === 10 && rt.wakeMin === 340, rt); }
{ // a night recorded in another time zone keeps the clock time of that zone (travel)
  const start = Date.UTC(2026, 11, 20, 22, 0), end = start + 7 * 3600e3; // 23:00 to 06:00 at UTC+1
  const S = { health: { data: { nights: { '2026-12-20': { asleepMin: 420, start, end, source: 'w', sourceName: 'Watch', tz: 60 } } } } };
  const r = C.nights(S, { now: NOW }).find(x => x.day === '2026-12-21');
  ok('travel: bed and wake read in the zone the night was recorded in', r && r.bedMin === 23 * 60 && r.wakeMin === 6 * 60, r); }
{ const S = { health: { data: { nights: { '2026-12-20': { asleepMin: 300, start: at(2, 23), end: at(1, 4), source: 'w', sourceName: 'Watch', napMin: 40 } } } } };
  ok('a nap is carried for display and never added to the night', C.nights(S, { now: NOW }).find(r => r.day === day(1)).napMin === 40 && C.nights(S, { now: NOW }).find(r => r.day === day(1)).h === 5); }

/* ---------- regularity ---------- */
{ const sp = C.clockSpread([23 * 60 + 30, 30, 23 * 60, 0]); // 23:30, 00:30, 23:00, 00:00 → mean 23:45
  ok('spread works across midnight (no 12-hour swing)', Math.abs(sp.mean - (23 * 60 + 45)) < 0.5 && sp.sd > 35 && sp.sd < 40, sp);
  ok('identical times: zero spread; one time: no spread', C.clockSpread([400, 400, 400]).sd === 0 && C.clockSpread([400]) === null && C.clockSpread([]) === null);
  ok('labels follow the published 30 / 60 / 90 minute groups', C.spreadLabel(30) === 'Very steady' && C.spreadLabel(31) === 'Steady' && C.spreadLabel(60) === 'Steady' && C.spreadLabel(61) === 'Uneven' && C.spreadLabel(90) === 'Uneven' && C.spreadLabel(91) === 'Very uneven' && C.spreadLabel(NaN) === null);
  const mk = (bed, wake, h = 7) => ({ h, bedMin: bed, wakeMin: wake });
  ok('regularity needs 4 nights with times', C.regularity([mk(1380, 420), mk(1380, 420), mk(1380, 420)]).status === 'few' && C.regularity([{ h: 7, bedMin: null, wakeMin: null }]).status === 'none');
  const reg = C.regularity([mk(1380, 420), mk(1390, 425), mk(1370, 415), mk(1380, 420), { h: null, bedMin: null, wakeMin: null }, { h: 6, bedMin: null, wakeMin: null }]);
  ok('steady week: small spread, nights without times left out', reg.status === 'ready' && reg.n === 4 && reg.bedSd < 10 && reg.label === 'Very steady', reg);
  const wild = C.regularity([mk(22 * 60, 360), mk(60, 540), mk(23 * 60, 420), mk(150, 600)]);
  ok('a late-night-heavy week reads as very uneven', wild.label === 'Very uneven' && wild.bedSd > 90, wild); }

/* ---------- your usual and this week against it ---------- */
const typedHistory = (fn, from = 7, to = 34) => { const S = { sleepLog: { nights: {} } }; for (let n = from; n <= to; n++) { const h = fn(n); if (h != null) S.sleepLog.nights[day(n)] = { at: at(n, 8), sleepH: h }; } return S; };
{ const S = typedHistory(n => (n % 2 ? 7 : 7.5));
  const u = C.usualNight(S, { now: NOW });
  ok('usual night: the middle of the 28 days before this week', u.status === 'ready' && u.n === 28 && u.h === 7.25, u);
  ok('under 10 nights: still learning, with the count', C.usualNight(typedHistory(() => 7, 7, 15), { now: NOW }).status === 'learning' && C.usualNight(typedHistory(() => 7, 7, 15), { now: NOW }).n === 9 && C.usualNight(typedHistory(() => 7, 7, 16), { now: NOW }).status === 'ready');
  ok('this week\'s nights are not part of the usual', C.usualNight(typedHistory(() => 7, 0, 6), { now: NOW }).n === 0);
  const rows = hs => hs.map(h => ({ h }));
  const less = C.againstUsual(rows([6.25, 6.25, 6.25, 6.25, null, null, null]), u);
  ok('four nights an hour short: 4 h less, missing nights left out (not counted as 0)', less.status === 'ready' && less.id === 'less' && less.n === 4 && Math.abs(less.totalH + 4) < 1e-9, less);
  ok('within 20 min a night reads as about your usual', C.againstUsual(rows([7.5, 7, 7.25, 7.4]), u).id === 'about' && C.againstUsual(rows([8.25, 8.25, 8.25, 8.25]), u).id === 'more');
  ok('3 nights: no comparison', C.againstUsual(rows([5, 5, 5]), u).status === 'few');
  ok('no usual yet: says learning', C.againstUsual(rows([5, 5, 5, 5]), { status: 'learning', n: 3, need: 10 }).status === 'learning'); }

/* ---------- the week in words ---------- */
{ const w = C.weekSummary({}, { now: NOW });
  ok('empty state: says what to do, no numbers', w.n === 0 && w.avg === null && w.lines.length === 1 && /Add last night/.test(w.lines[0]) && w.headline === 'No nights yet'); }
{ const S = typedHistory(() => 7.5);
  S.health = health([dev(1, 6, 23, 0), dev(2, 6.5, 23, 20), dev(3, 6, 22, 50), dev(5, 7, 23, 10), dev(6, 6.5, 23, 0)]);
  const w = C.weekSummary(S, { now: NOW }), all = w.lines.join(' ');
  ok('week: 5 of 7 nights, average over the nights that exist only', w.n === 5 && w.avg === 6.4 && w.min === 6 && w.max === 7 && /5 of the last 7 nights/.test(all) && /last night is not in yet/.test(all), w.lines);
  ok('week: against the usual, in hours and minutes, with the usual stated', w.vs.id === 'less' && /5 h 30 min less sleep than your usual across those 5 nights/.test(all) && /usual night is 7 h 30 min/.test(all), w.lines);
  ok('week: bed and wake times with their spread and a label', /Bed time around 23:0\d, give or take \d+ min; wake time around/.test(all) && /Very steady|Steady/.test(all), w.lines);
  ok('week: the missing night is named and said to be left out', w.missing.length === 1 && w.missing[0] === day(4) && /No record: .*18 Dec/.test(all) && /never guessed/.test(all), w.lines);
  ok('week: says where the hours came from', /5 nights from your device/.test(all));
  ok('week: no score, no verdict word, no banned word', !/\b(score|\/100|good|bad|poor|great|excellent|accurate|accuracy|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i.test(all + w.headline), all);
  const before = recoveryScore(S, NOW), S3 = JSON.parse(JSON.stringify(S)); delete S3.sleepLog;
  ok('the weekly Recovery number does not move with typed nights (only its separate sleep line reads hours)', before.score === recoveryScore(S3, NOW).score, [before.score, recoveryScore(S3, NOW).score]); }
{ const S = { sleepLog: { nights: {} } }; C.saveNight(S, today, { hours: 7 }, { now: NOW }); C.saveNight(S, day(1), { hours: 6 }, { now: NOW });
  const w = C.weekSummary(S, { now: NOW }), all = w.lines.join(' ');
  ok('two nights: counted, no average, no comparison, plain reasons', w.avg === null && /An average needs 4 nights; there are 2/.test(all) && /No bed or wake times yet/.test(all) && /2 typed/.test(all) && !/usual/.test(all), w.lines); }

/* ---------- adult reference and the persistent line ---------- */
ok('adult line: only when the usual is known and under 7 h', /7 hours or more/.test(C.adultLine({ status: 'ready', h: 6.2 }, 30)) && C.adultLine({ status: 'ready', h: 7 }, 30) === null && C.adultLine({ status: 'learning' }, 30) === null);
ok('adult line: never for under-18s; shown when age is not set', C.adultLine({ status: 'ready', h: 6 }, 16) === null && C.adultLine({ status: 'ready', h: 6 }, null) !== null && C.adultLine({ status: 'ready', h: 6 }, 18) !== null);
{ const short = typedHistory(() => 5.5, 0, 27), line = C.persistentLine(short, { now: NOW });
  ok('four weeks under 6 h: one line that suggests a doctor and names no condition', /talking to a doctor/.test(line) && !/insomnia|apnoea|apnea|disorder|condition|diagnos|treat|depress/i.test(line), line);
  ok('three short weeks, or one week at 6 h or more, or a week with too few nights: no line', C.persistentLine(typedHistory(() => 5.5, 0, 20), { now: NOW }) === null && C.persistentLine(typedHistory(n => (n < 7 ? 6 : 5.5), 0, 27), { now: NOW }) === null && C.persistentLine(typedHistory(n => (n >= 7 && n < 11 ? null : 5.5), 0, 27), { now: NOW }) === null);
  ok('nothing logged: no line', C.persistentLine({}, { now: NOW }) === null); }

/* ---------- heart readings by day ---------- */
{ const rhr = {}, hrv = {};
  for (let n = 0; n < 28; n++) if (n !== 3 && n !== 4) rhr[day(n)] = { value: n < 7 ? 58 : 54, source: 'watch', sourceName: 'Apple Watch', n: 1 };
  rhr[day(2)] = { value: 70, source: 'ring', sourceName: 'Oura', n: 1 }; // a second device on one day
  for (const n of [0, 1]) hrv[day(n)] = { value: 40 + n, source: 'watch', sourceName: 'Apple Watch', n: 3 };
  const S = { health: { data: { daily: { resting_hr: rhr }, nightly: { hrv_sdnn: hrv, hrv_rmssd: {} } } }, vitals: [{ kind: 'hrv', rmssd: 35, at: at(0, 7) }, { kind: 'hrv', rmssd: 39, at: at(0, 7, 30) }, { kind: 'hr', bpm: 60, at: at(0, 7) }, { kind: 'hrv', rmssd: 50, at: NOW + DAY }] };
  const t = C.heartTrend(S, { now: NOW });
  ok('resting heart rate: 28 day rows, gaps left as gaps', t.rhr.rows.length === 28 && t.rhr.rows.filter(r => r.value == null).length === 3 && t.rhr.n === 25, t.rhr.n);
  ok('one source only: the other device\'s reading is left out and named', t.rhr.rows.find(r => r.day === day(2)).value === null && t.rhr.others.join() === 'Oura' && t.rhr.source === 'Apple Watch');
  ok('last 7 days against the 3 weeks before', t.rhr.recentAvg === 58 && t.rhr.beforeAvg === 54 && t.rhr.last.day === today);
  ok('HRV keeps its own measure name; two readings give no average', t.hrv.name === 'HRV (SDNN)' && t.hrv.recentAvg === null && t.hrv.n === 2);
  ok('camera HRV is its own line: the latest reading of the day, future entries ignored', t.camera.n === 1 && t.camera.last.value === 39 && /camera/.test(t.camera.name));
  const line = C.heartLine(t.rhr);
  ok('heart line: latest, comparison, gaps and the other device, with no verdict', /Latest 58 bpm/.test(line) && /about 58 bpm; the 3 weeks before, about 54 bpm/.test(line) && /3 days of the last 28 have no reading/.test(line) && /Oura are not mixed in/.test(line) && !/\b(good|bad|high|low|normal|risk)\b/i.test(line), line);
  ok('heart line with too few readings says what is needed', /an average needs 3/.test(C.heartLine(t.hrv)));
  ok('nothing at all: any is false', C.heartTrend({}, { now: NOW }).any === false && C.heartLine(null) === ''); }

/* ---------- guards ---------- */
ok('every source line is shown without a banned word', C.SOURCES.length === 3 && !C.SOURCES.some(s => /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i.test(s)));
{ const sync = fs.readFileSync(new URL('../js/sync.js', import.meta.url), 'utf8'), core = fs.readFileSync(new URL('../js/sleep-core.js', import.meta.url), 'utf8'), ui = fs.readFileSync(new URL('../js/sleep-ui.js', import.meta.url), 'utf8');
  ok('privacy: the sync code never reads the typed-night store', !/sleepLog/.test(sync));
  ok('privacy: the sleep files make no network call and use no browser storage of their own', !/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|indexedDB|navigator\.share|clipboard/.test(core + ui));
  ok('app text in the sleep files has no banned word', !/\b(accurate|accuracy|validated|diagnos(e|es|ed|ing)|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i.test((core + ui).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))); }

// 28 Dec 2026 (QK: "I tried adding my sleep manually but it is not being saved"): one typed night shows on Home, and a later tap keeps typed hours.
{ const H = await import('../js/homecard.js'), R = await import('../js/readyone.js'), S = { sleepLog: { nights: {} } };
  C.saveNight(S, DIN.localDay(NOW), { bed: '23:00', wake: '06:30' }, { now: NOW });
  const w = DIN.sleepWindow(S, { now: NOW }), tile = x => H.scoreTiles({}, { detail: { sleepH: x.h, sleep: x } }, {}).find(t => t.key === 'sleep'), t = tile(w);
  ok('one night: still no average, but that night is there', w.h === null && w.one === 7.5, w);
  ok('one night: Home shows its hours and says it is one night', t.value === 7.5 && /one night so far/.test(t.label) && !/a night/.test(t.label), t);
  C.saveNight(S, DIN.addDay(DIN.localDay(NOW), -1), { hours: 6.5 }, { now: NOW }); const w2 = DIN.sleepWindow(S, { now: NOW });
  ok('two nights: the average, as before', w2.h === 7 && w2.one === undefined && /about 7 hours a night/.test(tile(w2).label), w2);
  ok('no night: still empty', tile(DIN.sleepWindow({}, { now: NOW })).value === null);
  const had = { at: NOW, sleepH: 6.5, sleepFix: { from: 5, at: NOW }, stress: 4 }, e = { ...R.feelEntry('great', NOW), ...R.keptSleep(had) };
  ok('a tap on Great keeps the hours typed earlier, and only those', e.sleepH === 6.5 && e.sleepFix.from === 5 && e.feel === 'great' && e.stress === 2, e);
  ok('nothing typed, nothing kept', Object.keys(R.keptSleep({ sleepH: null })).length === 0 && Object.keys(R.keptSleep(undefined)).length === 0); }

console.log(fail ? `sleep-core: ${fail} of ${pass + fail} FAILED` : `sleep-core: all ${pass} pass`); process.exit(fail ? 1 : 0);
