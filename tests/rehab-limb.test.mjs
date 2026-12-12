// Phone-on-limb shoulder rotation and wrist tests (comparison doc 2026-12-06, Part 1 gap #9). Requirement IDs LB-*
// are traced in docs/rehab-design-history.md. Run: node tests/rehab-limb.test.mjs
import { SENSOR_TESTS, sensorResult, PAST_STRAIGHT_MIN, PAST_STRAIGHT_PHYSIO, pastStraightNote } from '../js/limb.js';
import { ROM_TESTS } from '../js/rom.js';
import { COND, reportData, reportText } from '../js/rehab.js';
import { ANGLE_TESTS, errorBand, MEASURE_ERROR } from '../js/assess.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const NEW = ['shoulderER', 'shoulderIR', 'wristFlexion', 'wristExtension'];
const g = 9.81, rad = d => d * Math.PI / 180;
const at = deg => ({ x: 0, y: g * Math.cos(rad(deg)), z: g * Math.sin(rad(deg)) }); // phone tipped `deg` in one plane

// LB-1 the four tests exist on both sides of the app, phone only
check('LB-1 shoulder turn out/in and wrist bend down/up are phone-on-limb tests', NEW.every(id => SENSOR_TESTS[id] && SENSOR_TESTS[id].steps.length === 2));
check('LB-1 they share ids with the measurement list, marked phone-only', NEW.every(id => ROM_TESTS[id]?.sensorOnly === true && ROM_TESTS[id].unit === '°'));
check('LB-1 they are angle tests with the phone\'s working margin', NEW.every(id => ANGLE_TESTS.includes(id) && errorBand(id, 'sensor') === 5));
check('LB-1 shoulder rotation is measured lying down with the arm out at 90°, where gravity can see it', ['shoulderER', 'shoulderIR'].every(id => /Lie on your back, arm out to the side at shoulder height, elbow bent to a right angle/.test(SENSOR_TESTS[id].steps[0].say)));

// LB-2 the maths: the angle between the start and end positions, median of 3 tries
const er = sensorResult('shoulderER', [[at(0), at(75)], [at(0), at(78)], [at(0), at(76)]]);
check('LB-2 forearm turned 75–78° from vertical gives the median, 76°', er.ok && er.value === 76 && er.method === 'sensor', JSON.stringify(er));
const wf = sensorResult('wristFlexion', [[at(90), at(90 + 62)], [at(90), at(90 + 60)], [at(90), at(90 + 61)]]);
check('LB-2 wrist bent 60–62° from level gives 61°', wf.ok && wf.value === 61, JSON.stringify(wf));
const loose = sensorResult('wristExtension', [[at(0), at(40)], [at(0), at(55)], [at(0), at(48)]]);
check('LB-2 tries more than 6° apart are kept but flagged as less certain', loose.ok && loose.spread === 15 && /less certain/.test(loose.issues[0]));

// LB-3 which programmes get them, and which deliberately don't
check('LB-3 frozen shoulder, rotator cuff and the shoulder movement check measure rotation', ['frozenShoulder', 'cuff', 'shoulderCheck'].every(id => COND[id].tests.includes('shoulderER') && COND[id].tests.includes('shoulderIR')));
check('LB-3 shoulder instability does not: arm out and turned back is the position that dislocates', !COND.shoulderInstability.tests.includes('shoulderER'));
check('LB-3 after cuff repair it waits for the surgeon\'s plan', !COND.postCuffRepair.tests.includes('shoulderER'));
check('LB-3 wrist sprain and De Quervain\'s measure wrist bend', ['wristSprain', 'deQuervain'].every(id => COND[id].tests.includes('wristFlexion') && COND[id].tests.includes('wristExtension')));

// LB-4 the report names them
const p = { cond: 'frozenShoulder', phase: 0, injured: 'R', startedAt: 0, phaseStartedAt: 0, checkins: [], psfs: [], notes: [], tests: [{ at: 1, test: 'shoulderER', side: 'R', value: 40, method: 'sensor' }, { at: 2, test: 'shoulderER', side: 'R', value: 55, method: 'sensor' }] };
check('LB-4 the report lists shoulder turn-out with the phone as the method', /Shoulder turn out \(right\): 40° → 55°.*phone on limb/.test(reportText(reportData(p, {}, 3))), reportText(reportData(p, {}, 3)).split('\n').filter(l => /turn/.test(l)).join());

