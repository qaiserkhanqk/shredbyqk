// Fight camp: making weight for a combat sport. Two different things, kept apart:
//   1. Camp: weeks of slow fat loss (0.5–1% of body weight a week).
//   2. Fight week: a short cut that is water, stored carbohydrate and gut content. It comes back after weigh-in.
// How much can be cut in fight week depends on how long there is between weigh-in and the fight.
// Source: ISSN position stand on combat-sport weight cutting (Ricci et al. 2025, PMID 40059405; expert opinion) and
// Reale 2018 (PMID 29182412, water-loading trial, n = 21). Deaths and kidney injury from weight cuts are documented
// (CDC 1997, PMID 9480411; Kasper 2019, PMID 29989458), so the app plans only inside these limits, says when a
// target is not reachable, and plans nothing for under-18s. docs/research/weight-goal-and-weight-cut-2026-11-30.md
// Not coded, because the source figures are inconsistent: sodium targets and the "regain 10%" line.
const r1 = v => Math.round(v * 10) / 10;

/** Net water loss (% of body weight) the position stand describes, by hours between weigh-in and the fight. */
export const WATER_BY_RECOVERY = Object.freeze([{ under: 4, pct: [0, 3] }, { under: 12, pct: [2, 4] }, { under: 24, pct: [3, 5] }, { under: 1e9, pct: [4, 6] }]);
export const GUT_GLYCOGEN = Object.freeze({ lowFibre: [1, 2], carbRestriction: [1, 2] }); // % of body weight each
export const CHECKPOINTS = Object.freeze([{ hours: 72, pct: 6.7 }, { hours: 48, pct: 5.7 }, { hours: 24, pct: 4.4 }]); // most to still be above the class
export const CAMP_RATE = Object.freeze([0.5, 1.0]); // % a week
export const AVOID = Object.freeze(['Diuretics (water pills)', 'Laxatives or enemas', 'Making yourself sick', 'Diet pills', 'Sauna suits and plastic suits', 'Steam rooms or saunas without someone supervising', 'Cutting water completely for more than a day']);
export const STOP_SIGNS = Object.freeze(['Dizzy or faint when you stand up', 'Heart racing at rest', 'No urine for 8 hours or very dark urine', 'Cramps that will not ease', 'Confused or not making sense']);

/**
 * @param o { kg, classKg, daysToWeighIn, recoveryHours (weigh-in to fight), age }
 * @returns the plan, or { ok: false, why, options } when the target is not reachable inside the limits
 */
