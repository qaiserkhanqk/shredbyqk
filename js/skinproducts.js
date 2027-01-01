// Skin products: the list, what suits this person, similar products and ingredient links. Pure; no screen code.
// Data: data/skin-products.json, built by tools/build-skin-products.py from Open Beauty Facts (ODbL) and the US FDA's open
// labels (CC0). Pictures: img/skin, cut out of Open Beauty Facts photos (CC BY-SA, img/skin/CREDITS.txt); the rest is drawn (js/skinpacks.js).
// 29 Dec 2026, asked for by QK. Rules:
//  - Only a product whose ingredients are listed can be offered. Without them the clash, pregnancy and under-18 checks
//    have nothing to read, so the member may still add it, marked "not checked".
//  - A medicine (js/skin-rules.js isMedicine) is never offered. Nothing here ranks by price or payment.
//  - 30 Dec 2026 (QK): a product without a full list is in no list at all, only where the member already has it. A list from
//    one source, not checked against the pack, comes last, and never to someone a wrong list could hurt (careful()).
import { activesOf, checkClashes } from './skinactives.js';
import { isMedicine } from './skin-rules.js';
import { inGroup } from './skincare.js';
import { points } from './skin-picks.js'; // which of the products that suit comes first

export const KIND_NAME = Object.freeze({ cleanser: 'Cleanser', toner: 'Toner', serum: 'Serum', moisturiser: 'Moisturiser', sunscreen: 'Sunscreen', eye: 'Eye care', mask: 'Mask', exfoliant: 'Exfoliant' });
export const FROM = Object.freeze({ kr: 'Korean', jp: 'Japanese', pk: 'In Pakistan', ae: 'In the UAE', gl: 'Worldwide' });
/** From a country, or seen on sale there (Pakistan, the UAE) by someone who added it to Open Beauty Facts. */
export const isFrom = (p, k) => p.from === k || !!p.sold?.includes(k);
/** The kinds of product that can fill a routine step (js/skinroutine.js slot). */
export const SLOT_KINDS = Object.freeze({ cleanse: ['cleanser'], moisturise: ['moisturiser'], spf: ['sunscreen'], treat: ['serum', 'toner', 'exfoliant', 'moisturiser'] });
const STRONG = ['retinoid', 'aha', 'bha'], ACTIVE = [...STRONG, 'vitc'];

/** Why we may show a photo, best first. Anything else is not shown. A brand's or feed's photo needs only its file, an entry in `f` and its source in photoSources. */
export const MAY = Object.freeze(['brand', 'partner feed', 'open licence']);
function photoOf(list, sources) {
  const ok = (list || []).filter(x => /^[\w-]+\.webp$/.test(x.p) && MAY.includes(sources?.[x.m]?.may)).sort((a, b) => MAY.indexOf(sources[a.m].may) - MAY.indexOf(sources[b.m].may))[0];
  return ok ? { pic: `img/skin/${ok.p}`, by: ok.m, ...sources[ok.m] } : null;
}
export function decode(file) {
  const off = file?.photosOff, hide = b => off === true || (Array.isArray(off) && off.includes(b)); // if a brand objects: every photo, or that brand's, becomes the drawn pack (PHOTOS_OFF in tools/build-skin-products.py)
  return (file?.products || []).map(p => [p, hide(p.b) ? null : photoOf(p.f, file.photoSources)]).map(([p, photo]) => ({ id: (p.s === 'f' ? 'fda' : 'obf') + p.c, ...(p.s === 'f' ? { label: p.c } : { code: p.c }), date: p.d, from: p.o, ...(p.w ? { sold: p.w } : {}), ...(p.u ? { use: p.u } : {}), brand: p.b, name: p.n, ...(p.a ? { aka: p.a } : {}), kind: p.k, sure: p.s === 'f' || p.v === 1, photo, pic: photo?.pic || null, text: p.t || '' }));
}
const memo = new WeakMap();
const cached = (p, key, make) => { let m = memo.get(p); if (!m) memo.set(p, m = {}); return (m[key] ??= make()); };

