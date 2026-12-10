// Skin care logic: the skin-type questions (with the camera's shine as a hint), routine and ingredient suggestions,
// "see a doctor" questions, and the product ingredient checker. Pure; tested by tests/skincheck.test.mjs.
// Cosmetic and wellbeing only: nothing here finds, names or treats a condition. Suggestions are ingredients, never
// brands. In-app source lines are shortened (no condition names in titles); full citations are in docs/skin-evidence.md.
// Every suggestion carries its evidence level, why it is shown and its source; the evidence and the
// references are written up in docs/skin-evidence.md (section numbers in the comments below).
import { faceScores, faceCounts } from './skincheck.js';
import { rank } from './beauty/evidence.js';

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
  if (zones) {
    const sh = id => zones[id]?.scores?.shine, t = [sh('forehead'), sh('nose')].filter(x => x != null), c = [sh('cheekL'), sh('cheekR')].filter(x => x != null);
    const tm = t.length ? t.reduce((a, b) => a + b, 0) / t.length : null, cm = c.length ? c.reduce((a, b) => a + b, 0) / c.length : null;
    if (tm != null && tm >= 50) { oilT += 1; why.push('your last skin check showed shine on the forehead and nose'); }
    if (cm != null && cm >= 50) { oil += 1; why.push('your last skin check showed shine on the cheeks'); }
  }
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
  { id: 'azelaic', title: 'Azelaic acid', for: ['tone', 'spots', 'breakouts'], level: 'moderate', sources: [SRC.zaenglein],
    body: 'Can help the look of uneven tone and spots. Low strengths are sold as cosmetics.', cautions: ['Stronger versions (15–20%) need a prescription in many countries: ask a pharmacist.'] },
  { id: 'salicylic', title: 'Salicylic acid (0.5–2%) cleanser or toner', for: ['pores', 'breakouts'], level: 'limited', sources: [SRC.zaenglein, SRC.aadWash],
    body: 'Loosens the dead skin and oil that sit in pores, so blackheads can look smaller. Start a few times a week.', cautions: ['Can dry or sting: start slowly.'] },
  { id: 'retinol', title: 'Retinol (a retinoid), at night', for: ['texture', 'tone'], level: 'moderate', retinoid: true, adult: true, sources: [SRC.kafi, SRC.aadPreg],
    body: 'In a small trial in older adults, retinol made fine lines look smoother. Results vary. Start 2–3 nights a week.', cautions: ['Not when pregnant, trying to conceive or breastfeeding.', 'Can irritate: start low and slowly, and wear sunscreen every day.'] },
  { id: 'ceramides', title: 'Moisturiser with ceramides', for: ['dry', 'sensitive'], level: 'guidance', sources: [SRC.aadMoist],
    body: 'Ceramides, glycerin and hyaluronic acid help skin hold water and feel less tight.' },
];

/**
 * Routine and ingredient suggestions.
 * @param ctx { type, sensitive, typeWhy:[string], concerns: {signId: reason}, pregnant, minor }
 * @returns { routine: [rec], ingredients: [rec], notes: [string] } each rec: { id, title, body, why, level, sources, cautions }
 */
