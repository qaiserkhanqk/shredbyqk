// Sleep and mood by day for Recent changes and the monthly report (17 Dec 2026, owner's brief §5A). Synthetic data only.
// Run: TZ=Asia/Dubai node tests/daily-inputs.test.mjs
import * as D from '../js/daily-inputs.js';
import { recentChanges } from '../js/healthhub.js';
import { buildReport } from '../js/brain-report.js';
// 22 Dec 2026: the scenario is a member whose phone is on Dubai time: T() below writes every instant at a stated UTC
// offset, and a typed check-in has no zone of its own, so the app dates it on the phone's clock (js/daily-inputs.js
// localDay). The phone's zone is therefore part of the scenario: set it. Before, 3c failed on a Los Angeles machine,
// where 10:00 and 12:00 Dubai fall on two phone days.
process.env.TZ = 'Asia/Dubai';
let n = 0, f = 0; const ok = (m, c, d = '') => { n++; if (!c) { f++; console.log('FAIL', m, d === '' ? '' : JSON.stringify(d)); } else console.log('ok  ', m); };
const T = (k, h = 7, m = 0, off = 4) => Date.parse(`${k}T00:00:00Z`) + ((h - off) * 60 + m) * 60e3; // local time in UTC+off
const NOW = T('2026-12-17', 14), TODAY = '2026-12-17';
const day = b => D.addDay(TODAY, -b);
const night = (wakeKey, h, { endH = 7, off = 4, tz = 240 } = {}) => [D.addDay(wakeKey, -1), { asleepMin: Math.round(h * 60), start: T(wakeKey, endH, 0, off) - h * 3600e3, end: T(wakeKey, endH, 0, off), source: 'watch', sourceName: 'Apple Watch', ...(tz == null ? {} : { tz }) }];
const facts = (S, now = NOW) => { const sl = D.sleepByWakeDay(S, { now }); return { moods: D.moodByDay(S.moodLog, { now }).moods, sleep: [...sl.recorded, ...sl.reported], today: TODAY }; };
const typed = (b, h, hour = 8) => ({ at: T(day(b), hour), sleepH: h });

/* ---- 1. The reproduced defect: old watch nights no longer hide two weeks of typed hours ---- */
{
  const readiness = [0, 1, 2].map(b => typed(b, 8)).concat([7, 8, 9].map(b => typed(b, 7)));
  const old = Object.fromEntries([40, 41, 42, 43, 44, 45, 46].map(b => night(day(b), 6)));
  const S = { readiness, health: { data: { nights: old } } };
  const r = recentChanges(facts(S));
  ok('1a typed 8 h this week and 7 h before still show with seven watch nights from 40+ days ago', r.length === 1 && /Sleep up to 8\.0 h this week/.test(r[0].title) && /7\.0 h the week before/.test(r[0].sub), r);
  ok('1b the line says the hours were typed (reported, not recorded)', /typed in check-ins/.test(r[0]?.sub || ''), r);
  // The all-time rule it replaces: 7 nights >= 6 typed picked the watch, which had nothing in the fortnight.
  const allTime = Object.keys(old).length >= readiness.length ? 'recorded' : 'reported';
  ok('1c (before) the all-time count picked the watch', allTime === 'recorded');
  ok('1d (after) the pick is made inside the fortnight', D.pickSleepSource(D.sleepByWakeDay(S, { now: NOW }), d => d >= day(13) && d <= TODAY) === 'reported');
}

