// Day-one weights (28 Dec 2026, QK: "Bevel gave me the weights that I have to lift"). A first-time exercise used to start
// at one fixed number for everyone. When the member's squat or bench is known, four other lifts can start from it.
//
// EVIDENCE. Each line is a published equation from a 6-rep max of one lift to a 6-rep max of another:
//  - deadlift, leg extension from the squat: Ebben et al. 2008, J Strength Cond Res 22(6):1947-9 (PMID 18978614,
//    doi:10.1519/JSC.0b013e31818747c9). 21 students. R2 0.81 and 0.67, typical error 12.5 kg and 10.3 kg.
//  - seated leg curl from the squat, MEN ONLY: Ebben et al. 2010, J Strength Cond Res 24(2):293-9 (PMID 20072071,
//    doi:10.1519/JSC.0b013e3181cbabd5). In the 13 women the squat did not predict any hamstring lift, so women get none.
//  - barbell curl from the bench press: Wong et al. 2013, J Sports Sci Med 12(1):38-43 (PMID 24149723). 29 students,
//    predictions within about 6.5 to 8.5 %.
// LEFT OUT on purpose: that study's dumbbell lifts (its abstract does not say whether the load is one hand or both), and
// the stiff-leg deadlift and good morning (their equations fall to nothing or below for an ordinary squat).
//
// JUDGEMENT [J], approved by QK on 28 Dec 2026 (not a study finding and not a clinical sign-off): the 15 % taken off, the
// smallest and largest source lift used, reading a target under 6 reps as 6, the 28 days a logged set counts, the typed
// lift (KNOWN), the beginner's deadlift (HINGE) and the split squat weight (SPLIT).
//
// Pure: no DOM, storage or clock reads (now is passed in). Tested by tests/startweight.test.mjs.
import { liftClass, floorLoad, fromUnit, toUnit, sessionsOf, onTime } from './progression.js';
import { isBeginner } from './train-guard.js';

export const SOURCES = Object.freeze({ squat: { min: 40, max: 140 }, benchPress: { min: 25, max: 70 } }); // kg, 6-rep max [J]
export const FROM = Object.freeze({
  deadlift: { from: 'squat', a: 0.83, b: 14.92 },
  legExtension: { from: 'squat', a: 0.48, b: 9.58 },
  seatedLegCurl: { from: 'squat', a: 0.186, b: 10.935, menOnly: true },
  barbellCurl: { from: 'benchPress', a: 0.33, b: 6.2 },
});
export const MARGIN = 0.85, FRESH_DAYS = 28, MIN_TARGET = 6; // [J]

const pos = n => Number.isFinite(n) && n > 0;
/** 6-rep max from a set of `reps` at `kg` with `rir` reps left (Epley, as js/personal.js rirKg). null when unusable. */
export function sixRM({ kg, reps, rir = 0 } = {}) {
  if (!pos(kg) || !pos(reps) || reps > 12) return null;
  return kg * (1 + (reps + Math.min(4, Math.max(0, +rir || 0))) / 30) / 1.2;
}
/** Working sets of the last 28 days. An old workout logged after a newer one never raises a first weight (js/progression.js onTime). */
const recent = (sessions, ex, now) => onTime(sessionsOf(sessions, ex).filter(d => d[0].at <= now)).flat().filter(s => now - s.at < FRESH_DAYS * 864e5);
/** The best recent proof of a source lift: what the member told the app, or working sets of the last 28 days. */
export function sourceMax(id, { told = null, sessions = [], now = 0 } = {}) {
  const sets = recent(sessions, id, now);
  const all = [...(told ? [told] : []), ...sets].map(sixRM).filter(pos); // an unrated set counts as nothing left: lighter
  return all.length ? Math.max(...all) : null;
}
/**
 * First weight for `id`, or null when there is no evidence for it or it is not allowed.
 * allowed: the app's own "may this person's weight go up" answer. Anything but true gives null.
 */
