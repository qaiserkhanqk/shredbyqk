// Back-test of the energy-balance burn estimate (js/energy.js) on simulated people whose TRUE burn is known.
// 14 Dec 2026 5/5 work (food). Evidence and results: docs/research/energy-backtest-2026-12-14.md
//
// Run:  TZ=Asia/Dubai node tools/energy-backtest.mjs            (full run, prints tables)
//       TZ=Asia/Dubai node tools/energy-backtest.mjs --json     (machine-readable)
//
// WHAT IS SIMULATED (the "truth")
// A day-by-day body-weight model after Hall et al. 2011 (Lancet 378:826, PMID 21872751, the model behind the NIDDK
// Body Weight Planner): fat and lean tissue change by energy imbalance, split by the Forbes rule (Hall 2008, PMID
// 17848938: constant 10.4 kg); energy densities 39.5 MJ/kg fat, 7.6 MJ/kg lean, 17.6 MJ/kg glycogen (Hall 2008,
// checked against the paper text); expenditure falls with weight and by adaptive thermogenesis; glycogen and
// extracellular water move with carbohydrate and sodium intake, so a diet start gives the real early "water drop".
// The remaining constants (gamma, eta, beta, tau, sodium terms) are those of the paper's web appendix as we hold them
// in our notes; the appendix itself could not be re-opened on 14 Dec 2026, so they are marked NOT RE-CHECKED below.
// This is a SIMULATION: it tests the arithmetic and the handling of noise, not real people.
//
// NOISE ADDED ON TOP (each with its source or marked "our assumption")
//   - Under-reporting of food: 0, 10, 20 or 30% (OPEN study, Subar 2003 PMID 12835280: 12–20% on 24-hour recalls
//     against doubly labelled water; Burrows 2019 PMID 31920966: under-reporting is the rule and varies widely;
//     Lichtman 1992 PMID 1454084: 47% in one clinic group, an extreme).
//   - Day-to-day logging scatter 10% and occasional un-flagged partial days: our assumption.
//   - Unlogged days: none, 2 in 7 or 3–4 in 7, and NOT at random (weekends and big-eating days are skipped more).
//   - Scale noise 0.25–0.6 kg a day (our assumption) and a weekend bump (Orsama 2014 PMID 24504358 shows the weekly
//     rhythm; its size here is our assumption).
//   - Cycle-related water for half the women: up to 0.3–1.2 kg peaking at the start of the period (timing from
//     White 2011 PMID 21845193; the size in kg is our assumption).
//   - Expenditure drift: weight-related fall and adaptive thermogenesis (in the Hall model; Leibel 1995 PMID
//     7632212; Rosenbaum & Leibel 2010 PMID 20935667), plus a slow fall in daily movement during a cut for some
//     people and a new training block for others (our assumption).
//   - The formula estimate is wrong by about 11% (1 sd): resting-rate equation error 8% (Frankenfield 2005 PMID
//     15883556: Mifflin-St Jeor within 10% for most adults) and a mis-judged activity level (our assumption).
//
// PASS CRITERIA: declared in PASS below BEFORE the first run (see the doc for the first-run results, which failed
// some of them, and the fixes).
import * as E from '../js/energy.js';

const DAY = 864e5;
export const CHECKPOINTS = [14, 28, 56, 84];
/** Declared before running (14 Dec 2026). "as logged" = true burn minus the calories the person systematically leaves out. */
export const PASS = Object.freeze({
  // C1 accuracy: with honest logging, the app's figure beats the formula alone at 4, 8 and 12 weeks, and at 2 weeks is not more than 10% worse.
  c1: 'no under-reporting: MAE vs true burn < formula MAE at 4/8/12 wk; at 2 wk <= 1.10 x formula MAE',
  // C2 bias: no systematic lean (tests the 7,700 kcal/kg shortcut, gain vs loss, the early water drop).
  c2BiasMax: 75,   // |mean error| vs as-logged burn, kcal/day, at 4/8/12 wk, for each of cut / maintain / gain
  c2BiasMax2wk: 150,
  // C3 calibration: the "likely between" range is a real 90% range for the as-logged burn.
  c3Coverage: [0.85, 0.95],
  // C4 usefulness: predicting the next 14 days of weight change from the logged food beats the formula.
  c4: 'forward 14-day weight-change MAE (kg) with the estimate < with the formula, at 4 and 8 wk',
  // C5 missing days: with 3-4 of 7 days unlogged, not at random, the lean stays small.
  c5BiasMax: 100,
  // C6 against a MacroFactor-style comparator (ours, from the public description): within 10% of its MAE at 4/8/12 wk.
  c6Ratio: 1.10,
});

