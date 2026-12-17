// The client journey (js/journey.js): step bands, units, areas and their tools, the plan, and Muhammad's
// "take me to…" answers. Run: node tests/journey.test.mjs
import * as J from '../js/journey.js';
import { targets, maintenance } from '../js/nutrition.js';
import { GOALS, pickProgram } from '../js/programs.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

// Step bands
check('five step bands, in order, each with a description', J.STEP_BANDS.length === 5 && J.STEP_BANDS.every((b, i) => b.sub && (!i || b.mid > J.STEP_BANDS[i - 1].mid)));
check('"On the go" is 15,000+ steps', /15,000\+/.test(J.stepBand('onthego').sub));
check('"Not sure" counts as lightly active', J.NOT_SURE_BAND === 'light' && J.stepBand(J.NOT_SURE_BAND));
const man = { weightKg: 80, heightCm: 178, age: 30, sex: 'male', trainDays: 4 };
const burn = J.STEP_BANDS.map(b => maintenance({ ...man, stepsBand: b.id }).tdee);
check('more steps → more daily burn', burn.every((t, i) => !i || t > burn[i - 1]), burn.map(Math.round).join(' < '));
check('sitting 80 kg man, 4 sessions a week: ~2,300 kcal maintenance', Math.abs(burn[0] - 2327) < 30, Math.round(burn[0]));
check('on the go adds ~450 kcal over sitting for 80 kg', Math.abs(burn[4] - burn[0] - 448) < 20, Math.round(burn[4] - burn[0]));
check('without a step band the older settings still work', maintenance({ ...man }).tdee > 0 && maintenance({ ...man, job: 'desk' }).tdee > 0);
check('unknown band → null burn', J.dailyBurnFromSteps(1700, 80, 'nope') === null);

// Units and checks
check('5 ft 9 in = 175 cm', J.cmFromFtIn(5, 9) === 175);
check('175 cm = 5 ft 9 in', JSON.stringify(J.ftInFromCm(175)) === '{"ft":5,"inch":9}');
check('165 lb = 74.8 kg', J.kgFromLb(165) === 74.8);
check('75 kg = 165 lb', J.lbFromKg(75) === 165);
check('body check: sensible values pass', J.checkBody({ heightCm: 175, weightKg: 75 }) === null);
check('body check: height 50 cm refused in plain words', /Height/.test(J.checkBody({ heightCm: 50, weightKg: 75 })));
check('body check: weight 10 kg refused', /Weight/.test(J.checkBody({ heightCm: 175, weightKg: 10 })));
check('email: empty is allowed (save later)', J.emailOk(''));
check('email: a real address passes', J.emailOk('sara@example.com'));
check('email: a typo is caught', !J.emailOk('sara@example') && !J.emailOk('sara example.com'));

// Areas, goals, tools
check('four areas: physical, mental, rehab, performance', J.AREAS.map(a => a.id).join() === 'physical,mental,rehab,performance');
check('areas map onto the app\'s existing focus values', J.AREAS.map(a => a.focus).join() === 'train,calm,recover,athlete');
check('no area wording claims to treat or cure', J.AREAS.every(a => !/\b(treat(s|ment|ing)?|cures?|heal(s|ing)?|prevent(s|ion|ing)?)\b/i.test(a.label + a.sub)));
check('physical goals: fat loss, muscle, recomposition, strength', J.PHYSICAL_GOALS.map(g => g.goal).join() === 'lose,muscle,recomp,strength');
check('every physical goal has a program', J.PHYSICAL_GOALS.every(g => pickProgram(g.goal, true)), J.PHYSICAL_GOALS.filter(g => !pickProgram(g.goal, true)).map(g => g.goal).join());
check('recomposition is a goal the Train tab knows', GOALS.some(g => g.key === 'recomp'));
check('performance → athlete program', J.goalFor('performance') === 'athlete' && pickProgram('athlete', true) === 'athleteMode');
check('mental health still gets a gentle program', J.AREA_PROGRAM.mental === 'coreControl');
check('rehab: no gym program until rehab clears them', J.AREA_PROGRAM.rehab === null);
check('every area has a mind line', J.AREAS.every(a => J.MIND_LINE[a.id]));
// Every tool lives in its tab (QK, 2026-12-04): no "All tools" page any more.
check('tools: rehab, 3D Lab and the movement test are under Training', ['rehab', 'lab', 'gait'].every(k => /Tap Training/.test(J.navIntent(`where is ${k === 'lab' ? '3d lab' : k === 'gait' ? 'gait' : 'rehab'}`)?.reply || '')));
check('tools: Longevity and Fitness age are under the Longevity tab', /Tap Longevity/.test(J.navIntent('where is longevity')?.reply) && /Tap Longevity/.test(J.navIntent('where is fitness age')?.reply));
check('tools: "where are all the tools" points at the tabs, not a catch-all page', /tab at the bottom/.test(J.navIntent('where are all the tools')?.reply) && !/All tools/.test(J.navIntent('where are all the tools')?.reply));

// Food targets for the new goals
const t = g => targets({ ...man, stepsBand: 'active', goal: g });
check('fat loss eats less than recomposition, which eats less than muscle', t('lose').kcal < t('recomp').kcal && t('recomp').kcal < t('muscle').kcal, `${t('lose').kcal} ${t('recomp').kcal} ${t('muscle').kcal}`);
check('recomposition keeps protein high (2 g/kg)', t('recomp').protein === 160, t('recomp').protein);

// Muhammad: "take me to…"
const go = (q, o) => J.navIntent(q, o)?.go || null;
check('"where do I log my food" → Food', go('where do I log my food') === 'food');
check('"take me to quran" → Quran reader', go('take me to quran') === 'reader');
check('"Quran" on its own → Quran reader', go('Quran') === 'reader');
check('"how do I test my sprint" → Athlete Combine', go('how do I test my sprint') === 'combine');
check('"open my workout" → Train', go('open my workout') === 'train');
check('"khana kahan log karun" (Roman Urdu) → Food', go('khana kahan log karun') === 'food');
check('a normal message is not a navigation request', go('I had a great session today and feel tired') === null);
check('a long message is left for Muhammad', go('where ' + 'very '.repeat(40) + 'food') === null);
check('period tracking off → explains how to turn it on', /turn on period tracking/.test(J.navIntent('where is period tracking').reply) && go('where is period tracking') === 'progress');
check('period tracking on → Cycle', go('where is period tracking', { cycleOn: true }) === 'cycle');
check('every reply says where to tap', ['food', 'reader', 'brain', 'calm', 'train'].every(k => /\bTap\b/.test(J.navIntent(`take me to ${k === 'reader' ? 'quran' : k === 'train' ? 'workout' : k}`)?.reply || '')));

// Sleep and stress at sign-up shape the Mind line of the plan
check('good sleep, low stress → the usual Mind line', !/\/10/.test(J.mindPlanLine('physical', 8, 3)));
check('sleep 4/10 → starts with breathing before bed', /sleep 4\/10/.test(J.mindPlanLine('physical', 4, 3)) && /before bed/.test(J.mindPlanLine('physical', 4, 3)));
check('stress 8/10 and sleep 5/10 → both named', /sleep 5\/10 and stress 8\/10/.test(J.mindPlanLine('mental', 5, 8)));
check('skipped (no scores) → the usual line', J.mindPlanLine('rehab') === J.mindPlanLine('rehab', null, null) && !/\/10/.test(J.mindPlanLine('rehab')));
console.log(fails ? `${fails} FAILED` : 'journey: all pass');
process.exit(fails ? 1 : 0);
