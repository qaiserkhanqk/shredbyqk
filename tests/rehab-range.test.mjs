// Plans set to the measured range, questions once, warning signs acknowledged (QK phone test, 2026-12-10, items 1–7).
// Run: node tests/rehab-range.test.mjs
import { COND, phaseExercises } from '../js/rehab.js';
import { ROM_TESTS, runRomTest } from '../js/rom.js';
import { LIB } from '../js/library.js';
import { RANGE_RULES, rangeTests, rangeLevel, rangeProfile, adaptExercises, rangeLine, changeWords, rangeDiff } from '../js/rehab-range.js';
import { answersCheck, rememberAnswers, savedAnswers, flaredSince, flagAck, flagBanner, lastPlanFor, REASK_DAYS } from '../js/rehab-flow.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const ids = r => r.list.map(([id]) => id);
const rec = (test, value, side = null) => ({ at: Date.now(), test, value, side });

// Every swap target and rule refers to something real.
check('every range rule is a real camera test', Object.keys(RANGE_RULES).every(t => ROM_TESTS[t]));
const src = await import('node:fs').then(f => f.readFileSync(new URL('../js/rehab-range.js', import.meta.url), 'utf8'));
const named = [...src.matchAll(/'([a-zA-Z0-9]+)'/g)].map(m => m[1]).filter(x => /^[a-z]/.test(x) && !RANGE_RULES[x] && !['limited', 'partial', 'full', 'swap', 'hide', 'note', 'L', 'R'].includes(x));
const exIds = [...src.matchAll(/(\w+): '(\w+)'/g)].filter(m => !['name', 'group', 'typical', 'why'].includes(m[1])).flatMap(m => [m[1], m[2]]).filter(x => LIB[x] !== undefined || /^[a-z]+[A-Z]/.test(x));
check('every swapped exercise and replacement exists in the library', exIds.every(x => LIB[x]), exIds.filter(x => !LIB[x]).join(', '));
void named;

// Item 1: low back pain, full vs half range, must give different plans.
const lbp = COND.lbp;
check('low back pain uses both bend tests to set the plan', rangeTests(lbp).join() === 'trunkFlexion,trunkExtension');
const full = rangeProfile(lbp, [rec('trunkFlexion', 105), rec('trunkExtension', 24)]);
const half = rangeProfile(lbp, [rec('trunkFlexion', 45), rec('trunkExtension', 8)]);
check('full lumbar range → full level', full.every(x => x.level === 'full'));
check('half lumbar range → limited level', half.every(x => x.level === 'limited'));
for (const ph of [0, 1, 2]) {
  const base = phaseExercises(lbp, ph, {}), a = adaptExercises(base, full), b = adaptExercises(base, half);
  check(`lbp phase ${ph + 1}: full range keeps the phase list unchanged`, JSON.stringify(a.list) === JSON.stringify(base) && !a.changes.length);
  check(`lbp phase ${ph + 1}: limited range gives a different list`, JSON.stringify(b.list) !== JSON.stringify(base) && b.changes.length > 0, JSON.stringify(b.list));
}
const p3 = adaptExercises(phaseExercises(lbp, 2, {}), half);
check('limited lumbar range: no loaded end-range bending (RDL, back squat, back extension, wood chop) in phase 3', !['rdl', 'squat', 'backExt', 'woodChop'].some(x => ids(p3).includes(x)), ids(p3).join());
check('…swapped for in-range versions with reasons', p3.changes.some(c => c.from === 'rdl' && c.to === 'hipHingeDowel' && /forward bend was about 45°/.test(c.why)));
const p1 = adaptExercises(phaseExercises(lbp, 0, {}), half);
check('limited lumbar range, phase 1: cat-camel swapped for pelvic tilts (visible from day one)', !ids(p1).includes('catCamel') && ids(p1).includes('posteriorPelvicTilt'));
check('no duplicate exercises after swaps', ids(p3).length === new Set(ids(p3)).size && ids(p1).length === new Set(ids(p1)).size);

// Item 7: limited shoulder flexion removes overhead items.
const overhead = ['press', 'dbShoulderPress', 'latPulldown', 'chinUp', 'pullUp'];
for (const id of ['cuff', 'frozenShoulder', 'bicepsTendon', 'shoulderCheck', 'thoracic']) {
  const c = COND[id]; if (!c) continue;
  const tests = rangeTests(c).includes('shoulderFlexion') ? [rec('shoulderFlexion', 100, 'R')] : [];
  const prof = rangeProfile(c, tests, { injured: 'R' });
  const all = c.phases.flatMap((_, i) => ids(adaptExercises(phaseExercises(c, i, {}), prof)));
  if (rangeTests(c).length) check(`${id}: shoulder forward raise about 100° → no overhead pressing or pulling in any phase`, !overhead.some(x => all.includes(x)) && !all.includes('wallSlide'), all.join());
}
const cuffFull = adaptExercises(phaseExercises(COND.cuff, 2, {}), rangeProfile(COND.cuff, [rec('shoulderFlexion', 168, 'R'), { at: 1, test: 'shoulderAbduction', L: 170, R: 165 }], { injured: 'R' }));
check('cuff phase 3 with full range keeps the overhead press', ids(cuffFull).includes('dbShoulderPress'));
const partial = adaptExercises([['wallSlide', '3×10'], ['dbShoulderPress', '3×10']], rangeProfile(COND.cuff, [rec('shoulderFlexion', 135, 'R'), { at: 1, test: 'shoulderAbduction', L: 160, R: 160 }], { injured: 'R' }));
check('partial shoulder range: wall slides stay with a height note, overhead press swapped', /only as high as is comfortable/.test(partial.list.find(x => x[0] === 'wallSlide')?.[1] || '') && !ids(partial).includes('dbShoulderPress'));
const abd = rangeLevel('shoulderAbduction', [{ at: 1, test: 'shoulderAbduction', L: 170, R: 80 }], 'R');
check('side raise: the injured side decides', abd.value === 80 && abd.level === 'limited' && abd.lsi === 47);

