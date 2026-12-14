// "Check what I take" (QK, 14 Dec 2026): a review of the supplements a person ALREADY takes. Pure logic; the screen is
// js/suppcheck-ui.js. Evidence, with every paper's PMID and DOI: docs/research/supplement-check-evidence-2026-12-14.md.
//
// For each ingredient the app says ONE of:
//   fits     there is evidence for it, for the reason the person gave and their profile
//   little   studies found little or no benefit for that reason (money that could be saved)
//   food     the food log shows the person already reaches the reference amount from food
//   over     the amount across ALL their products is above the upper level
//   doctor   check with a doctor or pharmacist first
//   advised  a doctor or pharmacist told them to take it: the app does not second-guess that
//   unknown  "the app can't assess this one": not in the table, or no checked study for that reason
//
// Rules (helper rules + QK's supplements policy):
//   * Every verdict comes from TABLE below: one row per ingredient. [R] = the cited paper's abstract says it (read on
//     14 Dec 2026), [C] = convention, [J] = our judgement. Nothing is judged from memory or by a model.
//   * An ingredient that is not in the table gets "unknown". So does a known ingredient taken for a reason the table has
//     no checked study for. Never a guess.
//   * Food first. Iron is never suggested and never dosed: it is always "doctor".
//   * Under 18, age not on file, pregnancy, breastfeeding or trying for a baby: every row is "doctor", no dose talk.
//   * A declared condition or a regular medicine: any ingredient with a caution for it is "doctor".
//   * The same nutrient in two products is added up before it is compared with the upper level.
//   * A product read from a label photo is NOT judged until the person has confirmed what was read.
//   * Nothing here is sent to a coach. The list lives in S.suppCheck on the phone.
//   * A supplement supports a diet. No row says it helps an illness, and the wording never does.

/** Short source labels for the screen. Full titles and DOIs are in the evidence file. */
export const SRC = Object.freeze({
  kreider: 'ISSN position stand on creatine, 2017 (PMID 28615996)',
  desouza: 'Meta-analysis of creatine and kidney markers, 2019 (PMID 31375416)',
  morton: 'Meta-analysis of protein supplements with strength training, 2018 (PMID 28698222)',
  guest: 'ISSN position stand on caffeine, 2021 (PMID 33388079)',
  wikoff: 'Systematic review of caffeine safety, 2017 (PMID 28438661)',
  efsaD: 'EFSA upper level for vitamin D, 2023 (PMID 37560437)',
  vitalD: 'VITAL trial of vitamin D, 2019 (PMID 30415629)',
  leboff: 'VITAL trial, fractures, 2022 (PMID 35939577)',
  holick: 'Endocrine Society vitamin D guideline, 2011 (PMID 21646368)',
  efsaB12: 'EFSA reference values for vitamin B12, 2015 (PMID 42109795)',
  pawlak: 'Review of B12 levels in vegetarians, 2014 (PMID 24667752)',
  efsaIron: 'EFSA opinion on iron, 2024 (PMID 38868106)',
  tolkien: 'Meta-analysis of iron tablets and gut side effects, 2015 (PMID 25700159)',
  liwanpo: 'Review of what blocks thyroid-medicine absorption, 2009 (PMID 19942153)',
  costello: 'Review of the US magnesium upper level, 2023 (PMID 37487817)',
  efsaMgUL: 'EFSA opinion quoting the EU magnesium upper level, 2018 (PMID 32625777)',
  efsaMg: 'EFSA reference values for magnesium, 2015 (PMID 42109801)',
  mah: 'Meta-analysis of magnesium for insomnia, 2021 (PMID 33865376)',
  schoofs: 'Review of zinc limits, 2024 (PMID 38999082)',
  efsaZn: 'EFSA reference values for zinc, 2014 (PMID 42087959)',
  nault: 'Cochrane review of zinc and colds, 2024 (PMID 38719213)',
  hiyama: 'Study of copper deficiency from zinc, 2026 (PMID 42217623)',
  vitalO3: 'VITAL trial of omega-3, 2019 (PMID 30415637)',
  gencer: 'Meta-analysis of omega-3 and heart rhythm, 2021 (PMID 34612056)',
  cheah: 'Meta-analysis of ashwagandha and sleep, 2021 (PMID 34559859)',
  bjornsson: 'Case series of liver injury with ashwagandha, 2020 (PMID 31991029)',
  sharma: 'Trial of ashwagandha and thyroid hormones, 2018 (PMID 28829155)',
  li2026: 'Safety review of ashwagandha, 2026 (PMID 41454545)',
  ferracioli: 'Meta-analysis of melatonin and sleep, 2013 (PMID 23691095)',
  besag: 'Review of long-term melatonin safety, 2022 (PMID 36562403)',
  patel: 'Review of biotin for hair, 2017 (PMID 28879195)',
  liBiotin: 'Study of biotin and blood-test results, 2017 (PMID 28973622)',
  myung: 'Meta-analysis of collagen and skin, 2025 (PMID 40324552)',
  miranda: 'Meta-analysis of collagen and skin, 2021 (PMID 33742704)',
  khalesi: 'Review of probiotics in healthy adults, 2019 (PMID 29581563)',
  uspstf: 'USPSTF statement on vitamin and mineral supplements, 2022 (PMID 35727271)',
  efsaA: 'EFSA upper level for vitamin A, 2024 (PMID 38846679)',
  efsaE: 'EFSA upper level for vitamin E, 2024 (PMID 39099617)',
  miller: 'Meta-analysis of high-dose vitamin E, 2005 (PMID 15537682)',
  hemila: 'Cochrane review of vitamin C and colds, 2013 (PMID 23440782)',
  efsaFol: 'EFSA upper level for folate, 2023 (PMID 37965303)',
  efsaB6: 'EFSA upper level for vitamin B6, 2023 (PMID 37207271)',
  efsaSe: 'EFSA upper level for selenium, 2023 (PMID 36698500)',
  efsaCa: 'EFSA upper level for calcium, 2012 (PMID 42016128)',
  bolland: 'Meta-analysis of calcium supplements and heart attack, 2010 (PMID 20671013)',
  violi: 'Systematic review of vitamin K and warfarin-type medicines, 2016 (PMID 26962786)',
  borrelli: "Review of St John's wort interactions, 2009 (PMID 19859815)",
  convention: 'Standard pharmacy advice (convention, no single study)',
  judgement: 'Our judgement',
});

