// "Insulin" alone is never a fasting insulin: fasting / not fasting / unknown stay three states from the report to the
// rules (female brief, Layer 2, 23 Dec 2026). Synthetic data only. Run: node tests/bloods2-insulin.test.mjs
import * as B from '../js/bloods.js';
import { readReport } from '../js/bloodread.js';
import { draftFrom, applySave } from '../js/bloodimport.js';
import * as C from '../js/bloods-context.js';
import * as BP from '../js/bloodsplan.js';
import { reportPlan } from '../js/bloods-report-plan.js';
import { RULES } from '../js/bloods-rules.js';
import { plainName } from '../js/bloods-ui.js';
let fails = 0, n = 0; const ok = (name, c, d = '') => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const NOW = new Date(2026, 11, 20, 9).getTime(), DAY = 864e5;
const read = line => readReport(['Collected: 10/12/2026', line], NOW).found;
const one = line => { const f = read(line); return f.length === 1 ? f[0].id : f.map(x => x.id); };

// The reader
ok('"Insulin" alone → fasting not stated', one('Insulin 12 µIU/mL 2.6 - 24.9') === 'insulin');
ok('"Serum Insulin" → fasting not stated', one('Serum Insulin 12 uIU/mL 2.6 - 24.9') === 'insulin');
ok('"Fasting Insulin" → fasting', one('Fasting Insulin 9 µIU/mL 2.6 - 24.9') === 'finsulin');
ok('"Insulin (Fasting)" → fasting', one('Insulin (Fasting) 9 µIU/mL 2.6 - 24.9') === 'finsulin');
ok('"Insulin, Fasting" → fasting', one('Insulin, Fasting 9 uIU/mL 2.6 - 24.9') === 'finsulin');
ok('"Insulin (Random)" → not fasting', one('Insulin (Random) 48 µIU/mL 2.6 - 24.9') === 'rinsulin');
ok('"Insulin, Post Prandial" → not fasting', one('Insulin, Post Prandial 60 µIU/mL') === 'rinsulin');
ok('"Non-Fasting Insulin" → not fasting (the word "fasting" inside "non-fasting" does not win)', one('Non-Fasting Insulin 31 µIU/mL 2.6 - 24.9') === 'rinsulin');
ok('"Insulin 2 hr PP" → not fasting', one('Insulin 2 hr PP 55 uIU/mL') === 'rinsulin');
ok('one row gives one marker, never two', ['Insulin 12 µIU/mL 2.6 - 24.9', 'Fasting Insulin 9 µIU/mL', 'Insulin (Random) 48 µIU/mL'].every(l => read(l).length === 1));
ok('a fasting glucose on the same report does not make the insulin fasting', (() => { const f = readReport(['Collected: 10/12/2026', 'Fasting Blood Sugar 98 mg/dL 70 - 99', 'Insulin 11 uIU/mL 2.6 - 24.9'], NOW).found; return f.find(x => /insulin/.test(x.id))?.id === 'insulin' && f.some(x => x.id === 'glucose'); })());
ok('a report header saying "Fasting: Yes" does not make the insulin fasting', one('Insulin 11 uIU/mL 2.6 - 24.9') === 'insulin' && readReport(['Collected: 10/12/2026', 'Fasting: Yes', 'Insulin 11 uIU/mL 2.6 - 24.9'], NOW).found.find(x => /insulin/.test(x.id))?.id === 'insulin');
ok('insulin-like growth factor and insulin antibodies are not insulin', read('Insulin-like Growth Factor 1 180 ng/mL 100 - 300').every(x => !/insulin/.test(x.id)) && read('Insulin Antibodies 0.2 U/mL').every(x => !/insulin/.test(x.id)), [read('Insulin-like Growth Factor 1 180 ng/mL 100 - 300'), read('Insulin Antibodies 0.2 U/mL')]);

// The catalogue
ok('three separate markers', ['insulin', 'finsulin', 'rinsulin'].every(id => B.marker(id)) && new Set(B.INSULIN_IDS).size === 3);
ok('names say the state', B.marker('insulin').name === 'Insulin (fasting not stated)' && B.marker('finsulin').name === 'Insulin (fasting)' && B.marker('rinsulin').name === 'Insulin (not fasting)');
ok('only the fasting marker keeps a typical range', B.marker('finsulin').typical && B.marker('insulin').typical === null && B.marker('rinsulin').typical === null);
ok('plain names on the Bloods page differ and none calls plain insulin "fasting"', new Set(['insulin', 'finsulin', 'rinsulin'].map(plainName)).size === 3 && !/^fasting/i.test(plainName('insulin')) && /not stated/.test(plainName('insulin')) && /^Fasting insulin/.test(plainName('finsulin')) && /not fasting/.test(plainName('rinsulin')), ['insulin', 'finsulin', 'rinsulin'].map(plainName));

