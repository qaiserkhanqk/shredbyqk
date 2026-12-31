// Condition-aware eating (audit fixes, 23 Dec 2026; audit 03 finding 1; QK: "build everything according to medical
// conditions"). Reads the shared health profile (js/health-profile.js) and turns declared conditions and medicines into
// food rules, in the two tiers of the build brief:
//
//   GUARDS    safer-by-default rules. They only make the app more cautious (cap a calorie cut, keep a food out, stop a
//             push, order lower-salt dishes first, add "check with your doctor or dietitian"). They act at once.
//   PATTERNS  prescriptive rules: what to eat, in amounts, for a condition. Each is written complete with its source and
//             listed in docs/clinical-review/nutrition.md. A pattern changes the plan ONLY when its id has a record in
//             REVIEWED below (a named dietitian or doctor, with a date). Until then the member sees it as general
//             information with "ask your doctor or dietitian", never as their plan.
//
// Sources were checked live on 22–23 Dec 2026 (PubMed / publisher pages); see docs/clinical-review/nutrition.md for the
// full list. [J] marks coaching judgement. Nothing here names, confirms or manages a disease: it is food ordering,
// exclusions and caution lines for what the member has told the app.
// Pure: no DOM, storage or clock. Tested by tests/nutrition-conditions.test.mjs.
import { healthFlagsOf, FOOD_DETAILS } from './health-profile.js';
import * as HP from './health-profile.js'; // cycleConditions comes with the Cycle branch: read this way so the app still starts without it
import { dropNoneIfDeclared } from './health-intake.js';

/* ---------- The food-relevant conditions and medicines ---------- */
// The sign-up health question (js/health-profile.js CONDITIONS) stores the broad ids: diabetes, bp, cardiac, heart,
// kidney, thyroid, pmos, anaemia, liver, pregnant, meds. Food needs a little more detail, asked in Food settings
// ("Health details for food") and stored in the same place (S.profile.healthFlags), so every department can read them.
// NEW ids (23 Dec 2026, nutrition): diabetesT1, diabetesT2, prediabetes, cholesterol, gout, coeliac, ibs, breastfeeding,
// insulin, sulfonylurea, warfarin, levothyroxine, bpMedsK. They are listed here, not in js/health-profile.js, so the
// journey helper's file merges cleanly; healthFlagsOf() returns them like any other flag.
export { FOOD_DETAILS }; // the list lives with the shared reader since 26 Dec 2026 (js/health-profile.js, audit J03)
export const FOOD_DETAIL_IDS = Object.freeze(FOOD_DETAILS.map(d => d.id));
/** Plain names for the one line on the plan screen. */
export const LABELS = Object.freeze({
  diabetes: 'diabetes', diabetesT1: 'type 1 diabetes', diabetesT2: 'type 2 diabetes', prediabetes: 'prediabetes', bp: 'high blood pressure',
  cholesterol: 'high cholesterol', kidney: 'kidney disease', pmos: 'PCOS', thyroid: 'a thyroid condition', gout: 'gout', coeliac: 'coeliac disease',
  ibs: 'IBS', anaemia: 'anaemia', pregnant: 'pregnancy or breastfeeding', breastfeeding: 'breastfeeding', liver: 'a liver condition', cardiac: 'a heart condition',
  hypoMeds: 'a medicine that can cause low blood sugar', warfarin: 'warfarin', levothyroxine: 'levothyroxine', bpMeds: 'blood-pressure medicine',
});

