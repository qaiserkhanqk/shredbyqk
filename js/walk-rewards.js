// Walking rewards: steps turned into distance, and distance turned into journeys people know.
// "You've walked from Lahore to Islamabad." QK, 2026-12-04: if someone walks a lot, they should get rewards.
// Pure functions, tested in tests/walk-rewards.test.mjs. Steps come from Apple Health / Health Connect
// (js/activity.js, stored in S.food.steps as { 'YYYY-MM-DD': count }); they are never typed in.
import { KCAL_PER_KG_PER_KM } from './journey.js';
//
// Honest by design:
//  - Step length = 0.40 × height. Studies put walking step length at about 0.41–0.45 of height (Scientific
//    American, "Estimating someone's height from their walk"); we use the low end so distance is understated.
//    Without a height we assume 0.65 m (0.40 × 163 cm).
//  - Journeys use the LONGER published road distance, so "you've reached Islamabad" is never early.
//  - Totals count only the days Shred has read steps for ("since Shred started counting").
//  - Calories (QK, 2026-12-04): walking uses about 0.5 kcal per kg per km ON TOP of resting burn (Compendium of
//    Physical Activities, ~3.5 METs at a normal pace; the same constant the food target uses, js/journey.js), so
//    70 kg × 10,000 steps (7 km at 175 cm) ≈ 245 kcal. Net, not gross: we don't count what the body would use
//    sitting anyway. Shown as an estimate, plainly: never as food "earned" or "burned off". Not shown under 18
//    (the app keeps calorie talk away from teenagers, like the food plan does) or without a weight.

export const STEP_FRACTION = 0.40, DEFAULT_STEP_M = 0.65;
export const stepLengthM = heightCm => (heightCm >= 120 && heightCm <= 230 ? Math.round(heightCm * STEP_FRACTION) / 100 : DEFAULT_STEP_M);
export const kmFromSteps = (steps, heightCm) => Math.max(0, steps || 0) * stepLengthM(heightCm) / 1000;
/** Calories used walking, above resting burn, rounded down to 5 kcal. null when it shouldn't be shown. */
export function walkKcal(km, { weightKg, age } = {}) {
  if (!(weightKg >= 30 && weightKg <= 300) || (age && age < 18) || !(km > 0)) return null;
  return Math.floor(km * KCAL_PER_KG_PER_KM * weightKg / 5) * 5;
}

export const JOURNEYS = [
  { id: '5k', km: 5, name: 'a 5K', from: null, to: null, emoji: '👟', source: '5 km: the standard parkrun distance.' },
  { id: '10k', km: 10, name: 'a 10K', emoji: '👟', source: '10 km road race distance.' },
  { id: 'half', km: 21.0975, name: 'a half marathon', emoji: '🏅', source: 'World Athletics: 21.0975 km.' },
  { id: 'marathon', km: 42.195, name: 'a full marathon', emoji: '🏅', source: 'World Athletics: 42.195 km.' },
  { id: 'dxbAuh', km: 150, name: 'Dubai to Abu Dhabi', from: 'Dubai', to: 'Abu Dhabi', emoji: '🏙️', source: 'About 139–150 km by road on the E11, depending on start and end points. 150 km used.' },
  { id: 'lhrIsb', km: 375, name: 'Lahore to Islamabad', from: 'Lahore', to: 'Islamabad', emoji: '🛣️', source: 'M-2 motorway: 367–375 km (Wikipedia, Motorways of Pakistan). 375 km used.' },
  { id: 'kkh', km: 1300, name: 'the whole Karakoram Highway', from: 'Hasan Abdal', to: 'the Khunjerab Pass', emoji: '🏔️', source: 'Karakoram Highway, Hasan Abdal to the Khunjerab Pass: about 1,300 km (Britannica, Wikipedia).' },
  { id: 'khiLhr', km: 1400, name: 'Karachi to Lahore', from: 'Karachi', to: 'Lahore', emoji: '🚆', source: 'About 1,214–1,400 km by road depending on the route. 1,400 km used.' },
];

/** Days and totals from the step store. now: for "today", "this week", "this month". */
export function stepTotals(store = {}, now = Date.now()) {
  const d = new Date(now), pad = n => String(n).padStart(2, '0'), key = t => { const x = new Date(t); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  const today = key(now), month = today.slice(0, 7);
  const mon = new Date(d); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7)); const week = key(mon.getTime());
  let all = 0, m = 0, w = 0, best = 0, bestDay = null, tenK = 0, days = 0;
  for (const [k, v] of Object.entries(store)) {
    const n = +v || 0; if (!(n > 0) || k > today) continue;
    all += n; days++; if (k.startsWith(month)) m += n; if (k >= week) w += n; if (n >= 10000) tenK++;
    if (n > best) { best = n; bestDay = k; }
  }
  return { today: +store[today] || 0, week: w, month: m, lifetime: all, days, best, bestDay, tenKDays: tenK };
}

