// Skin care logic: the skin-type questions (with the camera's shine as a hint), routine and ingredient suggestions,
// "see a doctor" questions, and the product ingredient checker. Pure; tested by tests/skincheck.test.mjs.
// Cosmetic and wellbeing only: nothing here finds, names or treats a condition. Suggestions are ingredients, never
// brands. In-app source lines are shortened (no condition names in titles); full citations are in docs/skin-evidence.md.
// Every suggestion carries its evidence level, why it is shown and its source; the evidence and the
// references are written up in docs/skin-evidence.md (section numbers in the comments below).
import { faceScores, faceCounts } from './skincheck.js';
import { rank } from './beauty/evidence.js';
import { ASK, ACTIVE_NAME } from './skin-rules.js';

/* ---------- 1. Skin-type questions (docs/skin-evidence.md §2) ---------- */
// Skin type is self-reported. The camera only adds a hint from shine; it never decides the type.
export const QUIZ = Object.freeze([
  { id: 'feel', q: 'A few hours after washing your face (nothing on it), how does it feel?', a: [
    { v: 'tight', label: 'Tight or dry', dry: 2 }, { v: 'fine', label: 'Comfortable' }, { v: 'tzone', label: 'Oily on forehead and nose only', oilT: 2 }, { v: 'all', label: 'Oily all over', oil: 2 }] },
  { id: 'flaky', q: 'How often do you get flaky or rough patches?', a: [
    { v: 'often', label: 'Often', dry: 2 }, { v: 'sometimes', label: 'Sometimes', dry: 1 }, { v: 'rarely', label: 'Rarely or never' }] },
  { id: 'shine', q: 'By midday, is your face shiny?', a: [
    { v: 'no', label: 'No' }, { v: 'tzone', label: 'Forehead and nose only', oilT: 1 }, { v: 'all', label: 'All over', oil: 2 }] },
  { id: 'pores', q: 'How visible are your pores in a mirror?', a: [
    { v: 'barely', label: 'Barely' }, { v: 'nose', label: 'On my nose', oilT: 1 }, { v: 'cheeks', label: 'On my nose and cheeks', oil: 1 }] },
  { id: 'react', q: 'Do new products often sting, burn, itch or make your skin go red?', a: [
    { v: 'often', label: 'Often', sensitive: 2 }, { v: 'sometimes', label: 'Sometimes', sensitive: 1 }, { v: 'rarely', label: 'Rarely or never' }] },
]);
export const TYPES = Object.freeze({ oily: 'Oily', dry: 'Dry', combination: 'Combination', normal: 'Normal' });

/**
 * Suggested skin type from the answers, with the latest check's shine as a hint.
 * @returns { type, sensitive, why:[string] } or null when not all type questions are answered
 */
export function suggestType(answers, zones = null) {
  let oil = 0, oilT = 0, dry = 0, sens = 0; const why = [];
  for (const q of QUIZ) {
    const a = q.a.find(x => x.v === answers?.[q.id]); if (!a) { if (q.id !== 'react') return null; continue; }
    oil += a.oil || 0; oilT += a.oilT || 0; dry += a.dry || 0; sens += a.sensitive || 0;
    if (a.oil || a.oilT || a.dry || a.sensitive) why.push(`you answered "${a.label.toLowerCase()}" to "${q.q.replace(/\?$/, '').toLowerCase()}"`);
  }
  void zones; // 19 Dec 2026 (QK final brief §5): the skin type is the questionnaire's alone; a photo never tips it
  const type = dry >= 2 && oil + oilT <= 1 ? 'dry' : oil >= 3 ? 'oily' : oilT >= 2 || (oilT >= 1 && dry >= 1) ? 'combination' : oil >= 2 ? 'oily' : 'normal';
  if (!why.length) why.push('your answers did not point to oily or dry skin');
  return { type, sensitive: sens >= 2, why };
}

/* ---------- 2. Concerns from a check ---------- */
/** Visible signs worth a suggestion (face score ≥ 40, or counted spots ≥ 3). Returns { [signId]: reason text }. */
export function concernsFrom(zones) {
  if (!zones) return {};
  const fs = faceScores(zones), fc = faceCounts(zones), out = {};
  const name = { tone: 'uneven tone', redness: 'redness', shine: 'shine', texture: 'visible texture', spots: 'dark spots', underEye: 'under-eye darkness' };
  for (const [id, label] of Object.entries(name)) if (fs[id] != null && fs[id] >= 40) out[id] = `your skin check showed ${label} (${fs[id]} out of 100)`;
  if (fc.pores != null && fc.pores >= 6) out.pores = `your skin check counted about ${fc.pores} small dark dots`;
  if (fc.breakouts != null && fc.breakouts >= 3) out.breakouts = `your skin check counted about ${fc.breakouts} small red spots`;
  return out;
}