// ---------- random numbers (seeded, repeatable) ----------
export function rng(seed) { let a = seed >>> 0; const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = () => { let x = 0, y = 0; while (!x) x = u(); y = u(); return Math.sqrt(-2 * Math.log(x)) * Math.cos(2 * Math.PI * y); };
  return { u, n, between: (lo, hi) => lo + (hi - lo) * u(), ln: sd => Math.exp(sd * n() - sd * sd / 2) }; }

// ---------- the truth model (Hall 2011, daily steps, kcal and kg) ----------
export const HALL = Object.freeze({
  rhoF: 9440,  // 39.5 MJ/kg  (checked: Hall 2008 text)
  rhoL: 1816,  // 7.6 MJ/kg   (checked: Hall 2008 text)
  rhoG: 4206,  // 17.6 MJ/kg  (checked: Hall 2008 text)
  forbes: 10.4, // kg         (checked: Hall 2008 text)
  gammaF: 3.1, gammaL: 21.99, // kcal/kg/day (13 and 92 kJ)        NOT RE-CHECKED (web appendix)
  etaF: 179, etaL: 229,       // kcal/kg laid down (750, 960 kJ)   NOT RE-CHECKED
  betaTEF: 0.1, betaAT: 0.14, tauAT: 14, //                        NOT RE-CHECKED
  G0: 0.5, hydration: 2.7,    // kg glycogen, g water per g        NOT RE-CHECKED
  naConc: 3220, xiNa: 3000, xiCI: 4000, naBase: 4000, // mg/L, mg/L/day, mg/day, mg/day  NOT RE-CHECKED
});
const mifflin = (sex, kg, cm, age) => 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161); // Mifflin 1990, PMID 2305711

export function makePerson(R, o = {}) {
  const sex = o.sex || (R.u() < 0.5 ? 'male' : 'female'), age = Math.round(R.between(20, 58));
  const cm = sex === 'male' ? R.between(164, 188) : R.between(152, 174), bmi = R.between(21, 36), kg = bmi * (cm / 100) ** 2;
  // Body fat from BMI, age and sex (Deurenberg-style rule of thumb; only a starting point for the simulation).
  const bf = Math.min(0.5, Math.max(0.08, (1.2 * bmi + 0.23 * age - 10.8 * (sex === 'male' ? 1 : 0) - 5.4) / 100 + 0.03 * R.n()));
  const rmr = mifflin(sex, kg, cm, age) * Math.exp((o.rmrSd ?? 0.08) * R.n()), pal = R.between(1.4, 1.9);
  const palChosen = Math.max(1.2, pal + (o.palSd ?? 0.12) * R.n());
  const cyc = sex === 'female' && age < 50 && R.u() < 0.5 ? { len: Math.round(R.between(25, 32)), amp: R.between(0.3, 1.2), start: Math.floor(R.between(0, 28)), tags: R.u() < 0.5 } : null;
  return { sex, age, cm, kg0: kg, bf, rmr, pal, palChosen, cyc, scaleSd: R.between(0.25, 0.6), weekend: R.between(0, 0.4) };
}

/**
 * Simulate `days` days. sc (scenario): { plan: 'cut'|'maintain'|'gain', under, missing: 0|2|3.5, weighEvery, neatDrift, block }
 * Returns { days: [{ ee, ei, logged|null, scale|null, cycTag }], person }.
 */