/* ---- 2. Wake date: one verified date per night ---- */
{
  const S = { health: { data: { nights: Object.fromEntries([night('2026-12-16', 7.5)]) } } };
  const w = D.sleepByWakeDay(S, { now: NOW }).recorded;
  ok('2a a night labelled 15 Dec that ends on the morning of 16 Dec belongs to 16 Dec', w.length === 1 && w[0].day === '2026-12-16' && w[0].h === 7.5, w);
  // Shift work: night shift, then sleep 09:00–16:00 the same day; the label (start minus 12 h) is the evening before.
  const shift = { asleepMin: 420, start: T('2026-12-16', 9), end: T('2026-12-16', 16), source: 'watch', tz: 240 };
  const sw = D.sleepByWakeDay({ health: { data: { nights: { '2026-12-15': shift } } } }, { now: NOW }).recorded;
  ok('2b shift work: a day sleep after a night shift belongs to the day it ends', sw.length === 1 && sw[0].day === '2026-12-16', sw);
  // Two sleeps waking on the same date (night sleep, then an afternoon block labelled the next night): the longer one.
  const two = { '2026-12-14': { asleepMin: 300, start: T('2026-12-15', 2), end: T('2026-12-15', 7), source: 'watch', tz: 240 }, '2026-12-15': { asleepMin: 180, start: T('2026-12-15', 14), end: T('2026-12-15', 17), source: 'watch', tz: 240 } };
  const tw = D.sleepByWakeDay({ health: { data: { nights: two } } }, { now: NOW });
  ok('2c two sleeps waking on one date count once (the longer), and the duplicate is counted', tw.recorded.length === 1 && tw.recorded[0].h === 5 && tw.dropped.duplicate === 1, tw);
  // Travel: recorded in Singapore (UTC+8), phone now on Dubai time. The wake date is the Singapore date.
  const sg = { '2026-12-10': { asleepMin: 360, start: T('2026-12-11', 0, 30, 8), end: T('2026-12-11', 6, 30, 8), source: 'watch', tz: 480 } };
  const tr = D.sleepByWakeDay({ health: { data: { nights: sg } } }, { now: NOW }).recorded;
  ok('2d travel: the wake date is taken in the zone the night was recorded in', tr.length === 1 && tr[0].day === '2026-12-11', tr);
  // An end that does not fit its label (a clock jump) or no end at all is dropped, never guessed.
  const bad = { '2026-12-01': { asleepMin: 400, end: T('2026-12-09', 7), tz: 240 }, '2026-12-02': { asleepMin: 400 } };
  const bd = D.sleepByWakeDay({ health: { data: { nights: bad } } }, { now: NOW });
  ok('2e an end outside the label and a missing end are dropped as unverified', !bd.recorded.length && bd.dropped.unverified === 2, bd);
}

/* ---- 3. Invalid and future readings ---- */
{
  const S = {
    readiness: [typed(0, 0), typed(1, -2), typed(2, 30), typed(3, 'x'), { at: NOW + 864e5, sleepH: 7 }, { at: T(day(4), 7), sleepH: null }, typed(5, 7, 10), typed(5, 6, 12)],
    health: { data: { nights: { '2026-12-17': { asleepMin: 420, start: NOW + 3600e3, end: NOW + 8 * 3600e3, tz: 240 }, '2026-12-10': { asleepMin: 2000, end: T('2026-12-11', 7), tz: 240 } } } },
  };
  const r = D.sleepByWakeDay(S, { now: NOW });
  ok('3a zero, negative, over 16 h and non-numbers are invalid; a blank is not a reading', r.dropped.invalid === 5 && !r.reported.some(x => x.day === day(4)), r.dropped);
  ok('3b future check-ins and nights that have not ended are dropped', r.dropped.future === 2, r.dropped);
  ok('3c two check-ins on one day keep the later one', r.reported.length === 1 && r.reported[0].h === 6 && r.dropped.duplicate === 1, r.reported);
}

/* ---- 4. Mixed sources and a change of source between the weeks ---- */
{
  // A watch every night of both weeks plus a few typed hours: the watch is compared with itself.
  const nights = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(b => night(day(b), b < 7 ? 7 : 6.5)));
  const S = { health: { data: { nights } }, readiness: [0, 1, 2, 7, 8, 9].map(b => typed(b, 9)) };
  const r = recentChanges(facts(S));
  ok('4a mixed sources: the input with more days in both weeks is used, never added together', r.length === 1 && /Sleep up to 7\.0 h/.test(r[0].title) && /6\.5 h the week before/.test(r[0].sub) && /recorded by your watch or phone/.test(r[0].sub), r);
  // A new watch this week, typed hours the week before: not compared, and the card says why.
  const S2 = { health: { data: { nights: Object.fromEntries([0, 1, 2, 3].map(b => night(day(b), 7))) } }, readiness: [7, 8, 9, 10].map(b => typed(b, 8)) };
  const r2 = recentChanges(facts(S2));
  ok('4b a source change between the weeks is said plainly instead of a line', r2.length === 1 && /not compared/.test(r2[0].title) && /recorded by your watch or phone/.test(r2[0].sub) && /typed in check-ins/.test(r2[0].sub) && !/up|down/.test(r2[0].title), r2);
  // Mixed within each week with neither input reaching 3 nights in both weeks.
  const S3 = { health: { data: { nights: Object.fromEntries([0, 1, 7, 8].map(b => night(day(b), 7))) } }, readiness: [2, 3, 9, 10].map(b => typed(b, 8)) };
  const r3 = recentChanges(facts(S3));
  ok('4c each week a mix with neither input in both weeks: not compared, with the reason', r3.length === 1 && /not compared/.test(r3[0].title) && /mixes/.test(r3[0].sub), r3);
  // The house list of words never shown (built from parts so this file does not carry them itself).
  const NEVER = new RegExp(['better', 'worse', 'improv', 'declin', 'diag' + 'nos', 'accu' + 'rate', 'valid' + 'ated', 'tre' + 'at', 'cu' + 're'].join('|'), 'i');
  ok('4d no judgement or medical words in any of these', ![r, r2, r3].some(x => NEVER.test(JSON.stringify(x))));
}

