// Fewer taps to log (23 Dec 2026, build 2: nutrition). Pure: no DOM, no storage.
//
// Counted on 23 Dec 2026 (taps after the Nutrition tab is open; typing counted as one step):
//   a usual breakfast          1 tap    (the "One tap" chip, once eaten on two days)            unchanged
//   same as yesterday          1 tap    (a meal, or the whole day)                              unchanged
//   a home dish by search      type + 2 (result → "Add to lunch")          → type + 1 when eaten before ("Again" strip)
//   a restaurant dish          type + 2 (menu item → "Add")                → type + 1 when eaten before ("Again" strip)
//   a packaged item (barcode)  3 taps   (Scan → the camera reads it → "Add")                    unchanged; a scanned item
//                                        eaten before is also in "Again" and in Recent (1 tap)
// The "Again" strip: foods in the person's own log whose name matches what is typed, with the amount they had last
// time. One tap logs that amount to the meal of the moment. Nothing new is guessed: it is their own last entry.
import { eatenFood } from './evidence.js';

const DAY = 864e5;
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const keyOf = e => `${e.ref?.t}:${e.ref?.id ?? e.ref?.code ?? ''}|${e.name || ''}|${JSON.stringify(e.opts || {})}`;
export const AGAIN_DAYS = 90, AGAIN_MAX = 3;
/**
 * Foods eaten before that match the typed words: [{ item: { ref, opts, name, official }, label, kcal, times, lastAt }],
 * most often first, then most recent. Every word typed must be in the food's name. Under 2 letters: nothing.
 * allow(item) → false keeps a food out (diet, allergy, halal and condition rules are applied by the caller).
 */
export function againFor(log = [], q = '', { now = Date.now(), max = AGAIN_MAX, allow = () => true } = {}) {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length || words.join('').length < 2) return [];
  const by = new Map();
  for (const e of eatenFood(log, now)) {
    if (!e.ref || e.at < now - AGAIN_DAYS * DAY) continue;
    const name = norm(e.name); if (!words.every(w => name.includes(w))) continue;
    const k = keyOf(e), x = by.get(k) || { e, times: 0 };
    x.times++; if (e.at >= x.e.at) x.e = e; by.set(k, x);
  }
  // One row per food: the amount they had most often (ties: most recently).
  const best = new Map();
  for (const x of by.values()) { const k = `${x.e.ref.t}:${x.e.ref.id ?? x.e.ref.code ?? ''}|${x.e.name}`, b = best.get(k); if (!b || x.times > b.times || (x.times === b.times && x.e.at > b.e.at)) best.set(k, x); }
  return [...best.values()].map(x => ({ item: { ref: x.e.ref, opts: { ...(x.e.opts || {}) }, name: x.e.name, official: x.e.official }, label: x.e.label || '', kcal: Math.round(x.e.kcal || 0), times: x.times, lastAt: x.e.at }))
    .filter(r => allow(r.item)).sort((a, b) => b.times - a.times || b.lastAt - a.lastAt).slice(0, max);
}
