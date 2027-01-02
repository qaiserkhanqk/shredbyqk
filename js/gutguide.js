// Gut guide: foods that are good for the gut, made hands-on (QK, 18 Dec 2026: "gut health is also extremely important,
// but it should be more interactive rather than just seeing foods"). Pure logic; the screen is js/gutguide-ui.js.
//
// Three things to do, each tied to a source a gastroenterologist would recognise:
//   1. Plants this week: count the different plant foods eaten since Monday (from the food log, or tapped in), toward 30.
//   2. Fermented foods: which days this week had one (dahi, lassi, kanji ...).
//   3. Build a plate: put foods on a plate and see what it covers, with swaps that keep the meal familiar.
// And, in the 3D viewer, tap an organ to see what it does and which foods support it.
//
// Limits, always shown: these are habits for the gut in general, not medical care. With a declared digestive condition the
// doctor's or dietitian's plan comes first and the app does not push more fibre. It never runs an elimination diet,
// never suggests supplements or probiotics, never scores a microbiome, and never says a food cures or prevents anything.
// Warning signs (js/gut.js WARNING_SIGNS) skip everything and point to care.
import { keyOf, addDays, mondayOf, eatenFood } from './evidence.js';
import { refAllowed } from './dietplan.js';
import { ideaRules } from './food-names.js';
import { gutContext, WARNING_SIGNS, warningCheck } from './gut.js';
import { fibreTarget } from './foodquick.js';
import { targets } from './nutrition.js';

export const GUIDE_FLAGS = Object.freeze({ gutGuide: true }); // QK, 18 Dec 2026: "turn it on"
export const GUIDE_VERSION = 'gutguide-1';
export const REVIEW_STATUS = 'evidence-checked 18 Dec 2026; wording pending clinical review';

/** Sources, each checked on PubMed on 18 Dec 2026 (docs/gut/evidence-check-2026-12-18.md). */
export const SOURCES = Object.freeze({
  reynolds2019: { cite: 'Reynolds A et al. Carbohydrate quality and human health. Lancet 2019;393:434-445', doi: '10.1016/S0140-6736(18)31809-9',
    says: 'Across 185 cohort studies and 58 trials, people eating the most fibre and whole grains had lower rates of heart disease, type 2 diabetes and bowel cancer; the benefit was clearest at 25 to 29 g of fibre a day.' },
  mcdonald2018: { cite: 'McDonald D et al. American Gut. mSystems 2018;3:e00031-18', doi: '10.1128/mSystems.00031-18',
    says: 'In over 10,000 volunteers, people who ate more than 30 different plants a week had a more varied gut microbiome than those who ate 10 or fewer. An observation, not a trial.' },
  wastyk2021: { cite: 'Wastyk HC et al. Gut-microbiota-targeted diets modulate human immune status. Cell 2021;184:4137-4153', doi: '10.1016/j.cell.2021.06.019',
    says: 'In a 17-week randomised study of 36 healthy adults, eating more fermented foods raised gut microbiome diversity and lowered several inflammation markers. Small, so a promising lead rather than settled.' },
  chey2021: { cite: 'Chey SW et al. Kiwifruit, psyllium or prunes in chronic constipation. Am J Gastroenterol 2021;116:1304-1312', doi: '10.14309/ajg.0000000000001149',
    says: 'Two green kiwifruit a day or about 100 g of prunes a day both increased complete bowel movements in adults with constipation over four weeks.' },
  chang2023: { cite: 'Chang L et al. AGA-ACG guideline: chronic idiopathic constipation. Am J Gastroenterol 2023;118:936-954', doi: '10.14309/ajg.0000000000002227',
    says: 'Gastroenterology guideline: fibre is a reasonable first step for constipation (conditional recommendation).' },
  lacy2021: { cite: 'Lacy BE et al. ACG Clinical Guideline: Management of IBS. Am J Gastroenterol 2021;116:17-44', doi: '10.14309/ajg.0000000000001036',
    says: 'For IBS, a limited trial of a low-FODMAP diet is recommended, best done with a dietitian, not on your own.' },
  katz2022: { cite: 'Katz PO et al. ACG Clinical Guideline for GERD. Am J Gastroenterol 2022;117:27-56', doi: '10.14309/ajg.0000000000001538',
    says: 'For reflux, the guideline advises not eating in the 2 to 3 hours before lying down for the night.' },
  easl2024: { cite: 'EASL-EASD-EASO Clinical Practice Guidelines on MASLD. J Hepatol 2024;81:492-542', doi: '10.1016/j.jhep.2024.04.031',
    says: 'For fatty liver, the guideline advises dietary change (a Mediterranean-style pattern, fewer sugary drinks), activity, and little or no alcohol.' },
  openstax: { cite: 'OpenStax, Anatomy and Physiology 2e, ch. 23 The Digestive System (CC BY 4.0)', doi: null, says: 'What each organ does, in textbook terms.' },
});

