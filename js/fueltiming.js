// Food and fluid placed around a person's own day (their routine: js/routine.js).
// The day's calories, protein, carbs and fat do not change. What changes is when they are eaten:
//   - the meal 1–4 hours before a session and the meal after it carry more of the carbohydrate
//   - protein is spread evenly, about 0.25–0.4 g/kg a meal every 3–4 hours
//   - the meal before training is lower in fat (easier on the stomach)
// Sources (docs/research/sport-directory-2026-11-30.md, section F): ACSM/AND/DC 2016 (PMID 26891166): 1–4 g/kg
// carbohydrate 1–4 h before; refuel fast (1.0–1.2 g/kg/h) only when the next session is under 8 h away; fluid
// 5–10 mL/kg 2–4 h before. When the next session is a day away, carbohydrate timing matters little if the day's
// total is met, so the shifts here are moderate and the app does not claim more than "this suits your day".
// Caffeine: 400 mg still disturbed sleep 6 h before bed (Drake 2013). Pure, unit tested.
import { fmtTime } from './routine.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const norm = a => { const s = a.reduce((x, y) => x + y, 0) || 1; return a.map(v => v / s); };
export const RULES = Object.freeze({ PRE_FROM: 60, PRE_TO: 240, POST_WITHIN: 120, FAST_REFUEL_GAP: 480, CAFFEINE_BEFORE_BED: 360, PRE_SLEEP_GAP: 90, PROTEIN_PER_MEAL: [0.25, 0.4], FLUID_PRE: [5, 10] });

/**
 * @param day   a completed routine: { wake, sleep, awake, sessions: [{ at, mins, kind }] } (minutes after midnight)
 * @param split [{ name, share }] the plan's meals in order
 * @param T     the day's targets { kcal, protein, carbs, fat }
 * @param kg    body weight
 * @returns { meals: [{ name, at, time, role }], shape: [{kcal, protein, carbs, fat}], notes: [text], fluids: [...] }
 */