/** The journeys finished, and the next one with how far along it is. */
export function journeyProgress(km) {
  const done = JOURNEYS.filter(j => km >= j.km), next = JOURNEYS.find(j => km < j.km) || null;
  // Past Karachi to Lahore: count full trips of it.
  const last = JOURNEYS[JOURNEYS.length - 1], laps = km >= last.km ? Math.floor(km / last.km) : 0;
  return { km, done, next, pct: next ? Math.floor(km / next.km * 100) : 100, leftKm: next ? next.km - km : 0, laps, last };
}

/** Journeys completed between two lifetime distances (for "you just reached Islamabad"). */
export function crossed(beforeKm, afterKm) {
  const hit = JOURNEYS.filter(j => beforeKm < j.km && afterKm >= j.km);
  const last = JOURNEYS[JOURNEYS.length - 1], lapsB = Math.floor(beforeKm / last.km), lapsA = Math.floor(afterKm / last.km);
  if (lapsA > lapsB && lapsA >= 2) hit.push({ ...last, id: `${last.id}x${lapsA}`, name: `${last.name}, ${lapsA} times over` });
  return hit;
}

/** Day badges, earned on the day: first 10,000-step day, and a new best day (after at least a week of data). */
export function dayBadges(t) {
  const out = [];
  if (t.today >= 10000 && t.tenKDays === 1) out.push({ icon: '🔟', name: 'First 10,000-step day', why: `${t.today.toLocaleString()} steps today` });
  if (t.days >= 7 && t.today > 0 && t.today === t.best && t.today >= 5000) out.push({ icon: '⭐', name: 'Your best day yet', why: `${t.today.toLocaleString()} steps, the most Shred has counted for you` });
  return out;
}

const kmTxt = km => (km < 10 ? (Math.floor(km * 10) / 10).toFixed(1) : Math.floor(km).toLocaleString());
const journeyLine = j => (j.from ? `from ${j.from} to ${j.to}` : j.name);

/**
 * Everything for the walking card and the done screen. store: S.food.steps, heightCm from the profile.
 * Returns null when there are no steps yet.
 */
export function walkSummary(store, heightCm, now = Date.now(), body = {}) {
  // Only days from the day they joined (QK, 2026-12-13: "it says I walked a half marathon and my steps are hardly
  // 150"): Apple Health hands over older days too, and those were counted as walked "with Shred".
  if (body.since > 0) { const d = new Date(body.since), from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; store = Object.fromEntries(Object.entries(store || {}).filter(([k]) => k >= from)); }
  const t = stepTotals(store, now); if (!t.lifetime) return null;
  const km = kmFromSteps(t.lifetime, heightCm), monthKm = kmFromSteps(t.month, heightCm), todayKm = kmFromSteps(t.today, heightCm);
  const pr = journeyProgress(km), last = pr.done[pr.done.length - 1];
  const headline = pr.laps >= 2 ? `You've walked ${journeyLine(pr.last)} ${pr.laps} times over`
    : last ? `You've walked ${last.from ? `the distance ${journeyLine(last)}` : last.name} in total since you joined` : `About ${kmTxt(km)} km walked since you joined`;
  const nextLine = pr.next ? `${pr.pct}% of the way ${journeyLine(pr.next)} · ${kmTxt(pr.leftKm)} km to go` : null;
  const before = kmFromSteps(t.lifetime - t.today, heightCm);
  return {
    totals: t, km, monthKm, todayKm, headline, nextLine, progress: pr,
    justReached: crossed(before, km), badges: dayBadges(t),
    kcal: { today: walkKcal(todayKm, body), month: walkKcal(monthKm, body), lifetime: walkKcal(km, body) },
    lines: [t.today ? `${t.today.toLocaleString()} steps today (about ${kmTxt(todayKm)} km${walkKcal(todayKm, body) ? `, ~${walkKcal(todayKm, body).toLocaleString()} kcal` : ''})` : null,
      t.month ? `This month: ${kmTxt(monthKm)} km${walkKcal(monthKm, body) ? `, ~${walkKcal(monthKm, body).toLocaleString()} kcal` : ''}` : null].filter(Boolean),
    note: `Distance from your steps × a step length of ${Math.round(stepLengthM(heightCm) * 100)} cm${heightCm ? ' (40% of your height)' : ''}.${walkKcal(km, body) ? ` Calories: about ${KCAL_PER_KG_PER_KM} kcal per kg per km on top of what your body uses at rest (Compendium of Physical Activities); an estimate.` : ''} Counted since Shred started reading your steps.`,
  };
}
export { kmTxt };
