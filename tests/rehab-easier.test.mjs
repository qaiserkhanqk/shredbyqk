// "Easier" in a rehab session (31 Dec 2026). Built, and OFF until the physio has reviewed the button and the amount.
import * as R from '../js/rehab-session.js';
import { readFileSync } from 'fs';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const step = dose => R.stepsOf([{ id: 'a', name: 'A', dose }])[0], s0 = R.fresh({ day: 'd', sign: 's', now: 1 });
const on = st => R.easeStep(R.easier(s0, st), st);
ok('off until reviewed', R.EASIER_REVIEWED === false);
ok('the screen shows it only when reviewed', /easier: RSESS\.EASIER_REVIEWED|RS\.EASIER_REVIEWED|EASIER_REVIEWED/.test(rd('js/rehab-session-ui.js')));
ok('half the repetitions', on(step('3×12')).reps === 6 && on(step('3×5')).reps === 3 && on(step('3×1')).reps === 1);
ok('half the hold', on(step('3×30 s each side')).secs === 15); ok('half the minutes', on(step('20–30 min')).secs === 600);
ok('a dose with no number has no easier version', R.canEase(step('as able')) === false && on(step('as able')).kind === 'tap');
for (const d of ['3×12', '3×1', '3×30 s', '4×45 s each side', '20–30 min', '10 gentle reps', 'as able']) { const a = step(d), b = on(a); ok(`never more than the plan: ${d}`, (b.reps || 0) <= (a.reps || 0) && (b.secs || 0) <= (a.secs || 0) && b.sets === a.sets && b.id === a.id); }
ok('one tap only: a second one changes nothing', R.easeStep(R.easier(R.easier(s0, step('3×12')), step('3×12')), step('3×12')).reps === 6);
ok('only that exercise', R.easeStep(R.easier(s0, step('3×12')), { ...step('3×12'), key: 'b' }).reps === 12);
ok('today only: a new session starts from the plan', R.easeStep(R.fresh({ day: 'e', sign: 's', now: 2 }), step('3×12')).reps === 12);
ok('an older saved session without the field still works', R.easeStep({ day: 'd', sign: 's', sets: {} }, step('3×12')).reps === 12);
ok('Stop / This hurts is always drawn, whatever Easier does', /class="ghost rsess-stop" type="button" id="rxStop"/.test(rd('js/rehab-session-ui.js')));
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