export const checkName = p => `${p.brand && !String(p.name).toLowerCase().includes(p.brand.toLowerCase()) ? p.brand + ' ' : ''}${p.name}`;
/** What the safety checks read. After the member corrects a list, the old one still counts here: a mistake must never remove a warning. */
export const checkText = p => english(p.was ? `${p.text}, ${p.was}` : p.text || '');
/** The same product as the clash checker should read it. aka: the name in the data before it was put into English; still read, never shown. */
export const forCheck = p => ({ ...p, name: english(p.name || ''), text: p.aka ? `${english(p.aka)}, ${checkText(p)}` : checkText(p) });
export const actives = p => cached(p, 'act', () => activesOf(forCheck(p)));
export const groups = p => cached(p, 'grp', () => [...new Set(actives(p).map(a => a.group))]);
/**
 * A full ingredient list, as far as we can tell: at least 8 names, all in letters we can read. Fewer is usually only the
 * "active ingredients" box. 30 Dec 2026: a list that is cut off, only the "key" or active part, or mixed up with other
 * text on the pack is not a full list either. [J] A list with a name missing in the middle cannot be told from a whole one.
 */
const FOREIGN = /[\u0370-\u1cff\u3040-\ud7ff]{2}/;
export const listed = p => cached(p, 'listed', () => ingredients(p).length >= 8 && !FOREIGN.test(p.text) && !partly(p.text));
const PACK_TALK = /\b(the|your|rinse|massage|apply|directions|precautions?|dermatologists?|uso)\b/i;
function partly(text) {
  const t = text.trim(), open = t.slice(Math.max(t.lastIndexOf(')'), t.lastIndexOf(']')) + 1), all = split(t);
  return /\.{3}|…|[,&(/-]$/.test(t) || (/\(/.test(open) && !/\((code|fi?\.?i?\.?l)/i.test(open)) || /\bkey ingredients?\b/i.test(t) || (/\bactive ingredients?\b/i.test(t) && !/\b(inactive|other) ingredients?\b/i.test(t))
    || all.slice(0, 3).some(x => PACK_TALK.test(x)) || all.some(x => x.length >= 80);
}
/** The active is there to do something: in the name, or in the first third of the list. [J] A trace at the end is often only for pH. */
export const leads = (p, g) => cached(p, `lead-${g}`, () => { const i = ingredients(p), n = Math.ceil(i.length / 3); return [{ name: p.name }, { text: i.slice(0, n).join(', ') }].some(x => activesOf(x).some(a => a.group === g)); });

/** Stricter, for the vitamin C and niacinamide steps: high in the list itself. [J] A pad with "Vitamin C" in its name had it after its fragrant oils. */
export const high = (p, g) => cached(p, `high-${g}`, () => { const i = ingredients(p); return activesOf({ text: i.slice(0, Math.ceil(i.length / 3)).join(', ') }).some(a => a.group === g); });
/** Sponge spicules: tiny needles that open channels in the skin (PMID 34959402, 41402578). [J] Never picked, above all not with a retinoid; no independent test of the two together on faces was found. Still in search. */
export const spicules = p => cached(p, 'spic', () => /spicul|spongilla|hydroly[sz]ed sponge/i.test(`${p.name}, ${p.aka || ''}, ${checkText(p)}`));

// Read from every piece of the list, also pieces too long to show as a name, and from the list before a correction.
const pieces = p => cached(p, 'pieces', () => split(checkText(p)));
const anyIn = (p, key, ...g) => cached(p, key, () => pieces(p).some(i => inGroup(i, ...g)));
const none = p => (listed(p) && pieces(p).every(i => i.length < 80) ? false : null);
/** Fragrance or fragrant plant oil; drying alcohol (never cetyl, stearyl, cetearyl or behenyl). true, false, or null: not fully read, so not known. */
export const scent = p => anyIn(p, 'scent', 'fragrance', 'essentialOil') || none(p);
export const dryAlcohol = p => anyIn(p, 'dry', 'alcohol') || none(p);
/** Names in the list that skin can react to, also those only in the list before a correction. */
export const reacts = p => cached(p, 'react', () => { const l = pieces(p).filter(i => inGroup(i, 'fragrance', 'essentialOil', 'isothiazolinone', 'formaldehydeReleaser', 'contactAllergen')).map(i => (i.length < 60 ? i : inGroup(i, 'fragrance', 'essentialOil') ? 'fragrance' : 'a preservative')); return [...new Map(l.map(i => [i.toLowerCase(), i])).values()]; });
// Medicines that turn up in creams, some hidden in imported ones. Never offered, never praised: a pharmacist's question.
const MEDICINE = /\b(clobetas|betameth|hydrocortis|mometas|triamcin|fluocin|dexameth|prednis|minoxidil|ketocona|clotrimaz|miconaz|terbinaf|tazarot|trifarot|tretinoin|isotretin|adapalen|clindamyc|erythromyc|metronidaz|ivermect|tacrolim|pimecrolim|lidocain|benzocain|neomyc|bacitrac|mupiroc|hydroquinon|benzoyl ?peroxid|azelaic)\w*|\bmercur(y|ous|ic)\b|\bcalomel\b|hydrargyr/i;
const medicine = p => cached(p, 'med', () => MEDICINE.test(`${p.name}, ${p.aka || ''}, ${checkText(p)}`));

export const whoKey = (w = {}) => JSON.stringify([!!w.pregnant, !!w.minor, w.rx || [], [...(w.held || [])], !!w.sensitive, !!w.itchy, w.type || '', !!w.darkMarks, !!w.halal, !!w.breakoutProne, [...(w.concerns || [])].sort(), !!w.careful]);
/**
 * Does it suit this person? who: { pregnant, minor, rx: [ids], held: Set, sensitive, itchy }
 * { level: 'ok' | 'ask' | 'stop' | 'unknown', text, why }. 'unknown': no ingredient list, so nothing could be checked.
 * The only place this is decided: lists, cards, the product page and Compare all read it (js/skinfacts.js).
 */
export const fit = (p, who = {}) => cached(p, `fit-${whoKey(who)}`, () => fitNow(p, who));
function fitNow(p, who) {
  const g = groups(p), has = x => g.includes(x), rx = (who.rx || []).filter(x => x !== 'none');
  const stop = checkClashes([{ ...forCheck(p), when: 'pm' }], { pregnant: !!who.pregnant, rx, minor: !!who.minor }).find(c => c.level === 'stop');
  if (stop) return { level: 'stop', text: stop.text };
  if (medicine(p) || actives(p).some(a => isMedicine(a.id) || isMedicine(a.group))) return { level: 'ask', text: 'Ask a pharmacist first.' };
  if (who.minor && has('aha')) return { level: 'ask', text: 'Under 18: ask a pharmacist first.' };
  // The AAD's "use sparingly, talk to your doctor" list for pregnancy (js/skincare.js pregnancySparingly) is asked about here too.
  if (who.pregnant && (has('bha') || anyIn(p, 'preg', 'pregnancySparingly', 'retinoid', 'hydroquinone'))) return { level: 'ask', text: 'Pregnant or breastfeeding: ask your pharmacist first.' };
  if (rx.length && ACTIVE.some(has)) return { level: 'ask', text: 'You use a prescription for your skin: ask your pharmacist first.' };
  if (who.held?.size && ACTIVE.some(x => has(x) && who.held.has(x))) return { level: 'ask', text: 'With your health condition or medicine: ask your pharmacist first.' };
  // AAD, sensitive skin: fragrance-free, and try new products on a small area first (aadSensitive).
  if ((who.sensitive || who.itchy) && scent(p)) return { level: 'ask', why: 'scent', text: 'Has fragrance. Try a little on your arm first.' };
  if (listed(p) && !checked(p) && careful(who)) return { level: 'unknown', text: '' };
  if (!listed(p) || ((who.sensitive || who.itchy) && scent(p) == null)) return { level: 'unknown', text: 'No full ingredient list, so this is not checked.' };
  return { level: 'ok', text: '' };
}
/** The list was read from the pack itself: the US label, the photo of the ingredient panel, or the member's own typing or correction. */
export const checked = p => p.sure !== false || p.was != null;
/** Someone a wrong list could hurt: sensitive skin, pregnancy, under 18, a prescription, or any declared condition, allergy or medicine. */
export const careful = (w = {}) => !!(w.careful || w.sensitive || w.itchy || w.pregnant || w.minor || w.held?.size || (w.rx || []).some(x => x !== 'none'));
/** Can it be in a list at all? Without a full ingredient list, only the member's own or already saved products (kept: Set of ids). */
export const shown = (p, kept) => p.from === 'me' || listed(p) || !!kept?.has(p.id);
const third = p => cached(p, 'third', () => { const i = ingredients(p); return i.slice(0, Math.ceil(i.length / 3)); });
/** The SPF a product's name states: "SPF 50", "30 SPF" or "50+". 0: not stated in our list. */
export const spfOf = p => { const m = String(p.name).match(/SPF ?(\d+)|\b(\d+) ?SPF\b|\b([3-9]0)\+/i); return m ? +(m[1] || m[2] || m[3]) : 0; };
const picked = (p, who, step) => cached(p, `pick-${step}-${whoKey(who)}`, () => points({ kind: p.kind, name: p.name, all: ingredients(p), first: third(p), has: g => groups(p).includes(g), scent: scent(p), alcohol: dryAlcohol(p), spf: spfOf(p) }, who, step));
/** Why a product is where it is, for our own records and tests; never shown. */
export const pickWhy = (p, who, step = '') => picked(p, who, step).why;
/** Only decides between products that suit equally: one with a picture before one with a drawn pack. */
const looks = p => (p.pic ? 1 : 0);
/** What the member marked as a fail (who.failed) is never offered. */
const offer = (p, who) => !who.failed?.has(p.id) && fit(p, who).level === 'ok';
const ORDER = { me: -1, kr: 0, jp: 1, pk: 2, gl: 3 }; // QK, 29 Dec 2026: Korean first, then Japanese, then sold in Pakistan
const byOrder = (a, b) => (ORDER[a.from] ?? 9) - (ORDER[b.from] ?? 9) || listed(b) - listed(a) || looks(b) - looks(a) || a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name);

// QK's "Korean first" stays, as a head start of one and a half points [J]: it wins between near equals, not over what suits the skin.
// A real photo wins only between near equals [J]: smaller than the smallest skin rule (half a point). At .25 it began to cost skin points.
// 31 Dec 2026: in the treatment steps a photo counts more (.6): over the half-point extras and where a brand is sold, never over a rule of one point or more, a checked list or Korean first.
const PHOTO = .2, PHOTO_TREAT = .6;
const HOME = { me: 2, kr: 1.5, jp: .75, pk: .5 };
const best = (list, who, step, photo = PHOTO) => { const at = new Map(list.map(p => [p, (checked(p) ? 100 : 0) + picked(p, who, step).n + (HOME[p.from] || 0) + (p.pic ? photo : 0)])); return list.sort((a, b) => at.get(b) - at.get(a) || byOrder(a, b)); };
/** The products for one routine step, best for this person first. The first one is the app's choice: right kind, the step's own ingredient, no other strong active, and suits. */
export function forStep(step, who, list, max = 12) {
  const kinds = SLOT_KINDS[step?.slot]; if (!kinds || step.id === 'rx') return [];
  const want = step.slot === 'treat' ? step.guide : null;
  const strong = STRONG.includes(want), fits = list.filter(p => kinds.includes(p.kind) && p.use !== 'body' && !spicules(p) && offer(p, who) && (!want || (groups(p).includes(want) && (strong ? leads : high)(p, want) && placeFor(p).slot === 'treat')) && !groups(p).some(g => STRONG.includes(g) && g !== want));
  const l = best(fits, who, step.guide || step.slot, want ? PHOTO_TREAT : PHOTO); // spread over the brands, but never a list from one source before a checked one
  // 31 Dec 2026: the step says SPF 30 or higher, so a sunscreen that states it goes before one whose number is not in our list.
  // Not for dark marks: there the tint decides, and almost no tinted one in the list states its number.
  if (step.slot === 'spf' && !who.concerns?.has('pigment')) l.sort((a, b) => (spfOf(b) >= 30) - (spfOf(a) >= 30));
  // A niacinamide or vitamin C cream suits this step and Moisturise, and was picked for both: put on twice. Creams come after serums here.
  const cream = p => !!want && !strong && p.kind === 'moisturiser', turn = ok => spread([...l.filter(p => checked(p) === ok && !cream(p)), ...l.filter(p => checked(p) === ok && cream(p))], max);
  return [...turn(true), ...turn(false)].slice(0, max);
}
/** The routine without the treatments nothing suits: left out, not filled with a poor match. make(no): builds it; can(step, part): is there a product? */
export function fitRoutine(make, can) {
  const r = make({}), gap = (part, ...ids) => r[part].some(s => ids.includes(s.id) && !can(s, part)), no = { noAcid: gap('pm', 'aha', 'bha'), noVitc: gap('am', 'vitc') };
  return no.noAcid || no.noVitc ? make(no) : r;
}
/** No more than two from one brand before every other brand has had a turn. */
function spread(list, max) {
  const n = {}, first = [], rest = [];
  for (const p of list) ((n[p.brand] = (n[p.brand] || 0) + 1) <= 2 ? first : rest).push(p);
  return [...first, ...rest].slice(0, max);
}

/** The ingredient list as clean names, in pack order. */
export const ingredients = p => cached(p, 'ing', () => split(p.text).filter(x => x.length < 80));
function split(text) {
  const seen = new Set(); return String(text || '').replace(/\b(in)?active ingredients?\s*:?/gi, ',').replace(/^[\s,]*.{0,30}?ingr[eé]dient\w*\s*[:.]?\s*/i, '').replace(/(\d),(?=\d)/g, '$1\u0001').split(/,|[•;·\n]|\s-\s(?=[A-Z])|\.\s+(?=[A-Z])/)
    .map(x => x.replace(/\u0001/g, ',').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim()).filter(x => x.length > 1 && /\p{L}/u.test(x) && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase()));
}
const norm = s => s.toLowerCase().replace(/\([^)]*\)/g, '').replace(/\b(aqua|eau)\b(\/\w+)*/g, 'water').replace(/^(water|aqua|parfum|fragrance)\s*\/.*$/, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
const names = p => cached(p, 'set', () => new Set(ingredients(p).map(norm).filter(Boolean)));
const BASE = new Set(['water', 'glycerin', 'phenoxyethanol', 'butylene glycol', 'ethylhexylglycerin', 'disodium edta', 'xanthan gum', 'carbomer', 'citric acid', 'sodium hydroxide', 'parfum', 'fragrance', 'caprylyl glycol', '1 2 hexanediol', 'tromethamine', 'propanediol', 'pentylene glycol', 'sodium chloride', 'chlorphenesin']);
/**
 * Similar products: the same kind, suits this person, and shares the most ingredients. Everyday base ingredients (water,
 * glycerin, preservatives) count for a fifth. [J] the weights and the 0.15 floor are our judgement.
 * Returns [{ p, same, of }]: "same" of this product's "of" listed ingredients. Never called identical or a copy.
 */
export function similar(p, who, list, max = 12) {
  const a = names(p); if (a.size < 8) return [];
  const w = x => (BASE.has(x) ? .2 : 1), sum = s => [...s].reduce((t, x) => t + w(x), 0), wa = sum(a), key = groups(p).filter(g => ACTIVE.includes(g));
  const out = [];
  for (const q of list) {
    if (q.id === p.id || q.kind !== p.kind || q.use !== p.use || !offer(q, who)) continue;
    const g = groups(q); if (ACTIVE.some(x => g.includes(x) !== key.includes(x))) continue; // the same strong ingredients, or none
    const b = names(q); if (b.size < 8) continue;
    const both = [...a].filter(x => b.has(x)), s = sum(both), score = s / (wa + sum(b) - s);
    if (score >= .15) out.push({ p: q, same: both.length, of: a.size, score });
  }
  return out.sort((x, y) => y.score - x.score || byOrder(x.p, y.p)).slice(0, max).sort((x, y) => near(y) - near(x) || checked(y.p) - checked(x.p) || looks(y.p) - looks(x.p) || y.score - x.score); // the closest first; between equally close ones the better photo
}
const near = x => Math.round(x.score * 20); // [J] within a twentieth counts as equally close
export const withIngredient = (group, who, list, max = 24) => spread(list.filter(p => groups(p).includes(group) && leads(p, group) && offer(p, who)).sort((a, b) => checked(b) - checked(a) || byOrder(a, b)), max);

const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); // "loreal" and "l'oréal" are the same word
/** Search by name, brand, kind or the number under the bars. Every word must match. */
export function search(q, list, { kind = '', from = '', max = 30 } = {}) {
  const digits = String(q || '').replace(/\D/g, '');
  if (digits.length >= 8 && digits.length === String(q).replace(/\s/g, '').length) { const z = c => c.replace(/^0+/, ''); return list.filter(p => p.code && z(String(p.code)) === z(digits)); }
  const words = fold(q).split(' ').filter(Boolean);
  return list.filter(p => (!kind || p.kind === kind) && (!from || isFrom(p, from)) && words.every(w => cached(p, 'hay', () => fold(`${p.brand} ${p.name} ${p.aka || ''} ${KIND_NAME[p.kind]} ${FROM[p.from]}`)).includes(w))).sort(byOrder).slice(0, max);
}
/** The step a product belongs to: { slot, when }. */
export function placeFor(p) {
  const g = groups(p);
  if (p.kind === 'sunscreen') return { slot: 'spf', when: 'am' };
  if (p.kind === 'cleanser') return { slot: 'cleanse', when: 'both' };
  if (STRONG.some(x => g.includes(x))) return { slot: 'treat', when: 'pm' };
  if (g.includes('vitc')) return { slot: 'treat', when: 'am' };
  return { slot: p.kind === 'moisturiser' ? 'moisturise' : 'treat', when: 'both' };
}
/** The member's own product for a step in one part of the day ('am' | 'pm'), or null. The latest added wins. A retinol cream fills the retinoid step, not Moisturise. */
export function mineFor(step, part, mine = []) {
  if (!SLOT_KINDS[step?.slot] || step.id === 'rx') return null;
  return [...mine].reverse().find(m => m.kind && placeFor(m).slot === step.slot && (m.when === part || m.when === 'both') && (step.slot !== 'treat' || groups(m).includes(step.guide))) || null;
}
/**
 * Adding p from a step that old already fills: does p take its place? Only when nothing else is lost: the same slot,
 * p suits, and p has every step ingredient old was used for. Otherwise both stay, and the clash checker speaks up.
 */
