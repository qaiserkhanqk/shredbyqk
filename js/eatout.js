// Eating out and weekends. Most clients keep their plan on weekdays and lose it at the weekend: a dinner, a wedding,
// a meeting over food. Instead of calling that a failure, the app plans for it: on Friday evening it asks about the
// weekend; a planned meal out gets a calorie budget saved from the day's other meals, with protein kept.
// The day's calories and protein do not change. Only where they are eaten does.
// Also here: the evening check-in for people who eat most late at night. Pure, unit tested (tests/eatout.test.mjs).
const DAY = 864e5, pad = n => String(n).padStart(2, '0');
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], WD_UR = ['itwar', 'peer', 'mangal', 'budh', 'jumerat', 'juma', 'hafta'];
const KIND = [
  ['wedding', /\b(wedding|shaadi|shadi|valima|walima|mehndi|barat|baraat|nikah)\b/], ['dawat', /\b(dawat|daawat|invite|invited|family dinner|eid|iftar party|party|birthday|get[- ]together)\b/],
  ['buffet', /\b(buffet|brunch|all you can eat)\b/], ['bbq', /\b(bbq|barbecue|barbeque|grill)\b/],
  ['meeting', /\b(meeting|client|business|work (lunch|dinner)|conference)\b/], ['restaurant', /\b(restaurant|eat(ing)? out|going out|dinner out|lunch out|date|cafe|friends|bahar kha|bahir kha)\b/],
];
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, fourteen: 14 };
const MEAL = [['breakfast', /\b(breakfast|nashta|morning)\b/], ['lunch', /\b(lunch|brunch|afternoon|dopahar)\b/], ['dinner', /\b(dinner|night|tonight|evening|raat|sham|shaam|supper)\b/]];

/** "Dinner out on Saturday and a wedding on Sunday night" → [{ day, meal, kind }]. Empty when nothing is planned. */
export function parseEvents(text, now = Date.now()) {
  const t = String(text || '').toLowerCase(), today = new Date(now); today.setHours(12, 0, 0, 0);
  if (/\b(no plans?|nothing|staying (in|home)|free weekend|koi plan nahi|nahi hai)\b/.test(t)) return [];
  const out = [];
  for (const part of t.split(/,|;|\band\b|\baur\b|\bthen\b|\.(?=\s|$)/).map(s => s.trim()).filter(Boolean)) {
    const kind = KIND.find(([, re]) => re.test(part))?.[0], mealHit = MEAL.find(([, re]) => re.test(part))?.[0];
    if (!kind && !mealHit) continue;
    let d = null;
    const inN = part.match(/\bin (\d{1,2}|one|two|three|four|five|six|seven|ten|fourteen) days?\b|\b(\d{1,2}) (?:din|days?) (?:mein|baad|later)\b/);
    if (inN) d = Math.min(14, +(inN[1] || inN[2]) || NUMW[inN[1]] || 0);
    else if (/\b(day after tomorrow|parso|parson)\b/.test(part)) d = 2;
    else if (/\b(tonight|today|aaj)\b/.test(part)) d = 0; else if (/\b(tomorrow|kal)\b/.test(part)) d = 1;
    else { const i = WD.findIndex((w, k) => new RegExp(`\\b(${w}|${w.slice(0, 3)}|${WD_UR[k]})\\b`).test(part)); if (i >= 0) d = (i - today.getDay() + 7) % 7; }
    if (d == null) { if (!kind) continue; d = out.length ? Math.round((new Date(out[out.length - 1].day + 'T12:00') - today) / DAY) : (6 - today.getDay() + 7) % 7; } // no day said: the same day as the one before, else Saturday
    const meal = mealHit || (kind === 'buffet' ? 'lunch' : 'dinner');
    out.push({ day: dayKey(today.getTime() + d * DAY), meal, kind: kind || 'restaurant', said: part });
  }
  return out.filter((e, i, a) => a.findIndex(x => x.day === e.day && x.meal === e.meal) === i);
}

export const OUT_SHARE = Object.freeze({ dinner: 0.5, lunch: 0.5, breakfast: 0.4, big: 0.55 }); // of the day's calories; 'big' = wedding, buffet, dawat
const mealIndex = (split, meal) => { const i = split.findIndex(m => new RegExp(meal, 'i').test(m.name)); return i >= 0 ? i : meal === 'dinner' ? split.length - 1 : 0; };

/**
 * The day's shape when one meal is eaten out: that meal gets a bigger share of the calories, the others shrink, and
 * every meal keeps its usual protein. `split` = [{ name, share }], `T` = the day's { kcal, protein, carbs, fat }.
 * @returns [{ kcal, protein, carbs, fat, out? }] shares per meal (each column sums to 1)
 */
export function dayShape(split, event, T) {
  const i = mealIndex(split, event.meal), big = ['wedding', 'buffet', 'dawat'].includes(event.kind);
  const E = Math.max(split[i].share, big ? OUT_SHARE.big : OUT_SHARE[event.meal] || 0.5), rest = 1 - split[i].share, scale = (1 - E) / rest;
  const shape = split.map((m, k) => {
    if (k === i) return { kcal: E, protein: m.share, carbs: 0, fat: 0, out: event.kind };
    const kcal = m.share * scale;
    // Protein stays; it may take at most 60% of a light meal's calories.
    const protein = Math.min(m.share, kcal * T.kcal * 0.6 / 4 / T.protein);
    return { kcal, protein, carbs: 0, fat: 0 };
  });
  // Carbs and fat fill what is left of each meal's calories, in the day's own ratio; the meal out takes the remainder.
  const cf = T.carbs * 4 + T.fat * 9;
  let usedC = 0, usedF = 0;
  shape.forEach((s, k) => { if (k === i) return; const left = Math.max(0, s.kcal * T.kcal - s.protein * T.protein * 4), part = cf ? left / cf : 0; s.carbs = part; s.fat = part; usedC += part; usedF += part; });
  shape[i].carbs = Math.max(0, 1 - usedC); shape[i].fat = Math.max(0, 1 - usedF);
  shape[i].protein = Math.max(shape[i].protein, 1 - shape.reduce((a, s, k) => a + (k === i ? 0 : s.protein), 0));
  return shape;
}

