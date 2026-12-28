// How often does the next period start fall inside the window the app shows? A small, deterministic simulation
// (22 Dec 2026, five-star roadmap: docs/roadmap/cycle.md).
//   node tools/cycle-window-sim.mjs            prints the Markdown table used in docs/roadmap/cycle.md
//
// SYNTHETIC women only. This tests the SOFTWARE (js/cycle/predict.js, checkins.js and ahead.js, unchanged) against
// made-up cycle lengths. It is not real-world or clinical evidence and must not be quoted as accuracy. The group
// settings below are ASSUMPTIONS chosen to stress different situations, not measurements of real women.
//
// Groups (PER_GROUP women each, CYCLES cycles):
//   regular       own mean 25–33 days, cycle-to-cycle SD 1.2–2.5 days
//   irregular     own mean 26–38 days, cycle-to-cycle SD 5–8 days
//   forgotten     like "regular", but 1 start in 10 is never logged; she never answers the app's question
//   forgottenAns  the same women, but she answers "Did you miss logging a period?" truthfully when the app asks
//   shortHistory  like "regular", scored only while she has 1, 2 or 3 logged cycles
//   changing      like "regular", but her cycle length changes: half drift by +0.4 days a cycle, half jump +6 days
// At each logged start, on the next day, the app's estimate is compared with the TRUE next start (whether or not she
// will log it). The naive baseline is "the same length as her last logged cycle". Both are scored on the same checks.
import * as M from '../js/cycle/model.js';
import { estimateNext } from '../js/cycle/predict.js';
import { aheadWindows } from '../js/cycle/ahead.js';
import { missedLogQuestion, answerMissedLog } from '../js/cycle/checkins.js';
import { addDays, diffDays } from '../js/cycle/dates.js';

export const SIM = Object.freeze({ version: 'cycle-window-sim-0.1.0', seed: 20261222, perGroup: 200, cycles: 18, start: '2022-01-03' });
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** One synthetic woman: true cycle lengths and which starts she logs. */
function woman(group, r, cycles) {
  const irregular = group === 'irregular';
  const mean = irregular ? 26 + r() * 12 : 25 + r() * 8, sd = irregular ? 5 + r() * 3 : 1.2 + r() * 1.3;
  const jumpAt = 5 + Math.floor(r() * 6), drift = r() < 0.5;
  const n = group === 'shortHistory' ? 4 : cycles, lens = [];
  for (let i = 0; i < n; i++) {
    const shift = group !== 'changing' ? 0 : drift ? 0.4 * i : i >= jumpAt ? 6 : 0;
    lens.push(clamp(Math.round(mean + shift + sd * normal(r)), irregular ? 18 : 20, irregular ? 70 : 50));
  }
  const forgets = group === 'forgotten' || group === 'forgottenAns';
  const logged = lens.map((_, i) => i < 3 || !forgets || r() >= 0.1); // start i is logged? (the first three always are)
  logged.push(!forgets || r() >= 0.1);
  return { lens, logged };
}

const blank = () => ({ checks: 0, noDate: 0, inside: 0, width: 0, appErr: 0, naiveErr: 0, app2: 0, naive2: 0, a2: 0, a2in: 0, a2w: 0, a3: 0, a3in: 0, a3w: 0, asked: 0, askedTrue: 0, missedGaps: 0, missedAsked: 0, status: {} });

