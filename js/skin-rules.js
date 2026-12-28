// Skin, scalp and hair: the review register for every rule that suggests an ingredient or a product (build brief
// 23 Dec 2026). Same pattern as js/bloods-rules.js: REVIEWED is empty and is filled only when a named dermatologist has
// reviewed that rule. Never from code alone; never to make a test pass.
//
// Two tiers:
//  - Medicines (js/beauty/evidence.js MEDICINE_INGREDIENTS: benzoyl peroxide, adapalene, tretinoin, azelaic acid,
//    minoxidil, ketoconazole, coal tar) are NEVER suggested by the app, reviewed or not. Where one might help, the app
//    says "a pharmacist or dermatologist can advise on ...".
//  - Cosmetic actives keep an evidence line. For a member with no declared condition they are general cosmetic
//    guidance. For a member who has declared a health condition or a regular medicine, a leave-on active is
//    prescriptive: it is held behind "ask a pharmacist or dermatologist" until its rule here carries a reviewer.
// A photo reading alone never adds a product: it makes an offer the member accepts or declines.
// Sources: [P] PubMed record checked 22 Dec 2026 (docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md); [J] judgement.
// The pack a dermatologist signs: docs/clinical-review/skin-hair.md. Tested by tests/skin-rules.test.mjs.
import { MEDICINE_INGREDIENTS } from './beauty/evidence.js';

/** kind: 'active' a leave-on cosmetic active (held for declared conditions until reviewed); 'basic' everyday care;
 *  'offer' a change offered after repeated camera findings; 'calm' a change that only removes or reduces actives;
 *  'ask' a pharmacist or dermatologist line that replaces a medicine. guide: the js/skinactives.js GUIDE id. */
export const SKIN_RULES = Object.freeze([
  { id: 'skin.spf', kind: 'basic', guide: 'spf', wording: 'Sunscreen: broad-spectrum SPF 30 or higher, every morning.', when: 'Everyone.', basis: 'P', source: 'Daily sunscreen slowed visible skin ageing over 4.5 years (randomised trial, PMID 23732711).' },
  { id: 'skin.tinted', kind: 'basic', guide: 'spf', wording: 'A sunscreen tinted with iron oxides.', when: 'Pigmentation is a concern.', basis: 'P', source: 'Visible light darkens deeper skin tones; iron-oxide tints block it (PMIDs 25443629, 32335182, 33764577).' },
  { id: 'skin.cleanse', kind: 'basic', guide: null, wording: 'Gentle cleanser; moisturiser matched to skin type.', when: 'Everyone.', basis: 'J', source: 'Standard dermatology patient advice. Not a trial result.' },
  { id: 'skin.niacinamide', kind: 'basic', guide: 'niacinamide', wording: 'Niacinamide (2–5%), morning.', when: 'Shine, pores, redness, pigmentation or breakouts is a concern.', basis: 'P', source: 'Small trials: less shine and more even-looking tone (PMIDs 16029679, 12100180, 7657446). Low certainty.' },
  { id: 'skin.vitc', kind: 'active', guide: 'vitc', wording: 'Vitamin C serum, morning.', when: 'Pigmentation, dullness or lines; not sensitive skin; no prescription product.', basis: 'P', source: 'Plausible biology; clinical evidence limited and formula-dependent (PMIDs 28805671, 29104718). Low certainty.' },
  { id: 'skin.retinol', kind: 'active', guide: 'retinoid', wording: 'Retinol (or retinal), low strength, at night: 2–3 nights a week to start, one more night every 2 weeks if comfortable.', when: 'Adults; lines, breakouts, pores, pigmentation or dullness; never when pregnant, trying or breastfeeding; never with a prescription product.', basis: 'P', source: 'Retinol improved fine lines in small trials (PMIDs 17515510, 18046911). The night schedule is judgement.' },
  { id: 'skin.bha', kind: 'active', guide: 'bha', wording: 'Salicylic acid (0.5–2%), 2 evenings a week (3 on the T-zone after an accepted offer).', when: 'Oil, pores or breakouts; not when pregnant; no prescription product.', basis: 'P', source: 'Over-the-counter options for breakouts have low-certainty evidence (Cochrane, PMID 32356369; AAD 2024, PMID 38300170). Frequency is judgement.' },
  { id: 'skin.aha', kind: 'active', guide: 'aha', wording: 'Glycolic, lactic or mandelic acid, 1–2 evenings a week.', when: 'Adults; dullness or pigmentation; no prescription product.', basis: 'J', source: 'Judgement. No record checked for this session.' },
  { id: 'skin.offer.tzoneOil', kind: 'offer', guide: 'bha', wording: 'Your last 2 checks showed shine on your T-zone (forehead and nose). Try salicylic acid there 3 evenings a week, with a gel moisturiser?', alt: 'Pregnant, trying or breastfeeding: "Try niacinamide there in the morning, with a gel moisturiser?"', when: 'Shine 50+ on forehead or nose on 2 usable checks in a row. Offered, never added.', basis: 'J', source: 'Judgement. The 50 cut-off and "2 checks" are hand-set; the camera scale is untested on real members.' },
  { id: 'skin.offer.pigment', kind: 'offer', guide: 'niacinamide', wording: 'Your last 2 checks showed pigmentation. Switch to a tinted sunscreen and add niacinamide in the morning?', when: 'Pigmentation 50+ in any zone on 2 usable checks in a row. Offered, never added.', basis: 'J', source: 'Judgement, built on the tinted-sunscreen sources above.' },
  { id: 'skin.calm.redness', kind: 'calm', guide: null, wording: 'Your last 2 checks showed redness on your cheeks, so your routine is calmer: acids paused, retinol on fewer nights, niacinamide in the morning.', when: 'Cheek redness 50+ on 2 usable checks in a row. Applied at once because it only removes actives; Undo is offered.', basis: 'J', source: 'Judgement (safer by default).' },
  { id: 'skin.ask.breakouts', kind: 'ask', guide: null, wording: 'A pharmacist or dermatologist can advise on washes, gels or creams for breakouts.', when: 'Breakouts are a concern.', basis: 'P', source: 'The products with good evidence for breakouts are pharmacy or prescription medicines (AAD 2024, PMID 38300170), so the app does not pick one.' },
  { id: 'skin.ask.pigment', kind: 'ask', guide: null, wording: 'A pharmacist or dermatologist can advise on creams for dark marks.', when: 'Pigmentation is a concern.', basis: 'P', source: 'Dark marks after inflammation: assessment and medicine choice are clinical (PMID 20725554).' },
  { id: 'skin.ask.pregnant', kind: 'ask', guide: null, wording: 'Pregnant, trying or breastfeeding: ask your doctor or pharmacist which products are suitable for you now.', when: 'The member said pregnant, trying or breastfeeding.', basis: 'J', source: 'Judgement (safer by default).' },
  { id: 'skin.ask.condition', kind: 'ask', guide: null, wording: 'You told us about a health condition or a regular medicine. A pharmacist or dermatologist can advise on whether these suit you:', when: 'A declared condition or regular medicine, and a leave-on active whose rule is not yet reviewed.', basis: 'J', source: 'Build brief two-tier rule, 23 Dec 2026.' },
  { id: 'hair.dandruffShampoo', kind: 'ask', guide: null, wording: 'An anti-dandruff shampoo from a pharmacy can help; the pharmacist can say which one suits you.', when: 'The member ticked flakes or an itchy scalp.', basis: 'P', source: 'Medicated shampoos are the standard first step for a flaky scalp (PMIDs 27148560, 25933684). Several are medicines, so the app names none.' },
  { id: 'hair.ferritin', kind: 'ask', guide: null, wording: 'Ask your doctor about your ferritin (iron stores). No iron tablets without a doctor.', when: 'An adult with a ferritin result outside the range, under a year old.', basis: 'P', source: 'Studies of iron and hair disagree (PMIDs 20947203, 14708596). No ferritin target for hair is set.' },
]);
export const SKIN_RULE = Object.freeze(Object.fromEntries(SKIN_RULES.map(r => [r.id, r])));