// Medicines recognised in the member's own words (S.profile.meds). Recognising one only ever adds caution.
// bpMedsK: blood-pressure medicines that can raise potassium (ACE inhibitors, ARBs, spironolactone; ESC 2024).
const MED_WORDS = Object.freeze({
  insulin: /\b(insulin|lantus|glargine|basaglar|toujeo|tresiba|degludec|levemir|detemir|novorapid|novomix|humalog|humulin|mixtard|actrapid|insulatard|ryzodeg|apidra|fiasp)\b/i,
  sulfonylurea: /\b(sulph?onylureas?|gliclazide|diamicron|glimepiride|amaryl|getryl|glibenclamide|glyburide|daonil|glipizide|minidiab|repaglinide|nateglinide)\b/i,
  warfarin: /\b(warfarin|coumadin|marevan|acenocoumarol|sintrom)\b/i,
  levothyroxine: /\b(levothyroxine|l-?thyroxine|thyroxine|eltroxin|synthroid|euthyrox|thyronorm|thyrox)\b/i,
  bpMedsK: /\b(lisinopril|ramipril|enalapril|perindopril|captopril|losartan|valsartan|telmisartan|candesartan|irbesartan|olmesartan|spironolactone|eplerenone|amiloride)\b/i,
  bpMeds: /\b(amlodipine|nifedipine|lisinopril|ramipril|enalapril|perindopril|captopril|losartan|valsartan|telmisartan|candesartan|irbesartan|olmesartan|spironolactone|eplerenone|amiloride|hydrochlorothiazide|indapamide|chlorthalidone|bisoprolol|atenolol|metoprolol|carvedilol|nebivolol|blood ?pressure (tablet|medicine|medication)s?)\b/i,
  diabetesMeds: /\b(metformin|glucophage|sitagliptin|januvia|vildagliptin|galvus|empagliflozin|jardiance|dapagliflozin|forxiga|semaglutide|ozempic|rybelsus|liraglutide|victoza|pioglitazone|diabetes (tablet|medicine|medication)s?)\b/i,
});
const medsText = p => (typeof p?.meds === 'string' ? p.meds : Array.isArray(p?.meds) ? p.meds.map(m => (typeof m === 'string' ? m : m?.name || '')).join(', ') : '');

/**
 * Every food-relevant flag for this person: the shared health profile, the detail ids, medicines recognised in their
 * own words, and pregnancy or breastfeeding said on any screen. opts.cycleStatus: the Cycle status when known.
 * @returns {Set<string>}
 */
export function foodFlags(S, { cycleStatus = null } = {}) {
  const p = S?.profile || {}, f = new Set(healthFlagsOf(S)), text = medsText(p);
  for (const [id, rx] of Object.entries(MED_WORDS)) if (text && rx.test(text)) f.add(id);
  for (const d of FOOD_DETAILS) if (f.has(d.id)) for (const x of d.implies || []) f.add(x);
  if (f.has('heart') && !f.has('cardiac')) f.add('bp'); // the older single tick "heart or blood pressure": the cautious reading for food is both
  if (f.has('bpMedsK')) f.add('bpMeds');
  if (f.has('bpMeds') || f.has('betaBlockers')) f.add('bp');
  if (f.has('thyroidMeds')) f.add('thyroid');
  if (f.has('insulin') || f.has('sulfonylurea') || f.has('diabetesMeds') || f.has('diabetesT1') || f.has('diabetesT2')) f.add('diabetes');
  if (p.pregnant === true || cycleStatus === 'pregnant') f.add('pregnant');
  if (p.breastfeeding === true || cycleStatus === 'postpartum' && p.breastfeeding !== false && f.has('breastfeeding')) f.add('breastfeeding');
  if (Object.values(p.lifeStageFrom || {}).some(v => v?.pregnant === true)) f.add('pregnant');
  if (Object.values(p.lifeStageFrom || {}).some(v => v?.breastfeeding === true)) f.add('breastfeeding');
  if (cycleStatus === 'pmos') f.add('pmos');
  if (cycleStatus === 'thyroid') f.add('thyroid');
  for (const c of HP.cycleConditions?.() || []) f.add(c); // PMOS or thyroid ticked in Cycle beside the pill or perimenopause (29 Dec 2026): on-phone checks only, never sent
  // A medicine that can cause low blood sugar: insulin or a sulfonylurea, type 1 diabetes (always on insulin), or a
  // diabetes medicine the app cannot name (ticked under Home settings, or "diabetes" with a medicine it did not
  // recognise). Unknown is treated as the cautious case. Metformin-type medicines alone do not set it.
  const named = f.has('insulin') || f.has('sulfonylurea') || f.has('diabetesT1');
  const unknownMed = f.has('diabetes') && !named && (p.health?.diabetesMeds === true || (f.has('meds') && !MED_WORDS.diabetesMeds.test(text)));
  if (named || unknownMed) f.add('hypoMeds');
  return f;
}

