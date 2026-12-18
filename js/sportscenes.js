// The sport directory: for each sport, the real situations an athlete meets, and what changes for training, food,
// fluid and salts in each. Evidence and its limits: docs/research/sport-directory-2026-11-30.md.
// Shared numbers come from the ACSM/AND/DC 2016 joint position (PMID 26891166). Sport-specific rows are used only
// where a study exists; where none was found (for example sweat rates in cricket, padel and combat sports) the app
// says so and uses the general rule. Under-18s get no deficit, caffeine, supplement or fasted-training advice.
// Pure, unit tested (tests/sportscenes.test.mjs).
import { electrolytes, sessionFluid, SPORT_SWEAT, HEAT_EMERGENCY, heatAdvice } from './hydration.js';

export const SPORTS = Object.freeze([
  { id: 'cricket', name: 'Cricket', programmes: true }, { id: 'football', name: 'Football', programmes: true }, { id: 'hockey', name: 'Hockey', programmes: true },
  { id: 'mma', name: 'MMA', programmes: true, combat: true }, { id: 'boxing', name: 'Boxing', programmes: true, combat: true }, { id: 'padel', name: 'Padel', programmes: true },
  { id: 'tennis', name: 'Tennis', programmes: true }, { id: 'squash', name: 'Squash', programmes: true },
  { id: 'running', name: 'Running' }, { id: 'swimming', name: 'Swimming' }, { id: 'bjj', name: 'Brazilian jiu-jitsu', programmes: true, combat: true }, { id: 'wrestling', name: 'Wrestling', programmes: true, combat: true }, { id: 'taekwondo', name: 'Taekwondo', programmes: true, combat: true }, { id: 'muayThai', name: 'Muay Thai', programmes: true, combat: true }, { id: 'basketball', name: 'Basketball' }, { id: 'volleyball', name: 'Volleyball' },
]);
export const SITUATIONS = Object.freeze([
  { id: 'match', label: 'Match or competition day' }, { id: 'heat', label: 'Training or playing in the heat' }, { id: 'congested', label: 'Several matches in a few days' },
  { id: 'twoaday', label: 'Two sessions in one day' }, { id: 'ramadan', label: 'Fasting in Ramadan' }, { id: 'travel', label: 'Travelling to play' }, { id: 'taper', label: 'Peaking for a big event' },
  { id: 'bowling', label: 'Fast-bowling workload', only: ['cricket'] }, { id: 'weightcut', label: 'Making weight', combat: true },
]);
export const situationsFor = sportId => { const s = SPORTS.find(x => x.id === sportId); return SITUATIONS.filter(x => (!x.only || x.only.includes(sportId)) && (!x.combat || s?.combat)); };

const g = (kg, lo, hi) => `${Math.round(kg * lo / 5) * 5}–${Math.round(kg * hi / 5) * 5} g`;
const DEMANDS = {
  cricket: 'Fast bowlers cover about 22 km a day in multi-day matches, more than any other role.', football: 'Players lose about 2 litres of sweat in 90 minutes and usually replace under half.',
  hockey: 'About 5 km a match with rolling substitutions; sweat loss of 1.2–1.8 litres an hour in heat.', squash: 'Around 92% of maximum heart rate with the ball in play 70% of the time.',
  padel: 'Moderate intensity (70–80% of maximum heart rate). The elbow is the most commonly injured site.', tennis: 'Long stop-start matches; carbohydrate and fluid at changeovers.',
};

