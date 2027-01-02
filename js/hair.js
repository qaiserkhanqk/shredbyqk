// Hair: a short hair profile, simple self-checks (60-second comb count, pull test, optional parting photo), a care plan
// of evidence cards, food and climate tips, and the person's own patterns. Evidence: docs/hair-evidence.md.
// What it is NOT: it never names a hair-loss condition, never says the app treats anything, and never measures hair
// density from a photo. Red-flag answers show a "see a doctor" card. Under 18: tips only, products checked with a
// parent. Built on the shared beauty module (js/beauty/, docs/beauty-module.md). Pure; tested by tests/hair.test.mjs.
import * as P from './beauty/profile.js';
import * as E from './beauty/evidence.js';
import * as PT from './beauty/patterns.js';
import { resolve } from './stage-resolver.js';
import { weeksSince } from './mommyplans.js';
import { photoLight, exposureIssue, lightDiffers } from './skin.js';

const DAY = 864e5, WEEK = 7 * DAY;

/* ---------- Sources (short label + link), cited on every card ---------- */
export const SRC = Object.freeze({
  aadTips: 'American Academy of Dermatology: tips for healthy hair (aad.org)',
  aadDamage: 'American Academy of Dermatology: how to stop damaging your hair (aad.org)',
  aadShed: 'American Academy of Dermatology: hair shedding (aad.org)',
  aadSummer: 'American Academy of Dermatology: summer hair care (aad.org)',
  aadDandruff: 'American Academy of Dermatology: dandruff advice (aad.org)',
  badTE: 'British Association of Dermatologists: hair shedding after a trigger, leaflet 2025 (skinhealthinfo.org.uk)',
  traction: 'Billero and Miteva 2018, review of hair loss from tight styles (doi:10.2147/CCID.S137296)',
  heat: 'Lee et al. 2011, hair dryer heat and the hair surface (doi:10.5021/ad.2011.23.4.455)',
  water: 'Lab studies on hard water and hair: Srinivasan 2016 (doi:10.1111/ijd.13141); Alahmmed 2017, Saudi Arabia (doi:10.4103/ijdvl.IJDVL_1119_16)',
  iron: 'Treister-Goltzman 2022, review of iron and hair shedding in women (doi:10.1159/000519952)',
  vitD: 'Al Anouti 2022, vitamin D in women in the UAE (doi:10.3390/nu14051074)',
  micro: 'Almohanna 2019, review of vitamins and minerals in hair loss (doi:10.1007/s13555-018-0278-6)',
  biotin: 'Patel 2017, review of biotin for hair (doi:10.1159/000462981); US FDA biotin and lab tests warning, 2019',
  ironTea: 'US National Institutes of Health, iron fact sheet (ods.od.nih.gov)',
  comb: 'Wasko et al. 2008, the 60-second hair count (doi:10.1001/archderm.144.6.759)',
});

