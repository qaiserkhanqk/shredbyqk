// Food for a hard cycle day (audit fixes, 23 Dec 2026; audit 03 finding 4). Cravings, low energy, pain or heavy
// bleeding that she logged in Cycle or in the mood check-in now get a kind, practical food line on Food and Home.
// Rules of the wording (R3 research, "How to respond to a hard day"):
//   - it follows what she LOGGED today, never the calendar: no phase diets (the evidence for them is weak);
//   - never restriction, never weight or calorie talk, no "be careful", "slip", "earn" or "burn off";
//   - a day with cravings is never shown as "over target" (intake runs about 170 kcal a day higher before a period:
//     Tucker 2025, Nutr Rev, PMID 39008822);
//   - iron-rich foods on bleeding days are food advice only. Heavy bleeding with tiredness: suggest a blood count and
//     ferritin test with a doctor, never an iron dose;
//   - calorie-free mode, or an eating problem said to the app: the same kindness, with no portions and no numbers.
// What is supported: appetite rising before a period (PMID 39008822); iron needs are higher in women who menstruate
// (reference intake 18 mg against 8 mg, IOM 2001). [J] everything else here: the choice of foods, "a proper meal first",
// warm food and fluids on painful days. No trial shows a food or supplement settling cravings or period pain, so none
// is claimed.
// Reads the Cycle helper's hook when that module is present (js/cycle-care.js foodHook); without it, the mood
// check-in's own chips (S.moodLog[].x) still work. Pure: the hook result is passed in.
import { nameFoods } from './food-names.js';
import { refAllowed } from './dietplan.js';
import { DISH } from './nutrition.js';

const pad = n => String(n).padStart(2, '0');
const localDay = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/** What she logged today: { kinds: Set, holdDeficit, askBloodCount }. hook: cycle-care foodHook(S, now) or null. */
export function signals(S = {}, now = Date.now(), hook = null) {
  const e = (S.moodLog || []).find(x => x.day === localDay(now)) || {}, x = e.x || {}, kinds = new Set(hook?.kinds || []);
  if (+x.cravings >= 2) kinds.add('cravings');
  if (+x.cramps >= 2) kinds.add('pain');
  if (e.energy === 1 && S.profile?.sex === 'female') kinds.add('lowEnergy');
  return { kinds, holdDeficit: hook?.holdDeficit === true, askBloodCount: hook?.askBloodCount === true };
}
/** A day with cravings is never marked "over target". */
export const noOverFlag = (S, now = Date.now(), hook = null) => hook?.noRedFlag === true || signals(S, now, hook).kinds.has('cravings');

// Dishes offered by one tap (js/nutrition.js DISH ids). [J] choices: ordinary home food, nothing "special".
const IRON = ['qeema', 'palak_gosht', 'cholay', 'daal_masoor', 'lobia', 'rajma', 'palak_paneer', 'chana_chaat'];
const COMFORT = ['daal_chawal', 'khichdi', 'chicken_soup', 'yakhni', 'dahi', 'banana', 'dates', 'oatmeal'];
const TEXT = Object.freeze({
  cravings: { plain: 'Appetite often rises before a period. Eating a bit more this week is normal.', tip: 'Have a proper meal with protein and carbohydrate first, then what you fancy, in a normal portion. Nothing needs making up for.' },
  lowEnergy: { plain: 'Low energy today. Regular meals help more than pushing through on tea.', tip: 'Eat at your usual times and include some carbohydrate with each meal: roti, rice, fruit or dahi.' },
  pain: { plain: 'A painful day. Warm, easy food and enough to drink are a good choice.', tip: 'Soup, daal chawal or khichdi, and warm drinks. Eat when you can; small meals are fine.' },
  heavy: { plain: 'On heavier days, iron-rich food is a good choice.', tip: 'Qeema, palak gosht, cholay, daal or lobia, with lemon or fruit at the same meal. Keep tea and coffee an hour away from that meal.' },
});
export const BLOOD_LINE = 'Heavy bleeding with tiredness is worth a blood count and a ferritin test. Ask a doctor about both. The app never suggests an iron dose.';
export const SAFE_LINE = 'Eat regular meals today, and be kind to yourself about food. If food feels hard right now, tell QK in Chat: he will help.';
/**
 * The card for today, or null on an ordinary day.
 * o: { now, hook, female (cycle food lines are for women; anyone gets the cravings line), bleeding (period logged today),
 *      safe (calorie-free mode or an eating problem said to the app), rules (her food rules, guards applied), prefer(ref) → number }
 * @returns null | { id, title, lines: string[], foods: [{ id, name }], blood: string|null, noOverFlag: boolean, why }
 */
export function card(S = {}, o = {}) {
  const now = o.now ?? Date.now(), sig = signals(S, now, o.hook || null), k = new Set(sig.kinds);
  if (o.bleeding) k.add('bleeding');
  if (!k.size && !sig.askBloodCount) return null;
  const order = ['cravings', 'pain', 'lowEnergy', 'heavy'], main = order.find(x => k.has(x)) || (k.has('bleeding') ? 'heavy' : null);
  const lines = [];
  if (main) lines.push(TEXT[main].plain);
  if (o.safe) lines.push(SAFE_LINE);
  else if (main) lines.push(main === 'lowEnergy' ? TEXT[main].tip.replace(/: .*$/, `: ${nameFoods(S, [['roti', 'gluten'], ['rice'], ['fruit'], ['dahi', 'dairy']])}.`) : TEXT[main].tip);
  if (!o.safe && main !== 'heavy' && (k.has('heavy') || k.has('bleeding'))) lines.push('While you are bleeding, iron-rich food is a good choice: qeema, cholay, daal or palak, with lemon or fruit.');
  const pool = o.safe ? [] : [...(k.has('heavy') || k.has('bleeding') ? IRON : []), ...(main === 'pain' || main === 'lowEnergy' || main === 'cravings' ? COMFORT : [])];
  const ok = [...new Set(pool)].filter(id => DISH[id] && refAllowed({ t: 'dish', id }, o.rules || {}));
  const pref = o.prefer || (() => 0);
  const foods = ok.map((id, i) => ({ id, i, s: pref({ t: 'dish', id }) })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, 4).map(f => ({ id: f.id, name: DISH[f.id].name }));
  return { id: `cyclefood.${main || 'blood'}`, title: main === 'cravings' ? 'Cravings today' : main === 'pain' ? 'A painful day' : main === 'lowEnergy' ? 'Low energy today' : 'Food for today',
    lines, foods, blood: sig.askBloodCount ? BLOOD_LINE : null, noOverFlag: k.has('cravings'),
    why: 'This follows what you logged today, not the calendar.' };
}
/** One short line for Home, or null. */
export function homeLine(S = {}, o = {}) {
  const c = card(S, o); if (!c) return null;
  return { id: c.id, text: c.lines[0] || c.blood, more: 'Food ideas are on the Food screen.' };
}
