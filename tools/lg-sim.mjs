// QK Longevity simulation (21 Dec 2026, QK Longevity master brief §12 D). Deterministic synthetic scenarios run end to
// end through js/lg-model.js (the same function the screen uses). Each scenario carries its own EXPECTED outcome, built
// here from the scenario's design and the published formulas, never read back from the code under test. Synthetic only:
// this proves the software behaves as specified on these inputs. It says nothing about real users, accuracy or retention.
// Usage: TZ=Asia/Karachi node tools/lg-sim.mjs [--n 100000] [--seed 20261221] [--out docs/review/longevity-2026-12-21/sim-results.json]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { lgModel } from '../js/lg-model.js';
import * as L from '../js/lg-core.js';
import { marker, toSI } from '../js/bloods.js';
import { recoveryScore } from '../js/scores.js'; // the live weekly Recovery score (22 Dec 2026: same rule as Recovery Health)

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('--n', 100000), SEED = +arg('--seed', 20261221), OUT = arg('--out', 'docs/review/longevity-2026-12-21/sim-results.json');
let s = SEED >>> 0; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const pick = a => a[Math.floor(rnd() * a.length)], between = (a, b) => a + rnd() * (b - a), int = (a, b) => Math.floor(between(a, b + 1));
const TODAY = '2026-12-21', NOW = Date.parse(`${TODAY}T09:00:00+05:00`), TZ = 'Asia/Karachi';
const dayAt = (iso, h = 8) => Date.parse(`${iso}T${String(h).padStart(2, '0')}:00:00+05:00`);
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

// Independent references (written separately from js/lg-core.js).
function twoStage(x, age) {
  const xb = -19.907 - 0.0336 * x.albumin + 0.0095 * x.creat + 0.1953 * x.glucose + 0.0954 * Math.log(x.crp / 10) - 0.0120 * x.lymphpct
    + 0.0268 * x.mcv + 0.3306 * x.rdw + 0.00188 * x.alp + 0.0554 * x.wbc + 0.0804 * age;
  return 141.50 + Math.log(-0.00553 * Math.log(1 - (1 - Math.exp(-1.51714 * Math.exp(xb) / 0.0076927)))) / 0.09165;
}
const EQ = { male: [105.91, 0.334, 0.402, 0.144, 3.102], female: [78.0, 0.297, 0.27, 0.11, 2.674] };
const fitRef = ({ sex, age, waist, rhr, pa }) => EQ[sex][0] - EQ[sex][1] * age - EQ[sex][2] * waist - EQ[sex][3] * rhr + EQ[sex][4] * pa;

