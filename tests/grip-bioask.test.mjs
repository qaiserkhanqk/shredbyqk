// Grip strength beside the PURE study ranges, and what to ask the lab for (build 2, item 9; 23 Dec 2026).
// Made-up people and results only. Run: node tests/grip-bioask.test.mjs
import fs from 'node:fs';
import * as G from '../js/grip-norms.js';
import * as A from '../js/bio-ask.js';
import * as L from '../js/lg-core.js';
import { lgModel } from '../js/lg-model.js';
import { setContext } from '../js/bloods-context.js';
import { homeRings } from '../js/lg-ui.js';
let fails = 0; const ok = (n, c, d = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const NOW = Date.parse('2026-12-21T09:00:00Z'), TZ = 'Asia/Dubai';

/* ---- the table is the one that was opened (PMID 27104109, Table 2, "Average" rows) ---- */
const cell = (r, band, sex) => G.region(r).rows[band][sex].join();
ok('seven study groups, four age bands, both sexes, median inside the middle half', G.REGIONS.length === 7 && G.AGE_BANDS.length === 4 && G.REGIONS.every(r => r.rows.length === 4 && r.rows.every(x => ['female', 'male'].every(s => x[s].length === 3 && x[s][1] <= x[s][0] && x[s][0] <= x[s][2]))));
ok('spot checks against the paper: Middle East', cell('middle-east', 0, 'female') === '26,22,30' && cell('middle-east', 0, 'male') === '45,40,51' && cell('middle-east', 3, 'female') === '21,18,24' && cell('middle-east', 3, 'male') === '35,31,40');
ok('spot checks against the paper: South Asia', cell('south-asia', 0, 'female') === '23,19,27' && cell('south-asia', 1, 'male') === '33,29,39' && cell('south-asia', 3, 'male') === '27,22,32');
ok('spot checks against the paper: the other five', cell('south-east-asia', 2, 'male') === '33,29,38' && cell('china', 1, 'female') === '28,23,32' && cell('africa', 0, 'female') === '21,13,30' && cell('europe-north-america', 0, 'male') === '50,43,56' && cell('south-america', 3, 'female') === '23,19,27');
ok('the source is named in the file, with its PMID, PMCID and DOI', /PMID 27104109/.test(fs.readFileSync(new URL('../js/grip-norms.js', import.meta.url), 'utf8')) && /PMC4833755/.test(fs.readFileSync(new URL('../js/grip-norms.js', import.meta.url), 'utf8')) && /10\.1002\/jcsm\.12112/.test(fs.readFileSync(new URL('../js/grip-norms.js', import.meta.url), 'utf8')));

/* ---- the comparison ---- */
const c = x => G.gripCompare({ sex: 'female', age: 45, region: 'middle-east', ...x });
ok('inside, below and above the middle half (women 41 to 50, Middle East: 22 to 29 kg)', c({ kg: 25 }).where === 'inside' && c({ kg: 22 }).where === 'inside' && c({ kg: 29 }).where === 'inside' && c({ kg: 21.5 }).where === 'below' && c({ kg: 30 }).where === 'above');
ok('the line says whose range it is and never grades the person', /middle half of healthy women aged 41 to 50 in the Middle East group measured 22 to 29 kg/.test(c({ kg: 25 }).line) && !/weak|poor|good|bad|normal|fail|pass|risk/i.test(c({ kg: 15 }).line + c({ kg: 40 }).line));
ok('age bands meet with no gap: 35, 40, 41, 50, 51, 60, 61, 70', [35, 40, 41, 50, 51, 60, 61, 70].every(a => c({ kg: 25, age: a }).status === 'ready') && c({ kg: 25, age: 40 }).band.ages.join() === '35,40' && c({ kg: 25, age: 41 }).band.ages.join() === '41,50');
ok('younger than 35 or older than 70: no range, and it says why', ['age-outside'].includes(c({ kg: 25, age: 34 }).status) && c({ kg: 25, age: 71 }).status === 'age-outside' && c({ kg: 25, age: 16 }).status === 'age-outside' && /aged 35 to 70/.test(c({ kg: 25, age: 28 }).line) && !c({ kg: 25, age: 28 }).band);
ok('no sex, no age, no group: no range is guessed', G.gripCompare({ kg: 30, age: 45, region: 'china' }).status === 'no-sex' && c({ kg: 30, age: null }).status === 'no-age' && c({ kg: 30, region: null }).status === 'no-region' && c({ kg: 30, region: 'mars' }).status === 'no-region');
ok('nothing entered, or a value no hand could make: no comparison', c({ kg: null }).status === 'no-value' && c({ kg: 2 }).status === 'invalid' && c({ kg: 140 }).status === 'invalid' && c({ kg: 'abc' }).status === 'invalid');
ok('men use the men\'s row', G.gripCompare({ kg: 42, sex: 'male', age: 45, region: 'south-asia' }).where === 'above' && G.gripCompare({ kg: 42, sex: 'male', age: 45, region: 'europe-north-america' }).where === 'inside');
ok('your own change: about the same within 2 kg, else up or down', G.gripChange([{ kg: 30, date: '2026-10-01' }, { kg: 31.5, date: '2026-12-01' }]).line.startsWith('About the same') && /Up 4 kg/.test(G.gripChange([{ kg: 30, date: '2026-10-01' }, { kg: 34, date: '2026-12-01' }]).line) && G.gripChange([{ kg: 30, date: '2026-10-01' }]) === null);
ok('no wording about weight for height', !/BMI|body mass/i.test(JSON.stringify(G) + fs.readFileSync(new URL('../js/grip-norms.js', import.meta.url), 'utf8')));

/* ---- what to ask the lab for ---- */
const lab = m => A.labAsk(m, id => L.BIO_LABEL[id]);
ok('every one of the nine markers is covered by exactly one lab request', L.BIO_MARKERS.every(id => A.LAB_TESTS.filter(t => t.gives.includes(id)).length === 1));
ok('missing CRP and lymphocyte %: two requests, in lab words', lab(['crp', 'lymphpct']).tests.map(t => t.id).join() === 'fbc,hscrp' && /with differential/.test(lab(['lymphpct']).tests[0].ask) && /hs-CRP/.test(lab(['crp']).tests[0].ask) && /less than 5/.test(lab(['crp']).tests[0].note));
ok('nothing missing: nothing to ask', lab([]).tests.length === 0 && lab([]).text === '');
ok('all nine missing: five requests and the two rules', lab(L.BIO_MARKERS).tests.length === 5 && /one blood sample/.test(lab(L.BIO_MARKERS).text) && /when you are well/.test(lab(L.BIO_MARKERS).text));
ok('the copy text is plain and short enough to send to a lab', lab(L.BIO_MARKERS).text.split('\n').length === 8 && lab(L.BIO_MARKERS).text.length < 500);

/* ---- two safe fill-ins ---- */
const E = (id, si, x = {}) => ({ id, si, value: si, unit: x.unit, at: 1, draw: 'd1', drawConfirmed: true, ...x });
{ const d = A.withDerived({ wbc: E('wbc', 6), lymph: E('lymph', 1.8) });
  ok('lymphocyte % is worked out from the two counts (1.8 of 6 is 30%)', Math.abs(d.entries.lymphpct.si - 30) < 1e-9 && d.derived.lymphpct === 'count');
  ok('a printed lymphocyte % is never overwritten', A.withDerived({ wbc: E('wbc', 6), lymph: E('lymph', 1.8), lymphpct: E('lymphpct', 33) }).entries.lymphpct.si === 33);
  ok('no white cell count, a zero count, or a count above the white cells: no fill-in', !A.withDerived({ lymph: E('lymph', 1.8) }).entries.lymphpct && !A.withDerived({ wbc: E('wbc', 0), lymph: E('lymph', 1.8) }).entries.lymphpct && !A.withDerived({ wbc: E('wbc', 1), lymph: E('lymph', 1.8) }).entries.lymphpct);
  ok('hs-CRP stands in for a missing CRP; a printed CRP wins', A.withDerived({ hscrp: E('hscrp', 1.2) }).entries.crp.si === 1.2 && A.withDerived({ hscrp: E('hscrp', 1.2), crp: E('crp', 2) }).entries.crp.si === 2);
  ok('a "less than" hs-CRP is not used', !A.withDerived({ hscrp: E('hscrp', 0.3, { q: '<' }) }).entries.crp);
}

/* ---- through the model ---- */
const at = Date.parse('2026-12-10T08:00:00+04:00');
const rows = list => list.map(([id, v, u]) => ({ id, value: v, si: v, unit: u, at, draw: 'g1', drawConfirmed: true, confirmed: true }));
const NINE = [['albumin', 43, 'g/L'], ['creat', 88.4, 'µmol/L'], ['glucose', 5, 'mmol/L'], ['crp', 2, 'mg/L'], ['lymphpct', 30, '%'], ['mcv', 90, 'fL'], ['rdw', 13, '%'], ['alp', 70, 'U/L'], ['wbc', 6, '×10⁹/L']];
const person = (list, lg = {}) => ({ profile: { sex: 'female', age: 50 }, longevity: { bloods: rows(list) }, lg: { drawAge: { g1: 50 }, ...lg }, readiness: [] });
const full = lgModel(person(NINE), { now: NOW, tz: TZ });
ok('complete panel: an estimate, as before', full.bio.status === 'ready' && Number.isFinite(full.bio.value));
{ const local = NINE.filter(([id]) => id !== 'crp' && id !== 'lymphpct'), m = lgModel(person(local), { now: NOW, tz: TZ });
  ok('a local panel with no CRP and no lymphocyte %: 7 of 9, and it names both', m.bio.status === 'partial' && m.bio.coverage.have === 7 && m.bio.coverage.missing.join() === 'crp,lymphpct');
  const m2 = lgModel(person([...local, ['hscrp', 2, 'mg/L'], ['lymph', 1.8, '×10⁹/L']]), { now: NOW, tz: TZ });
  ok('the same panel with hs-CRP and a lymphocyte count: the estimate equals the full panel\'s', m2.bio.status === 'ready' && Math.abs(m2.bio.value - full.bio.value) < 1e-6 && m2.bioCol.derived.crp === 'hscrp' && m2.bioCol.derived.lymphpct === 'count', [m2.bio.status, m2.bio.reason]);
}
{ const S = person(NINE); setContext(S, 'd:g1', { fasted: 'yes', training: 'no', ill: 'yes', biotin: 'no' }, NOW); const m = lgModel(S, { now: NOW, tz: TZ });
  ok('sample taken when unwell: no estimate, the reason is given, and it is not in the history', m.bio.status === 'needs-confirmation' && m.bio.reason === 'sample-context' && /unwell/.test(m.bio.detail.why) && m.bio.value == null && m.bioHistory.length === 0, [m.bio.status, m.bioHistory.length]);
  const S2 = person(NINE); setContext(S2, 'd:g1', { fasted: 'yes', training: 'yes', ill: 'no', biotin: 'no' }, NOW);
  ok('sample after a hard training week: no estimate', lgModel(S2, { now: NOW, tz: TZ }).bio.reason === 'sample-context');
  const S3 = person(NINE); setContext(S3, 'd:g1', { fasted: 'yes', training: 'no', ill: 'no', biotin: 'no' }, NOW);
  ok('well and rested: the estimate shows', lgModel(S3, { now: NOW, tz: TZ }).bio.status === 'ready');
  ok('the tile says why, without a number', (r => !!r && r.mid !== String(Math.round(full.bio.value)) && !r.label.includes(String(Math.round(full.bio.value))) && /Not shown for this sample/.test(r.label))(homeRings(S, NOW).find(r => r.key === 'bio')), homeRings(S, NOW)); // 26 Dec 2026, deliberate (QK: extremely simple): a ring on Home, the reason in its label
}
{ const m = lgModel(person(NINE, { grip: [{ kg: 24, region: 'middle-east', date: '2026-11-01' }, { kg: 27, region: 'middle-east', date: '2026-12-20' }] }), { now: NOW, tz: TZ });
  ok('grip through the model: newest result, the right band, and the change', m.grip.status === 'ready' && m.grip.kg === 27 && m.grip.band.lo === 22 && m.grip.band.hi === 29 && /Up 3 kg/.test(m.grip.change.line));
  ok('grip changes none of the four results', ['bio', 'fit', 'met', 'rec'].every(k => JSON.stringify(m[k]) === JSON.stringify(full[k])));
  ok('Fitness Age leads the rings on Home', homeRings(person(NINE), NOW).map(r => r.key).join() === 'fit,bio,met,rec'); // 26 Dec 2026, deliberate (QK: extremely simple): the four results are rings on Home
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