/* ---------- Tier 1: guards (act now) ---------- */
export const DOCTOR = 'Check with your doctor or dietitian.';
// [J] 10% under the daily burn is the app's "gentle" cut: small enough that a medicine dose set for the usual intake is
// unlikely to be far off. ADA Standards of Care 2026, section 5 (PMID 41358898): people on insulin or secretagogues
// "should be medically monitored" during fasting, and medicines "may need to be adjusted to prevent hypoglycemia" when
// carbohydrate is cut. The member lifts the cap by saying their doctor has agreed the plan (S.profile.doctorAgreedCut).
export const HYPO_CUT_CAP = 0.10;
/** The guards, each with the one sentence shown and its source. when(f): the flags that switch it on. */
export const GUARDS = Object.freeze([
  { id: 'hypoMeds.noBigCut', when: f => f.has('hypoMeds'), src: 'ADA Standards of Care 2026 §5, PMID 41358898; cap size [J]',
    text: 'You take a medicine that can cause low blood sugar, so the app keeps any calorie cut small and builds no fasting or very-low-carb plan until your doctor has agreed it. Never skip a meal to hit a number.' },
  { id: 'diabetes.doctor', when: f => f.has('diabetes') && !f.has('hypoMeds'), src: 'ADA Standards of Care 2026 §5, PMID 41358898',
    text: 'With diabetes, tell your doctor or dietitian before a big change in how much you eat or in your carbohydrates: medicines may need to change with it.' },
  { id: 'prediabetes.doctor', when: f => f.has('prediabetes') && !f.has('diabetes'), src: '[J] caution line',
    text: `With prediabetes, the plan stays a normal balanced plan. ${DOCTOR}` },
  { id: 'kidney.protein', when: f => f.has('kidney'), src: 'KDIGO 2024 CKD guideline, PMID 38490803 (avoid high protein intake; 0.8 g/kg/day in CKD G3–G5)',
    text: 'With kidney disease the app sets no high-protein target, suggests no creatine and does not push high-potassium foods, salt substitutes or extra fluid. Your kidney doctor or dietitian sets your real amounts.' },
  { id: 'bp.salt', when: f => f.has('bp'), src: 'ESC 2024 hypertension guideline, PMID 39210715 (sodium about 2 g a day or less)',
    text: 'For blood pressure, the plan leads with dishes usually made with less salt, and the app does not suggest salt or electrolyte drinks. Cook with less salt and go easy on achar, chutney, packet masala and salted snacks.' },
  { id: 'bpMedsK.potassium', when: f => f.has('bpMedsK'), src: 'ESC 2024 hypertension guideline, PMID 39210715 (monitor potassium with ACE inhibitors, ARBs, spironolactone)',
    text: 'Your blood-pressure medicine can raise potassium, so the app does not push potassium-rich foods or salt substitutes. Ask your doctor before using a "low-sodium" salt.' },
  { id: 'cholesterol.doctor', when: f => f.has('cholesterol'), src: '[J] caution line',
    text: `With high cholesterol, the plan is built as usual from the foods you pick. ${DOCTOR}` },
  { id: 'gout.purines', when: f => f.has('gout'), src: 'ACR 2020 gout guideline, PMID 32391934 (limit purine intake, alcohol and high-fructose corn syrup: conditional)',
    text: 'For gout, the app keeps organ meats (kaleji, gurda, maghaz) and shellfish out of your plan and ideas, and does not lead with red meat. Keep sweet fizzy drinks occasional.' },
  { id: 'coeliac.gluten', when: f => f.has('coeliac'), src: 'ACG 2023 coeliac guideline, PMID 36602836; NICE NG20 (lifelong gluten-free diet; only gluten-free oats)',
    text: 'For coeliac disease, wheat, barley and ordinary oats are kept out of your plan and ideas. The app reads ingredient lists, not kitchens: always check labels and ask how food was made.' },
  { id: 'ibs.doctor', when: f => f.has('ibs'), src: 'McKenzie 2016 BDA IBS guideline, PMID 27272325 (a low-FODMAP diet is dietitian-led)',
    text: 'With IBS, the plan does not cut out food groups for you. A low-FODMAP diet should be done with a dietitian, not from an app.' },
  { id: 'anaemia.doctor', when: f => f.has('anaemia'), src: '[J] the app never doses iron (js/supplements.js)',
    text: 'With anaemia, the app never suggests an iron dose: your doctor decides that from a blood count and ferritin test.' },
  { id: 'pregnant.food', when: f => f.has('pregnant') || f.has('breastfeeding'), src: 'NHS foods to avoid in pregnancy (liver); ACOG CO 462, PMID 20664420 and EFSA 2015 (caffeine under 200 mg a day)',
    text: 'In pregnancy and while breastfeeding there is no calorie cut. In pregnancy, liver dishes are kept out; keep tea and coffee to about two cups a day. Your doctor or midwife decides the rest.' },
  { id: 'warfarin.steady', when: f => f.has('warfarin'), src: 'Violi 2016 systematic review, PMID 26962786 (keep vitamin K intake stable; restriction is not a valid strategy)',
    text: 'With warfarin, keep green leafy vegetables (palak, saag, methi) about the same from week to week rather than cutting them out, and tell your clinic before a big change in diet. The app will not suddenly add or remove them.' },
  { id: 'levothyroxine.timing', when: f => f.has('levothyroxine'), src: 'ATA 2014 hypothyroidism guideline, PMID 25266247 (taken consistently, away from food, calcium and iron)',
    text: 'Take your thyroid tablet the way your doctor told you, at the same time each day, and keep calcium or iron tablets well apart from it. Ask your pharmacist about timing.' },
  { id: 'thyroid.doctor', when: f => f.has('thyroid') && !f.has('levothyroxine'), src: '[J] caution line',
    text: `With a thyroid condition, the app suggests no iodine, kelp or "thyroid support" products. ${DOCTOR}` },
  { id: 'pmos.noRestrict', when: f => f.has('pmos'), src: '2023 International PCOS guideline, PMID 37580314 (no one diet type is better; avoid unduly restrictive diets)',
    text: 'With PCOS no single diet has been shown to be better than another, so the plan stays balanced and the app builds nothing extreme.' },
  { id: 'liver.doctor', when: f => f.has('liver'), src: '[J] caution line',
    text: `With a liver condition, the app suggests no herbal or "detox" products. ${DOCTOR}` },
]);

