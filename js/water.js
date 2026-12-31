// One water goal for every screen (audit fixes, 23 Dec 2026; audit 03 finding 7). The Food bar, the weekly report and
// the chat used different figures (35 ml per kg in one place, "1.6–3 litres" in another). The number is still
// js/weekly.js waterGoal (the one the weekly report scores against); this file adds what the person told the app.
//   base        about 35 ml per kg, 2 to 4 litres, plus half a litre on a training day. [J] a common coaching rule;
//               EFSA 2010 (doi 10.2903/j.efsa.2010.1459) sets total water at 2.0 L (women) and 2.5 L (men) from drinks
//               and food together and gives no per-kg figure.
//   pregnancy   +300 ml; breastfeeding +700 ml (EFSA 2010, the same opinion). Rounded to 250 ml units.
//   fluid limit kidney or heart condition, blood-pressure medicine, or a limit the doctor set: NO goal is shown and
//               nothing pushes more water. "Keep to the fluid amount your doctor gave you."
//   Ramadan     the same amount, taken between iftar and sehri. [J] no guideline gives litres for the fast.
// Thirst and pale-yellow urine remain the everyday check (Kostelnik 2021, PMID 32330109); drinking far beyond thirst in
// long events is the dangerous side (hyponatraemia consensus 2015, PMID 26102445).
// Pure: no DOM or storage.
import { waterGoal, WATER_UNIT_L } from './weekly.js';
import { guardsOf } from './nutrition-conditions.js';

export const LIMIT_TEXT = 'Keep to the fluid amount your doctor gave you, if you were given one. The app sets no water goal for you.';
const fmt = units => `${(Math.round(units * WATER_UNIT_L * 100) / 100).toLocaleString('en', { maximumFractionDigits: 2 })} L`;
/**
 * @param S app state. o: { trained (a session today), ramadan (fasting month on), cycleStatus }
 * @returns { units (250 ml units, or null with a fluid limit), litres, limit, extra, text, lines[] }
 */
export function waterPlan(S = {}, o = {}) {
  const p = S.profile || {}, g = guardsOf(S, { cycleStatus: o.cycleStatus || null });
  if (g.fluidLimit) return { units: null, litres: null, limit: true, extra: 0, text: LIMIT_TEXT, lines: [LIMIT_TEXT] };
  const extra = g.flags.has('breastfeeding') ? 3 : g.flags.has('pregnant') ? 1 : 0;
  const units = waterGoal(+p.weightKg, !!o.trained) + extra, lines = [];
  if (o.trained) lines.push('Training day: half a litre more.');
  if (extra) lines.push(g.flags.has('breastfeeding') ? 'Breastfeeding: about 700 ml more a day.' : 'Pregnancy: about 300 ml more a day.');
  if (o.ramadan) lines.push(`While fasting, drink this between iftar and sehri: a glass or two at iftar, steadily through the evening, and again at sehri.`);
  const text = `About ${fmt(units)} of drinks today${o.trained ? ', with training' : ''}. Tea, milk and lassi count. Thirst and pale-yellow urine are good guides${o.ramadan ? '; while fasting, drink it between iftar and sehri' : ''}.`;
  return { units, litres: Math.round(units * WATER_UNIT_L * 100) / 100, limit: false, extra, text, lines };
}