// LB-5 knee: signed like the camera test (rom.js signedKneeFlex), so a knee past straight isn't read as "short of straight".
// Phone as the steps say (screen out, top pointing down the leg), leg out in front: thigh flat = at(90); bending the knee
// turns the shin reading towards at(90 + bend), going past straight towards at(90 - past).
const knee = (id, list, s = 1, flip = v => v) => sensorResult(id, list.map(b => [flip(at(90)), flip(at(90 + b))].map(v => ({ x: v.x * s, y: v.y * s, z: v.z * s }))));
const ext = knee('kneeExtension', [0, 0, 0]);
check('LB-5 knee straight: 0° short of straight, not past straight', ext.value === 0 && ext.pastStraight === 0, JSON.stringify(ext));
const short = knee('kneeExtension', [8, 7, 9]);
check('LB-5 knee 7-9° short of straight: 8° (unchanged)', short.value === 8 && short.pastStraight === 0, JSON.stringify(short));
// "Past straight" only when MORE than 5° past straight (was 2°), with the physio line. Signed off by QK, 12 Dec 2026 (physio-approved).
const PHYSIO = 'Check with your physio if this says past straight.';
check('LB-5 the past-straight cut-off is 5°, the same as the phone\'s working margin', PAST_STRAIGHT_MIN === 5 && PAST_STRAIGHT_MIN === MEASURE_ERROR.sensor.default && PAST_STRAIGHT_PHYSIO === PHYSIO);
check('LB-5 margins unchanged: phone 5°, ankle 4°', MEASURE_ERROR.sensor.default === 5 && MEASURE_ERROR.sensor.ankleDorsiflexion === 4 && errorBand('kneeExtension', 'sensor') === 5 && errorBand('kneeFlexion', 'sensor') === 5 && errorBand('ankleDorsiflexion', 'sensor') === 4);
const hyper3 = knee('kneeExtension', [-3, -3, -4]);
check('LB-5 knee 3° past straight: shown as straight, no physio line', hyper3.value === 0 && hyper3.pastStraight === 0 && !('pastStraightNote' in hyper3) && !JSON.stringify(hyper3).includes('physio'), JSON.stringify(hyper3));
const hyper5 = knee('kneeExtension', [-5, -6, -5]);
check('LB-5 knee exactly 5° past straight: still shown as straight (must be more than 5°)', hyper5.value === 0 && hyper5.pastStraight === 0 && !hyper5.pastStraightNote, JSON.stringify(hyper5));
const hyper = knee('kneeExtension', [-6, -7, -6]);
check('LB-5 knee 6° past straight: 0° short of straight, pastStraight 6, with the physio line', hyper.value === 0 && hyper.pastStraight === 6 && hyper.pastStraightNote === `The phone read about 6° past straight. ${PHYSIO}`, JSON.stringify(hyper));
const hyperIos = knee('kneeExtension', [-6, -7, -6], -1);
check('LB-5 same answer when gravity is reported with the opposite sign (iOS vs Android)', hyperIos.value === 0 && hyperIos.pastStraight === 6 && hyperIos.pastStraightNote === hyper.pastStraightNote, JSON.stringify(hyperIos));
check('LB-5 the physio line goes with every past-straight wording, and none without it', pastStraightNote(6).endsWith(PHYSIO) && pastStraightNote(12).endsWith(PHYSIO) && pastStraightNote(0) === '');
check('LB-5 results that are not past straight carry no physio line', ![ext, short].some(r => r.pastStraightNote));
check('LB-5 wording: no "accurate", "validated", diagnosis or promise', !/accurate|validated|diagnos|treat|cure|will /i.test(pastStraightNote(6)));
const flex = knee('kneeFlexion', [120, 118, 121]);
check('LB-5 knee bend 118-121°: 120° (unchanged)', flex.value === 120 && !flex.pastStraight && !flex.pastStraightNote, JSON.stringify(flex));
const upside = v => ({ x: -v.x, y: -v.y, z: v.z }); // phone turned round (top pointing up the leg) for both readings
check('LB-5 a big bend counts as a bend whichever way round the phone is held', knee('kneeFlexion', [120, 118, 121], 1, upside).value === 120);
const screenIn = v => ({ x: -v.x, y: v.y, z: -v.z }); // screen against the leg
const stiff = knee('kneeExtension', [18, 14, 16], 1, screenIn);
check('LB-5 phone held screen-in: a knee 14-18° short is still "short", decided from the clearly bent try', stiff.value === 16 && stiff.pastStraight === 0, JSON.stringify(stiff));
check('LB-5 one try on its own: compute gives a bend as positive', Math.round(SENSOR_TESTS.kneeFlexion.compute([at(90), at(0)])) === 90 && Math.round(SENSOR_TESTS.kneeExtension.compute([at(90), at(85)])) === -5);

console.log(fails ? `${fails} FAILED` : 'rehab-limb: all pass'); if (fails) process.exit(1);
