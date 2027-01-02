// The Ramadan day (audit fixes, 23 Dec 2026; audit 03 ranked list): how the day's food, fluids and training fit between
// sunset and dawn. General guidance for healthy adults who fast. Opt-in like every faith feature (the Ramadan switch).
// Sources (opened 22–23 Dec 2026):
//   - Fasting does not lower aerobic performance, strength or jump height on average; sleep and food timing are the
//     weak points (Abaïdia 2020, Sports Med, PMID 31960369).
//   - Training: light to moderate 1–2 hours before iftar, or about 3 hours after iftar for hard sessions; cut the
//     hardest work by 10–30% (Aspetar guidelines, Chamari 2023, Tunis Med, PMID 37682254).
//   - Small falls in weight come back within weeks (Fernando 2019, PMID 30813495), so the month is not for a hard cut.
//   - Fluids: no guideline gives litres for the fast. [J] the day's usual amount, spread from iftar to sehri.
//   - [J] the meal shares (sehri 30%, iftar 40%, later meal 30%) and which plan meal sits where.
// Diabetes, kidney disease, pregnancy, breastfeeding, or a medicine that can cause low blood sugar: the app does NOT
// plan the fast. It says to plan it with the doctor (IDF-DAR 2021, PMID 35016991; ADA 2026 Rec 5.32–5.33).
// Pure: no DOM or clock.
import { nameFoods } from './food-names.js';
import { guardsOf } from './nutrition-conditions.js';
import { waterPlan } from './water.js';

export const SHARES = Object.freeze({ Sehri: 0.3, Iftar: 0.4, Late: 0.3 });
export const DOCTOR_FIRST = 'With your health condition or medicine, plan your fast with your doctor before Ramadan. The app does not plan the fast for you. Not fasting is always allowed when your health needs it.';
const r10 = n => Math.round(n / 10) * 10, r5 = n => Math.round(n / 5) * 5;
/** Which meals of the member's own plan sit where in the fasting day. */
export function mapPlan(plan) {
  const by = { Sehri: [], Iftar: [], Late: [] };
  for (const m of plan?.meals || []) by[/breakfast|morning/i.test(m.name) ? 'Sehri' : /lunch/i.test(m.name) ? 'Iftar' : /dinner/i.test(m.name) ? 'Late' : /evening/i.test(m.name) ? 'Late' : 'Iftar'].push(m.name);
  return by;
}
/**
 * @param S app state. o: { t: the day's targets ({ kcal, protein }), plan, trainDay, showKcal (false in calorie-free mode), cycleStatus }
 * @returns { doctorFirst: true, text } | { meals: [{ name, when, kcal?, protein, from: string[], line }], fluids: string[], training: string[], notes: string[] }
 */
export function ramadanDay(S = {}, o = {}) {
  const g = guardsOf(S, { cycleStatus: o.cycleStatus || null });
  if (g.noFastingPlan) return { doctorFirst: true, text: DOCTOR_FIRST };
  const t = o.t || null, from = mapPlan(o.plan), show = o.showKcal !== false;
  const meal = (name, when, line) => ({ name, when, ...(t && show ? { kcal: r10(t.kcal * SHARES[name]) } : {}), ...(t && t.protein != null ? { protein: r5(t.protein * SHARES[name]) } : {}), from: from[name], line });
  const w = waterPlan(S, { trained: !!o.trainDay, ramadan: true, cycleStatus: o.cycleStatus || null });
  return {
    meals: [
      meal('Sehri', 'close to dawn', `Protein, slow carbohydrate and water: ${nameFoods(S, [['eggs', 'egg'], ['dahi', 'dairy'], ['daal']])}, ${nameFoods(S, [['roti', 'gluten'], ['oats', 'gluten']]) || 'rice'}, fruit. Go easy on salty and fried food, which make the day thirstier.`),
      meal('Iftar', 'at sunset', 'Water and dates first, then a proper plate with protein after Maghrib. Fried snacks are fine in a small portion beside the meal.'),
      meal('Late', 'after Taraweeh', 'A lighter meal or snack with protein, so the day\'s protein is spread over three sittings.'),
    ],
    fluids: w.limit ? [w.text] : [`About ${w.litres} L between iftar and sehri: a glass or two at iftar, a glass every hour or so through the evening, and one or two at sehri.`, 'Tea and coffee after iftar only if they do not cost you sleep.'],
    training: [
      'Easy or moderate session: in the 1–2 hours before iftar, so you eat and drink straight after.',
      'Hard session: about 3 hours after iftar, when you have eaten and had water.',
      'Take 10–30% off your hardest work this month. Strength and fitness hold up well through the fast; sleep and fluids are the parts to look after.',
    ],
    notes: ['This month is for holding your level, not for a hard cut: the app keeps your calories at a gentle level.', 'A short nap after Zuhr helps if nights are short.'],
  };
}
