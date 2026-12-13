// QK brief section 13: the six sleep fixtures as importable helpers (used by tests/sleep-observed.test.mjs).
// The replay itself stays in tools/diag-complete-brief.mjs. Synthetic data only.
// Required retrospective output (brief table): pair → exact pair once; sparse pair → insufficient coverage;
// one sparse → insufficient; last 3 → three-night observation once; last 4 → four-night once; all good → none.
import { logDay, blankState, giveConsent, logPeriodStart, setCategory } from '../js/cycle/model.js';
import { addDays } from '../js/cycle/dates.js';

const d = i => addDays('2026-01-01', i), opts = { today: d(84) };
export const FIXTURES = [['pair', [4, 3], true], ['sparse pair', [4, 3], false], ['one sparse', [2], false], ['last 3', [3, 2, 1], true], ['last 4', [4, 3, 2, 1], true], ['all good', [], true]];
/** The brief's fixture: four confirmed starts 28 days apart, days 4–10 Good, the nights before each next start as given. */
export function fixtureState([, poor, fill]) {
  const s = blankState('fixture'); giveConsent(s); setCategory(s, 'sleep', true);
  for (let i = 0; i <= 84; i += 28) logPeriodStart(s, d(i), opts);
  for (let i = 0; i < 84; i += 28) {
    for (let k = 3; k < 10; k++) logDay(s, d(i + k), { sleep: 'good' }, opts);
    for (let k = 1; k <= 7; k++) if (fill || poor.includes(k)) logDay(s, d(i + 28 - k), { sleep: poor.includes(k) ? 'poor' : 'good' }, opts);
  }
  return s;
}
export const TODAY = d(84);