export function schedule(day, split, T, kg) {
  if (!day || !split?.length || !T) return null;
  const n = split.length, wake = day.wake, awake = day.awake || 960, rel = t => ((t - wake + 1440) % 1440);
  const sessions = (day.sessions || []).map(s => ({ ...s, r: rel(s.at), end: rel(s.at) + s.mins })).filter(s => s.r < awake).sort((a, b) => a.r - b.r);
  // 1. Meal times: evenly through the waking day, first within the hour after waking, last at least 90 minutes before bed.
  const first = 45, last = Math.max(first + 60 * (n - 1), awake - Math.max(RULES.PRE_SLEEP_GAP, 120));
  let at = split.map((_, i) => first + (last - first) * (n === 1 ? 0 : i / (n - 1)));
  // 2. Nudge meals off training: nothing during a session or in the 45 minutes before it.
  const early = sessions.find(s => s.r < 75); // training soon after waking: the first meal moves to after it
  if (early) at[0] = early.end + 30;
  for (const s of sessions) at = at.map(t => (t > s.r - 45 && t < s.end ? (t - (s.r - 45) < s.end - t && s.r - 45 > 30 ? s.r - 60 : s.end + 30) : t));
  at = at.map((t, i) => clamp(t, i ? 0 : 20, awake - 30)).sort((a, b) => a - b);
  for (let i = 1; i < n; i++) if (at[i] - at[i - 1] < 90) at[i] = Math.min(awake - 30, at[i - 1] + 90);
  // 3. Roles: the meal 1–4 h before each session, and the first meal after it.
  const role = Array(n).fill('');
  for (const s of sessions) {
    const pre = at.map((t, i) => ({ i, gap: s.r - t })).filter(x => x.gap >= RULES.PRE_FROM && x.gap <= RULES.PRE_TO).sort((a, b) => a.gap - b.gap)[0];
    const post = at.map((t, i) => ({ i, gap: t - s.end })).filter(x => x.gap >= 0).sort((a, b) => a.gap - b.gap)[0];
    const w = s.kind === 'hard' ? 'hard' : s.kind === 'light' ? 'light' : 'normal';
    if (pre && w !== 'light') role[pre.i] = role[pre.i] === 'post' ? 'both' : 'pre' + (w === 'hard' ? '+' : '');
    if (post && w !== 'light') role[post.i] = /^pre/.test(role[post.i]) ? 'both' : 'post' + (w === 'hard' ? '+' : '');
  }
  // 4. Shares. Carbs lean towards the meals around training; protein even; less fat before training.
  const cw = role.map(r => ({ 'pre+': 1.7, pre: 1.45, 'post+': 1.7, post: 1.45, both: 1.8 }[r] || (sessions.some(s => s.kind !== 'light') ? 0.7 : 1)));
  const fw = role.map(r => (/^pre|both/.test(r) ? 0.6 : /^post/.test(r) ? 0.9 : 1.2));
  const base = split.map(m => m.share);
  const carbs = norm(base.map((b, i) => b * cw[i])), fat = norm(base.map((b, i) => b * fw[i]));
  // Protein: even across meals, but a small snack carries less (never under 60% of an even share).
  const protein = norm(base.map(b => Math.max(b, 0.6 / n)));
  const kcalRaw = split.map((_, i) => protein[i] * T.protein * 4 + carbs[i] * T.carbs * 4 + fat[i] * T.fat * 9), kcal = norm(kcalRaw);
  const shape = split.map((_, i) => ({ kcal: kcal[i], protein: protein[i], carbs: carbs[i], fat: fat[i] }));
  const meals = split.map((m, i) => ({ name: m.name, at: (wake + Math.round(at[i] / 5) * 5) % 1440, time: fmtTime(wake + Math.round(at[i] / 5) * 5), role: role[i] }));

  // 5. Notes: only what applies to this person's day.
  const notes = [], ppm = kg ? T.protein / n / kg : null;
  if (early && (early.mins >= 60 || early.kind === 'hard')) notes.push(`You train soon after waking. For a session this long, have something small and easy first (a banana or 2–3 dates), then your first meal at ${meals[0].time}.`);
  else if (early) notes.push(`You train soon after waking. A short session is fine before food; your first meal is at ${meals[0].time}, straight after.`);
  for (let i = 1; i < sessions.length; i++) { const gap = sessions[i].r - sessions[i - 1].end; if (gap > 0 && gap < RULES.FAST_REFUEL_GAP && kg) notes.push(`Two sessions ${Math.round(gap / 60)} hours apart: refuel straight after the first. Aim for about ${Math.round(kg)}–${Math.round(kg * 1.2)} g of carbohydrate an hour until the second (rice, roti, fruit, juice), with protein.`); }
  const long = sessions.filter(s => s.mins >= 75 && s.kind !== 'light');
  if (long.length) notes.push(`For the ${long[0].mins}-minute session: carbohydrate during it helps past the first hour, about 30–60 g an hour (dates, a banana, a sports drink).`);
  if (ppm != null && ppm < RULES.PROTEIN_PER_MEAL[0]) notes.push('Your protein per meal is on the low side. Fewer, larger protein servings work better than many small ones.');
  const caf = (day.sleep - RULES.CAFFEINE_BEFORE_BED + 1440) % 1440;
  notes.push(`Last chai or coffee by ${fmtTime(caf)}: caffeine within 6 hours of bed cuts into sleep.`);
  const lateSession = sessions.find(s => awake - s.end < 120);
  if (lateSession) notes.push('You finish training close to bedtime. Keep the meal after it moderate and mostly protein and carbohydrate, so you can still sleep.');
  // Fluid before each session: 5–10 ml per kg in the 2–4 hours before. When they train soon after waking there is no
  // such window, so it becomes a glass on waking.
  const amount = `${Math.round(kg * RULES.FLUID_PRE[0] / 50) * 50}–${Math.round(kg * RULES.FLUID_PRE[1] / 50) * 50} ml`;
  const fluids = kg ? sessions.filter(s => s.kind !== 'light').map(s => {
    const soon = s.r < 120, from = Math.max(0, s.r - 240), to = Math.max(from + 30, s.r - 120);
    return { before: amount, session: fmtTime(s.at), onWaking: soon, text: soon ? `Drink ${Math.round(kg * RULES.FLUID_PRE[0] / 50) * 50} ml of water when you wake, before your ${fmtTime(s.at)} session.` : `Drink ${amount} between ${fmtTime(wake + from)} and ${fmtTime(wake + to)}, before your ${fmtTime(s.at)} session.` };
  }) : [];
  return { meals, shape, notes, fluids, training: sessions.length > 0 };
}