export function simulate(P, sc, R, days = 100, startDow = 1) {
  const H = HALL, C = H.forbes * H.rhoL / H.rhoF;
  let F = P.kg0 * P.bf, L = P.kg0 - F, G = H.G0, ecf = 0, AT = 0;
  const EE0 = P.rmr * P.pal, EI0 = EE0, CIb = 0.5 * EI0, kG = CIb / (H.G0 * H.G0);
  const delta0 = ((1 - H.betaTEF) * P.pal - 1) * P.rmr / P.kg0;
  const K = EE0 - H.gammaF * F - H.gammaL * L - delta0 * P.kg0;
  const planF = sc.plan === 'cut' ? R.between(0.75, 0.85) : sc.plan === 'gain' ? R.between(1.08, 1.15) : R.between(0.97, 1.03);
  const drifts = sc.neatDrift !== false && sc.plan === 'cut' && R.u() < 0.3 ? R.between(0.05, 0.12) : 0; // movement falls during a cut
  const block = sc.block !== false && R.u() < 0.2 ? { from: Math.round(R.between(28, 49)), kcal: R.between(100, 200) } : null; // a new training block
  const u = sc.under || 0, out = [];
  for (let d = 0; d < days; d++) {
    const dow = (startDow + d) % 7, wkend = dow === 0 || dow === 6;
    // What they really eat: the plan, a bit more at weekends (mean kept), day-to-day scatter, an occasional big day.
    const stopped = (sc.stops || []).some(a => d >= a && d < a + 12); // off the plan and off the log: eating 15% more
    let ei = EI0 * planF * (stopped ? 1.15 : 1) * (wkend ? 1.1 : 0.96) * R.ln(0.12); const big = R.u() < 0.05; if (big) ei *= 1.4;
    const ci = 0.5 * ei * R.ln(0.2), na = H.naBase * (ei / EI0) * R.ln(0.3);
    // Glycogen settles within a day or two, so it is stepped in eighths of a day to keep the sum stable.
    let Gn = G; for (let k = 0; k < 8; k++) Gn = Math.max(0.05, Gn + (ci - kG * Gn * Gn) / H.rhoG / 8);
    const dG = Gn - G;
    AT += (H.betaAT * (ei - EI0) - AT) / H.tauAT;
    const BW = F + L + (1 + H.hydration) * (G - H.G0) + ecf;
    const delta = delta0 * (1 - drifts * Math.min(1, d / 56));
    const base = K + H.gammaF * F + H.gammaL * L + delta * BW + H.betaTEF * (ei - EI0) + AT + (block && d >= block.from ? block.kcal : 0);
    const p = C / (C + F);
    const imb = (ei - H.rhoG * dG - base) / (1 + H.etaF * (1 - p) / H.rhoF + H.etaL * p / H.rhoL);
    const dF = (1 - p) * imb / H.rhoF, dL = p * imb / H.rhoL;
    const ee = base + H.etaF * dF + H.etaL * dL;
    F += dF; L += dL; G += dG;
    for (let k = 0; k < 8; k++) ecf += ((na - H.naBase) - H.xiNa * ecf - H.xiCI * (1 - ci / CIb)) / H.naConc / 8;
    // What the scale shows next morning.
    let cycKg = 0, cycTag = false;
    if (P.cyc) { const k = ((d - P.cyc.start) % P.cyc.len + P.cyc.len) % P.cyc.len, toNext = P.cyc.len - k;
      cycKg = P.cyc.amp * (k <= 3 ? 1 - k / 4 : toNext <= 5 ? 1 - toNext / 6 : 0); cycTag = P.cyc.tags && toNext <= 5; }
    const trueKg = F + L + (1 + H.hydration) * (G - H.G0) + ecf;
    const scaleKg = trueKg + cycKg + P.scaleSd * R.n() + (dow === 0 || dow === 1 ? P.weekend : 0);
    const weighed = sc.weighEvery ? d % sc.weighEvery === 0 : true;
    // What they log.
    const pMiss = stopped ? 1 : !sc.missing ? 0 : Math.min(0.95, (sc.missing / 7) * (wkend ? 1.6 : 0.76) * (big ? 1.8 : 1));
    const partial = sc.partial !== false && R.u() < 0.05;
    const logged = R.u() < pMiss ? null : ei * (1 - u) * R.ln(0.1) * (partial ? 0.6 : 1);
    out.push({ ee, ei, logged, scale: weighed ? scaleKg : null, trueKg, cycTag, dow });
  }
  return out;
}

