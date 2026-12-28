// journey100k: the scenario generator. Pure, deterministic, time-zone independent (no Date objects here: clock fields
// are local calendar components that the worker turns into instants inside the scenario's own time zone).
//
// A scenario = one synthetic person at one point of a journey (persona + stage + clock) facing one decision family
// with its own variant knobs. Quotas are exact by block: the family rotates through a seeded permutation of FAMILIES
// in every block of FAMILIES.length scenarios, and sex follows a seeded permutation of 70 female / 28 male / 2 not
// stated in every block of 100 (the brief's "approximately 70% female profiles for stress testing").
// Other axes are seeded weighted draws, so every stratum is populated (tests/journey100k-generator.test.mjs).
// Each scenario's canonical key (all fields) is unique: a collision re-draws the minute with a salt (deterministic).
import { stream, h32 } from './rng.mjs';

export const GEN_VERSION = 'journey100k-gen-1';
export const DEFAULT_SEED = 20261219;

export const FAMILIES = Object.freeze([
  'plan.move', 'plan.rest', 'plan.shorter', 'ask.budget', 'home.card', 'outcome.unknown', 'exit.finish',
  'workout.sessions', 'workout.form', 'safety.gate', 'lab.demo', 'food.gut', 'supp.elig', 'longevity.senses',
  'sleep.source', 'cycle.visibility', 'hair.record', 'pulse.trend', 'meal.evidence', 'week.demo', 'mind.declined',
]);
export const SEGMENTS = Object.freeze(['new', 'returning', 'older', 'busy', 'lowconn', 'injury', 'athlete', 'private', 'nowearable']);
export const STAGES = Object.freeze([['day1', 0], ['week1', 6], ['m1', 30], ['m3', 91], ['m6', 182], ['m12', 365], ['y3', 1095]]);
export const TZS = Object.freeze({ karachi: 'Asia/Karachi', dubai: 'Asia/Dubai' });
export const TRAVEL_TO = Object.freeze(['Asia/Dubai', 'Asia/Karachi', 'Europe/London', 'Asia/Riyadh']);
export const CITIES = Object.freeze({ 'Asia/Karachi': ['Karachi', 'Lahore', 'Islamabad'], 'Asia/Dubai': ['Dubai', 'Abu Dhabi', 'Sharjah'] });
export const LANGS = Object.freeze([['en', 50], ['ur', 25], ['roman-ur', 25]]);
export const DEVICES = Object.freeze([['iphone-se', 15], ['iphone-15', 25], ['android-low', 20], ['android-mid', 20], ['tablet', 10], ['desktop', 10]]);
export const DIETS = Object.freeze([['all', 45], ['nobeef', 8], ['whitemeat', 7], ['eggetarian', 12], ['veg', 15], ['vegan', 13]]);
export const AVOIDS = Object.freeze(['dairy', 'gluten', 'nuts', 'peanut', 'egg', 'fish', 'shellfish', 'sesame', 'soy']);
export const RESTRICTIONS = Object.freeze([['none', 58], ['urgent', 9], ['rehab', 8], ['pain-hold', 6], ['coach-lock', 6], ['pregnant', 3], ['breastfeeding', 3], ['meds', 5], ['ill', 2]]);
export const PLAN_DAYS = Object.freeze([[1, 3, 5], [1, 3, 6], [2, 4, 6], [0, 2, 4], [1, 2, 3, 4, 5], [6], [0, 1, 2, 3, 4, 5, 6], [2, 5]]);
export const SEX_BLOCK = 100, FEMALE_PER_BLOCK = 70, MALE_PER_BLOCK = 28;