export const VERDICTS = Object.freeze({
  fits: 'Fits your reason and profile',
  little: 'Little evidence it helps for your reason',
  food: 'You likely get enough from food',
  over: 'Above the safe upper level',
  doctor: 'Check with your doctor or pharmacist first',
  advised: 'Taken on medical advice',
  unknown: "The app can't assess this one",
});

/** Why the person takes it. The evidence table is keyed by these. */
export const REASONS = Object.freeze([
  { id: 'general', label: 'General health' },
  { id: 'muscle', label: 'Muscle and strength' },
  { id: 'performance', label: 'Training performance or energy' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'stress', label: 'Stress' },
  { id: 'hair', label: 'Hair, skin or nails' },
  { id: 'immunity', label: 'Colds and immunity' },
  { id: 'bones', label: 'Bones' },
  { id: 'heart', label: 'Heart' },
  { id: 'gut', label: 'Digestion' },
  { id: 'advised', label: 'My doctor or pharmacist told me to' },
]);

// The USPSTF line applies to every single vitamin or mineral taken for "general health" or "heart".
const GENERAL = { text: 'A US national panel reviewed the trials and did not find enough evidence that vitamin or mineral supplements lower the risk of heart disease or cancer in healthy adults.', src: ['uspstf'], mark: 'R' };
const general = (extra = {}) => ({ general: GENERAL, heart: GENERAL, ...extra });
const KIDNEY = { flags: ['kidney'], text: 'With a kidney condition, ask your kidney doctor before taking this.', src: ['convention'], mark: 'C' };
const THYMED = { flags: ['thyroid'], text: 'It can block the absorption of thyroid medicine. Ask your pharmacist how far apart to take them.', src: ['liwanpo'], mark: 'R' };

/**
 * The evidence table. One row per ingredient.
 *   unit      the unit totals are kept in ('mg', 'µg', 'g'), or null when the dose is not checked
 *   iu        µg (or mg) per IU, only where the conversion is a fixed convention
 *   ul        { max, who, basis: 'supplements'|'total', src, low?: { max, who } }  over = above max; "low" adds a note
 *   fits      { reason|'any': { text, src, mark, needs?: 'trains'|'veg'|'lowD' } }
 *   little    { reason: { text, src, mark } }
 *   food      { micro?: key in the food table, ref: { male, female }, unit, src } | { protein: g per kg } | { fish: days }
 *   cautions  [{ flags: [...], text, src, mark }]  flags: kidney liver thyroid heart meds pmos
 *   always    'doctor': the verdict is always "doctor"
 *   notes     [{ text, src, mark, above?: amount }] shown with any verdict
 */