/** Turn a simulated history up to day d (exclusive of today's food) into the app's log and weigh-ins. */
export function appData(sim, d, t0) {
  const log = [], weights = [];
  for (let i = 0; i < d; i++) { const at = t0 + i * DAY; if (sim[i].logged != null) log.push({ at: at + 13 * 3600e3, kcal: sim[i].logged * 0.45 }, { at: at + 20 * 3600e3, kcal: sim[i].logged * 0.55 });
    // The scale reading taken on the morning of day i+1 reflects day i.
    if (sim[i].scale != null) weights.push({ at: at + DAY + 7 * 3600e3, kg: Math.round(sim[i].scale * 10) / 10, ...(sim[i].cycTag ? { cyc: true } : {}) }); }
  return { log, weights, now: t0 + d * DAY + 9 * 3600e3 };
}

// ---------- a MacroFactor-style comparator (OURS, built from the public description; not MacroFactor's code) ----------
// Public description (macrofactor.com/expenditure-v3, read 14 Dec 2026): energy balance from logged intake and trend
// weight; intake on unlogged days is estimated; updates pause above three missing days in seven; gains and losses
// are treated alike; daily updates are small. The trend-weight method and the maths are not published, so: a 20-day
// exponentially smoothed trend weight, unlogged days filled with the person's average for that kind of day, a 21-day
// balance, and a 10% daily step from yesterday's figure, starting at the formula.
export function mfStyle(sim, d, formula) {
  let trend = null, est = formula; const tr = [];
  for (let i = 0; i < d; i++) {
    if (sim[i].scale != null) trend = trend == null ? sim[i].scale : trend + 0.1 * (sim[i].scale - trend);
    tr.push(trend);
    if (i < 13 || tr[i] == null) continue;
    const from = Math.max(0, i - 20), win = sim.slice(from, i + 1), got = win.filter(x => x.logged != null);
    const last7 = sim.slice(Math.max(0, i - 6), i + 1).filter(x => x.logged == null).length;
    if (last7 > 3 || got.length < 7 || tr[from] == null) continue; // paused
    const mean = k => { const a = got.filter(k); return a.length ? a.reduce((s, x) => s + x.logged, 0) / a.length : null; };
    const wk = mean(x => x.dow !== 0 && x.dow !== 6), we = mean(x => x.dow === 0 || x.dow === 6), all = mean(() => true);
    const intake = win.reduce((s, x) => s + (x.logged ?? ((x.dow === 0 || x.dow === 6 ? we : wk) ?? all)), 0) / win.length;
    const raw = intake - (tr[i] - tr[from]) / (i - from) * 7700;
    est += 0.1 * (raw - est);
  }
  return est;
}