/** Plant groups, for colour and for "try something from a group you haven't had this week". */
export const GROUPS = Object.freeze({
  grain: { name: 'Whole grains', icon: '🌾' }, pulse: { name: 'Daal and beans', icon: '🫘' }, veg: { name: 'Vegetables', icon: '🥬' },
  fruit: { name: 'Fruit', icon: '🍎' }, nut: { name: 'Nuts and seeds', icon: '🥜' }, herb: { name: 'Herbs and spices', icon: '🌿' },
});

/**
 * Plant foods common in Pakistani and Gulf kitchens. id, name, group, words: whole words matched in food-log names
 * (English and Roman Urdu). fermented: counts as a fermented food too. Refined flour (maida) and white rice are not
 * listed as whole grains: they count as a plant, but not toward the "whole grain" slot.
 */
export const PLANTS = Object.freeze([
  { id: 'atta', name: 'Chakki atta roti', group: 'grain', words: ['roti', 'chapati', 'chapatti', 'phulka', 'atta', 'whole wheat', 'wholemeal'] },
  { id: 'oats', name: 'Oats', group: 'grain', words: ['oats', 'oatmeal', 'porridge', 'daliya', 'dalia'] },
  { id: 'brownrice', name: 'Brown rice', group: 'grain', words: ['brown rice'] },
  { id: 'bajra', name: 'Bajra (millet)', group: 'grain', words: ['bajra', 'millet', 'jowar'] },
  { id: 'makai', name: 'Makai (corn)', group: 'grain', words: ['makai', 'makki', 'corn', 'bhutta'] },
  { id: 'barley', name: 'Jau (barley)', group: 'grain', words: ['jau', 'barley'] },
  { id: 'rice', name: 'White rice', group: 'grain', refined: true, words: ['rice', 'chawal', 'biryani', 'pulao', 'khichdi'] },
  { id: 'daal', name: 'Daal (lentils)', group: 'pulse', words: ['daal', 'dal', 'lentil', 'lentils', 'masoor', 'moong', 'mash', 'urad', 'chana daal'] },
  { id: 'chana', name: 'Chana (chickpeas)', group: 'pulse', words: ['chana', 'chickpea', 'chickpeas', 'cholay', 'chole', 'hummus'] },
  { id: 'lobia', name: 'Lobia (black-eyed beans)', group: 'pulse', words: ['lobia'] },
  { id: 'rajma', name: 'Rajma (kidney beans)', group: 'pulse', words: ['rajma', 'kidney beans', 'beans'] },
  { id: 'peas', name: 'Matar (peas)', group: 'pulse', words: ['matar', 'peas'] },
  { id: 'spinach', name: 'Palak (spinach)', group: 'veg', words: ['palak', 'spinach', 'saag'] },
  { id: 'okra', name: 'Bhindi (okra)', group: 'veg', words: ['bhindi', 'okra'] },
  { id: 'cauliflower', name: 'Gobi (cauliflower)', group: 'veg', words: ['gobi', 'cauliflower'] },
  { id: 'cabbage', name: 'Band gobi (cabbage)', group: 'veg', words: ['cabbage', 'band gobi'] },
  { id: 'carrot', name: 'Gajar (carrot)', group: 'veg', words: ['gajar', 'carrot', 'carrots'] },
  { id: 'tomato', name: 'Tamatar (tomato)', group: 'veg', words: ['tamatar', 'tomato', 'tomatoes'] },
  { id: 'onion', name: 'Pyaz (onion)', group: 'veg', words: ['pyaz', 'onion', 'onions'] },
  { id: 'cucumber', name: 'Kheera (cucumber)', group: 'veg', words: ['kheera', 'cucumber', 'salad'] },
  { id: 'aubergine', name: 'Baingan (aubergine)', group: 'veg', words: ['baingan', 'aubergine', 'eggplant', 'bharta'] },
  { id: 'gourd', name: 'Lauki or tori (gourd)', group: 'veg', words: ['lauki', 'tori', 'kaddu', 'gourd', 'pumpkin', 'karela'] },
  { id: 'potato', name: 'Aloo (potato)', group: 'veg', words: ['aloo', 'potato', 'potatoes'] },
  { id: 'turnip', name: 'Shaljam (turnip)', group: 'veg', words: ['shaljam', 'turnip'] },
  { id: 'mushroom', name: 'Mushrooms', group: 'veg', words: ['mushroom', 'mushrooms', 'khumbi'] },
  { id: 'capsicum', name: 'Shimla mirch (pepper)', group: 'veg', words: ['shimla mirch', 'capsicum', 'pepper'] },
  { id: 'banana', name: 'Kela (banana)', group: 'fruit', words: ['kela', 'banana', 'bananas'] },
  { id: 'apple', name: 'Saib (apple)', group: 'fruit', words: ['saib', 'apple', 'apples'] },
  { id: 'guava', name: 'Amrood (guava)', group: 'fruit', words: ['amrood', 'guava'] },
  { id: 'orange', name: 'Kinnow or orange', group: 'fruit', words: ['kinnow', 'orange', 'oranges', 'malta'] },
  { id: 'mango', name: 'Aam (mango)', group: 'fruit', words: ['aam', 'mango', 'mangoes'] },
  { id: 'pomegranate', name: 'Anar (pomegranate)', group: 'fruit', words: ['anar', 'pomegranate'] },
  { id: 'dates', name: 'Khajoor (dates)', group: 'fruit', words: ['khajoor', 'khajur', 'dates'] },
  { id: 'kiwi', name: 'Kiwi', group: 'fruit', words: ['kiwi', 'kiwifruit'] },
  { id: 'prunes', name: 'Aloo bukhara (prunes)', group: 'fruit', words: ['prunes', 'prune', 'aloo bukhara'] },
  { id: 'papaya', name: 'Papita (papaya)', group: 'fruit', words: ['papita', 'papaya'] },
  { id: 'almond', name: 'Badam (almonds)', group: 'nut', words: ['badam', 'almond', 'almonds'] },
  { id: 'walnut', name: 'Akhrot (walnuts)', group: 'nut', words: ['akhrot', 'walnut', 'walnuts'] },
  { id: 'peanut', name: 'Mungphali (peanuts)', group: 'nut', words: ['mungphali', 'peanut', 'peanuts'] },
  { id: 'chia', name: 'Chia or tukh malanga', group: 'nut', words: ['chia', 'tukh malanga', 'basil seeds'] },
  { id: 'flax', name: 'Alsi (flaxseed)', group: 'nut', words: ['alsi', 'flax', 'flaxseed', 'linseed'] },
  { id: 'ginger', name: 'Adrak (ginger)', group: 'herb', words: ['adrak', 'ginger'] },
  { id: 'garlic', name: 'Lehsan (garlic)', group: 'herb', words: ['lehsan', 'garlic'] },
  { id: 'haldi', name: 'Haldi (turmeric)', group: 'herb', words: ['haldi', 'turmeric'] },
  { id: 'dhania', name: 'Dhania (coriander)', group: 'herb', words: ['dhania', 'coriander', 'cilantro'] },
  { id: 'podina', name: 'Podina (mint)', group: 'herb', words: ['podina', 'pudina', 'mint'] },
  { id: 'zeera', name: 'Zeera (cumin)', group: 'herb', words: ['zeera', 'jeera', 'cumin'] },
]);
/** Fermented foods. Achar is left out on purpose: most shop pickles are preserved in oil, salt or vinegar rather than live-fermented, and are very salty. [J] */
export const FERMENTED = Object.freeze([
  { id: 'dahi', name: 'Dahi (yoghurt)', words: ['dahi', 'yogurt', 'yoghurt', 'curd'] },
  { id: 'lassi', name: 'Lassi', words: ['lassi', 'chaas', 'chhach', 'buttermilk'] },
  { id: 'raita', name: 'Raita', words: ['raita'] },
  { id: 'kanji', name: 'Kanji (fermented carrot drink)', words: ['kanji'] },
  { id: 'kefir', name: 'Kefir', words: ['kefir'] },
  { id: 'idli', name: 'Idli or dosa', words: ['idli', 'dosa'] },
  { id: 'kimchi', name: 'Kimchi or sauerkraut', words: ['kimchi', 'sauerkraut'] },
]);

