// QK Longevity core oracles (21 Dec 2026, QK Longevity master brief §12 A–C). Software arithmetic only: these checks
// prove the code computes the published formulas and QK rules as written, not that any result is clinically valid.
import * as L from '../js/lg-core.js';
import { marker, toSI, readResult } from '../js/bloods.js';
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { if (ok) { pass++; } else { fail++; console.log('FAIL', name, info); } };
const close = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;

/* ---------- A. Biological Age: fixed fixtures (expected values from the published two-stage expression) ---------- */
const FIX = {
  A: [45, 80, 5, 0.1, 30, 90, 13, 70, 6, 45, 39.114581057873],
  B: [40, 95, 6.2, 0.35, 24, 92, 14, 85, 7.1, 60, 65.472612560267],
  C: [43, 88.4, 5, 0.2, 30, 90, 13, 70, 6, 50, 45.826269448767],
};
const xOf = f => ({ albumin: f[0], creat: f[1], glucose: f[2], crp_mg_dL: f[3], lymphpct: f[4], mcv: f[5], rdw: f[6], alp: f[7], wbc: f[8] });
for (const [k, f] of Object.entries(FIX)) { const v = L.phenoAge(xOf(f), f[9]); check(`fixture ${k} matches to 1e-6`, close(v, f[10]), v); }
// Independent reference: the original two-stage form (mortality score → Gompertz → PhenoAge), written separately.
function twoStage(x, age) {
  const xb = -19.907 - 0.0336 * x.albumin + 0.0095 * x.creat + 0.1953 * x.glucose + 0.0954 * Math.log(x.crp_mg_dL) - 0.0120 * x.lymphpct
    + 0.0268 * x.mcv + 0.3306 * x.rdw + 0.00188 * x.alp + 0.0554 * x.wbc + 0.0804 * age;
  // As printed (Liu 2018/2019): M = 1 − exp(−1.51714 · exp(xb) / 0.0076927), with the paper's rounded constant 1.51714.
  const M = 1 - Math.exp(-1.51714 * Math.exp(xb) / 0.0076927);
  return 141.50 + Math.log(-0.00553 * Math.log(1 - M)) / 0.09165;
}
for (const [k, f] of Object.entries(FIX)) check(`fixture ${k}: two-stage reference agrees`, close(twoStage(xOf(f), f[9]), f[10], 1e-6), twoStage(xOf(f), f[9]));
// CRP unit: A with 1 mg/L via the stored path equals A with 0.1 mg/dL; A with 1 mg/dL gives 41.511379943543.
check('CRP 1 mg/L (stored SI) → 0.1 mg/dL once', close(L.phenoAge(L.bioInputs({ albumin: 45, creat: 80, glucose: 5, crp: 1, lymphpct: 30, mcv: 90, rdw: 13, alp: 70, wbc: 6 }), 45), FIX.A[10]));
check('A with CRP 1 mg/dL → 41.511379943543', close(L.phenoAge({ ...xOf(FIX.A), crp_mg_dL: 1 }, 45), 41.511379943543));
// 1,000 reproducible synthetic panels: max absolute error vs the two-stage reference.
let seed = 20261221; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
let maxErr = 0;
for (let i = 0; i < 1000; i++) {
  const x = { albumin: 35 + rnd() * 15, creat: 50 + rnd() * 70, glucose: 4 + rnd() * 3, crp_mg_dL: 0.02 + rnd() * 1.5, lymphpct: 15 + rnd() * 30, mcv: 80 + rnd() * 20, rdw: 11.5 + rnd() * 4, alp: 40 + rnd() * 80, wbc: 4 + rnd() * 6 };
  const age = 20 + Math.floor(rnd() * 65); maxErr = Math.max(maxErr, Math.abs(L.phenoAge(x, age) - twoStage(x, age)));
}
check('1,000 panels: one-stage equals two-stage within 1e-6', maxErr < 1e-6, maxErr);
console.log(`info 1,000-panel max absolute error: ${maxErr.toExponential(3)} years`);

