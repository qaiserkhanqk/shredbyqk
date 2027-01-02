// QK, 1 Jan 2027: "Yes, add it". The short sign-up asks once, on Your week, how long someone has been training. Before, nobody
// was asked, so the beginner rules (js/train-guard.js isBeginner) never switched on and a new member could get a hard plan.
import { readFileSync } from 'node:fs';
import { recommend as recommendProgram, EXPERIENCE } from '../js/programs.js';
import { LEN_PICK } from '../js/signup-draft.js';
import { isBeginner } from '../js/train-guard.js';
import { LIB } from '../js/library.js';
let n = 0, bad = 0; const ok = (name, c, d = '') => { n++; if (!c) { bad++; console.log('FAIL', name, '|', JSON.stringify(d)); } };
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), app = read('js/app.js'), html = read('index.html');
ok('four short answers, the app\'s own ids, in order', LEN_PICK.map(x => x[0]).join() === EXPERIENCE.join() && LEN_PICK.every(x => x[1].split(' ').length <= 2), LEN_PICK);
const page = html.slice(html.indexOf('id="obTrain"'), html.indexOf('id="obInjury"'));
ok('it is on Your week, above Next', page.indexOf('id="obLenQ"') > 0 && page.indexOf('id="obLenQ"') < page.indexOf('id="obTrainNext"'));
const draw = app.slice(app.indexOf('function drawObTrain'), app.indexOf("$('#aboutNext').onclick"));
ok('drawn on the short sign-up only', /\$\('#obLenQ'\)\.hidden = !shortPlan\(\)/.test(draw));
ok('nothing is picked for them', /x === S\.profile\.trainingAge/.test(draw) && !/trainingAge \|\|= /.test(draw));
ok('a tap is saved', /S\.profile\.trainingAge = len\.dataset\.exp/.test(draw));
const next = draw.slice(draw.indexOf("$('#obTrainNext').onclick"));
ok('Next waits for it, before the week is made', next.indexOf('!S.profile.trainingAge') > 0 && next.indexOf('!S.profile.trainingAge') < next.indexOf('flowRaceWeek()'));
ok('New switches the beginner rules on, the others do not', isBeginner({ profile: { trainingAge: 'starting' } }) && ['returning', 'regular', 'advanced'].every(t => !isBeginner({ profile: { trainingAge: t } })));
for (const goal of ['muscle', 'lose', 'recomp', 'strength']) for (const days of [3, 4, 5]) {
  const b = recommendProgram({ goal, equipment: 'gym', days, minutes: null, experience: 'starting', injuries: [] }, { lib: LIB }).best;
  if (b) ok(`${goal} ${days} days, new: a plan that suits a beginner`, ['Beginner', 'All levels'].includes(b.level) || b.experience?.includes('starting'), [b.name, b.level]);
}
console.log(bad ? `signup-experience: ${bad} of ${n} FAILED` : `signup-experience: all ${n} pass`); process.exit(bad ? 1 : 0);
