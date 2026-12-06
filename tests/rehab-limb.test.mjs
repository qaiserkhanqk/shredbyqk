// Phone-on-limb shoulder rotation and wrist tests (comparison doc 2026-12-06, Part 1 gap #9). Requirement IDs LB-*
// are traced in docs/rehab-design-history.md. Run: node tests/rehab-limb.test.mjs
import { SENSOR_TESTS, sensorResult } from '../js/limb.js';
import { ROM_TESTS } from '../js/rom.js';
import { COND, reportData, reportText } from '../js/rehab.js';
import { ANGLE_TESTS, errorBand } from '../js/assess.js';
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

console.log(fails ? `${fails} FAILED` : 'rehab-limb: all pass'); if (fails) process.exit(1);
