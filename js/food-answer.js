// Muhammad's written answers name foods ("eggs, chicken, daal, yoghurt"). This leaves out the ones this member must not be offered: allergies,
// foods refused, diet and health guards, from the one shared rule (js/food-names.js, QK 1 Jan 2027: enter once, used everywhere). "Not sure"
// and no answer yet are never "no allergies". The words of an answer are not changed: a food leaves its list, or its sentence goes. Pure.
import { may } from './food-names.js';
import { allergyOpen } from './allergy-ask.js';
const KINDS = Object.entries({
  egg: 'eggs?|anda|anday|ande|omelettes?', shellfish: 'shellfish|prawns?|shrimps?|jhinga', fish: 'fish|salmon|sardines?|mackerel|tuna|machh?li|sushi', dairy: 'milk|doodh|dahi|yogh?urt|lassi|raita|kefir|paneer|cheese|whey|dairy',
  peanut: 'peanuts?', nuts: 'nuts|meva|mewa|almonds?|walnuts?|badam|akhrot', gluten: 'roti|rotiyan|naan|paratha|bread|wheat|atte|atta|gandum|oats|barley|whole ?grains?', soy: 'soya?|tofu', sesame: 'sesame|tahini' /* not "til": it is also a mole on the skin */,
  chicken: 'chicken|murghi?', meat: 'meat|gosht|qeema|keema|tikka|boti|seekh|kebabs?|beef|mutton|kaleji',
}).map(([k, w]) => [k, new RegExp(`\\b(?:${w})\\b`, 'i')]);
/** The kinds of food a piece of text names. */
export const kindsIn = s => KINDS.filter(([, re]) => re.test(s)).map(([k]) => k);

