// The diet phase reaches training everywhere a set is added by the app (js/phase-now.js, 26 Dec 2026). Synthetic data.
// Run: TZ=Asia/Dubai node tests/phase-link.test.mjs
import { trainPhase } from '../js/phase-now.js';
import { gather } from '../js/brain-signals.js';
import { RULES, applies } from '../js/brain-rules.js';
import * as BT from '../js/brain-today.js';
import * as LG from '../js/learn-guard.js';
import { nextBlock } from '../js/refresh.js';
let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' — ' + JSON.stringify(d)}`); if (!ok) fails++; };
const NOW = new Date(2026, 11, 26, 10).getTime(), DAY = 864e5;
const person = (p = {}, o = {}) => ({ profile: { age: 32, sex: 'male', weightKg: 82, heightCm: 178, ...p }, food: { log: [], weights: [{ at: NOW - 40 * DAY, kg: 84 }, { at: NOW - DAY, kg: 82 }], adapt: { cutStart: NOW - 60 * DAY, ...(o.adapt || {}) } }, sessions: o.sessions || [], readiness: o.readiness || [], program: { start: NOW - 9 * DAY, blockStart: NOW - 9 * DAY }, scans: [], feels: [] });
// Lifts well down on two weeks ago, five short nights.
const lifts = [40, 36, 32, 28, 24, 20].map(d => ({ at: NOW - d * DAY, ex: 'bench', kg: 100, reps: 5 })).concat([10, 7, 4, 2].map(d => ({ at: NOW - d * DAY, ex: 'bench', kg: 80, reps: 5 })));
const tiredDays = [0, 1, 2, 3, 4].map(d => ({ at: NOW - d * DAY, sleepH: 5, sleep: 5, sleepQ: 4, fatigue: 5, stress: 5, soreness: 3, level: 'easy' }));

const cut = person({ goal: 'lose', dietGoal: 'lose' }), build = person({ goal: 'gain', dietGoal: 'gain' }), none = person({});
const brk = person({ goal: 'lose', dietGoal: 'lose', dietBreak: { start: NOW - 2 * DAY, end: NOW + 9 * DAY, kcal: 2500 } });
const rev = person({ goal: 'lose', dietGoal: 'lose' }, { adapt: { stepUp: { since: NOW - 5 * DAY } } }), rev3 = person({ goal: 'lose', dietGoal: 'lose' }, { adapt: { stepUp: { since: NOW - 21 * DAY } } });
check('the phase is read from the food side', ['cut', 'build', 'break', 'reverse'].every((p, i) => trainPhase([cut, build, brk, rev][i], NOW).phase === p), [cut, build, brk, rev].map(s => trainPhase(s, NOW).phase));
check('no food goal: no phase, training as before', trainPhase(none, NOW).phase === null && trainPhase(none, NOW).autoAdd);
check('an empty state never throws', trainPhase({}, NOW).autoAdd === true);

const R = RULES.find(r => r.id === 'trend.progress');
const may = S => applies(R, gather(S, { now: NOW }).ctx, {});
check('the day\'s brain: no extra set in a cut, a break or a new reverse', !may(cut) && !may(brk) && !may(rev));
check('the day\'s brain: extra sets return when building, and three weeks into a reverse', may(build) && may(none) && may(rev3));

const push = { load: 1, setDelta: 1 }, ease = { load: 0.95, setDelta: -1 };
check('learned habits: a push waits in a cut, an ease never does', LG.guard(push, cut, { noAdd: true }) === null && LG.guard(push, build, { noAdd: false }) === push && LG.guard(ease, cut, { noAdd: true }) === ease);

const lib = { a: { name: 'A', muscles: ['Chest'], kind: 'gym' }, b: { name: 'B', muscles: ['Back'], kind: 'gym' } };
const def = { goal: 'Build muscle', plan: [{ name: 'D1', items: [['a', 3, '8', ''], ['b', 3, '8', '']] }] };
const sets = o => nextBlock(def, { block: 1 }, { lib, compliance: 1, clean: 1, ...o });
check('the new month adds no set in a cut, and says so truthfully', sets({ noAdd: true }).plan[0].items[0][1] === 3 && sets({ noAdd: true }).volume === 'same');
check('the new month still adds one otherwise', sets({}).plan[0].items[0][1] === 4);
check('a month of missed sessions still trims, cut or not', nextBlock(def, { block: 1 }, { lib, compliance: 0.4, noAdd: true }).volume === 'less');

const worn = person({ goal: 'lose', dietGoal: 'lose' }, { sessions: lifts, readiness: tiredDays });
const tp = trainPhase(worn, NOW);
check('tired in a cut: the offer is raised', tp.offerTrim, tp);
check('the same tiredness in a diet break raises nothing', !trainPhase({ ...worn, profile: { ...brk.profile } }, NOW).offerTrim);
const g = gather(worn, { now: NOW });
check('the signal reaches the brain', !!g.signals.phaseTrim);
const day = g.day, id = 'trend.phase-trim', d0 = BT.decideToday(worn, { now: NOW });
check('at most one offer card a day', d0.allCards.filter(c => c.offer).length <= 1, d0.allCards.map(c => c.id));
check('nothing changes until the tap', !d0.changes.some(c => c.rule === id));
BT.chooseOffer(worn, day, id, 'keep');
const later = t => !!gather(worn, { now: NOW + t * DAY }).signals.phaseTrim;
check('"Keep plan" rests the question for a week', !later(1));
console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
