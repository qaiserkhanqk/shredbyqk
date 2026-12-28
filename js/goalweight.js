// A body-weight goal with a date: how fast it asks the person to go, what that pace is likely to cost them, and the
// calories it needs. The client may choose an aggressive goal; the app says what to expect, and it will not set food
// below the safety floor. Evidence and limits: docs/research/weight-goal-and-weight-cut-2026-11-30.md.
//   - No guideline publishes weekly-loss bands by body size. The bands below are a synthesis of: Garthe 2011
//     (0.7%/week kept lean mass in athletes, about 1%/week did not), NHS (0.5–1 kg a week), CDC (1–2 lb a week),
//     Weinsier 1995 (gallstone risk rises steeply above 1.5 kg a week) and supervised 810 kcal/day trials (DROPLET).
//   - Side effects carry the strength of their evidence; the app does not claim fast loss is regained faster
//     (Purcell 2014 found the same regain after fast and slow loss).
// Pure, unit tested (tests/goalweight.test.mjs).
import { sizeLevel, underRange } from './whtr.js';
const KCAL_PER_KG = 7700; // energy in 1 kg of body fat: a planning rule, not a promise (Hall 2008)
const r1 = v => Math.round(v * 10) / 10;

/** Band edges, as % of starting weight a week, by the size step the person starts at (js/whtr.js sizeLevel).
 * 23 Dec 2026: with a current waist on file the steps are a waist under 0.5 of height, 0.5 to 0.59, and 0.6 or more
 * [J] (docs/clinical-review/body-measure.md). With none, the old weight-for-height lines (25 and 30) stay as a silent
 * fallback. `sustainableKg` is the most kg a week in the steady band. */
export const BANDS = Object.freeze([
  { level: 'under', sustainable: 0.7, aggressive: 1.0 },
  { level: 'mid', sustainable: 1.0, aggressive: 1.5, sustainableKg: 1.0 },
  { level: 'high', sustainable: 1.0, aggressive: 1.5 },
]);
export const MAX_KG_WEEK = 1.5;     // above this, at any size: only with medical supervision
export const SUPERVISED_KCAL = 800; // a plan that needs less food than this a day is a medically supervised diet

export const EFFECTS = Object.freeze({
  aggressive: [
    { text: 'Tiredness and less energy for training', evidence: 'strong' },
    { text: 'Headaches, dizziness or constipation', evidence: 'strong' },
    { text: 'Feeling cold', evidence: 'moderate' },
    { text: 'Weaker sessions while you are eating this little', evidence: 'moderate' },
    { text: 'Some muscle lost along with the fat, more so the leaner you are', evidence: 'moderate' },
    { text: 'Some people get irritable or low in mood', evidence: 'weak' },
  ],
  supervised: [
    { text: 'Gallstones become much more likely above 1.5 kg a week', evidence: 'strong' },
    { text: 'Periods can stop or become irregular when food is very low', evidence: 'strong' },
    { text: 'Vitamins and minerals fall short on very little food', evidence: 'weak' },
  ],
});

const bandFor = level => BANDS.find(b => b.level === level) || BANDS[1]; // nothing known (no height): the middle step, as before
/** The fastest pace (kg a week) that is still inside a band for this person. level: 'under' | 'mid' | 'high'. */
export function paceLimit(kg, level, band = 'sustainable') {
  const b = bandFor(level), pct = b[band] ?? b.aggressive;
  let lim = kg * pct / 100;
  if (band === 'sustainable' && b.sustainableKg) lim = Math.min(lim, b.sustainableKg);
  return Math.min(lim, MAX_KG_WEEK);
}

/**
 * @param o { kg, heightCm, sex, targetKg, days, tdee, floor, waistCm?, waistAt?, now? }   tdee = daily burn, floor = lowest food the app will set
 * @returns the pace, its band, what to expect, the calories it needs, and realistic alternatives
 */