/** Junior fast-bowling limits: the stricter of Cricket Australia 2026 and the ECB directive for each age. */
export function bowlingLimits(age) {
  const a = +age; if (!(a > 0) || a >= 19) return null;
  const ca = a < 11 ? [2, 4] : a < 13 ? [4, 8] : a < 15 ? [5, 12] : a < 17 ? [5, 16] : [6, 18];
  const ecb = a <= 13 ? [5, 10] : a <= 15 ? [6, 12] : [7, 18];
  const spell = Math.min(ca[0], ecb[0]), day = Math.min(ca[1], ecb[1]);
  return { spell, day, week: a < 17 ? 'One bowling day, then a rest day. At most 3 bowling days a week.' : 'At most 2 bowling days in a row and 4 a week.',
    text: `Age ${a}: at most ${spell} overs a spell and ${day} overs in a day. ${a < 17 ? 'One bowling day, then a rest day; at most 3 bowling days a week.' : 'At most 2 bowling days in a row and 4 a week.'} One light week every 4–6 weeks. Lower-back pain when bowling: stop and see a sports doctor or physio.` };
}
/** Adult fast-bowling load flags from the week's balls, the 4-week average and days since the last bowling day. */
export function bowlingLoad({ weekBalls, avg4 = null, daysSince = null, matchOvers = null } = {}) {
  const flags = [];
  if (avg4 > 0 && weekBalls > 2 * avg4) flags.push(`This week (${weekBalls} balls) is more than double your 4-week average (${Math.round(avg4)}). Weeks like that carried about 3 times the injury risk in one study. Spread the load.`);
  if (weekBalls != null && weekBalls > 188) flags.push('Over about 190 balls a week sat above the lowest-risk range (123–188) in first-class bowlers.');
  if (weekBalls != null && weekBalls > 0 && weekBalls < 123 && !(avg4 > 0 && weekBalls > 2 * avg4)) flags.push('Under about 120 balls a week was also linked with more injuries: too little bowling leaves you unprepared. Build up steadily.');
  if (daysSince != null && daysSince < 2) flags.push('Less than 2 days since you last bowled. 3 to 4 days between bowling sessions had the lowest risk.');
  if (daysSince != null && daysSince >= 5) flags.push('5 or more days since you last bowled. Long gaps also raised risk; ease back in.');
  if (matchOvers != null && matchOvers > 50) flags.push('More than 50 overs in a match raised injury risk for the next 3 to 4 weeks. Keep the next weeks lighter.');
  return { flags, ok: !flags.length, text: flags.length ? flags.join(' ') : 'Your bowling load is in the range with the lowest injury risk. Keep the weeks steady.' };
}

/**
 * What to do in this situation.
 * @param o { sport, situation, kg, age, female, mins, hot, format, flags }
 * @returns { title, demands, rows: [{ area, text }], warnings: [text], unknown: [text] }
 */
