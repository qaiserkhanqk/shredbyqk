// The three numbers at the top of Cycle (QK, 1 Jan 2027): period length, cycle length with its range, and cycle
// variation, from HER logged dates over the last 6 months. Pure: no storage, no DOM, nothing sent anywhere.
// The figures are glance.js's own. The limits are the doctor checks' (doctorchecks.js THRESHOLDS: FIGO 2018, Munro et
// al., doi:10.1002/ijgo.12666); no new limit is added here. 'out' is a plain mark, never a cause: the only advice is
// the doctor card's. If that card names the same thing, the mark is 'out' too, so the two never disagree.
import { hasConsent } from './model.js';
import { cycleGlance } from './glance.js';
import { doctorChecks, THRESHOLDS as T } from './doctorchecks.js';

/** How many finished periods or cycles each number needs. Variation: the doctor checks' own 3. [J] 2 cycles: one alone has no range. */
export const NEEDS = Object.freeze({ period: 1, cycle: 2, variation: T.MIN_CYCLES_FOR_VARIATION });

/** @returns null (no consent; or pregnant, after a birth, hormonal contraception: bleeds follow other rules then) |
 *  { items: [{ id, label, value: days|null, range: [shortest, longest]|null, mark: 'in'|'out'|null, more, of }] }
 *  mark null with a value: perimenopause, where these limits do not apply. more: how many are still to be logged. */
export function threeNumbers(s, today) {
  if (!s || !hasConsent(s)) return null;
  const dc = doctorChecks(s, today); if (!dc.applicable) return null;
  const { cycles: c, periods: p } = cycleGlance(s, today), judge = !s.situation?.perimenopause, said = id => dc.checks.some(x => x.id === id);
  const item = (id, label, of, have, value, range, out) => {
    const ready = have >= NEEDS[id];
    return { id, label, value: ready ? value : null, range: ready ? range : null, mark: ready && judge ? (out ? 'out' : 'in') : null, more: ready ? 0 : NEEDS[id] - have, of };
  };
  const days = c ? Math.round(c.typical) : null, bleed = p ? Math.round(p.typical) : null; // judged as shown
  return { items: [
    item('period', 'Period', 'period', p?.count || 0, bleed, null, bleed > T.PERIOD_MAX_DAYS || said('longPeriods')),
    item('cycle', 'Cycle', 'cycle', c?.count || 0, days, c && [c.shortest, c.longest], days < T.CYCLE_MIN_DAYS || days > T.CYCLE_MAX_DAYS || said('cycleLength')),
    item('variation', 'Variation', 'cycle', c?.count || 0, c?.spread ?? null, null, c?.spread > T.VARIATION_DAYS || said('variation')),
  ] };
}