// insulinState: the one place a rule may ask "is this a fasting insulin?"
const e = (id, si, x = {}) => ({ id, si, unit: 'mIU/L', value: si, at: NOW - 3 * DAY, draw: 'r1', confirmed: true, ...x });
ok('fasting marker → fasting, by the report', JSON.stringify(B.insulinState(e('finsulin', 9))) === JSON.stringify({ state: 'fasting', by: 'report' }));
ok('not-fasting marker → nonfasting, by the report', JSON.stringify(B.insulinState(e('rinsulin', 40))) === JSON.stringify({ state: 'nonfasting', by: 'report' }));
ok('plain insulin, no answer → unknown', B.insulinState(e('insulin', 12)).state === 'unknown' && B.insulinState(e('insulin', 12)).by === null);
ok('plain insulin, she says she fasted → fasting, by her', JSON.stringify(B.insulinState(e('insulin', 12), 'yes')) === JSON.stringify({ state: 'fasting', by: 'you' }));
ok('plain insulin, she says she did not → nonfasting, by her', JSON.stringify(B.insulinState(e('insulin', 12), 'no')) === JSON.stringify({ state: 'nonfasting', by: 'you' }));
ok('plain insulin, "not sure" → unknown', B.insulinState(e('insulin', 12), 'unsure').state === 'unknown');
ok('her answer never overrides what the report printed', B.insulinState(e('rinsulin', 40), 'yes').state === 'nonfasting' && B.insulinState(e('finsulin', 9), 'no').state === 'fasting');
ok('another marker has no insulin state', B.insulinState(e('glucose', 5)) === null || B.insulinState(e('glucose', 5)).state === 'unknown');

// An old stored record (saved before 23 Dec 2026 as "Insulin (fasting)"): uncertain provenance reads as unknown
{ const old = { id: 'insulin', si: 30, unit: 'mIU/L', value: 30, at: NOW - 200 * DAY }; // no range, no fasting field
  ok('old record: state unknown', B.insulinState(old).state === 'unknown');
  ok('old record: shown under the "not stated" name', B.marker(old.id).name === 'Insulin (fasting not stated)');
  ok('old record with no lab range: not read against the old fasting range', B.rangeFor(old, 'female').source === 'none' && B.assess(old, 'female').level === 'none', B.assess(old, 'female'));
  const withRange = { ...old, lo: 2.6, hi: 24.9 };
  ok('old record with the lab\'s own range: the lab\'s flag is still shown (never called normal)', B.assess(withRange, 'female').level !== 'within');
  ok('validEntry still accepts it (nothing is lost)', B.validEntry(old) === true);
}

// No rule acts on insulin, whatever the state
ok('no plan rule lists any insulin marker', RULES.every(r => !r.markers.some(m => B.INSULIN_IDS.includes(m))));
for (const id of B.INSULIN_IDS) {
  const S = { profile: { sex: 'female' }, longevity: { bloods: [e(id, 60, { lo: 2.6, hi: 24.9 })] } };
  const before = JSON.stringify(S.bloodPlan || null), P = reportPlan(S, NOW), W = BP.update(S, NOW);
  ok(`${id} far above range: no item in "Your plan from this report"`, !P.items.some(i => /insulin/i.test(i.rule || '') || /insulin/i.test(i.marker || '')), P.items.map(i => i.rule));
  ok(`${id} far above range: nothing joins the live plan`, BP.applied(S.bloodPlan || W).length === 0);
}
// The sample question for the unknown marker still adds a caution; the not-fasting marker always carries one
{ const S = { profile: { sex: 'male' }, longevity: { bloods: [e('rinsulin', 40, { lo: 2.6, hi: 24.9 })] } };
  ok('not-fasting insulin always carries its caution', C.effectsFor(S, S.longevity.bloods[0]).cautions.some(t => /not a fasting sample/.test(t)), C.effectsFor(S, S.longevity.bloods[0])); }

// End to end: report → draft → saved entry keeps the state
{ const L = ['Synthetic Lab', 'Patient Name: Ayesha Test Khan', 'Collected On: 14-Dec-2026 08:15 AM', 'Insulin 11.0 uIU/mL 2.6 - 24.9', 'Fasting Insulin 8.0 uIU/mL 2.6 - 24.9', 'Insulin (Random) 44 uIU/mL'];
  const d = draftFrom(L, { now: NOW, sex: 'female' }), ids = d.collections[0].rows.map(r => r.id);
  ok('three rows stay three rows in the draft', ['insulin', 'finsulin', 'rinsulin'].every(id => ids.includes(id)) && ids.length === 3, ids);
  ok('nothing is ticked for her', d.collections[0].rows.every(r => r.ok === false));
  const S = { profile: { sex: 'female', name: 'Ayesha Test Khan' }, longevity: {} }; d.collections[0].rows.forEach(r => { r.ok = true; });
  const plan = applySave(S, d, { now: NOW });
  ok('saved as three separate results', plan.ok && ['insulin', 'finsulin', 'rinsulin'].every(id => S.longevity.bloods.filter(x => x.id === id).length === 1), plan.problems);
  ok('each saved result reports its own state', ['unknown', 'fasting', 'nonfasting'].join() === ['insulin', 'finsulin', 'rinsulin'].map(id => B.insulinState(S.longevity.bloods.find(x => x.id === id)).state).join());
  ok('trends never mix the three', B.trend(S.longevity.bloods, 'finsulin').length === 1 && B.trend(S.longevity.bloods, 'insulin').length === 1 && B.trend(S.longevity.bloods, 'rinsulin').length === 1);
}
// Total and free hormones stay separate markers
ok('total and free testosterone are separate', (() => { const f = readReport(['Collected: 10/12/2026', 'Total Testosterone 38 ng/dL 15 - 70', 'Free Testosterone 1.9 pg/mL 0.3 - 3.2'], NOW).found.map(x => x.id); return f.includes('testo') && f.includes('ftesto') && f.length === 2; })());
ok('"Free T4" and "Free T3" are never read as total or as each other', one('Free T4 14.2 pmol/L 9 - 19') === 'ft4' && one('Free T3 4.6 pmol/L 3.1 - 6.8') === 'ft3');
console.log(fails ? `bloods2-insulin: ${fails} FAILED of ${n}` : `bloods2-insulin: all ${n} pass`); process.exit(fails ? 1 : 0);