export function simulate({ seed = SIM.seed, perGroup = SIM.perGroup, cycles = SIM.cycles } = {}) {
  const groups = ['regular', 'irregular', 'forgotten', 'forgottenAns', 'shortHistory', 'changing'], out = {};
  for (const g of groups) {
    // "forgotten" and "forgottenAns" are the same women (same seed), so the only difference is her answer.
    const r = rng(seed + ['regular', 'irregular', 'forgotten', 'forgotten', 'shortHistory', 'changing'][groups.indexOf(g)].length * 7919 + (g.startsWith('forgotten') ? 1 : groups.indexOf(g) * 104729));
    const t = out[g] = blank();
    for (let w = 0; w < perGroup; w++) {
      const { lens, logged } = woman(g, r, cycles);
      const starts = [SIM.start]; for (const l of lens) starts.push(addDays(starts.at(-1), l));
      const s = M.blankState('sim'); M.giveConsent(s, '2022-01-01T00:00:00.000Z');
      let prevLogged = null, lastGap = null, missedInGap = false;
      for (let i = 0; i < starts.length - 1; i++) {
        if (!logged[i]) { missedInGap = true; continue; }
        const day = starts[i], today = addDays(day, 1);
        M.logPeriodStart(s, day, { today: day, at: `${day}T08:00:00.000Z` });
        if (prevLogged) lastGap = diffDays(prevLogged, day);
        if (prevLogged && missedInGap) t.missedGaps++;
        const q = prevLogged ? missedLogQuestion(s, today) : null;
        if (q) { t.asked++; if (missedInGap) { t.askedTrue++; t.missedAsked++; } if (g === 'forgottenAns') answerMissedLog(s, q.periodId, missedInGap, { today, at: `${today}T08:00:00.000Z` }); }
        prevLogged = day; missedInGap = false;
        if (lastGap == null) continue; // no logged cycle yet: neither the app nor the baseline can say anything
        const est = estimateNext(s, today), truth = starts[i + 1];
        t.checks++; t.status[est.status] = (t.status[est.status] || 0) + 1;
        if (!est.rangeStart) { t.noDate++; continue; }
        const e = Math.abs(diffDays(est.typicalDate, truth)), ne = Math.abs(diffDays(addDays(day, lastGap), truth));
        t.inside += truth >= est.rangeStart && truth <= est.rangeEnd; t.width += diffDays(est.rangeStart, est.rangeEnd) + 1;
        t.appErr += e; t.naiveErr += ne; t.app2 += e <= 2; t.naive2 += ne <= 2;
        for (const a of aheadWindows(est)) {
          const tk = starts[i + a.k]; if (!tk) continue;
          const key = a.k === 2 ? 'a2' : 'a3';
          t[key]++; t[`${key}in`] += tk >= a.from && tk <= a.to; t[`${key}w`] += diffDays(a.from, a.to) + 1;
        }
      }
    }
  }
  const pct = (a, b) => (b ? Math.round(a / b * 1000) / 10 : null), avg = (a, b) => (b ? Math.round(a / b * 100) / 100 : null);
  const rows = Object.fromEntries(Object.entries(out).map(([g, t]) => { const d = t.checks - t.noDate; return [g, {
    checks: t.checks, noDatePct: pct(t.noDate, t.checks), insidePct: pct(t.inside, d), widthDays: avg(t.width, d),
    appErr: avg(t.appErr, d), naiveErr: avg(t.naiveErr, d), appWithin2Pct: pct(t.app2, d), naiveWithin2Pct: pct(t.naive2, d),
    ahead2: { checks: t.a2, insidePct: pct(t.a2in, t.a2), widthDays: avg(t.a2w, t.a2) }, ahead3: { checks: t.a3, insidePct: pct(t.a3in, t.a3), widthDays: avg(t.a3w, t.a3) },
    missed: { gapsWithAMissedPeriod: t.missedGaps, askedOfThosePct: pct(t.missedAsked, t.missedGaps), questionsAsked: t.asked, questionsThatWereRightPct: pct(t.askedTrue, t.asked) }, status: t.status }]; }));
  return { config: { ...SIM, seed, perGroup, cycles }, rows };
}

const LABEL = { regular: 'Regular', irregular: 'Irregular', forgotten: 'Forgotten log, never answers', forgottenAns: 'Forgotten log, answers the question', shortHistory: 'Short history (1–3 cycles)', changing: 'Changing length' };
export function markdown(res) {
  const L = [`Simulation \`${res.config.version}\`, seed ${res.config.seed}: ${res.config.perGroup} synthetic women per group, up to ${res.config.cycles} cycles each.`, '',
    '| Group | Checks | No date given | Real start inside the window | Window width (days) | App: average miss (days) | "Same as last cycle": average miss | App within ±2 days | "Same as last cycle" within ±2 days |', '|---|---|---|---|---|---|---|---|---|'];
  for (const [g, r] of Object.entries(res.rows)) L.push(`| ${LABEL[g]} | ${r.checks} | ${r.noDatePct}% | ${r.insidePct}% | ${r.widthDays} | ${r.appErr} | ${r.naiveErr} | ${r.appWithin2Pct}% | ${r.naiveWithin2Pct}% |`);
  L.push('', '| Group | Period after next: checks | inside the window | width (days) | One after that: checks | inside the window | width (days) |', '|---|---|---|---|---|---|---|');
  for (const [g, r] of Object.entries(res.rows)) L.push(`| ${LABEL[g]} | ${r.ahead2.checks} | ${r.ahead2.insidePct ?? '–'}% | ${r.ahead2.widthDays ?? '–'} | ${r.ahead3.checks} | ${r.ahead3.insidePct ?? '–'}% | ${r.ahead3.widthDays ?? '–'} |`);
  L.push('', '| Group | Gaps that hid a missed period | The app asked about | Questions asked | Questions that were right |', '|---|---|---|---|---|');
  for (const g of ['regular', 'irregular', 'forgotten', 'forgottenAns', 'changing']) { const m = res.rows[g].missed; L.push(`| ${LABEL[g]} | ${m.gapsWithAMissedPeriod} | ${m.askedOfThosePct ?? '–'}% | ${m.questionsAsked} | ${m.questionsThatWereRightPct ?? '–'}% |`); }
  return L.join('\n');
}
if (process.argv[1]?.endsWith('cycle-window-sim.mjs')) console.log(markdown(simulate()));