const STEP_ACTIVES = [...ACTIVE, 'niacinamide'];
export function replaces(p, old, who) {
  if (!old || fit(p, who).level !== 'ok' || placeFor(p).slot !== placeFor(old).slot) return false;
  return placeFor(old).slot !== 'treat' || STEP_ACTIVES.every(g => !groups(old).includes(g) || groups(p).includes(g));
}
/** When to use it. A retinoid or acid is always the evening, whatever it was opened from. */
export function whenFor(p, at, old) {
  const { slot, when } = placeFor(p); if (when !== 'both') return when;
  return old?.when || (slot === 'treat' && at) || 'both';
}

/* ---------- Adding a product by hand, by barcode or from a photo of the pack ---------- */
const KIND_RE = [['cleanser', /clean|wash|foam|micell|makeup remov/], ['sunscreen', /spf|\bsun\b|sunscreen|sunblock|\buv\b/], ['eye', /\beyes?\b/], ['mask', /mask/], ['exfoliant', /exfol|peel|scrub|\baha\b|\bbha\b/], ['toner', /toner|tonic|essence|\bpads?\b/], ['serum', /serum|ampoule|booster|concentrate/], ['moisturiser', /cream|creme|moistur|hydrat|lotion|emulsion|\bgel\b|balm/]];
export const guessKind = name => { const n = fold(name), spf = n.match(/spf ?(\d+)/); if (/after ?sun|self ?tan|bronz/.test(n) || (spf && +spf[1] < 30)) return 'moisturiser'; return kindOf(n); }; // under SPF 30 is not the sunscreen step
const kindOf = n => KIND_RE.find(([, re]) => re.test(n))?.[0] || '';
// The clash checker reads English names; a pack may print another language (the same list as tools/build-skin-products.py).
const ENGLISH = [[/retinaldehyde?|retinaldehyd\b/gi, 'retinal'], [/\bretinolo\b/gi, 'retinol'], [/\bretinyl[ -]?palmitat[eo]?\b|palmitat[eo] (de|di) retin[iy]l[eo]?/gi, 'retinyl palmitate'], [/\btretinoin[ea]\b/gi, 'tretinoin'], [/\bisotretinoin[ea]\b/gi, 'isotretinoin'], [/\badapalene\b|\badapaleno?\b/gi, 'adapalene'],
  [/acid[eo]? salicyl\w+|acido salicilico|salicylsaure/gi, 'salicylic acid'], [/acide? glycol\w+|acido glicolico|glykolsaure/gi, 'glycolic acid'], [/acide? lactique|acido lactico|milchsaure/gi, 'lactic acid'], [/acide? mandelique|acido mandelico|mandelsaure/gi, 'mandelic acid'], [/acide? azelaique|acido azelaico|azelainsaure/gi, 'azelaic acid'], [/acide? ascorbique|acido ascorbico|ascorbinsaure/gi, 'ascorbic acid'],
  [/\bh[iy]dro(qu|ch)inon[ae]?\b/gi, 'hydroquinone'], [/benzoyl ?peroxide?\b|peroxyde de benzoyle|peroxido de benzoilo|perossido di benzoile/gi, 'benzoyl peroxide']];
