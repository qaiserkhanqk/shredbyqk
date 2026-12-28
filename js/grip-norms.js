// Grip strength beside people like you (build 2, item 9; 23 Dec 2026). Pure: no DOM, no storage.
// SOURCE, opened and read in full on 23 Dec 2026: Leong DP et al., "Reference ranges of handgrip strength from 125,462
// healthy adults in 21 countries: a prospective urban rural epidemiologic (PURE) study", J Cachexia Sarcopenia Muscle
// 2016;7(5):535-546, PMID 27104109, PMCID PMC4833755, doi:10.1002/jcsm.12112. Table 2, the "Average" rows:
// median (25th to 75th percentile) in kg, by sex, age band and region. Nothing here is from any other source.
// Why grip at all: each 5 kg lower grip went with higher mortality across 17 countries (Leong 2015, PMID 25982160).
// WHAT THE NUMBERS ARE: healthy adults aged 35 to 70, a Jamar dynamometer, the best of three squeezes on each hand,
// then the average of the two hands. WHAT THEY ARE NOT: a pass mark, a target, a diagnosis, or a range for anyone
// younger than 35 or older than 70. The band shown is the middle half of the study group, nothing more.
// No rule acts on this: it changes no plan, no session and no score. It is a comparison the member can read.
const T = (...rows) => Object.freeze(rows.map(([wm, wl, wh, mm, ml, mh]) => Object.freeze({ female: Object.freeze([wm, wl, wh]), male: Object.freeze([mm, ml, mh]) })));
export const AGE_BANDS = Object.freeze([[35, 40], [41, 50], [51, 60], [61, 70]]);
// Each row: women median, 25th, 75th, men median, 25th, 75th. Rows follow AGE_BANDS.
export const REGIONS = Object.freeze([
  { id: 'middle-east', label: 'Middle East', where: 'UAE, Saudi Arabia, Iran, Palestine', rows: T([26, 22, 30, 45, 40, 51], [25, 22, 29, 43, 38, 48], [23, 20, 27, 40, 35, 46], [21, 18, 24, 35, 31, 40]) },
  { id: 'south-asia', label: 'South Asia', where: 'Pakistan, India, Bangladesh', rows: T([23, 19, 27, 35, 31, 41], [21, 18, 25, 33, 29, 39], [19, 16, 23, 31, 25, 35], [19, 15, 23, 27, 22, 32]) },
  { id: 'south-east-asia', label: 'South East Asia', where: 'Malaysia, Philippines', rows: T([23, 19, 27, 40, 34, 44], [22, 19, 26, 37, 32, 42], [20, 17, 23, 33, 29, 38], [18, 14, 21, 29, 24, 33]) },
  { id: 'china', label: 'China', where: 'China', rows: T([28, 24, 32, 45, 40, 50], [28, 23, 32, 43, 37, 48], [26, 22, 29, 40, 34, 45], [23, 20, 27, 36, 31, 41]) },
  { id: 'africa', label: 'Africa', where: '', rows: T([21, 13, 30, 37, 26, 44], [24, 14, 30, 38, 26, 44], [20, 11, 27, 32, 22, 41], [18, 10, 25, 30, 21, 38]) },
  { id: 'europe-north-america', label: 'Europe and North America', where: '', rows: T([30, 26, 35, 50, 43, 56], [30, 25, 34, 49, 42, 56], [27, 23, 31, 46, 39, 52], [25, 21, 29, 42, 36, 47]) },
  { id: 'south-america', label: 'South America', where: '', rows: T([29, 23, 33, 45, 39, 52], [27, 21, 31, 43, 37, 50], [25, 21, 29, 41, 33, 46], [23, 19, 27, 37, 31, 42]) },
].map(Object.freeze));
export const GRIP_SOURCE = 'Leong 2016, PURE study, 125,462 healthy adults aged 35 to 70 in 21 countries (PMID 27104109).';
export const GRIP_HOW = 'Use a hand dynamometer. Squeeze three times with each hand. Take the best of each hand, then the average of the two.';
export const GRIP_LIMITS = 'The band is the middle half of healthy adults in that study group. It is not a pass mark or a target. Devices differ, so compare your own results over time first.';
export const KG = Object.freeze({ min: 5, max: 100 });
export const region = id => REGIONS.find(r => r.id === id) || null;
const fin = v => typeof v === 'number' && Number.isFinite(v);

/**
 * @param g { kg, region, sex: 'female'|'male', age: whole years }
 * @returns { status: 'no-value'|'invalid'|'no-sex'|'no-age'|'age-outside'|'no-region'|'ready', kg, band?, where?, line }
 */
export function gripCompare(g = {}) {
  if (g.kg == null || g.kg === '') return { status: 'no-value', line: 'No grip result saved yet.' };
  const kg = +g.kg; if (!fin(kg) || kg < KG.min || kg > KG.max) return { status: 'invalid', line: `Enter a grip between ${KG.min} and ${KG.max} kg.` };
  const base = { kg: Math.round(kg * 10) / 10 }, mine = `Your grip: ${base.kg} kg.`;
  if (g.sex !== 'female' && g.sex !== 'male') return { ...base, status: 'no-sex', line: `${mine} The study gives ranges for women and for men only, so there is no comparison.` };
  if (!Number.isInteger(g.age)) return { ...base, status: 'no-age', line: `${mine} Add your age to see the study range.` };
  const i = AGE_BANDS.findIndex(([lo, hi]) => g.age >= lo && g.age <= hi);
  if (i < 0) return { ...base, status: 'age-outside', line: `${mine} The study measured adults aged 35 to 70, so there is no range for your age. Track your own change instead.` };
  const r = region(g.region); if (!r) return { ...base, status: 'no-region', line: `${mine} Pick a study group to compare with.` };
  const [median, lo, hi] = r.rows[i][g.sex], where = base.kg < lo ? 'below' : base.kg > hi ? 'above' : 'inside';
  const who = `healthy ${g.sex === 'female' ? 'women' : 'men'} aged ${AGE_BANDS[i][0]} to ${AGE_BANDS[i][1]} in the ${r.label} group`;
  return { ...base, status: 'ready', where, band: { lo, hi, median, ages: AGE_BANDS[i], region: r.id },
    line: `${mine} The middle half of ${who} measured ${lo} to ${hi} kg. Yours is ${where} that band.` };
}
/** Your own change between two saved results (the comparison that needs no table). 2 kg or less reads as "about the same" [J]: hand dynamometers vary by a few kg between tries. */
export function gripChange(list = []) {
  const ok = list.filter(x => x && fin(+x.kg) && x.date).sort((a, b) => (a.date < b.date ? -1 : 1)); if (ok.length < 2) return null;
  const a = ok.at(-2), b = ok.at(-1), d = Math.round((b.kg - a.kg) * 10) / 10;
  return { from: a, to: b, delta: d, line: Math.abs(d) <= 2 ? `About the same as ${a.kg} kg on ${a.date}.` : `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} kg since ${a.date}.` };
}