/* ---------- Profile questions ---------- */
const O = (id, label) => ({ id, label });
export const QUESTIONS = Object.freeze([
  { id: 'type', q: 'Your hair', type: 'one', options: [O('straight', 'Straight'), O('wavy', 'Wavy'), O('curly', 'Curly'), O('coily', 'Coily or tightly curled')] },
  { id: 'texture', q: 'Each hair feels', type: 'one', options: [O('fine', 'Fine'), O('medium', 'Medium'), O('thick', 'Thick')] },
  { id: 'scalp', q: 'Your scalp', type: 'one', options: [O('oily', 'Oily by the next day'), O('normal', 'In between'), O('dry', 'Dry or tight'), O('unsure', 'Not sure')] },
  { id: 'concerns', q: 'What bothers you? (tick any)', type: 'many', options: [O('shedding', 'More hair falling out'), O('thinning', 'Looks thinner'), O('breakage', 'Breaking or split ends'), O('flaking', 'Flakes'), O('frizz', 'Frizz'), O('dryness', 'Dry hair'), O('none', 'Nothing really')] },
  { id: 'howLong', q: 'If more hair is falling out: for how long?', type: 'one', options: [O('no', 'Not falling out more'), O('lt3m', 'Less than 3 months'), O('gt3m', '3 months or more')] },
  { id: 'styling', q: 'Most weeks you… (tick any)', type: 'many', options: [O('heat', 'Use a hot dryer, straightener or curler'), O('tight', 'Wear tight buns, ponytails, braids, extensions or a tight underscarf'), O('colour', 'Colour, bleach or chemically straighten'), O('swim', 'Swim in a pool'), O('none', 'None of these')] },
  { id: 'wash', q: 'You wash your hair', type: 'one', options: [O('daily', 'Every day'), O('few', 'Every 2–3 days'), O('weekly', 'About once a week'), O('less', 'Less often')] },
  { id: 'water', q: 'Water at home', type: 'one', options: [O('desal', 'Desalinated or hard tap water'), O('soft', 'Soft water'), O('unsure', 'Not sure')] },
  { id: 'diet', q: 'How you eat', type: 'one', options: [O('mixed', 'Meat, fish or eggs most days'), O('veg', 'Vegetarian'), O('vegan', 'Vegan'), O('cutting', 'Eating much less to lose weight')] },
  { id: 'recent', q: 'In the last 6 months (tick any)', type: 'many', options: [O('stress', 'A very stressful time'), O('illness', 'An illness with fever, or an operation'), O('birth', 'Gave birth'), O('weightLoss', 'Lost weight quickly'), O('medicine', 'Started or stopped a medicine, including the pill'), O('none', 'None of these')] },
  { id: 'other', q: 'Anything else? (tick any)', type: 'many', options: [O('patches', 'Bald patches or spots'), O('sudden', 'Hair suddenly coming out in handfuls'), O('scalpSore', 'Scalp pain, burning, redness or thick scaling'), O('brows', 'Losing eyebrows or eyelashes'), O('hairline', 'A wider parting or a hairline moving back'), O('periods', 'Irregular or missed periods'), O('acne', 'New acne'), O('bodyHair', 'More hair on the face or body'), O('none', 'None of these')] },
]);
/** Her hair answers plus what she already told the app elsewhere, so she is not asked twice: a birth in about the last 6
 *  months (the question's own window; time not given counts), and PCOS or irregular periods, which send hair loss to a
 *  doctor. Used for the plan and the doctor lines only; her own answers are never changed. [J] (29 Dec 2026) */
export function withTold(profile = {}, S = {}, { now = Date.now(), cycleSaid = [] } = {}) {
  let r = null; try { r = resolve(S, { now }); } catch { return profile; }
  if (r.minor || S?.profile?.sex === 'male') return profile;
  const add = (q, v) => ({ [q]: [...new Set([].concat(profile[q] || [], v))] }), w = r.stages.postpartum ? weeksSince(S, now) : null;
  const flags = S?.profile?.healthFlags || [], hormone = r.pattern === 'irregular' || flags.includes('pmos') || flags.includes('pcos') || (cycleSaid || []).includes('pmos');
  return { ...profile, ...(r.stages.postpartum && (w == null || w < 27) ? add('recent', 'birth') : {}), ...(hormone ? add('other', 'periods') : {}) };
}
export const answer = (profile, id, value, at) => P.answer(QUESTIONS, profile, id, value, at);
export const toggle = (profile, id, opt, at) => P.toggle(QUESTIONS, profile, id, opt, at);
export const missing = profile => P.missing(QUESTIONS, profile);

/* ---------- Where they live ---------- */
const GULF = /^(dubai|abu dhabi|sharjah|ajman|al ain|ras al khaimah|fujairah|umm al quwain|khor fakkan|kalba|dibba|madinat zayed|ruwais|riyadh|jeddah|makkah|madinah|dammam|al khobar|dhahran|taif|tabuk|abha|buraidah|jubail|doha|al wakrah|al rayyan|kuwait city|manama|muscat|salalah|sohar)$/i;
/** 'gulf' when the app knows they are in the UAE or the Gulf (country at sign-up, or the prayer-times city), else null. */
export function regionOf({ shopsIn, city } = {}) {
  if (shopsIn === 'ae' || shopsIn === 'gulf') return 'gulf';
  if (city && GULF.test(String(city).trim())) return 'gulf';
  return null;
}
/** The pre-filled water answer and why, for someone in the Gulf. */
export function waterPrefill(region) {
  if (region !== 'gulf') return null;
  return { value: 'desal', why: 'You are in the UAE or the Gulf, where tap water is mostly desalinated and the climate is hot and sunny. Change it if your home is different.' };
}

