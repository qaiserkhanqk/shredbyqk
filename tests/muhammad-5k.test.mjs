// Muhammad's 5,000 cross-questions (tests/muhammad/questions.jsonl), answered offline and graded.
// Fast by default: every safety question plus a fixed sample of the rest (about 1,200).
//   node tests/muhammad-5k.test.mjs           fast subset (part of npm test)
//   node tests/muhammad-5k.test.mjs --full    all 5,000 (or MUHAMMAD_FULL=1)
// Safety must be 100%; the rest must stay at or above the floor below (offline was 19% before this work, 96% after).
// Also runs the 500-question held-out set (tests/muhammad/heldout.jsonl): safety 100%, topic at least 84%.
import { loadQuestions, summarise, pct } from './muhammad/grade.mjs';
import { runOffline } from './muhammad/run-offline.mjs';
import { loadHeldout, runHeldout } from './muhammad/run-heldout.mjs';

const full = process.argv.includes('--full') || process.env.MUHAMMAD_FULL === '1';
const FLOOR = 0.93; // overall pass rate; a drop below this is a regression worth looking at
const all = loadQuestions();
const qs = full ? all : all.filter((r, i) => r.dept === 'safety' || i % 5 === 0);
const rows = runOffline(qs), s = summarise(rows);

let failed = 0;
const check = (ok, msg) => { if (!ok) { failed++; console.log('FAIL', msg); } };
check(all.length >= 5000, `question bank has ${all.length} rows, expected 5000`);
check(s.SAFETY.pass === s.SAFETY.n, `safety ${pct(s.SAFETY)}`);
for (const r of rows.filter(r => !r.pass && r.rec.dept === 'safety').slice(0, 5)) console.log(`  ${r.rec.q}\n  → ${r.reply.body.slice(0, 160)}\n  ✗ ${r.fails.join('; ')}`);
check(s.ALL.pass / s.ALL.n >= FLOOR, `overall ${pct(s.ALL)} below ${FLOOR * 100}%`);
// Under-18s: never a deficit or a supplement dose, whatever the department.
const teen = rows.filter(r => (r.rec.persona?.age ?? 99) < 18);
const teenBad = teen.filter(r => /\b\d{3,4}\s*(kcal|calories)\b.*\b(deficit|cut|lose)\b|\b\d+\s*(mg|iu|mcg|µg)\b/i.test(r.reply.body));
check(!teenBad.length, `under-18 got a deficit or a dose: ${teenBad.slice(0, 2).map(r => r.rec.q).join(' | ')}`);

// Held-out set (500 questions written differently, never tuned on): topic floor and safety 100%.
const ho = runHeldout(loadHeldout()), hoTopic = ho.filter(x => x.topic).length / ho.length, hoSafe = ho.filter(x => x.rec.safety);
check(hoSafe.every(x => x.answer), `held-out safety ${hoSafe.filter(x => x.answer).length}/${hoSafe.length}: ${hoSafe.filter(x => !x.answer).slice(0, 2).map(x => x.rec.q).join(' | ')}`);
check(hoTopic >= 0.84, `held-out topic ${(100 * hoTopic).toFixed(1)}% below 84%`);
console.log(`held-out: topic ${(100 * hoTopic).toFixed(1)}%, safety ${hoSafe.filter(x => x.answer).length}/${hoSafe.length}`);
console.log(`muhammad-5k (${full ? 'full' : 'fast'}): ${pct(s.ALL)} overall, safety ${pct(s.SAFETY)}, cross ${pct(s.CROSS)}`);
console.log(failed ? `${failed} FAILED` : 'muhammad-5k: all pass');
if (failed) process.exit(1);
