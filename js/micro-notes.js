// Notes under the vitamins and minerals card (audit fixes, 23 Dec 2026; audit 03 ranked list: sodium, upper limits,
// region). Pure: no DOM or storage.
//   Sodium   The recipes hold no salt figure, so the app cannot count it. It gives the public guide instead: under
//            2 g of sodium, which is 5 g of salt, a day for adults (WHO sodium guideline 2012; ESC 2024 hypertension
//            guideline, PMID 39210715, gives about 2 g of sodium too). The US figure of 2,300 mg is the looser one and
//            is not used.
//   Upper    Tolerable upper intake levels for adults, food and supplements together. Where the US (NASEM) and European
//   levels   (EFSA) figures differ the stricter is used: calcium 2,500 mg (2,000 mg from age 51, NASEM), zinc 25 mg
//            (EFSA; US 40), selenium 255 µg (EFSA 2023; US 400), iron 40 mg (EFSA 2024 safe level; US 45).
//            A day over one of these FROM FOOD is rarely a concern and recipe figures are rough, so the line is calm and
//            points at supplements, where the real risk is (js/suppcheck.js already checks supplement doses).
//   Region   Reference amounts are the US and Canadian Dietary Reference Intakes. No Pakistan or UAE table is used; the
//            card says so.
import { healthFlagsOf } from './health-profile.js';

export const UPPER = Object.freeze({
  ca: { label: 'calcium', unit: 'mg', ul: 2500, ul51: 2000, src: 'NASEM 2011; EFSA 2012' },
  zn: { label: 'zinc', unit: 'mg', ul: 25, src: 'EFSA (US level 40 mg)' },
  se: { label: 'selenium', unit: 'µg', ul: 255, src: 'EFSA 2023 (US level 400 µg)' },
  fe: { label: 'iron', unit: 'mg', ul: 40, src: 'EFSA 2024 safe level (US level 45 mg)' },
});
export const SALT_GUIDE = 'A guide for adults: under 5 g of salt a day, about one level teaspoon, counting cooking, the table and packaged food together.';
export const REGION_NOTE = 'These are the US and Canadian reference amounts. Other countries set some a little differently, and no Pakistan or UAE table is used here.';
const fmt = n => (n >= 100 ? Math.round(n).toLocaleString('en') : (Math.round(n * 10) / 10).toString());
/** The upper level for this nutrient and person, or null when the app holds none. */
// 25 Dec 2026: these are ADULT levels. The published levels for ages 14 to 18 are lower for zinc and selenium (NASEM;
// EFSA scales its adult levels down by body weight), and the app holds no table for them, so under 18 there is no level
// and no line, rather than an adult figure shown to a teenager. No age saved: the adult level, as before.
export const UPPER_MIN_AGE = 18;
export const upperFor = (key, p = {}) => { const u = UPPER[key]; if (!u || (+p.age > 0 && +p.age < UPPER_MIN_AGE)) return null; return u.ul51 && +p.age >= 51 ? u.ul51 : u.ul; };
/**
 * @param S app state (profile only is enough). res: js/micros.js dayMicros or weekMicros result, or null.
 * @returns { salt: string, over: [{ key, text }], region: string }
 */
export function microNotes(S = {}, res = null) {
  const p = S.profile || {}, f = healthFlagsOf(S);
  const salt = SALT_GUIDE + (f.has('bp') || f.has('kidney') || f.has('heart') ? ' With your health condition, your doctor may set a lower amount: keep to theirs.' : '');
  const over = [];
  for (const key of Object.keys(UPPER)) {
    const r = res?.n?.[key], ul = upperFor(key, p); if (ul == null || !r?.shown || !(r.amount > ul)) continue;
    over.push({ key, text: `Your log shows about ${fmt(r.amount)} ${UPPER[key].unit} of ${UPPER[key].label}, above the upper level of ${fmt(ul)} ${UPPER[key].unit} a day. From food alone this is rarely a concern and recipe figures are rough. If you also take a supplement with ${UPPER[key].label}, check its dose with a pharmacist or doctor.` });
  }
  return { salt, over, region: REGION_NOTE };
}
