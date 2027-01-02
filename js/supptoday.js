// Supplements on the day (QK, 1 Jan 2027: "taken, not taken, with quantity… if someone takes 2 scoops of whey protein, then
// that should be added in the diet plan, completing the protein quantity and calories"). Pure logic; the screen is food.js.
// Only a protein powder, or a product whose label numbers the member saved, is food. Everything else stays a tick.
import { match, CHOICES } from './supplements.js';

/** Its own slot in the day, so a shake marked taken at 1 pm never reads as "lunch eaten" and hides the plan's lunch. */
export const MEAL = 'Supplements';
export const MAX_SCOOPS = 4; // [J] a ceiling for mistaps, not advice
const SCOOP_G = 30; // the same scoop the diet plan uses (js/dietplan.js whey)

export const isPowder = m => match(m?.name || '')?.id === 'protein';
/** What one serving is as food, or null when it carries no calories worth counting. */
export function foodOf(m) {
  if (m?.food?.code) return { ref: { t: 'bc', id: m.food.code }, one: n => ({ servings: n }) };
  return isPowder(m) ? { ref: { t: 'ing', id: 'whey' }, one: n => ({ grams: SCOOP_G * n }) } : null;
}
export const scoops = n => Math.min(MAX_SCOOPS, Math.max(1, Math.round(+n || 1)));
export const entryFor = (log, id, same) => log.find(e => e.supp === id && same(e.at)) || null;
/** A shake already logged as food that day (typed, or from the plan): marking the powder taken must not count it twice. */
export const shakeLogged = items => items.some(e => !e.supp && (['whey', 'protein_shake'].includes(e.ref?.id) || /\bwhey\b|protein (shake|powder)/i.test(e.name || '')));
/** "500 mg to 1 g of EPA + DHA a day" stays; what sits in brackets is on the Supplements page. */
export const shortDose = d => String(d || '').replace(/\s*\([^)]*\)/g, '').trim();

export function find(q = '', more = []) {
  const s = String(q).trim().toLowerCase(), all = [...new Set([...more, 'Whey protein', 'Creatine', 'Fish oil', 'Vitamin D3', ...CHOICES.map(c => c.name)])], k = match(s);
  return (s ? all.filter(n => n.toLowerCase().includes(s) || (k && match(n)?.id === k.id)) : all).slice(0, 6);
}

const num = s => { const t = String(s).replace(/(\d)[,](\d{3})\b/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2'); return +t; };
/**
 * A supplement label as text lines → what the form is filled with. Never saved without the member checking it.
 * A figure is taken only from a line that names it, with its unit; anything else stays empty. Nothing is worked out.
 */
export function readLabel(lines = []) {
  const L = lines.map(x => String(x || '').trim()).filter(Boolean), text = L.join('\n');
  const first = re => { for (const l of L) { const m = l.match(re); if (m) return num(m[1]); } return null; };
  const N = '(\\d+(?:[.,]\\d+)*)';
  const servingG = first(new RegExp(`(?:serving size|per serving|one serving|scoop)[^\\d]{0,20}(?:\\d+\\s*(?:scoops?|servings?)[^\\d]{0,6})?${N}\\s*g\\b`, 'i'));
  const kcal = first(new RegExp(`${N}\\s*kcal`, 'i')) ?? first(new RegExp(`^(?:calories|energy)[^\\d]{0,12}${N}(?!\\s*kj)\\b`, 'i'));
  const g = word => first(new RegExp(`^(?:total\\s+)?${word}[^\\d]{0,20}${N}\\s*g\\b`, 'i'));
  const protein = g('protein'), carbs = g('carbo?h?y?d?r?a?t?e?s?'), fat = g('fat');
  const line = L.find(l => match(l) && !/^(?:total\s+)?protein[^a-z]*\d/i.test(l)) || null;
  const known = line ? match(line) : protein >= 15 ? match('protein') : null;
  let dose = '';
  if (known?.unit && known.id !== 'protein') for (const l of L) {
    if (match(l)?.id !== known.id) continue;
    const m = l.match(/(\d+(?:[.,]\d+)*)\s*(mg|mcg|µg|μg|g|iu)\b/i); if (m) { dose = `${m[1]} ${m[2]}`; break; }
  }
  if (known?.unit && known.id !== 'protein' && !dose) { // the amount on a line of its own: used only when the pack shows a single one
    const all = [...new Set(L.flatMap(l => [...l.matchAll(/(\d+(?:[.,]\d+)*)\s*(mg|mcg|µg|μg|g|iu)\b/gi)].map(m => `${m[1]} ${m[2]}`)))]; if (all.length === 1) dose = all[0];
  }
  const per100 = /per\s*100\s*g/i.test(text) && !/per serving/i.test(text);
  return { name: known ? (known.id === 'protein' ? (/whey/i.test(text) ? 'Whey protein' : 'Protein powder') : known.name) : (L[0] || '').slice(0, 60), dose, servingG, kcal, protein, carbs, fat, per: per100 ? '100g' : 'serving' };
}
