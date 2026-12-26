// Longevity: "what changed" for Biological Age, and the earlier five-check counts (five-star roadmap gaps 2 and 3, 25 Dec 2026).
// 26 Dec 2026, deliberate change: this was tests/lg-history.test.mjs of batch 4. Its dated rows for Fitness Age and blood
// pressure, and its one-way offer from the other Fitness Age screen, were replaced by the one history of js/lg-history.js.
// The same promises (nothing overwritten, unchanged saves add nothing, deleted stays deleted) are checked, with stronger
// cases, in tests/lg-history.test.mjs. Run: TZ=Asia/Dubai node tests/lg-earlier.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../js/lg-core.js';
import { lgModel } from '../js/lg-model.js';
import { renderLgFour, earlierHTML, bioChangeHTML, BIO_CHANGE_NOTE, _resetView } from '../js/lg-ui.js';
import { urgentOpen } from '../js/exercise-safety.js';
import { LAUNCH_FLAGS, LAUNCH_KEY } from '../js/launch-flags.js';

let n = 0, fail = 0;
const t = (name, f) => { try { f(); n++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${String(e.stack || e.message).split('\n').slice(0, 2).join(' | ')}`); } };
const NOW = Date.parse('2026-12-25T08:00:00Z'), D = 864e5, TZ = 'Asia/Dubai';
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

t('metRow: the count and which checks were flagged; nothing when there is nothing to count', () => {
  const m = L.metabolicHealth({ sex: 'female', age: 50, region: 'south-asian', waistCm: 92, bp: { sys: 136, dia: 86, setting: 'clinic' }, treat: { bp: false } });
  const row = L.metRow(m, '2026-12-25'); assert.equal(row.date, '2026-12-25'); assert.equal(row.n, m.detail.n); assert.equal(row.k, m.detail.k); assert.deepEqual(row.flagged, ['waist', 'bp']);
  assert.equal(L.metRow(L.metabolicHealth({ sex: 'female', age: 50 }), '2026-12-25'), null);                   // no data
  assert.equal(L.metRow(L.metabolicHealth({ sex: 'female', age: 16, waistCm: 92, region: 'south-asian' }), '2026-12-25'), null); // adults only
  assert.equal(L.metRow(L.metabolicHealth({ sex: 'female', age: 30, pregnant: true, waistCm: 92, region: 'south-asian' }), '2026-12-25'), null);
  assert.equal(L.metRow(m, null), null);
});

t('earlier five-check counts: newest first, named, escaped, marked when from an earlier method, no judgement', () => {
  const h = text(earlierHTML([{ date: '2026-10-01', k: 1, n: 3, flagged: ['waist'], version: 'v0' }, { date: '2026-12-25', k: 2, n: 4, flagged: ['waist', 'bp'], version: L.MET_VERSION }]));
  assert.match(h, /4 of 5 checked · 2 flagged \(Waist, Blood pressure\)/); assert.ok(h.indexOf('25 Dec 2026') < h.indexOf('1 Oct 2026')); assert.equal((h.match(/worked out with an earlier method/g) || []).length, 1);
  assert.match(h, /compares nothing and is not a trend/); assert.ok(!/\b(high|low|normal|raised|better|worse|improv|good|bad)\b/i.test(h)); assert.ok(!BANNED.test(h));
  assert.ok(!earlierHTML([{ date: '2026-12-20', k: 1, n: 1, flagged: ['<img src=x>'] }]).includes('<img')); for (const bad of [[], null, 'x', [null, {}]]) assert.equal(earlierHTML(bad), '');
});
t('the list ships on', () => assert.equal(LAUNCH_FLAGS.lgEarlier, true));

const person = (o = {}) => ({ profile: { sex: 'female', age: 50, tz: TZ }, longevity: { bloods: [] }, readiness: [], ...o });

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
t('shown only with the bioChange switch, which ships on for everyone (26 Dec 2026, QK)', () => {
  assert.equal(LAUNCH_FLAGS.bioChange, true);
  const src = readFileSync(new URL('../js/lg-ui.js', import.meta.url), 'utf8');
  assert.match(src, /const changed = b\.status === 'ready' && launchFlag\('bioChange'\) \? bioChangeHTML\(m\.bioChange\) : '';/);
});

// 26 Dec 2026: after two branches were joined, the save on Metabolic Health still called helpers that had been removed. The
// error was caught, so nothing failed. Every name the Longevity screens take from another module must exist there.
const modules = {};
for (const f of ['lg-ui.js', 'lg-phys-ui.js', 'lg-history.js', 'lg-model.js', 'lg-month.js', 'fit-ui-parts.js']) {
  const src = readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  modules[f] = { src, uses: await Promise.all([...src.matchAll(/^import \* as (\w+) from '\.\/([\w-]+\.js)'/gm)].map(async m => [m[1], m[2], await import(`../js/${m[2]}`)])) };
}
t('every helper the Longevity screens call from another module exists', () => {
  const missing = []; let seen = 0;
  for (const [f, { src, uses }] of Object.entries(modules)) for (const [ns, file, mod] of uses)
    for (const m of src.matchAll(new RegExp(`(?<![\\w$.])${ns}\\.([A-Za-z_$][\\w$]*)`, 'g'))) { seen++; if (!(m[1] in mod)) missing.push(`${f}: ${ns}.${m[1]} is not in ${file}`); }
  assert.ok(seen > 50, `only ${seen} calls found`); assert.deepEqual([...new Set(missing)], []);
});

console.log(`lg-earlier: ${n} passed, ${fail} failed`); if (fail) process.exit(1);
