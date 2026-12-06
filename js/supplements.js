// Supplement guide: a short, personal list built from the client's goal, training, food log and what they tell the app.
// Food first: every item says what in THEIR data led to it. Doses are the ones used in the research cited.
//   creatine      3–5 g a day of creatine monohydrate (ISSN position stand, Kreider 2017)
//   vitamin D     1,000–2,000 IU (25–50 µg) a day; the safe upper level for adults is 4,000 IU (EFSA 2012; IOM 2011)
//   omega-3       about 500 mg to 1 g of EPA + DHA a day when fish is eaten less than twice a week (EFSA: 250 mg minimum)
//   magnesium     200–250 mg of elemental magnesium in the evening (250 mg is the EU upper level from supplements,
//                 350 mg the US one; the trial dose was 250 mg)
//   protein       a 20–40 g serving when food falls short of the protein target (ISSN, Jäger 2017)
//   B12           at least 10 µg a day or 2,000 µg once a week for vegetarians and vegans
//   PCOS          myo-inositol 2 g twice a day (2023 International PCOS Guideline: "could be considered", limited
//                 evidence); berberine 500 mg two or three times a day with meals has small trials for insulin resistance
//                 but interacts with medicines, so it is "ask your doctor first", never a default
//   caffeine      3 mg per kg about 30–60 min before training (ISSN; Norton 3–6 mg/kg, Huberman 1–3 mg/kg)
//   magnesium     bisglycinate 200–250 mg in the evening: a small benefit for sleep (d≈0.2), mostly in people whose diet is
//                 low in magnesium (RCT, 250 mg, n=155, PMID 40918053); Huberman's threonate + theanine + apigenin evening
//                 stack did not beat placebo in a 2026 RCT (PMID 42829807), so apigenin is left out (that trial's morning
//                 ashwagandha 600 mg + rhodiola arm did help stress and sleep)
//   omega-3       above 1 g of EPA + DHA a day, trials found more atrial fibrillation (Gencer 2021, Circulation,
//                 doi 10.1161/CIRCULATIONAHA.121.055654); the check notes it above 1 g and flags above 2 g
//   creatine      3–5 g is the dose; no basis for higher "brain" doses (cognition benefit small, doi 10.3389/fnut.2024.1424972);
//                 the check flags above 10 g a day
//   vitamin D     2026 BMJ meta-analysis of 69 RCTs: little or no effect on falls or fractures (doi 10.1136/bmj-2025-088050),
//                 so the copy never says it protects bones
// (Re-checked 2026-12-05 against PubMed; Norton's and Huberman's pages were not re-opened that day.)
//   L-theanine    200 mg for stress or sleep (small RCT, PMID 31623400); low risk
//   glycine       3 g before bed for poor sleep (small trials); low risk
//   ashwagandha   300–600 mg of a standardised extract for high stress (sleep SMD −0.59, PMID 34559859); liver injury and
//                 thyroid cases reported, so never with liver or thyroid disease, and in 8-week blocks with a break
// (Researched 2026-12-02 from Layne Norton's supplement tiers and Andrew Huberman's toolkit, checked against trials.)
// Safety rules: nothing for under-18s; in pregnancy or breastfeeding the app gives no list (the doctor decides);
// kidney disease removes creatine and magnesium; regular medication adds "check with your doctor or pharmacist".
// A supplement supports a diet; none of these treats or cures a condition, and the wording never says so.
// My supplements (added 2026-12-05): the client logs what they take; check() compares each one with the doses above.
// The "above" line is the safe upper level where the header gives one (vitamin D 4,000 IU, magnesium 350 mg from
// supplements), otherwise the top of the dose the research used. Anything not in this table: "the app doesn't have
// enough research to judge this one, so ask QK". The same safety rules apply to the client's own list.
// PROVISIONAL until the clinical team approves it. Pure; tested by tests/supplements.test.mjs.

