// Shared by tests/ir-qa-*.test.mjs (Injury & Recovery brief §07, QA-001..QA-056). Synthetic plans only.
export function runner() {
  let pass = 0, fail = 0;
  const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600) : ''}`); };
  const done = () => { console.log(fail ? `${fail} FAILED (${pass + fail})` : `ALL PASS (${pass})`); process.exit(fail ? 1 : 0); };
  return { ok, done };
}
export const NOW = new Date(2026, 11, 25, 10, 0, 0).getTime(), DAY = 864e5;
export const plan = (cond, over = {}) => ({ cond, startedAt: NOW - 20 * DAY, phase: 0, phaseStartedAt: NOW - 20 * DAY, injured: 'L', diagnosed: true, acts: [], psfs: [], checkins: [], tests: [], kneeTests: [], strength: [], notes: [], painLimit: 3, sessionsPerWeek: 3, ...over });
/** Answer "yes" to every safety question matching re, everything else left blank. */
export const yesTo = (qs, re) => Object.fromEntries(qs.map((f, i) => [i, re.test(f.q)]).filter(([, v]) => v));
export const ids = list => list.map(x => (Array.isArray(x) ? x[0] : x.id));