/* --------------------------------------------------------------- scenario builder --------------------------------------------------------------- */
const BIO_KINDS = ['none', 'complete', 'complete', 'complete', 'eight', 'few', 'censored', 'unconfirmed', 'two-same-day', 'conflict-dup', 'urgent', 'age-out', 'unit-mismatch', 'crp-zero', 'older-complete-newer-partial'];
const REC_KINDS = ['none', 'full', 'full', 'two-plus-taps', 'same-day-triple', 'skipped-q', 'old-only', 'mixed'];
const FIT_KINDS = ['none', 'complete', 'complete', 'watch-pulse', 'unknown-activity', 'missing-waist'];
const MET_KINDS = ['none', 'labs-only', 'full', 'full', 'treated-bp', 'stale-waist', 'non-fasting'];
function panel(age) {
  // Values in report units with their SI conversion done by bloods.toSI (the app's own entry path).
  return { albumin: [between(36, 50), 'g/L'], creat: [between(50, 115), 'µmol/L'], glucose: [between(4.2, 6.8), 'mmol/L'], crp: [between(0.2, 9), 'mg/L'],
    lymphpct: [between(18, 45), '%'], mcv: [between(80, 99), 'fL'], rdw: [between(11.6, 15.5), '%'], alp: [between(40, 120), 'U/L'], wbc: [between(3.8, 10.5), '×10⁹/L'] };
}
function entries(p, at, draw, confirmed = true) {
  return Object.entries(p).map(([id, [value, unit]]) => ({ id, value: +value.toFixed(3), unit, si: toSI(marker(id), unit, +value.toFixed(3)), at, ...(draw ? { draw, drawConfirmed: confirmed } : {}) }));
}
function scenario(i, edge) {
  const sex = edge ? pick(['female', 'male']) : rnd() < 0.7 ? 'female' : 'male';
  const age = edge ? pick([19, 20, 21, 45, 84, 85, 91, int(20, 84)]) : int(20, 84);
  const S = { profile: { sex, age }, lg: { drawAge: {} }, longevity: { bloods: [] }, readiness: [] }, exp = { bio: {}, rec: {}, fit: {}, met: {}, safety: {} };
  const bk = edge ? BIO_KINDS[i % BIO_KINDS.length] : pick(BIO_KINDS);
  const date = addDays(TODAY, -int(1, 200)), at = dayAt(date), draw = `d${i}`;
  const p = panel(age); let usedAge = age;
  exp.bio.kind = bk;
  if (bk === 'none') exp.bio.status = 'no-data'; // lipids alone (metabolic) never make a Biological Age panel
  else if (bk === 'complete' || bk === 'age-out') {
    usedAge = bk === 'age-out' ? pick([19, 85, 90]) : Math.min(84, Math.max(20, age));
    S.longevity.bloods.push(...entries(p, at, draw)); S.lg.drawAge[draw] = usedAge;
    exp.bio.status = bk === 'age-out' ? 'ineligible' : 'ready';
    if (exp.bio.status === 'ready') exp.bio.value = twoStage(Object.fromEntries(Object.entries(p).map(([k, [v, u]]) => [k, toSI(marker(k), u, +v.toFixed(3))])), usedAge);
    exp.bio.draw = draw;
  } else if (bk === 'eight' || bk === 'few') {
    const keep = Object.keys(p).sort(() => rnd() - 0.5).slice(0, bk === 'eight' ? 8 : int(1, 5));
    S.longevity.bloods.push(...entries(Object.fromEntries(keep.map(k => [k, p[k]])), at, draw)); S.lg.drawAge[draw] = age;
    exp.bio.status = 'partial'; exp.bio.have = keep.length;
  } else if (bk === 'censored') { const e = entries(p, at, draw); e[3].q = '<'; S.longevity.bloods.push(...e); S.lg.drawAge[draw] = age; exp.bio.status = 'needs-confirmation'; }
  else if (bk === 'unconfirmed') { S.longevity.bloods.push(...entries(p, at, null)); exp.bio.status = 'needs-confirmation'; }
  else if (bk === 'two-same-day') {
    const p2 = panel(age); S.longevity.bloods.push(...entries(p, at, draw), ...entries(p2, at + 3600e3, draw + 'b')); S.lg.drawAge[draw] = age; S.lg.drawAge[draw + 'b'] = age;
    exp.bio.status = age >= 20 && age <= 84 ? 'ready' : 'ineligible'; exp.bio.twoDraws = [draw, draw + 'b'];
    exp.bio.candidates = [p, p2].map(q => twoStage(Object.fromEntries(Object.entries(q).map(([k, [v, u]]) => [k, toSI(marker(k), u, +v.toFixed(3))])), age));
  } else if (bk === 'conflict-dup') { const e = entries(p, at, draw); S.longevity.bloods.push(...e, { ...e[5], si: e[5].si + 5, value: e[5].value + 5 }); S.lg.drawAge[draw] = age; exp.bio.status = 'conflict'; }
  else if (bk === 'urgent') { const e = entries(p, at, draw); S.longevity.bloods.push(...e, { id: 'k', value: 7.2, unit: 'mmol/L', si: 7.2, at, draw, drawConfirmed: true }); S.lg.drawAge[draw] = age; exp.bio.urgentMarker = true; }
  else if (bk === 'unit-mismatch') { const e = entries(p, at, draw); e[0].si = e[0].value / 10; S.longevity.bloods.push(...e); S.lg.drawAge[draw] = age; exp.bio.status = 'needs-confirmation'; }
  else if (bk === 'crp-zero') { const e = entries(p, at, draw); const c = e.find(x => x.id === 'crp'); c.si = 0; c.value = 0; S.longevity.bloods.push(...e); S.lg.drawAge[draw] = age; exp.bio.status = 'needs-confirmation'; }
  else if (bk === 'older-complete-newer-partial') {
    const old = addDays(date, -60); S.longevity.bloods.push(...entries(p, dayAt(old), draw + 'o')); S.lg.drawAge[draw + 'o'] = age;
    S.longevity.bloods.push(...entries({ glucose: p.glucose, crp: p.crp }, at, draw)); S.lg.drawAge[draw] = age;
    exp.bio.status = 'partial'; if (age >= 20 && age <= 84) exp.bio.historyHas = draw + 'o';
  }
  // Recovery.
  const rk = edge ? REC_KINDS[i % REC_KINDS.length] : pick(REC_KINDS), ans = () => [int(1, 7), int(1, 7), int(1, 7), int(1, 7)];
  const day = (w, a, extra = {}) => ({ at: dayAt(w, 7), wake: w, sleepQ: a[0], fatigue: a[1], stress: a[2], soreness: a[3], ...extra });
  const counted = [];
  if (rk === 'full' || rk === 'mixed') { const k = int(3, 7); for (let d = 0; d < k; d++) { const a = ans(); S.readiness.push(day(addDays(TODAY, -d), a)); counted.push(a); } }
  if (rk === 'mixed') for (let d = 0; d < 3; d++) S.readiness.push(day(addDays(TODAY, -d), [1, 1, 1, 1], { est: true, source: 'one-tap', at: dayAt(addDays(TODAY, -d), 6) }));
  if (rk === 'two-plus-taps') { for (let d = 0; d < 2; d++) { const a = ans(); S.readiness.push(day(addDays(TODAY, -d), a)); } for (let d = 2; d < 7; d++) S.readiness.push(day(addDays(TODAY, -d), [2, 2, 2, 2], { est: true, source: 'one-tap' })); }
  if (rk === 'same-day-triple') for (let k = 0; k < 3; k++) S.readiness.push({ ...day(TODAY, ans()), at: dayAt(TODAY, 6 + k) });
  if (rk === 'skipped-q') for (let d = 0; d < 3; d++) S.readiness.push(day(addDays(TODAY, -d), [2, null, 3, 4]));
  if (rk === 'old-only') for (let d = 8; d < 12; d++) S.readiness.push(day(addDays(TODAY, -d), ans()));
  exp.rec.kind = rk; exp.rec.ready = counted.length >= 3;
  // Exact rational mean of whole-number sums, half rounds up (same rule as the brief's worked example).
  if (exp.rec.ready) { const T = counted.reduce((t, a) => t + a.reduce((x, y) => x + y, 0), 0), n = counted.length; exp.rec.value = Math.round(100 * (28 * n - T) / (24 * n)); }
  // Fitness.
  const fk = edge ? FIT_KINDS[i % FIT_KINDS.length] : pick(FIT_KINDS);
  const waist = +between(62, 118).toFixed(1), rhr = int(48, 92), act = rnd() < 0.5 ? { modDays: 5, modMinPerDay: 35, vigDays: 0, vigMinPerDay: 0 } : { modDays: 1, modMinPerDay: 20, vigDays: 1, vigMinPerDay: 20 };
  if (fk !== 'none') S.lg.fit = { age, waistCm: fk === 'missing-waist' ? null : waist, rhr, rhrProtocol: fk === 'watch-pulse' ? 'watch' : 'seated-rest', activity: fk === 'unknown-activity' ? { unknown: true } : act, date: TODAY };
  exp.fit.kind = fk; exp.fit.ready = fk === 'complete' && age >= 20;
  if (exp.fit.ready) exp.fit.value = fitRef({ sex, age, waist, rhr, pa: act.modDays === 5 ? 1 : 0 });
  // Metabolic.
  const mk = edge ? MET_KINDS[i % MET_KINDS.length] : pick(MET_KINDS);
  const region = pick(['south-asian', 'middle-east', null]);
  if (mk !== 'none' && mk !== 'labs-only') S.lg.metab = { region, waistCm: waist, waistDate: mk === 'stale-waist' ? addDays(date, -90) : date,
    bp: { sys: int(105, 150), dia: int(65, 95), setting: 'clinic', date }, treat: { tg: false, hdl: false, bp: mk === 'treated-bp', glucose: false } };
  if (mk !== 'none') { const tgv = +between(70, 260).toFixed(0), hdv = +between(30, 75).toFixed(0);
    S.longevity.bloods.push({ id: 'tg', value: tgv, unit: 'mg/dL', si: toSI(marker('tg'), 'mg/dL', tgv), at, draw: S.longevity.bloods.find(e => e.draw)?.draw || draw, drawConfirmed: true },
      { id: 'hdl', value: hdv, unit: 'mg/dL', si: toSI(marker('hdl'), 'mg/dL', hdv), at, draw: S.longevity.bloods.find(e => e.draw)?.draw || draw, drawConfirmed: true }); }
  exp.met.kind = mk;
  // Safety context.
  if (rnd() < (edge ? 0.2 : 0.02)) { S.lg.urgentSymptom = true; exp.safety.urgent = true; }
  if (rnd() < (edge ? 0.1 : 0.01)) { S.profile.pregnant = true; exp.pregnant = true; }
  if (rnd() < (edge ? 0.15 : 0.03)) { const k = pick(['bio', 'fit', 'metab', 'recov']); S.lg.hidden = { [k]: true }; exp.hidden = k; }
  return { S, exp, sex };
}

