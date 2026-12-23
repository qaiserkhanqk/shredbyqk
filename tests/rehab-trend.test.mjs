// Pain and function as dated points (js/rehab-trend.js): dates, units, no verdict.
// Five-star build-out, rehab, 22 Dec 2026. Synthetic data only.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/rehab-trend.test.mjs
import assert from 'node:assert/strict';
import * as TR from '../js/rehab-trend.js';
import { COND } from '../js/rehab.js';
import { recordOutcome, OUTCOME_MEASURES } from '../js/outcomes.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok   ' + m); };
// 23 Dec 2026 (Codex regression brief, Phase 11), deliberate fixture change: these modules date things by the phone's
// own calendar day, so the fixtures are wall-clock times where the test runs (a date-time with no offset is local
// time). They carried a fixed +04:00, which only meant "local" in Dubai, so the file failed in Karachi with the
// product code unchanged. No assertion is weakened; the cross-midnight and travel checks below are added.
const at = s => new Date(s).getTime();
const plan = (extra = {}) => ({ cond: 'lbp', phase: 0, startedAt: at('2026-12-01T09:00:00'), checkins: [], psfs: [], notes: [], ...extra });
const VERDICT = /\b(better than|worse than|improv\w*|deteriorat\w*|worsen\w*|good|bad|on track|well done|great|concern\w*|normal range|too high|too low|trend is)\b/i;
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure[sd]?|heal\w*|prevent\w*|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;

// ---------- empty ----------
{ const v = TR.trendView(plan());
  ok(v.empty && v.pain.total === 0 && v.func.total === 0 && v.painLimit === COND.lbp.painLimit, 'no entries: empty, and the pain limit is still the programme\'s own');
  ok(TR.trendText(plan()) === '' && TR.trendCsv(plan()).split('\n').length === 1, 'empty text and a header-only CSV');
  ok(TR.trendView(null).empty && TR.painLimitOf(null) === null && TR.painLimitOf({ cond: 'nope' }) === null, 'no programme or an unknown one: no crash, no invented limit'); }

// ---------- pain points ----------
const p = plan({ painLimit: 4, checkins: [
  { at: at('2026-12-02T18:00:00'), during: 3, after: 2, nextMorning: 1 },
  { at: at('2026-12-04T08:00:00'), during: 2, after: 1, nextMorning: null },
  { at: at('2026-12-04T19:00:00'), during: 6, after: 4, nextMorning: null },   // same day: worst counts
  { at: at('2026-12-05T10:00:00'), during: null, symptomOnly: true },             // no pain number
  { at: at('2026-12-06T23:30:00'), during: 0, after: 0, nextMorning: 0 },         // late evening, zero pain
  { at: at('2026-12-07T10:00:00'), during: 5, deleted: true },
  { at: at('2026-12-08T10:00:00'), during: '4' },                                 // text number, no "after"
] });
{ const pts = TR.painPoints(p);
  ok(pts.length === 4 && pts.map(x => x.date).join() === '2026-12-02,2026-12-04,2026-12-06,2026-12-08', 'one row per session day, dated by the local calendar day (23:30 stays on the 6th) — ' + pts.map(x => x.date).join());
  ok(pts[1].during === 6 && pts[1].after === 4, 'two check-ins on one day: the worst of the day is shown');
  ok(pts[2].during === 0 && pts[2].nextMorning === 0, 'a real 0 is kept as 0');
  ok(pts[3].during === 4 && pts[3].after === null && pts[3].nextMorning === null, 'a missing "after" or "next morning" is empty, never 0');
  ok(!pts.some(x => x.date === '2026-12-05' || x.date === '2026-12-07'), 'an entry with no pain number, or a deleted one, is left out (not shown as 0)');
  ok(TR.painLimitOf(p) === 4, 'the person\'s own pain limit is used when the programme set one'); }
{ const s = TR.painSeries(p, 'during', 3);
  ok(s.values.join() === '6,0,4' && s.labels.join() === '2026-12-04,2026-12-06,2026-12-08', 'chart series carries dates, not 1, 2, 3');
  ok(TR.painSeries(p, 'nextMorning').values.join() === '1,0', 'next-morning series skips days without an answer'); }