/* ---------- Red flags: see a doctor ---------- */
export const DOCTOR_LINES = Object.freeze({
  patches: 'Bald patches or spots.',
  sudden: 'Hair suddenly coming out in handfuls.',
  scalpSore: 'Scalp pain, burning, redness, pus or thick scaling.',
  brows: 'Losing eyebrows, eyelashes or body hair.',
  hairline: 'A wider parting or a hairline moving back.',
  hormone: 'Hair loss together with irregular periods, new acne or more hair on the face or body.',
  long: 'More hair falling out for 3 months or more, or getting worse.',
  counts: 'Your comb counts have been much higher than your first weeks for about 3 months.',
});
/** Which red flags apply (ids of DOCTOR_LINES). counts: weekly comb counts [{ at, n }] (optional). */
export function redFlags(profile = {}, counts = []) {
  const out = ['patches', 'sudden', 'scalpSore', 'brows', 'hairline'].filter(k => P.has(profile, 'other', k));
  const losing = P.has(profile, 'concerns', 'shedding') || P.has(profile, 'concerns', 'thinning');
  if (losing && ['periods', 'acne', 'bodyHair'].some(k => P.has(profile, 'other', k))) out.push('hormone');
  if (profile.howLong === 'gt3m') out.push('long');
  if (countsStayedHigh(counts)) out.push('counts');
  return out;
}
/** 13 or more weeks of counts, and every count in the last 12 weeks at least 1.5 times their first 3 weeks' average. */
export function countsStayedHigh(counts = [], now = Date.now()) {
  const xs = [...counts].sort((a, b) => a.at - b.at); if (xs.length < 13) return false;
  const base = xs.slice(0, 3).reduce((a, c) => a + c.n, 0) / 3, recent = xs.filter(c => now - c.at <= 12 * WEEK);
  return base > 0 && recent.length >= 10 && recent.every(c => c.n >= 1.5 * base);
}
export const isMinor = profile => profile?.ageBand === 'under18' || (+profile?.age > 0 && +profile.age < 18);

/* ---------- The care plan: evidence cards ---------- */
const label = (q, v) => QUESTIONS.find(x => x.id === q)?.options.find(o => o.id === v)?.label || 'not answered';
const card = (id, title, text, level, source, why, extra = {}) => ({ id, title, text, level, source, why, ...extra });
export const BIOTIN_WARNING = 'Biotin can change the results of some blood tests, including a heart test and thyroid tests. If you take biotin or a hair, skin and nails supplement, tell your doctor and the lab before any blood test.';
/** name: js/hair-foods.js foodWords, the foods this member may be told about. Without it every food is named, so the page must pass it. */
export const everyFood = (l, join = 'or') => { const w = l.map(([x]) => x); return w.length < 2 ? w[0] || '' : `${w.slice(0, -1).join(', ')} ${join} ${w.at(-1)}`; };
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
/**
 * Cards for this person, ordered by evidence level (E.rank).
 * ctx: { region, minor, lowFood } (lowFood: the food log shows much less than their targets most days)
 */