export function estimateStart(id, { item, allowed = false, sex = null, told = {}, sessions = [], target = 8, unit = 'kg', micro = false, now = 0 } = {}) {
  const f = FROM[id]; if (!f || allowed !== true || (f.menOnly && sex !== 'male')) return null;
  const lim = SOURCES[f.from], src = sourceMax(f.from, { told: told[f.from], sessions, now });
  if (!src || src < lim.min) return null;
  const six = f.a * Math.min(src, lim.max) + f.b, reps = Math.max(MIN_TARGET, +target || 8);
  const kg = six * 1.2 / (1 + (reps + 2) / 30) * MARGIN; // about 2 reps left, then the margin
  return { kg: floorLoad(kg, liftClass(item), unit, micro), from: f.from };
}

/* ---------- Not a beginner, and they do not know their lifts: a share of body weight (QK, 28 Dec 2026) ---------- */
// The assumed best single, as a multiple of body weight. QK approved these numbers on 28 Dec 2026 ("Yes, they're right",
// twice): they are judgement set below measured lifters, not a study's finding. Evidence and limits: SCIENCE.md, "Day-one weights".
//  member: anyone. lifter / builder: on a powerlifting / power building plan AND a year or more on these lifts.
export const BEST = Object.freeze({
  member: { male: { regular: { squat: 1.1, benchPress: .85, deadlift: 1.25, press: .5, bentRow: .7 }, advanced: { squat: 1.5, benchPress: 1.2, deadlift: 1.5, press: .7, bentRow: 1 } },
    female: { regular: { squat: .75, benchPress: .5, deadlift: .95, press: .3, bentRow: .45 }, advanced: { squat: 1.2, benchPress: .7, deadlift: 1.3, press: .45, bentRow: .75 } } },
  builder: { male: { regular: { squat: 1.35, benchPress: 1, deadlift: 1.55 }, advanced: { squat: 1.75, benchPress: 1.3, deadlift: 1.95 } },
    female: { regular: { squat: .95, benchPress: .6, deadlift: 1.15 }, advanced: { squat: 1.35, benchPress: .75, deadlift: 1.55 } } },
  lifter: { male: { regular: { squat: 1.6, benchPress: 1.2, deadlift: 1.9 }, advanced: { squat: 2, benchPress: 1.4, deadlift: 2.4 } },
    female: { regular: { squat: 1.2, benchPress: .7, deadlift: 1.35 }, advanced: { squat: 1.55, benchPress: .85, deadlift: 1.8 } } },
});
export const GROUP = Object.freeze({ Powerlifting: 'lifter', 'Power building': 'builder' }); // by the plan's goal (js/programs.js)
export const BIG3 = Object.freeze(['squat', 'benchPress', 'deadlift']);
// [J] share of that best for the first sets, the body weight that counts, and how much lighter from 50 and 65
export const BODY = Object.freeze({ share: .7, lowRepShare: .75, lowReps: 6, cap: { male: 100, female: 85 }, from50: .9, from65: .8 });
const barOf = unit => (unit === 'lb' ? fromUnit(45, 'lb') : 20);
const ageShare = age => { const y = +age || 0; return !y || y >= 65 ? BODY.from65 : y >= 50 ? BODY.from50 : 1; };
/** Lifts that say something about each other: a known weak one makes the estimate for the others lighter, never heavier. */
export const PEERS = Object.freeze({ squat: ['deadlift'], deadlift: ['squat'], benchPress: ['press', 'bentRow'], press: ['benchPress', 'bentRow'], bentRow: ['benchPress', 'press'] });
/** 0 to 1: how their known related lifts compare with what this table assumes for them. told: { id: { kg, reps, rir } }. */
export function knownScale(id, { sex = null, level = null, group = 'member', weightKg, age } = {}, { told = {}, sessions = [], now = 0 } = {}) {
  const sx = sex === 'male' ? 'male' : 'female'; let out = 1;
  for (const p of PEERS[id] || []) {
    const best = BEST[group]?.[sx]?.[level]?.[p] ?? BEST.member[sx][level]?.[p], assumed = best * Math.min(+weightKg || 0, BODY.cap[sx]) * ageShare(age); if (!(assumed > 0)) continue;
    const sets = recent(sessions, p, now);
    const near = sets.some(s => (s.rir != null && s.rir <= 1) || s.reps < s.target) || new Set(sets.map(s => new Date(s.at).toDateString())).size > 1; // [J] a lift is known from a set close to the limit, or from two days of training it: one light first day says nothing
    const all = [...(told[p] ? [told[p]] : []), ...(near || told[p] ? sets : [])].filter(s => pos(s.kg) && pos(s.reps)).map(s => s.kg * (1 + (Math.min(20, s.reps) + Math.min(4, Math.max(0, +s.rir || 0))) / 30));
    if (all.length) out = Math.min(out, Math.max(...all) / assumed);
  }
  return out;
}
/** The first weight in kg before rounding, or null when there is not enough to go on. Sex not given: the lighter column. Age not known: the oldest step. */
export function bodyKg(id, { sex = null, level = null, group = 'member', weightKg, age, target = 8 } = {}) {
  const sx = sex === 'male' ? 'male' : 'female', kg = +weightKg, yrs = +age || 0;
  if (!(kg >= 30 && kg <= 300) || (yrs > 0 && yrs < 18)) return null;
  const strong = BEST[group]?.[sx]?.[level]?.[id], best = (group !== 'member' && strong) || BEST.member[sx][level]?.[id]; if (!best) return null;
  const reps = +target || 8, share = group !== 'member' && strong && reps <= BODY.lowReps ? BODY.lowRepShare : BODY.share;
  const part = Math.floor(best * share * 20 + 1e-9) / 20; // down to 5 % of body weight
  const high = reps > 8 ? (1 + 8 / 30) / (1 + reps / 30) : 1; // longer sets: lighter. Shorter ones never heavier.
  return Math.min(kg, BODY.cap[sx]) * part * high * ageShare(yrs);
}
/** First weight on the bar from body weight: { kg, from: 'body', strong }, or null (not allowed, or lighter than the empty bar). */
export function bodyStart(id, { item, allowed = false, unit = 'kg', micro = false, scale = 1, ...who } = {}) {
  const own = allowed === true ? bodyKg(id, who) : null, raw = own == null ? null : own * Math.min(1, scale);
  return raw == null || raw < barOf(unit) - 1e-9 ? null : { kg: floorLoad(raw, liftClass(item), unit, micro), from: 'body', strong: !!(who.group && who.group !== 'member' && BIG3.includes(id)) };
}
/** Is the empty bar itself more than this person's first weight? Then the dumbbell version comes first. */
export const barTooHeavy = (id, who, unit = 'kg') => { const raw = bodyKg(id, who); return raw != null && raw < barOf(unit) - 1e-9; };
export const DB_OF = Object.freeze({ dbBench: 'benchPress', dbShoulderPress: 'press', dbRow: 'bentRow' });
/** The dumbbell in one hand for those: half of the bar's number, 4 kg at least. null when the bar is fine. */
export function pairKg(id, who, unit = 'kg') { const bar = DB_OF[id]; return bar && barTooHeavy(bar, who, unit) ? Math.max(4, bodyKg(bar, who) / 2) : null; }
/** Build-up sets before a weight nobody has tested: never straight to it. [J] approved by QK, 28 Dec 2026 */
export const BUILD = Object.freeze({ member: [[.5, 8], [.75, 5]], strong: [[.5, 5], [.75, 3], [.9, 1]] });
export function buildUp(kg, { strong = false, reps = 8, cls, unit = 'kg', micro = false } = {}) {
  const out = []; if (!pos(kg)) return out;
  for (const [f, r] of BUILD[strong ? 'strong' : 'member']) {
    const w = Math.max(barOf(unit), floorLoad(kg * f, cls, unit, micro));
    if (toUnit(kg - w, unit) > .01 && !(out.length && w <= out[out.length - 1].kg + .01)) out.push({ kg: w, reps: Math.min(r, Math.max(1, +reps || r)) });
  }
  return out;
}