export const PLANT_GOAL = 30;   // McDonald 2018: >30 plants a week vs ≤10. A goal to aim at, not a cut-off.
export const FERMENT_GOAL = 7;  // [J] one serving on most days; Wastyk 2021's group worked up to about six a day, which we do not ask for.

const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = new Map();
const reFor = w => wordRe.get(w) || (wordRe.set(w, new RegExp(`(^|[^a-z])${esc(w)}([^a-z]|$)`, 'i')), wordRe.get(w));
const matches = (name, item) => item.words.some(w => reFor(w).test(name));

/** Plant and fermented ids a food name contains. "Daal chawal" → daal, rice. "Plain naan" → none (maida is not listed). */
export function readFood(name = '') {
  const n = String(name).toLowerCase();
  let plants = PLANTS.filter(p => matches(n, p)).map(p => p.id);
  if (plants.includes('brownrice')) plants = plants.filter(p => p !== 'rice');
  if (plants.includes('daal') && /chana daal/.test(n)) plants = plants.filter(p => p !== 'chana');
  return { plants, fermented: FERMENTED.filter(f => matches(n, f)).map(f => f.id) };
}
export const plant = id => PLANTS.find(p => p.id === id) || null;
export const ferment = id => FERMENTED.find(f => f.id === id) || null;