/* ---------- 3. Recommendations (docs/skin-evidence.md §3) ---------- */
const SRC = {
  aadSun: { text: 'American Academy of Dermatology (AAD): "Sunscreen FAQs".' },
  hughes: { text: 'Hughes MCB et al. Ann Intern Med 2013;158:781–90 (randomised trial of daily sunscreen).' },
  aadWash: { text: 'American Academy of Dermatology (AAD): patient guidance on face washing and on caring for breakout-prone skin (full titles in docs/skin-evidence.md).' },
  aadMoist: { text: 'AAD: "How to choose the best moisturizer for your skin" (ceramides, glycerin, hyaluronic acid for dry skin; oil-free for oily skin).' },
  badSens: { text: 'British Association of Dermatologists (BAD) patient information; AAD: "Sensitive skin: dermatologists\' tips" (fragrance-free, few ingredients, patch-test).' },
  bissett: { text: 'Bissett DL et al. Dermatol Surg 2005;31:860–5 (niacinamide and uneven tone).' },
  draelos06: { text: 'Draelos ZD et al. The effect of 2% niacinamide on facial sebum production. J Cosmet Laser Ther 2006;8:96–101.' },
  telang: { text: 'Telang PS. Vitamin C in dermatology. Indian Dermatol Online J 2013;4:143–6 (review; small studies).' },
  zaenglein: { text: 'Zaenglein AL et al. American Academy of Dermatology guideline of care, J Am Acad Dermatol 2016;74:945–73.' },
  kafi: { text: 'Kafi R et al. Improvement of naturally aged skin with vitamin A (retinol). Arch Dermatol 2007;143:606–12.' },
  aadPreg: { text: 'AAD and BAD advice: avoid retinoids (retinol, adapalene, tretinoin) when pregnant, trying to conceive or breastfeeding.' },
  vrcek: { text: 'Vrcek I et al. Infraorbital dark circles: a review. J Cutan Aesthet Surg 2016;9:65–72.' },
};
const ING = [
  { id: 'niacinamide', title: 'Niacinamide (2–5%)', for: ['shine', 'tone', 'spots'], level: 'moderate', sources: [SRC.bissett, SRC.draelos06],
    body: 'A gentle ingredient in many serums and moisturisers. Small trials found less visible shine and more even-looking tone with daily use. Results vary.' },
  { id: 'vitaminC', title: 'Vitamin C (ascorbic acid) serum', for: ['tone', 'spots'], level: 'limited', sources: [SRC.telang],
    body: 'Used in the morning under sunscreen. Small studies suggest it can make tone look more even.', cautions: ['It can sting sensitive skin; try a low strength first.'] },
  // 23 Dec 2026: azelaic acid removed. It is listed as a medicine in the UAE (js/beauty/evidence.js MEDICINE_INGREDIENTS),
  // so the app does not suggest it; the notes below point to a pharmacist or dermatologist instead.
  { id: 'salicylic', title: 'Salicylic acid (0.5–2%) cleanser or toner', for: ['pores', 'breakouts'], level: 'limited', sources: [SRC.zaenglein, SRC.aadWash],
    body: 'Loosens the dead skin and oil that sit in pores, so blackheads can look smaller. Start a few times a week.', cautions: ['Can dry or sting: start slowly.'] },
  { id: 'retinol', title: 'Retinol (a retinoid), at night', for: ['texture', 'tone'], level: 'moderate', retinoid: true, adult: true, sources: [SRC.kafi, SRC.aadPreg],
    body: 'In a small trial in older adults, retinol made fine lines look smoother. Results vary. Start 2–3 nights a week.', cautions: ['Not when pregnant, trying to conceive or breastfeeding.', 'Can irritate: start low and slowly, and wear sunscreen every day.'] },
  { id: 'ceramides', title: 'Moisturiser with ceramides', for: ['dry', 'sensitive'], level: 'guidance', sources: [SRC.aadMoist],
    body: 'Ceramides, glycerin and hyaluronic acid help skin hold water and feel less tight.' },
];

/** The strong leave-on ingredients here, by the name the routine's limits use. */
const STRONG_AS = Object.freeze({ vitaminC: 'vitc', salicylic: 'bha', retinol: 'retinoid' });

/**
 * Routine and ingredient suggestions.
 * @param ctx { type, sensitive, typeWhy:[string], concerns: {signId: reason}, pregnant, minor, rx: [ids of skin prescriptions],
 *   held: Set of GUIDE ids held for a declared condition or medicine (js/skin-rules.js heldActives) }
 *   31 Dec 2026: rx and held follow the routine's own limits (js/skinroutine.js). Before, this list offered retinol and
 *   vitamin C to someone whose routine had left them out.
 * @returns { routine: [rec], ingredients: [rec], notes: [string] } each rec: { id, title, body, why, level, sources, cautions }
 */
