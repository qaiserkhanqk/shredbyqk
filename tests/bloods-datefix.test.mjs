// "Wrong sample date?" on a blood report (five-star roadmap, Longevity gap 4, 25 Dec 2026). The function existed
// (js/bloods-stage.js correctCollectionDate, female brief 23 Dec) with no button; js/bloodreport-ui.js now has one,
// behind the sampleDateFix switch (off). The screen itself is checked in tests/lg-buildout-ui.cjs.
// Run: TZ=Asia/Dubai node tests/bloods-datefix.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import { correctCollectionDate, keyOf, setStageAt, stageAt } from '../js/bloods-stage.js';
import { collections, reportModel } from '../js/bloodreport.js';
import { LAUNCH_FLAGS } from '../js/launch-flags.js';

let n = 0, fail = 0;
const t = (name, f) => { try { f(); n++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n')[0]}`); } };
const now = Date.parse('2026-12-25T08:00:00Z'), D = 864e5;
const lab = (id, value, unit, lo, hi, at, more = {}) => { const r = B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at }); assert.ok(r.ok, r.error); return { ...r.entry, confirmed: true, ...more }; };
const at = d => new Date(`${d}T09:30`).getTime();
const make = () => ({ profile: { sex: 'female', age: 34 }, longevity: { bloods: [
  lab('hb', 13, 'g/dL', 12, 15.5, at('2026-12-10')), lab('ferritin', 30, 'µg/L', 15, 150, at('2026-12-10')),
  lab('hb', 12.6, 'g/dL', 12, 15.5, at('2026-09-01')) ] } });
const live = S => S.longevity.bloods.filter(B.isLive);

t('every result of the sample moves to the new day; the other sample is untouched', () => {
  const S = make(), other = JSON.stringify(live(S).filter(e => B.dayKey(e.at) === '2026-09-01'));
  const r = correctCollectionDate(S, 'day:2026-12-10', '2026-12-08', now);
  assert.equal(r.ok, true); assert.equal(r.moved, 2); assert.equal(r.to, 'day:2026-12-08');
  assert.deepEqual(live(S).map(e => B.dayKey(e.at)).sort(), ['2026-09-01', '2026-12-08', '2026-12-08']);
  assert.equal(JSON.stringify(live(S).filter(e => B.dayKey(e.at) === '2026-09-01')), other);
});
t('the earlier date is kept as history, not erased', () => {
  const S = make(); correctCollectionDate(S, 'day:2026-12-10', '2026-12-08', now);
  const old = S.longevity.bloods.filter(e => e.superseded && B.dayKey(e.at) === '2026-12-10');
  assert.equal(old.length, 2); assert.ok(old.every(e => e.supersededWhy === 'corrected'));
  assert.ok(live(S).filter(e => B.dayKey(e.at) === '2026-12-08').every(e => e.corrects && e.edited === now));
});
t('the values, units and lab ranges do not change', () => {
  const S = make(), before = live(S).filter(e => B.dayKey(e.at) === '2026-12-10').map(e => [e.id, e.si, e.unit, e.lo, e.hi]).sort();
  correctCollectionDate(S, 'day:2026-12-10', '2026-12-08', now);
  assert.deepEqual(live(S).filter(e => B.dayKey(e.at) === '2026-12-08').map(e => [e.id, e.si, e.unit, e.lo, e.hi]).sort(), before);
});
t('the report list shows the sample under its new date', () => {
  const S = make(); const r = correctCollectionDate(S, 'day:2026-12-10', '2026-12-08', now);
  const cols = collections(S.longevity.bloods); assert.deepEqual(cols.map(c => c.date), ['2026-12-08', '2026-09-01']);
  assert.equal(reportModel(S, r.to, { now }).rows.length, 2); assert.equal(reportModel(S, 'day:2026-12-10', { now }), null);
});
t('a sample saved from a report keeps its sample id and takes the new printed date', () => {
  const S = { profile: { sex: 'female' }, longevity: { bloods: [lab('hb', 13, 'g/dL', 12, 15.5, at('2026-12-10'), { draw: 'r1', drawDate: '2026-12-10', drawConfirmed: true })] } };
  const r = correctCollectionDate(S, 'd:r1', '2026-12-09', now); assert.equal(r.ok, true); assert.equal(r.to, 'd:r1');
  assert.equal(live(S)[0].drawDate, '2026-12-09'); assert.equal(collections(S.longevity.bloods)[0].date, '2026-12-09');
});
t('refused: a date in the future, a date that is not a date, a sample that does not exist; nothing changes', () => {
  for (const [key, day] of [['day:2026-12-10', '2027-03-01'], ['day:2026-12-10', ''], ['day:2026-12-10', '10/12/2026'], ['day:1999-01-01', '2026-12-01']]) {
    const S = make(), before = JSON.stringify(S); const r = correctCollectionDate(S, key, day, now);
    assert.equal(r.ok, false, `${key} ${day}`); assert.ok(r.error); assert.equal(JSON.stringify(S), before);
  }
});
t('the answer about pregnancy or breastfeeding at the sample is cleared, so it is asked again for the new date', () => {
  const S = make(); setStageAt(S, 'day:2026-12-10', 'none', now - D); assert.equal(stageAt(S, 'day:2026-12-10'), 'none');
  const r = correctCollectionDate(S, 'day:2026-12-10', '2026-12-08', now);
  assert.equal(stageAt(S, 'day:2026-12-10'), null); assert.equal(stageAt(S, r.to), null);
});
t('an urgent result stays urgent after its date is corrected (the alert reads the value, not the date)', () => {
  const S = { profile: { sex: 'female', age: 34, healthConfirmedNone: true }, longevity: { bloods: [lab('k', 6.8, 'mmol/L', 3.5, 5.1, at('2026-12-20'))] }, food: { log: [] } };
  BP.update(S, now); assert.equal(BP.urgentFindings(S, now).length, 1);
  assert.equal(correctCollectionDate(S, keyOf(live(S)[0]), '2026-12-18', now).ok, true);
  BP.update(S, now); assert.equal(BP.urgentFindings(S, now).length, 1); assert.equal(BP.holdActive(S.bloodPlan, now), true);
});
t('the button is behind the sampleDateFix switch, which ships on for everyone (26 Dec 2026, QK); the handler checks the switch again', () => {
  assert.equal(LAUNCH_FLAGS.sampleDateFix, true);
  const ui = readFileSync(new URL('../js/bloodreport-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /launchFlag\('sampleDateFix'\) \? dateFixHTML\(m\) : ''/);
  const h = ui.slice(ui.indexOf("hit('[data-brdatego]')"), ui.indexOf("hit('[data-brdatego]')") + 900);
  assert.match(h, /if \(!launchFlag\('sampleDateFix'\)\) return true;/); assert.match(h, /correctCollectionDate\(S, dgo\.dataset\.brdatego, to, Date\.now\(\)\)/);
  assert.match(h, /C\.persist\(\); C\.onSaved\?\.\(\)/, 'the plan and the safety record are refreshed after a move');
});

console.log(`bloods-datefix: ${n} passed, ${fail} failed`); if (fail) process.exit(1);