// Through the real entry path: fixture C typed in report units.
const NOW = Date.UTC(2026, 11, 1, 8);
const typed = [['albumin', 4.3, 'g/dL'], ['creat', 1, 'mg/dL'], ['glucose', 90.08, 'mg/dL'], ['crp', 2, 'mg/L'], ['lymphpct', 30, '%'], ['mcv', 90, 'fL'], ['rdw', 13, '%'], ['alp', 70, 'U/L'], ['wbc', 6000, '/µL']];
const entries = {};
for (const [id, value, unit] of typed) { const r = readResult({ id, value, unit, at: NOW }); check(`entry path reads ${id} ${value} ${unit}`, r.ok, r.error); if (r.ok) entries[id] = { ...r.entry, draw: 'd1', drawConfirmed: true }; }
const ctx = { markerOf: marker, toSI };
const C = L.biologicalAge({ drawId: 'd1', date: '2026-12-01', entries, confirmed: true, ageAtDraw: 50 }, ctx);
check('C via the entry path is ready and rounds to 46', C.status === 'ready' && C.detail.rounded === 46, JSON.stringify(C).slice(0, 200));
check('C via the entry path: original report values unchanged', entries.albumin.value === 4.3 && entries.albumin.unit === 'g/dL' && entries.wbc.value === 6000);
check('C via the entry path within 1e-6 of the fixture', close(C.value, FIX.C[10], 1e-6), C.value);
// Each required marker omitted in turn → partial, named.
for (const id of L.BIO_MARKERS) { const e = { ...entries }; delete e[id]; const r = L.biologicalAge({ drawId: 'd1', date: '2026-12-01', entries: e, confirmed: true, ageAtDraw: 50 }, ctx);
  check(`missing ${id} → partial, names it`, r.status === 'partial' && r.value === null && r.coverage.missing[0] === id && r.coverage.have === 8); }
const P = (over = {}, age = 50, conf = true) => L.biologicalAge({ drawId: 'd1', date: '2026-12-01', entries: { ...entries, ...over }, confirmed: conf, ageAtDraw: age }, ctx);
check('CRP zero → withheld', P({ crp: { ...entries.crp, si: 0, value: 0 } }).status === 'needs-confirmation');
check('censored CRP "<0.5" → withheld, not 0.5', P({ crp: { ...entries.crp, q: '<', si: 0.5, value: 0.5 } }).reason === 'censored:crp');
check('stored value disagreeing with its unit → withheld', P({ albumin: { ...entries.albumin, si: 4.3 } }).status === 'needs-confirmation');
check('implausible value → withheld', P({ mcv: { ...entries.mcv, si: 400, value: 400 } }).status === 'needs-confirmation');
for (const [a, ok] of [[19, false], [20, true], [84, true], [85, false]]) check(`age ${a} at draw → ${ok ? 'ready' : 'ineligible'}`, (P({}, a).status === 'ready') === ok);
check('non-integer age → needs confirmation', P({}, 50.5).reason === 'age-at-draw');
check('unconfirmed draw → needs confirmation, no value', P({}, 50, false).status === 'needs-confirmation' && P({}, 50, false).value === null);
check('marker from another draw → conflict', P({ mcv: { ...entries.mcv, draw: 'd2' } }).status === 'conflict');
check('urgent hold withholds the age', L.biologicalAge({ drawId: 'd1', date: '2026-12-01', entries, confirmed: true, ageAtDraw: 50 }, { ...ctx, urgentHold: true }).status === 'urgent-hold');
check('hidden → no value', L.biologicalAge({ drawId: 'd1', entries, confirmed: true, ageAtDraw: 50 }, { hidden: true }).value === null);
check('absolute lymphocyte count is never used for %', !L.BIO_MARKERS.includes('lymph') && L.BIO_MARKERS.includes('lymphpct'));
check('hs-CRP and non-fasting glucose are not inputs', !L.BIO_MARKERS.includes('hscrp') && !L.BIO_MARKERS.includes('rglucose'));
// Collections: two draws on one day stay apart; a legacy day is a candidate needing confirmation.
const two = [...Object.values(entries).map(e => ({ ...e, draw: 'am' })), ...Object.values(entries).map(e => ({ ...e, draw: 'pm', si: e.id === 'mcv' ? 95 : e.si, value: e.id === 'mcv' ? 95 : e.value }))];
const cols = L.collections(two, 'Asia/Karachi');
check('two draws on one day stay separate collections', cols.length === 2 && cols.every(c => Object.keys(c.entries).length === 9));
const legacy = L.collections(Object.values(entries).map(({ draw, drawConfirmed, ...e }) => e), 'Asia/Karachi');
check('legacy same-day results are a candidate, never auto-confirmed', legacy.length === 1 && legacy[0].legacy && !legacy[0].confirmed);
const dup = L.collections([{ ...entries.mcv, draw: 'x', drawConfirmed: true }, { ...entries.mcv, draw: 'x', drawConfirmed: true, si: 99, value: 99 }]);
check('conflicting duplicate in one draw → conflict listed', dup[0].conflicts.includes('mcv'));
check('completed years on the collection date', L.completedYears('1976-12-02', '2026-12-01') === 49 && L.completedYears('1976-12-01', '2026-12-01') === 50);