export const FLAGS = Object.freeze([
  { id: 'pcos', label: 'PCOS (diagnosed by a doctor)' },
  { id: 'veg', label: 'Vegetarian or vegan' },
  { id: 'pregnant', label: 'Pregnant or breastfeeding' },
  { id: 'kidney', label: 'Kidney disease' },
  { id: 'meds', label: 'I take regular medication' },
  { id: 'lowSun', label: 'Mostly indoors or covered up' },
  { id: 'thyroid', label: 'Thyroid condition' },
  { id: 'liver', label: 'Liver disease' },
  { id: 'heart', label: 'Heart or blood pressure' },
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
  if (((c.trainDays || 0) >= 2 || ['muscle', 'recomp', 'strength', 'athlete', 'power'].includes(c.goal)) && !f.has('kidney')) add('creatine', 'Creatine monohydrate', '3–5 g a day', 'Any time, every day (also on rest days). No loading needed.',
    `${c.trainDays ? `You train ${c.trainDays} days a week.` : 'You are training for muscle and strength.'} Creatine is the best-studied supplement for strength, power and muscle.`, 'strong', 'Drink enough water. It can add 1–2 kg of water weight in muscle.');
  // Vitamin D: most people in the Gulf and South Asia are low despite the sun; a known low level makes it the first item.
  const lowD = c.vitD != null && c.vitD < 50;
  if (c.vitD == null || c.vitD < 75) add('vitd', 'Vitamin D3', lowD ? '2,000 IU (50 µg) a day, and show your result to your doctor' : '1,000–2,000 IU (25–50 µg) a day', 'With a meal that has some fat.',
    lowD ? `Your last vitamin D result was ${Math.round(c.vitD)} nmol/L, below the usual 50.` : f.has('lowSun') ? 'You are mostly indoors or covered up, so your skin makes little vitamin D.' : 'Low vitamin D is very common in the UAE and Pakistan, even with the sun. A blood test tells you your level.',
    'moderate', 'Do not take more than 4,000 IU a day unless your doctor says so.');
  // Omega-3: only when the log shows little fish.
  if (((c.loggedDays || 0) < 5) || (c.fishDays || 0) < 2 || f.has('veg')) add('omega3', f.has('veg') ? 'Algae oil (EPA + DHA)' : 'Fish oil (EPA + DHA)', '500 mg to 1 g of EPA + DHA a day', 'With food.',
    f.has('veg') ? 'You don\'t eat fish. Algae oil gives the same omega-3 fats.' : (c.loggedDays || 0) < 5 ? 'Unless you eat oily fish twice a week. Two fish meals a week cover this without a supplement.' : `Your food log shows fish on ${c.fishDays || 0} of the last 14 days. Two fish meals a week would cover this without a supplement.`,
    'moderate', 'If you take blood-thinning medicine, ask your doctor first.');
  // Protein powder: only when food is short.
  if (c.proteinTarget && c.proteinAvg != null && c.proteinAvg < 0.8 * c.proteinTarget) add('protein', f.has('veg') ? 'Protein powder (pea or soy, or whey if you take dairy)' : 'Whey protein', `One 25–30 g serving a day (you are about ${Math.round(c.proteinTarget - c.proteinAvg)} g short)`, 'After training or with breakfast.',
    `You average ${Math.round(c.proteinAvg)} g of protein against a target of ${Math.round(c.proteinTarget)} g. Food first: eggs, chicken, daal, yoghurt. A shake fills the gap.`, 'strong');
  else if (c.proteinTarget && c.proteinAvg == null && ['muscle', 'recomp', 'lose', 'strength', 'athlete', 'power'].includes(c.goal)) add('protein', f.has('veg') ? 'Protein powder (pea or soy, or whey if you take dairy)' : 'Whey protein', 'One 25–30 g serving, on days food falls short', 'After training or with breakfast.',
    `Your target is ${Math.round(c.proteinTarget)} g of protein a day. Food first; a shake helps on the days you can't reach it.`, 'strong');
  // Caffeine before training (tea or coffee counts).
  if ((c.trainDays || 0) >= 2 && !f.has('heart')) add('caffeine', 'Caffeine (coffee, tea or a tablet)', c.weightKg ? `About ${Math.round(c.weightKg * 3 / 10) * 10} mg (3 mg per kg)` : '3 mg per kg of body weight', '30–60 minutes before training. Not after mid-afternoon, so it doesn\'t spoil your sleep.',
    'It makes hard sessions feel easier and helps strength and endurance. A strong coffee has about 100–150 mg.', 'strong', 'Skip it if it makes you anxious or jittery.');
  // Magnesium: for poor sleep or hard training.
  if ((c.sleepPoor || (c.trainDays || 0) >= 4) && !f.has('kidney')) add('magnesium', 'Magnesium bisglycinate (glycinate)', '200–250 mg of magnesium', '30–60 minutes before bed.',
    c.sleepPoor ? 'Your check-ins show poor sleep. Magnesium may modestly help sleep, mainly if your diet is low in magnesium (nuts, seeds, beans, leafy greens).' : `You train ${c.trainDays} days a week, and hard training raises magnesium needs a little.`, 'limited', 'Glycinate is gentle on the stomach; citrate and oxide mostly loosen it. Not with kidney disease. Keep 2 hours apart from some antibiotics.');
  // Sleep and stress: low-risk options first.
  if (c.sleepPoor) add('glycine', 'Glycine', '3 g', 'Before bed.', 'For poor sleep: small trials show people fall asleep a little faster and feel less tired the next day.', 'limited');
  if (c.stressHigh || c.sleepPoor) add('theanine', 'L-theanine', '200 mg', c.sleepPoor ? 'In the evening.' : 'When you feel stressed, or in the evening.', c.stressHigh ? 'Your check-ins show high stress. Theanine (found in tea) may help you feel calmer without making you sleepy.' : 'It may help you wind down before bed.', 'limited', 'Skip it if it gives you vivid dreams.');
  if (c.stressHigh && !f.has('thyroid') && !f.has('liver')) add('ashwagandha', 'Ashwagandha (KSM-66 or Sensoril)', '300–600 mg a day of a standardised extract', 'With food, in the evening.', 'Your check-ins show high stress. In trials it lowered stress and helped sleep, more at 600 mg and after 8 weeks.', 'moderate', 'Take it for 8 weeks, then a 2-week break. Stop and see a doctor if your skin or eyes turn yellow or your urine darkens. Not with liver or thyroid disease, or with sedatives.');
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
  if (c.stressHigh && (f.has('thyroid') || f.has('liver'))) notes.push('Ashwagandha is left out because of your thyroid or liver condition.');
  if (f.has('kidney')) notes.push('With kidney disease, creatine and magnesium are left out. Ask your kidney doctor before any supplement.');
  if (f.has('veg') || c.sex === 'female') notes.push('Iron: only with a blood test. Ask your doctor for a ferritin test if you are often tired; the app does not suggest iron without one.');
  notes.push('Supplements add to a good diet; they do not replace it, and none of these treats a condition. Buy products that are third-party tested.');
  return { items, notes };
}

/* ---------- My supplements: the client's own list, checked against the research above ---------- */
export const TIMES = Object.freeze([
  { id: 'morning', label: 'Morning' }, { id: 'meal', label: 'With a meal' }, { id: 'evening', label: 'Evening' }, { id: 'training', label: 'Before training' },
]);
// unit: the one the dose is checked in. lo–hi: the dose the research used. max: above this, the app says so.
const KNOWN = [
  { id: 'berberine', re: /berberine/i, name: 'Berberine', askFirst: true },
  { id: 'iron', re: /\biron\b|ferrous|ferric/i, name: 'Iron', ironRule: true },
  { id: 'inositol', re: /inositol/i, name: 'Myo-inositol', unit: 'g', lo: 2, hi: 4, max: 4, used: '2–4 g a day, often 2 g twice a day' },
  { id: 'magnesium', re: /magnes/i, name: 'Magnesium', unit: 'mg', lo: 200, hi: 250, max: 250, used: '200–250 mg of magnesium', maxWhy: 'Upper limits for magnesium from supplements are 250 mg a day (EU) to 350 mg (US). Check the label for elemental magnesium.' },
  { id: 'ashwagandha', re: /ashwagandha|withania|ksm-?66|sensoril/i, name: 'Ashwagandha', unit: 'mg', lo: 300, hi: 600, max: 600, used: '300–600 mg a day of a standardised extract' },
  { id: 'creatine', re: /creatine/i, name: 'Creatine', unit: 'g', lo: 3, hi: 5, max: 10, used: '3–5 g a day', noExtra: true },
  { id: 'vitd', re: /vit(amin)?\.?\s*d\b|vit(amin)?\.?\s*d3|\bd3\b|cholecalciferol/i, name: 'Vitamin D3', unit: 'IU', lo: 1000, hi: 2000, max: 4000, used: '1,000–2,000 IU (25–50 µg) a day', maxWhy: '4,000 IU a day is the upper limit for adults set by health authorities. Stay under it unless your doctor tells you otherwise.' },
  { id: 'omega3', re: /omega|fish oil|algae oil|\bepa\b|\bdha\b|cod liver/i, name: 'Omega-3 (EPA + DHA)', unit: 'mg', lo: 500, hi: 1000, max: 2000, used: '500 mg to 1 g of EPA + DHA a day', overNote: 'In trials, omega-3 supplements were linked to more atrial fibrillation (an irregular heartbeat), and the risk was higher above 1 g a day.', maxWhy: 'Count only the EPA + DHA on the label, not the capsule weight: a 1,000 mg fish oil capsule often has about 300 mg.' },
  { id: 'b12', re: /\bb[- ]?12\b|cobalamin/i, name: 'Vitamin B12', unit: 'µg', lo: 10, hi: 2000, max: 2000, used: 'at least 10 µg a day, or 2,000 µg once a week' },
  { id: 'protein', re: /whey|casein|protein|isolate/i, name: 'Protein powder', unit: 'g', lo: 20, hi: 40, max: 40, used: 'a 20–40 g serving' },
  { id: 'caffeine', re: /caffeine|coffee|espresso|pre-?workout/i, name: 'Caffeine', unit: 'mg', perKg: [3, 6], max: 200, used: '3 mg per kg of body weight, and up to 6 mg per kg in some studies', maxWhy: 'For most healthy adults, health authorities (EFSA) see no safety concern up to 200 mg at a time and 400 mg a day.' },
  { id: 'theanine', re: /theanine/i, name: 'L-theanine', unit: 'mg', lo: 100, hi: 400, max: 400, used: '100–400 mg' },
  { id: 'glycine', re: /\bglycine\b/i, name: 'Glycine', unit: 'g', lo: 3, hi: 3, max: 3, used: '3 g before bed' },
];
/** Which supplement in the research table a name matches, or null. */
export function match(name = '') { return KNOWN.find(k => k.re.test(name)) || null; }
/** The guide's items as choices for the add form (known ones only). */
export const CHOICES = Object.freeze(KNOWN.filter(k => !k.ironRule).map(k => ({ id: k.id, name: k.name, unit: k.unit || '', ...(k.askFirst ? { askFirst: true } : {}) })));

/** "5 g", "2000iu", "50 mcg", "300" → { amount, unit } in the item's unit, or null. A bare number takes the item's unit. */
export function parseDose(text = '', unit = '') {
  const cup = String(text).match(/(\d+(?:\.\d+)?)?\s*(cups?|mugs?|shots?)\b/i);
  if (cup && unit === 'mg') return { amount: (+cup[1] || 1) * (/shot/i.test(cup[2]) ? 65 : 100), unit: 'mg' };
  const m = String(text).replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(mg|g|iu|µg|μg|mcg|ug)?\b/i);
  if (!m) return null;
  let amount = +m[1], u = (m[2] || unit || '').toLowerCase().replace(/^(μg|mcg|ug)$/, 'µg');
  const want = unit.toLowerCase();
  if (!want || u === want) return { amount, unit: unit || u };
  const toMg = { g: 1000, mg: 1, 'µg': 0.001 };
  if (want === 'iu' && u === 'µg') return { amount: amount * 40, unit: 'IU' };  // vitamin D: 1 µg = 40 IU
  if (want === 'µg' && u === 'iu') return null;
  if (toMg[u] && toMg[want]) return { amount: +(amount * toMg[u] / toMg[want]).toFixed(3), unit };
  return null;
}
const n = x => x.toLocaleString('en', { maximumFractionDigits: 1 });

