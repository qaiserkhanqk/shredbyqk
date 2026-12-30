// Every fact the app shows about a skin product comes from facts(), so two pages can never disagree. Pure; no screen code.
// 29 Dec 2026, asked for by QK. It decides nothing new: "does it suit me" is fit() in js/skinproducts.js, clashes are
// js/skinactives.js, and what to watch is the rule list in js/skincare.js. This file puts them side by side.
//  - Watch beats helpful, always. A product that is not fine for this person shows no benefits.
//  - "helpful" needs a source (src: data/skin-routine-sources.json, or SOURCES below). Lines without one are [J]: our own
//    plain words for what an ingredient does in the bottle. Benefits are cosmetic wording, never a promise or a treatment.
//  - Open clinical questions, so left without a line: tranexamic acid, Thiamidol, and whether a lactate counts as an acid.
import * as P from './skinproducts.js';
import { checkClashes, findActives } from './skinactives.js';
import { checkIngredients, UV } from './skincare.js';

export const SOURCES = Object.freeze({
  aadDry: 'AAD, Dermatologists\' top tips for relieving dry skin: https://www.aad.org/public/everyday-care/skin-care-basics/dry/dermatologists-tips-relieve-dry-skin',
  glycerol2008: 'Fluhr JW et al. Glycerol and the skin. Br J Dermatol 2008. PMID 18510666, doi 10.1111/j.1365-2133.2008.08643.x',
  panthenol2002: 'Ebner F et al. Topical use of dexpanthenol in skin disorders. Am J Clin Dermatol 2002. PMID 12113650, doi 10.2165/00128071-200203060-00005',
});
/** What helps: by active group (js/skinactives.js) or by name. good: the benefit shown on the product page. */
export const HELP = Object.freeze([
  { id: 'retinoid', name: 'Retinoid', line: 'Can soften the look of fine lines. Evenings only.', good: 'Softer look of fine lines', src: ['kafi2007', 'aadRetinoid'] },
  { id: 'aha', name: 'AHA acid', line: 'Smooths the surface of skin. Evenings only.', good: 'Smoother feel', src: ['kornhauser2010'] },
  { id: 'bha', name: 'Salicylic acid', line: 'Works inside pores.', good: 'Clearer-looking pores', src: ['kornhauser2010'] },
  { id: 'vitc', name: 'Vitamin C', line: 'Can help skin look brighter. Mornings.', good: 'Brighter look', src: ['alniaimi2017'] },
  { id: 'niacinamide', name: 'Niacinamide', line: 'Can help skin look more even and less shiny.', good: 'More even look', src: ['bissett2005', 'draelos2006'] },
  { id: 'ceramides', name: 'Ceramides', line: 'Help dry skin hold water.', good: 'Helps skin hold water', src: ['aadMoist'] },
  { id: 'ha', name: 'Hyaluronic acid', line: 'Draws water into the top of the skin.', good: 'Helps skin hold water', src: ['aadMoist'] },
  { id: 'panthenol', name: 'Panthenol', re: /panthenol/, line: 'Helps skin hold water and feel soft.', good: 'Softer feel', src: ['panthenol2002'] },
  { id: 'glycerin', name: 'Glycerin', re: /\bglycer(in|ine|ol)\b/, line: 'Draws water into the skin.', good: 'Helps skin hold water', src: ['aadDry', 'glycerol2008'] },
  { id: 'soften', name: 'Softeners', re: /\b(petrolatum|dimethicone|mineral oil|paraffinum liquidum|jojoba)\b|butyrospermum|shea butter|simmondsia/, line: 'Seals water in and softens dry skin.', good: 'Softer feel', src: ['aadDry'] },
]);
const helpOf = Object.fromEntries(HELP.map(h => [h.id, h]));
// [J] What the rest does, in a few words. No line at all is better than a guess.
const NOTES = [
  [/^(water|aqua|eau|purified water)\b/, ''],
  [/\b(cetyl|stearyl|cetearyl|cetostearyl|behenyl|myristyl|arachidyl|isostearyl|isocetyl) alcohol\b|\bc\d+-\d+ alcohols?\b/, 'Fatty alcohol. Softens. Not drying alcohol.'],
  [/phenoxyethanol|ethylhexylglycerin|chlorphenesin|sodium benzoate|potassium sorbate|benzyl alcohol|caprylyl glycol|1,2-hexanediol|dehydroacet/, 'Keeps the product fresh.'],
  [/butylene glycol|propanediol|propylene glycol|pentylene glycol|dipropylene glycol|betaine$|trehalose|sorbitol|sodium pca|sodium lactate|\burea\b/, 'Helps hold water.'],
  [/carbomer|xanthan|crosspolymer|cellulose|acrylate|\bgum\b/, 'Makes it thicker.'],
  [/citric acid|sodium hydroxide|tromethamine|triethanolamine|potassium hydroxide|arginine/, 'Sets the pH.'],
  [/\bedta\b/, 'Keeps the product stable.'],
  [/cocamidopropyl|sodium cocoyl|glucoside|sulfosuccinate|laureth sulfate|sodium lauroyl|myristoyl|cocoamphoacetate/, 'Helps it clean or mix.'],
  [/centella|madecass|asiatic/, 'Plant extract. Early research only.'],
  [/snail/, 'Snail filtrate. Early research only.'],
  [/ferment/, 'Made by fermenting. Early research only.'],
  [/peptide/, 'Small protein pieces. Early research only.'],
  [/tocopher/, 'Vitamin E. Keeps oils fresh.'],
  [/allantoin|squalane|triglyceride|soja|helianthus|isopropyl palmitate|isohexadecane|dicaprylyl/, 'Softens skin.'],
  [/glyceryl stearate|\bpeg-\d|polysorbate|ceteareth|laureth-\d|sorbitan|lecithin|(stearic|palmitic|myristic|lauric) acid|cetearyl olivate|distearate/, 'Helps oil and water mix.'],
  [/\bcholesterol\b/, 'A fat also found in skin.'],
  [/titanium dioxide|iron oxides?|\bci \d{5}/, 'Colour or cover.'],
];
// Short words for each rule group of js/skincare.js. These four groups are for everyone; the rest only when they apply.
const ALWAYS = new Set(['fragrance', 'essentialOil', 'alcohol', 'dryingAlcohol', 'isothiazolinone', 'formaldehydeReleaser', 'contactAllergen', 'lighteningRisk']);
const WATCH = { fragrance: 'Fragrance. Some skins react to it.', essentialOil: 'Fragrant plant oil. Some skins react to it.', alcohol: 'Drying alcohol. Can dry or sting.', dryingAlcohol: 'Drying alcohol. Can dry or sting.', otherIrritant: 'Can sting sensitive skin.', acidExfoliant: 'Acid. Can sting sensitive skin.', isothiazolinone: 'Preservative. Some skins react to it.', formaldehydeReleaser: 'Preservative. Some skins react to it.', lanolin: 'Wool fat. Some skins react to it.', contactAllergen: 'Some skins react to it.', dryActives: 'Can dry your skin.', strongSurfactant: 'Strong cleaner. Can dry your skin.', comedogenic: 'May clog pores for some.', retinoid: 'Not when pregnant, trying for a baby or breastfeeding.', hydroquinone: 'Medicine. Ask your doctor.', pregnancySparingly: 'Pregnant or breastfeeding: ask your pharmacist.', markIrritant: 'Can sting, and stinging can leave marks.', sunSensitiser: 'Skin burns faster in the sun. Wear sunscreen.', lighteningRisk: 'Medicine or banned ingredient. Ask a pharmacist.', porcine: 'From pork.', animalSourceUnknown: 'May be from an animal. The pack does not say.', insectColour: 'Colour made from insects.', squalene: 'May be from shark or plants. The pack does not say.', ethanolHalal: 'Alcohol (ethanol).' };