/* ---------- The lift they typed: start a little below it (QK, 28 Dec 2026) ---------- */
// The set they typed is read as their best, so nothing left. Holding a load for several sets costs reps: in 32 trained
// women a 10-rep max could not be repeated for 3 sets with 1 minute of rest (Willardson et al. 2012, J Strength Cond Res
// 26(11):2939-45, doi:10.1519/JSC.0b013e3182430170). That supports the direction only: rests here are longer.
export const KNOWN = Object.freeze({ reserve: 2, perSet: 0.5, top: 0.95 }); // [J] reps left on the last set, extra per set before it, and never above 95 % of the typed weight
/** First working weight from a typed set (kg × reps) for `sets` × `target`: rounded down, never above 95 % of it. */
export function knownStart({ kg, reps, sets = 3, target = 8, item, unit = 'kg', micro = false } = {}) {
  if (!pos(kg) || !pos(reps)) return null;
  const left = KNOWN.reserve + KNOWN.perSet * Math.max(0, (+sets || 3) - 1), cls = liftClass(item);
  const w = floorLoad(Math.min(kg * (1 + reps / 30) / (1 + ((+target || 8) + left) / 30), kg * KNOWN.top), cls, unit, micro);
  return cls?.startsWith('big') ? Math.max(w, Math.min(kg, unit === 'lb' ? fromUnit(45, 'lb') : 20)) : w; // the empty bar is the least a bar lift can be
}

