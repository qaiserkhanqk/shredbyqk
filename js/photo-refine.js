// The photo double-check (25 Dec 2026, Brief 01 section 2E): when a second, stronger read of the same photo comes back,
// does it change anything, and may it replace what is on screen?
//
// Before this, js/food.js compared only [dish, servings]. A second read that changed ONLY the oil ("normal" to "oil on
// top": about 446 to 552 kcal for a 240 g katori of chicken karahi) or ONLY the meat share was treated as "the same" and
// thrown away. Every field that feeds a portion or a number is compared now, and the decision is one of:
//   'same'    nothing that matters changed: keep the draft, mark it checked
//   'replace' the draft is untouched: swap the new read in, and say so
//   'offer'   the person edited the draft, or already logged it, and the numbers moved by a material amount: nothing is
//             overwritten; an optional correction is offered (their entry, its undo and the day's past totals stay)
//   'keep'    edited or logged, and the change is too small to interrupt them for
//   'stale'   a different photo, read, or account: dropped
// Pure logic, no DOM: tests/brief01-photo-refine.test.mjs.

const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const lvl = v => (v == null || v === '' ? 'normal' : String(v)); // an unstated oil or meat share is the normal one
/** Is this read one the app should ask about (the same rule js/food.js uses for the "unsure" note)? */
export const unsureOf = r => !!r && ((num(r.agreement) ?? 1) < 0.75 || (r.portionAgreed === false && (num(r.samples) ?? 0) > 1) || (r.items || []).some(i => (num(i.confidence) ?? 1) < 0.6));
/** One item, reduced to everything that decides its name, amount or numbers. Confidence is kept as "sure or not". */
export const itemKey = i => [i?.dish || '', i?.dish ? '' : String(i?.otherName || '').toLowerCase(), num(i?.servings), num(i?.grams), lvl(i?.oil), lvl(i?.meat),
  i?.alternative || '', !!i?.portionUnsure, [...(i?.portions || [])].map(Number).sort((a, b) => a - b).join('/'), (num(i?.confidence) ?? 1) < 0.6 ? 'unsure' : 'sure'].join('|');
/** The whole read: its items (order does not matter), where it was cooked, what kind of scene, and whether it is unsure. */
export const readKey = r => JSON.stringify({ items: (r?.items || []).map(itemKey).sort(), setting: r?.setting || '', scene: r?.scene || '', unsure: unsureOf(r) });
/** Same dishes, amounts, cooking setting, oil, meat share, alternatives and (un)certainty? */
export const sameRead = (a, b) => readKey(a) === readKey(b);
/** What changed, in plain words for the note under the card ("oil", "amount", "dish", "meat", "setting", "confidence"). */
export function changesOf(a, b) {
  const out = new Set(), A = a?.items || [], B = b?.items || [];
  const ids = x => x.map(i => i.dish || 'other:' + String(i.otherName || '').toLowerCase()).sort().join(',');
  if (ids(A) !== ids(B)) out.add('dish');
  for (const x of A) { const y = B.find(i => (i.dish || i.otherName) === (x.dish || x.otherName)); if (!y) continue;
    if (num(x.servings) !== num(y.servings) || num(x.grams) !== num(y.grams)) out.add('amount');
    if (lvl(x.oil) !== lvl(y.oil)) out.add('oil'); if (lvl(x.meat) !== lvl(y.meat)) out.add('meat');
    if ((x.alternative || '') !== (y.alternative || '')) out.add('dish'); }
  if ((a?.setting || '') !== (b?.setting || '')) out.add('setting');
  if (unsureOf(a) !== unsureOf(b)) out.add('confidence');
  if (!out.size && !sameRead(a, b)) out.add('confidence');
  return [...out];
}
// A change worth interrupting someone for after they edited or logged: 50 kcal or 10% of the meal, whichever is larger
// [J] (our judgement: 50 kcal is about half a roti; below that the day's total reads the same to the nearest 100).
export const MATERIAL_KCAL = 50, MATERIAL_SHARE = 0.10;
export const isMaterial = (was, now) => { const a = num(was), b = num(now); if (a == null || b == null) return a !== b; return Math.abs(b - a) >= Math.max(MATERIAL_KCAL, MATERIAL_SHARE * Math.max(a, b)); };
/**
 * state: { sameFile, sameRead: read ids match, sameAccount, touched, logging, logged (already in the diary), allStaged }
 * first / better: the two reads. kcalOf(read) → the meal's kcal as the app would log that read (js/food.js supplies it).
 */
export function refineDecision(state = {}, first, better, kcalOf = () => null) {
  if (!state.sameFile || !state.sameReadId || !state.sameAccount) return { action: 'stale' };
  if (sameRead(first, better)) return { action: 'same' };
  const changes = changesOf(first, better), was = kcalOf(first), now = kcalOf(better);
  const mine = state.touched || state.logging || state.logged || state.allStaged === false;
  if (!mine) return { action: 'replace', changes, was, now };
  return { action: isMaterial(was, now) ? 'offer' : 'keep', changes, was, now, logged: !!(state.logged || state.logging) };
}
const WORD = { oil: 'the oil', amount: 'the amount', dish: 'the dish', meat: 'how much meat', setting: 'where it was cooked', confidence: 'how sure it is' };
/** "the oil and the amount" */
export function changeWords(changes = []) { const w = changes.map(c => WORD[c]).filter(Boolean); return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0] || 'the reading'; }