/**
 * Check one supplement the client added.
 * @param s { name, dose (text from the label, like "5 g") }
 * @param c the same context as guide()
 * @returns { kind: 'ok'|'above'|'nodose'|'unknown'|'doctor'|'blocked', key, onGuide, text, caution }
 */
export function check(s = {}, c = {}) {
  const f = new Set(c.flags || []), k = match(s.name);
  const meds = f.has('meds') ? 'You take regular medication: check with your doctor or pharmacist before taking any of these.' : '';
  const out = (kind, text, caution = '') => ({ kind, key: k?.id || null, onGuide, text, caution: [caution, meds].filter(Boolean).join(' ') });
  let onGuide = false;
  if (c.age && c.age < 18) return { kind: 'blocked', key: k?.id || null, onGuide, text: 'Supplement checks are for adults. Under 18, ask a parent or your doctor before taking any supplement.', caution: '' };
  if (f.has('pregnant')) return out('doctor', 'In pregnancy and while breastfeeding, your doctor or midwife decides what you take and how much. The app does not check doses then.');
  if (!k) return out('unknown', 'The app doesn\'t have enough research to judge this one. Ask a pharmacist or your doctor, or ask QK.');
  if (k.ironRule) return out('doctor', 'Iron: only if your doctor advises it after a blood test. The app does not check iron doses.');
  if (k.askFirst) return out('doctor', 'Berberine acts like a medicine and can interact with medicines, including metformin. Take it only if your doctor agrees.', 'Never in pregnancy or while breastfeeding.');
  if (f.has('kidney') && ['creatine', 'magnesium'].includes(k.id)) return out('doctor', `With kidney disease, the app leaves ${k.id} out. Ask your kidney doctor before taking it.`);
  if (k.id === 'ashwagandha' && (f.has('thyroid') || f.has('liver'))) return out('doctor', 'With a thyroid or liver condition, the app leaves ashwagandha out. Ask your doctor before taking it.');
  if (k.id === 'caffeine' && f.has('heart')) return out('doctor', 'With a heart or blood pressure condition, ask your doctor about caffeine before training.');
  const g = guide(c); onGuide = !!g.items?.some(i => i.id === k.id);
  const where = onGuide ? 'On your guide' : 'Not on your guide right now';
  // Caffeine: the research dose is per kg, but the flag is EFSA's 200 mg at a time, and no personal figure above 400 mg is shown.
  const lo = k.perKg ? (c.weightKg ? k.perKg[0] * c.weightKg : null) : k.lo, max = k.max, studyTop = k.perKg && c.weightKg ? Math.min(400, Math.round(k.perKg[1] * c.weightKg / 10) * 10) : null;
  const d = parseDose(s.dose, k.unit);
  if (!d) return out('nodose', `${where}. Add the dose from the label to check it. The research used ${k.used}.`);
  const amt = `${n(d.amount)} ${d.unit}`;
  if (d.amount > max) return out('above', `${amt} is above what the research used, which was ${k.used}.${studyTop ? ` Studies used up to about ${n(studyTop)} mg for your weight.` : ''}${k.overNote ? ' ' + k.overNote : ''} ${k.maxWhy || 'Ask QK, or your doctor or pharmacist, before staying at this dose.'}`);
  if (k.hi != null && d.amount > k.hi) return out('ok', `${where}. ${amt} is more than most studies used (${k.used}).${k.noExtra ? ' They found no extra benefit above that.' : ''}`, k.overNote || '');
  if (lo == null) return out('nodose', `${where}. The research used ${k.used}. Add your weight in your profile to check your dose.`);
  if (d.amount < lo * 0.5 && k.id !== 'b12') return out('ok', `${where}. ${amt} is below what studies used (${k.used}). Ask QK before changing your dose.`);
  return out('ok', `${where}. ${amt} is within the range studies used (${k.used}).`);
}