/* ---------- B. Fitness Age ---------- */
const act = { modDays: 0, modMinPerDay: 0, vigDays: 0, vigMinPerDay: 0 }, actOn = { modDays: 5, modMinPerDay: 30, vigDays: 0, vigMinPerDay: 0 };
const F = (sex, a) => L.fitnessAge({ sex, age: 40, waistCm: 90, rhr: 60, rhrProtocol: 'seated-rest', activity: a, date: '2026-12-01' });
const fm0 = F('male', act), fm1 = F('male', actOn), ff0 = F('female', act), ff1 = F('female', actOn);
check('male PA0 eCRF 47.730', close(fm0.value, 47.73), fm0.value); check('male PA1 eCRF 50.832', close(fm1.value, 50.832), fm1.value);
check('female PA0 eCRF 35.220', close(ff0.value, 35.22), ff0.value); check('female PA1 eCRF 37.894', close(ff1.value, 37.894), ff1.value);
check('male bands 40–49 and 30–39', fm0.detail.band.bands[0] === '40–49' && fm1.detail.band.bands[0] === '30–39');
check('female bands 50–59 and 40–49', ff0.detail.band.bands[0] === '50–59' && ff1.detail.band.bands[0] === '40–49');
for (const sex of ['male', 'female']) {
  const r = L.FIT_REF[sex];
  r.forEach((m, i) => check(`${sex} exact mean ${m} → its band`, L.nearestBand(m, sex).bands[0] === L.FIT_BANDS[i]));
  for (let i = 0; i < r.length - 1; i++) { const mid = (r[i] + r[i + 1]) / 2; check(`${sex} midpoint ${mid} → between two groups`, L.nearestBand(mid, sex).kind === 'between'); }
  check(`${sex} above highest`, L.nearestBand(r[0] + 0.1, sex).kind === 'above-highest'); check(`${sex} below lowest`, L.nearestBand(r[5] - 0.1, sex).kind === 'below-lowest');
}
check('PA: 45 min vigorous on one day → not met (0) only when moderate also answered', L.paFrom({ vigDays: 1, vigMinPerDay: 45, modDays: 0, modMinPerDay: 0 }) === 0);
check('PA: 25 min vigorous × 3 days → met', L.paFrom({ vigDays: 3, vigMinPerDay: 25, modDays: 0, modMinPerDay: 0 }) === 1);
check('PA: 30 min moderate × 5 days → met', L.paFrom({ modDays: 5, modMinPerDay: 30 }) === 1);
check('PA: unknown → null, never 0', L.paFrom({ unknown: true }) === null && L.paFrom({ modDays: 2, modMinPerDay: 30 }) === null);
check('unknown activity → no Fitness Age', F('male', { unknown: true }).value === null);
check('unknown sex → no Fitness Age', L.fitnessAge({ sex: 'unknown', age: 40, waistCm: 90, rhr: 60, rhrProtocol: 'seated-rest', activity: act }).value === null);
check('sex known but no answers → not estimated (never "1 of 5")', L.fitnessAge({ sex: 'female' }).status === 'no-data');
check('missing waist → partial', L.fitnessAge({ sex: 'male', age: 40, rhr: 60, rhrProtocol: 'seated-rest', activity: act }).reason === 'missing:waist');
check('watch or sleeping pulse → needs confirmation', L.fitnessAge({ sex: 'male', age: 40, waistCm: 90, rhr: 52, rhrProtocol: 'sleeping', activity: act }).status === 'needs-confirmation');
check('age 19 → ineligible', L.fitnessAge({ sex: 'male', age: 19, waistCm: 80, rhr: 60, rhrProtocol: 'seated-rest', activity: act }).status === 'ineligible');
check('age 91 → eCRF kept, no band', (r => r.status === 'ready' && r.detail.band === null)(L.fitnessAge({ sex: 'male', age: 91, waistCm: 80, rhr: 60, rhrProtocol: 'seated-rest', activity: act })));
check('pregnancy → ineligible', L.fitnessAge({ sex: 'female', age: 30, waistCm: 80, rhr: 60, rhrProtocol: 'seated-rest', activity: act, pregnant: true }).status === 'ineligible');

