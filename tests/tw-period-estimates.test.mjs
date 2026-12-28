// Twin brief, requirement 19: period estimates (25 Dec 2026). A BASELINE, not an accuracy result.
//
// The dates-only method (js/cycle/predict.js) and its abstention are kept as they are. This file recreates the
// validation kit's X6 replay (cross-probe.mjs): three groups of 500 synthetic histories, six prior cycles then a
// seventh outcome, every length an independent uniform draw from the group's list, ONE continuous random stream from
// seed 24377, each history starting on 2025-01-01, groups in this order:
//   narrow            [26,27,28,29,30]
//   variable          [22,25,29,33,36,39]
//   highly variable   [22,24,28,34,40,44]
// It reports, separately: coverage (the outcome fell inside the window shown), window width, absolute date error of
// the "most likely" date, the share within ±2 days, and the withheld cases. The v331 counts were 477/500, 272/500 and
// 149/306 with 194 withheld; they are pinned here so a change to the method shows up as a changed baseline.
//
// THESE ARE SYNTHETIC COUNTS. Uniform draws are not how real cycles behave. They cannot establish accuracy for real
// members, in Pakistan, the UAE or anywhere. The app's own figure (about 8 in 10, heldOutCoverage 0.835) is coverage of
// a window in one research dataset: not exact-day accuracy, not ovulation accuracy, not a guarantee. Nothing here may
// be quoted in the app.
// Run: TZ=Asia/Dubai node tests/tw-period-estimates.test.mjs   (and TZ=Asia/Karachi)
import * as M from '../js/cycle/model.js';
import * as PR from '../js/cycle/predict.js';
import * as D from '../js/cycle/dates.js';
import * as CK from '../js/cycle/checkins.js';
import * as CS from '../js/cycle/status.js';
import * as PG from '../js/cycle/pregnancy.js';
import { readFileSync, readdirSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 700)}` : ''}`); } };
const AT = '2024-11-10T01:00:00Z', FAR = '2026-12-25';
function history(lengths, start = '2025-01-01') {
  const s = M.blankState('synthetic'); M.giveConsent(s, AT);
  let t = start; M.logPeriodStart(s, t, { today: FAR, at: AT });
  for (const l of lengths) { t = D.addDays(t, l); M.logPeriodStart(s, t, { today: FAR, at: AT }); }
  return { s, last: t };
}

/* ================= The replay: 3 × 500, one stream, seed 24377 ================= */
let seed = 24377;
const rnd = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
const GROUPS = [['narrow', [26, 27, 28, 29, 30]], ['variable', [22, 25, 29, 33, 36, 39]], ['highly variable', [22, 24, 28, 34, 40, 44]]];
const rows = [];
for (const [name, list] of GROUPS) {
  const pick = () => list[Math.floor(rnd() * list.length)];
  let shown = 0, covered = 0, widthSum = 0, errSum = 0, within2 = 0, exact = 0; const withheld = {}, errs = [];
  for (let j = 0; j < 500; j++) {
    const lens = Array.from({ length: 6 }, pick), { s, last } = history(lens);
    const est = PR.estimateNext(s, last);
    const actual = D.addDays(last, pick()); // the seventh outcome: drawn after the estimate, from the same stream
    if (!est.rangeStart || !est.rangeEnd) {
      withheld[est.status] = (withheld[est.status] || 0) + 1;
      if (est.typicalDate || est.singleDate || est.live) withheld.leaked = (withheld.leaked || 0) + 1; // an abstention must carry no date at all
      continue;
    }
    shown++; widthSum += 1 + D.diffDays(est.rangeStart, est.rangeEnd);
    if (est.rangeStart <= actual && actual <= est.rangeEnd) covered++;
    const e = Math.abs(D.diffDays(est.typicalDate, actual)); errs.push(e); errSum += e; if (e <= 2) within2++; if (e === 0) exact++;
  }
  errs.sort((a, b) => a - b);
  rows.push({ group: name, histories: 500, shown, withheld: 500 - shown, withheldWhy: withheld, covered, coverage: `${covered}/${shown}`, meanWidthDays: +(widthSum / shown).toFixed(2),
    meanAbsErrorDays: +(errSum / shown).toFixed(2), medianAbsErrorDays: errs[errs.length >> 1], within2Days: `${within2}/${shown}`, exactDay: `${exact}/${shown}` });
}
console.log('tw-period-estimates · SYNTHETIC BASELINE (seed 24377) · not an accuracy result · ' + Intl.DateTimeFormat().resolvedOptions().timeZone);
for (const r of rows) console.log(`  ${r.group.padEnd(16)} coverage ${r.coverage.padEnd(8)} width ${String(r.meanWidthDays).padEnd(6)} abs. date error mean ${String(r.meanAbsErrorDays).padEnd(5)} median ${String(r.medianAbsErrorDays).padEnd(3)} within ±2 days ${r.within2Days.padEnd(8)} exact day ${r.exactDay.padEnd(8)} withheld ${r.withheld} ${JSON.stringify(r.withheldWhy)}`);