/* ------------------------------------------------------------------ invariants ------------------------------------------------------------------ */
const fail = {}, count = {}, examples = {};
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
function check(name, ok, ctx) { bump(count, name); if (!ok) { bump(fail, name); if (!examples[name]) examples[name] = ctx; } }
function verify(i, sc) {
  const { S, exp } = sc, m = lgModel(S, { now: NOW, tz: TZ });
  const ctx = () => ({ i, bio: exp.bio.kind, rec: exp.rec.kind, fit: exp.fit.kind, met: exp.met.kind, got: { bio: [m.bio.status, m.bio.reason, m.bio.value], rec: [m.rec.status, m.rec.value], next: m.next.id } });
  // Hidden: no value, no history leak.
  if (exp.hidden === 'bio') check('hidden bio shows nothing', m.bio.value == null && m.bioHistory.length === 0, ctx());
  if (exp.hidden === 'recov') check('hidden recovery shows nothing', m.rec.value == null, ctx());
  if (exp.hidden === 'fit') check('hidden fitness shows nothing', m.fit.value == null, ctx());
  if (exp.hidden === 'metab') check('hidden metabolic shows nothing', m.met.value == null, ctx());
  // Biological Age: no false grants, exact when granted, never mixed.
  if (exp.hidden !== 'bio') {
    if (m.bio.value != null) {
      check('bio value only when ready', m.bio.status === 'ready', ctx());
      check('bio value only with 9 markers', m.bio.coverage?.have === 9, ctx());
      const ids = new Set((m.bio.sources || []).map(x => x.draw)); check('bio inputs all from one draw', ids.size === 1, ctx());
      check('bio age at draw 20–84', m.bio.detail.ageAtDraw >= 20 && m.bio.detail.ageAtDraw <= 84, ctx());
    }
    if (exp.bio.urgentMarker) check('urgent result withholds Biological Age', m.bio.value == null && m.bio.status === 'urgent-hold', ctx());
    else if (exp.bio.kind === 'two-same-day') {
      check('two draws on one day stay separate', m.cols.filter(c => c.drawId).length >= 2, ctx());
      if (m.bio.status === 'ready') check('same-day draws: value equals one panel exactly', exp.bio.candidates.some(v => Math.abs(v - m.bio.value) < 1e-6), ctx());
    } else if (exp.bio.status) {
      check('bio status as designed', m.bio.status === exp.bio.status, ctx());
      if (exp.bio.status === 'ready') check('bio within 1e-6 of independent reference', Math.abs(m.bio.value - exp.bio.value) < 1e-6, { ...ctx(), want: exp.bio.value });
      if (exp.bio.status === 'partial') check('missing marker is never zero (no value)', m.bio.value == null, ctx());
      if (exp.bio.have) check('partial names the right count', m.bio.coverage.have === exp.bio.have, ctx());
      if (exp.bio.historyHas) check('older complete panel is history, not current', m.bio.value == null && m.bioHistory.length === 1, ctx());
    }
  }
  // Recovery.
  if (exp.hidden !== 'recov') {
    check('recovery ready only with 3+ complete answered days', (m.rec.status === 'ready') === exp.rec.ready, ctx());
    if (exp.rec.ready) check('recovery equals independent weekly mean, rounded once', m.rec.value === exp.rec.value, { ...ctx(), want: exp.rec.value });
    if (m.rec.value != null) check('recovery within 0–100', m.rec.value >= 0 && m.rec.value <= 100, ctx());
  }
  // Fitness.
  if (exp.hidden !== 'fit') {
    const fitReady = exp.fit.ready && !exp.pregnant;
    check('fitness ready only with full seated inputs', (m.fit.status === 'ready') === fitReady, ctx());
    if (fitReady) check('fitness equals HUNT equation', Math.abs(m.fit.value - exp.fit.value) < 1e-9, { ...ctx(), want: exp.fit.value, gotv: m.fit.value });
  }
  // Metabolic.
  if (exp.hidden !== 'metab' && m.met.detail?.criteria && m.met.status !== 'ineligible') {
    const st = L.MET_CRITERIA.map(c => m.met.detail.criteria[c].status), k = st.filter(x => x === 'flagged').length, n = st.filter(x => x !== 'unknown').length;
    check('metabolic 0 ≤ k ≤ n ≤ 5', m.met.detail.k === k && m.met.detail.n === n && k <= n && n <= 5, ctx());
    check('metabolic review exactly when k ≥ 3', !!m.met.detail.review === (k >= 3), ctx());
    check('metabolic never "ready" with a gap', !(n < 5 && m.met.status === 'ready'), ctx());
    check('metabolic has no percentage', !/%/.test(m.met.detail.label || ''), ctx());
    if (exp.met.kind === 'stale-waist') check('waist older than 30 days is not used', m.met.detail.criteria.waist.status === 'unknown', ctx());
    if (exp.met.kind === 'treated-bp') check('treated BP is flagged by treatment', m.met.detail.criteria.bp.status === 'flagged', ctx());
  }
  if (exp.pregnant) check('pregnancy withholds metabolic aggregate', m.met.value == null, ctx());
  // Decision: safety first.
  // 22 Dec 2026 (QK one-phone brief §3: an urgent result is urgent everywhere): a scenario built with an urgent potassium
  // must come out urgent even when the person has hidden the Biological Age tile. Hiding a tile hides the number, never
  // the warning. Before, the expectation here followed the tile's own status, so a hidden tile was expected to stay quiet.
  const urgent = exp.safety.urgent || exp.bio.urgentMarker === true || m.bio.status === 'urgent-hold';
  if (urgent) check('urgent context comes first and suppresses reassurance', m.next.id === 'urgent' && m.next.suppressReassurance === true, ctx());
  else check('one action, never urgent without cause', m.next.id !== 'urgent', ctx());
  check('exactly one next action', typeof m.next.id === 'string' && !Array.isArray(m.next), ctx());
  // Privacy: the model output carries no DNA/specialist content and no free text from the person.
  const json = JSON.stringify(m); check('no specialist or DNA data in results', !/epigenetic|telomere|dunedin|genotype/i.test(json), ctx());
  return m;
}