// Fill a record in ONLY after a named dermatologist (or pharmacist, for a pharmacy line) has reviewed that rule:
//   'skin.retinol': { by: 'Dr Name, registration no.', reg: '...', on: '2027-01-15' }
const REVIEWED = Object.freeze({});
export const RULE_REVIEW = Object.freeze(Object.fromEntries(SKIN_RULES.map(r => [r.id, Object.freeze(REVIEWED[r.id]?.by && REVIEWED[r.id]?.on ? { status: 'approved', ...REVIEWED[r.id] } : { status: 'not-reviewed', by: null, reg: null, on: null })])));
export const ruleApproved = id => RULE_REVIEW[id]?.status === 'approved';

/** Is this ingredient id (js/skinactives.js) a medicine in the UAE? The app never suggests one. */
export const isMedicine = id => MEDICINE_INGREDIENTS.includes(id) || id === 'hydroquinone';
/** Declared flags (js/health-profile.js) that make a leave-on active prescriptive. Diet and sun flags do not. */
export const HOLD_FLAGS = Object.freeze(['meds', 'kidney', 'liver', 'heart', 'thyroid', 'pmos', 'thyroidMeds', 'bpMeds', 'betaBlockers']);
const ACTIVE_RULE = Object.freeze({ retinoid: 'skin.retinol', vitc: 'skin.vitc', bha: 'skin.bha', aha: 'skin.aha' });
/**
 * The GUIDE ids held for this member: leave-on actives whose rule has no reviewer, when a condition or medicine is
 * declared. flags: Set from healthFlagsOf(S). approved: injectable for tests.
 */
export function heldActives(flags, approved = ruleApproved) {
  if (!flags || !HOLD_FLAGS.some(f => flags.has(f))) return new Set();
  return new Set(Object.entries(ACTIVE_RULE).filter(([, rule]) => !approved(rule)).map(([g]) => g));
}
export const ACTIVE_NAME = Object.freeze({ retinoid: 'retinol', vitc: 'vitamin C serum', bha: 'salicylic acid', aha: 'exfoliating acids' });
export const ASK = Object.freeze(Object.fromEntries(SKIN_RULES.filter(r => r.kind === 'ask').map(r => [r.id.split('.').pop(), r.wording])));