// ---------- scoring ----------
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const mae = a => mean(a.map(Math.abs));
export const SCENARIOS = [
  { id: 'honest-daily', label: 'Honest logging, weigh daily, nothing missing', under: 0, missing: 0, weighEvery: 1 },
  { id: 'typical', label: 'Typical: 15% left out, weigh 3× a week, 2 of 7 days unlogged', under: 0.15, missing: 2, weighEvery: 2 },
  { id: 'under-10', label: '10% under-reported, weigh daily', under: 0.10, missing: 0, weighEvery: 1 },
  { id: 'under-20', label: '20% under-reported, weigh daily', under: 0.20, missing: 0, weighEvery: 1 },
  { id: 'under-30', label: '30% under-reported, weigh daily', under: 0.30, missing: 0, weighEvery: 1 },
  { id: 'missing-heavy', label: 'Honest, but 3–4 of 7 days unlogged (not at random)', under: 0, missing: 3.5, weighEvery: 1 },
  { id: 'clean', label: 'Clean check of the arithmetic: honest, complete, no partial days', under: 0, missing: 0, weighEvery: 1, partial: false },
  { id: 'stopped', label: 'Honest, then logging stops for 12 days (days 16–27 and again 60–71) while eating changes', under: 0, missing: 0, weighEvery: 1, stops: [16, 60] },
  { id: 'weekly-weigh', label: 'Honest logging, one weigh-in a week', under: 0, missing: 0, weighEvery: 7 },
];
export const PLANS = ['cut', 'maintain', 'gain'];

/** Run one scenario for n people per plan. est: the estimator under test (defaults to the app's). */
export function runScenario(sc, { n = 300, seed = 20261214, est = E.estimateExpenditure, horizon = 14 } = {}) {
  const rows = [];
  const t0 = Date.parse('2026-03-02T00:00'); // a Monday
  let s = seed;
  for (const plan of PLANS) for (let i = 0; i < n; i++) {
    const R = rng(s++), P = makePerson(R), sim = simulate(P, { ...sc, plan }, R, 100, 1);
    for (const d of CHECKPOINTS) {
      const { log, weights, now } = appData(sim, d, t0);
      const lastKg = [...weights].reverse()[0]?.kg ?? P.kg0;
      const formula = mifflin(P.sex, lastKg, P.cm, P.age) * P.palChosen;
      const win = sim.slice(Math.max(0, d - 28), d);
      const trueBurn = mean(win.map(x => x.ee)), asLogged = trueBurn - (sc.under || 0) * mean(win.map(x => x.ei));
      const e = est({ log, weights, formulaTdee: formula, now });
      const mf = mfStyle(sim, d, formula);
      // Forward check: the next `horizon` days of weight change, predicted from the food they go on to log.
      let fwd = null;
      if (d + horizon + 3 <= sim.length && e.known) {
        const next = sim.slice(d, d + horizon).filter(x => x.logged != null);
        const a = sim.slice(d - 3, d + 3).filter(x => x.scale != null), b = sim.slice(d + horizon - 3, d + horizon + 3).filter(x => x.scale != null);
        if (next.length >= 5 && a.length && b.length) { const eat = mean(next.map(x => x.logged)), actual = mean(b.map(x => x.scale)) - mean(a.map(x => x.scale));
          fwd = { est: (eat - e.kcal) / 7700 * horizon - actual, formula: (eat - formula) / 7700 * horizon - actual, mf: (eat - mf) / 7700 * horizon - actual }; }
      }
      rows.push({ plan, d, known: !!e.known, reason: e.reason, kcal: e.kcal, band: e.band, fromLog: e.fromLog, trueBurn, asLogged, formula, mf, fwd, weightOnLog: e.weightOnLog });
    }
  }
  return rows;
}