/* ---------- Nutrition's exclusions (journey brief checks 12-13, 19 Dec 2026) ----------
 * Reproduced on v306: with nuts, dairy and gluten kept out in Nutrition, the next idea still said "a handful of nuts ...
 * on your dahi" and the plate swapped naan for atta and cola for lassi. Every food this guide SUGGESTS (the next idea,
 * a swap, the organ viewer's "foods that help", "Add to my plan") now passes js/dietplan.js refAllowed with the person's
 * rules (rulesOf: the plan's answers plus everything they told the app). Each gut food is read through the Nutrition
 * table it maps to below; a food with no mapping has unknown ingredients, so with any rule set it is never suggested
 * (refAllowed fails closed). No verified option means no suggestion. Recording what they actually ate (tapping a plant
 * or a fermented food in, the food log, building a plate) is never filtered. */
const ing = id => ({ t: 'ing', id }), dish = id => ({ t: 'dish', id });
export const GUT_REF = Object.freeze({
  atta: ing('atta'), oats: ing('oats'), brownrice: ing('rice'), bajra: ing('bajra'), barley: ing('barley'), rice: ing('rice'),
  daal: ing('masoor'), chana: ing('chanaDal'), rajma: ing('rajma'), peas: ing('peas'),
  spinach: ing('spinach'), okra: ing('okra'), cauliflower: ing('cauliflower'), cabbage: ing('cabbage'), carrot: ing('carrot'), tomato: ing('tomato'),
  onion: ing('onion'), cucumber: ing('cucumber'), aubergine: dish('baingan_bharta'), gourd: ing('lauki'), potato: ing('potato'), turnip: ing('turnip'),
  mushroom: ing('mushroom'), capsicum: ing('capsicum'),
  banana: ing('banana'), apple: ing('apple'), guava: ing('guava'), orange: ing('orange'), mango: ing('mango'), dates: ing('dates'),
  almond: ing('nuts'), walnut: ing('nuts'), peanut: ing('peanuts'), garlic: ing('garlic'),
  dahi: ing('dahi'), lassi: dish('salted_lassi'), raita: dish('raita'), kanji: dish('kanji'), kefir: ing('milk'), idli: dish('idli'),
});
/** Whether this gut food may be suggested to this person. Nothing set: anything. Any rule set: only foods whose
 *  ingredients Nutrition knows and that the rules allow. */
export function suggestable(S, id, rules = ideaRules(S)) {
  return refAllowed(GUT_REF[id] || null, rules);
}

/** Tap a food in (or out) for a day. kind: 'plant' | 'ferment'. Returns the new on/off state. */
export function toggle(S, kind, id, { now = Date.now(), tz, on } = {}) {
  if (kind === 'plant' ? !plant(id) : !ferment(id)) return null;
  const G = (S.gutGuide ||= { v: GUIDE_VERSION, ticks: [] });
  const day = keyOf(now, tz), i = G.ticks.findIndex(t => t.kind === kind && t.id === id && t.day === day);
  const want = on ?? i < 0;
  if (want && i < 0) G.ticks.push({ kind, id, day, at: now });
  if (!want && i >= 0) G.ticks.splice(i, 1);
  const from = addDays(mondayOf(day), -14); G.ticks = G.ticks.filter(t => t.day >= from); // keep three weeks
  return want;
}

