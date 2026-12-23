// Codex regression follow-up, 23 Dec 2026: readers of the cohort report (js/cohort.js cohortReport).
// Since Phase 6 a withheld, unfinished or unavailable measure has num: null and rate: null. A reader that prints the
// fields itself would show "null", "NaN" or "undefined". This file checks:
//   A. measureText (the shared wording) on every measure of real reports, in every status;
//   B. that every file which reads the report is known here and prints measures through measureText.
// A new reader makes B fail until it is checked and listed. Production functions only; synthetic members only.
// Run: node tests/codex-cohort-readers.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import * as C from '../js/cohort.js';

let fails = 0, n = 0;
const ok = (name, pass, detail) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`); };
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const at = (key, h = 12) => Date.parse(`${key}T${String(h).padStart(2, '0')}:00:00+04:00`);
const M = (start, rel, extra = {}) => ({ start, days: rel.map(r => C.addDaysKey(start, r)), route: 'physical', onboarded: true, ...extra });
const NOW = at('2026-12-17');
const BAD = /null|NaN|undefined|Infinity|\[object/;
const MEASURES = ['activation24h', 'activationDay01', 'D1', 'D7', 'D30', 'D90', 'week2', 'month1'];

/* ---------- A. The shared wording ---------- */
const reports = {
  // one returner in 20: D7 and week two withheld; activation24h unavailable (dates only)
  oneInTwenty: C.cohortReport(Array.from({ length: 20 }, (_, i) => M('2026-11-02', i === 0 ? [7] : [])), { now: NOW }),
  // nobody and everybody: shown as 0 and 20
  noneAndAll: C.cohortReport(Array.from({ length: 20 }, () => M('2026-11-02', [0, 7])), { now: NOW }),
  // a cohort that started this week: every later window still pending
  justStarted: C.cohortReport(Array.from({ length: 20 }, () => M('2026-12-14', [0])), { now: NOW }),
  // timestamps present: the elapsed 24-hour measure is worked out
  withTimes: C.cohortReport(Array.from({ length: 20 }, (_, i) => M('2026-11-02', [0], { startAt: at('2026-11-02', 9), firstActionAt: i < 12 ? at('2026-11-02', 11) : null })), { now: NOW }),
  // protection switched off on purpose: plain numbers
  raw: C.cohortReport(Array.from({ length: 20 }, (_, i) => M('2026-11-02', i === 0 ? [7] : [])), { now: NOW, minCell: 1 }),
};
const seen = new Set();
for (const [name, r] of Object.entries(reports)) {
  const texts = MEASURES.map(k => { seen.add(r[k]?.status); return [k, C.measureText(r[k])]; });
  ok(`R-A ${name}: every measure reads as words with no "null" or "NaN"`, texts.every(([, t]) => typeof t === 'string' && t.length > 0 && !BAD.test(t)), texts.filter(([, t]) => BAD.test(String(t))));
}
ok('R-A6 the fixtures cover every status a measure can have', ['final', 'suppressed', 'pending', 'unavailable'].every(s => seen.has(s)), [...seen]);
ok('R-A7 the brief\'s case: the withheld D7 says so and shows no count of one', /withheld/.test(C.measureText(reports.oneInTwenty.D7)) && !/\b1 of 20\b|\b5%/.test(C.measureText(reports.oneInTwenty.D7)), C.measureText(reports.oneInTwenty.D7));
ok('R-A8 a shown figure keeps its numbers', C.measureText(reports.noneAndAll.D7) === '20 of 20 (100%)' && C.measureText(reports.raw.D7) === '1 of 20 (5%)', [C.measureText(reports.noneAndAll.D7), C.measureText(reports.raw.D7)]);
ok('R-A9 zero is shown as zero, not as missing', C.measureText(reports.oneInTwenty.D30) === '0 of 20 (0%)', C.measureText(reports.oneInTwenty.D30));
ok('R-A10 an unavailable measure says so', C.measureText(reports.oneInTwenty.activation24h) === 'not available', C.measureText(reports.oneInTwenty.activation24h));
ok('R-A11 a pending measure says so', C.measureText(reports.justStarted.D30) === 'not finished yet', C.measureText(reports.justStarted.D30));
{ // A whole report that is withheld (small cohort) has no measures at all; so does a failed read.
  const small = C.cohortReport(Array.from({ length: 4 }, () => M('2026-11-02', [0])), { now: NOW });
  const texts = [small.D7, small.activation24h, undefined, null, {}, { status: 'final', num: null, den: null, rate: null }, { status: 'final', num: 3, den: 0 }, 'x', 7].map(C.measureText);
  ok('R-A12 a withheld report, a missing measure or a malformed one never prints "null", "NaN" or "undefined"', small.suppressed === true && texts.every(t => typeof t === 'string' && !BAD.test(t)), texts);
}
ok('R-A13 a final measure without a rate works the rate out from its counts', C.measureText({ status: 'final', num: 3, den: 12 }) === '3 of 12 (25%)', C.measureText({ status: 'final', num: 3, den: 12 }));

/* ---------- B. Who reads the report ---------- */
const SKIP = new Set(['node_modules', '.git', 'tests', 'docs', 'ios', 'android', 'www', '.claude']);
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    if (SKIP.has(f)) continue;
    const p = path.join(dir, f), st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(js|mjs|cjs|ts|html)$/.test(f)) files.push(p);
  }
})(ROOT);
const readers = files.filter(p => /cohortReport\s*\(/.test(readFileSync(p, 'utf8'))).map(p => path.relative(ROOT, p)).sort();
// Checked on 23 Dec 2026. js/cohort.js defines it; js/usage.js only names it in a comment.
const KNOWN = ['js/cohort.js', 'js/usage.js', 'tools/study100k/report.mjs'];
ok('R-B1 every file that reads the cohort report has been checked for withheld figures', readers.every(r => KNOWN.includes(r)), readers.filter(r => !KNOWN.includes(r)));
ok('R-B2 no coach screen or export reads the report yet', !readers.some(r => /coach|export/.test(r)), readers);
{
  const src = readFileSync(path.join(ROOT, 'tools/study100k/report.mjs'), 'utf8');
  ok('R-B3 the study report prints the app\'s measure through measureText', /measureText\(a\.appMeasure\.activation24h\)/.test(src) && /import \{ measureText \} from '\.\.\/\.\.\/js\/cohort\.js'/.test(src));
  ok('R-B4 the study report does not print a measure object or its fields itself', !/JSON\.stringify\(a\.appMeasure\.(activation24h|D7|D30)\)/.test(src) && !/appMeasure\.(activation24h|D7|D30)\??\.(num|rate|den)/.test(src));
}

console.log(`\ncodex cohort readers: ${n - fails} of ${n} passed`);
process.exit(fails ? 1 : 0);
