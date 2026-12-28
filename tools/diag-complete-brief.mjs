// Baseline replay from QK's complete brief (13 Dec 2026), section 13, kept as written so before/after can be compared.
// Synthetic data only. Run from the repository root: node tools/diag-complete-brief.mjs
import { logDay, blankState, giveConsent, logPeriodStart, setCategory } from '../js/cycle/model.js'
import { premenstrualPatterns } from '../js/cycle/premenstrual.js'
import { observedSleep } from '../js/cycle/sleepwindows.js'
import { addDays } from '../js/cycle/dates.js'
import { hybridWeek } from '../js/hybrid.js'
import { RUN_GOALS } from '../js/run-adapter.js'
import { SPORTS } from '../js/athletes.js'
import { PROGRAMS, COLLECTIONS, weeklySets } from '../js/programs.js'
const d = i => addDays('2026-01-01', i), opts = { today: d(84) };
for (let [name, poor, fill] of [['pair', [4, 3], true], ['sparse pair', [4, 3], false], ['one sparse', [2], false], ['last 3', [3, 2, 1], true], ['last 4', [4, 3, 2, 1], true], ['all good', [], true]]) {
  const s = blankState('fixture'); giveConsent(s); setCategory(s, 'sleep', true); for (let i = 0; i <= 84; i += 28) logPeriodStart(s, d(i), opts);
  for (let i = 0; i < 84; i += 28) { for (let k = 3; k < 10; k++) logDay(s, d(i + k), { sleep: 'good' }, opts); for (let k = 1; k <= 7; k++) if (fill || poor.includes(k)) logDay(s, d(i + 28 - k), { sleep: poor.includes(k) ? 'poor' : 'good' }, opts) }
  const out = premenstrualPatterns(s, d(84)); console.log(name, out.patterns.map(x => x.category));
  // Added after the replay: the old sleep rule (sleepRule:'legacy', the v251 behaviour) and the new rule's kind.
  console.log('   legacy', premenstrualPatterns(s, d(84), { sleepRule: 'legacy' }).patterns.map(x => x.category), 'new kind', observedSleep(s, d(84)).kind);
}
console.log(SPORTS.map(s => s.name), PROGRAMS.length);
console.log(PROGRAMS.filter(p => COLLECTIONS.filter(c => ['lean', 'muscle'].includes(c.key)).some(c => c.ids.includes(p.id)) || p.id === 'anywhereBurn').map(p => [p.name, p.days, weeklySets(p)]))
for (const g of RUN_GOALS) {
  const w = hybridWeek({ run: { goal: g.id, days: 2 }, side: { kind: 'gym', goal: 'strength', days: 3 }, priority: 'balanced', week: 1, S: {} })
  console.log(g.id, w.days.map(d => d.items.map(s => s.type + (s.hard ? '!' : '')).join('+') || '-').join(' | '), 'days', w.days.filter(d => d.items.length).length, 'dropped', w.dropped.length);
}