/**
 * This week (Monday to today): distinct plants and fermented days, each marked with where it came from (the food log,
 * or tapped in). Returns { from, to, plants:[{id,name,group,src}], groups:{grain:n,...}, fermentDays:[day...], fermented:[...],
 * days: 7 day keys, fibre:{ avg, target, days } }.
 */
export function week(S = {}, { now = Date.now(), tz } = {}) {
  const today = keyOf(now, tz), from = mondayOf(today);
  const inWeek = d => d >= from && d <= today;
  const seen = new Map(), fdays = new Map();
  // 19 Dec 2026 (journey brief checks 24-25): what was eaten comes from js/evidence.js eatenFood, the same list the
  // appearance patterns read: no pending, deleted, demo, draft, future or zero-portion entry, and each meal once.
  const log = eatenFood(S.food?.log, now);
  for (const e of log) {
    if (!Number.isFinite(e.at)) continue; const d = keyOf(e.at, tz); if (!inWeek(d)) continue;
    const r = readFood(e.name);
    for (const id of r.plants) if (!seen.has(id)) seen.set(id, 'log');
    for (const id of r.fermented) { if (!fdays.has(d)) fdays.set(d, new Set()); fdays.get(d).add(id); }
  }
  for (const t of S.gutGuide?.ticks || []) {
    if (!inWeek(t.day)) continue;
    if (t.kind === 'plant' && !seen.has(t.id)) seen.set(t.id, 'tap');
    if (t.kind === 'ferment') { if (!fdays.has(t.day)) fdays.set(t.day, new Set()); fdays.get(t.day).add(t.id); }
  }
  const plants = [...seen].map(([id, src]) => ({ ...plant(id), src })).filter(p => p.id);
  const groups = Object.fromEntries(Object.keys(GROUPS).map(g => [g, plants.filter(p => p.group === g).length]));
  // Fibre: the same figure Nutrition shows (food-log fibre against fibreTarget), averaged over days with any food logged.
  const byDay = new Map();
  for (const e of log) { if (!Number.isFinite(e.at)) continue; const d = keyOf(e.at, tz); if (!inWeek(d)) continue; byDay.set(d, (byDay.get(d) || 0) + (Number(e.fibre) || 0)); }
  const fib = [...byDay.values()], kcal = (() => { try { return S.profile && targets(S.profile)?.kcal; } catch { return null; } })() || 2000;
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  return { from, to: today, plants, groups, count: plants.length, goal: PLANT_GOAL, days,
    fermentDays: days.filter(d => fdays.has(d)), fermented: [...new Set([...fdays.values()].flatMap(s => [...s]))],
    fibre: { avg: fib.length ? Math.round(fib.reduce((a, b) => a + b, 0) / fib.length) : null, target: fibreTarget(kcal), days: fib.length } };
}

/** What the screen may say, given the person. Conditions change the tone, never hide the warning signs. */
export function context(S = {}) {
  const c = gutContext(S), conds = (S.profile?.conditions || []).map(x => String(x).toLowerCase());
  return { ...c, ibs: conds.some(x => /\bibs\b|irritable/.test(x)),
    banner: c.gutCondition ? 'You have told us about a digestive condition. Your doctor or dietitian’s plan comes first; use this as a record to show them, and ask before adding more fibre.' : null };
}

/**
 * One next idea for this week, or null. Never "eat more fibre" for someone with a declared gut condition. Picks a
 * plant group with nothing in it yet, then an item from it that's easy to add to a usual meal. [J] order of groups.
 */