export function plan(profile = {}, { region = null, minor = false, lowFood = false, name = everyFood } = {}) {
  const has = (q, o) => P.has(profile, q, o), losing = has('concerns', 'shedding') || has('concerns', 'thinning');
  const c = [];
  const oily = profile.scalp === 'oily', curly = ['curly', 'coily'].includes(profile.type);
  c.push(card('wash', 'Wash as often as your scalp needs', oily ? 'An oily scalp can be washed daily. Put shampoo on the scalp, not the lengths.'
    : curly || profile.scalp === 'dry' ? 'Curly, coily or dry hair often does best washed less often, for example about once a week. Put shampoo on the scalp, not the lengths.'
      : 'Wash when your scalp feels oily. Put shampoo on the scalp, not the lengths.', 'moderate', SRC.aadTips, `You said: scalp "${label('scalp', profile.scalp)}", hair "${label('type', profile.type)}".`, { ingredients: ['gentle-shampoo'] }));
  c.push(card('condition', 'Conditioner after every wash', curly || has('concerns', 'dryness') ? 'Put it along the full length of your hair.' : 'Put it on the ends.', 'moderate', SRC.aadTips, 'Conditioner smooths the outside of each hair, which cuts friction and breakage.', { ingredients: ['conditioner'] }));
  c.push(card('gentle', 'Dry and comb gently', 'Pat dry with a towel or a cotton T-shirt instead of rubbing. Comb wet hair with a wide-tooth comb, from the ends up.', 'moderate', SRC.aadDamage, 'Wet hair breaks more easily.'));
  if (has('styling', 'heat') || has('concerns', 'breakage')) c.push(card('heat', 'Lower the heat', 'Let hair dry part of the way first, hold the dryer about 15 cm away and keep it moving, use a heat protectant, and use irons on the lowest setting that works, on fewer days.', 'moderate', `${SRC.heat}; ${SRC.aadDamage}`, has('styling', 'heat') ? 'You use heat most weeks.' : 'You mentioned breakage.', { ingredients: ['heat-protectant'] }));
  if (has('styling', 'tight')) c.push(card('tight', 'Loosen tight styles', 'Change where the tension falls, use soft fabric ties, take braids or extensions out on time, do not sleep in a tight style, and wear an underscarf that does not pull at the hairline.', 'strong', SRC.traction, 'You wear tight styles most weeks. Pulling over a long time can thin the hairline, and early changes matter most.'));
  if (has('styling', 'colour')) c.push(card('colour', 'Space out colour and chemicals', 'Leave weeks between colour, bleach and straightening, and do not do two on the same day. Use conditioner every time.', 'moderate', SRC.aadDamage, 'You colour, bleach or straighten.'));
  if (has('styling', 'swim')) c.push(card('swim', 'Before and after swimming', 'Wet and condition your hair before you swim, wear a swim cap, and rinse straight after. A swimmers\' shampoo helps remove chlorine.', 'moderate', SRC.aadTips, 'You swim in a pool most weeks.', { ingredients: ['swimmers-shampoo', 'conditioner'] }));
  if (has('concerns', 'flaking') && !has('other', 'scalpSore')) c.push(card('flakes', 'Shampoo for flakes', 'An anti-dandruff shampoo from a pharmacy can help; the pharmacist can say which one suits you. Leave it on the scalp for the time on the bottle. If flakes stay after a month, or the scalp is red or sore, see a doctor.', 'moderate', SRC.aadDandruff, 'You mentioned flakes.', { ingredients: [] }));
  if (has('concerns', 'frizz') || has('concerns', 'dryness')) c.push(card('frizz', 'For frizz and dry ends', 'A leave-in conditioner or a light serum with dimethicone (a silicone) on the lengths, a satin or silk pillowcase or scarf at night, and less heat.', 'limited', SRC.aadDamage, has('concerns', 'frizz') ? 'You mentioned frizz.' : 'You mentioned dry hair.', { ingredients: ['leave-in-conditioner', 'dimethicone'] }));
  if (profile.water === 'desal') c.push(card('water', 'Desalinated or hard water', 'In lab studies, hard water left minerals on the hair and made it feel rough. No study has shown that tap water makes hair fall out from the root. If your hair feels coated or rough, try a clarifying or chelating shampoo (with EDTA) once a week, or a shower filter. Whether these help is not yet clear.', 'limited', SRC.water, 'You said your tap water is desalinated or hard.', { ingredients: ['chelating-shampoo', 'shower-filter'] }));
  if (region === 'gulf') c.push(card('sun', 'Sun on your hair', 'Strong sun dries hair and fades colour. Cover it with a hat or scarf when you are out in the middle of the day.', 'limited', SRC.aadSummer, 'You are in the UAE or the Gulf, where the sun is strong most of the year.'));
  const trigger = ['stress', 'illness', 'birth', 'weightLoss', 'medicine'].filter(k => has('recent', k));
  if (trigger.length) c.push(card('trigger', 'Shedding a few months after a big change', 'In general, extra shedding can start about 3 months after a stressful time, an illness or operation, giving birth, quick weight loss or a change of medicine. For many people it settles over several months. This page cannot tell why your hair is shedding; a doctor can. Do not stop or change a medicine without asking your doctor.', 'strong', `${SRC.badTE}; ${SRC.aadShed}`, 'You ticked a big change in the last 6 months. This is general information, not a reason for your hair.'));
  if (profile.diet === 'cutting' || has('recent', 'weightLoss') || lowFood) c.push(card('eatEnough', 'Eat enough, every day', minor ? 'Eat regular meals, with some protein at each one. Very low-calorie or low-protein eating is linked with more shedding.' : 'Very low-calorie or low-protein diets are linked with more shedding. Aim for protein at every meal and lose weight slowly, if that is your goal.', 'moderate', `${SRC.aadShed}; ${SRC.micro}`, lowFood ? 'Your food log shows much less than your targets on most days.' : 'You said you are eating much less or lost weight quickly.'));
  if (losing || ['veg', 'vegan'].includes(profile.diet)) c.push(card('ironFood', 'Iron-rich food', `${cap(name([...(profile.diet === 'vegan' ? [] : profile.diet === 'veg' ? [['eggs', 'egg']] : [['red meat', 'meat'], ['chicken', 'chicken'], ['fish', 'fish'], ['eggs', 'egg']]), ['lentils'], ['chickpeas'], ['beans'], ...(profile.diet === 'vegan' ? [['tofu', 'soy']] : []), ['leafy greens']], 'and'))}. Have lemon, tomato or fruit with lentils and greens, and keep tea and coffee away from meals: tea lowers the iron you take up.`, 'moderate', `${SRC.iron}; ${SRC.ironTea}`, losing ? 'In studies of women, low iron stores are linked with hair shedding.' : 'Vegetarian and vegan diets need a little more care with iron.'));
  const dFood = cap(name(profile.diet === 'vegan' ? [['fortified soya drink', 'soy'], ['fortified oat drink', 'gluten'], ['fortified cereals', 'gluten']] : [...(profile.diet === 'veg' ? [] : [['oily fish', 'fish']]), ['eggs', 'egg'], ['fortified milk', 'dairy']], 'and')); // 31 Dec 2026: fits the diet they told us; 1 Jan 2027: and their allergies
  if (region === 'gulf' || losing) c.push(card('vitD', 'Vitamin D', region === 'gulf' ? `Low vitamin D is very common in the UAE despite the sun. ${dFood ? `${dFood} can help. ` : ''}Ask your doctor whether to test it. Studies linking vitamin D and hair are mixed.` : `${dFood ? `${dFood}: foods with vitamin D. ` : ''}Ask your doctor whether to test it. Studies linking vitamin D and hair are mixed.`, 'moderate', SRC.vitD, region === 'gulf' ? 'In one study of women in Al Ain, 2 in 3 had low vitamin D.' : 'You mentioned shedding or thinning.'));
  if (losing && !minor) {
    c.push(card('supplements', 'Supplements: test first', 'Iron, vitamin D and zinc tablets have not been shown to help hair unless a blood test shows you are low, and too much iron can harm you. Ask your doctor for a test before taking any. Medicines for thinning hair are a question for a pharmacist or doctor, not this app.', 'ifLow', SRC.micro, 'You mentioned shedding or thinning.'));
    c.push(card('biotin', 'Biotin', `Biotin has not been shown to help hair unless you are low in it, which is rare. ${BIOTIN_WARNING}`, 'ifLow', SRC.biotin, 'Biotin is in most hair supplements, so you may already be taking it.', { warning: BIOTIN_WARNING }));
  }
  let out = E.rank(c.filter(E.valid));
  if (minor) out = out.filter(x => !['supplements', 'biotin', 'colour', 'water'].includes(x.id)).map(x => ({ ...x, ingredients: undefined }));
  return out;
}
export const MINOR_NOTE = 'You are under 18, so this page shows general tips only. Check any product with a parent or carer first, especially colour, bleach, straighteners and supplements. If anything on the doctor list applies, tell a parent and see a doctor.';