export function summarise(rows, d, plan = null) {
  const all = rows.filter(r => r.d === d && (!plan || r.plan === plan)), k = all.filter(r => r.known);
  const r0 = v => Math.round(v), r2 = v => Math.round(v * 100) / 100;
  if (!k.length) return { d, n: all.length, known: 0 };
  const f = k.filter(r => r.fwd);
  return { d, n: all.length, known: r2(k.length / all.length),
    maeTrue: r0(mae(k.map(r => r.kcal - r.trueBurn))), biasTrue: r0(mean(k.map(r => r.kcal - r.trueBurn))),
    maeLogged: r0(mae(k.map(r => r.kcal - r.asLogged))), biasLogged: r0(mean(k.map(r => r.kcal - r.asLogged))),
    maePct: r2(mean(k.map(r => Math.abs(r.kcal - r.asLogged) / r.asLogged)) * 100),
    coverLogged: r2(mean(k.map(r => +(r.band[0] <= r.asLogged && r.asLogged <= r.band[1])))),
    coverTrue: r2(mean(k.map(r => +(r.band[0] <= r.trueBurn && r.trueBurn <= r.band[1])))),
    bandWidth: r0(mean(k.map(r => r.band[1] - r.band[0]))),
    formulaMaeTrue: r0(mae(k.map(r => r.formula - r.trueBurn))), formulaBiasTrue: r0(mean(k.map(r => r.formula - r.trueBurn))),
    formulaMaeLogged: r0(mae(k.map(r => r.formula - r.asLogged))),
    rawMaeLogged: r0(mae(k.map(r => r.fromLog - r.asLogged))), rawBiasTrue: r0(mean(k.map(r => r.fromLog - r.trueBurn))), rawBiasLogged: r0(mean(k.map(r => r.fromLog - r.asLogged))),
    mfMaeLogged: r0(mae(k.map(r => r.mf - r.asLogged))), mfBiasLogged: r0(mean(k.map(r => r.mf - r.asLogged))), mfMaeTrue: r0(mae(k.map(r => r.mf - r.trueBurn))),
    fwdEst: f.length ? r2(mae(f.map(r => r.fwd.est))) : null, fwdFormula: f.length ? r2(mae(f.map(r => r.fwd.formula))) : null, fwdMf: f.length ? r2(mae(f.map(r => r.fwd.mf))) : null,
    weightOnLog: r2(mean(k.map(r => r.weightOnLog))) };
}

/** Check the declared criteria. Returns [{ id, pass, detail }]. */
export function judge(results) {
  const S = (id, d, plan) => summarise(results[id], d, plan), out = [];
  { const s = [14, 28, 56, 84].map(d => S('honest-daily', d));
    out.push({ id: 'C1', pass: s[0].maeTrue <= 1.1 * s[0].formulaMaeTrue && s.slice(1).every(x => x.maeTrue < x.formulaMaeTrue), detail: s.map(x => `${x.d}d ${x.maeTrue} vs formula ${x.formulaMaeTrue}`).join('; ') }); }
  { const bad = [], seen = [];
    for (const id of ['honest-daily', 'typical', 'under-20']) for (const plan of PLANS) for (const d of CHECKPOINTS) { const x = S(id, d, plan); if (!x.known) continue; const lim = d === 14 ? PASS.c2BiasMax2wk : PASS.c2BiasMax; seen.push(Math.abs(x.biasLogged)); if (Math.abs(x.biasLogged) > lim) bad.push(`${id}/${plan}/${d}d ${x.biasLogged}`); }
    out.push({ id: 'C2', pass: !bad.length, detail: bad.length ? 'over the limit: ' + bad.join(', ') : `largest lean ${Math.max(...seen)} kcal` }); }
  { const bad = [], seen = [];
    for (const id of ['honest-daily', 'typical', 'under-20', 'weekly-weigh']) for (const d of CHECKPOINTS) { const x = S(id, d); if (!x.known) continue; seen.push(x.coverLogged); if (x.coverLogged < PASS.c3Coverage[0] || x.coverLogged > PASS.c3Coverage[1] + 0.04) bad.push(`${id}/${d}d ${x.coverLogged}`); }
    out.push({ id: 'C3', pass: !bad.length, detail: bad.length ? 'outside 85–95% (99% allowed as over-cautious): ' + bad.join(', ') : `coverage ${Math.min(...seen)}–${Math.max(...seen)}` }); }
  { const s = [28, 56].map(d => S('typical', d)), h = [28, 56].map(d => S('honest-daily', d));
    out.push({ id: 'C4', pass: [...s, ...h].every(x => x.fwdEst < x.fwdFormula), detail: [...h, ...s].map(x => `${x.d}d ${x.fwdEst} kg vs formula ${x.fwdFormula} kg`).join('; ') }); }
  { const s = [28, 56, 84].map(d => S('missing-heavy', d));
    out.push({ id: 'C5', pass: s.every(x => x.known > 0 && Math.abs(x.biasLogged) <= PASS.c5BiasMax), detail: s.map(x => `${x.d}d lean ${x.biasLogged} (known for ${Math.round(x.known * 100)}%)`).join('; ') }); }
  { const bad = [];
    for (const id of ['honest-daily', 'typical', 'missing-heavy']) for (const d of [28, 56, 84]) { const x = S(id, d); if (x.known && x.maeLogged > PASS.c6Ratio * x.mfMaeLogged) bad.push(`${id}/${d}d ${x.maeLogged} vs ${x.mfMaeLogged}`); }
    out.push({ id: 'C6', pass: !bad.length, detail: bad.length ? 'worse than the comparator by over 10%: ' + bad.join(', ') : 'within 10% of, or better than, the comparator everywhere' }); }
  return out;
}

