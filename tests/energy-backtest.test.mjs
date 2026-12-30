// 14 Dec 2026 5/5 work (food): back-test of the burn estimate (js/energy.js) on simulated people with a known burn
// (tools/energy-backtest.mjs; evidence and full numbers in docs/research/energy-backtest-2026-12-14.md).
// Each fix that came out of the back-test has a check here that fails when the fix is switched off.
// Run: TZ=Asia/Dubai node tests/energy-backtest.test.mjs
import * as B from '../tools/energy-backtest.mjs';
import * as E from '../js/energy.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const DAY = 864e5, NOW = Date.parse('2026-12-14T09:00:00');
const N = 80, SEED = 4242; // a third seed: not the tuning set (777) and not the reported run (20261214)
const run = (ids, tune = null) => { const r = {}; for (const sc of B.SCENARIOS) if (ids.includes(sc.id)) r[sc.id] = B.runScenario(sc, { n: N, seed: SEED, est: tune ? o => E.estimateExpenditure({ ...o, tune }) : E.estimateExpenditure }); return r; };
const S = (res, id, d, plan) => B.summarise(res[id], d, plan);

// ---- 1. The declared criteria that the app's estimate must keep meeting ----
const all = {}; for (const sc of B.SCENARIOS) all[sc.id] = B.runScenario(sc, { n: N, seed: SEED });
const verdict = Object.fromEntries(B.judge(all).map(v => [v.id, v]));
check('C1: with honest logging the estimate beats the formula alone at 4, 8 and 12 weeks', verdict.C1.pass, verdict.C1.detail);
{ const cov = ['honest-daily', 'typical', 'under-20', 'weekly-weigh'].flatMap(id => B.CHECKPOINTS.map(d => S(all, id, d)).filter(x => x.known).map(x => x.coverLogged));
  check('C3: the "likely between" range holds the as-logged burn at least 85% of the time at every checkpoint', Math.min(...cov) >= 0.85, `${Math.min(...cov)}–${Math.max(...cov)} (declared 85–95%; over 95% is over-cautious, reported in the doc)`); }
check('C4: next-14-day weight change is predicted better than with the formula', verdict.C4.pass, verdict.C4.detail);
// C6 is judged on 300 people per plan in the tool (see the doc); with this small sample allow 20%.
{ const r = ['honest-daily', 'typical'].flatMap(id => [28, 56, 84].map(d => { const x = S(all, id, d); return x.maeLogged / x.mfMaeLogged; }));
  check('C6: close to the MacroFactor-style comparator (ours) at 4, 8 and 12 weeks for full and typical logging', Math.max(...r) <= 1.2, r.map(v => v.toFixed(2)).join(', ')); }
// Known limits, kept visible so nobody claims more than the back-test shows (see the doc, "What still fails").
check('known limit C2 is still reported as failing (early weeks with food left out lean high)', verdict.C2.pass === false, verdict.C2.detail);
check('known limit C5: skipped big-eating days still lean the figure low by about 100 kcal', Math.abs(S(all, 'missing-heavy', 56).biasLogged) > 50 && Math.abs(S(all, 'missing-heavy', 56).biasLogged) < 160, String(S(all, 'missing-heavy', 56).biasLogged));

