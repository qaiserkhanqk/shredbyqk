// Camera and phone-on-limb readings of the same joint (js/two-check.js), and what they do to a phase check. 31 Dec 2026.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../js/two-check.js';
import { COND, evaluatePhase } from '../js/rehab.js';
import { rangeLevel } from '../js/rehab-range.js';
import { SENSOR_TESTS } from '../js/limb.js';
import { ROM_TESTS } from '../js/rom.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
const at = 1.8e12, cam = (value, o = {}) => ({ test: 'kneeFlexion', side: 'L', value, method: 'camera', at, ...o }), sen = (value, o = {}) => cam(value, { method: 'sensor', at: at + 6e4, ...o });

t('only joints both ways can measure', () => { for (const id of T.TWO_CHECK) assert.ok(SENSOR_TESTS[id] && ROM_TESTS[id] && !ROM_TESTS[id].sensorOnly, id); });
t('close readings agree, far ones do not; the edge of the margin agrees', () => {
  const c = cam(120); assert.equal(T.compare([c, sen(126)], c).agree, true); assert.equal(T.compare([c, sen(128)], c).agree, true); assert.equal(T.compare([c, sen(129)], c).agree, false); });
t('the shoulder uses its own wider margin', () => { const c = cam(150, { test: 'shoulderFlexion' }); assert.equal(T.compare([c, sen(139, { test: 'shoulderFlexion' })], c).agree, true); });
t('no pair: other side, other joint, same way, too long apart, an uploaded clip, no side, not a number', () => {
  const c = cam(120); for (const o of [{ side: 'R' }, { test: 'kneeExtension' }, { method: 'camera' }, { at: at + T.TOGETHER_MS + 1 }, { source: 'file' }, { side: null }, { value: null }, { method: 'clinician' }, { method: 'entered' }]) assert.equal(T.compare([c, sen(90, o)], c), null, JSON.stringify(o)); });
const val = (list, op = '>=', side = 'L') => { const r = T.settled(list, list[0].test, op).filter(x => T.valueOn(x, side) != null).slice(-1)[0]; return T.valueOn(r, side); }, M = 6e4;
t('order does not matter', () => { const c = cam(120), s = sen(100); assert.equal(T.compare([c, s], c).diff, 20); assert.equal(T.compare([c, s], s).diff, 20); });
t('the newest second reading is the one compared', () => { const c = cam(120, { at: at + 2e5 }); assert.equal(T.compare([sen(90), sen(119, { at: at + 1e5 }), c], c).agree, true); });
t('while they differ the most cautious counts, whichever came last and whichever way is better', () => { for (const l of [[cam(130), sen(100)], [cam(100), sen(130)]]) { assert.equal(val(l), 100); assert.equal(val(l, '<='), 130); } });
t('when they are close nothing is changed', () => { const l = [cam(120), sen(115)]; assert.equal(T.settled(l, 'kneeFlexion', '>='), l); });
// The independent review's cases, 31 Dec 2026: each of these used to close or side-step a disagreement.
t('it stays open: waiting 16 minutes, an uploaded clip, a typed-in number, or only one of the two done again', () => {
  const two = [cam(125), sen(95)];
  for (const next of [cam(125, { at: at + 16 * M }), cam(125, { at: at + 30 * 864e5 }), cam(125, { at: at + 2 * M, source: 'file' }), cam(125, { at: at + 2 * M, method: 'entered' }), sen(124, { at: at + 3 * M })]) { assert.equal(T.isOpen([...two, next], 'kneeFlexion', 'L'), true); assert.equal(val([...two, next]), 95, JSON.stringify(next)); } });
t('it closes when both are done again and are close, or a clinician measures it', () => {
  const two = [cam(125), sen(95)], again = [...two, cam(120, { at: at + 5 * M }), sen(118, { at: at + 7 * M })]; assert.equal(T.isOpen(again, 'kneeFlexion', 'L'), false); assert.equal(val(again), 118);
  assert.equal(val([...two, cam(121, { at: at + 5 * M, method: 'clinician' })]), 121); });
// Second look, 31 Dec 2026: an old reading used to hold a person for good when their two ways always differ a little.
t('both done again and still apart: open, and the worse of the newest two counts, not an old one', () => { const l = [cam(100), sen(114), cam(131, { at: at + 49 * 864e5 }), sen(118, { at: at + 49 * 864e5 + M })]; assert.equal(T.isOpen(l, 'kneeFlexion', 'L'), true); assert.equal(val(l), 118); });
t('a left/right goal uses the worse reading of the injured side, and never lowers the healthy one', () => {
  const now = Date.now(), i = COND.frozenShoulder.phases.findIndex(p => p.criteria.some(c => c.type === 'lsi' && c.test === 'shoulderAbduction')); assert.ok(i >= 0); const goal = COND.frozenShoulder.phases[i].criteria.find(c => c.type === 'lsi' && c.test === 'shoulderAbduction');
  const both = { test: 'shoulderAbduction', side: null, value: null, L: 140, R: 150, method: 'camera', at: now - 3e5 }, one = (side, value) => ({ test: 'shoulderAbduction', side, value, method: 'sensor', at: now - 1e5 });
  const met = tests => evaluatePhase(COND.frozenShoulder, i, { cond: 'frozenShoulder', phase: i, injured: 'L', tests, checkins: [], sessions: [], strength: [], log: [], startedAt: now - 9e9, phaseStartedAt: now - 9e9 }).items.filter(x => goal.label ? x.label === goal.label : x.test === 'shoulderAbduction').map(x => x.met);
  assert.deepEqual(met([both]), [true]); assert.deepEqual(met([both, one('L', 100)]), [false]); assert.equal(T.settled([both, one('R', 105)], 'shoulderAbduction', '>=', ['L'])[0].R, 150); });