const USES = Object.freeze({ cleanser: 'Washes off oil and dirt', sunscreen: 'Protects from the sun' });
export const WORD = Object.freeze({ ok: 'No clash found', ask: 'Ask first', stop: 'Stop', unknown: 'Not checked', fail: 'Fail' }); // 30 Dec 2026: 'Fine for you' promised more than was checked

const seen = new Map(); // the same 3,000 names come back on every pack: read each once per person
function readOne(name, p, who) {
  const key = `${P.whoKey(who)}|${p.kind === 'sunscreen'}|${name}`; let r = seen.get(key);
  if (!r) { if (seen.size > 20000) seen.clear(); seen.set(key, r = readName(name, p, who)); }
  return r;
}
function readName(name, p, who) {
  const n = name.toLowerCase(), self = P.fit({ name, kind: 'serum', text: name }, who), acts = findActives(n);
  if ((self.level === 'stop' || self.level === 'ask') && self.why !== 'scent') return { name, tag: 'watch', line: self.text };
  const flags = checkIngredients([n], who).flags.filter(f => WATCH[f.group] && (f.relevant || ALWAYS.has(f.group))), f = flags.find(x => x.relevant) || flags[0];
  if (f) return { name, tag: 'watch', line: WATCH[f.group] };
  if (p.kind === 'sunscreen' && UV.some(u => u.re.test(n))) return { name, tag: 'helpful', line: 'Sun filter.' };
  if (UV.some(u => !u.mineral && u.re.test(n))) return { name, tag: null, line: 'Sun filter.' };
  const h = acts.map(a => helpOf[a.group]).find(Boolean) || HELP.find(x => x.re?.test(n));
  if (h) return { name, tag: 'helpful', line: h.line, help: h.id };
  return { name, tag: null, line: NOTES.find(([re]) => re.test(n))?.[1] || '' };
}
const memo = new WeakMap();
/** Clashes p has with the products already used: the same rules and the same words as Your routine. swap: the one product p would take the place of. */
function clashOf(p, who, mine, swap) {
  const me = '\u0000', own = mine.find(m => m.pid === p.id || m.id === p.id), others = mine.filter(m => m !== own && m !== swap), c = P.forCheck(p);
  return checkClashes([...others.map(P.forCheck), { name: me, kind: p.kind, text: `${c.name} ${c.text}`, when: own?.when || P.whenFor(p) }], { rx: who.rx || [], pregnant: !!who.pregnant, minor: !!who.minor })
    .filter(x => x.level !== 'ok' && x.names.includes(me) && !/^(preg|minor|rx|hq)/.test(x.id)) // those four are about the person: fit() has said it
    .map(x => ({ id: x.id, level: x.level, with: x.names.filter(n => n !== me), text: x.text }));
}
/**
 * Everything the app may say about one product for one person.
 * who: { pregnant, minor, rx, held, sensitive, itchy, type, darkMarks, halal, breakoutProne }. mine: the products in the routine.
 * who.failed: Set of product ids the member marked as a fail; her own word is shown, never ours.
 * { level, word, tone (the colour of the word), failed, text, clash: [{ level, with, text }], react: [names], has: [key ingredients in it, good for this person or not], benefits: [≤4], key: [{ id, name, line }],
 *   ingredients: [{ name, tag: 'helpful' | 'watch' | null, line }], full, count: { all, helpful, watch },
 *   checks: { scent, alcohol } (true | false | null = not known) }
 */