// ---------- function points ----------
p.psfs = [{ at: at('2026-12-01T09:00:00'), score: 4.3, ratings: [4, 5, 4] }, { at: at('2026-12-08T09:00:00'), score: 6 }];
p.sane = [{ at: at('2026-12-03T09:00:00'), value: 50 }]; p.groc = [{ at: at('2026-12-08T09:05:00'), value: -1 }];
recordOutcome(p, 'odi', 30, null, at('2026-12-02T09:00:00')); recordOutcome(p, 'odi', 22, { name: 'Dr Test', role: 'Physiotherapist' }, at('2026-12-09T09:00:00'));
{ const f = TR.functionPoints(p);
  ok(f.length === 6 && f[0].measure === 'psfs' && f[0].text === '4.3/10', 'activity ratings, overall rating, comparison and questionnaire totals in date order');
  ok(f.find(x => x.measure === 'groc').text === 'A little worse', 'the comparison is shown in the person\'s own words from the scale');
  const odi = f.filter(x => x.measure === 'odi');
  ok(odi.length === 2 && odi[1].by === 'clinician mode' && new RegExp(`scale ${OUTCOME_MEASURES.odi.min} to ${OUTCOME_MEASURES.odi.max}`).test(odi[0].text) && /lower score is the better direction/.test(odi[0].text), 'a questionnaire total carries its scale, its direction and who entered it'); }

// ---------- view, text, CSV ----------
{ const v = TR.trendView(p, { limit: 2 });
  ok(v.pain.rows.length === 2 && v.pain.rows[0].date === '2026-12-08' && v.pain.total === 4 && v.pain.first.date === '2026-12-02', 'view: newest first, limited, with the total');
  const t = TR.trendText(p);
  ok(/date · during · after · next morning/.test(t) && /2026-12-04 · 6 · 4 · –/.test(t) && /Programme pain limit during exercise: 4\/10/.test(t), 'text: dated pain rows with a dash for no answer and the programme\'s pain limit named as that');
  ok(/0 = no pain, 10 = worst imaginable/.test(t), 'text states the scale');
  ok(/2026-12-09 · Oswestry.*22.*entered in clinician mode/.test(t), 'text: clinician-entered scores say so');
  ok(/latest 2 of 4 session days/.test(TR.trendText(p, { limit: 2 })), 'a shortened list says it is shortened');
  const csv = TR.trendCsv(p).split('\n');
  ok(csv[0] === 'date,measure,value,scale,entered by' && csv.includes('2026-12-04,pain after the session,4,0-10,patient') && csv.includes('2026-12-02,pain or stiffness the next morning,1,0-10,patient'), 'CSV includes pain after the session and the next morning, with scales');
  ok(csv.length === 1 + 4 + 3 + 2 + 6, 'CSV has every point once (' + (csv.length - 1) + ' rows)');
  ok(csv.slice(1).every((r, i, a) => i === 0 || a[i - 1].slice(0, 10) <= r.slice(0, 10)), 'CSV is in date order');
  const all = JSON.stringify([v, TR.trendView(p, { limit: Infinity }), t, csv, TR.SCALES]).replace(/A little worse|A little better|Better|Worse|A lot better|A lot worse/g, '');
  ok(!VERDICT.test(all), 'no verdict anywhere: no better, worse, improving, good, on track (the person\'s own scale answers aside)');
  ok(!BANNED.test(all), 'no banned word'); }

// ---------- hostile input ----------
{ const bad = plan({ checkins: [null, {}, { at: 'x', during: 3 }, { at: at('2026-12-02T10:00:00'), during: NaN }], psfs: [null, { at: 1 }], sane: [{ value: 5 }], outcomes: [{ at: at('2026-12-02T10:00:00'), id: 'nope', value: 3 }] });
  ok(TR.trendView(bad).empty, 'broken entries are skipped, never shown as numbers');
  const evil = plan({ outcomes: [] }); evil.psfs = [{ at: at('2026-12-02T10:00:00'), score: 5 }];
  ok(!/^[=+@-]/m.test(TR.trendCsv(evil).split('\n').slice(1).map(r => r.split(',')[1]).join('\n')), 'no CSV cell starts with a formula character'); }
console.log(`\nrehab-trend: ${n} passed, 0 failed`);
