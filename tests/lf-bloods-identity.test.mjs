// Launch fixes, Team B, 26 Dec 2026: audit T08 (a sample dated after today) and T09 (one lasting ID per result).
// Synthetic data only. Run: TZ=Asia/Dubai node tests/lf-bloods-identity.test.mjs   (and TZ=Asia/Karachi)
import { setAsk } from '../js/blood-guard.js';
import assert from 'node:assert/strict';
const RealDate = Date, now0 = RealDate.parse('2026-12-25T21:15:00Z'); let now = now0; // 26 Dec, 01:15 in Dubai, 02:15 in Karachi
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now]))} static now() { return now; } };
const mem = new Map(); globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const [B, UI, BP, AG, I, ST, HR, BR, ASK, STORE, TWC] = await Promise.all(['bloods', 'bloods-ui', 'bloodsplan', 'activity-gate', 'bloodimport', 'bloods-stage', 'health-record', 'bloodreport', 'askqk', 'store', 'twin-coord'].map(m => import(`../js/${m}.js`)));
let n = 0; const ok = (name, c, info = '') => { assert.ok(c, `${name} ${info && JSON.stringify(info)}`); n++; };
const person = (bloods = []) => ({ profile: { age: 35, sex: 'male' }, food: { log: [] }, longevity: { bloods } });
const at = d => new Date(d + 'T12:00').getTime();
const row = (value, d, extra = {}) => ({ ...B.readResult({ id: 'k', value, unit: 'mmol/L', at: at(d), now: Math.max(now, at(d)) }).entry, via: 'typed', ...extra });
const exercise = S => AG.activityGate(S, { now }).exercise;
const kinds = S => BP.safetyAlertsFor(S, now).map(a => a.kind).sort().join();

