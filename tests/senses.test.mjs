import assert from 'node:assert/strict';
import * as SE from '../js/senses.js';
import * as LP from '../js/longevity-plan.js';
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  ', name); };
ok('stand-out list speaks plainly and only from answers', () => {
  assert.deepEqual(SE.standOut({}), []);
  const s = SE.standOut({ bleed: true, twice: false, test2y: false, noise: true });
  assert.deepEqual(s.map(x => x.id), ['bleed', 'twice', 'test2y', 'hearing']);
});
ok('red flags go to the doctor list first', () => {
  const p = SE.sensesPlan({ ulcer: true, suddenEye: true });
  assert.deepEqual(SE.redFlags({ ulcer: true, suddenEye: true }), ['ulcer', 'suddenEye']);
  // 19 Dec 2026, deliberate change (QK final brief §3): a saved answer to the old combined sudden-eye question is read
  // as an emergency, because we cannot tell sight loss from floaters. Was: /urgent eye care today/.
  assert.ok(/3 weeks/.test(p.doctor[0])); assert.ok(/Seek emergency care now/.test(p.doctor[1]));
  assert.ok(/urgent eye care today/.test(SE.sensesPlan({ eyeUrgent: true }).doctor[0]));
});
ok('plan follows answers: bleeding gums, tobacco, screens, diabetes; minors get outdoor time', () => {
  const p = SE.sensesPlan({ bleed: true, tobacco: true, screens: true, diabetes: true });
  const ids = [...p.care, ...p.habits].map(c => c.id);
  for (const i of ['between', 'quitTobacco', 'screenBreaks']) assert.ok(ids.includes(i), i);
  assert.ok(/1 to 2 years/.test(p.care.find(c => c.id === 'eyeTest').title));
  assert.ok(SE.sensesPlan({}, { minor: true }).habits.some(c => c.id === 'outdoors'));
  for (const k of ['care', 'food', 'habits', 'moves']) for (const c of p[k]) assert.ok(LP.ok(c), `${k}/${c.id}`);
});
console.log(`senses: ${n} passed, 0 failed`);
