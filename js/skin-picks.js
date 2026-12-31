// Which product to put first for this person. Pure; no screen code, and nothing here is ever shown to the member.
// Asked for by QK, 30 Dec 2026: the app checks the skin and picks; independent studies first. Rules:
//  - Points only change the ORDER of products that already suit (fit() in js/skinproducts.js). They never block, and never
//    let through, a product: the pregnancy, under-18, prescription, condition, fragrance and medicine checks come first.
//  - label 'independent': at least one study that says it was not paid for by a seller. label 'judgement': no such study was
//    found, or it was not on faces like our members'. Each study with who paid: docs/research/skin-picks-evidence-2026-12-30.md.
//  - The points are all our judgement [J]. Skin type is a weak measure (PMID 12236886), so it only nudges.
// The unsigned copy for the dermatologist: docs/clinical-review/skin-hair.md (tools/clinical-review-skin.mjs).
// Tested by tests/skin-picks.test.mjs: every skin type with every concern.

/** Words read from a product. first: in the first third of its list. */
const RICH = /petrolatum|\bparaffin\b|microcrystalline wax|butyrospermum|shea butter|theobroma|cocoa seed butter|lanolin|mineral oil|paraffinum|\bcera (alba|microcristallina)|beeswax|ozokerite|mangifera indica.*butter/i;
const OILS = /triglyceride|palmitate|oleate|isostearate|ethylhexanoate|mineral oil|paraffin|squalane|dicaprylyl|\bseed oil|\bfruit oil/i;
const ALCOHOL = /^\W*(sd |isopropyl |denatured )?alcoholl?( denat.*)?( \d+\S*)?\W*$|^\W*ethanol\W*$/i; // drying alcohol, not the fatty ones (cetyl, stearyl)
const SOAP = /laur(yl|eth) sulfate|\bsodium (laurate|palmate|cocoate|stearate|myristate)|potassium (hydroxide|laurate|myristate|palmitate|stearate|cocoate)/i;
const OIL_WASH = /\b(oil|balm|make-?up remover)\b(?![- ]?(free|control))/; // washed off after it melts make-up and sunscreen
const any = (list, re) => list.some(i => re.test(i));
/** x: { kind, name, all: [ingredients], first: [first third], has(group), scent, alcohol, spf }. */
export function traits(x) {
  const n = ` ${String(x.name).toLowerCase()} `, thin = /\b(gel|gel[- ]cream|water|watery|aqua|fluid|oil[- ]?free|light|fresh|matte?|essence)\b/.test(n), soft = /\b(lotion|emulsion|milk)\b/.test(n);
  // The list decides first. "Rich" in a name counts only when the name does not also say thin: "Aqua Rich Watery Essence" is light.
  // A lotion that says rich or intensive is light when its list starts without oils (Hada Labo), and neither when it has them (Eucerin).
  const heavy = any(x.first, RICH), says = /\b(rich|butter|balm|ointment|intensive|nourishing)\b/.test(n), rich = heavy || (says && !thin && !soft), light = !heavy && (thin || (soft && !(says && any(x.first, OILS))));
  const pc = n.match(/(\d+(?:\.\d+)?) ?%/) || n.match(/\bretin(?:ol|al) (0\.\d+|1\.0)\b/); // "The Retinol 0.5 Oil"
  return {
    light, rich, soap: any(x.all, SOAP), oilWash: /\b(oil|balm|cream|milk)\b/.test(n), oilBase: OIL_WASH.test(n), gelWash: /\b(gel|foam|foaming|mousse|bubble)\b/.test(n),
    humectant: any(x.first, /\b(glycerin|glycerine|glycerol|urea)\b/i), ha: any(x.all, /hydroly[sz]ed (sodium hyaluronate|hyaluronic)|low molecular/i),
    niacinamide: x.has('niacinamide'), vitc: x.has('vitc'), tint: any(x.all, /iron oxides?|\bci ?77(491|492|499)\b/i) || /\btint(ed)?\b/.test(n),
    plain: x.scent === false, dry: x.alcohol === true, dryHigh: any(x.first, ALCOHOL), spf50: (x.spf || 0) >= 50, strength: pc ? +pc[1] : null, ester: !x.all.some(i => /^\W*(retinol|retinal|retinaldehyde)\b/i.test(i)),
  };
}
const face = k => k === 'moisturiser' || k === 'serum' || k === 'toner', wash = k => k === 'cleanser', sun = k => k === 'sunscreen', type = t => w => w.type === t, on = c => w => !!w.concerns?.has(c);
const calm = w => !!w.sensitive || !!w.itchy, oily = w => w.type === 'oily' || !!w.concerns?.has('pores') || !!w.concerns?.has('oil');
/** who: for whom. pts(t, kind): points for one product. refs: PMIDs, read as abstracts unless the evidence file says otherwise. */
export const PICK_RULES = Object.freeze([
  { id: 'pick.dry.humectant', label: 'independent', who: type('dry'), when: 'Dry skin', prefer: 'a moisturiser with glycerin or urea high in its list', pts: (t, k) => (k === 'moisturiser' && t.humectant ? 2 : 0), refs: ['28166390', '42755659'], limit: 'Studied in eczema and in dry feet with diabetes, not on healthy faces.' },
  { id: 'pick.dry.rich', label: 'judgement', who: type('dry'), when: 'Dry skin', prefer: 'a richer cream', pts: (t, k) => (k === 'moisturiser' || sun(k) ? (t.rich ? 2 : t.light ? -1 : 0) : 0), refs: ['28166390'], limit: 'No kind of moisturiser was reliably better than another.' },
  { id: 'pick.dry.ha', label: 'judgement', who: type('dry'), when: 'Dry skin', prefer: 'low-weight hyaluronic acid, a small plus', pts: (t, k) => (face(k) && t.ha ? .5 : 0), refs: ['38829483'], limit: '36 people aged 60 to 80, on the legs. Only measured moisture rose; dryness scores and water loss did not differ.' },
  { id: 'pick.dry.alcohol', label: 'judgement', who: type('dry'), when: 'Dry skin', prefer: 'no drying alcohol high in the list', pts: t => (t.dryHigh ? -2 : 0), refs: ['17578437'], limit: '60 to 100% alcohol lowered skin moisture in 15 people but did not harm the skin barrier, and irritated less than washing; funding not stated. Not tested in face creams. High means the first third of the list; the pack does not give the amount.' },
  { id: 'pick.dry.wash', label: 'judgement', who: w => w.type === 'dry' || calm(w), when: 'Dry or sensitive skin', prefer: 'a cream, milk or oil cleanser without soap or sulfates', pts: (t, k) => (wash(k) ? (t.oilWash && !t.gelWash ? 1.5 : 0) + (t.soap ? -2 : 0) : 0), refs: ['29460655'], limit: 'A review of washing found too few good studies to advise.' },
  { id: 'pick.wash.oil', label: 'judgement', who: () => true, when: 'Everyone, the only wash of the morning or evening', prefer: 'a gel, foam, milk or cream wash before a cleansing oil or balm', pts: (t, k) => (wash(k) && t.oilBase ? -2 : 0), refs: ['31157512'], limit: 'Not because oil is harsher: of 20 people, 1 felt dry after the oil and 8 after a foaming cleanser. The two took off ordinary sunscreen about equally; the oil did better on waterproof sunscreen. Oils stay under Similar.' },
  { id: 'pick.oily.light', label: 'judgement', who: oily, when: 'Oily skin, shine or visible pores', prefer: 'a light gel, fluid or lotion; not a rich cream', pts: (t, k) => (k === 'moisturiser' || sun(k) ? (t.light ? 2 : 0) + (t.rich ? -2 : 0) : 0), refs: [], limit: 'No good independent study of texture by skin type was found. No promise about pores.' },
  { id: 'pick.oily.wash', label: 'judgement', who: oily, when: 'Oily skin, shine or visible pores', prefer: 'a gel or foaming cleanser', pts: (t, k) => (wash(k) ? (t.gelWash ? 1.5 : 0) + (t.oilWash && !t.gelWash ? -1 : 0) : 0), refs: ['29460655'], limit: 'Too few good studies.' },
  { id: 'pick.oily.niacinamide', label: 'judgement', who: oily, when: 'Oily skin, shine or visible pores', prefer: 'niacinamide in the moisturiser', pts: (t, k) => (k === 'moisturiser' && t.niacinamide ? 1 : 0), refs: ['16766489'], limit: 'Small study, mixed results, funding not stated.' },
  { id: 'pick.combination.light', label: 'judgement', who: type('combination'), when: 'Combination skin', prefer: 'a light lotion with glycerin; not a rich cream', pts: (t, k) => (k === 'moisturiser' || sun(k) ? (t.light ? 1 : 0) + (t.rich ? -1.5 : 0) + (k === 'moisturiser' && t.humectant ? 1 : 0) : wash(k) && t.gelWash && !t.soap ? 1.5 : 0), refs: [], limit: 'No good independent study found.' },
  { id: 'pick.normal.plain', label: 'judgement', who: type('normal'), when: 'Normal skin', prefer: 'something neither very light nor very rich', pts: (t, k) => (k === 'moisturiser' || sun(k) ? (t.rich ? -1 : t.light ? 0 : 1) : wash(k) ? (t.soap ? -1 : 0) : 0), refs: [], limit: 'No good independent study found.' },
  { id: 'pick.sensitive.plain', label: 'judgement', who: calm, when: 'Sensitive or itchy skin', prefer: 'no fragrance and no drying alcohol', pts: t => (t.plain ? 2 : 0) + (t.dry ? -2 : 0), refs: ['30370565', '31834575'], limit: 'Contact allergy to fragrance mix 3.5% of people (paid by an industry-linked foundation). No trials of care plans for sensitive skin.' },
  { id: 'pick.redness.plain', label: 'judgement', who: on('redness'), when: 'Redness', prefer: 'no fragrance and no drying alcohol', pts: t => (t.plain ? 2 : 0) + (t.dry ? -2 : 0), refs: ['30370565', '42876425'], limit: 'The moisturiser trials found were paid by a seller or did not name who paid.' },
  { id: 'pick.breakouts.light', label: 'judgement', who: on('breakouts'), when: 'Breakouts', prefer: 'a light product, not a heavy or oily one', pts: (t, k) => (face(k) || sun(k) ? (t.light ? 1 : 0) + (t.rich ? -2 : 0) : 0), refs: ['40765696', '16488305'], limit: 'A link in 151 people, not proof; "pore-clogging" ingredients do not always clog in the finished product.' },
  { id: 'pick.breakouts.niacinamide', label: 'judgement', who: on('breakouts'), when: 'Breakouts', prefer: 'niacinamide in the moisturiser, a small plus', pts: (t, k) => (k === 'moisturiser' && t.niacinamide ? .5 : 0), refs: ['32356369'], limit: 'Benefit unclear, low certainty.' },
  { id: 'pick.pigment.tint', label: 'judgement', who: on('pigment'), when: 'Dark marks', prefer: 'a sunscreen tinted with iron oxides', pts: (t, k) => (sun(k) && t.tint ? 2.5 : 0), refs: ['24313385', '35290681'], limit: '68 people with melasma, funding not stated; the review that agrees was paid by Beiersdorf.' },
  { id: 'pick.pigment.cream', label: 'judgement', who: on('pigment'), when: 'Dark marks', prefer: 'niacinamide or vitamin C in the moisturiser, a small plus', pts: (t, k) => (k === 'moisturiser' && (t.niacinamide || t.vitc) ? 1 : 0), refs: ['21822427', '37128827'], limit: '27 and 139 people, funding not stated.' },
  { id: 'pick.sun.high', label: 'judgement', who: w => ['lines', 'pigment', 'redness'].some(c => w.concerns?.has(c)), when: 'Early lines, dark marks or redness', prefer: 'SPF 50', pts: (t, k) => (sun(k) && t.spf50 ? 1 : 0), refs: ['23732711'], limit: 'Daily sunscreen slowed skin ageing (903 adults, public funding). That SPF 50 is better than 30 for this is our judgement.' },
  { id: 'pick.lines.cream', label: 'judgement', who: on('lines'), when: 'Early lines', prefer: 'a moisturiser with glycerin or urea, a small plus', pts: (t, k) => (k === 'moisturiser' && t.humectant ? .5 : 0), refs: [], limit: 'Softer look only.' },
  { id: 'pick.dullness.cream', label: 'judgement', who: on('dullness'), when: 'Dull or rough skin', prefer: 'niacinamide or vitamin C in the moisturiser, a small plus', pts: (t, k) => (k === 'moisturiser' && (t.niacinamide || t.vitc) ? .5 : 0), refs: ['8651713', '9598014'], limit: 'The better studies are of acids (74 and 75 people, funding not stated), which have their own step.' },
  { id: 'pick.retinol.low', label: 'judgement', who: () => true, step: 'retinoid', when: 'The retinoid step, any concern', prefer: 'the lowest strength; when the pack gives none, plain retinol or retinal before a product with only its relatives (esters)', pts: t => (t.strength == null ? (t.ester ? 0 : 1) : t.strength <= .3 ? 2 : t.strength < 1 ? -1 : -3), refs: ['42653210', '17515510'], limit: '0.1% did about as well as 0.25% in 28 women with lighter skin, without a no-retinol group. The older trial was on arms, average age 87. No independent proof on faces like our members\'.' },
]);
// A cream with an active, picked for its treatment step, is judged there as a treatment. Its moisturiser points (niacinamide,
// glycerin, texture) belong to Moisturise: they once put a cream with spicules above plain retinol serums.
const TREATS = new Set(['retinoid', 'aha', 'bha', 'vitc', 'niacinamide']);
/** Points for one product, and which rules gave them (for our own records and tests; never shown). step: the routine step it is for. */
export function points(x, who = {}, step = '') {
  const t = traits(x), k = TREATS.has(step) && x.kind === 'moisturiser' ? 'serum' : x.kind, why = []; let n = 0;
  for (const r of PICK_RULES) { if ((r.step && r.step !== step) || !r.who(who)) continue; const p = r.pts(t, k); if (p) { n += p; why.push({ id: r.id, p }); } }
  return { n, why };
}