/* ---------- Daily totals across everything taken (QK, 2026-12-05) ----------
   The same nutrient can come from more than one product: magnesium glycinate and a multivitamin, vitamin D3 and a
   multivitamin, caffeine from coffee and a pre-workout. These are the usual daily upper limits for adults. */
export const LIMITS = Object.freeze({
  magnesium: { name: 'Magnesium', unit: 'mg', max: 350, why: 'from supplements (US limit; the EU uses 250 mg)' },
  vitd: { name: 'Vitamin D', unit: 'IU', max: 4000, why: 'for adults' },
  caffeine: { name: 'Caffeine', unit: 'mg', max: 400, why: 'for healthy adults (EFSA)' },
  omega3: { name: 'Omega-3 (EPA + DHA)', unit: 'mg', max: 2000, why: 'above this, trials saw more heart-rhythm problems (atrial fibrillation)' },
});
/** "Magnesium 100 mg, vitamin D3 1000 IU" (a multivitamin's label) → [{ key, amount }] for the nutrients with a limit. */
export function contents(text = '') {
  return String(text).split(/[,;\n+]|\band\b/i).map(part => { const k = match(part); if (!k || !LIMITS[k.id]) return null;
    const d = parseDose(part.replace(/\b(d3|d2|b12|omega-?3)\b/gi, ''), LIMITS[k.id].unit); return d ? { key: k.id, amount: d.amount } : null; }).filter(Boolean); // "D3" isn't 3 IU
}
/**
 * What the list adds up to in a day, against the upper limits. mine: [{ name, dose, contains? }].
 * foodCaffeine: caffeine (mg) from drinks logged in Food today. Returns rows for each nutrient that has a source:
 * [{ key, name, unit, amount, max, why, over, sources: [name] }], over-limit first.
 */