// ---- 2. Each fix, on and off ----
{ const off = run(['honest-daily', 'typical'], { long: [] });
  const a = S(all, 'honest-daily', 84).maeLogged, b = S(off, 'honest-daily', 84).maeLogged, c = S(all, 'typical', 84).maeLogged, d = S(off, 'typical', 84).maeLogged;
  check('fix 1 (longer memory): 12-week error is at least 20% lower than with the 28-day window only', a < 0.8 * b && c < 0.8 * d, `honest ${a} vs ${b}; typical ${c} vs ${d}`);
  check('…and it keeps improving after week 4 (it did not before)', S(all, 'honest-daily', 84).maeLogged < 0.8 * S(all, 'honest-daily', 28).maeLogged, `${S(all, 'honest-daily', 28).maeLogged} → ${S(all, 'honest-daily', 84).maeLogged}`); }
{ const off = run(['missing-heavy'], { balance: false, gap: false }), on = run(['missing-heavy'], { gap: false });
  check('fix 2 (every weekday counts once): the lean from skipped days is smaller than with the plain average', Math.abs(S(on, 'missing-heavy', 56).biasLogged) < Math.abs(S(off, 'missing-heavy', 56).biasLogged), `${S(on, 'missing-heavy', 56).biasLogged} vs ${S(off, 'missing-heavy', 56).biasLogged}`); }
{ const off = run(['stopped'], { gap: false, recent: false });
  check('fix 3 (gaps): after 12 unlogged days there is no estimate (it was a figure 250+ kcal out)', S(all, 'stopped', 28).known === 0 && S(off, 'stopped', 28).known > 0.9 && Math.abs(S(off, 'stopped', 28).biasLogged) > 150, `off: lean ${S(off, 'stopped', 28).biasLogged}`);
  check('…and once logging resumes, the gap is not mixed into the figure', Math.abs(S(all, 'stopped', 56).biasLogged) < Math.abs(S(off, 'stopped', 56).biasLogged) - 40, `${S(all, 'stopped', 56).biasLogged} vs ${S(off, 'stopped', 56).biasLogged}`); }
{ const off = run(['weekly-weigh'], { tWiden: false, priorSd: 0.12, logSd: 0.08, long: [] });
  check('range with one weigh-in a week: holds 85%+ at every checkpoint', [28, 56, 84].every(d => S(all, 'weekly-weigh', d).coverLogged >= 0.85), [28, 56, 84].map(d => S(all, 'weekly-weigh', d).coverLogged).join(', ') + ` (before: ${[28, 56, 84].map(d => S(off, 'weekly-weigh', d).coverLogged).join(', ')})`); }
{ const old = run(['typical', 'under-20'], { priorSd: 0.12, logSd: 0.08, long: [], tWiden: false, balance: false, gap: false, recent: false });
  check('fix 4 (as-logged): at 2 weeks with 20% left out the range now holds the as-logged burn 85%+ (was under 80%)', S(all, 'under-20', 14).coverLogged >= 0.85 && S(old, 'under-20', 14).coverLogged < 0.8, `${S(all, 'under-20', 14).coverLogged} vs ${S(old, 'under-20', 14).coverLogged}`);
  check('…and the figure is NOT the true burn when food is left out: the range misses it most of the time by week 8', S(all, 'under-20', 56).coverTrue < 0.3, String(S(all, 'under-20', 56).coverTrue)); }

