// 28 Dec 2026 (QK: "biological age is not functioning"): confirming a sample, and typing the one missing result.
//   node tests/bio-age-confirm.test.mjs
import assert from 'node:assert/strict';
import { lgModel, confirmDraw, addToDraw, ageHint } from '../js/lg-model.js';
const tz = 'Asia/Dubai', at = Date.parse('2026-10-06T08:00:00Z'), now = Date.parse('2026-12-28T06:00:00Z');
const V = { albumin: 45, creat: 80, glucose: 5, crp: 1, lymphpct: 30, mcv: 88, rdw: 13, alp: 60, wbc: 6 };
const who = (x = {}, skip = [], more = {}) => ({ profile: { sex: 'male', age: 30, tz }, longevity: { bloods: Object.entries(V).filter(([id]) => !skip.includes(id)).map(([id, v]) => ({ id, si: v, value: v, at, ...x })), ...more }, readiness: [] });
const M = S => lgModel(S, { now, tz });
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
for (const [name, x] of [['typed by hand, no label', {}], ['uploaded, unconfirmed', { draw: 'r1', drawDate: '2026-10-06', drawConfirmed: false }], ['labelled, flag missing', { draw: 'r1' }], ['sample date differs from the time saved', { drawDate: '2026-10-06', at: now }]])
  t(`${name}: one Yes gives the result`, () => { const S = who(x); assert.equal(M(S).bio.reason, 'draw-unconfirmed'); assert.equal(ageHint(S, M(S).bioCol), 30); confirmDraw(S, M(S).bioCol, 30, { tz }); assert.equal(M(S).bio.status, 'ready'); });
t('two samples on one day stay apart: only the one on screen is confirmed', () => { const S = who({ draw: 'a', drawDate: '2026-10-06', drawConfirmed: false }); S.longevity.bloods.push({ id: 'crp', si: 3, value: 3, at, draw: 'b', drawDate: '2026-10-06', drawConfirmed: false }, { id: 'tg', si: 1, value: 1, at }); confirmDraw(S, M(S).bioCol, 30, { tz });
  const b = S.longevity.bloods; assert.equal(b.find(e => e.draw === 'b').drawConfirmed, false); assert.equal(b.find(e => e.id === 'tg').draw, undefined); });
t('a missing CRP saved the same day by hand joins the report, and is asked about again', () => { const S = who({ draw: 'a', drawDate: '2026-10-06', drawConfirmed: true }, ['crp']); S.lg = { drawAge: { a: 30 } }; assert.equal(M(S).bio.status, 'partial'); S.longevity.bloods.push({ id: 'crp', si: 1, value: 1, at }); assert.equal(M(S).bio.reason, 'draw-unconfirmed'); confirmDraw(S, M(S).bioCol, 30, { tz }); assert.equal(M(S).bio.status, 'ready'); });
t('a result from another day never joins', () => { const S = who({ draw: 'a', drawDate: '2026-10-06', drawConfirmed: true }, ['crp']); S.lg = { drawAge: { a: 30 } }; S.longevity.bloods.push({ id: 'crp', si: 1, value: 1, at: at - 9 * 864e5 }); assert.equal(M(S).bio.status, 'partial'); });
t('"I was unwell" is kept when the sample gets its label: still no estimate', () => { const S = who({}, [], { drawContext: { 'day:2026-10-06': { ill: 'yes', at } } }); confirmDraw(S, M(S).bioCol, 30, { tz }); assert.equal(M(S).bio.reason, 'sample-context'); });
t('an urgent result in the sample still holds the estimate after Yes', () => { const S = who({ draw: 'a', drawDate: '2026-10-06', drawConfirmed: false }); S.longevity.bloods.push({ id: 'k', si: 7.2, value: 7.2, unit: 'mmol/L', at, draw: 'a', drawDate: '2026-10-06', drawConfirmed: false }); confirmDraw(S, M(S).bioCol, 30, { tz }); assert.equal(M(S).bio.status, 'urgent-hold'); });
t('typing the missing CRP: saved on the sample date; "<5", no unit and nonsense are refused', () => { const S = who({ draw: 'a', drawDate: '2026-10-06', drawConfirmed: true }, ['crp']); S.lg = { drawAge: { a: 30 } }; const c = M(S).bioCol;
  for (const [v, u] of [['<5', 'mg/L'], ['1', ''], ['', 'mg/L'], ['99999', 'mg/L']]) assert.equal(addToDraw(S, c, 'crp', v, u, now).ok, false); assert.equal(S.longevity.bloods.length, 8);
  assert.equal(addToDraw(S, c, 'crp', '1.0', 'mg/L', now).ok, true); const e = S.longevity.bloods.at(-1); assert.equal(e.draw, 'a'); assert.equal(e.at, at); assert.equal(M(S).bio.status, 'ready'); });
t('confirmed without an age (Metabolic Health): the age is asked next, never guessed', () => { const S = who({ draw: 'a', drawConfirmed: false }); confirmDraw(S, M(S).bioCol, null, { tz }); assert.equal(M(S).bio.reason, 'age-at-draw'); });
console.log(`${n} passed, 0 failed`);
