// The whole flow (tools/member-flow.mjs): one change in one department, and what every other department shows at once and
// the next day. Links the app's own cited rules support must be there; links without evidence must stay silent.
import { runAll, MEMBERS, look, NOW } from '../tools/member-flow.mjs';
import * as BT from '../js/brain-today.js';
let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : (fail++, console.log('FAIL', n, got === undefined ? '' : JSON.stringify(got))); };
const all = runAll(), M = Object.fromEntries(all.map(r => [r.id, r])), c = id => M[id].changed, n = id => M[id].changedNext;

ok('at least 40 made-up members, one change each', MEMBERS.length >= 40 && new Set(MEMBERS.map(m => m.id)).size === MEMBERS.length, MEMBERS.length);
ok('nothing changes when nothing happened', !Object.keys(c('steady')).length && !Object.keys(n('steady')).length, [c('steady'), n('steady')]);
for (const r of all) ok(`${r.id}: every page follows the decision`, r.today.supervisor === 'all followed' && r.tomorrow.supervisor === 'all followed', [r.today.supervisor, r.tomorrow.supervisor]);
for (const r of all) for (const x of [r.today, r.tomorrow]) ok(`${r.id}: Home and Muhammad agree on whether training is off`, (x.home === 'Training is off today') === /^Training is off today/.test(x.muhammad) && (x.home === 'Training is off today') === x.training.startsWith('closed'), x);

/* Skin: never a reason to train less. */
for (const id of MEMBERS.filter(m => m.from === 'skin').map(m => m.id)) ok(`${id}: skin alone never changes a workout or a run`, !c(id).training && !c(id).running && !n(id).training && !n(id).running, c(id));
ok('spots with more sweet food than usual: Food says the one swap Skin already names', /food\.less-sweet/.test(c('spots-sweet').food || ''), c('spots-sweet'));
ok('…and the Twin made that decision', /skin: advice/.test(c('spots-sweet').twin || '') && M['spots-sweet'].raw.d.changes.some(x => x.setting === 'food' && x.value === 'less-sweet'), c('spots-sweet'));
{ // Who never sees it: each of these is the same member with one thing different.
  const m = MEMBERS.find(x => x.id === 'spots-sweet'), day = f => { const S = m.make(); f(S); return look(m, S, NOW); }, said = f => /less-sweet/.test(day(f).now.food) || day(f).raw.d.signals.sweetSpots;
  ok('control: it is said', said(() => {}));
  ok('not under 18, not in calorie-free mode, not with diabetes, not in pregnancy or after a birth', !said(S => { S.profile.age = 17; }) && !said(S => { S.prefs = { noCalories: true }; }) && !said(S => { S.profile.healthFlags = ['diabetes']; }) && !said(S => { S.profile.sex = 'female'; S.profile.pregnant = true; }) && !said(S => { S.profile.sex = 'female'; S.profile.breastfeeding = true; }));
  ok('not when breakouts were never a concern she ticked', !said(S => { S.beauty.skin.routine.answers.concerns = ['dryness']; }));
  ok('not when Skin or Food is switched off as a source', !said(S => { S.dayBrainPrefs = { off: { skin: true } }; }) && !said(S => { S.dayBrainPrefs = { off: { food: true } }; }));
  const low = day(S => { S.profile.bodyFat = 15; for (const e of S.food.log) e.kcal = Math.round(e.kcal * 0.5); });
  ok('eating too little: "eat enough" is the only food line', /eat-enough/.test(low.now.food) && !/less-sweet/.test(low.now.food), low.now.food);
  const sync = JSON.stringify(BT.forSync(m.make(), day(() => {}).raw.d)); ok('the coach never sees it', !/sweet|skin/i.test(sync), sync);
}
ok('the calorie target does not move for skin', M['spots-sweet'].today.food.split(';')[0] === M['sweet-only'].today.food.split(';')[0]);
for (const id of ['spots-most', 'spots-few', 'sweet-only', 'spots-teen']) ok(`${id}: no such food line`, !/less-sweet/.test(c(id).food || ''), c(id));
ok('same redness, same answer, whatever the skin tone', JSON.stringify(c('red-light')) === JSON.stringify(c('red-deep')) && JSON.stringify(c('dry-light')) === JSON.stringify(c('dry-deep')));

/* A lighter day reaches the run plan too. */
for (const id of ['ill', 'ill-watch']) ok(`${id}: the day after, a hard run is offered as easy, like the gym`, /lighter/.test(n(id).training || '') && n(id).running === 'hard run becomes easy', n(id));
ok('HRV down for a week, next morning without a check-in: the run hears it too', n('hrv-low').running === 'hard run becomes easy', n('hrv-low'));

/* Performance Lab: a fault it finds goes into the plan by itself, that day (QK: auto-correctives), and hides no other department. */
for (const id of ['jump-gap', 'knee-in']) ok(`${id}: a corrective is in the next session, and it stays`, /corrective added/.test(c(id).training || '') && /corrective added/.test(n(id).training || '') && !c(id).food && !c(id).running, c(id));

/* Holds and limits. */
for (const id of ['ill', 'ill-watch', 'glucose-urgent', 'bp-urgent', 'rehab-stop']) ok(`${id}: training and running are both closed`, c(id).training?.startsWith('closed') && c(id).running === 'no run', c(id));
ok('low iron stores: ask the doctor, and nothing is changed by itself', /ask your doctor about iron/.test(c('ferritin-low').bloods) && !c('ferritin-low').training && !c('ferritin-low').food, c('ferritin-low'));
ok('pregnancy: calories go back up to her everyday level and training is made safer', c('pregnant').food && /pregnancy\.safer/.test(c('pregnant').training) && c('pregnant').running, c('pregnant'));
ok('pregnancy is never named to the Twin\'s department list', !/cycle|pregnan/.test(M.pregnant.today.twin), M.pregnant.today.twin);
ok('a late period alone changes no plan', !c('period-late').training && !c('period-late').food && !c('period-late').running, c('period-late'));
console.log(fail ? `member-flow: ${fail} of ${pass + fail} FAILED` : `member-flow: all ${pass} pass`);
process.exit(fail ? 1 : 0);