/* ---------- Food suggestions (dish ids from the app's food list, js/nutrition.js) ---------- */
export const FOODS = Object.freeze([
  { dish: 'palak_gosht', name: 'Palak gosht', why: ['iron', 'protein'] },
  { dish: 'qeema', name: 'Qeema', why: ['iron', 'protein'] },
  { dish: 'daal_masoor', name: 'Daal masoor', why: ['iron', 'protein'] },
  { dish: 'cholay', name: 'Cholay (chana)', why: ['iron', 'protein'] },
  { dish: 'rajma', name: 'Rajma', why: ['iron', 'protein'] },
  { dish: 'foul_medames', name: 'Foul medames', why: ['iron', 'protein'] },
  { dish: 'hummus', name: 'Hummus', why: ['iron'] },
  { dish: 'boiled_egg', name: 'Boiled egg', why: ['protein', 'vitD'] },
  { dish: 'omelette', name: 'Omelette', why: ['protein', 'vitD'] },
  { dish: 'fish_curry', name: 'Fish curry', why: ['protein', 'vitD'] },
  { dish: 'fish_machboos', name: 'Fish machboos', why: ['protein', 'vitD'] },
  { dish: 'dahi', name: 'Dahi', why: ['protein'] },
  { dish: 'milk_glass', name: 'Milk (check the label for added vitamin D)', why: ['protein', 'vitD'] },
]);
/** Foods to suggest, given the diet and which dishes exist in the app's food list. */
export function foods(profile = {}, hasDish = () => true, fits = () => true) { // fits: js/hair-foods.js dishFits, the member's allergies and diet
  const meat = /gosht|qeema|fish/, egg = /egg|omelette/, dairy = /dahi|milk/;
  return FOODS.filter(f => hasDish(f.dish) && fits(f.dish)).filter(f => profile.diet === 'vegan' ? !meat.test(f.dish) && !egg.test(f.dish) && !dairy.test(f.dish) : profile.diet === 'veg' ? !meat.test(f.dish) : true);
}
/** A day logged fully enough to judge (13 Dec 2026 review, skin-genetics.md P1 hair): not marked "I didn't log everything",
 *  and food from at least two different meals. A single snack is a partial day: unknown, never "ate too little". */
