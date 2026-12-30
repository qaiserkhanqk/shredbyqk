// Urdu screens are paused (QK, 30 Dec 2026). js/urdu-pause.js. Run: node tests/urdu-pause.test.mjs
import assert from 'node:assert/strict';
import { settleUrdu, urduOn } from '../js/urdu-pause.js';
import { PROTO_FLAGS } from '../js/proto-flags.js';
import { readFileSync } from 'node:fs';
const box = v => ({ getItem: () => v });
assert.equal(PROTO_FLAGS.urduScreens.default, false); assert.equal(urduOn(box(null)), false);
assert.equal(urduOn(box('{"urduScreens":true}')), true); assert.equal(urduOn(box('broken')), false);
const S = { food: { lang: 'ur', log: [1] }, profile: { coachLang: 'ur', name: 'A' } };
assert.equal(settleUrdu(S, false), true);
assert.deepEqual(S, { food: { lang: 'en', langPaused: 'ur', log: [1] }, profile: { coachLang: 'en', coachLangPaused: 'ur', name: 'A' } });
assert.equal(settleUrdu(S, false), false, 'a second start changes nothing'); assert.equal(S.food.langPaused, 'ur');
assert.equal(settleUrdu(S, true), true);
assert.deepEqual(S, { food: { lang: 'ur', log: [1] }, profile: { coachLang: 'ur', name: 'A' } }, 'switched on again: the choice is back');
const E = { food: { lang: 'en' }, profile: {} }; assert.equal(settleUrdu(E, false), false); assert.equal(settleUrdu(E, true), false);
for (const x of [null, undefined, {}, { food: null }]) assert.equal(settleUrdu(x, false), false);
// Muhammad's own language and the safety text must not depend on the switch.
for (const f of ['chatbot', 'muhammad-safety', 'safety']) assert.ok(!/urdu-pause|urduScreens/.test(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')), f);
// With the switch off, a message in Urdu or Roman Urdu still gets its own language and the emergency numbers.
const { offlineReply, langOf } = await import('../js/chatbot.js');
for (const [q, l] of [['mujhe seene mein dard hai aur saans nahi aa rahi', 'roman'], ['میرے سینے میں درد ہے اور سانس نہیں آ رہی', 'ur'], ['main marna chahta hoon', 'roman'], ['میں مرنا چاہتا ہوں', 'ur']]) {
  const b = String(offlineReply(q, {}).body); assert.equal(langOf(q), l, q); assert.ok(b.includes('998') && b.includes('1122'), q + ' → ' + b.slice(0, 80));
  assert.ok(l === 'ur' ? /[\u0600-\u06FF]{3}/.test(b) : /\b(karein|dikhayein|aap)\b/.test(b), q);
}
console.log('ok urdu-pause');