export function assess(o) {
  const kg = +o.kg, target = +o.targetKg, days = Math.max(1, Math.round(+o.days || 0));
  if (!(kg > 0) || !(target > 0)) return null;
  const size = sizeLevel({ heightCm: o.heightCm, weightKg: kg, waistCm: o.waistCm, waistAt: o.waistAt }, o.now).level, change = r1(target - kg), dir = change < 0 ? 'lose' : change > 0 ? 'gain' : 'hold';
  const weeks = days / 7, perWeekKg = r1(Math.abs(change) / weeks), perWeekPct = r1(Math.abs(change) / weeks / kg * 100);
  const base = { dir, kg, targetKg: target, change, days, weeks: r1(weeks), perWeekKg, perWeekPct, size };
  if (dir === 'hold') return { ...base, band: 'sustainable', effects: [], notes: ['You are already at that weight.'] };
  if (dir === 'gain') return { ...base, band: 'unrated', effects: [], kcalChange: Math.round(Math.abs(change) * KCAL_PER_KG / days),
    notes: ['The app has no evidence table for how fast to gain yet. A slow gain with training puts on less fat than a fast one.'] };
  const notes = [];
  // The too-light check is a safety check a waist cannot replace: kept, on weight for height (js/whtr.js underRange).
  if (underRange({ heightCm: o.heightCm }, target)) notes.push(`${target} kg would put you under the healthy weight range for your height. Talk to a doctor before aiming that low.`);
  const sus = paceLimit(kg, size, 'sustainable'), agg = paceLimit(kg, size, 'aggressive');
  // Judged on the exact pace, with a small tolerance so a goal that rounds to the band edge (0.7%, 1.0%) counts as inside it.
  const rawKg = Math.abs(change) / weeks, tol = kg * 0.0005;
  // The tolerance never carries a pace past the absolute cap: anything that shows as more than 1.5 kg a week is supervised, at any size.
  const edge = lim => Math.min(lim + tol, MAX_KG_WEEK + 0.049);
  let band = rawKg <= edge(sus) ? 'sustainable' : rawKg <= edge(agg) ? 'aggressive' : 'supervised';
  const deficit = Math.round(Math.abs(change) * KCAL_PER_KG / days), needKcal = o.tdee ? Math.round((o.tdee - deficit) / 10) * 10 : null;
  const floor = o.floor || null;
  if (needKcal != null && needKcal < SUPERVISED_KCAL) band = 'supervised';
  // What the app can actually set: never under the floor.
  const maxDeficit = o.tdee && floor ? Math.max(0, o.tdee - floor) : null;
  const floorPace = maxDeficit != null ? maxDeficit * 7 / KCAL_PER_KG : null;         // kg a week at the floor
  const belowFloor = needKcal != null && floor != null && needKcal < floor;
  const daysAt = pace => Math.ceil(Math.abs(change) / pace * 7);
  const options = [
    { id: 'sustainable', perWeekKg: r1(Math.min(sus, floorPace ?? sus)), days: daysAt(Math.min(sus, floorPace ?? sus)) },
    { id: 'aggressive', perWeekKg: r1(Math.min(agg, floorPace ?? agg)), days: daysAt(Math.min(agg, floorPace ?? agg)) },
  ].filter((x, i, a) => x.perWeekKg > 0 && (i === 0 || x.perWeekKg > a[0].perWeekKg));
  // By the date they asked for, how much is realistic at each pace.
  const byDate = { sustainable: r1(Math.min(sus, floorPace ?? sus) * weeks), aggressive: r1(Math.min(agg, floorPace ?? agg) * weeks) };
  const effects = band === 'sustainable' ? [] : band === 'aggressive' ? EFFECTS.aggressive : [...EFFECTS.supervised, ...EFFECTS.aggressive];
  if (band === 'supervised') notes.push(perWeekKg > MAX_KG_WEEK ? `That is ${perWeekKg} kg a week. Above ${MAX_KG_WEEK} kg a week is only done with a doctor supervising.` : 'That pace is faster than food and training alone should take you. It needs a doctor supervising.');
  if (belowFloor) notes.push(`It would need about ${Math.max(0, needKcal).toLocaleString('en-GB')} kcal a day. The app does not set food below ${floor.toLocaleString('en-GB')} kcal for you.`);
  if (days <= 28 && perWeekPct > 1) notes.push('In the first 1 to 2 weeks part of what the scale shows is water and stored carbohydrate, not fat. It comes back when you eat normally.');
  return { ...base, band, deficit, needKcal, floor, belowFloor, canSet: band !== 'supervised' && !belowFloor, effects, notes, options, byDate };
}

/** The plan the app will run: the asked pace when it can be set, else the pace of the chosen option. */
export function planFor(a, choice = null) {
  if (!a || a.dir !== 'lose') return null;
  const opt = choice ? a.options.find(o => o.id === choice) : null;
  const pace = opt ? opt.perWeekKg : a.canSet ? a.perWeekKg : null;
  if (!pace) return null;
  const days = opt ? opt.days : a.days;
  return { targetKg: a.targetKg, startKg: a.kg, perWeekKg: pace, days, deficit: opt ? Math.round(pace * KCAL_PER_KG / 7) : a.deficit, band: opt ? opt.id : a.band };
}

const fmtDays = d => (d < 14 ? `${d} days` : d < 70 ? `${Math.round(d / 7)} weeks` : `${Math.round(d / 30.44)} months`);
/** What Muhammad says back, in plain words. */
export function say(a) {
  if (!a) return 'Tell me the weight you want to reach and by when, like "75 kg by 20 January".';
  const amount = `${Math.abs(a.change)} kg in ${fmtDays(a.days)}`;
  if (a.dir === 'hold') return a.notes[0];
  if (a.dir === 'gain') return `Gaining ${amount} is ${a.perWeekKg} kg a week. ${a.notes[0]}`;
  const head = `Losing ${amount} means ${a.perWeekKg} kg a week (${a.perWeekPct}% of your weight).`;
  if (a.band === 'sustainable') return `${head} That is a steady pace you can keep. I've set your food for it${a.needKcal ? `: about ${a.needKcal.toLocaleString('en-GB')} kcal a day` : ''}.`;
  const fx = a.effects.filter(e => e.evidence !== 'weak').slice(0, 4).map(e => e.text.toLowerCase()).join('; ');
  if (a.canSet) return `${head} That is fast. Expect: ${fx}. I've set it${a.needKcal ? ` at about ${a.needKcal.toLocaleString('en-GB')} kcal a day` : ''}, with protein kept high. If it gets too hard, tell me and I'll slow it down.`;
  const s = a.options[0], g = a.options[1];
  return `${head} ${a.notes[0]} ${a.belowFloor && a.notes[1] && a.band !== 'supervised' ? '' : ''}What I can set for you: ${s ? `a steady ${s.perWeekKg} kg a week, which reaches ${a.targetKg} kg in about ${fmtDays(s.days)}` : ''}${g ? `, or a hard ${g.perWeekKg} kg a week, about ${fmtDays(g.days)}` : ''}. By your date that is ${a.byDate.sustainable} to ${a.byDate.aggressive} kg down. Which one do you want?`.replace(/\s+/g, ' ');
}