export function plan(o) {
  const kg = +o.kg, cls = +o.classKg, days = Math.round(+o.daysToWeighIn), rec = +o.recoveryHours || 24;
  if (!(kg > 0) || !(cls > 0) || !(days >= 0)) return null;
  if (o.age != null && +o.age < 18) return { ok: false, minor: true, why: 'The app does not plan weight cuts for under-18s. Compete at your natural weight; talk to your coach and a doctor.' };
  const toLose = r1(kg - cls), totalPct = r1(toLose / kg * 100);
  if (toLose <= 0) return { ok: true, toLose: 0, totalPct: 0, camp: null, fightWeek: null, summary: `You are already at or under ${cls} kg. No cut needed: train and eat normally.` };
  const water = WATER_BY_RECOVERY.find(w => rec < w.under).pct;
  // Fight-week share: the lower end of the water range plus a typical yield from low-fibre food and lower carbohydrate.
  const acuteAdvised = Math.min(CHECKPOINTS[0].pct, water[0] + 2), acuteMax = Math.min(CHECKPOINTS[0].pct, water[1] + 2);
  const campWeeks = Math.max(0, (days - 7) / 7);
  const campMaxPct = campWeeks * CAMP_RATE[1];
  const reachable = totalPct <= campMaxPct + acuteMax + 1e-9;
  // Prefer losing it slowly in camp (about 0.75% a week) and keep fight week small: at least the 2% that low-fibre food
  // and lower carbohydrate give without sweating, more only when camp time runs out.
  const campPreferred = campWeeks * 0.75;
  const acutePct = Math.min(CHECKPOINTS[0].pct, r1(Math.min(totalPct, Math.max(2, totalPct - campPreferred, totalPct - campMaxPct))));
  const campPct = r1(Math.max(0, totalPct - acutePct)), campRate = campWeeks > 0 ? r1(campPct / campWeeks) : 0;
  if (!reachable || days < 4) {
    const weeksNeeded = Math.ceil(Math.max(0, totalPct - acuteAdvised) / CAMP_RATE[1]) + 1, nowReach = r1(kg * (1 - (campMaxPct + acuteAdvised) / 100));
    return { ok: false, toLose, totalPct, why: `${toLose} kg is ${totalPct}% of your weight. In ${days} days, inside safe limits, about ${r1(kg - nowReach)} kg is realistic (${nowReach} kg).`,
      options: [`Fight at a class at or above ${Math.ceil(nowReach)} kg.`, `Give it about ${weeksNeeded} weeks for ${cls} kg.`], avoid: AVOID };
  }
  const waterPct = r1(Math.max(0, Math.min(water[1], acutePct - 2))), warn = [];
  if (totalPct > 15) warn.push('You are more than 15% above your class. That is a bigger gap than fighters are advised to carry.');
  if (acutePct > acuteAdvised + 0.05) warn.push(`The fight-week cut is ${acutePct}%, above the ${acuteAdvised}% this plan prefers for your recovery time. Have a coach and a doctor with you for it.`);
  if (rec < 4 && acutePct > 3) warn.push('With a same-day weigh-in there is no time to rehydrate. Keep the water part as small as you can.');
  const kgAt = pct => r1(kg * (1 - pct / 100));
  const camp = campPct > 0 ? { weeks: r1(campWeeks), pct: campPct, kg: r1(kg * campPct / 100), ratePct: campRate, rateKg: r1(kg * campRate / 100), endKg: kgAt(campPct), note: 'Fat loss only: a calorie deficit with high protein, never eating under your resting burn. Training quality comes first.' } : null;
  const startFW = kgAt(campPct);
  const fightWeek = {
    startKg: startFW, pct: acutePct, kg: r1(startFW - cls), waterPct,
    steps: [
      { day: -7, text: `Start of fight week at about ${startFW} kg. Eat normally, salt your food as usual.` },
      { day: -6, text: `Water loading, 3 days: drink about ${r1(kg * 0.1)} litres a day (100 ml per kg).` },
      { day: -4, text: 'Low-fibre food for the last 4 days (under 10 g fibre a day): white rice, white bread, eggs, chicken, fish, yoghurt. No salads, beans, bran or whole grains. Typical drop: 1–2%.' },
      { day: -3, text: `Lower carbohydrate for the last 3 days (protein and fat stay). Typical drop: 1–2%. Then cut water to about ${r1(kg * 0.015)} litres (15 ml per kg) on the last day.` },
      { day: -1, text: waterPct > 0 ? `Final water cut of about ${waterPct}% (${r1(kg * waterPct / 100)} kg), with your coach present. Stop at the first warning sign.` : 'No sweating needed. Rest, stay cool.' },
    ],
    checkpoints: CHECKPOINTS.map(c => ({ hours: c.hours, maxKg: r1(cls * (1 + c.pct / 100)) })),
  };
  const lost = r1(startFW - cls);
  const refuel = { fluidL: [r1(lost * 1.25), r1(lost * 1.5)], carbsG: acutePct >= 4 ? [Math.round(cls * 8), Math.round(cls * 12)] : [Math.round(cls * 4), Math.round(cls * 7)],
    text: `After weigh-in: drink ${r1(lost * 1.25)}–${r1(lost * 1.5)} litres over the hours before the fight, starting with an oral rehydration drink, and eat ${acutePct >= 4 ? Math.round(cls * 8) : Math.round(cls * 4)}–${acutePct >= 4 ? Math.round(cls * 12) : Math.round(cls * 7)} g of carbohydrate (rice, bread, fruit, juice) in small meals. Nothing new or heavy.` };
  return { ok: true, toLose, totalPct, recoveryHours: rec, camp, fightWeek, refuel, avoid: AVOID, stopSigns: STOP_SIGNS, warn,
    summary: `${toLose} kg to lose (${totalPct}%). ${camp ? `Camp: ${camp.kg} kg over ${Math.round(camp.weeks)} weeks, about ${camp.rateKg} kg a week. ` : ''}Fight week: the last ${fightWeek.kg} kg from water, carbohydrate and low-fibre food. It comes back after weigh-in.` };
}
