// Heavier clients: joint-friendly training, the doctor note, hunger, planned diet breaks. Run: node tests/heavier.test.mjs
import * as H from '../js/heavier.js';
import * as P from '../js/personal.js';
import * as N from '../js/nutrition.js';
import { LIB } from '../js/library.js';
import { byId } from '../js/programs.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const DAY = 864e5, NOW = Date.UTC(2026, 10, 29, 10), BANNED = /unlock|elevate|guarantee|\bcure|\bheal|treat|prevent/i;
const slim = { sex: 'male', age: 30, heightCm: 178, weightKg: 75 }, big = { ...slim, weightKg: 100 }, bigger = { ...slim, weightKg: 115 }, biggest = { ...slim, weightKg: 130 };

// 23 Dec 2026 (QK: waist to height is the body-shape measure): H.bmiOf is now H.massForHeight, the silent fallback used
// only when no waist is on file. The lines themselves (30, 35, 40) are unchanged, so nobody loses the protection.
check('no waist on file: the weight-for-height fallback, under 30 none; 30, 35 and 40 are the lines', H.tier(slim) === null && H.tier(big) === 'higher' && H.tier(bigger) === 'high' && H.tier(biggest) === 'veryHigh', [H.massForHeight(big), H.massForHeight(bigger), H.massForHeight(biggest)].map(x => x.toFixed(1)).join());
// 23 Dec 2026 (merge review): either measure switches it on. A waist of 0.6 of height adds the protection for a lighter
// member; a smaller waist never removes it from a heavier one (was: the waist alone decided). 178 cm: 107 cm = 0.60, 100 cm = 0.56.
check('waist on file: 0.6 of height adds the protection; a smaller waist never removes it', H.tier({ ...slim, waistCm: 107 }) === 'higher' && H.tier({ ...big, waistCm: 100 }) === 'higher' && H.tier({ ...biggest, waistCm: 120 }) === 'veryHigh' && H.tier({ ...slim, waistCm: 90 }) === null);
check('a waist older than 6 months no longer decides: the fallback does', H.tier({ ...big, waistCm: 100, waistAt: Date.now() - 200 * 864e5 }) === 'higher');
check('waist on file: the gentler first month follows the waist too', P.cautious({ ...slim, experience: 'some', waistCm: 110 }) && P.cautious({ ...big, experience: 'some', waistCm: 100 })); // 23 Dec 2026: heavier member keeps it
check('no height or weight → no tier, nothing changes', H.tier({}) === null && H.impactIds(LIB, {}).length === 0);

// 1. Training
const ids = H.impactIds(LIB, big);
check('at the size line: jumping moves are on the swap-out list; a normal-weight client has none', ids.length >= 5 && ids.every(id => H.isImpact(LIB[id])) && H.impactIds(LIB, slim).length === 0, String(ids.length));
check('squats, presses and rows are not treated as high impact', ['squat', 'benchPress', 'deadlift', 'latPulldown'].filter(id => LIB[id]).every(id => !ids.includes(id)));
check('they can switch it off', H.impactIds(LIB, { ...big, lowImpact: false }).length === 0 && !H.lowImpactOn({ ...big, lowImpact: false }));
const jumpy = byId('springLoaded') || byId('athleteMode');
const before = jumpy.plan.flatMap(d => d.items.map(it => it[0])).filter(id => ids.includes(id)).length;
const after = jumpy.plan.map(d => P.personalDay(d.items, LIB, { impact: ids })), left = after.flatMap(r => r.items.map(it => it[0])).filter(id => ids.includes(id));
check('a jump-heavy programme comes out with no high-impact move left, each swap listed as "impact"', before > 0 && left.length === 0 && after.flatMap(r => r.swaps).some(s => s.why === 'impact'), `${before} before, ${left.join()} left`);
check('at the size line: starts month one gently, like a beginner; switching it off restores the normal start', P.cautious({ ...big, experience: 'some' }) && !P.cautious({ ...slim, experience: 'some' }) && !P.cautious({ ...big, experience: 'some', lowImpact: false }));