// Plan foods (js/dietplan.js FOODS ids). [J] lists: the app's working judgement of everyday desi dishes.
const SALTY = ['lassi', 'chanaChaat', 'seekhKebab', 'shamiKebab', 'reshmiKebab', 'biryani', 'paratha', 'alooParatha']; // usually made with more salt (salted lassi, chaat masala, kebab and biryani masala)
const HIGH_K = ['banana', 'dates', 'orange', 'avocado', 'lassi', 'sweetLassi']; // potassium-rich foods the app would otherwise suggest freely
const RED = ['beef', 'mutton', 'qeema', 'muttonKarahi', 'seekhKebab', 'shamiKebab'];

/**
 * What the declared conditions change right now. Every field only removes, caps or re-orders.
 * @returns {{ flags:Set, active:object[], lines:string[], considered:string[], cutCap:number|null, noFastingPlan:boolean,
 *   noProteinBoost:boolean, noCreatine:boolean, noPotassiumPush:boolean, noSaltDrinks:boolean, fluidLimit:boolean,
 *   avoid:string[], noTags:string[], refuse:string[], later:string[] }}
 */
export function guardsOf(S, opts = {}) {
  const f = foodFlags(S, opts), p = S?.profile || {}, active = GUARDS.filter(g => g.when(f));
  const agreed = p.doctorAgreedCut === true;
  const out = {
    flags: f, active, lines: active.map(g => g.text),
    cutCap: f.has('hypoMeds') && !agreed ? HYPO_CUT_CAP : null,
    // A fasting plan (Ramadan plan shape, saving calories up for an event) is a medical decision with these.
    noFastingPlan: (f.has('hypoMeds') && !agreed) || f.has('diabetes') || f.has('kidney') || f.has('pregnant') || f.has('breastfeeding')
      || Object.values(p.lifeStageFrom || {}).some(v => v?.postpartum === true), // 23 Dec 2026 (female brief, LS-FAST-1 [J]): recovering after a birth too; only ever blocks the app's own fasting plan
    noProteinBoost: f.has('kidney'), noCreatine: f.has('kidney'),
    noPotassiumPush: f.has('kidney') || f.has('bpMedsK'),
    noSaltDrinks: f.has('kidney') || f.has('bp') || f.has('cardiac') || f.has('heart'),
    fluidLimit: !!p.fluidLimit || f.has('kidney') || f.has('cardiac') || f.has('heart') || f.has('bpMeds'), // the same rule as js/brain-today.js fluidText
    avoid: f.has('coeliac') ? ['gluten'] : [],
    noTags: [...(f.has('gout') ? ['organ', 'shellfish'] : []), ...(f.has('pregnant') ? ['liver'] : []), ...(f.has('coeliac') ? ['oats'] : [])],
    refuse: [],
    later: [...new Set([...(f.has('bp') ? SALTY : []), ...(f.has('kidney') || f.has('bpMedsK') ? HIGH_K : []), ...(f.has('gout') ? RED : [])])],
  };
  out.considered = consideredOf(f);
  return out;
}
// Conditions whose guard changes the calories, the foods or their order. The others only bring a caution, and the plan says so:
// it used to read "takes into account: diabetes" over meals identical to anyone's (user test, 30 Dec 2026).
const CHANGES = new Set(['hypoMeds', 'bp', 'kidney', 'gout', 'coeliac', 'pregnant', 'breastfeeding']);
function consideredOf(f, keep = () => true) {
  const ids = ['hypoMeds', 'diabetesT1', 'diabetesT2', 'diabetes', 'prediabetes', 'bp', 'cholesterol', 'kidney', 'pmos', 'thyroid', 'gout', 'coeliac', 'ibs', 'anaemia', 'pregnant', 'breastfeeding', 'liver', 'warfarin', 'levothyroxine'];
  let on = ids.filter(id => f.has(id));
  if (on.includes('diabetesT1') || on.includes('diabetesT2')) on = on.filter(id => id !== 'diabetes');
  if (on.includes('pregnant')) on = on.filter(id => id !== 'breastfeeding');
  if (on.includes('levothyroxine')) on = on.filter(id => id !== 'thyroid');
  return on.filter(keep).map(id => LABELS[id]);
}
/** The one line for the plan screen, or '' when nothing is declared. */
export function planLine(S, opts = {}) {
  // A cut her doctor has agreed is no longer held back, so the medicine changes nothing in the plan. opts.bloods: an accepted
  // blood-result change is already moving foods, so "not changed" would be untrue (independent check, 30 Dec 2026).
  const g = guardsOf(S, opts), f = g.flags, changes = id => CHANGES.has(id) && !(id === 'hypoMeds' && g.cutCap == null), yes = consideredOf(f, changes), no = opts.bloods ? [] : consideredOf(f, id => !changes(id));
  if (!yes.length && !no.length && !(opts.bloods && g.considered.length)) return '';
  const list = c => (c.length > 1 ? `${c.slice(0, -1).join(', ')} and ${c[c.length - 1]}` : c[0]);
  return `${yes.length ? `This plan takes into account: ${list(yes)}. ` : ''}${opts.bloods ? 'Your blood results already move some foods up or down. ' : ''}${no.length ? `Your meals are not changed for ${list(no)}. ` : ''}Your doctor or dietitian sets your treatment.`;
}

