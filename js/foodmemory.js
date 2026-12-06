// Food memory: QK learns what each client eats, picks, skips and refuses, and every food suggestion builds on it.
// Learned on the phone from the food log and a small event list; nothing leaves the phone. Pure; tested by
// tests/foodmemory.test.mjs.
//
// What it learns from
//   - every logged food (how often, at which meal, how recently: a 30-day half-life, so new habits win)
//   - diet plan meals they ate ("I ate this") and the ones they swapped away
//   - what they said they don't eat ("I don't like daal", "fish nahi") and anything they removed from the memory
// What it changes
//   - plan options are ordered by what they actually eat (amounts still hit their calories and protein exactly)
//   - Swap: 2–3 meals they like with about the same calories (±8%) and protein (±15%)
//   - "You usually have chai and paratha at breakfast. Log it?"
//   - the "What the app has learned" card, where they can see and correct all of it
const DAY = 864e5, HALF_LIFE = 30 * DAY;
export const refKey = ref => (ref ? `${ref.t}:${ref.id}` : '');
const decay = (at, now) => Math.pow(0.5, Math.max(0, now - at) / HALF_LIFE);

/**
 * @param {{log?: object[], events?: object[], dislikes?: {key: string, name: string}[], now?: number}} x
 *   log: food log entries { at, meal, ref, name, source }; events: { t: 'pick'|'skip', meal, title, keys[], at }
 */
export function learn({ log = [], events = [], dislikes = [], now = Date.now() } = {}) {
  const foods = new Map(), picks = new Map(), skips = new Map(), days = new Set();
  for (const e of log) {
    const k = refKey(e.ref); if (!k || e.at > now) continue;
    const f = foods.get(k) || { key: k, name: e.name, n: 0, w: 0, byMeal: {}, last: 0 };
    f.n++; f.w += decay(e.at, now); f.byMeal[e.meal] = (f.byMeal[e.meal] || 0) + 1; if (e.at > f.last) { f.last = e.at; f.name = e.name; }
    foods.set(k, f); days.add(new Date(e.at).toDateString());
  }
  for (const ev of events) {
    const m = ev.t === 'pick' ? picks : ev.t === 'skip' ? skips : null; if (!m) continue;
    const id = `${ev.meal}|${ev.title}`; m.set(id, (m.get(id) || 0) + decay(ev.at, now));
  }
  return { foods, picks, skips, dislikes: new Map(dislikes.map(d => [d.key, d.name])), days: days.size, now };
}

/** How much they like a food (by its reference), at a meal. -Infinity when they said they don't eat it. */
export function affinity(mem, ref, meal) {
  const k = typeof ref === 'string' ? ref : refKey(ref);
  if (mem.dislikes.has(k)) return -Infinity;
  const f = mem.foods.get(k); if (!f) return 0;
  return f.w + (meal && f.byMeal[meal] ? 0.5 * Math.min(f.byMeal[meal], 6) : 0);
}
/** A plan option's score: what's in it, plus picking it before, minus swapping it away. */
export function optionScore(mem, meal, opt) {
  const items = opt.items || [];
  let s = 0; for (const it of items) { const a = affinity(mem, it.ref, meal); if (a === -Infinity) return -Infinity; s += a; }
  s = items.length ? s / items.length : 0;
  const id = `${meal}|${opt.title}`;
  return s + 1.5 * (mem.picks.get(id) || 0) - 2 * (mem.skips.get(id) || 0);
}
/** The meal's options, best for this client first (stable: equal scores keep the plan's order); refused ones last. */
export function rankOptions(mem, meal, options = []) {
  return options.map((o, i) => ({ o, i, s: optionScore(mem, meal, o) })).sort((a, b) => (b.s - a.s) || (a.i - b.i)).map(x => x.o);
}
/** Close enough to swap: calories within ±8% (40 kcal on a 500 kcal meal), protein within ±15% (or ±6 g for small
 *  meals). Real portions come in steps (25 g, whole rotis), so a tighter band leaves most clients without a swap. */
export const SWAP_TOL = Object.freeze({ kcal: 0.08, protein: 0.15, proteinMinG: 6 });
export function sameMacros(a, b, { kcal = SWAP_TOL.kcal, protein = SWAP_TOL.protein } = {}) {
  const ka = a.total?.kcal || 0, kb = b.total?.kcal || 0, pa = a.total?.protein || 0, pb = b.total?.protein || 0;
  return Math.abs(kb - ka) <= kcal * ka && Math.abs(pb - pa) <= Math.max(SWAP_TOL.proteinMinG, protein * pa);
}
/** 2–3 swaps for a meal: about the same calories and protein, foods they like first, never one they refused. */
export function swapsFor(mem, meal, current, candidates = [], max = 3) {
  const seen = new Set([current.title]), out = [];
  for (const c of rankOptions(mem, meal, candidates)) {
    if (seen.has(c.title) || !sameMacros(current, c) || optionScore(mem, meal, c) === -Infinity) continue;
    seen.add(c.title); out.push(c); if (out.length >= max) break;
  }
  return out;
}
/** Their usual food at a meal (logged 3+ times there), for "You usually have … Log it?". */
export function usualAt(mem, meal) {
  const best = [...mem.foods.values()].filter(f => (f.byMeal[meal] || 0) >= 3 && !mem.dislikes.has(f.key)).sort((a, b) => b.byMeal[meal] - a.byMeal[meal] || b.w - a.w);
  return best.slice(0, 2);
}
/** Plan meals they keep swapping away (3+): QK stops leading with them. */
export function keepsSkipping(mem, min = 2.5) {
  return [...mem.skips].filter(([, n]) => n >= min).map(([id]) => { const [meal, title] = id.split('|'); return { meal, title }; });
}
/** What the app has learned, in plain words: favourites per meal, what they don't eat, how long it has been learning. */
export function summary(mem, meals = ['Breakfast', 'Lunch', 'Snack', 'Dinner']) {
  const fav = {};
  for (const meal of meals) {
    const top = [...mem.foods.values()].filter(f => f.byMeal[meal] && !mem.dislikes.has(f.key)).sort((a, b) => (b.byMeal[meal] - a.byMeal[meal]) || (b.w - a.w)).slice(0, 4);
    if (top.length) fav[meal] = top.map(f => ({ key: f.key, name: f.name, n: f.byMeal[meal] }));
  }
  return { fav, dislikes: [...mem.dislikes].map(([key, name]) => ({ key, name })), days: mem.days, skipped: keepsSkipping(mem) };
}