/* ---------- B. Metabolic Health ---------- */
const MET = (o = {}) => L.metabolicHealth({ sex: 'male', age: 45, region: 'south-asian', waistCm: 90, tg: { value: 150, unit: 'mg/dL' }, hdl: { value: 40, unit: 'mg/dL' },
  glucose: { value: 99, unit: 'mg/dL', fasting: true }, bp: { sys: 129, dia: 85, setting: 'clinic' }, treat: { tg: false, hdl: false, bp: false, glucose: false }, ...o });
const m0 = MET();
check('synthetic example: 3 of 5 flagged (waist, TG, BP)', m0.value === 3 && m0.detail.n === 5 && ['waist', 'tg', 'bp'].every(c => m0.detail.criteria[c].status === 'flagged'));
check('diastolic 85 alone flags BP', m0.detail.criteria.bp.by === 'value');
check('HDL exactly 40 in men is clear', m0.detail.criteria.hdl.status === 'clear');
check('k ≥ 3 → clinician review', m0.detail.review === true && m0.action.id === 'clinician-review');
const m1 = MET({ waistCm: null, bp: {} });
check('waist and BP unknown → "3 of 5 checked · 1 flagged", no clearance', m1.detail.label === '3 of 5 checked · 1 flagged' && m1.status === 'partial');
check('treated hypertension with normal readings flags BP once, readings kept', (r => r.detail.criteria.bp.status === 'flagged' && r.detail.criteria.bp.by === 'treatment')(MET({ bp: { sys: 118, dia: 76, setting: 'clinic' }, treat: { tg: false, hdl: false, bp: true, glucose: false } })));
check('unknown treatment on a subthreshold value → unknown', MET({ treat: {} }).detail.criteria.hdl.status === 'unknown');
check('mmol/L thresholds: TG 1.7 flags, 1.69 clear', MET({ tg: { value: 1.7, unit: 'mmol/L' } }).detail.criteria.tg.status === 'flagged' && MET({ tg: { value: 1.69, unit: 'mmol/L' } }).detail.criteria.tg.status === 'clear');
check('non-fasting glucose → unknown', MET({ glucose: { value: 120, unit: 'mg/dL', fasting: false } }).detail.criteria.glucose.status === 'unknown');
check('home BP without protocol → unknown', MET({ bp: { sys: 120, dia: 70, setting: 'home' } }).detail.criteria.bp.status === 'unknown');
check('normal systolic alone cannot clear missing diastolic', MET({ bp: { sys: 120, setting: 'clinic' } }).detail.criteria.bp.status === 'unknown');
check('region unknown → waist unknown', MET({ region: null }).detail.criteria.waist.status === 'unknown');
check('Middle East male 93 cm clear, 94 flagged', MET({ region: 'middle-east', waistCm: 93 }).detail.criteria.waist.status === 'clear' && MET({ region: 'middle-east', waistCm: 94 }).detail.criteria.waist.status === 'flagged');
check('pregnancy → aggregate withheld, findings kept', (r => r.status === 'ineligible' && !!r.detail.criteria)(MET({ pregnant: true })));
check('under 18 → ineligible', MET({ age: 17 }).status === 'ineligible');
check('no inputs → "Add your results"', L.metabolicHealth({ sex: 'male', age: 40 }).action.id === 'add-results');
// All 243 flagged/clear/unknown combinations through the counter.
let combosOk = true, combos = 0;
const S3 = ['flagged', 'clear', 'unknown'];
for (let i = 0; i < 243; i++) {
  const st = L.MET_CRITERIA.map((_, j) => S3[Math.floor(i / 3 ** j) % 3]);
  const o = { sex: 'female', age: 40, region: 'south-asian', treat: {} };
  const want = (c, s, flagV, clearV) => (s === 'flagged' ? flagV : s === 'clear' ? clearV : null);
  o.waistCm = want('waist', st[0], 85, 75);
  const tg = want('tg', st[1], 200, 100); if (tg !== null) o.tg = { value: tg, unit: 'mg/dL' }; o.treat.tg = st[1] === 'unknown' ? undefined : false;
  const hd = want('hdl', st[2], 40, 60); if (hd !== null) o.hdl = { value: hd, unit: 'mg/dL' }; o.treat.hdl = st[2] === 'unknown' ? undefined : false;
  if (st[3] !== 'unknown') o.bp = st[3] === 'flagged' ? { sys: 140, dia: 80, setting: 'clinic' } : { sys: 110, dia: 70, setting: 'clinic' }; o.treat.bp = st[3] === 'unknown' ? undefined : false;
  const gl = want('glucose', st[4], 110, 90); if (gl !== null) o.glucose = { value: gl, unit: 'mg/dL', fasting: true }; o.treat.glucose = st[4] === 'unknown' ? undefined : false;
  const r = L.metabolicHealth(o), k = st.filter(s => s === 'flagged').length, n = st.filter(s => s !== 'unknown').length;
  const got = L.MET_CRITERIA.map(c => r.detail.criteria[c].status);
  const ok = got.join() === st.join() && (n === 0 ? r.value === null : r.value === k && r.detail.n === n) && (k >= 3) === !!r.detail.review && !(n < 5 && r.status === 'ready');
  if (!ok) { combosOk = false; console.log('combo', st.join(), got.join(), r.value, r.detail.n); break; }
  combos++;
}
check('all 243 combinations: 0 ≤ k ≤ n ≤ 5, review at k ≥ 3, no "ready" with gaps', combosOk && combos === 243, combos);