export const TABLE = Object.freeze([
  { id: 'creatine', name: 'Creatine', re: /creatine/i, unit: null,
    fits: { muscle: { needs: 'trains', text: 'Creatine is the best-studied supplement for strength, power and muscle in people who do strength training.', src: ['kreider'], mark: 'R' },
      performance: { needs: 'trains', text: 'Creatine is the best-studied supplement for strength and power in people who do strength training.', src: ['kreider'], mark: 'R' } },
    cautions: [KIDNEY],
    notes: [{ text: 'In healthy adults, studies did not find kidney harm at the amounts and durations tested.', src: ['desouza'], mark: 'R' }] },
  { id: 'protein', name: 'Protein powder', re: /whey|casein|protein|isolate|\bbcaa\b/i, unit: null,
    fits: { muscle: { needs: 'trains', text: 'With strength training, a protein supplement adds a little to muscle and strength gains when food protein is short.', src: ['morton'], mark: 'R' } },
    food: { protein: 1.6, src: ['morton'], text: 'Your food log already averages about 1.6 g of protein per kg of body weight or more. Above that, studies found no further muscle gain from extra protein.' },
    cautions: [KIDNEY] },
  { id: 'caffeine', name: 'Caffeine', re: /caffeine|pre-?workout|guarana|energy (drink|shot)/i, unit: 'mg',
    ul: { max: 400, who: 'a 2017 systematic review, for healthy adults, from all sources in a day', basis: 'total', src: ['wikoff'] },
    fits: { performance: { needs: 'trains', text: 'Caffeine has consistent evidence for exercise performance, at about 3 to 6 mg per kg of body weight in the studies.', src: ['guest'], mark: 'R' } },
    cautions: [{ flags: ['heart'], text: 'With a heart or blood-pressure condition, ask your doctor about caffeine.', src: ['convention'], mark: 'C' }] },
  { id: 'vitd', name: 'Vitamin D', re: /vit(amin)?\.?\s*d\d?\b|\bd3\b|\bd2\b|cholecalciferol|ergocalciferol/i, unit: 'µg', iu: 0.025,
    ul: { max: 100, who: 'EFSA, for adults (100 µg is 4,000 IU)', basis: 'total', src: ['efsaD'] },
    fits: { any: { needs: 'lowD', text: 'You are mostly indoors or covered up, or your last blood result was low. Guidelines support a vitamin D supplement for people at risk of a low level.', src: ['holick'], mark: 'C' } },
    little: { general: { text: 'In a large trial of healthy adults, vitamin D did not lower the rate of cancer or heart events.', src: ['vitalD'], mark: 'R' },
      heart: { text: 'In a large trial of healthy adults, vitamin D did not lower the rate of heart events.', src: ['vitalD'], mark: 'R' },
      bones: { text: 'In a large trial of healthy adults who were not picked for a low level, vitamin D did not lower the rate of broken bones.', src: ['leboff'], mark: 'R' } } },
  { id: 'b12', name: 'Vitamin B12', re: /\bb[- ]?12\b|cobalamin/i, unit: 'µg',
    fits: { any: { needs: 'veg', text: 'B12 comes almost only from animal foods, and low levels are common in vegetarians and vegans. A reliable source makes sense.', src: ['pawlak', 'efsaB12'], mark: 'R' } },
    food: { micro: 'b12', ref: { male: 4, female: 4 }, unit: 'µg', src: ['efsaB12'] },
    little: general() },
  { id: 'iron', name: 'Iron', re: /\biron\b|ferrous|ferric|\bfe\b/i, unit: 'mg', always: 'doctor',
    alwaysText: 'Iron: only when a doctor advises it after a blood test. The app never suggests iron and does not check iron doses.',
    safe: { max: 40, src: ['efsaIron'] },
    cautions: [THYMED],
    notes: [{ text: 'Iron tablets often upset the stomach and gut.', src: ['tolkien'], mark: 'R' }] },
  { id: 'magnesium', name: 'Magnesium', re: /magnes/i, unit: 'mg',
    ul: { max: 350, who: 'the US level, from supplements only', basis: 'supplements', src: ['costello'], low: { max: 250, who: 'the EU level, from supplements', src: ['efsaMgUL'] } },
    food: { micro: 'mg', ref: { male: 350, female: 300 }, unit: 'mg', src: ['efsaMg'] },
    little: general({ sleep: { text: 'A review of the trials for poor sleep rated the evidence as low to very low quality: not enough to say it helps.', src: ['mah'], mark: 'R' } }),
    cautions: [KIDNEY] },
  { id: 'zinc', name: 'Zinc', re: /\bzinc\b|\bzn\b/i, unit: 'mg',
    ul: { max: 40, who: 'the US level', basis: 'total', src: ['schoofs'], low: { max: 25, who: 'the EU level', src: ['schoofs'] } },
    food: { micro: 'zn', ref: { male: 16.3, female: 12.7 }, unit: 'mg', src: ['efsaZn'] },
    little: general({ immunity: { text: 'A Cochrane review found zinc may make little or no difference to the chance of catching a cold.', src: ['nault'], mark: 'R' } }),
    notes: [{ text: 'High zinc intake over a long time can cause copper deficiency.', src: ['hiyama'], mark: 'R' }] },
  { id: 'omega3', name: 'Omega-3 (EPA + DHA)', re: /omega|fish oil|algae oil|\bepa\b|\bdha\b|cod liver|krill/i, unit: 'mg',
    food: { fish: 4, src: ['judgement'], text: 'Your food log shows fish on 4 or more days in the last two weeks, about twice a week. That is the usual food route for these fats.' },
    little: { general: { text: 'In a large trial of healthy adults, omega-3 supplements did not lower the rate of major heart events or cancer.', src: ['vitalO3'], mark: 'R' },
      heart: { text: 'In a large trial of healthy adults, omega-3 supplements did not lower the rate of major heart events.', src: ['vitalO3'], mark: 'R' } },
    cautions: [{ flags: ['heart'], text: 'Trials linked omega-3 supplements with more atrial fibrillation (an irregular heartbeat). With a heart condition, ask your doctor.', src: ['gencer'], mark: 'R' },
      { flags: ['meds'], text: 'If you take blood-thinning medicine, ask your doctor or pharmacist first.', src: ['convention'], mark: 'C' }],
    notes: [{ above: 1000, text: 'Above 1 g a day, trials found a higher rate of atrial fibrillation (an irregular heartbeat).', src: ['gencer'], mark: 'R' }] },
  { id: 'ashwagandha', name: 'Ashwagandha', re: /ashwagandha|withania|ksm-?66|sensoril/i, unit: null,
    fits: { sleep: { text: 'A review of trials found a small improvement in sleep. The trials were short.', src: ['cheah'], mark: 'R' },
      stress: { text: 'The same review of trials found lower anxiety scores. The trials were short.', src: ['cheah'], mark: 'R' } },
    cautions: [{ flags: ['thyroid', 'meds'], text: 'In a trial it changed thyroid hormone levels, so it can interfere with a thyroid condition or thyroid medicine.', src: ['sharma', 'li2026'], mark: 'R' },
      { flags: ['liver'], text: 'Cases of liver injury have been reported with ashwagandha.', src: ['bjornsson', 'li2026'], mark: 'R' },
      { flags: ['kidney'], text: 'A safety review lists kidney problems among the groups at risk.', src: ['li2026'], mark: 'R' }],
    notes: [{ text: 'Cases of liver injury have been reported. Stop and see a doctor if your skin or eyes turn yellow or your urine turns dark.', src: ['bjornsson'], mark: 'R' },
      { text: 'A safety review advises against it in pregnancy.', src: ['li2026'], mark: 'R' }] },
  { id: 'melatonin', name: 'Melatonin', re: /melatonin/i, unit: null,
    fits: { sleep: { text: 'In trials people fell asleep about 7 minutes sooner and slept about 8 minutes longer. A small effect.', src: ['ferracioli'], mark: 'R' } },
    cautions: [{ flags: ['meds'], text: 'Melatonin can interact with some medicines. Ask your pharmacist.', src: ['convention'], mark: 'C' }],
    notes: [{ text: 'Safety with long-term use is still unclear. In some countries it is a pharmacy medicine.', src: ['besag'], mark: 'R' }] },
  { id: 'biotin', name: 'Biotin', re: /biotin|vitamin b7|\bb7\b/i, unit: null,
    little: { hair: { text: 'A review found little research to support biotin for hair or nails in healthy people. It may help only where there is a true deficiency.', src: ['patel'], mark: 'R' } },
    cautions: [{ flags: ['thyroid'], text: 'Biotin can make some blood tests read wrongly, including thyroid tests. Tell your doctor before any blood test.', src: ['liBiotin'], mark: 'R' }],
    notes: [{ text: 'Biotin can make some blood tests read wrongly. Tell your doctor or the lab that you take it before any blood test.', src: ['liBiotin'], mark: 'R' }] },
  { id: 'collagen', name: 'Collagen', re: /collagen/i, unit: null,
    little: { hair: { text: 'One review of trials found better skin hydration and elasticity. A larger 2025 review found no effect in the higher-quality trials and in those not paid for by companies.', src: ['myung', 'miranda'], mark: 'R' } } },
  { id: 'probiotic', name: 'Probiotics', re: /probiotic|lactobacill|bifidobacter|saccharomyces/i, unit: null,
    fits: { gut: { text: 'In healthy adults there is some evidence for stool consistency and bowel movement. It depends on the strain, which the app cannot check.', src: ['khalesi'], mark: 'R' } },
    little: { general: { text: 'In healthy adults, a review did not find that probiotics lastingly change gut bacteria.', src: ['khalesi'], mark: 'R' } } },
  { id: 'multi', name: 'Multivitamin', re: /multi-?vit|multi-?mineral|\bmulti\b|\ba-?z\b/i, unit: null,
    little: general(),
    notes: [{ text: 'Type the amounts from the label as ingredients so the app can add them to your other products.', src: ['judgement'], mark: 'J' }] },
  { id: 'vitc', name: 'Vitamin C', re: /vit(amin)?\.?\s*c\b|ascorb/i, unit: 'mg',
    little: general({ immunity: { text: 'A Cochrane review found regular vitamin C did not lower the number of colds in the general population. Colds were slightly shorter (about 8% in adults).', src: ['hemila'], mark: 'R' } }) },
  { id: 'vita', name: 'Vitamin A', re: /vit(amin)?\.?\s*a\b|retin(ol|yl)/i, unit: 'µg', iu: 0.3,
    ul: { max: 3000, who: 'EFSA, for adults, for preformed vitamin A (retinol)', basis: 'total', src: ['efsaA'] },
    little: general(),
    notes: [{ text: 'The upper level is for retinol. If part of the amount on your label is beta-carotene, the retinol amount is lower: check the label.', src: ['efsaA'], mark: 'R' }] },
  { id: 'betacarotene', name: 'Beta-carotene', re: /beta[- ]?carotene/i, unit: null,
    little: { general: { text: 'A US national panel concluded that the harms of beta-carotene supplements outweigh the benefits for heart disease and cancer.', src: ['uspstf'], mark: 'R' },
      heart: { text: 'A US national panel concluded that the harms of beta-carotene supplements outweigh the benefits for heart disease and cancer.', src: ['uspstf'], mark: 'R' } } },
  { id: 'vite', name: 'Vitamin E', re: /vit(amin)?\.?\s*e\b|tocopher/i, unit: 'mg',
    ul: { max: 300, who: 'EFSA, for adults', basis: 'total', src: ['efsaE'] },
    little: { general: { text: 'A review of trials found that high-dose vitamin E (400 IU a day or more) may raise the risk of death and should be avoided.', src: ['miller'], mark: 'R' },
      heart: { text: 'A review of trials found that high-dose vitamin E (400 IU a day or more) may raise the risk of death and should be avoided.', src: ['miller'], mark: 'R' } },
    cautions: [{ flags: ['meds'], text: "EFSA's upper level does not apply to people on blood-thinning or anti-platelet medicine. Ask your doctor or pharmacist.", src: ['efsaE'], mark: 'R' }] },
  { id: 'b6', name: 'Vitamin B6', re: /\bb[- ]?6\b|pyridox/i, unit: 'mg',
    ul: { max: 12, who: 'EFSA, for adults (the US uses a higher level)', basis: 'total', src: ['efsaB6'] },
    little: general() },
  { id: 'folate', name: 'Folic acid', re: /\bfol(ic acid|ic|ate|inic acid)\b|methyl-?folate|\b5-?mthf\b/i, unit: 'µg',
    ul: { max: 1000, who: 'EFSA, for adults, from supplements and fortified food', basis: 'supplements', src: ['efsaFol'] },
    little: general() },
  { id: 'selenium', name: 'Selenium', re: /selen/i, unit: 'µg',
    ul: { max: 255, who: 'EFSA, for adults', basis: 'total', src: ['efsaSe'] },
    little: general() },
  { id: 'calcium', name: 'Calcium', re: /calcium/i, unit: 'mg',
    ul: { max: 2500, who: 'EFSA, for adults, from food and supplements together', basis: 'total', src: ['efsaCa'] },
    little: general(),
    cautions: [KIDNEY, THYMED],
    notes: [{ text: 'A review of trials found more heart attacks in people given calcium supplements than in those given a dummy tablet.', src: ['bolland'], mark: 'R' }] },
  { id: 'vitk', name: 'Vitamin K', re: /vit(amin)?\.?\s*k\d?\b|menaquinone|phylloquinone|\bmk-?7\b/i, unit: null,
    cautions: [{ flags: ['meds'], text: 'Vitamin K works against warfarin-type blood thinners. A review found the studies of vitamin K from food disagree, so the standard advice stands: ask your doctor or pharmacist before taking it.', src: ['violi', 'convention'], mark: 'C' }] },
  { id: 'sjw', name: "St John's wort", re: /st\.?\s*john'?s?\s*wort|hypericum/i, unit: null, always: 'doctor',
    alwaysText: "St John's wort changes how the body handles many medicines, including the contraceptive pill, some antidepressants and transplant medicines. Check with a pharmacist before taking it, whatever else you take.",
    alwaysSrc: ['borrelli'] },
]);