const [A, B, C] = rows;
ok('baseline, narrow: a forecast for all 500; 477 outcomes inside the window; mean width 6.08 days', A.shown === 500 && A.covered === 477 && A.meanWidthDays === 6.08 && A.withheld === 0, A);
ok('baseline, variable: a forecast for all 500; 272 outcomes inside the window; mean width 12.82 days', B.shown === 500 && B.covered === 272 && B.meanWidthDays === 12.82 && B.withheld === 0, B);
ok('baseline, highly variable: 306 forecasts, 149 inside the window (mean width 15.02 days); 194 withheld', C.shown === 306 && C.covered === 149 && C.meanWidthDays === 15.02 && C.withheld === 194, C);
ok('abstention is kept: every withheld case is "cycles vary too much", and carries no date of any kind', C.withheldWhy.too_variable === 194 && Object.keys(C.withheldWhy).join() === 'too_variable' && !rows.some(r => r.withheldWhy.leaked), C.withheldWhy);
ok('the five measures are reported separately for every group', rows.every(r => [r.covered, r.meanWidthDays, r.meanAbsErrorDays, r.medianAbsErrorDays].every(Number.isFinite) && /^\d+\/\d+$/.test(r.within2Days) && Number.isInteger(r.withheld)));
ok('sanity: the window is wider, and the date error larger, as the cycles vary more', A.meanWidthDays < B.meanWidthDays && B.meanWidthDays < C.meanWidthDays && A.meanAbsErrorDays < B.meanAbsErrorDays);
ok('sanity: exact-day hits are far rarer than window coverage (coverage is not exact-day accuracy)', rows.every(r => +r.exactDay.split('/')[0] < r.covered));
ok('the stream was continuous: 3 × 500 × 7 draws were taken from one seed', (() => { let s2 = 24377, k = 0; const r2 = () => ((s2 = (Math.imul(1664525, s2) + 1013904223) >>> 0) / 4294967296); for (; k < 3 * 500 * 7; k++) r2(); return s2 === seed; })());

