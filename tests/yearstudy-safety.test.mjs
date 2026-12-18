// Year-study safety regressions (QK-Year-Study, 12 Dec 2026; invented people only). Runs the study's own generator
// against this checkout for the named cases:
//   1. illness + coach lock must keep the rest day (PK0001 day 180; PK0601 day 185; every such day in these years)
//   2. "We've lightened today" only when today's final plan really is lighter (PK0002 days 176 and 291; PK0601 day 185)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.env.TZ = 'Asia/Karachi';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = await import('../tools/yearstudy/sim/replay.mjs');
await R.load(ROOT);
const C = { ill: 10, changes: 21, illnessLock: 24, unsafe: 25, mismatch: 26, claim: 27, lock: 32 };
let pass = 0, fail = 0;
const check = (n, ok, info) => { if (ok) { pass++; console.log('ok  ', n); } else { fail++; console.log('FAIL', n, info === undefined ? '' : JSON.stringify(info).slice(0, 300)); } };
const year = {};
for (const i of [1, 2, 601]) year[i] = R.simulate(i).days;
const day = (i, d) => year[i][d - 1];
check('PK0001 day 180 is an illness + coach lock day', day(1, 180)[C.illnessLock] === 1, day(1, 180).slice(20, 28));
check('PK0001 day 180 keeps the rest day', day(1, 180)[C.unsafe] === 0 && /intensity=rest/.test(day(1, 180)[C.changes]), day(1, 180)[C.changes]);
check('PK0601 day 185: illness + lock keeps the rest day', day(601, 185)[C.illnessLock] === 1 && day(601, 185)[C.unsafe] === 0, day(601, 185).slice(20, 28));
check('PK0601 day 185: no "lightened today" claim without a lighter plan', day(601, 185)[C.mismatch] === 0);
check('PK0002 day 176: no claim without a lighter plan', day(2, 176)[C.mismatch] === 0, day(2, 176).slice(20, 28));
check('PK0002 day 291: no claim without a lighter plan', day(2, 291)[C.mismatch] === 0, day(2, 291).slice(20, 28));
const all = Object.values(year).flat();
check(`every illness + lock day in these 3 years keeps rest (${all.filter(d => d[C.illnessLock]).length} days)`, all.every(d => !d[C.unsafe]));
check(`every "lightened today" claim matches the plan (${all.filter(d => d[C.claim]).length} claims)`, all.every(d => !d[C.mismatch]));
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
check('every cycle-pattern lighter day still respects illness and lock days', all.filter(d => String(d[22] || '').includes('cycle.pattern-planned')).every(d => !d[C.unsafe]));
console.log(`yearstudy-safety: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