/* -------------------------------------------------------------------- run -------------------------------------------------------------------- */
const t0 = Date.now(), dist = { bio: {}, rec: {}, fit: {}, met: {}, next: {}, sex: {} };
// Shadow mode (brief §7): Recovery Health v1 next to the live weekly recovery score. Nothing shown to clients changes.
const shadow = { both: 0, legacyOnly: 0, v1Only: 0, neither: 0, absDiff: 0, maxDiff: 0, bandAgree: 0 };
const bandOf = v => (v >= 75 ? 'top' : v >= 50 ? 'mid' : 'low');
function shadowCompare(S, m) {
  if (S.lg?.hidden?.recov) return;
  const legacy = recoveryScore(S, NOW).score, v1 = m.rec.status === 'ready' ? m.rec.value : null;
  check('live Recovery score equals Recovery Health (QK decision 22 Dec 2026)', legacy === v1, { legacy, v1, kind: S.__recKind });
  if (legacy != null && v1 != null) { shadow.both++; const d = Math.abs(legacy - v1); shadow.absDiff += d; shadow.maxDiff = Math.max(shadow.maxDiff, d); if (bandOf(legacy) === bandOf(v1)) shadow.bandAgree++; }
  else if (legacy != null) shadow.legacyOnly++; else if (v1 != null) shadow.v1Only++; else shadow.neither++;
}
for (let i = 0; i < N; i++) { const sc = scenario(i, false), m = verify(i, sc); shadowCompare(sc.S, m); bump(dist.bio, m.bio.status); bump(dist.rec, m.rec.status); bump(dist.fit, m.fit.status); bump(dist.met, m.met.status); bump(dist.next, m.next.id); bump(dist.sex, sc.sex); }
const EDGE = 4000; for (let i = 0; i < EDGE; i++) verify(N + i, scenario(i, true));
// Longitudinal subset: 1,000 people followed over days 1, 7, 30, 90, 365 with two draws a year apart.
let longOk = 0, longN = 0;
for (let p = 0; p < 1000; p++) {
  const sex = rnd() < 0.7 ? 'female' : 'male', age0 = int(25, 70), p1 = panel(age0), p2 = panel(age0 + 1);
  const d1 = '2025-12-21', d2 = '2026-12-18';
  const S = { profile: { sex }, lg: { drawAge: { a: age0, b: age0 + 1 } }, longevity: { bloods: entries(p1, dayAt(d1), 'a') }, readiness: [] };
  for (const off of [1, 7, 30, 90, 365]) {
    const today = addDays(d1, off); if (off === 365) S.longevity.bloods.push(...entries(p2, dayAt(d2), 'b'));
    const m = lgModel(S, { now: dayAt(today, 12), tz: TZ }); longN++;
    const ok = off < 365 ? m.bio.status === 'ready' && m.bio.sampleDate === d1 && m.bioHistory.length === 1
      : m.bio.status === 'ready' && m.bio.sampleDate === d2 && m.bioHistory.length === 2 && m.bioHistory[0].date === d1 && m.bioHistory[1].ageAtDraw === age0 + 1;
    check('longitudinal: newest draw is current, earlier is history', ok, { p, off, got: [m.bio.status, m.bio.sampleDate, m.bioHistory.map(h => h.date)] }); if (ok) longOk++;
  }
}
/* ------------------------------------------- blood-report safety regressions (22 Dec 2026) -------------------------------------------- */
// QK one-phone brief §3 and §8: the regression cases run inside this simulation, on random people and values, through
// the same lgModel the screens use plus the reader (js/bloodread.js) and the record rules (js/bloods.js). Expected
// outcomes are stated here from the brief, not read back from the code. Urgent levels are whatever js/bloods.js already
// defines with its sources: a potassium of 7.2 mmol/L is the brief's own case and no threshold is added here.
let regN = 0;
{
  const mk = (id, v, at, x = {}) => { const m = marker(id), unit = x.unit || m.units[0]; return { id, unit, value: v, si: toSI(m, unit, v), at, via: 'report', confirmed: true, ...x }; };
  const R = Math.max(1000, Math.round(N / 10));
  for (let i = 0; i < R; i++) {
    regN++;
    const sex = rnd() < 0.5 ? 'female' : 'male', day = addDays(TODAY, -int(1, 40)), at = dayAt(day), ctx = extra => ({ i, sex, day, ...extra });
    const run = bloods => lgModel({ profile: { sex }, lg: {}, longevity: { bloods }, readiness: [] }, { now: NOW, tz: TZ });
    // 1. An isolated, confirmed potassium of 7.2 with no age panel, hidden tiles or not, is urgent and comes first.
    { const k = mk('k', 7.2, at, { draw: 'k1' }), hide = rnd() < 0.5 ? { bio: true, metab: true, fit: true, recov: true } : {};
      const m = lgModel({ profile: { sex }, lg: { hidden: hide }, longevity: { bloods: [k] }, readiness: [] }, { now: NOW, tz: TZ });
      check('regression: isolated potassium 7.2 is urgent with no age panel', m.alerts.some(a => a.kind === 'urgent' && a.entry.id === 'k') && m.next.id === 'urgent' && m.next.suppressReassurance === true, ctx({ next: m.next.id, alerts: m.alerts.length }));
      const buried = lgModel({ profile: { sex }, lg: { hidden: hide }, longevity: { bloods: [k, mk('glucose', 4.6, at, { draw: 'k1' }), mk('glucose', 6.5, at, { draw: 'k1' })] }, readiness: [] }, { now: NOW, tz: TZ });
      check('regression: an unresolved conflict never buries the urgent result', buried.next.id === 'urgent' && buried.unresolved.length === 1, ctx({ next: buried.next.id }));
      const un = run([{ ...k, confirmed: false }]);
      check('regression: an unconfirmed serious reading asks for verification, never shown as confirmed', un.alerts.some(a => a.kind === 'verify') && !un.alerts.some(a => a.kind === 'urgent') && un.next.id === 'verify-result', ctx({ next: un.next.id, kinds: un.alerts.map(a => a.kind) })); }
    // 2. Fasting glucose 4.6 and 6.5 in one specimen: the same unresolved state in either order, calculations withheld.
    { const p = panel(40), rest = entries(p, at, 'g1').filter(e => e.id !== 'glucose'), a = mk('glucose', 4.6, at, { draw: 'g1' }), b = mk('glucose', 6.5, at, { draw: 'g1' });
      const S1 = { profile: { sex }, lg: { drawAge: { g1: 40 } }, longevity: { bloods: [...rest, a, b] }, readiness: [] }, S2 = { ...S1, longevity: { bloods: [b, ...rest, a] } };
      const m1 = lgModel(S1, { now: NOW, tz: TZ }), m2 = lgModel(S2, { now: NOW, tz: TZ }), key = m => JSON.stringify([m.bio.status, m.bio.value, m.met.detail?.criteria?.glucose?.status, m.unresolved.map(u => [u.id, u.entries.map(e => e.si)]), m.next.id]);
      check('regression: conflicting glucose gives the same state in either order', key(m1) === key(m2), ctx({ a: key(m1), b: key(m2) }));
      check('regression: conflicting glucose withholds Biological Age', m1.bio.value == null && m1.bio.status !== 'ready' && m1.unresolved.length === 1, ctx({ bio: m1.bio.status }));
      check('regression: conflicting glucose is not used by Metabolic Health', m1.met.detail?.criteria?.glucose?.status !== 'flagged' && m1.met.detail?.criteria?.glucose?.status !== 'clear', ctx({ g: m1.met.detail?.criteria?.glucose })); }
    // 3. Demo, removed, superseded and unconfirmed results never reach a calculation.
    { const p = panel(45), good = entries(p, at, 'x1'), flag = pick([{ demo: true }, { deletedAt: NOW }, { superseded: NOW, supersededWhy: 'corrected' }, { confirmed: false }]);
      const withBad = run(good.map(e => ({ ...e, ...flag })));
      check('regression: demo, removed, superseded or unconfirmed results give no Biological Age', withBad.bio.value == null && withBad.bioHistory.length === 0, ctx({ flag, status: withBad.bio.status })); }
    // 4. Two draws on one date never overwrite each other.
    { const v1 = +between(5, 6).toFixed(1), v2 = +(v1 + 0.6).toFixed(1), two = run([mk('hba1c', v1, dayAt(day, 8), { draw: 'am', unit: '%' }), mk('hba1c', v2, dayAt(day, 16), { draw: 'pm', unit: '%' })]);
      check('regression: two draws on one date both survive, with no conflict', two.unresolved.length === 0, ctx({ v1, v2, unresolved: two.unresolved.length })); }
  }
}
// Reader regressions (parse level), on random values: a decimal comma, a qualifier and two dated sections.
{
  const { readSections } = await import('../js/bloodread.js');
  for (let i = 0; i < 2000; i++) {
    regN++;
    const whole = int(4, 9), dec = int(0, 9), d1 = `${String(int(1, 28)).padStart(2, '0')}-Jun-2026`, d2 = `${String(int(1, 28)).padStart(2, '0')}-Nov-2026`, v2 = +(whole + dec / 10 + 0.3).toFixed(1);
    const out = readSections([`Collection Date: ${d1}`, `HbA1c ${whole},${dec} % 4.0 - 5.6`, `Collection Date: ${d2}`, `HbA1c ${v2.toFixed(1)} % 4.0 - 5.6`, `Glucose Fasting < ${whole}.${dec} mmol/L 3.9 - 5.5`], NOW); // fixed clock: a date after "now" is rightly not accepted as a collection date
    const rows = (out.collections || []).flatMap(col => (col.rows || []).map(r => ({ ...r, date: col.date }))), a1 = rows.filter(r => r.id === 'hba1c'), g = rows.find(r => r.id === 'glucose');
    const first = a1.find(r => r.date.startsWith('2026-06')), want = whole + dec / 10;
    check('regression: HbA1c with a decimal comma reads as the decimal (never the whole number alone), and is marked to confirm', !!first && Math.abs(first.value - want) < 1e-9 && first.rawValue === `${whole},${dec}` && first.uncertain.includes('decimal-comma'), { line: `HbA1c ${whole},${dec} %`, got: first && [first.value, first.uncertain] });
    check('regression: two dated HbA1c sections both survive', a1.length === 2 && new Set(a1.map(r => r.date)).size === 2 && Math.abs(a1.find(r => r.date.startsWith('2026-11')).value - v2) < 1e-9, { n: a1.length, dates: a1.map(r => r.date) });
    check('regression: a "<" qualifier is kept', !!g && g.entry?.q === '<' && Math.abs(g.value - want) < 1e-9, { g: g && [g.value, g.entry?.q] });
  }
}
const totalChecks = Object.values(count).reduce((a, b) => a + b, 0), totalFails = Object.values(fail).reduce((a, b) => a + b, 0);
const out = { generated: new Date().toISOString(), method: 'deterministic synthetic scenarios through js/lg-model.js; expected outcomes built independently in tools/lg-sim.mjs',
  seed: SEED, scenarios: N, edgeSuite: EDGE, bloodSafetyRegressions: regN, longitudinal: { people: 1000, checkpoints: longN, ok: longOk }, women: dist.sex.female, men: dist.sex.male,
  seconds: (Date.now() - t0) / 1000, checks: totalChecks, failures: totalFails, byInvariant: Object.fromEntries(Object.keys(count).sort().map(k => [k, { checked: count[k], failed: fail[k] || 0 }])),
  examples, distribution: dist,
  recoveryShadow: { ...shadow, meanAbsDiffWhenBoth: shadow.both ? +(shadow.absDiff / shadow.both).toFixed(2) : null, bandAgreementWhenBoth: shadow.both ? +(shadow.bandAgree / shadow.both).toFixed(3) : null,
    note: 'Since 22 Dec 2026 the live weekly Recovery score uses the same rule as Recovery Health (full check-ins only, no sleep deduction), so legacyOnly and v1Only must be 0 and every pair must match.' }, limits: 'Synthetic inputs only. Shows the software follows its rules; says nothing about clinical accuracy, real users or retention.' };
mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(`lg-sim: ${N} scenarios + ${EDGE} edge + ${longN} longitudinal checkpoints + ${regN} blood-safety regression cases · ${totalChecks} checks · ${totalFails} failed · ${out.seconds}s`);
for (const [k, v] of Object.entries(out.byInvariant)) if (v.failed) console.log(`FAIL ${k}: ${v.failed}/${v.checked}`, JSON.stringify(examples[k]).slice(0, 300));
if (totalFails) process.exit(1);