export function facts(p, who = {}, mine = [], swap = null) {
  let m = memo.get(p); if (!m) memo.set(p, m = {});
  const base = (m[P.whoKey(who)] ??= read(p, who)), clash = clashOf(p, who, mine, swap).filter(c => base.level !== 'stop' || c.id !== 'noSpf'), real = clash.filter(c => c.id !== 'noSpf');
  const warns = base.level === 'stop' || base.level === 'ask', failed = !!who.failed?.has(p.id), take = base.level === 'ok' && real.length;
  return { ...base, clash, failed, benefits: failed ? [] : base.benefits, tone: warns ? base.level : failed ? 'unknown' : take ? 'ask' : base.level, word: warns ? base.word : failed ? WORD.fail : take ? 'Take care' : base.word };
}
function read(p, who) {
  const f = P.fit(p, who), full = P.listed(p), ingredients = P.ingredients(p).map(n => readOne(n, p, who)), tagged = t => ingredients.filter(i => i.tag === t);
  // Named by the product itself ("Niacinamide serum") when there is no list to read.
  const ids = new Set([...tagged('helpful').map(i => i.help), ...(ingredients.length || f.level === 'stop' || f.level === 'ask' ? [] : P.groups(p))]);
  const key = HELP.filter(h => ids.has(h.id) && h.id !== 'soften').map(({ id, name, line }) => ({ id, name, line }));
  // [J] A benefit is only claimed for what sits in the first third of the list, and never for something rinsed off.
  const early = new Set(ingredients.slice(0, Math.ceil(ingredients.length / 3)).map(i => i.help));
  const checks = { scent: P.scent(p), alcohol: P.dryAlcohol(p) };
  const benefits = f.level !== 'ok' ? [] : [...new Set([USES[p.kind], ...(p.kind === 'cleanser' ? [] : HELP.filter(h => early.has(h.id)).map(h => h.good)), checks.scent === false && 'No fragrance listed', checks.alcohol === false && 'No drying alcohol listed'].filter(Boolean))].slice(0, 4);
  return { level: f.level, word: WORD[f.level], text: f.text, react: P.reacts(p), has: HELP.filter(h => h.id !== 'soften' && (P.groups(p).includes(h.id) || ingredients.some(i => h.re?.test(i.name.toLowerCase())))).map(h => h.name), benefits, key, ingredients, full, checks,
    count: { all: ingredients.length, helpful: tagged('helpful').length, watch: tagged('watch').length } };
}
/** The "Contains" line for a set of products: each key ingredient once, strongest first. */
export const contains = (products, who, max = 5) => { const ids = new Set(products.flatMap(p => facts(p, who).key.map(k => k.id))); return HELP.filter(h => ids.has(h.id)).slice(0, max).map(({ id, name, line }) => ({ id, name, line })); };