const plain = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
function english(t) { return ENGLISH.reduce((x, [re, en]) => x.replace(re, en), plain(t)); }
/** Text the member typed, pasted, photographed or looked up. One name a line becomes a list; "<1%" is kept, a web tag is not. */
export function tidyText(t) {
  let x = String(t || '').replace(/<\/?[a-z][^<>]*>/gi, '').replace(/[_*]/g, ''); const lines = x.split('\n').filter(l => l.trim()).length;
  if ((x.match(/,/g) || []).length < lines / 2) x = x.replace(/\n+/g, ', ');
  return english(x).replace(/\s+/g, ' ').trim().slice(0, 3000);
}
/** The ingredient list from the lines a photo of the pack gave. '' when nothing looks like one. The member checks it before saving. */
export function packText(lines = []) {
  const all = lines.join(' ').replace(/\s+/g, ' '), at = all.search(/ingr[eé]dient\w*|\binci\b/i);
  const from = at >= 0 ? all.slice(at).replace(/^(ingr[eé]dient\w*|inci)\s*[:.\-/]*\s*/i, '') : lines.filter(l => (l.match(/,/g) || []).length >= 2).join(' ');
  const end = from.search(/\b(directions?|how to use|warnings?|cautions?|made in|manufactured|distributed|net wt|expir\w*|keep out)\b/i);
  return (end > 0 ? from.slice(0, end) : from).trim();
}
/** An Open Beauty Facts answer as { name, brand, kind, text }, or null when it has no name. Its photo is not used: it may show hands or a shelf. */
export function fromOBF(j) {
  const p = j?.product; if (!p || j.status === 0) return null;
  const s = x => String(x || '').replace(/<\/?[a-z][^<>]*>/gi, '').replace(/\s+/g, ' ').trim(), name = s(p.product_name_en || p.product_name).slice(0, 80); if (!name) return null;
  return { name, brand: s(String(p.brands || '').split(',')[0]).slice(0, 40), kind: guessKind(name), text: tidyText(p.ingredients_text_en || p.ingredients_text) };
}