/** Plan answers with the guards applied: allergens, kinds and foods kept out. Never removes a rule the member set. */
export function applyToAnswers(a = {}, S, opts = {}) {
  const g = guardsOf(S, opts);
  return { ...a, avoid: [...new Set([...(a.avoid || []), ...g.avoid])], noTags: [...new Set([...(a.noTags || []), ...g.noTags])], refuse: [...new Set([...(a.refuse || []), ...g.refuse])] };
}
/** Food rules ({ diet, avoid, noTags }) with the guards applied, for every one-tap suggestion. */
export function applyToRules(rules = {}, S, opts = {}) {
  const g = guardsOf(S, opts);
  return { ...rules, avoid: [...new Set([...(rules.avoid || []), ...g.avoid])], noTags: [...new Set([...(rules.noTags || []), ...g.noTags])] };
}
/** Re-order each meal's options: an option built on a "later" food moves behind the others. Amounts never change. */
export function rankPlan(plan, S, opts = {}) {
  if (!plan?.meals) return plan;
  const g = guardsOf(S, opts), pat = approvedTweaks(S, opts), later = new Set([...g.later, ...pat.later]), first = new Set(pat.first);
  if (!later.size && !first.size) return plan;
  const score = o => { const ids = (o.items || []).map(i => i.id); return (ids.some(id => later.has(id)) ? 1 : 0) - (ids.some(id => first.has(id)) ? 0.5 : 0); };
  for (const m of plan.meals) m.options = (m.options || []).map((o, i) => ({ o, i })).sort((x, y) => score(x.o) - score(y.o) || x.i - y.i).map(x => x.o);
  return plan;
}