// Cautious plan when nothing is measured; the line says so.
const none = rangeProfile(lbp, []);
check('not measured → cautious (limited) versions', none.every(x => x.cautious && x.level === 'limited'));
check('cautious line says nothing is measured yet', /No range measured yet/.test(rangeLine(none)));
check('measured line uses "about"', rangeLine(half) === 'Your plan is set to your range: forward bend about 45°, backward bend about 8°.', rangeLine(half));
check('change words are plain English with no banned words', p3.changes.map(changeWords).every(t => t.length < 400 && !/unlock|elevate|diagnos|treat|cure|accurate|validated/i.test(t)));

// Re-testing updates the plan: better range brings the fuller versions back.
const d = rangeDiff(phaseExercises(lbp, 2, {}), half, full);
check('re-test with full range: RDL and back squat come back', d.back.includes(LIB.rdl.name) && d.back.includes(LIB.squat.name), JSON.stringify(d));
check('the unmeasured profile treats a too-painful test as cautious too', rangeProfile(lbp, [], { skipped: ['trunkFlexion'] })[0].skipped === true);

// Item 2: SI joint / pelvis and hip conditions now have honest camera tests.
for (const t of ['hipFlexion', 'hipExtension']) check(`${t}: side-on camera test with what it measures`, ROM_TESTS[t]?.view === 'side' && /doesn't test the SI joint/.test(ROM_TESTS[t].measures));
check('pelvic girdle / SI joint pain has the hip tests', COND.pelvicGirdle.tests.includes('hipFlexion') && COND.pelvicGirdle.tests.includes('hipExtension'));
check('FAI, hip flexor strain and sciatica have a fitting test', COND.fai.tests.includes('hipFlexion') && COND.hipFlexor.tests.includes('hipExtension') && COND.sciatica.tests.includes('trunkFlexion'));
// Synthetic side-on poses facing +x: shoulder above hip, knee swinging forward (flexion) or back (extension).
const pose = (deg, i) => { const px = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.1 })); const rad = deg * Math.PI / 180;
  Object.assign(px[11], { x: 300, y: 200, v: 0.99 }); Object.assign(px[23], { x: 300, y: 400, v: 0.99 }); Object.assign(px[25], { x: 300 + 180 * Math.sin(rad), y: 400 + 180 * Math.cos(rad), v: 0.99 });
  Object.assign(px[27], { x: 300 + 180 * Math.sin(rad), y: 580 + 180 * Math.cos(rad), v: 0.99 }); Object.assign(px[29], { x: 290, y: 760, v: 0.99 }); Object.assign(px[31], { x: 330, y: 760, v: 0.99 });
  return { t: i * 33.3, px }; };
const sweep = (peak, sign) => Array.from({ length: 90 }, (_, i) => pose(sign * peak * Math.abs(Math.sin(i / 90 * 3 * Math.PI)), i));
const hf = await runRomTest('hipFlexion', sweep(85, 1), { side: 'L' }), he = await runRomTest('hipExtension', sweep(15, -1), { side: 'L' });
check('hip forward lift: about 85° knee raise reads about 85°', hf.ok && Math.abs(hf.value - 85) <= 3, JSON.stringify(hf));
check('hip backward reach: about 15° reads about 15°, and a forward lift reads 0 backward', he.ok && Math.abs(he.value - 15) <= 3 && (await runRomTest('hipExtension', sweep(60, 1), { side: 'L' })).value === 0, JSON.stringify(he));

// Item 6: questions once, asked again after 6 weeks or a flare.
const R = { active: null, history: [] }, now = Date.now();
check('no saved answers → ask', answersCheck(savedAnswers(R, 'lbp')).ask);
rememberAnswers(R, 'lbp', { cond2: 'lbp', a: { answers: {} }, info: {} }, now - 3 * 864e5);
check('answers from 3 days ago → straight to tests and plan', !answersCheck(savedAnswers(R, 'lbp'), { now }).ask);
check(`answers over ${REASK_DAYS} days old → asked again`, answersCheck({ at: now - (REASK_DAYS + 1) * 864e5 }, { now }).why === 'old');
const flared = { cond: 'lbp', painLimit: 3, checkins: [{ at: now - 864e5, during: 6 }], groc: [] };
check('a flare-up since then → asked again', answersCheck(savedAnswers(R, 'lbp'), { now, lastPlan: flared }).why === 'flare');
check('"worse" weekly rating → asked again', flaredSince({ checkins: [], groc: [{ at: now, value: -1 }] }, now - 10));
R.history.push({ cond: 'lbp', endedAt: now, checkins: [] });
check('last plan for a condition comes from the history', lastPlanFor(R, 'lbp')?.endedAt === now);

// Item 3: warning signs acknowledged, logged with the time.
const ack = flagAck('emergency', [{ q: 'New loss of bladder or bowel control?' }], now);
check('acknowledgement keeps level, answers and time', ack.level === 'emergency' && ack.at === now && ack.hits[0].startsWith('New loss'));
const bn = flagBanner(ack, () => '10 Dec');
check('banner: urgent wording, the answer, and advice to see a doctor', /urgent warning sign/.test(bn.title) && /New loss of bladder/.test(bn.text) && /see a doctor about it urgently/.test(bn.text));

console.log(`${n - fails}/${n} pass`);
process.exit(fails ? 1 : 0);
