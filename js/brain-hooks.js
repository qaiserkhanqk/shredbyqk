// What today's brain decision means for each screen (23 Dec 2026 audit, fixes-mind-cycle.md §7).
// Thirteen of the brain's settings were only sentences: "No hard intervals today", "Eat enough today", "Aim for bed 30
// minutes earlier". They sat under the heading "Today's plan was adjusted", but no screen read them, so nothing in the
// plan had changed. Two fixes:
//   1. Home now tells a plan change from a tip (js/brain-today-ui.js): only a setting that moves weight or sets is
//      listed as a change; the rest are listed as "Worth doing today".
//   2. This file turns the decision into flags the owning screen can read (js/brain-today-ui.js hooks()), so
//      Training, Food and Sleep can act on them. Pure: reads a decideToday() result, nothing else.
import { SETTINGS } from './brain-rules.js';

/** True when the setting moves weight or sets today. Everything else is advice. */
export const actsOnPlan = (setting, value) => { const s = SETTINGS[setting]?.[value]; return !!(s && (s.load || s.setDelta)); };

/** Which screen owns each advice-only setting, and the flag it reads. */
export const OWNER = Object.freeze({
  'session.no-hiit': { screen: 'training', flag: 'noHardIntervals' },
  'session.indoor-or-early': { screen: 'training', flag: 'indoorOrEarly' },
  'session.earlier-shorter': { screen: 'training', flag: 'earlierShorter' },
  'session.after-iftar': { screen: 'training', flag: 'afterIftar' },
  'food.eat-enough': { screen: 'food', flag: 'eatEnough' },
  'food.iron': { screen: 'food', flag: 'ironFoods' },
  'food.protein': { screen: 'food', flag: 'proteinSnack' },
  'food.vitamin-d': { screen: 'food', flag: 'vitaminDFoods' },
  'food.b12': { screen: 'food', flag: 'b12Foods' },
  'food.suhoor-iftar': { screen: 'food', flag: 'suhoorIftar' },
  'food.portion': { screen: 'food', flag: 'portion' },
  'food.less-sweet': { screen: 'food', flag: 'lessSweet' },
  'recovery.sleep-early': { screen: 'sleep', flag: 'bedEarlier' },
  'recovery.fluids': { screen: 'food', flag: 'fluids' },
});

/**
 * @param d decideToday() result (or null)
 * @returns { training: {…flags}, food: {…flags}, sleep: {…flags}, tips: [{ key, text, rule }] }  every flag false when
 *          nothing fired. A change the member undid is not a flag. `eatEnough` means: do not lower today's food target.
 */
export function todayHooks(d) {
  const out = { training: {}, food: {}, sleep: {}, tips: [] };
  for (const o of Object.values(OWNER)) out[o.screen][o.flag] = false;
  for (const c of d?.changes || []) {
    if (c.undone) continue;
    const key = `${c.setting}.${c.value}`, o = OWNER[key];
    if (!o) continue;
    out[o.screen][o.flag] = true;
    out.tips.push({ key, text: c.text, rule: c.rule });
  }
  // 25 Dec 2026 (twin brief 14): while a low-energy concern is open (trusted figure, or a log too thin to say), Food
  // shows no calorie pressure: no "over" mark and no portion tip. Read from the fired rules, so it also holds on an
  // "unsure" day, which changes no setting.
  out.food.noCaloriePressure = (d?.fired || []).some(id => id === 'safety.low-energy' || id === 'safety.energy-unsure');
  return out;
}