/* ---------- Tier 2: patterns (act only when reviewed) ---------- */
// first / later: plan foods (js/dietplan.js FOODS ids) the pattern would lead with or move back once it is reviewed.
// Amounts quoted are the guideline's; nothing here is a dose of a medicine or supplement.
export const PATTERNS = Object.freeze([
  { id: 'diabetes.pattern', when: f => f.has('diabetes') || f.has('prediabetes'), title: 'Eating with diabetes or prediabetes',
    rule: 'No single mix of carbohydrate, protein and fat is best. Spread carbohydrate evenly across meals; choose high-fibre, less-processed carbohydrate (daal, chana, rajma, whole-wheat roti, oats, fruit) and aim for at least 14 g of fibre per 1,000 kcal; water in place of sweet drinks. With a fixed insulin dose, keep carbohydrate similar from day to day.',
    src: 'ADA Standards of Care in Diabetes 2026, section 5 (Rec 5.24, 5.28), PMID 41358898, doi 10.2337/dc26-S005',
    first: ['daal', 'daalMoong', 'cholay', 'rajma', 'oats', 'roti', 'salad', 'chanaChaat'], later: ['sweetLassi', 'mithai', 'kheer', 'cornflakes'], even: true, fibrePer1000: 14 },
  { id: 'bp.pattern', when: f => f.has('bp'), title: 'Eating for blood pressure',
    rule: 'Keep sodium to about 2 g a day or less (about 5 g, one teaspoon, of salt in everything you eat). More vegetables, fruit, daal and low-fat dairy. A potassium-enriched salt only if your doctor agrees, and not with kidney disease or a medicine that raises potassium.',
    src: 'ESC 2024 hypertension guideline (McEvoy), PMID 39210715, doi 10.1093/eurheartj/ehae178; WHO 2012 sodium guideline (<2 g sodium a day)',
    first: ['daal', 'daalMoong', 'sabzi', 'salad', 'dahi', 'fish'], later: SALTY, sodiumMaxMg: 2000 },
  { id: 'cholesterol.pattern', when: f => f.has('cholesterol'), title: 'Eating for cholesterol',
    rule: 'Saturated fat under 7% of calories (less ghee, butter, cream, fatty meat and fried food; oil in place of ghee); no trans fat; 25–40 g of fibre a day, with oats, daal and chana for soluble fibre; fish twice a week.',
    src: '2019 ESC/EAS dyslipidaemia guideline (Mach 2020), PMID 31504418, doi 10.1093/eurheartj/ehz455',
    first: ['oats', 'daal', 'daalMoong', 'cholay', 'rajma', 'fish', 'salmon', 'salad'], later: ['paratha', 'alooParatha', 'andaFry', 'muttonKarahi', 'qeema', 'mithai', 'kheer'], satFatPct: 7, fibreG: [25, 40] },
  { id: 'kidney.pattern', when: f => f.has('kidney'), title: 'Eating with kidney disease',
    rule: 'Protein about 0.8 g per kg of body weight a day in CKD stages 3 to 5 (not for children, and frail older adults may need more); sodium under 2 g a day; limit potassium-rich processed foods only if your blood potassium has run high. Your renal dietitian sets the real figures.',
    src: 'KDIGO 2024 CKD guideline (Rec 3.3.1.1, 3.3.2.1, PP 3.11.5.2), PMID 38490803, doi 10.1016/j.kint.2023.10.018',
    first: [], later: SALTY, proteinGPerKg: 0.8, sodiumMaxMg: 2000 },
  { id: 'pmos.pattern', when: f => f.has('pmos'), title: 'Eating with PCOS',
    rule: 'Any balanced, sustainable way of eating; no diet type is better than another. Regular meals with protein and high-fibre carbohydrate. Inositol "could be considered" by personal choice: limited benefit, limited harm; a doctor or pharmacist decides with you.',
    src: '2023 International Evidence-based Guideline for PCOS (Teede), PMID 37580314, doi 10.1210/clinem/dgad463',
    first: ['daal', 'cholay', 'rajma', 'oats', 'salad'], later: ['sweetLassi', 'mithai'] },
  { id: 'gout.pattern', when: f => f.has('gout'), title: 'Eating with gout',
    rule: 'Limit purine-rich foods (organ meats, shellfish, large portions of red meat), alcohol and drinks sweetened with high-fructose corn syrup. Low-fat dairy, daal, eggs and chicken in normal portions; steady weight loss if overweight. Vitamin C tablets are not recommended for gout.',
    src: '2020 American College of Rheumatology gout guideline (FitzGerald), PMID 32391934, doi 10.1002/acr.24180',
    first: ['dahi', 'greekYogurt', 'milk', 'eggs', 'boiledEgg', 'daal', 'daalMoong'], later: RED },
  { id: 'coeliac.pattern', when: f => f.has('coeliac'), title: 'Eating with coeliac disease',
    rule: 'A strict gluten-free diet for life: no wheat (atta, maida, suji), barley or rye. Rice, makai, bajra, jowar, besan, daal, potatoes are naturally gluten-free. Gluten-free oats can be included, watching how you feel. Regular follow-up with your doctor.',
    src: 'ACG 2023 coeliac guideline (Rubio-Tapia), PMID 36602836, doi 10.14309/ajg.0000000000002075; NICE NG20 (2015)',
    first: ['rice', 'besanChilla', 'daal', 'daalMoong', 'cholay'], later: [] },
  { id: 'ibs.pattern', when: f => f.has('ibs'), title: 'Eating with IBS',
    rule: 'First step: regular meals without long gaps; tea and coffee up to 3 cups a day; fresh fruit up to 3 portions (about 80 g each) a day; go easy on fried and very spicy food. Second step, only with a dietitian: a low-FODMAP diet.',
    src: 'McKenzie 2016, British Dietetic Association IBS guideline, PMID 27272325, doi 10.1111/jhn.12385; NICE CG61',
    first: [], later: ['chanaChaat', 'paratha', 'alooParatha'] },
  { id: 'anaemia.pattern', when: f => f.has('anaemia'), title: 'Eating with iron-deficiency anaemia',
    rule: 'Iron-rich dishes most days (qeema, palak gosht, cholay, daal, rajma; kaleji unless pregnant), with lemon or fruit at the same meal; tea and coffee an hour away from meals. Iron tablets only as your doctor prescribes.',
    src: '[J] food-first pattern, the same foods as the unreviewed blood rule "ironFoods" (js/bloods-rules.js); iron reference intake 18 mg (women 19–50) vs 8 mg (men), IOM 2001',
    first: ['qeema', 'beef', 'mutton', 'cholay', 'daal', 'rajma', 'palakPaneer', 'chanaChaat'], later: [] },
  { id: 'pregnant.pattern', when: f => f.has('pregnant'), title: 'Eating in pregnancy',
    rule: 'No extra energy is needed in the first trimester; about 340 kcal a day more in the second and about 450 kcal more in the third. Caffeine under 200 mg a day. No liver or liver products; no vitamin A supplements unless prescribed.',
    src: 'Energy: Institute of Medicine DRI 2005, as cited by Most 2019 (PMID 31390778): primary table not opened; caffeine: ACOG Committee Opinion 462, PMID 20664420; liver: NHS "Foods to avoid in pregnancy"',
    first: [], later: [], extraKcal: { t2: 340, t3: 450 } },
  { id: 'breastfeeding.pattern', when: f => f.has('breastfeeding'), title: 'Eating while breastfeeding',
    rule: 'About 330 kcal a day more in the first six months and about 400 kcal more after that; about 700 ml more fluid a day; caffeine up to 200 mg a day.',
    src: 'Energy: Institute of Medicine DRI 2005 (secondary source only: needs checking against the primary table); water: EFSA 2010, doi 10.2903/j.efsa.2010.1459; caffeine: EFSA 2015, doi 10.2903/j.efsa.2015.4102',
    first: [], later: [], extraKcal: { m0_6: 330, m7_12: 400 } },
  { id: 'warfarin.pattern', when: f => f.has('warfarin'), title: 'Eating with warfarin',
    rule: 'Do not avoid vitamin K foods; eat a steady amount of green leafy vegetables each week and avoid sudden large changes. Tell the anticoagulation clinic about any new supplement or diet.',
    src: 'Violi 2016 systematic review, Medicine (Baltimore), PMID 26962786, doi 10.1097/MD.0000000000002895', first: [], later: [] },
  { id: 'levothyroxine.pattern', when: f => f.has('levothyroxine'), title: 'Food and levothyroxine',
    rule: 'Take it at the same time each day on an empty stomach: 30–60 minutes before breakfast, or at bedtime at least 3 hours after the evening meal. Keep calcium and iron supplements about 4 hours away from it.',
    src: 'ATA 2014 hypothyroidism guideline (Jonklaas), PMID 25266247, doi 10.1089/thy.2014.0028. Exact timing wording seen in secondary sources only (Mahzari 2023, PMID 36818804): confirm against the full text', first: [], later: [] },
  { id: 'ramadan.diabetes', when: f => f.has('diabetes'), title: 'Fasting in Ramadan with diabetes',
    rule: 'See your doctor 6–8 weeks before Ramadan for a risk assessment and medicine changes. If you fast: check blood glucose through the day (it does not break the fast) and end the fast if it is under 70 mg/dL (3.9 mmol/L) or over 300 mg/dL, or you feel unwell. Do not skip sehri.',
    src: 'IDF-DAR Practical Guidelines 2021 (Hassanein 2022), PMID 35016991, doi 10.1016/j.diabres.2021.109185 (numbers seen via ADA 2026 Table 5.3 and a secondary source); ADA 2026 Rec 5.32–5.33', first: [], later: [] },
]);
export const PATTERN = Object.freeze(Object.fromEntries(PATTERNS.map(p => [p.id, p])));
// Review record for each pattern, exactly as js/bloods-rules.js does it. A pattern acts on the plan ONLY when its
// record names who reviewed it and when. Fill a record in only after a named dietitian or doctor has genuinely reviewed
// that rule (docs/clinical-review/nutrition.md); never to make a test pass or a screen look finished.
const REVIEWED = Object.freeze({ /* e.g. 'bp.pattern': { by: 'Name, registration no.', reg: '…', on: '2027-01-15' } */ });
export const RULE_REVIEW = Object.freeze(Object.fromEntries(PATTERNS.map(p => [p.id, Object.freeze(REVIEWED[p.id]?.by && REVIEWED[p.id]?.on ? { status: 'approved', ...REVIEWED[p.id] } : { status: 'not-reviewed', by: null, reg: null, on: null })])));
export const ruleApproved = id => RULE_REVIEW[id]?.status === 'approved';
export const NOT_REVIEWED = 'General information, not your plan yet: a dietitian has not reviewed this for the app. Ask your doctor or dietitian.';