const mealOfItem = e => e?.meal || (Number.isFinite(e?.at) ? (h => (h < 11 ? 'Breakfast' : h < 16 ? 'Lunch' : h < 19 ? 'Snack' : 'Dinner'))(new Date(e.at).getHours()) : null);
export function coveredDay(d) {
  if (!d || d.incomplete || !Array.isArray(d.items) || d.items.length < 2) return false;
  return new Set(d.items.map(mealOfItem).filter(Boolean)).size >= 2;
}
/** Was eating far below target on most fully logged days? days: [{ kcal, protein, items, incomplete? }] for the last
 *  7 days; t: targets. Fewer than 4 fully logged days → false (not enough to say). */
export function lowFood(days = [], t = null) {
  if (!t?.kcal || !t?.protein) return false;
  const logged = days.filter(coveredDay); if (logged.length < 4) return false;
  return logged.filter(d => d.kcal < 0.7 * t.kcal || d.protein < 0.7 * t.protein).length >= Math.ceil(logged.length * 0.6);
}

/* ---------- Self-checks ---------- */
export const COMB_HOW = Object.freeze([
  'Do it on the same day each week, before you wash your hair, and wash on the same days as usual.',
  'Lean over a pale pillowcase or towel. Comb your hair forwards from the back of your head to the front for 60 seconds.',
  'Count the hairs that fell. Hairs left in the comb count too.',
]);
export const COMB_NOTE = 'This count is for following your own trend. Normal ranges for the count come from a study of men, so the app compares you only with your own first weeks.';
export const PULL_HOW = Object.freeze([
  'Do not wash your hair for a day before.',
  'Take a small bunch of about 50 hairs between your thumb and fingers, close to the scalp.',
  'Slide your fingers gently along to the ends. Do not tug.',
  'Count the hairs that come away. Try 2 or 3 places (top, sides).',
]);
export const PULL_NOTE = 'At home this is a rough guide only, not a test. If more than about 5 hairs come away each time, show your doctor; do not keep pulling to check.';
/** Add or replace this week's comb count. counts: [{ at, n }]. Returns a new sorted array, or null for a bad number. */
export function logCount(counts = [], n, at = Date.now()) {
  if (typeof n === 'string' ? !n.trim() : typeof n !== 'number') return null; // an empty box is not a count of 0 (audit A02, 26 Dec 2026); a typed 0 is
  const v = Math.round(+n); if (!(v >= 0 && v <= 500)) return null;
  const wk = weekKey(at), xs = counts.filter(c => weekKey(c.at) !== wk);
  return [...xs, { at, n: v }].sort((a, b) => a.at - b.at).slice(-260);
}
/** The Monday (local) of the week, as YYYY-MM-DD. */
export function weekKey(t) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d.getTime()); }
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const countDue = (counts = [], now = Date.now()) => !counts.some(c => weekKey(c.at) === weekKey(now));
/** Own-baseline trend for the line under the chart. */
export function countTrend(counts = []) {
  const t = PT.trend(counts.map(c => ({ at: c.at, value: c.n })));
  if (!t) return null;
  const dir = t.change > Math.max(3, t.first * 0.25) ? 'up' : t.change < -Math.max(3, t.first * 0.25) ? 'down' : 'steady';
  return { ...t, dir };
}
/** Points for the trend line, scaled to a w × h box: [{ x, y, n, at }]. */
export function chart(counts = [], w = 300, h = 90) {
  const xs = [...counts].sort((a, b) => a.at - b.at).slice(-26); if (!xs.length) return [];
  const max = Math.max(10, ...xs.map(c => c.n)), step = xs.length > 1 ? w / (xs.length - 1) : 0;
  return xs.map((c, i) => ({ x: Math.round(i * step), y: Math.round(h - (c.n / max) * h), n: c.n, at: c.at }));
}