export function totals(mine = [], foodCaffeine = 0) {
  const sum = {};
  const put = (key, amount, src) => { (sum[key] ||= { amount: 0, sources: [] }); sum[key].amount += amount; if (!sum[key].sources.includes(src)) sum[key].sources.push(src); };
  for (const m of mine) {
    const k = match(m.name), inside = contents(m.contains || '');
    if (inside.length) inside.forEach(x => put(x.key, x.amount, m.name));
    else if (k && LIMITS[k.id]) { const d = parseDose(m.dose, LIMITS[k.id].unit); if (d) put(k.id, d.amount, m.name); }
  }
  if (foodCaffeine > 0) put('caffeine', foodCaffeine, 'drinks in your food log today');
  return Object.entries(sum).map(([key, v]) => ({ key, ...LIMITS[key], amount: Math.round(v.amount), sources: v.sources, over: v.amount > LIMITS[key].max }))
    .sort((a, b) => b.over - a.over);
}
/** Caffeine from today's logged drinks, roughly: brewed coffee 100 mg, espresso drinks 65, chai or tea 40, cola 35, energy drink 80. */
export function foodCaffeine(entries = []) {
  const per = [[/energy drink|red ?bull|monster/i, 80], [/espresso|latte|cappuccino|flat white|americano|cortado|macchiato/i, 65], [/coffee|nescafe/i, 100], [/chai|\btea\b/i, 40], [/cola|coke|pepsi/i, 35]];
  return Math.round(entries.reduce((a, e) => { const hit = per.find(([re]) => re.test(e.name || '')); return a + (hit ? hit[1] * (+e.opts?.servings || 1) : 0); }, 0));
}
