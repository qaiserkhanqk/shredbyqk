// Longevity: earlier results, "what changed" and one Fitness Age record (five-star roadmap gaps 2, 3 and 7, 25 Dec 2026).
//   gap 2  Fitness Age, blood pressure and the five metabolic checks kept only the last save. Each save is now also
//          kept as one dated row (js/lg-core.js keepDated, fitRow, bpRow, metRow); "Earlier results" shows them (switch
//          lgEarlier, off). The rows are kept whether the switch is on or off.
//   gap 3  Biological Age: which of the nine results moved the estimate between two tests (js/lg-core.js bioChange),
//          from the same equation, with no new number (switch bioChange, off).
//   gap 7  The Longevity Fitness Age form starts from the Fitness estimate screen's latest measurements and saves
//          nothing until the member taps Save (js/lg-ui.js fitOffer).
// Software arithmetic and screen text only. Run: TZ=Asia/Dubai node tests/lg-history.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../js/lg-core.js';
import { lgModel } from '../js/lg-model.js';
import { renderLgFour, earlierHTML, bioChangeHTML, fitOffer, BIO_CHANGE_NOTE, _resetView } from '../js/lg-ui.js';
import { urgentOpen } from '../js/exercise-safety.js';
import { LAUNCH_FLAGS, LAUNCH_KEY } from '../js/launch-flags.js';