// 3. Hunger
const at = d => NOW - d * DAY;
check('asked weekly, only while losing weight', H.hungerDue([], { goal: 'lose', now: NOW }) && !H.hungerDue([], { goal: 'maintain', now: NOW }) && !H.hungerDue([{ at: at(3), level: 2 }], { goal: 'lose', now: NOW }) && H.hungerDue([{ at: at(8), level: 2 }], { goal: 'lose', now: NOW }));
check('one hungry week → tips, no change to food', H.hungerAdvice([{ at: at(0), level: 4 }]).kind === 'tips' && H.hungerAdvice([{ at: at(7), level: 2 }, { at: at(0), level: 5 }]).kind === 'tips');
const ease = H.hungerAdvice([{ at: at(7), level: 4 }, { at: at(0), level: 5 }]);
check('two hungry weeks in a row → offers 100 kcal more (an offer, not automatic)', ease.kind === 'ease' && ease.delta === 100 && /Add 100 kcal a day\?/.test(ease.text));
check('never offers more than 200 kcal in total: after that it points to QK', H.hungerAdvice([{ at: at(7), level: 5 }, { at: at(0), level: 5 }], { eased: 200 }).kind === 'tips');
check('not hungry never leads to less food', [1, 2, 3].every(l => { const a = H.hungerAdvice([{ at: at(7), level: l }, { at: at(0), level: l }]); return a.kind === 'fine' && !a.delta; }));
check('two hungry answers months apart are not "in a row"', H.hungerAdvice([{ at: at(60), level: 5 }, { at: at(0), level: 5 }]).kind === 'tips');

// 4. Diet break
check('no break offered before 12 weeks of dieting', H.breakDue({ since: at(83), now: NOW }) === null && !!H.breakDue({ since: at(84), now: NOW }));
check('"Not now" waits four weeks before asking again', H.breakDue({ since: at(100), snoozedAt: at(10), now: NOW }) === null && !!H.breakDue({ since: at(140), snoozedAt: at(29), now: NOW }));
check('after a break the 12 weeks count again from its end', H.breakDue({ since: at(200), lastBreakEnd: at(30), now: NOW }) === null && !!H.breakDue({ since: at(200), lastBreakEnd: at(90), now: NOW }));
check('never offered during a break', H.breakDue({ since: at(200), onBreakUntil: NOW + DAY, now: NOW }) === null);
check('a break is two weeks', H.breakUntil(NOW) - NOW === 14 * DAY);
const losing = { ...big, goal: 'lose', activity: 'light', weeklyGoal: 3 }, cut = N.targets(losing), brk = N.targets({ ...losing, dietBreak: { until: Date.now() + 5 * DAY } }), over = N.targets({ ...losing, dietBreak: { until: Date.now() - DAY } });
check('on a break the food target is maintenance; when it ends the cut returns', brk.kcal > cut.kcal && Math.abs(brk.kcal - brk.tdee) <= 10 && over.kcal === cut.kcal, `${cut.kcal} → ${brk.kcal} (burn ${brk.tdee}) → ${over.kcal}`);
check('the wording makes no promise that a break speeds up fat loss', !/faster|speed|boost|metabolism/i.test(H.breakDue({ since: at(90), now: NOW }).text));
const all = [H.TRAIN_NOTE, ease.text, H.breakDue({ since: at(90), now: NOW }).text, ...[1, 4].map(l => H.hungerAdvice([{ at: at(0), level: l }]).text)].join(' ');
check('no banned words and no treat / cure / prevent claims', !BANNED.test(all), all.match(BANNED)?.[0]);
check('there is no "see your doctor first" note (product owner decision)', H.doctorNote === undefined);
console.log(fails ? `${fails} FAILED` : 'heavier: all pass'); if (fails) process.exit(1);
