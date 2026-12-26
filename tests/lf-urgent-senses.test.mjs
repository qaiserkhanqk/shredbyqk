/**
 * Launch fixes, Team A (26 Dec 2026): audit T06. A second eye or ear warning hid a more urgent one that had been taken
 * back to blank. Synthetic answers; a small stand-in for the page. Run in Asia/Dubai and Asia/Karachi.
 */
import assert from 'node:assert/strict';
import * as SE from '../js/senses.js';
import { startHere } from '../js/lghome.js';
import { clearByDoctor, urgentOpen } from '../js/exercise-safety.js';
const els = {}, el = k => (els[k] ??= { innerHTML: '', hidden: false, addEventListener() {}, focus() {}, scrollIntoView() {} });
globalThis.document = { querySelector: el, getElementById: k => el('#' + k), addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const UI = await import('../js/senses-ui.js');
let n = 0, bad = 0; const t = (name, fn) => { try { fn(); n++; console.log('ok', name); } catch (e) { bad++; console.log('FAIL', name, '·', e.message.split('\n')[0]); } };
const now = Date.now();
const person = steps => { const S = { profile: { age: 40 }, senses: { answers: {} } }; steps.forEach(([id, v], i) => { if (v === undefined) delete S.senses.answers[id]; else S.senses.answers[id] = v; SE.syncSensesUrgent(S, now + i); }); return S; };
const draw = S => { UI.initSenses({ S, persist() {}, toast() {}, go() {} }); UI.renderSenses(); return el('#seUrgent').innerHTML; };
const both = [['suddenSight', true], ['suddenEar', true], ['suddenSight', undefined]], other = [['suddenSight', true], ['suddenSight', undefined], ['suddenEar', true]];
for (const [name, steps] of [['Yes, Yes, first taken back', both], ['Yes, taken back, then the ear Yes', other]]) {
  t(`${name}: Longevity says emergency and leads with the sight answer`, () => { const S = person(steps), x = startHere([], { now, S }); assert.equal(x.urgent, 'emergency'); assert.equal(x.line, SE.URGENT.suddenSight.head); assert.equal(x.defer, false); });
  t(`${name}: the screen shows both, the emergency first, and says the blank is not a No`, () => {
    const h = draw(person(steps)), a = h.indexOf('data-sepending="suddenSight"'), b = h.indexOf('data-seurgent="suddenEar"');
    assert.ok(a >= 0 && b > a, h); assert.match(h, /A blank is not a No/); assert.equal((h.match(/data-go="help"/g) || []).length, 1);
  });
}
t('an explicit No to the sight question leaves only the ear answer', () => { const S = person([...both, ['suddenSight', false]]); assert.equal(startHere([], { now, S }).urgent, 'urgent'); assert.ok(!/suddenSight/.test(draw(S))); assert.deepEqual(urgentOpen(S), ['senses']); });
t('each alone: Yes, and taken back to blank, stay open; after a restart too', () => { for (const id of ['suddenSight', 'eyeUrgent', 'suddenEar']) for (const s of [[[id, true]], [[id, true], [id, undefined]]]) { const S = JSON.parse(JSON.stringify(person(s))); assert.equal(SE.openUrgent(S).items[0].id, id); assert.equal(SE.openUrgent(S).level, SE.URGENT[id].level); } });
t('the older combined eye question can still be answered after it was taken back to blank', () => { draw(person([['suddenEye', true], ['suddenEye', undefined]])); assert.match(el('#seCheck').innerHTML, /data-seq="suddenEye"/); });
t('nothing answered: no urgent block', () => { assert.equal(draw(person([])), ''); assert.equal(SE.openUrgent({ senses: { answers: {} } }).level, null); });
t('a doctor clearance, then a different urgent Yes: held again', () => { const S = person([['suddenEar', true]]); clearByDoctor(S, now + 5, 'x'); SE.syncSensesUrgent(S, now + 6); assert.deepEqual(urgentOpen(S), []); S.senses.answers.suddenSight = true; SE.syncSensesUrgent(S, now + 7); assert.deepEqual(urgentOpen(S), ['senses']); });
console.log(`lf-urgent-senses: ${n} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