/* ---- 5. Missing nights and the three-day floor ---- */
{
  const S = { health: { data: { nights: Object.fromEntries([0, 3, 7, 8, 9, 12].map(b => night(day(b), 7))) } } };
  ok('5a two valid nights this week (gaps on the other days) shows nothing', recentChanges(facts(S)).length === 0);
  const S2 = { health: { data: { nights: Object.fromEntries([0, 3, 5, 7, 9, 12].map(b => night(day(b), 7))) } } };
  const r = recentChanges(facts(S2));
  ok('5b three scattered nights in each week are enough, and an unchanged figure is said plainly', r.length === 1 && /about the same: 7\.0 h/.test(r[0].title), r);
  const S3 = { health: { data: { nights: Object.fromEntries([0, 1, 2, 7, 8].map(b => night(day(b), 7)).concat([[D.addDay(day(9), -1), { asleepMin: 420, end: NaN }]])) } } };
  ok('5c a night that cannot be dated does not make up the third day', recentChanges(facts(S3)).length === 0);
}

/* ---- 6. Self-reported mood: the same checks ---- */
{
  const e = (b, mood, h = 12) => ({ day: day(b), at: T(day(b), h), mood });
  const log = [e(0, 4), e(1, 4), e(2, 4), e(2, 2, 9), e(3, 7), e(4, 2.5), { day: D.addDay(TODAY, 1), at: NOW + 864e5, mood: 5 }, e(7, 3), e(8, 3), e(9, 3)];
  const m = D.moodByDay(log, { now: NOW });
  ok('6a mood: out-of-range, fractional and future check-ins are dropped; one a day, the later', m.moods.length === 6 && m.dropped.invalid === 2 && m.dropped.future === 1 && m.dropped.duplicate === 1 && m.moods.find(x => x.day === day(2)).mood === 4, m);
  const r = recentChanges(facts({ moodLog: log }));
  ok('6b mood line from valid days only, labelled as check-ins', r.length === 1 && /Mood up to 4\.0\/5/.test(r[0].title) && /3\.0\/5 the week before · from your mood check-ins/.test(r[0].sub), r);
  const thin = [e(0, 4), e(1, 4), e(3, 9), e(7, 3), e(8, 3), e(9, 3)];
  ok('6c invalid days never make up the three-day floor', recentChanges(facts({ moodLog: thin })).length === 0);
}

/* ---- 7. The monthly report reads sleep the same way ---- */
{
  // November: six typed nights (7 h) and five watch nights (6 h) from different days. The input with more days wins,
  // exactly as Recent changes picks inside its fortnight; days are wake dates in both.
  const nights = Object.fromEntries([3, 4, 5, 6, 7].map(d => night(`2026-11-${String(d).padStart(2, '0')}`, 6)));
  const readiness = [10, 11, 12, 13, 14, 15].map(d => ({ at: T(`2026-11-${d}`, 8), sleepH: 7 }));
  const rep = buildReport({ profile: {}, health: { data: { nights } }, readiness }, { now: T('2026-11-30', 20), month: '2026-11' });
  const rc = rep.features.find(x => x.id === 'recovery');
  const avgSleep = x => x?.metrics?.find(m => m.label === 'Average sleep')?.value;
  ok('7a monthly report: the input with more days in the month (typed, 7 h), not a blend', avgSleep(rc) === 7, rc);
  const fut = buildReport({ profile: {}, readiness: readiness.concat([25, 26, 27].map(d => ({ at: T(`2026-11-${d}`, 8), sleepH: 1 }))) }, { now: T('2026-11-20', 20), month: '2026-11' });
  ok('7b monthly report: future readings are dropped there too', avgSleep(fut.features.find(x => x.id === 'recovery')) === 7, fut.features);
}

console.log(f ? `daily-inputs: ${f} FAILED of ${n}` : `daily-inputs: all ${n} pass`); if (f) process.exit(1);
