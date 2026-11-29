// Supplement guide: a short, personal list built from the client's goal, training, food log and what they tell the app.
// Food first: every item says what in THEIR data led to it. Doses are the ones used in the research cited.
//   creatine      3–5 g a day of creatine monohydrate (ISSN position stand, Kreider 2017)
//   vitamin D     1,000–2,000 IU (25–50 µg) a day; the safe upper level for adults is 4,000 IU (EFSA 2012; IOM 2011)
//   omega-3       about 500 mg to 1 g of EPA + DHA a day when fish is eaten less than twice a week (EFSA: 250 mg minimum)
//   magnesium     200–350 mg of elemental magnesium in the evening (350 mg is the US upper level from supplements)
//   protein       a 20–40 g serving when food falls short of the protein target (ISSN, Jäger 2017)
//   B12           at least 10 µg a day or 2,000 µg once a week for vegetarians and vegans
//   PCOS          myo-inositol 2 g twice a day (2023 International PCOS Guideline: "could be considered", limited
//                 evidence); berberine 500 mg two or three times a day with meals has small trials for insulin resistance
//                 but interacts with medicines, so it is "ask your doctor first", never a default
// Safety rules: nothing for under-18s; in pregnancy or breastfeeding the app gives no list (the doctor decides);
// kidney disease removes creatine and magnesium; regular medication adds "check with your doctor or pharmacist".
// A supplement supports a diet; none of these treats or cures a condition, and the wording never says so.
// PROVISIONAL until the clinical team approves it. Pure; tested by tests/supplements.test.mjs.

export const FLAGS = Object.freeze([
  { id: 'pcos', label: 'PCOS (diagnosed by a doctor)' },
  { id: 'veg', label: 'Vegetarian or vegan' },
  { id: 'pregnant', label: 'Pregnant or breastfeeding' },
  { id: 'kidney', label: 'Kidney disease' },
  { id: 'meds', label: 'I take regular medication' },
  { id: 'lowSun', label: 'Mostly indoors or covered up' },
]);
const EV = { strong: 'Strong evidence', moderate: 'Moderate evidence', limited: 'Limited evidence' };
const FISH = /\b(fish|machli|machhli|salmon|tuna|sardine|mackerel|rohu|pomfret|hilsa|prawn|shrimp|trout|hammour)\b/i;

/** Days with fish in the last 14 days of the food log. */
export function fishDays(log = [], now = Date.now()) {
  return new Set(log.filter(e => now - e.at <= 14 * 864e5 && e.at <= now && FISH.test(`${e.name || ''} ${e.ref?.id || ''}`)).map(e => new Date(e.at).toDateString())).size;
}

/**
 * @param c { age, sex, goal, trainDays (a week), proteinAvg, proteinTarget, fishDays (last 14 days), loggedDays (last 14),
 *            flags: string[], sleepPoor: boolean, vitD?: number (latest 25-OH vitamin D in nmol/L, from the blood log) }
 * @returns { blocked?: string, items: [{ id, name, dose, when, why, evidence, caution? }], notes: string[] }
 */