// ---- 3. Unit checks ----
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
function person({ tdee = 2500, eat = 2000, nd = 28, startKg = 85, skip = () => false, kcalOf = null, now = NOW } = {}) {
  const log = [], weights = [];
  for (let d = nd; d >= 1; d--) { const at = now - d * DAY; if (skip(d, at)) continue; const k = kcalOf ? kcalOf(d, at) : eat; log.push({ at: at + 2 * 3600e3, kcal: k * 0.45, meal: 'Lunch' }, { at: at + 8 * 3600e3, kcal: k * 0.55, meal: 'Dinner' }); }
  for (let d = nd, i = 0; d >= 0; d--, i++) weights.push({ at: now - d * DAY - 2 * 3600e3, kg: +(startKg + (eat - tdee) * (nd - d) / 7700 + (i % 2 ? 0.1 : -0.1)).toFixed(2) });
  return { log, weights };
}
{ const e = E.estimateExpenditure({ ...person({ nd: 84 }), formulaTdee: 2400, now: NOW }), s = E.estimateExpenditure({ ...person({ nd: 28 }), formulaTdee: 2400, now: NOW });
  check('12 weeks of steady logging: a longer window is used and the range is narrower than after 4 weeks', e.known && e.weeksUsed > 4 && (e.band[1] - e.band[0]) < (s.band[1] - s.band[0]) && Math.abs(e.kcal - 2500) <= 60, `${e.weeksUsed} weeks, ${e.band.join('–')} vs ${s.band.join('–')}`);
  check('4 weeks of logging: the window is the usual 4 weeks', s.weeksUsed === 4 && s.windowDays === 28); }
{ const p = person({ nd: 28, skip: d => d <= 8 }), e = E.estimateExpenditure({ ...p, formulaTdee: 2400, now: NOW });
  check('gap: the last 8 days unlogged → unknown (reason "recent"), with words that say why', e.known === false && e.reason === 'recent' && /gap in your food log/.test(E.burnText(e).text) && !/\d{4}/.test(E.burnText(e).text.replace(/\b14\b/g, '')), JSON.stringify(e)); }
{ const p = person({ nd: 40, skip: d => d >= 20 && d <= 27 }), e = E.estimateExpenditure({ ...p, formulaTdee: 2400, now: NOW });
  check('gap: 8 days unlogged three weeks ago → only the 19 days after it count', e.known && e.days === 19 && e.weeksUsed === 4, JSON.stringify({ days: e.days, w: e.weeksUsed })); }
{ const p = person({ nd: 28, skip: d => d >= 12 && d <= 19 }), e = E.estimateExpenditure({ ...p, formulaTdee: 2400, now: NOW });
  check('gap: 8 days unlogged up to 12 days ago → under two weeks left → unknown', e.known === false && e.reason === 'recent', JSON.stringify(e)); }
{ // Weekends eaten at 3,000, weekdays 2,000 (true mean 2,286); most weekend days not logged.
  const kcalOf = (d, at) => ([0, 6].includes(new Date(at).getDay()) ? 3000 : 2000);
  let seen = 0; const skip = (d, at) => [0, 6].includes(new Date(at).getDay()) && (seen++ % 3 === 0) ? false : [0, 6].includes(new Date(at).getDay()) && d > 3;
  const p = person({ nd: 28, eat: 2286, tdee: 2286, kcalOf, skip });
  const days = E.completeDays(p.log, {}, NOW - 29 * DAY, NOW), bal = E.weekBalancedIntake(days, NOW);
  check('every weekday counts once: skipped weekends no longer drag the average down', Math.abs(bal.intake - 2286) < 40 && Math.abs(bal.plain - 2286) > 60, `balanced ${Math.round(bal.intake)} vs plain ${Math.round(bal.plain)} (true 2,286)`); }
{ const p = person({ nd: 28, kcalOf: d => (d === 5 || d === 9 ? 700 : 2000) }), e = E.estimateExpenditure({ ...p, formulaTdee: 2400, now: NOW }), t = E.burnText(e);
  check('very low days over two meals are pointed out, never removed', e.known && e.lowDays.length === 2 && e.days === 28 && /2 days look very low/.test(t.caveat), t.caveat); }
{ const e = E.estimateExpenditure({ ...person(), formulaTdee: 2400, now: NOW });
  check('honest name: the check-in sentence and the food screen both say "as your log shows it"', /as your log shows it: if some food goes unlogged, the real figure is higher/.test(E.energyLine(e)) && E.burnText(e).caveat.startsWith(E.AS_LOGGED) && e.basis === 'as-logged');
  check('no banned words in the burn wording', !/accurate|validated|optimal|diagnos|treat|cure/i.test(E.energyLine(e) + E.burnText(e).how + E.burnText(e).caveat)); }
{ const three = person({ nd: 28 }); three.weights = three.weights.filter((w, i) => i % 13 === 0).slice(0, 3);
  const many = E.estimateExpenditure({ ...person({ nd: 28 }), formulaTdee: 2200, now: NOW }), few = E.estimateExpenditure({ ...three, formulaTdee: 2200, now: NOW });
  check('three weigh-ins say little: the figure leans on the formula far more than with daily weigh-ins', few.known && few.weightOnLog < 0.5 * many.weightOnLog, `${few.weightOnLog} vs ${many.weightOnLog}`); }
check('the simulator is repeatable (same seed, same people)', JSON.stringify(B.summarise(B.runScenario(B.SCENARIOS[0], { n: 5, seed: 9 }), 28)) === JSON.stringify(B.summarise(B.runScenario(B.SCENARIOS[0], { n: 5, seed: 9 }), 28)));
check('pass criteria are frozen in the tool (declared before the first run)', Object.isFrozen(B.PASS) && B.PASS.c2BiasMax === 75 && B.PASS.c5BiasMax === 100 && B.PASS.c6Ratio === 1.10);

console.log(fails ? `\n${fails} FAILED` : '\nenergy-backtest: all pass');
process.exit(fails ? 1 : 0);
