// Muhammad on the phone: everyday requests answered straight away from what the app already knows, with no server.
//   "add 2 roti and chicken karahi"   → logs it (js/food.js chatLogMeal) and says what's left today
//   "show me my workout"              → today's session, exercise by exercise, with a Start button
//   "what do I need to eat"           → calories and protein left, and the diet plan's next meal
//   "what's for today"                → workout, food and mind for today in one message
//   "how am I doing" / "what am I doing wrong" → up to three plain corrections from their own data
// Anything else (and anything about pain, medicine or payments, js/chatbot.js needsQK) goes to Muhammad/QK as before.
// Pure: the app passes in a context object; tested by tests/assist.test.mjs.

const has = (re, t) => re.test(t);
const LOG = /^\s*(please\s+)?(add|log|track|i\s+(just\s+)?(ate|had)|i'?ve\s+(eaten|had)|ate|had|maine|mainay|main\s+ne)\b/i;
const FOOD = /\b(what (do|should|can) i (need to )?eat|what('?s| is) for (breakfast|lunch|dinner|iftar|sehri|suhoor)|how (many|much) (calories|kcal|protein)|calories (left|remaining)|protein (left|remaining)|diet plan|my diet|what to eat|kya khaun|kya khana|kya khaana)\b/i;
const WORKOUT = /\b((show|give|tell)( me)? (my |today'?s |the )?(workout|training|exercises|session)|what('?s| is) (my |today'?s )?(workout|session|training)|today'?s (workout|session|training)|aaj ki? (workout|exercise))\b/i;
const TODAY = /\b(what('?s| is) for today|what do i (need to )?do today|what do i need for today|my plan for today|plan for today|what'?s (my|the) plan|aaj kya (karna|hai)|aaj ka plan)\b/i;
const CHECK = /\b(how am i doing|am i on track|what am i doing wrong|where am i going wrong|kaisa chal raha|theek ja raha)\b/i;

/** The request a message makes, or null. */
export function assistIntent(text) {
  const t = String(text || '').trim(); if (!t || t.length > 200) return null;
  if (has(LOG, t) && t.replace(LOG, '').trim().length > 1) return 'log-food';
  if (has(WORKOUT, t)) return 'workout';
  if (has(FOOD, t)) return 'food';
  if (has(TODAY, t)) return 'today';
  if (has(CHECK, t)) return 'check';
  return null;
}
/** The meal words after "add / I ate / maine". */
export const mealText = text => String(text || '').trim().replace(LOG, '').replace(/^\s*(a|an|some|the)\s+/i, '').replace(/\s+(today|for (breakfast|lunch|dinner))\s*$/i, '').trim();

const n = x => Math.round(x).toLocaleString('en-GB');
function foodLine(f) {
  if (!f?.target) return 'Add your height, weight and age in Food > Your targets and I\'ll tell you exactly how much to eat.';
  const kl = f.target.kcal - f.eaten.kcal, pl = f.target.protein - f.eaten.protein;
  const left = kl >= 0 ? `${n(kl)} kcal left today` : `${n(-kl)} kcal over today's target`;
  return `${left}, and ${pl > 0 ? `${n(pl)} g protein still to go` : 'your protein is done for today'}.`;
}
function planLine(f) {
  if (!f?.planMeal) return '';
  return ` For ${f.planMeal.name.toLowerCase()}, your plan says: ${f.planMeal.items.slice(0, 5).join(', ')}.`;
}

/**
 * Things going wrong, in plain words, most important first (at most three).
 * @param {object} c context: { now: Date, week: {done, goal}, food: chatFoodToday(), daysSinceWeighIn, rehab: {due, name}|null }
 */
export function corrections(c) {
  const out = [], hour = (c.now || new Date()).getHours(), f = c.food;
  if (c.rehab?.due) out.push(`Do your ${c.rehab.name.toLowerCase()} check-in first. It tells QK if yesterday's load was right before you do more.`);
  if (c.week && c.week.goal && c.week.done < c.week.goal) {
    const day = ((c.now || new Date()).getDay() + 6) % 7, expected = Math.floor(c.week.goal * (day + 1) / 7);
    if (c.week.done < expected) out.push(`You've done ${c.week.done} of ${c.week.goal} sessions this week and you're behind. Today's session gets you back on track.`);
  }
  if (f?.target) {
    if (f.eaten.kcal > f.target.kcal * 1.1) out.push(`You're ${n(f.eaten.kcal - f.target.kcal)} kcal over today. No need to make up for it: just keep tomorrow on target.`);
    if (hour >= 17 && f.eaten.count && f.eaten.protein < f.target.protein * 0.6) out.push(`Protein is low: ${n(f.eaten.protein)} of ${n(f.target.protein)} g. Add a protein-heavy dinner (chicken, eggs, daal, yoghurt).`);
    if (hour >= 20 && !f.eaten.count) out.push('Nothing logged today. Tell me what you ate, like "add 2 roti and daal", and I\'ll log it.');
  }
  if (c.daysSinceWeighIn != null && c.daysSinceWeighIn > 14) out.push(`No weigh-in for ${c.daysSinceWeighIn} days. Weigh yourself tomorrow morning so QK can keep your food targets right.`);
  return out.slice(0, 3);
}

/**
 * The reply for an intent.
 * @param {string} intent from assistIntent
 * @param {object} c context: { workout: {name, items, minutes, planned, done, rest}|null, food, logged, week, now, rehab, mind }
 * @returns {{reply: string, go?: string, label?: string}}
 */
export function answer(intent, c) {
  const w = c.workout, f = c.food;
  if (intent === 'log-food') {
    const L = c.logged;
    if (!L || !L.logged.length) return { reply: `I couldn't find ${L?.unknown?.length ? `"${L.unknown.join('", "')}"` : 'that'} in the food list. Try the dish name the way you'd say it, like "2 roti and chicken karahi", or search it in Food.`, go: 'food', label: 'Food' };
    const miss = L.unknown?.length ? ` I couldn't find "${L.unknown.join('", "')}", so add that in Food.` : '';
    return { reply: `Logged: ${L.logged.join(', ')}. About ${n(L.kcal)} kcal and ${n(L.protein)} g protein.${miss} ${foodLine(f)}`, go: 'food', label: 'Food' };
  }
  if (intent === 'workout') {
    if (!w) return { reply: 'You don\'t have a program yet. Tap Train and pick one, or tell me your goal.', go: 'train', label: 'Train' };
    if (w.done) return { reply: `You've already trained today: ${w.name}. Rest and eat well; your next session is ${w.nextDay || 'on your next training day'}.`, go: 'progress', label: 'your progress' };
    const list = w.items.slice(0, 8).map((x, i) => `${i + 1}. ${x}`).join('\n');
    return { reply: `${w.rest ? 'Today is a rest day, but here\'s your next session if you want it' : 'Today'}: ${w.name}, about ${w.minutes} minutes.\n${list}\nQK checks your form on camera.`, go: 'train', label: 'Train' };
  }
  if (intent === 'food') return { reply: `${foodLine(f)}${planLine(f)}`, go: 'food', label: 'Food' };
  if (intent === 'today') {
    const t = [
      w ? (w.done ? `Training: done (${w.name}). Well done.` : w.rest ? 'Training: rest day. A walk is plenty.' : `Training: ${w.name}, about ${w.minutes} minutes.`) : 'Training: pick a program on the Train tab.',
      `Food: ${foodLine(f)}`,
      `Mind: ${c.mind || 'three minutes of calm breathing.'}`,
    ];
    const fix = corrections(c);
    return { reply: t.join('\n') + (fix.length ? `\nOne thing to fix: ${fix[0]}` : ''), go: 'today', label: 'Today' };
  }
  if (intent === 'check') {
    const fix = corrections(c);
    return fix.length ? { reply: `Here's what to fix:\n${fix.map((x, i) => `${i + 1}. ${x}`).join('\n')}`, go: 'today', label: 'Today' }
      : { reply: 'You\'re on track: sessions, food and check-ins all look right. Keep going.', go: 'progress', label: 'your progress' };
  }
  return { reply: '' };
}

/* ---------- Coach and mentor: small wins, and how they're sleeping and feeling ---------- */
// Muhammad notices on his own and says each thing once (the key is remembered in S.assistSaid).
// c: { goal, weights: [{at, kg}], week: {done, goal, key}, sessionsTotal, proteinStreak, checkins: [{at, sleep, energy, level}], feel: [{at, feel}], now }
const LOSE = ['lose', 'recomp'], GAIN = ['muscle', 'powerbuild', 'strength', 'mass', 'physique', 'glutes', 'homeDb'];
const kg1 = x => (Math.round(Math.abs(x) * 10) / 10).toString();
export const SESSION_MILESTONES = [1, 5, 10, 25, 50, 100, 200];
/** New things to say, each with a key so it's only said once. */
export function coachNotes(c, said = new Set()) {
  const out = [], push = (key, text, kind) => { if (!said.has(key)) out.push({ key, text, kind }); };
  const w = (c.weights || []).filter(x => x.kg > 0).sort((a, b) => a.at - b.at);
  if (w.length >= 2) {
    const first = w[0].kg, last = w[w.length - 1].kg, d = last - first;
    const dir = LOSE.includes(c.goal) ? -1 : GAIN.includes(c.goal) ? 1 : 0;
    if (dir && d * dir >= 1) { const step = Math.floor(Math.abs(d)); push(`w-${dir < 0 ? 'down' : 'up'}-${step}`, `${dir < 0 ? 'Down' : 'Up'} ${kg1(d)} kg since you started. That's real progress. Well done!`, 'win'); }
  }
  if (c.sessionsTotal && SESSION_MILESTONES.includes(c.sessionsTotal)) push(`s-${c.sessionsTotal}`, c.sessionsTotal === 1 ? 'First session done! The hardest one is behind you.' : `${c.sessionsTotal} sessions done. Consistency like this is what changes bodies.`, 'win');
  if (c.week?.goal && c.week.done >= c.week.goal) push(`week-${c.week.key}`, `All ${c.week.goal} sessions done this week. Perfect week!`, 'win');
  if (c.proteinStreak >= 3) push(`protein-${c.proteinStreak >= 7 ? 7 : 3}-${c.week?.key || ''}`, `Protein target hit ${c.proteinStreak} days in a row. Your muscles are thanking you.`, 'win');
  // How they're doing: the last 3 morning check-ins.
  const now = (c.now || new Date()).getTime(), recent = (c.checkins || []).filter(x => now - x.at < 3.5 * 864e5);
  const badSleep = recent.filter(x => x.sleep === 'bad').length, lowEnergy = recent.filter(x => x.energy === 'low' || x.level === 'rest').length;
  const rough = (c.feel || []).filter(x => now - x.at < 3.5 * 864e5 && /rough/i.test(x.feel || '')).length;
  const day = new Date(now).toDateString();
  if (badSleep >= 2) push(`sleep-${day}`, `You've slept badly ${badSleep} of the last ${recent.length} nights. Tonight: screens off 30 minutes before bed, same bedtime, and 3 minutes of slow breathing in bed. Today's session is lighter, and that's the right call.`, 'care');
  else if (lowEnergy + rough >= 2) push(`energy-${day}`, 'You\'ve been feeling run down for a few days. Go lighter today, eat a proper meal with protein, and get to bed early. Rest is part of the plan, not a step back.', 'care');
  return out;
}
