// 26 Dec 2026: "Not sure" saved on the Metabolic Health form is an answer. It must not turn back into South Asian for a
// member in Pakistan, even when nothing else was filled in. Found by tests/pkuae-ui.cjs. Run: node tests/lf-waist-notsure.test.mjs
import assert from 'node:assert/strict';
import * as H from '../js/lg-history.js';
import * as L from '../js/lg-core.js';
const now = Date.parse('2026-12-26T10:00:00Z'), opt = { now, tz: 'Asia/Karachi' }, S = () => ({ profile: { shopsIn: 'pk', sex: 'female', age: 40 } });
const form = region => ({ region, waistCm: null, waistDate: null, bp: { sys: null, dia: null, setting: null, date: null }, treat: {} });
const start = s => L.waistRefStart(H.regionAnswer(s), s.profile);
{ const s = S(); assert.equal(start(s), 'south-asian', 'before any save the form starts on South Asian'); H.migrate?.(s, opt); assert.equal(start(s), 'south-asian', 'opening the page is not an answer'); }
{ const s = S(); H.saveMetab(s, form(null), opt); assert.equal(start(s), '', 'a saved "Not sure" stays'); assert.equal(s.lg.metab?.waistCm ?? null, null); assert.equal((s.lg.metabLog || []).length, 0, 'no empty reading is made up'); const again = JSON.parse(JSON.stringify(s)); assert.equal(start(again), '', 'and after a reload'); }
{ const s = S(); H.saveMetab(s, form('south-asian'), opt); assert.equal(s.lg.metab.region, 'south-asian'); H.saveMetab(s, form(null), { ...opt, now: now + 6e4 }); assert.equal(start(s), '', 'changing to "Not sure" stays too'); }
{ const s = { profile: { shopsIn: 'ae' } }; assert.equal(start(s), '', 'the UAE gets no starting choice'); }
console.log('lf-waist-notsure: all pass');