export function recommend(ctx = {}) {
  const { type = null, sensitive = false, typeWhy = [], concerns = {}, pregnant = false, minor = false } = ctx;
  const routine = [
    { id: 'spf', title: 'Sunscreen every morning: broad-spectrum, SPF 30 or higher', level: 'strong', weight: 9, sources: [SRC.hughes, SRC.aadSun],
      body: 'Every day, also when it is cloudy or you are mostly indoors near windows. Reapply every 2 hours outside. In a 4.5-year trial, adults who used sunscreen every day showed less visible skin ageing than those who used it when they chose.',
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
    if (sensitive && ['vitaminC', 'salicylic', 'retinol'].includes(I.id) && !hit.some(c => concerns[c] && ['pores', 'breakouts'].includes(c))) continue;
    const why = hit.map(c => concerns[c] || (c === 'dry' ? `your skin type is ${type}` : 'you said your skin is sensitive'));
    const cautions = [...(I.cautions || [])];
    if (pregnant && ['salicylic', 'azelaic'].includes(I.id)) cautions.push('You are pregnant or breastfeeding: check with your doctor or pharmacist first.');
    if (sensitive) cautions.push('Sensitive skin: patch-test on a small area for a few days first.');
    if (minor) cautions.push('Under 18: check this product with a parent or carer before you buy or use it.');
    ingredients.push({ ...I, why, cautions, weight: hit.length });
  }
  const notes = [];
  if (pregnant) notes.push('Retinoids (retinol, retinal, tretinoin) are left out because you told the app you are pregnant or breastfeeding.');
  if (minor) notes.push('You are under 18: sunscreen, a gentle cleanser and a moisturiser suit most people. Check any new product with a parent or carer.');
  if (concerns.breakouts || concerns.pores) notes.push('If you get a lot of spots, or they don\'t settle, a pharmacist or doctor can tell you what suits your skin.');
  if (concerns.redness) notes.push('If redness comes and goes with flushing, stinging or small bumps, a dermatologist can look at it.');
  if (concerns.underEye) notes.push('Under-eye shadows often come from genetics, thin skin and the light. Sunscreen and sleep are the basics; creams make a small visible difference at best (Vrcek et al. 2016, review).');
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
// Matching is on the INCI list as printed. A flag means "worth knowing for your skin type", not "harmful".
const RULES = [
  { group: 'fragrance', who: 'sensitive', label: 'Fragrance', why: 'Fragrance is one of the commonest causes of skin reactions to cosmetics.',
    re: [/\bparfum\b/, /\bfragrance\b/, /\baroma\b/, /\blimonene\b/, /\blinalool\b/, /\bcitral\b/, /\bgeraniol\b/, /\beugenol\b/, /\bisoeugenol\b/, /\bcitronellol\b/, /\bcoumarin\b/, /\bcinnamal\b/, /\bhydroxycitronellal\b/, /\bfarnesol\b/, /\bbenzyl (benzoate|salicylate|cinnamate)\b/, /\bamyl cinnamal\b/, /\bhexyl cinnamal\b/] },
  { group: 'alcohol', who: 'sensitive', label: 'Drying alcohol', why: 'Denatured or isopropyl alcohol high on the list can dry and sting sensitive skin. Fatty alcohols (cetyl, stearyl, cetearyl) are fine.',
    re: [/\balcohol denat\b/, /\bdenatured alcohol\b/, /\bsd alcohol\b/, /\bisopropyl alcohol\b/, /^alcohol$/, /\bethanol\b/] },
  { group: 'essentialOil', who: 'sensitive', label: 'Essential oil', why: 'Essential oils are fragrant plant oils that often irritate sensitive skin.',
    re: [/lavandula/, /\blavender\b/, /mentha piperita/, /peppermint/, /eucalyptus/, /citrus (limon|aurantium|bergamia|sinensis|paradisi)/, /melaleuca/, /tea tree/, /rosmarinus/, /cinnamomum/, /eugenia caryophyllus/, /\bclove\b/, /ylang/, /cananga/, /\bessential oil\b/, /pelargonium/, /\brose (flower )?oil\b/] },
  { group: 'otherIrritant', who: 'sensitive', label: 'Cooling or stripping ingredient', why: 'Menthol, camphor and strong foaming agents can sting sensitive skin.',
    re: [/\bmenthol\b/, /\bcamphor\b/, /sodium lauryl sulfate/] },
  { group: 'comedogenic', who: 'oily', label: 'May clog pores', why: 'Rated as pore-clogging in older lab tests. Those tests don\'t predict well for every person, but if you break out easily it is worth knowing.',
    re: [/cocos nucifera (\(coconut\) )?oil/, /\bcoconut oil\b/, /theobroma cacao/, /\bcocoa butter\b/, /isopropyl myristate/, /isopropyl palmitate/, /isopropyl isostearate/, /acetylated lanolin/, /myristyl myristate/, /triticum vulgare (\(wheat\) )?germ oil/, /wheat germ oil/, /\blaureth-4\b/, /\boctyl stearate\b/, /\bethylhexyl palmitate\b/] },
  { group: 'retinoid', who: 'pregnant', label: 'Retinoid', why: 'Retinoids are best avoided when pregnant, trying to conceive or breastfeeding.',
    re: [/\bretinol\b/, /\bretinal\b/, /retinaldehyde/, /retinyl (palmitate|acetate|propionate)/, /\badapalene\b/, /\btretinoin\b/, /hydroxypinacolone retinoate/] },
];
const UV = [/zinc oxide/, /titanium dioxide/, /avobenzone/, /butyl methoxydibenzoylmethane/, /octocrylene/, /homosalate/, /octisalate/, /ethylhexyl salicylate/, /bemotrizinol/, /bis-ethylhexyloxyphenol methoxyphenyl triazine/, /ethylhexyl triazone/, /diethylamino hydroxybenzoyl hexyl benzoate/, /drometrizole trisiloxane/, /terephthalylidene dicamphor sulfonic acid/, /tinosorb/, /uvinul/, /octinoxate/, /ethylhexyl methoxycinnamate/];

/** Splits a pasted INCI list into ingredient names (lower case, trimmed). */
export const splitIngredients = text => String(text || '').toLowerCase().replace(/^\s*(ingredients|inci)\s*[:：]/, '').split(/[,;\n•·]+/).map(s => s.replace(/\*|\.$/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);

/**
 * Checks a product's ingredient list for this person.
 * @param text   pasted list
 * @param who    { sensitive, type, pregnant }
 * @returns { count, flags:[{ group, label, why, matched:[string], relevant }], uvFilters:[string], note }
 */
export function checkIngredients(text, who = {}) {
  const items = splitIngredients(text), flags = [];
  for (const R of RULES) {
    const matched = items.filter(it => !(R.group === 'alcohol' && /\b(cetyl|stearyl|cetearyl|behenyl|benzyl|phenethyl|lanolin)\b/.test(it)) && R.re.some(re => re.test(it)));
    if (!matched.length) continue;
    const relevant = R.who === 'sensitive' ? !!who.sensitive : R.who === 'oily' ? ['oily', 'combination'].includes(who.type) || !!who.breakoutProne : R.who === 'pregnant' ? !!who.pregnant : false;
    flags.push({ group: R.group, label: R.label, why: R.why, matched, relevant });
  }
  flags.sort((a, b) => b.relevant - a.relevant);
  const uvFilters = items.filter(it => UV.some(re => re.test(it)));
  return { count: items.length, flags, uvFilters, note: items.length ? 'Checked against a short list of common irritants and pore-clogging ingredients. A product without flags can still irritate; patch-test anything new.' : 'Paste the ingredient list from the pack (it usually starts with "Ingredients:" or "Aqua").' };
}

/* ---------- 6. Everyday habits for the signs that stand out (QK, 2026-12-10) ---------- */
// Shown when a sign scores 50 or more in a check. Food and habits that studies link with how skin LOOKS, worded as
// patterns and things to try, never as a fix. Sources are the same ones docs/skin-evidence.md §7 lists.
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
  { id: 'smoke', signs: ['texture', 'tone', 'underEye'], text: 'If you smoke or vape, stopping is the single biggest everyday change for how skin ages.',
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