// names: every food the line mentions. The line is shown only when all of them may be suggested (19 Dec 2026).
const IDEAS = Object.freeze({
  pulse: { id: 'daal', names: ['daal', 'chana'], text: 'Add a small bowl of daal or chana to one meal.' },
  veg: { id: 'spinach', names: ['spinach', 'cucumber', 'tomato'], text: 'Add a handful of palak or a side salad to one meal.' },
  fruit: { id: 'guava', names: ['guava', 'orange'], text: 'Have a piece of fruit, such as an amrood or a kinnow, as a snack.' },
  grain: { id: 'oats', names: ['atta', 'oats'], text: 'Swap one white bread or maida meal for chakki atta roti or oats.' },
  nut: { id: 'almond', names: ['almond', 'walnut', 'peanut', 'flax', 'dahi'], text: 'Add a small handful of nuts, or a spoon of alsi seeds on your dahi.' },
  herb: { id: 'podina', names: ['podina', 'dhania', 'ginger'], text: 'Fresh podina, dhania or adrak count too: add some to a meal.' },
});
const tryLine = p => ({ id: p.id, group: p.group, text: `Try ${p.name.toLowerCase()} this week: one more different plant.` });
export function nextIdea(S, wk = week(S), { now = Date.now() } = {}) {
  const ctx = context(S);
  if (ctx.gutCondition) return { text: 'Ask your doctor or dietitian which foods suit you right now.', id: null, why: 'condition' };
  if (wk.count >= PLANT_GOAL) return { id: null, text: 'Thirty different plants this week. Keep the variety going.', why: 'done' };
  // Nutrition's exclusions first (journey brief check 12): a group's usual line only when every food it names may be
  // suggested, else one allowed plant from that group, else the next empty group. Nothing allowed: no idea at all.
  const rules = ideaRules(S), ok = id => suggestable(S, id, rules), have = new Set(wk.plants.map(p => p.id));
  const order = ['pulse', 'veg', 'fruit', 'grain', 'nut', 'herb'];
  for (const g of order.filter(k => !wk.groups[k])) {
    if (IDEAS[g].names.every(ok)) { const { names, ...idea } = IDEAS[g]; return { ...idea, group: g, why: 'missing-group' }; }
    const p = PLANTS.find(x => x.group === g && !x.refined && !have.has(x.id) && ok(x.id));
    if (p) return { ...tryLine(p), why: 'missing-group' };
  }
  const p = PLANTS.find(x => !have.has(x.id) && !x.refined && x.group !== 'herb' && ok(x.id));
  return p ? { ...tryLine(p), why: 'variety' } : null;
}

/** A gentle line about the fibre figure. Never pushes for a declared gut condition. */
export function fibreLine(S, wk = week(S)) {
  const f = wk.fibre; if (f.avg == null) return 'Log meals in Nutrition and your fibre shows here.';
  if (context(S).gutCondition) return `About ${f.avg} g of fibre a day this week, from your food log.`;
  if (f.avg >= f.target) return `About ${f.avg} g of fibre a day this week, at or above your ${f.target} g target.`;
  return `About ${f.avg} g of fibre a day this week, toward your ${f.target} g target. If you add more, add it over a couple of weeks and drink water with it, so your tummy gets used to it.`;
}

/**
 * Build a plate. Items: plant ids, fermented ids, or ids from EXTRAS (protein and refined foods). Returns what the plate
 * covers, at most two swaps, and one line of praise or a nudge. Swaps keep the meal familiar. [J] slot list.
 */