/** Two products next to each other: the same rows, read from facts(). A difference is marked; nothing is scored. */
export function compare(a, b, who, mine = []) {
  const x = facts(a, who, mine), y = facts(b, who, mine), yes = v => (v == null ? 'Not known' : v ? 'Yes' : 'None listed'), list = f => f.has.join(', ') || (f.full ? 'None we know' : 'Not known');
  const row = (name, p, q) => ({ name, a: p, b: q, same: p === q });
  return [row('For you', x.word, y.word), row('Kind', P.KIND_NAME[a.kind] || 'Not known', P.KIND_NAME[b.kind] || 'Not known'), row('Contains', list(x), list(y)),
    row('Fragrance', yes(x.checks.scent), yes(y.checks.scent)), row('Drying alcohol', yes(x.checks.alcohol), yes(y.checks.alcohol)),
    row('To watch', x.full ? String(x.count.watch) : 'Not known', y.full ? String(y.count.watch) : 'Not known'), row('Ingredients', x.full ? String(x.count.all) : 'Not known', y.full ? String(y.count.all) : 'Not known')];
}

/* ---------- Browse: filters with counts ---------- */
export const HAS = Object.freeze(['niacinamide', 'ha', 'ceramides', 'vitc', 'retinoid', 'bha', 'aha', 'panthenol']);
const suits = (p, who) => !who.failed?.has(p.id) && P.fit(p, who).level === 'ok';
const hasKey = (p, id) => (id === 'panthenol' ? P.ingredients(p).some(i => helpOf.panthenol.re.test(i.toLowerCase())) : P.groups(p).includes(id));
/** F: { q, kind, from, has, fine, plain }. fine: only what is fine for me. plain: no fragrance listed (a full list is needed to say so). */
export function browse(list, F = {}, who = {}, skip = '') {
  return P.search(F.q, list, { kind: skip === 'kind' ? '' : F.kind, from: skip === 'from' ? '' : F.from, max: Infinity })
    .filter(p => (skip === 'has' || !F.has || hasKey(p, F.has)) && (skip === 'fine' || !F.fine || suits(p, who)) && (skip === 'plain' || !F.plain || P.scent(p) === false))
    .map((p, i) => ({ p, i, k: skip || F.q ? 0 : (p.from === 'me' ? 0 : 2 * (1 + Object.keys(P.FROM).indexOf(p.from))) + (suits(p, who) ? 0 : 1) }))
    .sort((a, b) => a.k - b.k || a.i - b.i).map(x => x.p); // Korean first as before, and in each group what suits this person first
}
/** How many each choice would leave, with the other choices kept. */
export function counts(list, F, who) {
  const n = (dim, of) => { const l = browse(list, F, who, dim); return k => l.filter(p => of(p, k)).length; };
  const from = n('from', (p, k) => P.isFrom(p, k)), kind = n('kind', (p, k) => p.kind === k), has = n('has', hasKey), all = (o, f) => Object.fromEntries(o.map(k => [k, f(k)]));
  return { from: all(Object.keys(P.FROM), from), kind: all(Object.keys(P.KIND_NAME), kind), has: all(HAS, has), fine: n('fine', p => suits(p, who))(), plain: n('plain', p => P.scent(p) === false)() };
}
