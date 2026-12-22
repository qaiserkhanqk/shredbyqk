// The one place that says which health conditions and medicines a member has declared (build brief 23 Dec 2026).
// Pure. It is a plain union of the four places the app already keeps them, and nothing else:
//   S.profile.healthFlags   list of flag ids (sign-up and Profile)
//   S.profile.health        map of yes/no answers (key → true), e.g. thyroidMeds, bpMeds, pregnant
//   S.profile.meds          a list or a note of regular medicines → the existing 'meds' flag when it is not empty
//   S.food.supp.flags       the supplement screen's flags
// No flag is ever inferred from behaviour, a photo or a blood result. An empty set means "nothing declared", which is
// NOT the same as "no condition": a member who skipped the question has not answered it.
// Tested by tests/health-profile.test.mjs.

/** Existing flag ids, with the plain words used on screen. New ids are added only here, with a comment saying why. */
export const CONDITIONS = Object.freeze([
  { id: 'pmos', label: 'PMOS (previously called PCOS)', plain: 'A hormone condition a doctor has diagnosed.' },
  { id: 'pregnant', label: 'Pregnant or breastfeeding', plain: 'Pregnant now, or breastfeeding.' },
  { id: 'kidney', label: 'Kidney disease', plain: 'A kidney condition a doctor has diagnosed.' },
  { id: 'liver', label: 'Liver disease', plain: 'A liver condition a doctor has diagnosed.' },
  { id: 'heart', label: 'Heart or blood pressure', plain: 'A heart condition, or high blood pressure.' },
  { id: 'thyroid', label: 'Thyroid condition', plain: 'An underactive or overactive thyroid.' },
  { id: 'meds', label: 'Regular medicine', plain: 'Any medicine taken regularly.' },
  { id: 'veg', label: 'Vegetarian or vegan', plain: 'Eats no meat or fish.' },
  { id: 'lowSun', label: 'Mostly indoors or covered up', plain: 'Little sun on the skin.' },
  // Keys the profile's yes/no health answers already use (S.profile.health). Listed so every id has plain words.
  { id: 'thyroidMeds', label: 'Thyroid medicine', plain: 'Takes medicine for the thyroid.' },
  { id: 'bpMeds', label: 'Blood pressure medicine', plain: 'Takes medicine for blood pressure.' },
  { id: 'betaBlockers', label: 'Beta blocker', plain: 'Takes a beta blocker.' },
]);
const ALIAS = { pcos: 'pmos' }; // the older spelling of the same flag (js/supplements.js cleanFlags)
const list = v => (Array.isArray(v) ? v : []);

/** Every flag id the member has declared, from all four places. */
export function healthFlagsOf(S) {
  const p = S?.profile || {}, out = new Set();
  const add = id => { const k = typeof id === 'string' ? id.trim() : ''; if (k) out.add(ALIAS[k] || k); };
  list(p.healthFlags).forEach(add);
  if (p.health && typeof p.health === 'object') for (const [k, v] of Object.entries(p.health)) if (v === true || (typeof v === 'string' && v.trim() && v !== 'no')) add(k);
  const meds = p.meds;
  if ((Array.isArray(meds) && meds.some(m => String(m ?? '').trim())) || (typeof meds === 'string' && meds.trim())) add('meds');
  list(S?.food?.supp?.flags).forEach(add);
  return out;
}
export const hasFlag = (S, id) => healthFlagsOf(S).has(ALIAS[id] || id);