/* ================= The cases the brief lists ================= */
{ // A missing entry: one period not logged looks like one cycle of twice the length. The app asks; it never assumes.
  const { s, last } = history([28, 28, 28, 28, 56]);
  const before = PR.estimateNext(s, last), q = CK.missedLogQuestion(s, last);
  ok('missing entry: no estimate is forced from the doubled gap (withheld), and she is asked whether a period was missed', before.status === 'too_variable' && !before.rangeStart && q?.kind === 'missedLog' && q.length === 56 && /Did you have a period in between/.test(q.text), { status: before.status, q });
  const periodsBefore = JSON.stringify(s.periods.map(p => p.start));
  ok('…asking changes nothing in her record', JSON.stringify(s.periods.map(p => p.start)) === periodsBefore);
  CK.answerMissedLog(s, q.periodId, true, { today: last, at: AT });
  const after = PR.estimateNext(s, last);
  ok('…her "yes" leaves that gap out, and the estimate comes from her real cycles', after.status === 'estimate' && after.lengths.join() === '28,28,28,28' && !!after.rangeStart, { status: after.status, lengths: after.lengths });
}
{ // Hormonal contraception: bleeds are described as a bleed pattern, never as a natural cycle.
  const { s, last } = history([28, 28, 28, 28, 28, 28]);
  s.setup = { contraception: 'pill', affects: [], at: AT };
  const st = CS.statusFor(s, last);
  ok('contraception: the status is hormonal; the page shows a bleed pattern, not a period prediction or phases', st.status === 'hormonal' && st.show.periodPrediction === 'bleed' && !st.show.phaseCards && !st.show.ovulationConfirm, st.show);
  M.setSituation(s, 'hormonalContraception', true);
  const e = PR.estimateNext(s, last);
  ok('contraception: the estimate carries the withdrawal-bleed note', e.notes.some(x => /withdrawal bleeds, not a natural cycle/.test(x)), e.notes);
}
{ // Pregnancy and after a birth: paused, then restarted only from periods after it.
  const { s, last } = history([28, 28, 28, 28, 28, 28]);
  M.setSituation(s, 'pregnant', true);
  const p = PR.estimateNext(s, last);
  ok('pregnant: estimates are paused, with no date', p.status === 'paused' && !p.rangeStart && !p.typicalDate, { status: p.status });
  const b = history([28, 28, 28, 28, 28, 28]); const birth = D.addDays(b.last, 250);
  PG.startPostpartum(b.s, { birthDate: birth, today: D.addDays(birth, 1), at: AT });
  const day = D.addDays(birth, 60), e = PR.estimateNext(b.s, day);
  ok('after a birth: cycles from before it are not used; no estimate until periods return', e.status === 'none' && !e.rangeStart && /After a pregnancy/.test(e.detail), { status: e.status, detail: e.detail?.slice(0, 120) });
}
{ // Irregular cycles: the abstention text offers a check-in instead of a guess.
  const { s, last } = history([22, 44, 24, 40, 28, 44]);
  const e = PR.estimateNext(s, last);
  ok('irregular: withheld, with her own range stated and a check-in offered instead of a guess', e.status === 'too_variable' && !e.rangeStart && /between 22 and 44 days/.test(e.detail) && /Instead of a guess/.test(e.detail), e.detail);
  ok('boundary: a spread of exactly 20 days still gets a (wide) range; 21 days does not', !!PR.estimateNext(history([24, 44, 30, 30, 30, 30]).s, history([24, 44, 30, 30, 30, 30]).last).rangeStart && !PR.estimateNext(history([24, 45, 30, 30, 30, 30]).s, history([24, 45, 30, 30, 30, 30]).last).rangeStart);
}
{ // Goals unrelated to fertility: the estimate reads only her logged dates, and says nothing about fertility.
  const { s, last } = history([27, 28, 29, 28, 27, 29]);
  const e = PR.estimateNext(s, last);
  ok('the estimate takes her cycle record and a date, nothing else (no goal, no profile)', PR.estimateNext.length <= 2 && JSON.stringify(PR.estimateNext(structuredClone(s), last)) === JSON.stringify(e));
  ok('its wording has no fertility, ovulation or conception content, and no phase-based diet or training', !/fertil|ovulat|conceiv|pregnan|safe day|phase|train|diet|calorie/i.test(`${e.headline} ${e.detail}`), `${e.headline} ${e.detail}`);
  ok('every estimate says where the range comes from and that hers may differ', /research dataset/.test(e.detail) && /fairly regular cycles/.test(e.detail) && /earlier or later/.test(e.detail));
}

/* ================= No accuracy claim in app text ================= */
{
  const dir = new URL('../js/cycle/', import.meta.url);
  const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
  const files = readdirSync(dir).filter(f => f.endsWith('.js') && !['eval.js', 'synthpop.js'].includes(f)); // those two hold test-harness banners, not app text
  const hits = [];
  for (const f of files) for (const [i, line] of strip(readFileSync(new URL(f, dir), 'utf8')).split('\n').entries()) {
    if (/\b\d{2}(\.\d)?\s?%\s*(accura|of the time|correct)|\baccurate\b|\baccuracy\b|\bguaranteed? (to|that)\b|83\.5|7\.46/i.test(line) && !/not a guaranteed|no guarantee|not accurate|accuracy: /i.test(line)) hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 140)}`);
  }
  ok('no accuracy figure or promise in the Cycle screens\' own text', hits.length === 0, hits);
  ok('the one figure shown is coverage of a window in one named dataset, said with its limits', /about 8 in 10 next periods started inside a range like this/.test(PR.OUTSIDE_NOTE) && /one US study/.test(PR.OUTSIDE_NOTE) && /not a guaranteed date/.test(PR.DISCLAIMER) && /not known for very variable cycles, after a pregnancy or around the menopause/.test(PR.DISCLAIMER) && /cannot be used for contraception or to detect pregnancy/.test(PR.DISCLAIMER));
  ok('the synthetic counts in this file appear nowhere in the app', !files.some(f => /477\/500|272\/500|149\/306/.test(readFileSync(new URL(f, dir), 'utf8'))));
}
console.log(fails ? `tw-period-estimates: ${fails} of ${n} FAILED` : `tw-period-estimates: all ${n} pass`);
process.exit(fails ? 1 : 0);