export function guide(c = {}) {
  const f = new Set(c.flags || []), items = [], notes = [];
  if (c.age && c.age < 18) return { blocked: 'The supplement guide is for adults. Under 18, food comes first: ask a parent or your doctor before taking any supplement.', items, notes };
  if (f.has('pregnant')) return { blocked: 'In pregnancy and while breastfeeding, your doctor or midwife decides what you take (folic acid and vitamin D are the usual ones). This guide stays off until then.', items, notes };
  const meds = f.has('meds') ? ' You take regular medication: check with your doctor or pharmacist first.' : '';
  const add = (id, name, dose, when, why, evidence, caution = '') => items.push({ id, name, dose, when, why, evidence: EV[evidence], caution: (caution + meds).trim() });

  // Creatine: anyone doing strength or power training.
  if ((c.trainDays || 0) >= 2 && !f.has('kidney')) add('creatine', 'Creatine monohydrate', '3–5 g a day', 'Any time, every day (also on rest days). No loading needed.',
    `You train ${c.trainDays} days a week. Creatine is the best-studied supplement for strength, power and muscle.`, 'strong', 'Drink enough water. It can add 1–2 kg of water weight in muscle.');
  // Vitamin D: most people in the Gulf and South Asia are low despite the sun; a known low level makes it the first item.
  const lowD = c.vitD != null && c.vitD < 50;
  if (c.vitD == null || c.vitD < 75) add('vitd', 'Vitamin D3', lowD ? '2,000 IU (50 µg) a day, and show your result to your doctor' : '1,000–2,000 IU (25–50 µg) a day', 'With a meal that has some fat.',
    lowD ? `Your last vitamin D result was ${Math.round(c.vitD)} nmol/L, below the usual 50.` : f.has('lowSun') ? 'You are mostly indoors or covered up, so your skin makes little vitamin D.' : 'Low vitamin D is very common in the UAE and Pakistan, even with the sun. A blood test tells you your level.',
    'moderate', 'Do not take more than 4,000 IU a day unless your doctor says so.');
  // Omega-3: only when the log shows little fish.
  if ((c.loggedDays || 0) >= 5 && (c.fishDays || 0) < 2 || f.has('veg')) add('omega3', f.has('veg') ? 'Algae oil (EPA + DHA)' : 'Fish oil (EPA + DHA)', '500 mg to 1 g of EPA + DHA a day', 'With food.',
    f.has('veg') ? 'You don\'t eat fish. Algae oil gives the same omega-3 fats.' : `Your food log shows fish on ${c.fishDays || 0} of the last 14 days. Two fish meals a week would cover this without a supplement.`,
    'moderate', 'If you take blood-thinning medicine, ask your doctor first.');
  // Protein powder: only when food is short.
  if (c.proteinTarget && c.proteinAvg != null && c.proteinAvg < 0.8 * c.proteinTarget) add('protein', f.has('veg') ? 'Protein powder (pea or soy, or whey if you take dairy)' : 'Whey protein', `One 25–30 g serving a day (you are about ${Math.round(c.proteinTarget - c.proteinAvg)} g short)`, 'After training or with breakfast.',
    `You average ${Math.round(c.proteinAvg)} g of protein against a target of ${Math.round(c.proteinTarget)} g. Food first: eggs, chicken, daal, yoghurt. A shake fills the gap.`, 'strong');
  // Magnesium: for poor sleep or hard training.
  if ((c.sleepPoor || (c.trainDays || 0) >= 4) && !f.has('kidney')) add('magnesium', 'Magnesium glycinate', '200–350 mg of magnesium', 'In the evening.',
    c.sleepPoor ? 'Your check-ins show poor sleep. Magnesium may help some people relax and sleep; the evidence is mixed.' : `You train ${c.trainDays} days a week, and hard training raises magnesium needs a little.`, 'limited', 'Too much loosens the stomach. Not with kidney disease.');
  // B12: vegetarians and vegans.
  if (f.has('veg')) add('b12', 'Vitamin B12', 'At least 10 µg a day, or 2,000 µg once a week', 'Any time.', 'B12 comes almost only from animal foods, so vegetarians and vegans need a reliable source.', 'strong');
  // PCOS, as the client reported it.
  if (f.has('pcos')) {
    add('inositol', 'Myo-inositol', '2 g twice a day (4 g a day)', 'Morning and evening.',
      'You told the app you have PCOS. The 2023 international PCOS guideline says inositol can be considered; it is well tolerated, and the evidence for cycles and insulin is limited.', 'limited', 'Tell the doctor who looks after your PCOS, especially if you are trying to conceive.');
    items.push({ id: 'berberine', name: 'Berberine', dose: 'Only with your doctor: studies used 500 mg two or three times a day with meals', when: 'Ask first.',
      why: 'Small trials in PCOS show better insulin and cholesterol numbers. It acts like a medicine and interacts with others (including metformin).', evidence: EV.limited,
      caution: 'Ask your doctor before taking it. Never in pregnancy or while breastfeeding.', askFirst: true });
    notes.push('With PCOS, the things with the strongest evidence are regular training, enough protein and a steady weight. Supplements come after those.');
  }
  if (f.has('kidney')) notes.push('With kidney disease, creatine and magnesium are left out. Ask your kidney doctor before any supplement.');
  if (f.has('veg') || c.sex === 'female') notes.push('Iron: only with a blood test. Ask your doctor for a ferritin test if you are often tired; the app does not suggest iron without one.');
  notes.push('Supplements add to a good diet; they do not replace it, and none of these treats a condition. Buy products that are third-party tested.');
  return { items, notes };
}