/* ---------- T08: refused at every way in ---------- */
{
  const read = d => B.readResult({ id: 'k', value: 4.2, unit: 'mmol/L', at: at(d) });
  ok('today counts from the first minute of the day', read('2026-12-26').ok);
  ok('yesterday', read('2026-12-25').ok);
  ok('tomorrow refused (the old line let a day through)', !read('2026-12-27').ok && read('2026-12-27').error === B.FUTURE_DATE);
  ok('next March refused', !read('2027-03-26').ok);
  const d = I.emptyDraft({ now, date: '2026-12-27' }); I.addRow(d, 0, { id: 'k', value: '4.2', unit: 'mmol/L' }).ok = true;
  ok('import: tomorrow refused', !I.planSave([], d, { now }).ok);
  d.collections[0].date = '2026-12-26'; ok('import control: today saved', I.planSave([], d, { now }).ok);
  const S = person([row(6.7, '2026-12-25')]), key = ST.keyOf(S.longevity.bloods[0]);
  ok('sample date correction: tomorrow refused, nothing changed', !ST.correctCollectionDate(S, key, '2026-12-27', now).ok && S.longevity.bloods.length === 1);
}
/* ---------- T08: a restored future row is kept and never used, in either order ---------- */
for (const flip of [false, true]) {
  const xs = [row(6.7, '2026-12-25'), row(4.2, '2027-03-26')], S = person(flip ? xs.reverse() : xs); B.ensureResultIds(S.longevity.bloods); BP.update(S, now);
  ok('kept', S.longevity.bloods.length === 2);
  ok('the urgent result stays the open one', kinds(S) === 'urgent' && !exercise(S), kinds(S));
  ok('latest, trend, usable, report and record leave it out', B.latestAll(S.longevity.bloods)[0].entry.si === 6.7 && B.trend(S.longevity.bloods, 'k').length === 1 && B.latestBloodFrom(S, 'k').value === 6.7 && BR.collections(S.longevity.bloods).length === 1 && HR.bloodRecords(S).length === 1);
  ok('the record says why it is held back', HR.heldBack(S).some(x => x.why === 'future'));
  ok('plan signals', BP.getBloodsSignals(S, now).every(s => s.date !== '2027-03-26'));
}
{ // a future URGENT value raises nothing and is no side of a conflict; on its day it counts
  const S = person([row(4.2, '2026-12-25', { draw: 'x' }), row(6.7, '2027-01-10', { draw: 'x' })]); BP.update(S, now);
  ok('no alert or hold from a future value', kinds(S) === '' && exercise(S) && !B.conflictsIn(S.longevity.bloods).length);
  now = at('2027-01-10'); ok('counts on its day', B.usableLog(S.longevity.bloods).length === 2); now = now0;
}
/* ---------- T09: the IDs ---------- */
{
  const old = () => [row(4.2, '2026-12-25', { draw: 'a' }), row(6.7, '2026-12-25', { draw: 'b' }), row(6.7, '2026-12-25', { draw: 'b' }), { id: 'k', at: at('2026-12-01'), deletedAt: 5, erased: true }];
  const a = old(), b = old(), before = JSON.stringify(a);
  ok('every row gets one', B.ensureResultIds(a) === 3 && new Set(a.slice(0, 3).map(e => e.resultId)).size === 3 && !a[3].resultId);
  ok('nothing else in a row changes', JSON.stringify(a.map(({ resultId, ...r }) => r)) === before);
  ok('a second run changes nothing', B.ensureResultIds(a) === 0);
  B.ensureResultIds(b); ok('the same on another window', a.every((e, i) => e.resultId === b[i].resultId));
  a.push({ ...a[0] }); const keep = a[0].resultId; B.ensureResultIds(a); ok('a copied row gets its own', a[0].resultId === keep && a.at(-1).resultId !== keep);
  ok('bad input', B.ensureResultIds(null) === 0 && B.ensureResultIds([null, 3]) === 0);
}
/* ---------- T09: the page itself ---------- */
function page(S, saved = () => {}) {
  const fields = {}, handlers = {}, el = k => (fields[k] ??= { value: '', innerHTML: '', addEventListener(t, fn) { handlers[k + ':' + t] = fn; }, focus() {}, scrollIntoView() {}, closest: () => null });
  globalThis.document = { querySelector: k => (k === '#biNewId' ? null : el(k)), getElementById: k => el('#' + k), querySelectorAll: () => [], addEventListener() {} }; globalThis.CSS = { escape: v => v };
  el('#lgbId').value = 'k'; el('#lgbUnit').value = 'mmol/L';
  UI.initBloods({ S, persist: () => { saved(); return true; }, toast() {}, onSaved: () => BP.update(S, now) }); UI.renderBloods();
  const click = (sel, dataset = {}) => handlers['#bloods:click']({ target: { closest: q => (q === sel ? { dataset, hasAttribute: () => false, closest: () => null } : null) } });
  return { el, click, html: () => el('#lgBloods').innerHTML, enter: (v, d) => { el('#lgbDate').value = d; el('#lgbVal').value = String(v); click('[data-lgbadd]'); } };
}
const live = S => S.longevity.bloods.filter(B.isLive).map(e => e.value).sort().join();
for (const order of [[6.7, 4.2, 4.6], [4.2, 4.6, 6.7], [4.6, 6.7, 4.2]]) {
  const S = person(), p = page(S);
  p.enter(6.7, '2027-03-26'); ok('page refuses a future date', S.longevity.bloods.length === 0 && p.el('#lgbErr').textContent === B.FUTURE_DATE);
  // 28 Dec 2026: a second number beside an urgent one is asked about first (js/blood-guard.js). She taps "Go on".
  const asked = []; setAsk((lost, yes) => { asked.push(...lost.map(e => e.value)); yes(); });
  for (const v of order) p.enter(v, '2026-12-25');
  setAsk(null); ok('the urgent number is named before a second one is saved beside it', asked.join() === (order[0] === 6.7 ? '6.7' : ''), asked);
  S.longevity.bloods = B.splitConflict(S.longevity.bloods, B.conflictsIn(S.longevity.bloods)[0], now); BP.update(S, now);
  ok('three draws, one time, three IDs', new Set(S.longevity.bloods.map(e => e.resultId)).size === 3 && new Set(S.longevity.bloods.map(e => e.at)).size === 1);
  ok('the urgent draw leads whatever the order', kinds(S) === 'urgent' && !exercise(S) && B.latestAll(S.longevity.bloods)[0].entry.value === 6.7, order);
  const idOf = v => S.longevity.bloods.find(e => B.isLive(e) && e.value === v).resultId;
  UI.renderBloods(); if (!p.html().includes('data-lgdel')) p.click('[data-lghist]', { lghist: 'k' });
  for (const v of order) ok('the button carries that row', p.html().includes(`data-lgdel="${idOf(v)}"`), v);
  p.click('[data-lgdel]', { lgdel: idOf(4.2) }); ok('only the asked row goes', live(S) === '4.6,6.7' && !exercise(S), live(S));
  p.click('[data-bdundo]'); ok('undo brings that row back', live(S) === '4.2,4.6,6.7');
  p.click('[data-lgdel]', { lgdel: idOf(6.7) }); ok('removing the urgent one', live(S) === '4.2,4.6' && kinds(S) === '');
  // the app is closed and opened again: Undo is still there and still means that row
  const S2 = JSON.parse(JSON.stringify(S)); B.ensureResultIds(S2.longevity.bloods); const p2 = page(S2); ok('undo offered after a reload', p2.html().includes('data-bdundo'));
  p2.click('[data-bdundo]'); ok('undo after a reload, and the alert returns', live(S2) === '4.2,4.6,6.7' && kinds(S2) === 'urgent' && !exercise(S2));
  // a date edit moves one row only, keeps the old value as history, and a stale button does nothing
  const id = S2.longevity.bloods.find(e => B.isLive(e) && e.value === 4.6).resultId;
  p2.el('#lgeVal').value = '4.7'; p2.el('#lgeDate').value = '2027-01-02'; p2.click('[data-lgesave]', { lgesave: id }); ok('edit to a future date refused', live(S2) === '4.2,4.6,6.7' && p2.el('#lgeErr').textContent === B.FUTURE_DATE);
  p2.el('#lgeDate').value = '2026-12-20'; p2.click('[data-lgesave]', { lgesave: id });
  const e2 = S2.longevity.bloods.find(e => e.value === 4.7); ok('edited once', live(S2) === '4.2,4.7,6.7' && B.dayKey(e2.at) === '2026-12-20' && e2.correctsId === id && e2.resultId !== id);
  ok('its history names the right old value', HR.correctionsOf(e2, S2.longevity.bloods).map(c => c.value).join() === '4.6');
  const count = S2.longevity.bloods.length; p2.click('[data-lgesave]', { lgesave: id }); p2.click('[data-lgdel]', { lgdel: id }); p2.click('[data-lgdel]', { lgdel: 'k|' + at('2026-12-25') });
  ok('an old button changes nothing', S2.longevity.bloods.length === count && live(S2) === '4.2,4.7,6.7');
  ok('still held', !exercise(S2));
}
{ // a saved future row is shown to be corrected, and correcting it puts it to use
  const S = person([row(4.2, '2027-03-26')]), p = page(S), id = S.longevity.bloods[0].resultId;
  ok('listed with its own buttons', p.html().includes('id="bdFuture"') && p.html().includes(`data-lgedit="${id}"`));
  p.el('#lgeVal').value = '4.2'; p.el('#lgeDate').value = '2026-12-20'; p.click('[data-lgesave]', { lgesave: id });
  ok('used once corrected', B.usableLog(S.longevity.bloods).length === 1 && !p.html().includes('id="bdFuture"'));
}
{ // a sample deleted for good cannot come back through Undo
  const S = person([row(4.2, '2026-12-20', { draw: 'z' })]); B.ensureResultIds(S.longevity.bloods); const id = S.longevity.bloods[0].resultId;
  BR.deleteCollection(S, 'd:z', { now }); ok('erased stays erased', !B.restoreResult(S.longevity.bloods, id) && !B.lastRemovedToday(S.longevity.bloods, now));
}
{ // two windows: each added a draw of the same test at the same time; both survive the merge
  const base = { longevity: { bloods: [row(4.2, '2026-12-20', { resultId: 'r1' })] } }, mine = structuredClone(base), theirs = structuredClone(base);
  mine.longevity.bloods.push(row(4.6, '2026-12-25', { resultId: 'r2' })); theirs.longevity.bloods.push(row(6.7, '2026-12-25', { resultId: 'r3' })); theirs.longevity.bloods[0].deletedAt = 9;
  const m = STORE.merge3(base, mine, theirs).longevity.bloods; ok('merge by row', m.length === 3 && m.map(e => e.value).sort().join() === '4.2,4.6,6.7' && m.find(e => e.resultId === 'r1').deletedAt === 9, m);
}
{ // "Ask Muhammad" about a result: only that row, and never one that was removed or is dated after today
  const src = (await import('node:fs')).readFileSync(new URL('../js/askqk.js', import.meta.url), 'utf8'); ok('reads usable rows only', /function findResult\(S, id\) \{ const xs = usableLog\(/.test(src));
}
console.log(`lf-bloods-identity: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