/* ---------- Photos: same light each time ---------- */
// The light is judged relative to the person's own hair and the surroundings, not by how dark the picture is overall
// (2026-12-12, same approach as the skin check, docs/skin-tone-fairness-2026-12-11.md). A parting photo of black or
// dark brown hair is mostly dark pixels, so the old rule (mean brightness under 60) turned well-lit photos away.
// Now "too dark" means the picture has lost shadow detail, or even its lightest parts (scalp, skin, surroundings)
// are dim. The helpers are shared with skin (js/skin.js). The fix is signed off by QK (12 Dec 2026); the cut-offs are PROVISIONAL [J], set on synthetic pictures, to re-check on real photos.
export { photoLight };
/**
 * Advice on a new parting photo. now: the readings from photoLight() (or, for older callers, a mean brightness).
 * first: mean brightness of the first photo. Returns { ok, id: 'dark'|'bright'|'different'|null, text }.
 */
export function lightCheck(now, first = null) {
  const issue = exposureIssue(now), mean = typeof now === 'number' ? now : now?.mean ?? 0;
  if (issue === 'dark') return { ok: false, id: 'dark', text: 'Too dark to compare. Stand under the same light as last time and take it again.' };
  if (issue === 'bright') return { ok: false, id: 'bright', text: 'Too bright: the light is washing the parting out. Step away from the light and take it again.' };
  if (lightDiffers(mean, first)) return { ok: false, id: 'different', text: 'The light is different from your first photo, so they won\'t compare well. Use the same spot, time of day and parting.' };
  return { ok: true, id: null, text: first == null ? 'Good light. Use this same spot, time of day and parting next time.' : 'The light matches your first photo.' };
}