/** The table row an ingredient name matches, or null. More specific rows are tried first. */
const ORDER = ['betacarotene', 'vitk', 'vite', 'vita', 'vitc', 'vitd', 'b12', 'b6', 'folate', 'biotin', 'creatine', 'caffeine', 'iron', 'magnesium', 'zinc', 'omega3', 'ashwagandha', 'melatonin', 'collagen', 'probiotic', 'selenium', 'calcium', 'sjw', 'multi', 'protein'];
export function match(name = '') {
  const s = String(name);
  for (const id of ORDER) { const k = TABLE.find(r => r.id === id); if (k.re.test(s)) return k; }
  return null;
}
/** Choices for the "pick from a list" form. */
export const CHOICES = Object.freeze(TABLE.map(k => ({ id: k.id, name: k.name, unit: k.unit || '' })));

const MASS = { g: 1000, mg: 1, 'µg': 0.001 };
const unitOf = u => String(u || '').trim().toLowerCase().replace(/^(μg|mcg|ug)$/, 'µg').replace(/^i\.?u\.?$/, 'iu');
/**
 * An amount in the row's own unit, or null when it cannot be converted safely.
 * IU is converted only where the factor is a fixed convention (vitamin D 1 µg = 40 IU; retinol 1 IU = 0.3 µg).
 * Vitamin E in IU is NOT converted: the factor depends on the form, which the app cannot know.
 */
