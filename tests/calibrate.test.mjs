// Weigh-to-calibrate and the accuracy study export. Run: node tests/calibrate.test.mjs
import { portionFactor, factors, studyCSV, studySummary, weighings, compareStudy, densityFor, DEPTH_PASS } from '../js/calibrate.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const W = (id, photoG, weighedG, extra = {}) => ({ at: Date.UTC(2026, 10, 20), source: 'photo', ref: { t: 'dish', id }, opts: { servings: 1, style: 'home', grams: weighedG }, photoG, photoServings: photoG / 200, weighedG, ...extra });

const log = [W('chicken_karahi', 200, 260), W('daal_masoor', 200, 250), W('aloo_gobi', 150, 180), W('roti', 44, 44)];
check('only weighed photo entries count', weighings([...log, { source: 'search', ref: { t: 'dish', id: 'roti' }, photoG: 44, weighedG: 50 }]).length === 4);
check('no correction until 3 of a kind', portionFactor(log.slice(0, 2), 'curry') === 1);
const f = portionFactor(log, 'curry');
check('3 curries weighed bigger than the photo → curry photos scaled up', f > 1.15 && f < 1.35, f.toFixed(2));
check('breads are separate (no change)', portionFactor(log, 'bread') === 1);
check('correction is clamped (×0.6–×1.6)', portionFactor([W('chicken_karahi', 100, 400), W('daal_chana', 100, 400), W('bhindi', 100, 400)], 'curry') === 1.6);
check('factors lists each kind with a count', factors(log).curry.n === 3);
const csv = studyCSV(log).split('\n');
check('study CSV has a header and one row per weighing', csv.length === 5 && /weighed_grams/.test(csv[0]));
check('CSV row shows portion error (−23% for 200 vs 260 g)', csv[1].split(',')[6] === '-23', csv[1]);
const sm = studySummary(log);
check('study summary: median portion error', sm.n === 4 && sm.medianPortionError === 18, JSON.stringify(sm));

// ---- Photo versus depth (18 Dec 2026): weighed meals snapped with the LiDAR camera.
const Dp = (id, photoG, weighedG, depthMl, dishes = 1) => W(id, photoG, weighedG, { depthMl, depthDishes: dishes, depthShape: 'bowl' });
// 18 Dec 2026: depth_method added last (learned dish or guessed shape), so the comparison can be split by method.
check('depth columns are added at the end; older columns keep their places', /,depth_ml,depth_shape,dishes_in_snap,depth_method$/.test(studyCSV([Dp('daal_masoor', 200, 250, 250)]).split('\n')[0]) && studyCSV([Dp('daal_masoor', 200, 250, 250)]).split('\n')[1].split(',')[6] === '-20');
const three = [Dp('daal_masoor', 200, 250, 250), Dp('chicken_karahi', 240, 300, 300), Dp('aloo_gobi', 160, 200, 200)];
check('no learned density before 3 weighed depth meals of a kind', densityFor(three.slice(0, 2), 'curry') === null && densityFor(three, 'curry').gPerMl === 1);
let cs = compareStudy(three);
check('each meal is judged with a density from the OTHER meals only', cs.compared === 3 && cs.depthMedianPct === 0 && cs.photoMedianPct === 20, JSON.stringify(cs));
check('three meals are not enough for a verdict', cs.verdict === 'need-more');
check('snaps holding two dishes are left out (the volume is the whole meal)', compareStudy([...three, Dp('daal_masoor', 200, 250, 600, 2)]).snaps === 3);
check('a meal with no depth is left out', compareStudy([...three, W('daal_masoor', 200, 250)]).snaps === 3);
// 30 meals across 10 dishes; true density 1.0 g/ml (curry) and 0.8 (rice). Photo off by 25%.
const DISHES10 = ['daal_masoor', 'chicken_karahi', 'aloo_gobi', 'bhindi', 'daal_chana', 'rajma', 'qeema', 'haleem', 'nihari', 'plain_rice'];
const study = noise => DISHES10.flatMap((id, k) => [0, 1, 2].map(n => { const g = 180 + 40 * n + 5 * k, dens = id === 'plain_rice' ? 0.8 : 1, wob = 1 + noise * Math.sin(k * 3.1 + n * 1.7);
  return Dp(id, g * 1.25, g, g / dens * wob); }));
cs = compareStudy(study(0.05));
check('30 meals, 10 dishes, depth within 5%, photo 25% off → depth better', cs.compared === 30 && cs.dishes === 10 && cs.verdict === 'depth-better' && cs.depthMedianPct <= 6 && cs.photoMedianPct === 25, JSON.stringify({ ...cs, rows: undefined }));
cs = compareStudy(study(0.35));
check('same meals, depth up to 35% off → not better, the photo stays', cs.verdict === 'depth-not-better', JSON.stringify({ ...cs, rows: undefined }));
check('the pass mark is written down', DEPTH_PASS.minMeals === 30 && DEPTH_PASS.minDishes === 10 && DEPTH_PASS.maxMedianPct === 15 && DEPTH_PASS.maxWorstPct === 25);
console.log(fails ? `\n${fails} FAILED` : '\nall calibration checks passed');
process.exit(fails ? 1 : 0);