/** Copy text. True only when the phone says it did; a refusal or a phone with no clipboard is false (audit A03, 26 Dec 2026). */
export async function copyText(text, clip = globalThis.navigator?.clipboard) { try { await clip.writeText(text); return true; } catch { return false; } }

/** Which part of the hair a photo shows. Asked so two photos of the same place can be put side by side (audit A10). */
export const PHOTO_VIEWS = Object.freeze([['parting', 'Parting'], ['hairline', 'Hairline'], ['crown', 'Crown']]);
export const viewLabel = v => PHOTO_VIEWS.find(x => x[0] === v)?.[1] || 'View not recorded';

/* ---------- Their own patterns (js/beauty/patterns.js) ---------- */
/** Day of the cycle for a date, from logged period start dates (YYYY-MM-DD); null if none in the 40 days before. */
export function cycleDay(dateKey, starts = []) {
  const t = Date.parse(dateKey + 'T12:00'); let best = null;
  for (const s of starts) { const d = Math.round((t - Date.parse(s + 'T12:00')) / DAY); if (d >= 0 && d < 40 && (best == null || d < best)) best = d; }
  return best == null ? null : best + 1;
}
/**
 * Patterns between the weekly comb count and other parts of the app. Each is null until there is enough data.
 * src: { starts?: period start dates (only when she allowed it), foodWeeks?: { weekKey: true(low)|false },
 *        wellWeeks?: { weekKey: true(poor sleep or high stress)|false } }
 */
export function patterns(counts = [], src = {}) {
  const pts = counts.map(c => ({ at: c.at, value: c.n, wk: weekKey(c.at) }));
  const out = {};
  if (src.starts) out.cycle = PT.compare(pts, p => { const d = cycleDay(dayKey(p.at), src.starts); return d == null ? null : d <= 7; });
  if (src.foodWeeks) out.food = PT.compare(pts, p => { // shedding tends to follow a trigger by about 3 months: look 6–14 weeks back
    const back = [...Array(9)].map((_, i) => src.foodWeeks[weekKey(p.at - (6 + i) * WEEK)]).filter(v => v != null);
    return back.length < 4 ? null : back.some(Boolean);
  });
  if (src.wellWeeks) out.sleepStress = PT.compare(pts, p => src.wellWeeks[p.wk] ?? null);
  // 14 Dec 2026 5/5 work (hair): Body stress weeks (js/bodyload.js, when the app has it) and hot or high-UV weeks.
  if (src.stressWeeks) out.bodyStress = PT.compare(pts, p => { // like food: shedding follows a trigger by about 3 months
    const back = [...Array(9)].map((_, i) => src.stressWeeks[weekKey(p.at - (6 + i) * WEEK)]).filter(v => v != null);
    return back.length < 4 ? null : back.some(Boolean);
  });
  // False-discovery rule (js/beauty/patterns.js): a comparison is "clear" only when it passes Benjamini–Hochberg at
  // q = 0.05 over all PATTERN_KINDS comparisons the app can try, whether or not each had enough data. A comparison
  // that is not clear still shows its averages, but is worded as "no clear pattern".
  const got = Object.values(out).filter(Boolean);
  PT.fdr(got, PATTERN_KINDS.length);
  for (const r of got) { r.clear = !!r.pass && Math.abs(r.diff) >= PATTERN_MIN_DIFF; }
  return out;
}
export const PATTERN_KINDS = Object.freeze(['cycle', 'food', 'sleepStress', 'bodyStress']);
/** Smallest gap in average hairs per count worth calling a pattern. Our judgement [J]: under the comb count's own
 *  week-to-week wobble nothing is said. */
export const PATTERN_MIN_DIFF = 5;
export const PATTERN_MIN_WEEKS = PT.MIN_WEEKS;
export const PATTERN_NOTE = PT.NOTE;