export function toUnit(k, amount, unit) {
  const a = +amount, u = unitOf(unit);
  if (!k?.unit || !(a > 0) || !u) return null;
  if (u === 'iu') return k.iu ? a * k.iu : null;
  if (!(u in MASS)) return null;
  return a * MASS[u] / MASS[k.unit];
}
const round = v => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
const fmt = (v, u) => `${round(v).toLocaleString('en')} ${u}`;

/** "Vitamin D3 1000 IU, magnesium 100 mg; zinc 10mg" → [{ name, amount, unit }]. For typed text or text read from a label. */
export function parseLabel(text = '') {
  return String(text).replace(/(\d),(?=\d{3}\b)/g, '$1').split(/[,;\n]+/).map(part => { // "1,000 mg" is one amount, not two parts
    const p = part.trim(); if (!p) return null;
    const m = p.replace(/(\d),(\d{3})/g, '$1$2').match(/^(.*?)(\d+(?:\.\d+)?)\s*(mg|g|µg|μg|mcg|ug|i\.?u\.?)\b(.*)$/i);
    if (!m) return { name: p.replace(/\s+/g, ' '), amount: null, unit: '' };
    // "D3 1000 IU": the 3 belongs to the name, so the amount is the LAST number that has a unit.
    const all = [...p.replace(/(\d),(\d{3})/g, '$1$2').matchAll(/(\d+(?:\.\d+)?)\s*(mg|g|µg|μg|mcg|ug|i\.?u\.?)\b/gi)], last = all[all.length - 1];
    const name = p.replace(/(\d),(\d{3})/g, '$1$2').slice(0, last.index).replace(/[\s:–-]+$/, '').trim() || p.replace(last[0], '').trim();
    return { name: name.replace(/\s+/g, ' '), amount: +last[1], unit: unitOf(last[2]) === 'iu' ? 'IU' : unitOf(last[2]) };
  }).filter(x => x && x.name);
}