let n = 0, fail = 0;
const t = (name, f) => { try { f(); n++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${String(e.stack || e.message).split('\n').slice(0, 2).join(' | ')}`); } };
const NOW = Date.parse('2026-12-25T08:00:00Z'), D = 864e5, TZ = 'Asia/Dubai';
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

/* ====================== gap 2: the dated rows ====================== */
t('keepDated: oldest first, one row per date (a second save that day replaces the first), bounded', () => {
  let xs = L.keepDated([], { date: '2026-12-01', v: 1 }); xs = L.keepDated(xs, { date: '2026-11-01', v: 2 }); xs = L.keepDated(xs, { date: '2026-12-01', v: 3 });
  assert.deepEqual(xs, [{ date: '2026-11-01', v: 2 }, { date: '2026-12-01', v: 3 }]);
  let many = []; for (let i = 0; i < 80; i++) many = L.keepDated(many, { date: `20${String(10 + Math.floor(i / 12)).padStart(2, '0')}-${String(i % 12 + 1).padStart(2, '0')}-01`, i });
  assert.equal(many.length, L.LG_HISTORY_MAX); assert.equal(many.at(-1).i, 79);
});
t('keepDated: a row with no real date is refused; a damaged list is cleaned, never thrown on', () => {
  assert.deepEqual(L.keepDated([{ date: '2026-01-01' }], { date: 'yesterday' }), [{ date: '2026-01-01' }]);
  assert.deepEqual(L.keepDated(null, null), []); assert.deepEqual(L.keepDated([null, 5, { x: 1 }, { date: '2026-01-01' }], { date: '2026-02-01' }).map(r => r.date), ['2026-01-01', '2026-02-01']);
});
t('repeatsLast: saving an unchanged form again adds no line', () => {
  assert.equal(L.repeatsLast([{ date: 'a', k: 1, f: ['bp'] }], { date: 'b', k: 1, f: ['bp'] }, ['k', 'f']), true);
  assert.equal(L.repeatsLast([{ date: 'a', k: 1, f: ['bp'] }], { date: 'b', k: 2, f: ['bp'] }, ['k', 'f']), false);
  assert.equal(L.repeatsLast([], { k: 1 }, ['k']), false); assert.equal(L.repeatsLast(null, { k: 1 }, ['k']), false);
});
const fitIn = (o = {}) => ({ sex: 'female', age: 50, waistCm: 82, rhr: 62, rhrProtocol: 'seated-rest', date: '2026-12-20', activity: { modDays: 5, modMinPerDay: 35, vigDays: 1, vigMinPerDay: 20 }, ...o });
t('fitRow: a ready estimate becomes one row that repeats what the member was shown; anything else is not kept', () => {
  const r = L.fitnessAge(fitIn()), row = L.fitRow(r, fitIn());
  assert.equal(r.status, 'ready'); assert.equal(row.date, '2026-12-20'); assert.equal(row.ecrf, Math.round(r.detail.ecrf * 10) / 10); assert.equal(row.band, r.detail.band.label);
  assert.equal(row.waistCm, 82); assert.equal(row.rhr, 62); assert.equal(row.age, 50);
  assert.equal(L.fitRow(L.fitnessAge(fitIn({ waistCm: null })), {}), null);            // partial
  assert.equal(L.fitRow(L.fitnessAge(fitIn({ pregnant: true })), {}), null);           // not eligible
  assert.equal(L.fitRow(L.fitnessAge(fitIn({ age: 17 })), {}), null);                  // under 20
  assert.equal(L.fitRow(L.fitnessAge(fitIn(), { hidden: true }), {}), null);           // hidden
  assert.equal(L.fitRow(null), null);
});
t('bpRow: both numbers and a reading bpSafety can read; otherwise nothing is kept', () => {
  assert.deepEqual(L.bpRow({ sys: 124, dia: 80, setting: 'clinic', date: '2026-12-10' }, '2026-12-25'), { date: '2026-12-10', dated: true, sys: 124, dia: 80, setting: 'clinic' });
  assert.deepEqual(L.bpRow({ sys: 124, dia: 80 }, '2026-12-25'), { date: '2026-12-25', dated: false, sys: 124, dia: 80, setting: null });
  for (const bad of [{ sys: 124 }, { dia: 80 }, { sys: 16, dia: 10 }, { sys: 80, dia: 120 }, { sys: '124', dia: 80 }, { sys: 400, dia: 80 }, {}, null]) assert.equal(L.bpRow(bad, '2026-12-25'), null, JSON.stringify(bad));
  assert.equal(L.bpRow({ sys: 124, dia: 80 }, null), null);
});
t('bpRow keeps a very high reading too: the list is a record, the safety reading is separate', () => {
  assert.equal(L.bpRow({ sys: 190, dia: 124, setting: 'home-protocol', date: '2026-12-24' }, '2026-12-25').sys, 190);
});
t('metRow: the count and which checks were flagged; nothing when there is nothing to count', () => {
  const m = L.metabolicHealth({ sex: 'female', age: 50, region: 'south-asian', waistCm: 92, bp: { sys: 136, dia: 86, setting: 'clinic' }, treat: { bp: false } });
  const row = L.metRow(m, '2026-12-25'); assert.equal(row.date, '2026-12-25'); assert.equal(row.n, m.detail.n); assert.equal(row.k, m.detail.k); assert.deepEqual(row.flagged, ['waist', 'bp']);
  assert.equal(L.metRow(L.metabolicHealth({ sex: 'female', age: 50 }), '2026-12-25'), null);                   // no data
  assert.equal(L.metRow(L.metabolicHealth({ sex: 'female', age: 16, waistCm: 92, region: 'south-asian' }), '2026-12-25'), null); // adults only
  assert.equal(L.metRow(L.metabolicHealth({ sex: 'female', age: 30, pregnant: true, waistCm: 92, region: 'south-asian' }), '2026-12-25'), null);
  assert.equal(L.metRow(m, null), null);
});

/* ---------- the screen keeps the rows when the member saves (a stand-in for the page: no browser here) ---------- */
function page(values = {}) {
  const host = { innerHTML: '', onclick: null, querySelector: sel => (sel[0] === '#' && sel.slice(1) in values ? { value: String(values[sel.slice(1)] ?? ''), focus() {} } : null) };
  return host;
}
const tap = (host, dataset) => host.onclick({ target: { closest: s => (s === 'button' ? { dataset, closest: () => null } : null) } });
const person = (o = {}) => ({ profile: { sex: 'female', age: 50, tz: TZ }, longevity: { bloods: [] }, readiness: [], ...o });
function saveFit(S, v, now = NOW) { _resetView(); const host = page(v); let saved = 0; renderLgFour(host, { S, save: () => saved++, now, tz: TZ }); tap(host, { lg4fit: 'save' }); return saved; }
function saveMet(S, v, now = NOW) { _resetView(); const host = page(v); let saved = 0; renderLgFour(host, { S, save: () => saved++, now, tz: TZ }); tap(host, { lg4met: 'save' }); return saved; }
const FIT = { lg4FAge: 50, lg4FWaist: 82, lg4FRhr: 62, lg4FMd: 5, lg4FMm: 35, lg4FVd: 1, lg4FVm: 20 };
const MET = { lg4Region: 'south-asian', lg4MWaist: 82, lg4MWaistD: '2026-12-20', lg4Sys: 124, lg4Dia: 80, lg4BpSet: 'clinic', lg4BpD: '2026-12-20', lg4T_tg: 'no', lg4T_hdl: 'no', lg4T_bp: 'no', lg4T_glucose: 'no' };

t('Fitness Age: a second save no longer erases the first', () => {
  const S = person();
  assert.equal(saveFit(S, FIT, NOW - 40 * D), 1); assert.equal(S.lg.fitHistory.length, 1);
  assert.equal(saveFit(S, { ...FIT, lg4FWaist: 78, lg4FRhr: 58 }, NOW), 1);
  assert.equal(S.lg.fitHistory.length, 2); assert.deepEqual(S.lg.fitHistory.map(r => r.waistCm), [82, 78]); assert.ok(S.lg.fitHistory[0].date < S.lg.fitHistory[1].date);
  assert.equal(S.lg.fit.waistCm, 78, 'the current answers are still the newest ones');
});
t('Fitness Age: saving the same answers again on a later day adds no line; an incomplete form adds none', () => {
  const S = person(); saveFit(S, FIT, NOW - 40 * D); saveFit(S, FIT, NOW); assert.equal(S.lg.fitHistory.length, 1);
  const T = person(); saveFit(T, { ...FIT, lg4FWaist: '' }, NOW); assert.equal((T.lg.fitHistory || []).length, 0);
});
t('blood pressure and the five checks: each save is kept, and the current reading is still the newest', () => {
  const S = person();
  saveMet(S, MET, NOW - 30 * D);
  saveMet(S, { ...MET, lg4Sys: 138, lg4Dia: 88, lg4BpD: '2026-12-24', lg4MWaist: 91 }, NOW);
  assert.deepEqual(S.lg.bpHistory.map(r => [r.date, r.sys, r.dia]), [['2026-12-20', 124, 80], ['2026-12-24', 138, 88]]);
  assert.equal(S.lg.metHistory.length, 2); assert.deepEqual(S.lg.metHistory[1].flagged.sort(), ['bp', 'waist']);
  assert.equal(S.lg.metab.bp.sys, 138);
});
t('a reading with no date is kept once, not again on every later save', () => {
  const S = person(), v = { ...MET, lg4BpD: '' };
  saveMet(S, v, NOW - 3 * D); saveMet(S, v, NOW - 2 * D); saveMet(S, v, NOW);
  assert.equal(S.lg.bpHistory.length, 1); assert.equal(S.lg.bpHistory[0].dated, false);
});
t('safety first: a very high reading still closes exercise, and it is kept in the list as well', () => {
  const S = person(); saveMet(S, { ...MET, lg4Sys: 192, lg4Dia: 124, lg4BpD: '2026-12-25' }, NOW);
  assert.equal(urgentOpen(S).includes('bp'), true); assert.equal(S.lg.bpHistory.at(-1).sys, 192);
  const src = readFileSync(new URL('../js/lg-ui.js', import.meta.url), 'utf8'), h = src.slice(src.indexOf('if (t.dataset.lg4met) {'));
  assert.ok(h.indexOf('syncBpUrgent(') < h.indexOf('L.bpRow('), 'the safety record is written before the list');
});
t('an unreadable reading is not kept as a result', () => { const S = person(); saveMet(S, { ...MET, lg4Sys: 80, lg4Dia: 120 }, NOW); assert.equal((S.lg.bpHistory || []).length, 0); });
t('the model and the four results do not read the lists: with or without them the results are identical', () => {
  const S = person(); saveFit(S, FIT, NOW - 40 * D); saveMet(S, MET, NOW - 30 * D); saveFit(S, { ...FIT, lg4FWaist: 78 }, NOW);
  const bare = JSON.parse(JSON.stringify(S)); delete bare.lg.fitHistory; delete bare.lg.bpHistory; delete bare.lg.metHistory;
  const pick = m => JSON.stringify([m.fit, m.met, m.bio, m.rec, m.next, m.bp]);
  assert.equal(pick(lgModel(S, { now: NOW, tz: TZ })), pick(lgModel(bare, { now: NOW, tz: TZ })));
});

/* ---------- "Earlier results" on screen ---------- */
t('earlierHTML: newest first, each line repeats the saved result, and the list says it is not a trend', () => {
  const h = earlierHTML('fit', [{ date: '2026-10-01', ecrf: 31.2, band: 'Similar to the 50–59 group average', waistCm: 84, rhr: 66 }, { date: '2026-12-20', ecrf: 33, band: 'Similar to the 40–49 group average', waistCm: 80, rhr: 60 }]);
  assert.ok(h.indexOf('20 Dec 2026') < h.indexOf('1 Oct 2026')); assert.match(h, /Earlier results \(2\)/); assert.match(h, /31\.2 mL\/kg\/min/); assert.match(h, /waist 84 cm/);
  assert.match(text(h), /compares nothing and is not a trend/);
});
t('earlierHTML: blood pressure shows the two numbers and where it was measured, with no judgement', () => {
  const h = text(earlierHTML('bp', [{ date: '2026-12-10', dated: true, sys: 124, dia: 80, setting: 'clinic' }, { date: '2026-12-25', dated: false, sys: 190, dia: 124, setting: null }]));
  assert.match(h, /124\/80 mmHg · clinic/); assert.match(h, /190\/124 mmHg/); assert.match(h, /no date given for the reading/);
  assert.ok(!/\b(high|low|normal|raised|better|worse|improv|good|bad)\b/i.test(h), h);
});
t('earlierHTML: the five checks name what was flagged; an empty or damaged list shows nothing', () => {
  assert.match(text(earlierHTML('met', [{ date: '2026-12-25', k: 2, n: 4, flagged: ['waist', 'bp'] }], L.MET_LABEL)), /4 of 5 checked · 2 flagged \(Waist, Blood pressure\)/);
  for (const bad of [[], null, undefined, 'x', [null, {}]]) assert.equal(earlierHTML('fit', bad), '');
});
t('earlierHTML: text is escaped and uses none of the words the app must not use', () => {
  const h = earlierHTML('fit', [{ date: '2026-12-20', ecrf: 33, band: '<img src=x>', waistCm: 80, rhr: 60 }]); assert.ok(!h.includes('<img'));
  for (const k of ['fit', 'bp', 'met']) assert.ok(!BANNED.test(text(earlierHTML(k, [{ date: '2026-12-20', ecrf: 1, band: 'b', sys: 1, dia: 1, k: 1, n: 1, flagged: [] }], L.MET_LABEL))));
});
t('a row kept under an earlier version of the method is marked, so it is not read as comparable', () => {
  const rows = [{ date: '2026-10-01', ecrf: 31, band: 'b', version: 'v0' }, { date: '2026-12-01', ecrf: 32, band: 'b', version: L.FIT_VERSION }], h = text(earlierHTML('fit', rows));
  assert.equal((h.match(/worked out with an earlier method/g) || []).length, 1); assert.ok(h.indexOf('1 Oct 2026') < h.indexOf('worked out with an earlier method'));
  assert.ok(!/earlier method/.test(text(earlierHTML('bp', [{ date: '2026-10-01', dated: true, sys: 120, dia: 80, version: 'v0' }]))), 'a reading is a measurement: no method to mark');
});
t('the lists are shown only with the lgEarlier switch, which ships off; they are kept either way', () => {
  assert.equal(LAUNCH_FLAGS.lgEarlier, false);
  const S = person(); saveFit(S, FIT, NOW - 40 * D); saveFit(S, { ...FIT, lg4FWaist: 78 }, NOW);
  const draw = () => { _resetView(); const host = page(FIT); renderLgFour(host, { S, now: NOW, tz: TZ }); tap(host, { lg4: 'fit' }); return host.innerHTML; };
  const had = globalThis.localStorage;
  const store = v => Object.defineProperty(globalThis, 'localStorage', { value: v, configurable: true, writable: true });
  try {
    store({ getItem: () => null, setItem() {} }); assert.ok(!/lg4Earlier_fit/.test(draw()), 'off: not shown'); assert.equal(S.lg.fitHistory.length, 2, 'off: still kept');
    store({ getItem: k => (k === LAUNCH_KEY ? '{"lgEarlier":true}' : null), setItem() {} }); assert.match(draw(), /lg4Earlier_fit/);
  } finally { store(had); }
});

/* ====================== gap 3: what changed ====================== */
const X0 = { albumin: 43, creat: 88.4, glucose: 5, crp: 2, lymphpct: 30, mcv: 90, rdw: 13, alp: 70, wbc: 6 };
const est = (si, age, date) => { const inputs = L.bioInputs(si), v = L.phenoAge(inputs, age); return { inputs, ageAtDraw: age, date, value: v, rounded: Math.round(v), version: L.BIO_VERSION }; };
t('bioChange: for every one of the nine results, the direction it reports is the direction the estimate really moves', () => {
  for (const id of L.BIO_MARKERS) for (const f of [1.2, 0.8]) {
    const a = est(X0, 50, '2026-06-01'), b = est({ ...X0, [id]: X0[id] * f }, 50, '2026-12-01'), ch = L.bioChange(a, b);
    const really = b.value > a.value ? 'up' : 'down';
    assert.deepEqual(ch[really].map(x => x.id), [id], `${id} × ${f}`); assert.equal(ch[really === 'up' ? 'down' : 'up'].length, 0); assert.equal(ch.same.length, 8);
  }
});
t('bioChange: identical results are "no change" and the list is complete (all nine, each once)', () => {
  const ch = L.bioChange(est(X0, 50, '2026-06-01'), est(X0, 50, '2026-12-01'));
  assert.equal(ch.up.length + ch.down.length, 0); assert.deepEqual(ch.same.map(x => x.id).sort(), [...L.BIO_MARKERS].sort());
  const mixed = L.bioChange(est(X0, 50, '2026-06-01'), est({ ...X0, rdw: 14, albumin: 46, crp: 0.8, glucose: 5.6 }, 51, '2026-12-01'));
  assert.deepEqual([...mixed.up, ...mixed.down, ...mixed.same].map(x => x.id).sort(), [...L.BIO_MARKERS].sort());
});
t('bioChange: the biggest effect is named first (the order follows the equation, checked against it one result at a time)', () => {
  const b = { ...X0, rdw: 14.5, glucose: 5.3, alp: 75 }, ch = L.bioChange(est(X0, 50, '2026-06-01'), est(b, 50, '2026-12-01'));
  const solo = id => Math.abs(L.phenoAge(L.bioInputs({ ...X0, [id]: b[id] }), 50) - L.phenoAge(L.bioInputs(X0), 50));
  assert.deepEqual(ch.up.map(x => x.id), ['rdw', 'glucose', 'alp'].sort((p, q) => solo(q) - solo(p)));
});
t('bioChange: being older at the second sample is said separately', () => {
  assert.equal(L.bioChange(est(X0, 50, '2026-06-01'), est(X0, 52, '2028-06-01')).ageYears, 2); assert.equal(L.bioChange(est(X0, 50, '2026-06-01'), est(X0, 50, '2026-12-01')).ageYears, 0);
});
t('bioChange: nothing when the two cannot be compared', () => {
  const a = est(X0, 50, '2026-06-01'), b = est(X0, 50, '2026-12-01');
  assert.equal(L.bioChange(null, b), null); assert.equal(L.bioChange(a, null), null); assert.equal(L.bioChange(b, a), null, 'wrong order');
  assert.equal(L.bioChange(a, { ...b, version: 'v2' }), null, 'a different method version'); assert.equal(L.bioChange({ ...a, inputs: null }, b), null);
  assert.equal(L.bioChange(a, { ...b, inputs: { ...b.inputs, crp_mg_dL: 0 } }), null, 'a value the equation cannot take');
  assert.equal(L.bioChange({ ...a, ageAtDraw: null }, b), null);
});
t('bioChange adds no number: it returns names, directions, the two dates and the two estimates already on screen', () => {
  const ch = L.bioChange(est(X0, 50, '2026-06-01'), est({ ...X0, rdw: 14 }, 51, '2026-12-01'));
  const nums = JSON.stringify({ ...ch, from: 0, to: 0, estimate: 0, ageYears: 0 }).match(/\d+(\.\d+)?/g) || [];
  assert.deepEqual(nums.filter(x => x !== '0'), [], 'no figure besides the dates, the two estimates and the years of age');
});
t('bioChangeHTML: plain lines, the limits said, no new figure, none of the banned words', () => {
  const a = est(X0, 50, '2026-06-01'), b = est({ ...X0, rdw: 14, albumin: 46 }, 51, '2026-12-01'), h = bioChangeHTML(L.bioChange(a, b)), tx = text(h);
  assert.match(tx, /Between 1 Jun 2026 and 1 Dec 2026 the estimate/); assert.match(tx, /Pushed it up \(biggest first\): RDW-CV\./); assert.match(tx, /Pushed it down \(biggest first\): Albumin\./);
  assert.match(tx, /1 year older at the second sample/); assert.ok(tx.includes(BIO_CHANGE_NOTE)); assert.match(BIO_CHANGE_NOTE, /not why a result changed/);
  const allowed = new Set(['1', '2026', String(a.rounded), String(b.rounded)]);
  assert.deepEqual((tx.match(/\d+(\.\d+)?/g) || []).filter(x => !allowed.has(x)), []);
  assert.ok(!BANNED.test(tx)); assert.ok(!/\b(better|worse|improv|healthier|younger|reverse)/i.test(tx)); assert.equal(bioChangeHTML(null), '');
});
const draw9 = (si, at, draw) => Object.entries(si).map(([id, v]) => ({ id, value: v, si: v, unit: { albumin: 'g/L', creat: 'µmol/L', glucose: 'mmol/L', crp: 'mg/L', lymphpct: '%', mcv: 'fL', rdw: '%', alp: 'U/L', wbc: '×10⁹/L' }[id], at, draw, drawConfirmed: true }));
t('the model offers it only when the newest estimate is the current one and an earlier one exists', () => {
  const t1 = Date.parse('2026-06-01T08:00:00+04:00'), t2 = Date.parse('2026-12-10T08:00:00+04:00');
  const S = person({ longevity: { bloods: [...draw9(X0, t1, 'a'), ...draw9({ ...X0, rdw: 14 }, t2, 'b')] }, lg: { drawAge: { a: 50, b: 50 } } });
  const m = lgModel(S, { now: NOW, tz: TZ }); assert.equal(m.bio.status, 'ready'); assert.ok(m.bioChange); assert.deepEqual(m.bioChange.up.map(x => x.id), ['rdw']);
  assert.equal(lgModel(person({ longevity: { bloods: draw9(X0, t2, 'b') }, lg: { drawAge: { b: 50 } } }), { now: NOW, tz: TZ }).bioChange, null, 'one estimate: nothing to compare');
  const partial = person({ longevity: { bloods: [...draw9(X0, t1, 'a'), ...draw9(X0, t2, 'b').filter(e => e.id !== 'crp')] }, lg: { drawAge: { a: 50, b: 50 } } });
  assert.equal(lgModel(partial, { now: NOW, tz: TZ }).bioChange, null, 'the newest panel is incomplete: the older estimate is history only');
  const hidden = JSON.parse(JSON.stringify(S)); hidden.lg.hidden = { bio: true }; assert.equal(lgModel(hidden, { now: NOW, tz: TZ }).bioChange, null);
});
t('it is withheld with the estimate: an urgent result in the newest sample shows neither', () => {
  const t1 = Date.parse('2026-06-01T08:00:00+04:00'), t2 = Date.parse('2026-12-10T08:00:00+04:00');
  const S = person({ longevity: { bloods: [...draw9(X0, t1, 'a'), ...draw9({ ...X0, rdw: 14 }, t2, 'b'), { id: 'k', value: 7.2, si: 7.2, unit: 'mmol/L', at: t2, draw: 'b', drawConfirmed: true }] }, lg: { drawAge: { a: 50, b: 50 } } });
  const m = lgModel(S, { now: NOW, tz: TZ }); assert.equal(m.bio.status, 'urgent-hold'); assert.equal(m.bioChange, null);
});
t('shown only with the bioChange switch, which ships off', () => {
  assert.equal(LAUNCH_FLAGS.bioChange, false);
  const src = readFileSync(new URL('../js/lg-ui.js', import.meta.url), 'utf8');
  assert.match(src, /const changed = b\.status === 'ready' && launchFlag\('bioChange'\) \? bioChangeHTML\(m\.bioChange\) : '';/);
});

/* ====================== gap 7: one Fitness Age record ====================== */
const test = (daysAgo, o = {}) => ({ at: NOW - daysAgo * D, fitnessAge: 44, vo2: 34.1, age: 50, sex: 'female', waist: 84, rhr: 64, active: true, ...o });
t('fitOffer: the latest estimate from the Fitness estimate screen, with its date', () => {
  assert.deepEqual(fitOffer({ fitage: [test(20, { waist: 90 }), test(3)] }, NOW), { age: 50, waistCm: 84, rhr: 64, date: '2026-12-22' });
});
t('fitOffer: nothing when there is no estimate, it is older than 30 days, hidden, or not a real result', () => {
  assert.equal(fitOffer({}, NOW), null); assert.equal(fitOffer({ fitage: [test(45)] }, NOW), null);
  assert.equal(fitOffer({ fitage: [test(3)], prefs: { hideFitnessAge: true } }, NOW), null);
  assert.equal(fitOffer({ fitage: [test(3, { projection: true })] }, NOW), null); assert.equal(fitOffer({ fitage: [test(-2)] }, NOW), null, 'a date in the future');
});
t('fitOffer: only numbers the Longevity form would accept are offered', () => {
  assert.deepEqual(fitOffer({ fitage: [test(3, { waist: 500, rhr: 20, age: 50.5 })] }, NOW), null);
  assert.deepEqual(fitOffer({ fitage: [test(3, { waist: 500 })] }, NOW), { age: 50, waistCm: null, rhr: 64, date: '2026-12-22' });
});
const fitScreen = S => { _resetView(); const host = page({}); renderLgFour(host, { S, now: NOW, tz: TZ }); tap(host, { lg4: 'fit' }); return host.innerHTML; };
t('an empty Longevity form starts from those measurements, says where they came from, and saves nothing', () => {
  const S = person({ fitage: [test(3)] }), before = JSON.stringify(S), h = fitScreen(S);
  assert.match(h, /id="lg4FAge"[^>]*value="50"/); assert.match(h, /id="lg4FWaist"[^>]*value="84"/); assert.match(h, /id="lg4FRhr"[^>]*value="64"/);
  assert.match(text(h), /Filled in from your Fitness estimate of 22 Dec 2026\. Change anything that is wrong; nothing is saved until you save\./);
  assert.equal(JSON.stringify(S), before, 'drawing the form stores nothing');
});
t('answers already saved here are never replaced; newer measurements are offered with one tap', () => {
  const S = person({ fitage: [test(3)], lg: { fit: { age: 50, waistCm: 88, rhr: 70, rhrProtocol: 'seated-rest', date: '2026-11-01', activity: {} } } }), h = fitScreen(S);
  assert.match(h, /id="lg4FWaist"[^>]*value="88"/); assert.match(h, /data-lg4fituse="1"[^>]*data-waist="84"[^>]*data-rhr="64"/); assert.ok(!/data-lgfitfrom/.test(h));
});
t('no offer when the saved answers are already the newer ones, or the same', () => {
  const same = person({ fitage: [test(3)], lg: { fit: { age: 50, waistCm: 84, rhr: 64, date: '2026-11-01', activity: {} } } }); assert.ok(!/data-lg4fituse/.test(fitScreen(same)));
  const newer = person({ fitage: [test(10)], lg: { fit: { age: 50, waistCm: 80, rhr: 60, date: '2026-12-24', activity: {} } } }); assert.ok(!/data-lg4fituse/.test(fitScreen(newer)));
});
t('"Use those measurements" fills the boxes only; the record changes when the member taps Save, not before', () => {
  _resetView(); const S = person({ fitage: [test(3)], lg: { fit: { age: 50, waistCm: 88, rhr: 70, date: '2026-11-01', activity: {} } } });
  const boxes = { lg4FAge: { value: '50', focus() {} }, lg4FWaist: { value: '88' }, lg4FRhr: { value: '70' } }, host = { innerHTML: '', onclick: null, querySelector: s => boxes[s.slice(1)] || null };
  let saved = 0; renderLgFour(host, { S, save: () => saved++, now: NOW, tz: TZ }); tap(host, { lg4: 'fit' });
  host.onclick({ target: { closest: s => (s === 'button' ? { dataset: { lg4fituse: '1', age: '50', waist: '84', rhr: '64' }, closest: () => null } : null) } });
  assert.equal(boxes.lg4FWaist.value, '84'); assert.equal(boxes.lg4FRhr.value, '64'); assert.equal(S.lg.fit.waistCm, 88); assert.equal(saved, 0);
});
t('one direction only: what is typed on the private Longevity screen never reaches the Fitness estimate screen\'s record', () => {
  const S = person({ fitage: [test(3)] }), before = JSON.stringify(S.fitage); saveFit(S, FIT, NOW); assert.equal(JSON.stringify(S.fitage), before);
});

console.log(`lg-history: ${n} passed, ${fail} failed`); if (fail) process.exit(1);
