// Domain training, efficiency: how long the heavy functions take, scaled to a mid-range phone.
// THROTTLE = 4: Chrome DevTools' "mid-tier mobile" preset slows the CPU 4×; a mid-range Android or an older iPhone is
// in that range against a recent laptop [J]. BUDGET_MS = 50 on the phone (one frame budget for a tap response is 100 ms
// (RAIL); 50 ms leaves room for drawing). Medians of several runs, after one warm-up. Pure node; the fake clock from
// tools/sim100 builds a realistic 3–6 month state.
import { makePersonas } from '../sim100/personas.mjs';
import { simulate } from '../sim100/run.mjs';
import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';

export const THROTTLE = 4, BUDGET_MS = 50;
const median = xs => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
export function time(fn, runs = 15) { fn(); const t = []; for (let i = 0; i < runs; i++) { const a = performance.now(); fn(); t.push(performance.now() - a); } return median(t); }

/** Cold module load (parse + top-level code) in a fresh node process: the part of app start this repo controls. */
export function coldImport(rel) {
  const code = `const t=performance.now();await import(${JSON.stringify(new URL('../../' + rel, import.meta.url).href)});console.log(performance.now()-t)`;
  const xs = [0, 1, 2].map(() => +execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' }).trim());
  return median(xs);
}

export async function runPerf({ cold = true } = {}) {
  const N = await import('../../js/nutrition.js'), BT = await import('../../js/brain-today.js'), REP = await import('../../js/brain-report.js');
  const BPAT = await import('../../js/brain-patterns.js'), T = await import('./training.mjs'), { makeProfiles } = await import('../sim100/personas.mjs');
  const ps = makePersonas(100), heavy = ps.find(p => p.scenario === 'wrist-temp-cycle'), now = Date.parse(`${heavy.end}T20:00:00`);
  const { S } = simulate({ ...heavy, days: 182 }, { keepState: true });
  const rows = [];
  const add = (name, ms, note = '') => rows.push({ name, ms: +ms.toFixed(2), phone: +(ms * THROTTLE).toFixed(1), over: ms * THROTTLE > BUDGET_MS, note });
  const realNow = Date.now; Date.now = () => now;
  try {
    const qs = ['chicken', 'roti', 'chicken karahi', 'biryani', 'chai', 'apple', 'daal', 'a', 'paratha anda', 'shawarma'];
    add('food search (10 queries, each)', time(() => qs.forEach(q => N.search(q, 20))) / qs.length, `${qs.length} queries`);
    add('food search: one letter', time(() => N.search('a', 20)));
    add('brain decideToday', time(() => BT.decideToday(S, { now }), 9), `${S.sessions?.length || 0} sets, ${S.moodLog?.length || 0} mood days`);
    add('monthly report', time(() => REP.buildReport(S, { now }), 9));
    add('patterns (findPatterns)', time(() => BPAT.findPatterns(S, { now }), 5));
    const pf = makeProfiles(120).filter(p => p.pain.length && p.minutes).slice(0, 10);
    add('plan generator (one person, all days)', time(() => pf.forEach(p => T.planFor(p))) / pf.length);
  } finally { Date.now = realNow; }
  if (cold) for (const f of ['js/library.js', 'js/nutrition.js', 'js/brain-today.js', 'js/programs.js']) add(`cold load ${f}`, coldImport(f), 'parse + top-level code, fresh process');
  return rows;
}