/* ---------- the person's list ---------- */
const uid = () => Math.random().toString(36).slice(2, 10);
export const list = S => (S.suppCheck?.items || []);
/**
 * Add a product. src: 'list' | 'typed' | 'photo'. A photo product starts unconfirmed and is not judged until
 * confirm() is called after the person has checked every line.
 */
export function add(S, { product = '', reason = 'general', perDay = 1, ingredients = [], src = 'typed' } = {}, now = Date.now()) {
  const ings = (ingredients || []).map(i => ({ name: String(i.name || '').trim().slice(0, 80), amount: +i.amount > 0 ? +i.amount : null, unit: i.unit || '' })).filter(i => i.name);
  const name = String(product || '').trim().slice(0, 80) || ings[0]?.name || '';
  if (!name || !ings.length) return null;
  const item = { id: uid(), product: name, reason: REASONS.some(r => r.id === reason) ? reason : 'general', perDay: Math.min(10, Math.max(1, Math.round(+perDay || 1))), ingredients: ings, src, confirmed: src !== 'photo', at: now };
  (S.suppCheck ||= { items: [] }).items.push(item);
  return item;
}
export function confirm(S, id) { const it = list(S).find(x => x.id === id); if (it) it.confirmed = true; return !!it; }
export function remove(S, id) { if (!S.suppCheck) return false; const n = S.suppCheck.items.length; S.suppCheck.items = S.suppCheck.items.filter(x => x.id !== id); return S.suppCheck.items.length < n; }
/** The older "My supplements" rows ({ name, dose, contains }) as products for this check. Nothing is saved. */
export function fromMine(mine = []) {
  return (mine || []).map(m => {
    const inside = parseLabel(m.contains || ''), own = parseLabel(`${m.name || ''} ${m.dose || ''}`)[0];
    const ingredients = inside.length ? inside : own ? [{ ...own, name: own.name || m.name }] : [{ name: m.name, amount: null, unit: '' }];
    return { product: m.name, reason: 'general', perDay: 1, ingredients, src: 'list' };
  }).filter(p => p.product);
}

/* ---------- what the food log shows ---------- */
export const FOOD = Object.freeze({ days: 14, minDays: 5, minEntries: 2 }); // [J] 5 or more logged days in the last 14; a day counts with 2+ entries
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
/**
 * @param log S.food.log entries ({ at, ref, opts: { grams }, protein })
 * @param o { now, MICRO: the food table's vitamins and minerals by "ing:<id>" (js/nutrition.js MICRO), weightKg, fishDays }
 * @returns { days, micro: { key: median a day }, proteinPerKg, fishDays } with null for anything not known.
 *   A food with no vitamin or mineral figures adds nothing, so the totals can only be too LOW: the app may fail to
 *   say "enough from food", but it cannot say it wrongly because of a gap in the table.
 */
export function foodIntake(log = [], { now = Date.now(), MICRO = {}, weightKg = null, fishDays = null } = {}) {
  const by = new Map();
  for (const e of log || []) {
    if (!(e?.at <= now) || now - e.at > FOOD.days * 864e5) continue;
    const d = new Date(e.at).toDateString(), day = by.get(d) || { n: 0, protein: 0, micro: {} };
    day.n++; day.protein += +e.protein || 0;
    const m = e.ref && MICRO[`${e.ref.t}:${e.ref.id}`], g = +e.opts?.grams;
    if (m && g > 0) for (const [k, v] of Object.entries(m)) if (v != null) day.micro[k] = (day.micro[k] || 0) + v * g / 100;
    by.set(d, day);
  }
  const days = [...by.values()].filter(d => d.n >= FOOD.minEntries);
  if (days.length < FOOD.minDays) return { days: days.length, micro: {}, proteinPerKg: null, fishDays: null };
  const keys = new Set(days.flatMap(d => Object.keys(d.micro))), micro = {};
  for (const k of keys) micro[k] = median(days.map(d => d.micro[k] || 0));
  return { days: days.length, micro, proteinPerKg: +weightKg > 0 ? median(days.map(d => d.protein)) / +weightKg : null, fishDays: fishDays == null ? null : +fishDays };
}