/** Food lists, exactly as they stand in the answers. */
const LISTS = [
  'eggs, chicken, daal, yoghurt and a shake on busy days', 'Eggs, chicken, daal, yoghurt and a shake on busy days', 'eggs, chicken, daal, yoghurt, and a shake on busy days', 'ande, chicken, daal, dahi, aur busy din par shake', 'eggs, chicken, fish, daal, yoghurt', 'anday, chicken, machli, daal, dahi',
  'daal, chana, whole-wheat roti and fruit', 'daal, chana, atte ki roti aur phal', 'Daal, chana, whole-wheat roti, sabzi and fruit', 'Daal, chana, atte ki roti, sabzi aur phal', 'Daal, dahi, eggs and chicken', 'Daal, dahi, anday aur chicken', 'Daal, sabzi, fruit, nuts and herbs', 'Daal, sabzi, phal, meva aur herbs',
  'dahi, daal and sabzi', 'dahi, daal aur sabzi', 'daal, sabzi, fish and nuts', 'daal, sabzi, machli aur meva', 'eggs or dahi, roti or oats, and fruit', 'anday ya dahi, roti ya oats, aur phal', 'protein, roti ya oats aur pani', 'Nuts, seeds and oils', 'qeema, daal aur palak', 'qeema, daal ya cholay', 'qeema, daal ya palak', 'qeema, daal and palak', 'qeema, daal or cholay', 'qeema, daal or palak',
  'kaleji, palak gosht and daal with lemon', 'kaleji, palak gosht, nimbu wali daal', 'daal, chana and oats', 'daal, chana aur oats', 'Oats, daal and chana', 'Oats, daal aur chana', 'oils and nuts', 'oil aur nuts', 'milk, dahi, paneer', 'doodh, dahi, paneer', 'tikka, boti, seekh or anything tandoori', 'Tikka, boti, seekh ya koi bhi tandoori cheez',
  'grilled meat, fish, eggs or daal', 'grilled gosht, machli, anday ya daal', 'roti, rice, oats or a banana', 'roti, chawal, oats ya kela', 'vegetables, fruit, pulses, wholegrains and low-fat dairy', 'phal, daalein, whole grain aur kam chiknai wala doodh dahi', 'meat, lentils, eggs, nuts and seeds', 'gosht, daal, anday, meva aur beej',
  'palak gosht, qeema, cholay, daal and eggs', 'Palak gosht, qeema, cholay, daal aur anday', 'a bowl of dahi or Greek yoghurt, two boiled eggs, roasted chana, a glass of milk, leftover chicken, or paneer', 'dahi ya Greek yoghurt ka bowl, do uble anday, bhunay chanay, doodh ka glass, bacha hua chicken, ya paneer',
  'chicken, eggs, daal or yoghurt', 'chicken, anday, daal ya dahi', 'rice, roti or fruit', 'chawal, roti ya phal', 'roti, daal, chawal and chai', 'roti, daal, chawal aur chai', 'eggs, dahi, chicken, fish or daal', 'Oily fish, eggs and milk with added vitamin D', 'Tail wali machli, anday aur vitamin D wala doodh',
];
/** Parts of a sentence that go when that food is out, and what stands in their place. */
const PARTS = [
  ['fish', 'then add oily fish twice a week and easy cardio', 'then add easy cardio'], ['fish', 'hafte mein do baar tail wali machli aur halka cardio', 'halka cardio'],
  ['gluten', 'Pick roti over naan, share', 'Share'], ['gluten', 'Naan ki jagah roti, karahi', 'Karahi'], ['dairy', ' or lassi without sugar', ''], ['dairy', ' ya baghair cheeni lassi', ''],
  ['gluten', ', or white bread for whole wheat roti', ''], ['gluten', ', ya white bread ki jagah gandum ki roti', ''], ['dairy', ', so you do not have to cut out roti or dairy', ''], ['gluten', ', so you do not have to cut out roti or dairy', ''],
  ['dairy', ', is liye roti ya doodh chhorna zaroori nahi', ''], ['gluten', ', is liye roti ya doodh chhorna zaroori nahi', ''],
];
/** Answers that are ABOUT one food: without it there is nothing left to say, so it says why. */
const ABOUT = { 'nutrition:fish-per-week': 'fish', omega3: 'fish', 'supp.omega': 'fish', 'gut:dahi-fermented': 'dairy', whey: 'dairy', 'supp.whey': 'dairy' };
/** Nothing is being offered: a fact about logging, a food to leave out, breast milk, a deficiency that needs the doctor, or the member's own example. */
const KEEP = new Set(['nutrition:photo-estimates', 'nutrition:raw-or-cooked-meat', 'nutrition:chai-counts-as-water', 'nutrition:pregnancy-foods', 'ramadan:doctor-first', 'pregnancy:breastfeeding-no-cut', 'pregnancy:breastfeeding-food', 'pregnancy:calorie-cut', 'pregnancy:fasting', 'skin:retinol-pregnancy', 'skin.routine', 'skin.water', 'food.log', 'food.dietplan', 'voice.how', 'voice.fix', 'pk.accuracy', 'pk.oil', 'nutrition:hand-portions', 'pregnancy:food-safety', 'nutrition:lemon-on-daal']);
/** A sentence that says what to leave out, or only where a nutrient is found, stays. */
const NOT_OFFERED = /\bkeep kaleji, gurda\b|\bshellfish se parhez\b|\bwhich foods? to avoid\b|\bB12 (?:comes from|anday)\b|\bsurveys\b|\bstudies mein doodh\b/i;
const SAY = {
  en: { no: f => `You've told the app you leave out ${f}, so I won't suggest it.`, ask: 'Any food allergies? Tell the app in Nutrition first, then ask me again.', gone: 'The foods I usually suggest here are ones you leave out. Your meal ideas in Nutrition already fit you.' },
  roman: { no: f => `Aap ne app ko bataya hai ke aap ${f} nahi lete, is liye main yeh tajweez nahi karunga.`, ask: 'Koi food allergy hai? Pehle Nutrition mein app ko bata dein, phir mujh se dobara poochein.', gone: 'Yahan jo khane main aam taur par batata hoon, woh aap nahi lete. Nutrition mein meal ideas pehle se aap ke hisaab se hain.' },
};
const NAME = { en: { fish: 'fish', dairy: 'dairy' }, roman: { fish: 'machli', dairy: 'doodh aur dahi' } };
/** body: what he was about to say. entry: the answer's id. S: the member's data. Gives the same words without the foods they must not be offered. */
export function fitFoods(body, S, o = {}) {
  const s = String(body || ''), at = s.indexOf('\nSource: '); if (at < 0) return fit(s, S, o); // the research named at the end is not a food idea
  const said = fit(s.slice(0, at), S, o); return said === SAY.en.ask || said === SAY.roman.ask ? said : said + s.slice(at);
}
function fit(text, S, { entry = '', lang = 'en' } = {}) {
  const id = String(entry || ''), L = lang === 'en' ? 'en' : 'roman'; if (!text || !S || KEEP.has(id) || !kindsIn(text).length) return text;
  const ok = may(S), fine = s => kindsIn(s).every(ok), open = allergyOpen(S.food); if (fine(text)) return text;
  if (ABOUT[id] && !ok(ABOUT[id])) return open ? SAY[L].ask : SAY[L].no(NAME[L][ABOUT[id]]);
  let out = text, cut = 0;
  for (const [k, from, to] of PARTS) if (!ok(k)) out = out.replace(from, to);
  for (const list of LISTS) {
    if (!out.includes(list) || fine(list)) continue;
    const parts = list.split(/(?:,? (?:and|or|aur|ya) |, )(?!anything\b)/), join = (list.match(/ (?:and|or|aur|ya) (?!.* (?:and|or|aur|ya) )/) || [', '])[0], left = parts.filter(fine);
    let now = left.length < 2 ? left[0] || '' : `${left.slice(0, -1).join(', ')}${join}${left.at(-1)}`; if (/^[A-Z]/.test(list)) now = now.charAt(0).toUpperCase() + now.slice(1);
    out = out.replace(list, now || '\u0000');
  }
  out = out.replace('close to dawn: fruit.', 'close to dawn, and some fruit.').replace('aur pani lein: phal.', 'aur pani lein, aur phal.'); // one thing left is not a list
  const lines = out.split(/(?<=[.!?])(\s+)/), kept = [];
  for (let i = 0; i < lines.length; i += 2) { const s = lines[i], quoted = s.replace(/"[^"]*"/g, ' '); if (!s.includes('\u0000') && (fine(quoted) || NOT_OFFERED.test(s))) kept.push(s + (lines[i + 1] || '')); else if (s) cut++; }
  const said = kept.join('').trim(); if (!said || (cut && said.length < 60)) return open ? SAY[L].ask : said || SAY[L].gone;
  return said;
}