/* ---------- C. Recovery Health ---------- */
let all = true;
for (let a = 1; a <= 7; a++) for (let b = 1; b <= 7; b++) for (let c = 1; c <= 7; c++) for (let d = 1; d <= 7; d++) {
  const r = { sleepQ: a, fatigue: b, stress: c, soreness: d };
  if (!close(L.dayScore(r), 100 * (28 - (a + b + c + d)) / 24, 1e-9)) all = false;
}
check('all 2,401 answer sets: day score = 100 × (28 − sum) / 24', all);
check('four 1s → 100, four 7s → 0', L.dayScore({ sleepQ: 1, fatigue: 1, stress: 1, soreness: 1 }) === 100 && L.dayScore({ sleepQ: 7, fatigue: 7, stress: 7, soreness: 7 }) === 0);
check('one step worse lowers the day by 100/24', close(L.dayScore({ sleepQ: 2, fatigue: 1, stress: 1, soreness: 1 }), 100 - 100 / 24, 1e-9));
const day = (w, ans, extra = {}) => ({ at: Date.parse(`${w}T03:00:00Z`), wake: w, sleepQ: ans[0], fatigue: ans[1], stress: ans[2], soreness: ans[3], ...extra });
const wk = [day('2026-12-18', [2, 3, 4, 3]), day('2026-12-19', [2, 3, 4, 3]), day('2026-12-20', [2, 3, 4, 3])];
const r3 = L.recoveryHealth(wk, { today: '2026-12-21' });
check('three days of [2,3,4,3] → 67, rounded once', r3.value === 67 && close(r3.detail.unrounded, 100 * 16 / 24, 1e-9), r3.value);
const tap = w => ({ ...day(w, [3, 3, 3, 3]), est: true, source: 'one-tap', feel: 'ok' });
check('two days plus five one-taps → no weekly number', L.recoveryHealth([wk[0], wk[1], tap('2026-12-15'), tap('2026-12-16'), tap('2026-12-17'), tap('2026-12-20'), tap('2026-12-21')], { today: '2026-12-21' }).value === null);
check('a one-tap then a detailed check-in the same day counts once', L.recoveryHealth([wk[0], wk[1], tap('2026-12-20'), day('2026-12-20', [1, 1, 1, 1])], { today: '2026-12-21' }).coverage.have === 3);
check('three answers on one day cannot unlock a week', L.recoveryHealth([day('2026-12-21', [1, 1, 1, 1]), day('2026-12-21', [2, 2, 2, 2]), day('2026-12-21', [3, 3, 3, 3])], { today: '2026-12-21' }).value === null);
check('a skipped question makes the day incomplete', L.recoveryHealth([...wk.slice(0, 2), { ...wk[2], stress: null }], { today: '2026-12-21' }).value === null);
check('future and older-than-7-days answers do not count', L.recoveryHealth([...wk.slice(0, 2), day('2026-12-22', [1, 1, 1, 1]), day('2026-12-14', [1, 1, 1, 1])], { today: '2026-12-21' }).value === null);
check('a deleted answer stops counting', L.recoveryHealth([...wk.slice(0, 2), { ...wk[2], deleted: true }], { today: '2026-12-21' }).value === null);
check('bands: 75 well, 50 mixed, 49 attention', [[1, 'Feeling well'], [4, 'Mixed week'], [5, 'Recovery needs attention']].every(([v, b]) => L.recoveryHealth([day('2026-12-19', [v, v, v, v]), day('2026-12-20', [v, v, v, v]), day('2026-12-21', [v, v, v, v])], { today: '2026-12-21' }).detail.band === b));