export function recommend(ctx = {}) {
  const { type = null, sensitive = false, typeWhy = [], concerns = {}, pregnant = false, minor = false, rx = [], held = new Set() } = ctx;
  const onRx = (rx || []).some(x => x !== 'none'), leftOut = new Set();
  const routine = [
    { id: 'spf', title: 'Sunscreen every morning: broad-spectrum, SPF 30 or higher', level: 'strong', weight: 9, sources: [SRC.hughes, SRC.aadSun],
      body: 'Every day, also when it is cloudy or you are mostly indoors near windows. Reapply every 2 hours outside. In a 4.5-year trial, adults who used sunscreen every day showed less visible skin ageing than those who used it when they chose.' + (concerns.spots || concerns.tone ? ' For dark marks, pick one tinted with iron oxides.' : ''),
      why: ['it is the basic step for every skin type'] },
    { id: 'cleanser', title: 'Gentle cleanser, morning and night', level: 'guidance', weight: 5, sources: [SRC.aadWash],
      body: 'Lukewarm water, fingertips, no scrubbing. Wash or rinse your face after sweating, such as after training.', why: ['it is the basic step for every skin type'] },
    moisturiser(type, sensitive, typeWhy),
  ];
  const ingredients = [];
  for (const I of ING) {
    const hit = I.for.filter(c => concerns[c] || (c === 'dry' && type === 'dry') || (c === 'sensitive' && sensitive));
    if (!hit.length) continue;
    if (I.retinoid && pregnant) continue; // excluded, said once in notes
    if (I.adult && minor) continue;
    if (STRONG_AS[I.id] && (onRx || held.has(STRONG_AS[I.id]))) { leftOut.add(ACTIVE_NAME[STRONG_AS[I.id]]); continue; }
    if (sensitive && ['vitaminC', 'salicylic', 'retinol'].includes(I.id) && !hit.some(c => concerns[c] && ['pores', 'breakouts'].includes(c))) continue;
    const why = hit.map(c => concerns[c] || (c === 'dry' ? `your skin type is ${type}` : 'you said your skin is sensitive'));
    const cautions = [...(I.cautions || [])];
    if (pregnant && I.id === 'salicylic') cautions.push('You are pregnant or breastfeeding: check with your doctor or pharmacist first.');
    if (sensitive) cautions.push('Sensitive skin: patch-test on a small area for a few days first.');
    if (minor) cautions.push('Under 18: check this product with a parent or carer before you buy or use it.');
    ingredients.push({ ...I, why, cautions, weight: hit.length });
  }
  const notes = [];
  if (leftOut.size) notes.push(onRx ? 'You use a prescription for your skin: strong ingredients are left out here. Ask your prescriber before adding any.' : `${ASK.condition} ${[...leftOut].join(', ')}.`);
  if (pregnant) notes.push('Retinoids (retinol, retinal, tretinoin) are left out because you told the app you are pregnant or breastfeeding.');
  if (minor) notes.push('You are under 18: sunscreen, a gentle cleanser and a moisturiser suit most people. Check any new product with a parent or carer.');
  if (concerns.breakouts || concerns.pores) notes.push('A pharmacist or dermatologist can advise on washes, gels or creams for spots, and on what suits your skin.');
  if (concerns.tone || concerns.spots) notes.push('A pharmacist or dermatologist can advise on creams for dark marks.');
  if (concerns.redness) notes.push('If redness comes and goes with flushing, stinging or small bumps, a dermatologist can look at it.');
  if (concerns.underEye) notes.push('Under-eye shadows have many causes, such as family traits, thin skin and the light (Vrcek 2016, review). The camera cannot tell which. Sunscreen and sleep are the basics; creams make a small visible difference at best.');
  return { routine, ingredients: rank(ingredients), notes };
}
function moisturiser(type, sensitive, typeWhy) {
  const body = type === 'dry' ? 'A richer cream with ceramides or glycerin, morning and night, on slightly damp skin.'
    : type === 'oily' ? 'A light, oil-free gel or lotion labelled "non-comedogenic".'
      : type === 'combination' ? 'A light lotion all over; a little richer cream only on dry areas.'
        : 'A light lotion, morning and night.';
  return { id: 'moisturiser', title: `Moisturiser${type ? ` for ${TYPES[type].toLowerCase()} skin` : ''}${sensitive ? ', fragrance-free' : ''}`, level: 'guidance', weight: 4, sources: [SRC.aadMoist, ...(sensitive ? [SRC.badSens] : [])],
    body, why: type ? [`your ${typeWhy?.[0] === 'you chose it' ? 'chosen' : 'suggested'} skin type is ${TYPES[type].toLowerCase()}`] : ['answer the skin-type questions to fit this to you'] };
}

/* ---------- 4. When to see a doctor (docs/skin-evidence.md §5) ---------- */
export const WORRIES = Object.freeze([
  { id: 'lumps', label: 'Painful, deep lumps under the skin', text: 'Painful deep lumps are worth showing to a dermatologist or doctor.' },
  { id: 'scars', label: 'Spots that leave scars or marks', text: 'Spots that leave scars or marks are worth showing to a dermatologist early.' },
  { id: 'sudden', label: 'A sudden change in your skin', text: 'A sudden change in your skin is worth showing to a doctor.' },
  { id: 'mole', label: 'A mole or spot that changed size, shape or colour, itches or bleeds', text: 'A changing mole or spot needs a doctor or dermatologist to look at it soon.' },
  { id: 'hormonal', label: 'Breakouts together with irregular periods or more hair on the face or body than usual', text: 'Breakouts together with irregular periods or extra hair growth are worth discussing with a doctor (a GP or gynaecologist).' },
]);
export const ALWAYS = 'If something on your skin worries you, see a dermatologist.';
export const escalation = answers => WORRIES.filter(w => answers?.[w.id]).map(w => w.text);