export function advise(o) {
  const sport = SPORTS.find(s => s.id === o.sport), sit = SITUATIONS.find(s => s.id === o.situation); if (!sport || !sit) return null;
  const kg = +o.kg || null, minor = o.age != null && +o.age < 18, mins = +o.mins || 90, hot = !!o.hot || o.situation === 'heat';
  const rows = [], warnings = [], unknown = [], add = (area, text) => text && rows.push({ area, text });
  const fl = kg ? sessionFluid({ kg, mins, hot }) : null, salts = electrolytes({ mins, hot, sweatLph: SPORT_SWEAT[sport.id], flags: o.flags || {} });
  const fluidLine = fl ? `${fl.before.ml[0]}–${fl.before.ml[1]} ml in the 2–4 hours before. During, sip to thirst and keep weight loss under ${fl.limitKg} kg. After, 1.25–1.5 litres for each kg lost.` : 'Drink 5–10 ml per kg in the 2–4 hours before; keep weight loss under 2% during; replace 1.25–1.5 litres per kg lost.';
  if (SPORT_SWEAT[sport.id] == null) unknown.push(`No study has measured sweat loss in ${sport.name.toLowerCase()}. Weigh yourself before and after a session to find your own.`);
  const pre = kg ? `${g(kg, 1, 4)} of carbohydrate in the 1–4 hours before (more the earlier you eat). Keep that meal low in fat and fibre.` : '1–4 g of carbohydrate per kg in the 1–4 hours before.';
  const during = mins < 45 ? 'Nothing needed during.' : mins <= 75 ? 'A few sips of a sports drink is enough.' : mins <= 150 ? '30–60 g of carbohydrate an hour (dates, banana, sports drink).' : 'Up to 90 g of carbohydrate an hour for efforts over 2.5 hours.';
  const prot = kg ? `${g(kg, 0.25, 0.3)} of protein after, and at each main meal.` : '0.25–0.3 g of protein per kg after, and at each main meal.';

  if (sit.id === 'match') {
    if (sport.id === 'cricket') { const f = o.format || 't20'; add('Training', f === 'multi' ? 'Bowlers: no extra running between days.' : 'Bowlers: no heavy lifting the day before.'); add('Carbohydrate', `${pre} ${f === 'odi' ? 'A real meal at the innings break.' : f === 'multi' ? `Playing days need ${kg ? g(kg, 6, 10) : '6–10 g per kg'} over the day; the evening meal is the main refuel.` : '30–60 g an hour while you are batting or bowling.'}`); }
    else { add('Training', 'Light session or rest the day before. Nothing new on the day.'); add('Carbohydrate', `${pre} ${during}`); }
    add('Protein', prot); add('Fluid', fluidLine); add('Salts', salts.text);
  } else if (sit.id === 'heat') {
    heatAdvice({ acclimatised: !!o.acclimatised }).forEach(t => add('Training', t)); add('Fluid', fluidLine); add('Salts', salts.text);
    warnings.push(`Confused, staggering, collapsed or acting strangely in the heat: ${HEAT_EMERGENCY}`);
  } else if (sit.id === 'congested') {
    add('Training', 'Cut gym volume, keep a little intensity. No new exercises this week.');
    add('Carbohydrate', kg ? `Next match the next day: hit the day's total, starting with ${g(kg, 1, 1.2)} in the first hour after. Next match within 8 hours: ${g(kg, 1, 1.2)} an hour for the first 4 hours.` : 'Start refuelling in the first hour after each match.');
    add('Protein', kg ? `${Math.round(kg * 0.3 / 5) * 5} g soon after, then the same at each of 4–5 meals.` : '0.3 g per kg soon after and at each meal.'); add('Fluid', 'Replace 1.25–1.5 litres per kg lost, with salted food. Check your morning weight each day.');
    add('Sleep', '7–9 hours is the starting point; a nap helps on match days.');
    if (sport.id === 'football') warnings.push('Two matches a week carried about six times the injury rate of one in a professional squad. Rotate where you can.');
  } else if (sit.id === 'twoaday') {
    add('Carbohydrate', kg ? `Between sessions under 8 hours apart: ${g(kg, 1, 1.2)} an hour until the second, with protein. Otherwise the day's total is what matters.` : 'Refuel straight after the first session.'); add('Protein', prot); add('Fluid', 'Replace what you lost before the second session: 1.25–1.5 litres per kg.');
    if (sport.id === 'squash') warnings.push('In one study squash players training twice in a day did not rehydrate in time for the second session. Weigh in before both.');
  } else if (sit.id === 'ramadan') {
    add('Training', 'Hard sessions after iftar, or in the last hour before it so food follows at once. Keep any daytime fasted session easy and short. No sprint or maximal power tests late in the fast.');
    add('Training', 'Keep the week\'s total load steady or a little lower, and watch for overuse niggles.');
    add('Food', kg ? `Suhoor: carbohydrate, ${g(kg, 0.25, 0.3)} of protein, and fluid. Iftar: carbohydrate first, then a full meal after training.` : 'Suhoor: carbohydrate, protein and fluid. Iftar: carbohydrate first, then a full meal after training.');
    add('Fluid', 'Spread drinks between iftar and suhoor with salted food; replace 1.25–1.5 litres per kg lost after an evening session. Check your weight each morning.'); add('Sleep', 'Sleep gets shorter in Ramadan. Plan a daytime nap and one fixed block of sleep after the night meal.');
    unknown.push('No trial gives a set amount to drink between iftar and suhoor; the figures above are the general rules.'); warnings.push('Fasting with outdoor training in summer heat is the highest-risk combination. Move sessions indoors or after sunset.');
  } else if (sit.id === 'travel') {
    add('Body clock', 'Allow about half a day per time zone travelling west and a full day per zone travelling east. UAE to Pakistan is one zone: no adjustment needed.'); add('Fluid', 'Drink on the flight, go easy on caffeine late in the day at the destination.'); add('Training', 'Light session on arrival day; first hard session once you have slept a full night.');
  } else if (sit.id === 'taper') {
    add('Training', 'About 2 weeks out, cut the amount of training by 40–60% step by step. Keep the intensity and how often you train.');
    add('Carbohydrate', kg ? `Eat to the lower volume until the last 1–2 days, then fuel up: ${g(kg, 7, 12)} in the last 24 hours for events under 90 minutes.` : 'Fuel up in the last 24–48 hours.'); add('Sleep', 'Bank sleep this week.');
  } else if (sit.id === 'bowling') {
    const lim = bowlingLimits(o.age);
    if (lim) add('Workload', lim.text); else add('Workload', bowlingLoad({ weekBalls: o.weekBalls, avg4: o.avg4, daysSince: o.daysSince, matchOvers: o.matchOvers }).text + ' Lowest risk in first-class bowlers: 123–188 balls a week, 3–4 days between bowling sessions.');
    if (minor) warnings.push('About one in three teenage fast bowlers gets a lower-back bone stress injury at some point. Back pain when bowling means stop and get it checked.');
  } else if (sit.id === 'weightcut') {
    add('Plan', 'Tell Muhammad your fight date, weight class and whether you weigh in the day before or on the day. The fight-camp planner sets the slow part and the fight-week part.');
  }
  if (minor) { warnings.push('Under 18: eat for growth and training. No weight cutting, no caffeine or energy drinks, no supplements.'); }
  if (o.female && ['congested', 'taper', 'match', 'weightcut'].includes(sit.id)) warnings.push('Missed or irregular periods, repeated stress injuries or falling performance with rising tiredness mean you are under-eating for your training. Stop any calorie deficit and see a doctor or sports dietitian.');
  return { title: `${sport.name}: ${sit.label.toLowerCase()}`, demands: DEMANDS[sport.id] || null, rows, warnings, unknown, programmes: !!sport.programmes };
}

/** Which situation a chat message is about, or null. */
export function situationIn(text) {
  const t = String(text || '').toLowerCase();
  if (/\b(ramadan|ramzan|roza|rozay|fasting)\b/.test(t)) return 'ramadan';
  if (/\b(two|2|double) (sessions?|matches|games) (today|in a day|a day)|twice (today|a day)\b/.test(t)) return 'twoaday';
  if (/\b(tournament|back to back|two (matches|games) (this|a) week|three (matches|games)|fixture)/.test(t)) return 'congested';
  if (/\b(heat|hot|humid|garmi|summer)\b/.test(t)) return 'heat';
  if (/\b(travel|flight|flying|jet ?lag|away (game|match))\b/.test(t)) return 'travel';
  if (/\b(taper|peak|peaking|final|big (event|game|match)|trials?)\b/.test(t)) return 'taper';
  if (/\b(bowl(ing)? (load|workload|overs)|how many (overs|balls))\b/.test(t)) return 'bowling';
  if (/\b(match|game|fight|bout|race|competition)\b.*\b(tomorrow|today|tonight|kal|aaj|this weekend|saturday|sunday)\b|\b(tomorrow|today|kal|aaj)\b.*\b(match|game|race)\b/.test(t)) return 'match';
  return null;
}