/** Does a weight set by hand count for today's plan? One first set after today's first set counts from tomorrow, as sets do:
 *  nothing changes the plan in the middle of a workout. since: when it was first set (a later change keeps it). */
export function weightCounts(o, sessions = [], now = Date.now()) {
  if (!(o?.kg > 0)) return false;
  const today = new Date(now).setHours(0, 0, 0, 0), first = Math.min(...sessions.filter(s => s && !s.demo && s.at >= today && s.at <= now).map(s => s.at));
  return !(Number.isFinite(first) && (o.since ?? o.at ?? 0) > first);
}

/* ---------- A beginner's first deadlift (QK, 28 Dec 2026) ---------- */
// An empty bar on the floor sits lower than a loaded one. Dumbbells instead, or the bar raised when there are none. [J]
export const HINGE = Object.freeze({ id: 'xStiffLeggedDumbbellDeadlift', reps: '8-10', rest: 120, raise: 'Raise the bar to mid-shin on blocks or rack pins.' });
/**
 * Runs AFTER the pain, equipment and health rules, on what they left: a deadlift they took out never comes back here.
 * ok(id): today's own rules for the dumbbell version. Stops from the day after a barbell deadlift is logged, or once a weight is set for it.
 */
export function beginnerHinge(items, { profile, sessions = [], override = {}, ok = () => false, now = Date.now() } = {}) {
  const today = new Date(now).setHours(0, 0, 0, 0); // today's own sets never change the plan in the middle of a workout
  if (!isBeginner(profile) || !items.some(it => it[0] === 'deadlift') || weightCounts(override.deadlift, sessions, now) || sessions.some(s => s.ex === 'deadlift' && !s.demo && s.at < today)) return items;
  const swap = ok(HINGE.id) && !items.some(it => it[0] === HINGE.id);
  return items.map(it => (it[0] !== 'deadlift' || /^Rehab/.test(it[4] || '') ? it : swap ? [HINGE.id, it[1], HINGE.reps, HINGE.rest, ...(/^Sport · /.test(it[4] || '') || it.length > 5 ? it.slice(4) : [])] : [it[0], it[1], it[2], it[3], HINGE.raise, ...it.slice(5)]));
}

/* ---------- A light weight for the Bulgarian split squat (QK, 28 Dec 2026: "add a light split squat weight") ---------- */
// The library lists its bench, so the app saw no weight in it. 4 kg in EACH hand is the app's lightest first dumbbell. [J] approved by QK, 28 Dec 2026
export const SPLIT = Object.freeze({ id: 'bulgarian', ids: Object.freeze(['bulgarian', 'chairBulgarian']), kg: 4, as: 'Dumbbells' });
/** The exercise as the weight rules should see it: with dumbbells, or as it is (bodyweight). Every other lift is untouched.
 *  used: a weight is already logged or set for it, so the ordinary limits for a dumbbell lift take over. */
export function withLoad(item, { dumbbells = false, beginner = true, safe = false, used = false } = {}) {
  return SPLIT.ids.includes(item?.id) && dumbbells && (used || (!beginner && safe)) ? { ...item, equipment: SPLIT.as } : item;
}