/* ---------- the check ---------- */
const FLAG_WORDS = { kidney: 'a kidney condition', liver: 'a liver condition', thyroid: 'a thyroid condition', heart: 'a heart or blood-pressure condition', meds: 'a regular medicine', pmos: 'PMOS (previously called PCOS)' };
const srcs = ids => [...new Set(ids || [])].map(id => SRC[id]).filter(Boolean);

/**
 * @param items  list(S) rows: [{ id, product, reason, perDay, ingredients: [{ name, amount, unit }], confirmed }]
 * @param c { age, minor, adult, sex, flags: [...], lifeStage, confirmedNone, trains: boolean, vitDLow: boolean,
 *            food: foodIntake() output, foodCaffeine: mg from today's logged drinks }
 * @returns { products: [{ id, product, reason, pending, rows: [{ name, key, verdict, label, text, notes: [], sources: [],
 *            total, unit, mark }] }], totals: [{ key, name, amount, unit, max, who, over, aboveLow, sources: [products] }],
 *            restricted: string|null, notes: [] }
 */
export function assess(items = [], c = {}) {
  const flags = new Set((c.flags || []).map(f => (f === 'pcos' ? 'pmos' : f)));
  const age = +c.age || null, minor = !!c.minor || (age != null && age < 18), noAge = !minor && age == null && c.adult !== true; // c.adult: an adult age band with no exact age
  const life = !!c.lifeStage || flags.has('pregnant');
  const all = minor ? 'Under 18, ask a parent and your doctor before taking any supplement. The app does not check doses for under-18s.'
    : life ? 'In pregnancy, while breastfeeding or when trying for a baby, your doctor or midwife decides what you take and how much.'
    : noAge ? 'Your age is not on file, so the app cannot check this for you. Add your age in your profile, and ask a pharmacist meanwhile.' : null;
  const live = (items || []).filter(p => p && p.confirmed !== false);

  // 1. Add up each nutrient across every confirmed product.
  const sum = {};
  for (const p of live) for (const i of p.ingredients || []) {
    const k = match(i.name); if (!k?.unit) continue;
    const a = toUnit(k, i.amount, i.unit); if (a == null) { (sum[k.id] ||= { amount: 0, sources: [], gaps: 0 }).gaps++; continue; }
    const t = (sum[k.id] ||= { amount: 0, sources: [], gaps: 0 }); t.amount += a * (p.perDay || 1); if (!t.sources.includes(p.product)) t.sources.push(p.product);
  }
  if (+c.foodCaffeine > 0 && sum.caffeine) { sum.caffeine.amount += +c.foodCaffeine; sum.caffeine.sources.push('drinks in your food log today'); }
  const totals = Object.entries(sum).filter(([, t]) => t.amount > 0).map(([key, t]) => {
    const k = TABLE.find(r => r.id === key), ul = k.ul || null;
    return { key, name: k.name, amount: round(t.amount), unit: k.unit, max: ul?.max ?? null, who: ul?.who || null, over: !!ul && t.amount > ul.max,
      aboveLow: !!ul?.low && t.amount > ul.low.max && t.amount <= ul.max ? ul.low : null, sources: t.sources, gaps: t.gaps, src: srcs(ul?.src) };
  }).sort((a, b) => b.over - a.over);
  const totalOf = id => totals.find(t => t.key === id) || null;

  // 2. One verdict per ingredient.
  const row = (p, i) => {
    const k = match(i.name), out = (verdict, text, o = {}) => ({ name: i.name, key: k?.id || null, verdict, label: VERDICTS[verdict], text, notes: o.notes || [], sources: srcs(o.src), mark: o.mark || null, total: o.total ?? null, unit: k?.unit || null });
    if (!k) return out('unknown', "This ingredient is not in the app's evidence table, so the app won't guess. Ask a pharmacist.");
    const t = totalOf(k.id), notes = [], src = [];
    const overText = t?.over ? `Across your products you take ${fmt(t.amount, t.unit)} a day${t.sources.length > 1 ? ` (${t.sources.join(' + ')})` : ''}. The upper level is ${fmt(t.max, t.unit)} a day (${t.who}).` : '';
    if (t?.over) src.push(...(k.ul.src || []));
    if (t?.aboveLow) { notes.push(`Your total of ${fmt(t.amount, t.unit)} a day is above ${t.aboveLow.who} (${fmt(t.aboveLow.max, t.unit)}), and within ${t.who} (${fmt(t.max, t.unit)}).`); src.push(...(t.aboveLow.src || [])); }
    if (k.unit && k.ul && toUnit(k, i.amount, i.unit) == null) notes.push(i.amount ? `The app could not convert "${i.amount} ${i.unit || ''}" for ${k.name}, so this amount is not in your total. Type it in ${k.unit} from the label.` : `No amount was given, so the app could not check ${k.name} against the upper level.`);
    for (const n of k.notes || []) if (n.above == null || (t && t.amount > n.above)) { notes.push(n.text); src.push(...n.src); }

    if (all) return out('doctor', all + (overText && !minor ? ' ' + overText : ''), { notes: minor ? [] : notes, src, total: t?.amount });
    if (k.always === 'doctor') {
      const high = k.safe && t && t.amount > k.safe.max ? ' The amount on your labels is above the level European food-safety experts consider safe for adults without medical advice.' : '';
      return out('doctor', k.alwaysText + high, { notes, src: [...src, ...(k.alwaysSrc || []), ...(high ? k.safe.src : [])], mark: 'R', total: t?.amount });
    }
    const hit = (k.cautions || []).filter(q => q.flags.some(f => flags.has(f)));
    if (hit.length) return out('doctor', `You told the app about ${[...new Set(hit.flatMap(q => q.flags.filter(f => flags.has(f))))].map(f => FLAG_WORDS[f]).join(' and ')}. ${hit.map(q => q.text).join(' ')}${overText ? ' ' + overText : ''}`, { notes, src: [...src, ...hit.flatMap(q => q.src)], mark: hit.every(q => q.mark === 'R') ? 'R' : 'C', total: t?.amount });
    // Nothing declared, and no "none of these" answer either: say what would change the verdict.
    if (c.confirmedNone !== true) for (const q of k.cautions || []) { notes.push(`If you have ${q.flags.map(f => FLAG_WORDS[f]).join(' or ')}: ${q.text}`); src.push(...q.src); }
    if (p.reason === 'advised') return out('advised', `A doctor or pharmacist told you to take this, so the app does not second-guess it.${overText ? ` ${overText} If they set this amount, follow them; if not, show them this.` : ''}`, { notes, src, total: t?.amount });
    if (t?.over) return out('over', `${overText} Bring it down, or ask a pharmacist.`, { notes, src, mark: 'R', total: t.amount });

    const f = k.food, fd = c.food || {};
    if (f?.micro && !flags.has('veg')) {
      const got = fd.micro?.[f.micro], need = f.ref[c.sex === 'female' ? 'female' : c.sex === 'male' ? 'male' : null] ?? Math.max(f.ref.male, f.ref.female);
      if (got != null && got >= need) return out('food', `On your ${fd.days} logged days your food gave about ${fmt(got, f.unit)} of ${k.name.toLowerCase()} a day (the middle day), at or above the reference amount of ${fmt(need, f.unit)}. Foods the app has no figures for are left out, so the true amount is likely higher.`, { notes, src: [...src, ...f.src], mark: 'R', total: t?.amount });
    }
    if (f?.protein && fd.proteinPerKg != null && fd.proteinPerKg >= f.protein) return out('food', f.text, { notes, src: [...src, ...f.src], mark: 'R', total: t?.amount });
    if (f?.fish && fd.fishDays != null && fd.fishDays >= f.fish) return out('food', f.text, { notes, src: [...src, ...f.src], mark: 'J', total: t?.amount });

    const need = { trains: !!c.trains, veg: flags.has('veg'), lowD: flags.has('lowSun') || c.vitDLow === true };
    const any = k.fits?.any, mine = k.fits?.[p.reason];
    if (any && need[any.needs]) return out('fits', any.text, { notes, src: [...src, ...any.src], mark: any.mark, total: t?.amount });
    if (mine && (!mine.needs || need[mine.needs])) return out('fits', mine.text, { notes, src: [...src, ...mine.src], mark: mine.mark, total: t?.amount });
    if (mine?.needs === 'trains') return out('little', `The evidence for ${k.name.toLowerCase()} is in people who train. The app has no training sessions logged for you in the last four weeks, so it cannot say this fits.`, { notes, src: [...src, ...mine.src], mark: 'J', total: t?.amount });
    const no = k.little?.[p.reason];
    if (no) return out('little', no.text, { notes, src: [...src, ...no.src], mark: no.mark, total: t?.amount });
    const reason = REASONS.find(r => r.id === p.reason)?.label.toLowerCase() || 'that reason';
    return out('unknown', `${k.name} is in the app's table, but the app has no checked study for "${reason}", so it won't guess whether it helps.`, { notes, src, total: t?.amount });
  };

  const products = (items || []).filter(Boolean).map(p => (p.confirmed === false
    ? { id: p.id, product: p.product, reason: p.reason, pending: true, rows: [] }
    : { id: p.id, product: p.product, reason: p.reason, pending: false, rows: (p.ingredients || []).map(i => row(p, i)) }));
  const notes = ['Supplements add to a good diet; they do not replace it. This check is general information from published studies, not medical advice.'];
  if (!all && c.confirmedNone !== true && ![...flags].some(f => FLAG_WORDS[f])) notes.push("You haven't told the app whether any health condition or regular medicine applies to you. Until you do, read the \"If you have…\" lines under each item.");
  return { products, totals: all && minor ? [] : totals, restricted: all, notes };
}

/** One line per verdict for a summary: { fits: n, little: n, … } over confirmed products. */
export function counts(result) {
  const n = {}; for (const p of result?.products || []) for (const r of p.rows) n[r.verdict] = (n[r.verdict] || 0) + 1; return n;
}