/* ---------- 5. Product ingredient checker (docs/skin-evidence.md §6) ---------- */
// Matching is on the INCI list as printed. A flag means "worth knowing for your skin", never "harmful".
// Widened 10 Dec 2026 (QK): EU Cosmetics Regulation and SCCS (incl. the 80+ labelled fragrance allergens, Reg.
// 2023/1545), North American Contact Dermatitis Group patch-test data, AAD and BAD advice, Korea MFDS and the
// UAE/GSO standards (incl. halal cosmetics UAE.S GSO 2055-4:2021). Research notes: docs/skin-evidence.md §6.
// `who` says whose skin a rule is for: sensitive | dry | oily | itchy (skin that gets dry, itchy patches) |
// pregnant (incl. breastfeeding) | darkMarks (marks that stay a long time) | halal (opt-in, neutral wording).
// Every way a pack prints drying alcohol: "Alcohol Denat.", "Alcohol (Denat.)", "Alcool denat", and common misprints (29 Dec 2026).
const DRYING = [/\bal[ck]o[a-z]*[ ,(-]*denat/, /\bdenatured alcohol\b/, /\bsd alcohol\b/, /\bisoprop(yl alcohol|anol)\b/, /^(ethyl )?(alcohol|alcool|alkohol)( \d.*)?$/, /\bethanol\b/];
const RULES = [
  // Sensitive
  { group: 'fragrance', who: 'sensitive', label: 'Fragrance',
    why: 'Fragrance is one of the commonest reasons for skin reactions to cosmetics. "Hypoallergenic" or "fragrance-free" on the pack doesn\'t rule it out, so check the list.',
    re: [/\bparfum\b/, /\bperfume\b/, /\bprofumo\b/, /\bduftstoff/, /\bfragrance\b/, /\bfragancia\b/, /\baroma\b/, /\blimonene\b/, /\blinalo+l\b/, /\bcitral\b/, /\bgeraniol\b/, /\b(iso)?eugenol\b/, /\bcitronellol\b/, /\bcoumarin\b/, /\bcinnamal\b/, /\bcinnamyl alcohol\b/, /\bhydroxycitronellal\b/, /\bfarnesol\b/, /\bbenzyl (benzoate|salicylate|cinnamate)\b/, /\bamyl ?cinnamal\b/, /\bamylcinnamyl alcohol\b/, /\banis(e|yl) alcohol\b/, /\bhexyl cinnamal\b/, /\balpha-isomethyl ionone\b/, /\bbutylphenyl methylpropional\b/, /evernia (prunastri|furfuracea)/, /\boak ?moss\b/, /\btree ?moss\b/, /myroxylon pereirae/, /balsam peru/] },
  { group: 'essentialOil', who: 'sensitive', label: 'Essential oil',
    why: 'Fragrant plant oils carry the same allergens as fragrance, and some, such as tea tree, irritate more as they age in the bottle.',
    re: [/lavandula/, /\blavender\b/, /mentha piperita/, /peppermint/, /eucalyptus/, /citrus (limon|aurantium|aurantifolia|bergamia|sinensis|paradisi|reticulata)/, /melaleuca/, /tea tree/, /rosmarinus/, /cinnamomum/, /eugenia caryophyllus/, /\bclove\b/, /ylang/, /cananga/, /\bessential oil\b/, /pelargonium/, /rosa damascena (flower )?oil/, /\brose (flower )?oil\b/, /ocimum basilicum/, /jasminum/, /salvia (officinalis|sclarea)/, /cymbopogon/, /juniperus/] },
  { group: 'alcohol', who: 'sensitive', label: 'Drying alcohol',
    why: 'Denatured or isopropyl alcohol high on the list can dry and sting sensitive skin. Fatty alcohols (cetyl, stearyl, cetearyl) are fine.',
    re: DRYING },
  { group: 'otherIrritant', who: 'sensitive', label: 'Cooling or stripping ingredient',
    why: 'Menthol, camphor and strong foaming agents can sting sensitive skin.',
    re: [/\bmenthol\b/, /\bcamphor\b/, /\b(sodium|ammonium) lauryl sulfate\b/, /\bmenthyl lactate\b/] },
  { group: 'acidExfoliant', who: 'sensitive', label: 'Exfoliating acid',
    why: 'Exfoliating acids can sting easily irritated skin and make skin more sensitive to the sun for up to a week. Use daily sunscreen with them.',
    re: [/\bglycolic acid\b/, /\blactic acid\b/, /\bmandelic acid\b/, /\bmalic acid\b/, /\btartaric acid\b/, /\bsalicylic acid\b/, /\bbetaine salicylate\b/] },
  // Skin that gets dry, itchy patches (self-described)
  { group: 'isothiazolinone', who: 'itchy', label: 'Isothiazolinone preservative',
    why: 'This preservative family is among the commonest causes of allergic skin reactions in patch-test clinics. The EU no longer allows methylisothiazolinone in leave-on products.',
    re: [/methylisothiazolinone/, /methylchloroisothiazolinone/, /benzisothiazolinone/, /octylisothiazolinone/, /\bkathon\b/] },
  { group: 'formaldehydeReleaser', who: 'itchy', label: 'Formaldehyde-releasing preservative',
    why: 'These preservatives release small amounts of formaldehyde, a common skin allergen. The EU now asks for a warning on the label above a low level.',
    re: [/\bdmdm hydantoin\b/, /imidazolidinyl urea/, /diazolidinyl urea/, /quaternium-15/, /2-bromo-2-nitropropane-1,3-diol/, /\bbronopol\b/, /sodium hydroxymethylglycinate/, /\bmethenamine\b/, /\bglyoxal\b/] },
  { group: 'lanolin', who: 'itchy', label: 'Lanolin',
    why: 'Lanolin helps many people with dry skin but is a known allergen for some people whose skin gets itchy patches. Patch-test it first.',
    re: [/\blanolin\b/, /\bwool (wax|fat)\b/, /adeps lanae/, /lanolin alcohol/] },
  { group: 'contactAllergen', who: 'itchy', label: 'Known skin allergen',
    why: 'A recognised contact allergen in patch-test clinics. Skip it if your skin reacts easily.',
    re: [/\bpropolis\b/, /\bshellac\b/, /\btriclosan\b/, /\bbenzocaine\b/, /\bneomycin\b/, /\bbacitracin\b/] },
  // Dry
  { group: 'dryingAlcohol', who: 'dry', label: 'Drying alcohol',
    why: 'Dermatologists advise people with dry skin to skip products with alcohol near the top of the list.',
    re: DRYING },
  { group: 'dryActives', who: 'dry', label: 'Can be drying',
    why: 'Exfoliating acids and retinoids can make dry skin feel drier. Use them less often and moisturise well.',
    re: [/\bglycolic acid\b/, /\blactic acid\b/, /\bmandelic acid\b/, /\bretinol\b/, /\bretinal(dehyde)?\b/, /retinyl (palmitate|acetate|propionate)/, /hydroxypinacolone retinoate/] },
  { group: 'strongSurfactant', who: 'dry', label: 'Strong foaming cleanser',
    why: 'A strong foaming agent can leave dry skin feeling tight.',
    re: [/\b(sodium|ammonium) lauryl sulfate\b/] },
  // Oily, combination or breaks out easily
  { group: 'comedogenic', who: 'oily', label: 'May clog pores',
    why: 'Rated as pore-clogging in older lab tests. Those tests don\'t predict well for every product or person, but if you break out easily it is worth knowing.',
    re: [/cocos nucifera (\(coconut\) )?oil/, /\bcoconut oil\b/, /theobroma cacao/, /\bcocoa butter\b/, /isopropyl myristate/, /isopropyl palmitate/, /isopropyl isostearate/, /acetylated lanolin/, /myristyl myristate/, /triticum vulgare (\(wheat\) )?germ oil/, /wheat germ oil/, /\blaureth-4\b/, /\boctyl stearate\b/, /\bethylhexyl palmitate\b/] },
  // Pregnant, trying to conceive or breastfeeding
  { group: 'retinoid', who: 'pregnant', label: 'Retinoid',
    why: 'Retinoids are best avoided when pregnant, trying to conceive or breastfeeding.',
    re: [/\bretinol\b/, /\bretinal\b/, /retinaldehyde/, /retinyl (palmitate|acetate|propionate|retinoate|linoleate)/, /\badapalene\b/, /\btretinoin\b/, /\btazarotene\b/, /hydroxypinacolone retinoate/] },
  { group: 'hydroquinone', who: 'pregnant', label: 'Hydroquinone',
    why: 'Dermatologists advise avoiding hydroquinone when pregnant or breastfeeding.',
    re: [/\bhydroquinone\b/] },
  { group: 'pregnancySparingly', who: 'pregnant', label: 'Use sparingly when pregnant',
    why: 'The American Academy of Dermatology lists this among ingredients to use sparingly and talk over with your doctor when pregnant.',
    re: [/\bsalicylic acid\b/, /\bbenzoyl peroxide\b/, /\b(methyl|ethyl|propyl|butyl|isobutyl)paraben\b/, /\bdi(ethyl|butyl|methyl) ?phthalate\b/, /\btriclosan\b/, /^phenol$/, /rosmarinus/, /ocimum basilicum/, /jasminum/, /salvia officinalis/] },
  // Marks that stay a long time (common on darker skin)
  { group: 'markIrritant', who: 'darkMarks', label: 'Can irritate, and irritation can leave marks',
    why: 'On skin that marks easily, a product that stings or burns can leave a dark mark. Stop anything that stings.',
    re: [/\bparfum\b/, /\bfragrance\b/, /\balcohol denat\b/, /\bmenthol\b/, /\bcamphor\b/, /\bessential oil\b/, /melaleuca/, /mentha piperita/, /citrus (limon|aurantium|bergamia)/] },
  { group: 'sunSensitiser', who: 'darkMarks', label: 'Raises sun sensitivity',
    why: 'Exfoliating acids make skin more sensitive to the sun for up to a week, and sun darkens marks. Wear sunscreen every day with them.',
    re: [/\bglycolic acid\b/, /\blactic acid\b/, /\bmandelic acid\b/, /\bmalic acid\b/, /\btartaric acid\b/] },
  { group: 'lighteningRisk', who: 'darkMarks', label: 'Medicine or banned lightening ingredient',
    why: 'This is a medicine or a banned ingredient. Some imported lightening creams have contained hidden steroids or mercury, so check with a pharmacist before using it.',
    re: [/\bmercur(y|ous|ic)\b/, /\bcalomel\b/, /hydrargyr/, /\bclobetasol\b/, /\bbetamethasone\b/, /\bhydrocortisone\b/, /\bhydroquinone\b/] },
  // Halal (only when the user turns it on). Neutral wording.
  { group: 'porcine', who: 'halal', label: 'Pork-derived',
    why: 'Pork-derived ingredients are not permitted under halal cosmetics standards (UAE.S GSO 2055-4).',
    re: [/\bporcine\b/, /\bpork\b/, /\blard\b/, /\bsus scrofa\b/, /\bpig\b/] },
  { group: 'animalSourceUnknown', who: 'halal', label: 'Animal source not stated',
    why: 'This can come from pork, other animals, fish or plants. Whether it is halal depends on the source, so look for a halal certificate.',
    re: [/\bgelatin(e)?\b/, /\bcollagen\b/, /\bhydrolyzed (collagen|keratin|elastin)\b/, /\bkeratin\b/, /\belastin\b/, /\bplacenta/, /\btallow/, /\bstearic acid\b/] },
  { group: 'insectColour', who: 'halal', label: 'Carmine (insect colour)',
    why: 'Carmine is a red colour made from insects. Some halal standards and certifiers don\'t accept it.',
    re: [/\bcarmine\b/, /\bci 75470\b/, /\bcochineal\b/, /\bcarminic acid\b/, /\bnatural red 4\b/] },
  { group: 'squalene', who: 'halal', label: 'Squalene or squalane: source not stated',
    why: 'Squalene can come from shark liver or from olives and sugar cane. The label usually doesn\'t say which.',
    re: [/\bsqual(e|a)ne\b/] },
  { group: 'ethanolHalal', who: 'halal', label: 'Alcohol (ethanol)',
    why: 'Scholars differ on ethanol in cosmetics. Several fatwa bodies accept ethanol that isn\'t made from alcoholic drinks; others are stricter.',
    re: DRYING.filter(r => !/isoprop/.test(r.source)) },
  { group: 'animalOther', who: 'halal', label: 'From animals (usually accepted)',
    why: 'This comes from a living animal (wool or bees). Most halal reviews accept it; shown so you know.',
    re: [/\blanolin\b/, /\bcera alba\b/, /\bbeeswax\b/, /\bhoney\b/, /^mel$/, /\bpropolis\b/] },
];
// Fatty and fragrance alcohols are not drying alcohol.
const NOT_DRYING = /\b(cetyl|stearyl|cetearyl|cetostearyl|isocetyl|behenyl|benzyl|phenethyl|lanolin|myristyl|lauryl|isostearyl|oleyl|arachidyl|cinnamyl|amylcinnamyl|anis(e|yl))\b/;
// Run together on some packs ("Cetyl Alcohol Alcohol Denat"): the drying one still counts.
const fatty = it => NOT_DRYING.test(it) && !/denat|isoprop|\bethanol\b/.test(it);
const ALCOHOL_GROUPS = new Set(['alcohol', 'dryingAlcohol', 'ethanolHalal']);
// Sunscreen filters. mineral: zinc oxide and titanium dioxide, the AAD's pick for skin that irritates and in pregnancy.
export const UV = Object.freeze([
  { name: 'Zinc oxide', re: /zinc oxide/, mineral: true },
  { name: 'Titanium dioxide', re: /titanium dioxide/, mineral: true },
  { name: 'Avobenzone', re: /avobenzone|butyl methoxydibenzoylmethane/ },
  { name: 'Octocrylene', re: /octocrylene/, allergyReported: true },
  { name: 'Oxybenzone', re: /oxybenzone|benzophenone-3/, allergyReported: true },
  { name: 'Homosalate', re: /homosalate/ },
  { name: 'Octisalate', re: /octisalate|ethylhexyl salicylate/ },
  { name: 'Octinoxate', re: /octinoxate|ethylhexyl methoxycinnamate/ },
  { name: 'Ensulizole', re: /ensulizole|phenylbenzimidazole sulfonic acid/ },
  { name: 'Tinosorb S', re: /bemotrizinol|bis-ethylhexyloxyphenol methoxyphenyl triazine|tinosorb s/ },
  { name: 'Tinosorb M', re: /methylene bis-benzotriazolyl tetramethylbutylphenol|bisoctrizole|tinosorb m/ },
  { name: 'Uvinul T 150', re: /ethylhexyl triazone|uvinul t/ },
  { name: 'Uvinul A Plus', re: /diethylamino hydroxybenzoyl hexyl benzoate|uvinul a/ },
  { name: 'Mexoryl XL', re: /drometrizole trisiloxane|mexoryl xl/ },
  { name: 'Mexoryl SX', re: /terephthalylidene dicamphor sulfonic acid|ecamsule|mexoryl sx/ },
  { name: 'Tinosorb A2B', re: /tris-biphenyl triazine/ },
  { name: 'Neo Heliopan AP', re: /disodium phenyl dibenzimidazole tetrasulfonate|bisdisulizole/ },
]);
const IRON_OXIDE = /iron oxides?|ci 7749[129]/;

/** Splits a pasted INCI list into ingredient names (lower case, trimmed). "1,2-Hexanediol" stays one name. */
export const splitIngredients = text => String(text || '').toLowerCase().replace(/^\s*(ingredients|inci)\s*[:：]/, '').replace(/(\d),(?=\d)/g, '$1\u0001').split(/[,;\n•·]+/).map(s => s.replace(/\u0001/g, ',').replace(/\*|\.$/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);

const RULE_FOR = new Map(RULES.map(R => [R.group, R]));
/** Does one ingredient name fall under one of these rule groups? The same patterns the checker uses. */
export const inGroup = (name, ...groups) => { const it = String(name).toLowerCase(); return groups.some(g => { const R = RULE_FOR.get(g); return !!R && !(ALCOHOL_GROUPS.has(g) && fatty(it)) && R.re.some(re => re.test(it)); }); };

/** Which of the rules' skin groups apply to this person. */
export function appliesTo(who = {}) {
  return {
    sensitive: !!(who.sensitive || who.itchy), dry: who.type === 'dry' || !!who.itchy, itchy: !!who.itchy,
    oily: ['oily', 'combination'].includes(who.type) || !!who.breakoutProne, pregnant: !!who.pregnant,
    darkMarks: !!who.darkMarks, halal: who.halal === true,
  };
}

/**
 * Checks a product's ingredient list for this person.
 * @param text   pasted list, or an array of ingredient names already split
 * @param who    { sensitive, type, pregnant, breakoutProne, itchy, darkMarks, halal }
 * @returns { count, flags:[{ group, label, why, matched:[string], relevant, who }], uvFilters:[string], sunNotes:[string], note }
 */
export function checkIngredients(text, who = {}) {
  const items = Array.isArray(text) ? text.map(x => String(x).toLowerCase()) : splitIngredients(text), flags = [], on = appliesTo(who);
  for (const R of RULES) {
    if (R.who === 'halal' && !on.halal) continue; // halal flags only when asked for
    const matched = items.filter(it => !(ALCOHOL_GROUPS.has(R.group) && fatty(it)) && R.re.some(re => re.test(it)));
    if (!matched.length) continue;
    flags.push({ group: R.group, who: R.who, label: R.label, why: R.why, matched, relevant: !!on[R.who] });
  }
  // One card per label (e.g. "Drying alcohol" for sensitive and for dry skin): relevant if either applies.
  const byLabel = new Map();
  for (const f of flags) { const m = byLabel.get(f.label); if (!m) byLabel.set(f.label, f); else { m.relevant ||= f.relevant; m.matched = [...new Set([...m.matched, ...f.matched])]; if (f.relevant && m.who !== f.who && !on[m.who]) { m.who = f.who; m.why = f.why; } } }
  // The same ingredients under two rules that don't apply to this person: show it once.
  const seen = new Set(), out = [...byLabel.values()].filter(f => { if (f.relevant) return true; const k = f.matched.join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
  out.sort((a, b) => b.relevant - a.relevant || (b.who === 'halal') - (a.who === 'halal'));
  const uvHits = UV.filter(u => items.some(it => u.re.test(it))), uvFilters = items.filter(it => UV.some(u => u.re.test(it)));
  const sunNotes = [];
  if (uvHits.length) {
    const mineralOnly = uvHits.every(u => u.mineral), anyMineral = uvHits.some(u => u.mineral), tinted = items.some(it => IRON_OXIDE.test(it));
    if ((on.sensitive || on.pregnant) && !anyMineral) sunNotes.push('For skin that irritates easily, and in pregnancy, the American Academy of Dermatology suggests a zinc oxide or titanium dioxide sunscreen.');
    if (on.sensitive && uvHits.some(u => u.allergyReported)) sunNotes.push(`${uvHits.filter(u => u.allergyReported).map(u => u.name).join(' and ')} ${uvHits.filter(u => u.allergyReported).length > 1 ? 'are' : 'is'} among the sunscreen filters most often reported in allergy clinics.`);
    if (on.darkMarks && tinted) sunNotes.push('Tinted with iron oxides: dermatologists suggest a tinted sunscreen for dark marks, as it also blocks visible light.');
    else if (on.darkMarks && mineralOnly) sunNotes.push('Mineral filters can leave a white cast on darker skin; a tinted version blends better.');
  }
  return { count: items.length, flags: out, uvFilters, sunNotes, note: items.length ? 'Checked against lists from dermatology and cosmetics regulators (US, UK, EU, Korea, UAE). A product without flags can still irritate; patch-test anything new.' : 'Paste the ingredient list from the pack (it usually starts with "Ingredients:" or "Aqua").' };
}

/* ---------- 6. Everyday habits for the signs that stand out (QK, 2026-12-10) ---------- */
// Shown when a sign scores 50 or more in a check. Food and habits that studies link with how skin LOOKS, worded as
// patterns and things to try, never as a fix. Sources are the same ones docs/skin-evidence.md §8 lists.
const HABITS = [
  { id: 'sunDaily', signs: ['spots', 'tone', 'redness', 'texture'], text: 'Sunscreen SPF 30+ every morning, even indoors by a window, and again every 2 hours outside. Sun is the biggest everyday driver of dark marks and uneven tone.',
    source: 'Hughes MCB et al. Ann Intern Med 2013;158:781–90 (randomised trial); AAD and BAD sun-protection advice.' },
  { id: 'noPick', signs: ['spots', 'breakouts'], text: 'Don\'t squeeze or pick spots. Picking often leaves a dark mark that lasts longer than the spot.',
    source: 'AAD patient guidance on dark spots and breakouts; BAD patient information.' },
  { id: 'lowGL', signs: ['breakouts', 'redness'], text: 'Try swapping some white rice, maida, white bread, sweets and sugary drinks for wholegrains, daal, fruit and water for a few weeks.',
    source: 'Smith RN et al. Am J Clin Nutr 2007;86:107–15 (randomised trial); AAD guidance on diet and breakouts.' },
  { id: 'dairyWatch', signs: ['breakouts'], text: 'If you have a lot of milk, especially skimmed, see whether your spots follow it. Your Patterns card can check this from your food log.',
    source: 'Juhl CR et al. Nutrients 2018;10:1049 (meta-analysis of observational studies). Many people see no difference.' },
  { id: 'sleep', signs: ['underEye', 'tone'], text: 'Aim for 7–9 hours. Short sleep makes faces look more tired and darker under the eyes to other people.',
    source: 'Sundelin T et al. Sleep 2013;36:1355–60; Axelsson J et al. BMJ 2010;341:c6614.' },
  { id: 'gentle', signs: ['redness', 'texture'], text: 'Lukewarm water, a gentle fragrance-free cleanser and moisturiser, and no scrubs. Hot water and harsh products make skin look redder and rougher.',
    source: 'AAD "Face washing 101" and sensitive-skin advice; BAD patient information.' },
  { id: 'colourFood', signs: ['tone', 'texture', 'spots'], text: 'Fill half your plate with fruit and vegetables, especially orange and red ones (carrots, tomatoes, mango). In studies, people who ate more looked healthier-skinned within weeks.',
    source: 'Whitehead RD et al. PLoS One 2012;7:e32988; Stephen ID et al. Evol Hum Behav 2011;32:216–27.' },
  { id: 'smoke', signs: ['texture', 'tone', 'underEye'], text: 'If you smoke, stopping is one of the biggest everyday changes for how skin ages. Vaping has not been studied enough to say.',
    source: 'Morita A. J Dermatol Sci 2007;48:169–75 (review); AAD guidance on skin ageing.' },
  { id: 'rinseSweat', signs: ['breakouts', 'shine'], text: 'Rinse your face and change out of sweaty clothes soon after training.',
    source: 'AAD patient guidance (wash off sweat after exercise).' },
];
export const HABIT_MIN = 50;
/**
 * Everyday habits for the signs that stand out in a check.
 * @param scores faceScores() output; @param counts faceCounts() output (small red spots counted)
 * @returns [{ id, text, source, for: [sign ids] }] most relevant first, at most 5
 */
export function habitsFor(scores = {}, counts = {}) {
  const high = new Set(Object.entries(scores).filter(([, v]) => v != null && v >= HABIT_MIN).map(([k]) => k));
  if ((counts.breakouts ?? 0) >= 5) high.add('breakouts');
  if (!high.size) return [];
  return HABITS.map(h => ({ id: h.id, text: h.text, source: h.source, for: h.signs.filter(s => high.has(s)) }))
    .filter(h => h.for.length).sort((a, b) => b.for.length - a.for.length).slice(0, 5);
}

/* ---------- 5. The full skin plan: food, habits, moves (Longevity clinic layout, js/longevity-plan.js; QK 18 Dec 2026) ---------- */
// Care (routine + ingredients) stays in recommend(). This adds the other three parts. Each habit above becomes a card in
// the part it belongs to; the signs a check showed decide which appear. No medicines (compliance review 9 Dec 2026).
const HABIT_PART = { sunDaily: ['habits', 'strong'], noPick: ['habits', 'guidance'], lowGL: ['food', 'moderate'], dairyWatch: ['food', 'limited'],
  sleep: ['habits', 'limited'], gentle: ['habits', 'guidance'], colourFood: ['food', 'limited'] };
const HABIT_TITLE = { sunDaily: 'Sun protection every day', noPick: 'Hands off spots', lowGL: 'Fewer fast carbs and sugary drinks', dairyWatch: 'Watch milk, if spots follow it',
  sleep: 'Sleep 7 to 9 hours', gentle: 'Gentle washing', colourFood: 'Colourful fruit and vegetables' };
const MOVES = [
  { id: 'sweatRinse', title: 'Train, then rinse', level: 'guidance', signs: ['breakouts', 'shine'], body: 'Exercise most days, then rinse your face and change out of sweaty clothes soon after. Rinsing is a comfort step: studies have not shown that sweat itself brings on spots.',
    sources: [{ text: 'AAD: "Acne: tips for managing" and caring for breakout-prone skin after sweating.' }] },
  { id: 'faceExercise', title: 'Face exercises, 30 minutes a day', level: 'limited', signs: ['tone', 'texture'], body: 'Lift-and-hold exercises for the cheeks and around the mouth, about 30 minutes a day. In one small study, women\'s cheeks looked fuller after 20 weeks.',
    sources: [{ text: 'Alam M et al. JAMA Dermatol 2018;154:365–7 (16 women, 20 weeks; small, uncontrolled).' }] },
  { id: 'calmSkin', title: 'Slow breathing on stressful days', level: 'limited', signs: ['breakouts', 'redness'], body: 'Breathe in for 4 seconds and out for 6, for 5 minutes. The Calm page has a timer. Spots were worse at exam time in a student study.',
    sources: [{ text: 'Chiu A et al. Arch Dermatol 2003;139:897–900 (students, stress and breakouts, observational); Zaccaro A et al. Front Hum Neurosci 2018;12:353 (slow breathing review).' }] },
];
/**
 * Food, habits and moves for this person. scores: faceScores(); counts: faceCounts(); ctx: { minor }.
 * Returns { food, habits, moves } of evidence cards. With no check yet: sun, sleep and gentle washing only.
 */
export function skinPlan(scores = {}, counts = {}, { minor = false } = {}) {
  const hit = habitsFor(scores, counts), ids = new Set(hit.map(h => h.id)), high = new Set(hit.flatMap(h => h.for));
  ['sunDaily', 'sleep', 'gentle', 'colourFood'].forEach(i => ids.add(i));
  const out = { food: [], habits: [], moves: [] };
  for (const h of HABITS) {
    if (!ids.has(h.id)) continue;
    const [part, level] = HABIT_PART[h.id] || ['habits', 'guidance'], why = hit.find(x => x.id === h.id)?.for || [];
    out[part].push({ id: `sk-${h.id}`, title: HABIT_TITLE[h.id] || h.id, body: h.text, level, sources: [{ text: h.source }],
      why: why.length ? [`your last check showed more ${why.map(s => SIGN_WORDS[s] || s).join(' and ')}`] : ['a basic step for every skin'] });
  }
  for (const m of MOVES) {
    if (minor && m.id === 'faceExercise') continue;
    const for_ = m.signs.filter(s => high.has(s)); if (!for_.length && m.id !== 'sweatRinse') continue;
    out.moves.push({ ...m, why: for_.length ? [`your last check showed more ${for_.map(s => SIGN_WORDS[s] || s).join(' and ')}`] : ['a habit that suits every skin'] });
  }
  return out;
}
const SIGN_WORDS = { spots: 'dark spots', tone: 'uneven tone', redness: 'redness', texture: 'visible texture', breakouts: 'small red spots', shine: 'shine', underEye: 'under-eye shadow', pores: 'small dark dots' };