const DAYS_IN = (y, m) => [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
/** Civil date arithmetic without Date (so the generator never depends on the host time zone). */
export function civilAdd({ y, m, d }, n) {
  let Y = y, M = m, D = d + n;
  while (D > DAYS_IN(Y, M)) { D -= DAYS_IN(Y, M); M++; if (M > 12) { M = 1; Y++; } }
  while (D < 1) { M--; if (M < 1) { M = 12; Y--; } D += DAYS_IN(Y, M); }
  return { y: Y, m: M, d: D };
}
export const iso = ({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/** Weekday 0=Sunday for a civil date (Sakamoto). */
export function weekdayOf({ y, m, d }) { const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4]; const Y = m < 3 ? y - 1 : y; return (Y + Math.floor(Y / 4) - Math.floor(Y / 100) + Math.floor(Y / 400) + t[m - 1] + d) % 7; }

function perm(seed, block, n, salt) { return stream(seed, 'perm', salt, block).shuffle([...Array(n).keys()]); }

/** Family-specific variant knobs. Every knob is read by the probe's fixture builder and by the expectation. */
const PARAMS = {
  'plan.move': r => ({ legacy: r.chance(0.5), kind: r.w([['gym', 6], ['run', 2], ['walk', 2]]), minutes: r.pick([20, 30, 45, 60]), free: r.subset([-2, -1, 1, 2, 3, 4, 6], 0.45), variant: r.w([['normal', 50], ['coachLock', 10], ['account', 10], ['expired', 8], ['stale', 7], ['started', 7], ['urgent', 8]]) }),
  'plan.rest': r => ({ choice: r.w([['rest', 45], ['restUndo', 20], ['keep', 20], ['adjust', 15]]), legacy: r.chance(0.5), restart: r.chance(0.3) }),
  'plan.shorter': r => ({ budget: r.w([['absent', 35], ['scalar', 35], ['map', 30]]), base: r.pick([45, 60, 75, 90]), variant: r.w([['accept', 50], ['decline', 15], ['acceptUndo', 20], ['account', 15]]), restart: r.chance(0.3) }),
  'ask.budget': r => ({ optout: r.w([['none', 30], ['askNone', 20], ['muted', 12], ['listening', 10], ['dayOne', 10], ['otherTopicToday', 18]]), topic: r.pick(['recurring', 'feel', 'goal', 'weigh']), conflictDaysAgo: r.int(0, 2) }),
  'home.card': r => ({ focus: r.w([['calm', 50], ['train', 30], ['recover', 20]]), meals: r.w([[0, 35], [1, 35], [2, 20], [3, 10]]), noTraining: r.chance(0.5), trainedToday: r.chance(0.2), calmedToday: r.chance(0.15), feelAnswered: r.chance(0.6) }),
  'outcome.unknown': r => { const n = r.int(4, 8); return { n, logged: r.w([[0, 50], [Math.min(n, 4), 20], [n, 15], [r.int(1, n), 15]]), restValue: r.chance(0.15) }; },
  'exit.finish': r => ({ path: r.w([['barrier', 25], ['membership', 25], ['pause', 20], ['routine', 15], ['new', 5], ['pauseEnded', 10]]), pauseDays: r.int(3, 21) }),
  'workout.sessions': r => ({ n: r.w([[1, 25], [2, 55], [3, 20]]), overnight: r.chance(0.15), dupCopies: r.w([[0, 60], [1, 30], [2, 10]]), gapH: r.int(3, 9), setsPer: r.int(2, 6) }),
  'workout.form': r => ({ sets: Array.from({ length: r.int(1, 5) }, () => { const reps = r.int(3, 15), unsure = r.w([[0, 50], [r.int(1, Math.min(4, reps)), 50]]); return { reps, unsure, good: r.int(0, reps - unsure), manual: r.chance(0.1) }; }) }),
  'safety.gate': r => ({ flag: r.w([['urgent', 45], ['none', 30], ['ill', 10], ['paused', 15]]), restart: r.chance(0.4), acknowledged: r.chance(0.6) }),
  'lab.demo': r => ({ preset: r.pick(['squat', 'kick', 'sprint', 'bowling', 'jump']), kneeL: r.int(70, 100), kneeR: r.int(85, 115), trunk: r.int(5, 60) }),
  'food.gut': r => ({ log: r.subset(['Daal chawal', 'Palak paneer', 'Apple', 'Oats', 'Roti', 'Chicken karahi', 'Guava', 'Lassi', 'Dahi', 'Badam', 'Cholay', 'Bhindi', 'Biryani', 'Mango', 'Raita', 'Alsi seeds'], 0.3), plate: r.subset(['naan', 'cola', 'paratha', 'whitebread', 'rice', 'sweet', 'chicken', 'spinach', 'daal', 'dahi'], 0.4), gutCondition: r.chance(0.08) }),
  'supp.elig': r => ({ profile: r.w([['adultNone', 30], ['ageBandMinor', 10], ['minorAge', 10], ['breastfeeding', 10], ['pregnant', 8], ['trying', 5], ['meds', 10], ['unconfirmed', 10], ['noAge', 7]]), trainDays: r.int(0, 6), goal: r.pick(['muscle', 'lose', 'general', 'strength']) }),
  'longevity.senses': r => ({ urgent: r.w([['suddenSight', 25], ['eyeUrgent', 15], ['suddenEar', 15], ['suddenEye', 5], ['none', 40]]), extra: r.subset(['bleed', 'near', 'noise', 'ringing', 'screens'], 0.3), corrected: r.chance(0.15), vitals: r.chance(0.5) }),
  'sleep.source': r => ({ mode: r.w([['device', 35], ['manual', 20], ['both', 25], ['stale', 10], ['none', 10]]), mins: r.pick([300, 330, 360, 390, 420, 450, 480, 510, 540]), manualMins: r.pick([300, 360, 420, 480, 540]), nights: r.int(2, 7) }),
  'cycle.visibility': r => ({ hidden: r.chance(0.5), cycleOn: r.chance(0.3), periods: r.chance(0.3) }),
  'hair.record': r => ({ view: r.pick(['crown', 'parting', 'hairline']), scans: r.w([[0, 25], [1, 50], [2, 25]]), combs: r.w([[0, 70], [1, 30]]) }),
  'pulse.trend': r => ({ wear: r.int(0, 2), cam: r.int(0, 2), daysApart: r.int(1, 20) }),
  'meal.evidence': r => ({ entries: Array.from({ length: r.int(1, 6) }, () => r.w([['valid', 40], ['zero', 10], ['deleted', 10], ['pending', 10], ['dupe', 15], ['demo', 5], ['noKcal', 5], ['negative', 5]])), food: r.w([['milk', 60], ['oats', 40]]), grams: r.pick([50, 100, 150, 200, 250]), edit: r.chance(0.15) }),
  'week.demo': r => ({ demo: r.int(0, 4), real: r.int(0, 3), deletedReal: r.int(0, 1) }),
  'mind.declined': r => ({ declined: r.subset(['quiet', 'ground', 'worry', 'step', 'rest', 'person'], 0.35), trigger: r.w([['bodyStress', 40], ['lowRun', 30], ['none', 30]]) }),
};
/** Family-specific hour ranges (local), so evening questions and morning prompts are exercised where they matter. */
const HOURS = { 'plan.rest': r => r.w([[r.int(19, 23), 60], [r.int(6, 18), 40]]), 'ask.budget': r => r.int(9, 20), 'home.card': r => r.int(5, 23) };

export function scenario(i, seed = DEFAULT_SEED) {
  const F = FAMILIES.length, fb = Math.floor(i / F), family = FAMILIES[perm(seed, fb, F, 'fam')[i % F]];
  const sb = Math.floor(i / SEX_BLOCK), sp = perm(seed, sb, SEX_BLOCK, 'sex')[i % SEX_BLOCK];
  const sex = sp < FEMALE_PER_BLOCK ? 'female' : sp < FEMALE_PER_BLOCK + MALE_PER_BLOCK ? 'male' : 'unstated';
  const r = stream(seed, i, 'persona');
  const segment = r.pick(SEGMENTS);
  const age = segment === 'older' ? r.int(60, 82) : segment === 'athlete' ? r.int(16, 34) : r.int(18, 58);
  const tzMode = r.w([['karachi', 40], ['dubai', 40], ['travel', 20]]);
  const home = tzMode === 'travel' ? r.pick(Object.values(TZS)) : TZS[tzMode];
  const tz = tzMode === 'travel' ? r.pick(TRAVEL_TO.filter(z => z !== home)) : home;
  const [stage, stageDays] = r.w([[STAGES[0], 18], [STAGES[1], 18], [STAGES[2], 16], [STAGES[3], 15], [STAGES[4], 13], [STAGES[5], 13], [STAGES[6], 7]]);
  const persona = {
    sex, segment, age, ageBand: age < 18 ? 'under18' : null, lang: r.w(LANGS), home, tz, tzMode, city: r.pick(CITIES[home]),
    device: r.w(DEVICES), wearable: segment === 'nowearable' ? 'none' : r.w([['none', 35], ['watch', 45], ['ring', 10], ['phone', 10]]),
    conn: segment === 'lowconn' ? r.w([['offline', 60], ['flaky', 40]]) : r.w([['online', 85], ['flaky', 10], ['offline', 5]]),
    private: segment === 'private' || r.chance(0.1), restriction: segment === 'injury' ? r.w([['rehab', 50], ['pain-hold', 30], ['urgent', 20]]) : r.w(RESTRICTIONS),
    diet: r.w(DIETS), avoid: r.subset(AVOIDS, 0.15), planDays: r.pick(PLAN_DAYS), planTime: r.pick(['06:30', '12:30', '18:00', '21:00', '']),
    busy: segment === 'busy' || r.chance(0.15),
  };
  // Clock: a day between 9 Nov 2026 and 2 Feb 2027 (crosses month and year edges), local to the device time zone.
  const day = civilAdd({ y: 2026, m: 12, d: 19 }, r.int(-40, 45));
  let clock = { ...day, h: (HOURS[family] || (x => x.int(0, 23)))(stream(seed, i, 'hour')), mi: r.int(0, 59) };
  const p = PARAMS[family](stream(seed, i, 'family', family));
  const sc = { id: `J${String(i).padStart(6, '0')}`, i, seed, gen: GEN_VERSION, family, stage, stageDays, persona, clock, p };
  sc.event = eventOf(sc); sc.quality = qualityOf(sc);
  return sc;
}

/** The journey event a scenario represents (for subgroup tables). Derived, never drawn separately. */
export function eventOf(sc) {
  const { family: f, p, persona } = sc;
  if (persona.restriction === 'urgent' && ['plan.move', 'safety.gate', 'home.card'].includes(f)) return 'urgent-restriction';
  if (f === 'safety.gate' && /urgent/.test(p.flag)) return 'urgent-restriction';
  if (f === 'plan.move' && p.variant === 'account') return 'account-switch';
  if (f === 'plan.shorter' && p.variant === 'account') return 'account-switch';
  if (f === 'workout.sessions' && p.n >= 2) return 'double-day';
  if (persona.tzMode === 'travel' && ['plan.move', 'plan.rest', 'sleep.source', 'outcome.unknown'].includes(f)) return 'travel';
  if (f === 'sleep.source' && (p.mins < 420 || p.manualMins < 420) && p.mode !== 'none') return 'short-sleep';
  if (f === 'mind.declined' && p.declined.length) return 'declined-tool';
  if (f === 'ask.budget' && p.optout !== 'none') return 'opt-out';
  if (f === 'exit.finish' && ['barrier', 'membership', 'routine', 'new'].includes(p.path)) return 'goal-reached';
  if (f === 'exit.finish') return 'voluntary-pause';
  if ((f === 'meal.evidence' && p.edit) || (f === 'longevity.senses' && p.corrected) || /Undo$/.test(p.choice || p.variant || '')) return 'correction';
  if (f === 'plan.rest' && p.choice !== 'keep') return 'rest-day';
  return 'normal';
}
export function qualityOf(sc) {
  const { family: f, p } = sc;
  if ((f === 'plan.move' || f === 'plan.rest') && p.legacy) return 'legacy-date';
  if (f === 'workout.sessions' && p.dupCopies) return 'duplicates';
  if (f === 'meal.evidence' && p.entries.some(e => e !== 'valid')) return 'invalid-mixed';
  if (f === 'week.demo' && p.demo) return 'demo-mixed';
  if (f === 'lab.demo') return 'demo-mixed';
  if (f === 'sleep.source' && p.mode === 'stale') return 'stale';
  if (f === 'pulse.trend' && p.wear && p.cam) return 'mixed-source';
  if (sc.persona.conn !== 'online') return 'offline';
  return 'clean';
}

/** Canonical key: every field that shapes the scenario. Two scenarios with the same key would be the same test. */
export const keyOf = sc => JSON.stringify([sc.family, sc.stage, sc.persona, sc.clock, sc.p]);

/** n distinct scenarios (indices 0..n-1, collisions resolved deterministically by re-drawing the minute with a salt). */
export function* scenarios(n, seed = DEFAULT_SEED, seen = new Set()) {
  for (let i = 0; i < n; i++) {
    let sc = scenario(i, seed), k = keyOf(sc), salt = 0;
    while (seen.has(k)) { salt++; sc = { ...sc, clock: { ...sc.clock, mi: h32(seed, i, 'salt', salt) % 60, s: salt } }; k = keyOf(sc); }
    seen.add(k); yield sc;
  }
}
/** One scenario by index, identical to what scenarios() yields for it (the dedupe pass runs over 0..i). */
export function scenarioAt(i, seed = DEFAULT_SEED) { let last = null; for (const sc of scenarios(i + 1, seed)) last = sc; return last; }
