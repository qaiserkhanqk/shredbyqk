// sim100: synthetic people through the real modules on a fake clock (tools/sim100/run.mjs).
// Default: the 20 riskiest scenarios (about 5 s). SIM100_FULL=1 runs all 100 personas (about 20 s).
// Fails on: a crash, NaN/undefined in user text, a violation type that isn't in KNOWN (a new bug), or the sim losing
// its own sanity (planted patterns and illness no longer detected). Known findings are listed in
// docs/test-reports/sim100-2026-12-10.md and printed here; when one is fixed, delete it from KNOWN.
import { runAll, textProblems } from '../tools/sim100/run.mjs';
import { SUBSET } from '../tools/sim100/personas.mjs';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

/** Findings already reported (docs/test-reports/sim100-2026-12-10.md). Remove a line once the bug is fixed. */
const KNOWN = {
  // Empty since 2026-12-10 (claude/fx-simfix): B1–B16 were fixed; see "Fixed on 10 Dec" in the report.
};

{ // The checker itself.
  ok('checker: unlock flagged', textProblems('book one to unlock tips', 't').some(x => x.type === 'text.banned-word'));
  ok('checker: negated treat allowed', !textProblems('Supplements add to a diet; none of these treats a condition.', 't').length);
  ok('checker: treat flagged', textProblems('This treats low iron.', 't').some(x => x.type === 'text.treat-cure'));
  ok('checker: NaN flagged', textProblems('Sleep NaN h', 't').some(x => x.type === 'text.bad-value'));
  ok('checker: previously called PCOS allowed', !textProblems('PMOS (previously called PCOS)', 't').some(x => x.type === 'text.diagnosis-word'));
  ok('checker: plural', textProblems('Morning light on 1 days', 't').some(x => x.type === 'text.plural'));
}

const full = process.env.SIM100_FULL === '1';
const t0 = Date.now();
const out = full ? runAll({ n: 100 }) : runAll({ scenarios: SUBSET });
const secs = (Date.now() - t0) / 1000;
const { totals, types, recall } = out;
console.log(`sim100${full ? ' (full)' : ''}: ${totals.personas} personas, ${totals.days} days, ${totals.checks} checks, ${types.length} finding types, ${secs.toFixed(1)} s`);

ok('ran every persona', totals.personas === (full ? 100 : SUBSET.length), totals.personas);
ok('3–6 months each', totals.days >= totals.personas * 90, totals.days);
ok('a brain decision every day', totals.decisions === totals.days, totals);
ok('many invariant checks', totals.checks > totals.days * 10, totals.checks);
ok('no crashes', totals.crashes === 0, types.filter(t => t.type.startsWith('crash')).map(t => t.examples[0]));
ok('no NaN or undefined in user text', !types.some(t => t.type === 'text.bad-value'), types.find(t => t.type === 'text.bad-value')?.examples);
for (const t of types) ok(`no new finding: ${t.type}`, !!KNOWN[t.type], t.examples.slice(0, 2));
for (const t of types.filter(t => KNOWN[t.type])) console.log(`  known [${t.sev}] ${t.type}: ${t.count} in ${t.personas.length} (${KNOWN[t.type].split(':')[0]})`);
const fixed = Object.keys(KNOWN).filter(k => !types.some(t => t.type === k));
if (fixed.length) console.log(`  not seen in this run (fixed, or not covered by these personas): ${fixed.join(', ')}`);
// The sim's own sanity: planted things are still found.
ok('planted low mood before the period is found', recall.premenstrual.of > 0 && recall.premenstrual.hit === recall.premenstrual.of, recall.premenstrual);
ok('illness (temperature + resting HR) is caught for men', recall.illnessMen.of > 0 && recall.illnessMen.hit === recall.illnessMen.of, recall.illnessMen);
ok('irregular periods + high load show the card', recall.irregularCard.length > 0 && recall.irregularCard.every(Boolean), recall.irregularCard);
ok('under 60 s', secs < 60, secs);
// The cycle pattern finder (B12): planted links still found, random ones rare. Before the fix: 5 false links in 4 of 43
// cycle trackers. After: 1 in 43 (P081, irritability logged at random on 15% of days).
if (full) ok('pattern finder: at most 2 false cycle links in the full run', recall.cycleFalse.length <= 2, recall.cycleFalse);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
