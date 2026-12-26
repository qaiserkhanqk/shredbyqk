// A member's own target for a vitamin or mineral, as her doctor or dietitian gave it (five-star roadmap batch 4:
// micronutrients, 25 Dec 2026). Pure: no DOM, no storage. Unit test: tests/micros-target.test.mjs. Screen: js/micros-ui.js.
//
// Why: the card measures everyone against the general reference amounts and says "If your doctor has given you a
// target, follow theirs", but gave her nowhere to put it. Cronometer lets a user set a custom target.
//
// SWITCH: launch switch `microsDoctorTargets` (js/launch-flags.js), OFF by default. Off: no field is offered and a
// saved target is ignored, so the card is exactly as before.
//
// What it does: the member types the daily amount her doctor or dietitian gave her for one nutrient. That row, and the
// "under the reference amount" block (js/micros-gap.js), are then measured against her figure, and the row says so.
// The app does not suggest, check or approve the figure. It is hers and her doctor's.
//
// What it refuses, each with a plain reason (the typed figure is never changed, only accepted or refused):
//  - nothing, zero, a negative or a non-number;
//  - a figure under a tenth of the general reference amount or over ten times it ([J], TARGET_SLIP: at that distance a
//    typing slip or the wrong unit, mg for µg, is far more likely than a real target);
//  - a figure above the adult upper level the app already holds for that nutrient (js/micro-notes.js UPPER: calcium,
//    zinc, selenium, iron, each with its source). A doctor may well mean more than that from tablets, but this card is
//    about food, so it asks her to check the figure rather than draw a bar towards it.
// Under 14 the card shows no reference amounts at all (js/micros.js MIN_REF_AGE), so no target is taken either.
import { NUTRIENTS } from './micros.js';
import { upperFor } from './micro-notes.js';

export const TARGET_SLIP = 10; // [J] see the head of this file
const NU = Object.fromEntries(NUTRIENTS.map(n => [n.key, n]));
const fmt = n => (n >= 100 ? Math.round(n).toLocaleString('en') : (Math.round(n * 100) / 100).toString());

/**
 * Is this typed figure a target the card can use?
 * @param key        nutrient key
 * @param value      what was typed
 * @param reference  js/micros.js referenceFor(profile): the GENERAL amounts
 * @param profile    for the upper level (adults only)
 * @returns { ok: true, value } | { ok: false, why }
 */
export function checkTarget(key, value, reference, profile = {}) {
  const nu = NU[key], ref = reference?.ref?.[key];
  if (!nu || !(ref > 0)) return { ok: false, why: 'The app holds no reference amount for this, so it cannot take a target here.' };
  const v = typeof value === 'number' ? value : Number(String(value ?? '').trim().replace(',', '.'));
  if (!Number.isFinite(v) || !(v > 0)) return { ok: false, why: `Type the daily amount in ${nu.unit}, as a number above 0.` };
  if (v < ref / TARGET_SLIP || v > ref * TARGET_SLIP) return { ok: false, why: `${fmt(v)} ${nu.unit} is a long way from the general amount of ${fmt(ref)} ${nu.unit}. Check the figure and the unit (${nu.unit}) with your doctor, then type it again.` };
  const ul = upperFor(key, profile);
  if (ul != null && v > ul) return { ok: false, why: `${fmt(v)} ${nu.unit} is above the upper level of ${fmt(ul)} ${nu.unit} a day for food and supplements together. Check the figure with your doctor.` };
  return { ok: true, value: Math.round(v * 100) / 100 };
}

/**
 * The reference amounts with the member's own targets in place.
 * @param reference js/micros.js referenceFor(profile)
 * @param targets   saved targets: { key: { v, at } }
 * @returns the same shape, plus own: { key: true } and general: { key: the general amount } for the rows that changed.
 *          A saved figure that no longer passes checkTarget (a changed age band, say) is ignored, never shown.
 */
export function withTargets(reference, targets = {}, profile = {}) {
  if (!reference?.ref || !targets || typeof targets !== 'object') return reference;
  const ref = { ...reference.ref }, own = {}, general = {};
  for (const [key, t] of Object.entries(targets)) {
    const c = checkTarget(key, t?.v, reference, profile); if (!c.ok) continue;
    general[key] = reference.ref[key]; ref[key] = c.value; own[key] = true;
  }
  return Object.keys(own).length ? { ...reference, ref, own, general } : reference;
}
/** "Measured against the target you entered from your doctor or dietitian. The general amount is 18 mg." */
export const ownLine = (key, reference) => (reference?.own?.[key] ? `Measured against the target you entered from your doctor or dietitian. The general amount is ${fmt(reference.general[key])} ${NU[key].unit}.` : '');
export const TARGET_ASK = 'Has your doctor or dietitian given you a different daily target?';
export const TARGET_NOTE = 'Only type a figure a doctor or dietitian gave you. The app does not check or approve it.';