export function runAll(opts = {}) { const results = {}; for (const sc of SCENARIOS) results[sc.id] = runScenario(sc, opts); return results; }

// ---------- command line ----------
if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv.find(a => a.startsWith('--n='))?.slice(4) || 300);
  const results = runAll({ n });
  if (process.argv.includes('--json')) { const o = {}; for (const sc of SCENARIOS) o[sc.id] = CHECKPOINTS.map(d => summarise(results[sc.id], d)); console.log(JSON.stringify({ n, summary: o, verdict: judge(results) }, null, 1)); }
  else {
    console.log(`Energy back-test: ${n} simulated people × 3 plans per scenario (js/energy.js as it stands now)\n`);
    for (const sc of SCENARIOS) {
      console.log(`## ${sc.label}`);
      console.log('| week | known | MAE vs as-logged | lean | 90% range holds as-logged | holds TRUE burn | MAE vs true | formula MAE vs true | MF-style MAE vs as-logged | next-14-day weight error: app / formula / MF-style (kg) |');
      console.log('|---|---|---|---|---|---|---|---|---|---|');
      for (const d of CHECKPOINTS) { const x = summarise(results[sc.id], d); if (!x.known) { console.log(`| ${d / 7} | 0% | – | – | – | – | – | – | – | – |`); continue; }
        console.log(`| ${d / 7} | ${Math.round(x.known * 100)}% | ${x.maeLogged} (${x.maePct}%) | ${x.biasLogged > 0 ? '+' : ''}${x.biasLogged} | ${Math.round(x.coverLogged * 100)}% | ${Math.round(x.coverTrue * 100)}% | ${x.maeTrue} | ${x.formulaMaeTrue} | ${x.mfMaeLogged} | ${x.fwdEst ?? '–'} / ${x.fwdFormula ?? '–'} / ${x.fwdMf ?? '–'} |`); }
      console.log('');
    }
    console.log('## By plan (typical scenario): lean vs as-logged, kcal/day');
    for (const plan of PLANS) console.log(`${plan}: ` + CHECKPOINTS.map(d => { const x = summarise(results.typical, d, plan); return `${d / 7}wk ${x.known ? x.biasLogged : 'n/a'}`; }).join(', '));
    console.log('\n## By plan (clean scenario): lean vs TRUE burn, kcal/day (tests the 7,700 kcal/kg shortcut and the early water shift)');
    for (const plan of PLANS) console.log(`${plan}: ` + CHECKPOINTS.map(d => { const x = summarise(results.clean, d, plan); return `${d / 7}wk ${x.known ? x.biasTrue : 'n/a'} (raw log figure ${x.known ? x.rawBiasTrue : 'n/a'})`; }).join(', '));
    console.log('\n## Verdict against the criteria declared before the run');
    for (const v of judge(results)) console.log(`${v.pass ? 'PASS' : 'FAIL'} ${v.id}: ${v.detail}`);
  }
}