export const EXTRAS = Object.freeze([
  { id: 'chicken', name: 'Chicken', slot: 'protein' }, { id: 'fish', name: 'Fish', slot: 'protein' }, { id: 'egg', name: 'Anda (egg)', slot: 'protein' },
  { id: 'mutton', name: 'Mutton or beef', slot: 'protein' }, { id: 'naan', name: 'Maida naan', slot: 'refined' }, { id: 'paratha', name: 'Paratha', slot: 'refined' },
  { id: 'whitebread', name: 'White bread', slot: 'refined' }, { id: 'cola', name: 'Fizzy drink', slot: 'sugary' }, { id: 'sweet', name: 'Mithai', slot: 'sugary' },
]);
export const SLOTS = Object.freeze([
  { id: 'grain', name: 'Whole grain', test: p => p.group === 'grain' && !p.refined },
  { id: 'pulse', name: 'Daal, beans or protein', test: p => p.group === 'pulse' || p.slot === 'protein' },
  { id: 'veg', name: 'Vegetables', test: p => p.group === 'veg' },
  { id: 'fruit', name: 'Fruit', test: p => p.group === 'fruit' },
  { id: 'ferment', name: 'Something fermented', test: p => p.kind === 'ferment' },
]);
// Each swap lists its choices in order; names: every food the line mentions. The first choice whose foods may all be
// suggested is shown; none: no swap for that food (journey brief check 13, 19 Dec 2026). Water needs no check.
const SWAPS = Object.freeze({
  naan: [{ to: 'atta', names: ['atta'], text: 'Maida naan → chakki atta roti: same meal, more fibre.' }],
  paratha: [{ to: 'atta', names: ['atta'], text: 'Paratha → a plain chakki atta roti on most days.' }],
  whitebread: [{ to: 'oats', names: ['atta', 'oats'], text: 'White bread → chakki atta roti or oats.' }, { to: 'oats', names: ['oats'], text: 'White bread → oats.' }],
  rice: [{ to: 'daal', add: true, names: ['daal', 'chana'], text: 'White rice → keep it, and add daal or chana alongside.' }, { to: 'daal', add: true, names: ['daal'], text: 'White rice → keep it, and add daal alongside.' }],
  cola: [{ to: 'lassi', names: ['lassi'], text: 'Fizzy drink → lassi or water.' }, { to: 'water', names: [], text: 'Fizzy drink → water.' }],
  sweet: [{ to: 'dates', names: ['dates'], text: 'Mithai → a few khajoor or a piece of fruit.' }],
});
/** The swap for one food on the plate, or null. Also the check the Swap button repeats before it changes the plate. */
export function swapFor(S, from, rules = ideaRules(S)) {
  const c = (SWAPS[from] || []).find(x => x.names.every(id => suggestable(S, id, rules)));
  if (!c) return null;
  const { names, ...swap } = c; return { from, ...swap };
}
export function itemOf(id) {
  const p = plant(id); if (p) return { ...p, kind: 'plant' };
  const f = ferment(id); if (f) return { ...f, kind: 'ferment', group: null };
  const x = EXTRAS.find(e => e.id === id); return x ? { ...x, kind: 'extra', group: null } : null;
}
export function plate(ids = [], S = {}) {
  const items = [...new Set(ids)].map(itemOf).filter(Boolean);
  const covered = SLOTS.filter(s => items.some(s.test)).map(s => s.id);
  const rules = ideaRules(S), swaps = items.map(i => swapFor(S, i.id, rules)).filter(Boolean).slice(0, 2);
  const plants = items.filter(i => i.kind === 'plant').length;
  const missing = SLOTS.filter(s => !covered.includes(s.id)).map(s => s.name.toLowerCase());
  const ctx = context(S);
  const line = !items.length ? 'Tap foods to put them on your plate.'
    : covered.length >= 4 ? `A well-covered plate: ${plants} different plant${plants === 1 ? '' : 's'}.`
    : ctx.gutCondition ? `Covers ${covered.length} of ${SLOTS.length}.` : `Covers ${covered.length} of ${SLOTS.length}. Could add: ${missing.slice(0, 2).join(' or ')}.`;
  return { items, covered, slots: SLOTS.map(s => ({ id: s.id, name: s.name, on: covered.includes(s.id) })), swaps, plants, line };
}

/**
 * Organs in the 3D viewer: what each does, and what the evidence says about food. Only claims a guideline or trial
 * supports, each with its source; "supports" never means "treats". Organs not in this list get no food advice.
 */
export const ORGAN_GUIDE = Object.freeze({
  stomach: { does: 'Holds a meal and churns it with acid and enzymes into a thick liquid, then lets it out a little at a time.',
    foods: [], tips: [{ text: 'If you get heartburn, finishing your last meal 2 to 3 hours before you lie down for the night is the first thing guidelines suggest.', src: 'katz2022' }] },
  'small intestine': { does: 'Most digestion and almost all absorption of nutrients happen here, along about six metres of gut.',
    foods: ['daal', 'chana', 'atta', 'spinach'], tips: [{ text: 'A varied plate of grains, daal and vegetables gives it a range of nutrients to absorb.', src: 'openstax' }] },
  'large intestine': { does: 'Absorbs water, forms stool, and is home to most of your gut bacteria, which feed on the fibre you eat.',
    foods: ['daal', 'chana', 'oats', 'guava', 'kiwi', 'prunes', 'dahi', 'lassi'],
    tips: [{ text: 'Fibre from whole grains, daal, vegetables and fruit is what its bacteria live on.', src: 'reynolds2019' },
      { text: 'Eating many different plants each week goes with a more varied microbiome.', src: 'mcdonald2018' },
      { text: 'Fermented foods such as dahi and lassi raised microbiome variety in a small trial.', src: 'wastyk2021' },
      { text: 'For constipation, two kiwi or a handful of prunes a day helped in a trial; fibre is the usual first step.', src: 'chey2021' }] },
  liver: { does: 'Processes nutrients from the gut, makes bile to digest fat, stores energy, and clears waste and alcohol from the blood.',
    foods: ['daal', 'spinach', 'walnut', 'apple'], tips: [{ text: 'Guidelines for a healthy liver: a Mediterranean-style way of eating, fewer sugary drinks, regular activity, and little or no alcohol.', src: 'easl2024' }] },
  gallbladder: { does: 'Stores bile from the liver and squeezes it into the gut when a fatty meal arrives.', foods: [], tips: [] },
  pancreas: { does: 'Makes digestive enzymes for the gut, and insulin and glucagon that keep blood sugar steady.', foods: [], tips: [] },
});
// S (optional): the person, so "foods that help" leaves out what Nutrition keeps out for them (19 Dec 2026).
export const guideFor = (organ, S = null) => {
  const g = ORGAN_GUIDE[organ]; if (!g) return null;
  const rules = S ? ideaRules(S) : null;
  return { organ, does: g.does, foods: g.foods.filter(id => !rules || suggestable(S, id, rules)).map(itemOf).filter(Boolean), tips: g.tips.map(t => ({ ...t, source: SOURCES[t.src] })),
    note: 'Reference anatomy, not a picture of your organs. Everyday food habits for the gut in general, not medical care.' };
};