t('after "Do both again" the new camera result asks for the phone, not a match with the old one', () => { const c = cam(97, { at: at + 5 * M }), l = [cam(125), sen(95), c]; assert.equal(T.compare(l, c), null); assert.equal(T.otherWay(l, c), 'sensor'); });
t('the other leg is not touched, and stored readings are never changed', () => { const l = [cam(125), sen(95), cam(140, { side: 'R' })], was = JSON.stringify(l); assert.equal(val(l, '>=', 'R'), 140); assert.equal(JSON.stringify(l), was); });
t('a fair or poor camera recording is not a check', () => { const s = sen(95); assert.equal(T.compare([cam(125, { level: 'fair' }), s], s), null); });
t('both arms filmed at once: each side is compared with that side only, and the side that differs is the one shown', () => {
  const both = { test: 'shoulderAbduction', side: null, value: null, L: 140, R: 160, method: 'camera', at: at + 2 * M }, right = sen(120, { test: 'shoulderAbduction', side: 'R' }), all = [right, both];
  assert.equal(T.compare(all, both, 'R').agree, false); assert.equal(T.compare(all, both, 'L'), null); assert.equal(val(all, '>=', 'R'), 120); assert.equal(val(all, '>=', 'L'), 140); assert.equal(T.sideFor(all, both, null), 'R'); assert.equal(T.sideFor([both], both, null), 'L'); assert.equal(T.sideFor([both], both, 'R'), 'R'); });
t('the second check is offered once', () => { const c = cam(120), s = sen(120), hop = cam(5, { test: 'hop' }); assert.equal(T.otherWay([c], c), 'sensor'); assert.equal(T.otherWay([s], s), 'camera'); assert.equal(T.otherWay([c, s], c), null); assert.equal(T.otherWay([hop], hop), null); });
t('harder exercises do not come back while the two differ', () => { const x = rangeLevel('kneeFlexion', [cam(80), sen(100)], 'L'); assert.equal(x.level, 'limited'); assert.equal(x.value, 80); });
t('a lower healthy side never makes the plan easier (found by random cases against version 350)', () => {
  const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11), O = { limited: 0, partial: 1, full: 2 };
  for (let k = 0; k < 20000; k++) { const l = Array.from({ length: 2 + Math.floor(R() * 5) }, (_, i) => ({ test: 'kneeFlexion', side: R() < 0.5 ? 'L' : 'R', value: 70 + Math.round(R() * 80), method: R() < 0.5 ? 'camera' : 'sensor', at: at + i * M * (R() < 0.2 ? 30 : 3) })).sort((a, b) => a.at - b.at);
    const now = rangeLevel('kneeFlexion', l, 'L'), typed = rangeLevel('kneeFlexion', l.map(x => ({ ...x, source: 'file' })), 'L'); if (now.measured) assert.ok(O[now.level] <= O[typed.level], JSON.stringify(l)); } });
t('the learning record gets two readings, neither called the truth', () => { const c = cam(120), r = T.asReadings('kneeFlexion:L', T.compare([c, sen(100)], c)); assert.deepEqual(r.map(x => x.answers['kneeFlexion:L']), [120, 100]); assert.equal(JSON.stringify(r).includes('truth'), false); assert.deepEqual(T.asReadings('x', null), []); });

// A real programme: a camera reading that passes must not pass the phase when the phone, minutes later or before, says no.
const found = []; for (const [id, c] of Object.entries(COND)) c.phases.forEach((ph, i) => (ph.criteria || []).forEach(k => { if (k.test === 'kneeFlexion' && k.op === '>=') found.push([id, i, k]); }));
t('a phase check uses the worse of two readings that differ', () => {
  assert.ok(found.length, 'no programme with a knee-bend check'); const [id, i, k] = found[0], now = Date.now();
  const met = tests => evaluatePhase(COND[id], i, { cond: id, phase: i, injured: 'L', tests, checkins: [], sessions: [], strength: [], log: [], startedAt: now - 9e9, phaseStartedAt: now - 9e9 }).items.find(x => x.test === 'kneeFlexion' || new RegExp('knee bend|bend', 'i').test(x.label || x.text || ''))?.met;
  const good = cam(k.v + 20, { at: now - 3e5 }), bad = sen(k.v - 20, { at: now - 1e5 });
  assert.equal(met([good]), true, 'one good reading passes'); assert.equal(met([good, bad]), false); assert.equal(met([{ ...bad, at: now - 3e5 }, { ...good, at: now - 1e5 }]), false, 'a later good camera reading does not wipe out the phone');
  assert.equal(met([good, sen(k.v + 16, { at: now - 1e5 })]), true, 'two that agree pass'); });
t('the file is in the offline list', () => assert.ok(readFileSync('sw.js', 'utf8').includes("'js/two-check.js'")));
console.log(`two-check: ${n} checks pass`);