/* ---------- Compared with your usual week (QK decision 22 Dec 2026) ---------- */
{
  const wk = (end, a) => [0, 1, 2].map(k => day(addD(end, -k), a));
  const addD = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  const base = [...wk('2026-12-14', [3, 3, 3, 3]), ...wk('2026-12-07', [3, 3, 3, 3])];
  check('one earlier week → still learning your usual', L.recoveryVsUsual([...wk('2026-12-14', [3, 3, 3, 3]), ...wk('2026-12-21', [3, 3, 3, 3])], { today: '2026-12-21' }).id === 'learning');
  check('same as earlier weeks → about your usual', L.recoveryVsUsual([...base, ...wk('2026-12-21', [3, 3, 3, 3])], { today: '2026-12-21' }).id === 'about');
  check('better by 5+ points → better than usual', L.recoveryVsUsual([...base, ...wk('2026-12-21', [2, 2, 3, 3])], { today: '2026-12-21' }).id === 'higher');
  check('worse by 5+ points → lower than usual', L.recoveryVsUsual([...base, ...wk('2026-12-21', [4, 4, 3, 3])], { today: '2026-12-21' }).id === 'lower');
  check('no weekly number → no comparison', L.recoveryVsUsual(base, { today: '2026-12-21' }) === null);
}

/* ---------- Decision ---------- */
const readyBio = { status: 'ready', value: 39 };
check('urgent first, reassurance suppressed', L.nextAction({ bio: readyBio, safety: { urgent: true } }).suppressReassurance === true);
check('exertional symptom interrupts', L.nextAction({ rec: r3, safety: { exertionalSymptom: true } }).id === 'urgent');
check('k ≥ 3 → clinician review is the one action', L.nextAction({ bio: readyBio, met: m0, rec: r3 }).id === 'clinician-review');

/* ---------- Regressions found by the 21 Dec 2026 simulation (tools/lg-sim.mjs) ---------- */
{
  const { lgModel } = await import('../js/lg-model.js');
  const draw = 'sim1', base = Object.values(entries).map(e => ({ ...e, draw, drawConfirmed: true }));
  const S = { profile: { sex: 'male' }, lg: { drawAge: { [draw]: 50 } }, longevity: { bloods: [...base, { id: 'k', value: 7.2, unit: 'mmol/L', si: 7.2, at: NOW, draw, drawConfirmed: true }] }, readiness: [] };
  const m = lgModel(S, { now: NOW + 864e5, tz: 'Asia/Karachi' });
  check('urgent potassium in the same draw withholds Biological Age', m.bio.status === 'urgent-hold' && m.bio.value === null && m.next.id === 'urgent' && m.next.suppressReassurance === true, m.bio.status);
  const S2 = { profile: { sex: 'male' }, lg: { drawAge: { [draw]: 50 } }, longevity: { bloods: base }, readiness: [] };
  check('same panel without the urgent result is ready', lgModel(S2, { now: NOW + 864e5, tz: 'Asia/Karachi' }).bio.detail?.rounded === 46);
  const lip = { profile: { sex: 'male' }, lg: {}, longevity: { bloods: [{ id: 'tg', value: 150, unit: 'mg/dL', si: 1.69, at: NOW, draw, drawConfirmed: true }] }, readiness: [] };
  check('a cholesterol-only draw is "no blood results yet", not "0 of 9"', lgModel(lip, { now: NOW + 864e5 }).bio.status === 'no-data');
}
{
  const w = [day('2026-12-19', [3, 5, 2, 6]), day('2026-12-20', [2, 2, 2, 2]), day('2026-12-21', [7, 1, 4, 3])];
  check('a week averaging exactly 62.5 rounds to 63 every time', L.recoveryHealth(w, { today: '2026-12-21' }).value === 63);
}
console.log(`lg-core: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