// "Add to my plan" (QK, 18 Dec 2026): a food shown here goes into the diet plan only when the person taps the button.
// Each gut food maps to the plan choice (js/dietplan.js LIKES) that cooks it: [meal, choice, what to call it].
// Foods the plan has no recipe for (kiwi, prunes, mango, seeds, herbs ...) get no button rather than a misleading one.
export const PLAN_CHIP = Object.freeze({
  daal: ['main', 'daal', 'Daal'], chana: ['main', 'cholay', 'Cholay (chickpeas)'], rajma: ['main', 'rajma', 'Rajma'],
  atta: ['main', 'roti', 'Roti'], oats: ['breakfast', 'oats', 'Oats'],
  dahi: ['main', 'dahi', 'Dahi'], raita: ['main', 'dahi', 'Dahi or raita'], lassi: ['snack', 'lassi', 'Lassi'],
  banana: ['snack', 'fruit', 'Fruit'], apple: ['snack', 'fruit', 'Fruit'], guava: ['snack', 'fruit', 'Fruit'], orange: ['snack', 'fruit', 'Fruit'], dates: ['snack', 'fruit', 'Fruit'],
  almond: ['snack', 'nuts', 'Nuts'], walnut: ['snack', 'nuts', 'Nuts'], peanut: ['snack', 'nuts', 'Nuts'],
  cucumber: ['main', 'salad', 'Salad'], tomato: ['main', 'salad', 'Salad'], carrot: ['main', 'salad', 'Salad'],
  spinach: ['main', 'sabzi', 'Sabzi'], okra: ['main', 'sabzi', 'Sabzi'], cauliflower: ['main', 'sabzi', 'Sabzi'], cabbage: ['main', 'sabzi', 'Sabzi'],
  aubergine: ['main', 'sabzi', 'Sabzi'], gourd: ['main', 'sabzi', 'Sabzi'], turnip: ['main', 'sabzi', 'Sabzi'], peas: ['main', 'sabzi', 'Sabzi'],
});
export const planChip = id => { const c = PLAN_CHIP[id]; return c ? { meal: c[0], chip: c[1], label: c[2] } : null; };
/** "Add to my plan", checked again at the tap (journey brief check 12, 19 Dec 2026): the chip, or null when the food
 *  is kept out for this person. Pass S; without it the old, unchecked behaviour is kept for callers with no person. */
export const planChipFor = (S, id) => (S && !suggestable(S, id) ? null : planChip(id));
/** What to tell the person after "Add to my plan" (result from food.js addPlanLike). */
export function planMessage(r, label) {
  const why = r?.why;
  if (why === 'added') return `${label} is in your diet plan now. You'll see it in Food.`;
  if (why === 'choices') return `${label} is now one of the foods your plan picks from. If it doesn't show up, a diet setting, an allergy or a food you said you don't eat may be keeping it out.`;
  if (why === 'already') return `${label} is already one of your plan's choices.`;
  if (why === 'saved') return `Saved. ${label} will be in your plan when you make one in Food.`;
  if (why === 'coach') return `Your coach made your plan, so it wasn't changed. Ask them to add ${label.toLowerCase()}.`;
  return 'That food could not be added to your plan.';
}

export { WARNING_SIGNS, warningCheck };