/** What to tell them about the meal out: a budget and three plain rules. */
export function budget(T, shape) {
  const s = shape.find(x => x.out); if (!s) return null;
  const kcal = Math.round(s.kcal * T.kcal / 10) * 10, protein = Math.round(s.protein * T.protein / 5) * 5;
  const saved = Math.round((s.kcal - (1 / shape.length)) * T.kcal / 10) * 10;
  const tips = { wedding: 'Start with the grilled meat and salad, then one plate of what you came for. Skip the second dessert, not the first.', buffet: 'One round, protein first. Sit away from the buffet.',
    bbq: 'Tikka, boti and kebabs are your friends. Go easy on naan and sugary drinks.', dawat: 'Fill half the plate with meat and salad before the rice and naan.',
    meeting: 'Order grilled or tandoori with salad; water or diet drinks.', restaurant: 'Pick a grilled or tandoori main, share the starter, and choose dessert or a sugary drink, not both.' }[s.out] || '';
  return { kcal, protein, saved: Math.max(0, saved), tip: tips, kind: s.out };
}

/** Should the app ask about the weekend now? Friday from 5 pm to Saturday noon, once a week. */
export function weekendAskDue(now = Date.now(), askedWeek = '') {
  const d = new Date(now), wd = d.getDay(), h = d.getHours();
  const week = dayKey(now - ((wd + 2) % 7) * DAY); // the Friday this weekend belongs to
  return ((wd === 5 && h >= 17) || (wd === 6 && h < 12)) && askedWeek !== week ? week : null;
}
export const WEEKEND_ASK = 'Any plans this weekend: a dinner out, a wedding, a meeting over food? Tell me and I\'ll move your calories so you can enjoy it and stay on track.';

/**
 * Late-evening eating, from their own diary (last 14 days). "Late" = after 9 pm or before 4 am.
 * @returns { days, lateShare, overLateDays, pattern: bool, usualHour }
 */
export function nightPattern(log = [], targetKcal = 0, now = Date.now()) {
  const days = {};
  for (const e of log) { if (now - e.at > 14 * DAY || e.at > now) continue; const h = new Date(e.at).getHours(), late = h >= 21 || h < 4; const k = dayKey(h < 4 ? e.at - 5 * 36e5 : e.at); const d = (days[k] ||= { kcal: 0, late: 0, n: 0, hours: [] }); d.kcal += e.kcal || 0; d.n++; if (late) { d.late += e.kcal || 0; d.hours.push(h < 4 ? h + 24 : h); } }
  const full = Object.values(days).filter(d => d.n >= 2 && d.kcal > 0);
  if (full.length < 5) return { days: full.length, lateShare: null, overLateDays: 0, pattern: false, usualHour: null };
  const lateShare = full.reduce((a, d) => a + d.late / d.kcal, 0) / full.length;
  const overLate = full.filter(d => targetKcal && d.kcal > targetKcal * 1.1 && d.late >= d.kcal * 0.25).length;
  const hrs = full.flatMap(d => d.hours.length ? [Math.min(...d.hours)] : []).sort((a, b) => a - b);
  return { days: full.length, lateShare: Math.round(lateShare * 100) / 100, overLateDays: overLate, pattern: overLate >= 3 || lateShare >= 0.3, usualHour: hrs.length ? hrs[Math.floor(hrs.length / 2)] % 24 : null };
}
/** The evening check-in: only for people whose diary shows the pattern, an hour before their usual time, once a day. */
export function eveningCheckDue(p, now = Date.now(), lastDay = '') {
  if (!p?.pattern) return false;
  const h = new Date(now).getHours() + new Date(now).getMinutes() / 60, from = Math.max(19, (p.usualHour ?? 22) - 1);
  return h >= from && h < 24 && lastDay !== dayKey(now);
}
export const EVENING = Object.freeze({
  ask: 'Evenings are when your day usually goes over. How are you right now?',
  choices: [
    { id: 'hungry', label: 'Actually hungry', reply: 'Then eat. Your plan has an evening snack saved for this: have that, with a big glass of water first.' },
    { id: 'stressed', label: 'Stressed or low', reply: 'That is not hunger, and food will not fix it. Try 3 minutes of slow breathing first. If you still want to eat after, eat.', go: 'calm' },
    { id: 'bored', label: 'Bored or tired', reply: 'Tired feels like hungry. A cup of chai or water, brush your teeth, and get to bed. Tomorrow starts easier.' },
    { id: 'fine', label: 'I\'m fine', reply: 'Good. See you in the morning.' },
  ],
  support: 'If you often eat a lot very quickly, feel you can\'t stop, and feel bad afterwards, that is common and it is not a willpower problem. A doctor or therapist can help; it is worth telling one.',
});