/** The patterns that apply to this person: [{ ...pattern, approved }]. Unapproved ones are for information only. */
export function patternsFor(S, opts = {}) {
  const f = foodFlags(S, opts);
  return PATTERNS.filter(p => p.when(f)).map(p => ({ ...p, approved: ruleApproved(p.id) }));
}
/** Plan ordering from APPROVED patterns only. A guard always wins: nothing a guard moves back is led with. */
export function approvedTweaks(S, opts = {}, approved = ruleApproved) {
  const g = guardsOf(S, opts), on = PATTERNS.filter(p => p.when(g.flags) && approved(p.id)), blocked = new Set([...g.later, ...(g.noTags.includes('oats') ? ['oats'] : [])]);
  return { ids: on.map(p => p.id), first: [...new Set(on.flatMap(p => p.first || []))].filter(id => !blocked.has(id)), later: [...new Set(on.flatMap(p => p.later || []))] };
}

/* ---------- Health details for food: the small set of extra chips (Food settings) ---------- */
/** The detail chips to show: only the ones that fit what is already declared (so most people see four or five). */
export function detailChips(S) {
  const f = foodFlags(S), p = S?.profile || {}, man = p.gender === 'man' || (p.sex === 'male' && p.sexGiven === true);
  return FOOD_DETAILS.filter(d => !(d.women && man)
    && !(['insulin', 'sulfonylurea'].includes(d.id) && !f.has('diabetes') && !f.has(d.id)) // the type of diabetes can always be ticked; its medicines once diabetes is known
    && !(d.id === 'levothyroxine' && !f.has('thyroid') && !f.has(d.id)) && !(d.id === 'bpMeds' && !f.has('bp') && !f.has('heart') && !f.has(d.id)));
}
/** Tick or untick one detail id. Stored in S.profile.healthFlags. Ticking any of them ends an earlier "None". */
export function setDetail(S, id, on) {
  if (!FOOD_DETAIL_IDS.includes(id)) return false;
  dropNoneIfDeclared(S); // an older "None" saved beside a medicine is not an answer: it must not come back when the last one goes
  const p = (S.profile ||= {}), set = new Set(p.healthFlags || []);
  if (on) { set.add(id); p.healthConfirmedNone = false; if (S.food?.supp) S.food.supp.confirmedNone = false; } else set.delete(id);
  p.healthFlags = [...set];
  return true;
}
