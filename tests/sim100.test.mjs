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
  'brain.coach-raises-on-flag-day': 'B1: the coach override "harder" replaces the brain on illness/recovery days',
  'brain.low-energy-at-own-target': 'B2: eating the app\'s own weight-loss target trips the low-energy safety rule',
  'supp.dose-despite-declared-medicine': 'B3: medicines declared in Today settings do not reach the supplement cards',
  'supp.over-ul-not-counted': 'B4: folic acid is not counted in the daily totals, so a top-up can pass the upper limit',
  'bloods.retest-due-still-changes-plan': 'B5: retest-due results keep changing the plan (stale flag dropped in gather)',
  'report.retest-not-shown': 'B6: the monthly report never shows "due a retest" (reads retestDue, gets stale)',
  'text.banned-word': 'B7: "unlock" in the monthly report\'s Coming up line',
  'supp.dose-text-above-room': 'B8: the dose line still says "up to 4,000 IU" when the clash says at most 2,000 more',
  'report.too-long': 'B9: report summary can run to 13–14 lines (brief: about 12); can end on a bare header',
  'report.dangling-header': 'B9',
  'text.plural': 'B10: "Food logged on 1 days" and similar',
  'text.fails-app-guard': 'B11: app text that its own diagnosisClaim guard rejects ("what you have logged")',
  'text.pcos-guideline-name': 'B11: "2023 international PCOS guideline" in the supplement guide',
  'text.you-have-self-reported': 'B11: "You told the app you have PMOS"',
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

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
