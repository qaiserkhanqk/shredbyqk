// Hard checks stay hidden until the phase and time since surgery allow them (js/rehab.js testGate).
// From the rehab evidence review, 2026-12-04 (docs/rehab-evidence/). Run: node tests/rehab-gates.test.mjs
import { COND, testGate } from '../js/rehab.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const now = Date.now(), W = 7 * 864e5;
const C = id => (COND[id] || (Array.isArray(COND) ? COND.find(c => c.id === id) : null));

check('ACL after surgery, week 2, phase 1: no max hop', !testGate(C('acl'), 'hop', { phase: 0, surgeryAt: now - 2 * W, postOp: true }, now).ok);
check('ACL: no landing test in phase 2 even at 14 weeks', !testGate(C('acl'), 'landingFPPA', { phase: 1, surgeryAt: now - 14 * W }, now).ok);
check('ACL: hop opens in phase 3 after 12 weeks', testGate(C('acl'), 'hopSingle', { phase: 2, surgeryAt: now - 13 * W }, now).ok);
check('ACL: knee bend is fine early', testGate(C('acl'), 'kneeFlexion', { phase: 0, surgeryAt: now - 1 * W }, now).ok);
check('meniscus repair: no max knee bend before 6 weeks', !testGate(C('postMeniscusRepair'), 'kneeFlexion', { phase: 0, surgeryAt: now - 3 * W }, now).ok);
const cap = testGate(C('postMeniscusRepair'), 'kneeFlexion', { phase: 1, surgeryAt: now - 7 * W, restrictions: { fields: { flexionLimitDeg: 90 } } }, now);
check('meniscus repair after 6 weeks: offered, with the surgeon\'s 90° limit shown', cap.ok && cap.cap === 90);
check('hip replacement: no fast sit-to-stand before 6 weeks', !testGate(C('postTHR'), 'chairStand30', { surgeryAt: now - 2 * W }, now).ok);
check('cuff repair: no arm raise in the sling (week 3)', !testGate(C('postCuffRepair'), 'shoulderFlexion', { surgeryAt: now - 3 * W }, now).ok);
check('cuff repair: no straight-arm hold before 12 weeks', !testGate(C('postCuffRepair'), 'armHold', { surgeryAt: now - 8 * W }, now).ok);
check('broken ankle: no hops in phase 2', !testGate(C('postAnkleFracture'), 'sideHop', { phase: 1, surgeryAt: now - 10 * W }, now).ok);
check('reason names what it waits for', /phase 3 and 12 weeks after surgery/.test(testGate(C('acl'), 'hop', { phase: 0, surgeryAt: now - W }, now).why || ''));
check('lower back pain: toe-reach not gated by this table', testGate(C('lbp'), 'trunkFlexion', { phase: 0 }, now).ok);
console.log(fails ? `rehab-gates: ${fails} FAILED` : 'rehab-gates: all pass');
process.exitCode = fails ? 1 : 0;
