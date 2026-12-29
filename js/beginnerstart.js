// A beginner's first bar lifts start lighter than 20 kg (28 Dec 2026, QK: "start beginners lighter than 20 kg"). An empty
// bar cannot weigh less than itself, so the lift is swapped for its dumbbell version, then a machine, bands or bodyweight,
// and the bar comes back once the lighter version shows they can hold it.
//  - 50 untrained women pressed 35 kg once on average, SD 7-9 (Pedersen et al. 2022, BMC Sports Sci Med Rehabil 14:87,
//    doi:10.1186/s13102-022-00481-7), so a 20 kg bar is over half of the average best and near the limit for the weakest.
//  - 30 new lifters left to choose took 42-57 % of their best (Glass & Stanton 2004, J Strength Cond Res 18(2):324-7,
//    doi:10.1519/R-12482.1, abstract read).
//  - Dumbbells: 17 % less than the bar for the same best, 12 trained men (Saeterbakken et al. 2011, J Sports Sci
//    29(5):533-8, doi:10.1080/02640414.2010.543916, abstract read). So 20 kg in dumbbells is not easier than a 20 kg bar.
// Which exercise replaces which, the reps, and when the bar comes back are judgement [J], for QK's review.
import { isBeginner } from './train-guard.js';
import { liftClass } from './progression.js';
import { weightCounts } from './startweight.js';

/** Lighter versions by movement, best first. The first one today's own rules allow is used. */
export const LADDER = Object.freeze({
  squat: ['gobletSquat', 'xBodyweightSquat'],
  bench: ['dbBench', 'machinePress', 'inclinePushUp', 'xWideInclinePushUp', 'xCloseGripInclinePushUp'],
  incline: ['inclinePress', 'dbBench', 'machinePress', 'inclinePushUp', 'xWideInclinePushUp', 'xCloseGripInclinePushUp'],
  press: ['dbShoulderPress', 'xMachineShoulderPress', 'xBandedShoulderPress', 'xCloseGripInclinePushUp', 'xWideInclinePushUp'],
  row: ['dbRow', 'chestRow', 'bandSeatedRow', 'xInvertedRow'],
  rdl: ['xStiffLeggedDumbbellDeadlift', 'xBandGoodMorning', 'gluteBridge', 'singleLegBridge'],
  hipThrust: ['gluteBridge', 'xBandedHipThrust'],
});
export const BAR = Object.freeze({ kg: 20, days: 2, reps: 8, bwReps: 15 }); // [J] what brings the bar back: on 2 days, 8 reps with 20 kg in all, or 15 with bodyweight
export const LIGHT_BAR = 'Bar too heavy? Use a lighter bar, or tap Swap.';
export const GOBLET_KG = 8; // [J] approved by QK 28 Dec 2026 with the 4 kg starts: one dumbbell held in both hands, the same in all as the 4 kg in each hand a beginner starts with
/** Lifts with a dumbbell in each hand: a beginner's plan says so, or 4 kg reads as 4 kg in all. */
export const PAIR = Object.freeze(['dbBench', 'inclinePress', 'dbShoulderPress', 'xStiffLeggedDumbbellDeadlift']);
const ONE_WEIGHT = new Set(['gobletSquat']); // held as one dumbbell; every other dumbbell weight is per hand

/** The movement of a bar lift this rule covers, or null. The deadlift has its own rule (js/startweight.js). */
export function slotOf(id, lib) {
  const it = lib[id];
  if (!it || id === 'deadlift' || it.kind === 'olympic' || it.equipment !== 'Barbell' || !liftClass(it)?.startsWith('big')) return null;
  if (it.pattern === 'bench' && /incline/i.test(it.name)) return 'incline';
  return LADDER[it.pattern] ? it.pattern : null;
}
// Bands, or another movement standing in (push-ups for the overhead press, a bridge for the Romanian deadlift), say less
// about a 20 kg bar: 15 reps on two days brings the bar back too, so nobody is stuck, but with the lighter-bar line.
const SAME = { squat: ['squat'], bench: ['bench', 'pushUp'], incline: ['bench', 'pushUp'], press: ['press'], row: ['row'], rdl: ['rdl'], hipThrust: ['hipThrust'] };
/** Movements ready for the bar: { squat: 'yes' | 'line' }. */
export function readySlots(sessions = [], lib) {
  const yes = {}, line = {};
  for (const s of sessions) {
    if (!s || s.demo || s.type === 'W' || !(s.reps > 0)) continue;
    for (const [slot, ids] of Object.entries(LADDER)) {
      if (!ids.includes(s.ex)) continue;
      const eq = lib[s.ex]?.equipment, weak = eq === 'Band' || !SAME[slot].includes(lib[s.ex]?.pattern), load = (s.kg || 0) * (/Dumbbell/.test(eq) && !ONE_WEIGHT.has(s.ex) ? 2 : 1);
      const can = weak || ['Bodyweight', 'Bench'].includes(eq) ? s.reps >= BAR.bwReps : load >= BAR.kg - 0.01 && s.reps >= BAR.reps;
      if (can) ((weak ? line : yes)[slot] ||= new Set()).add(new Date(s.at).toDateString());
    }
  }
  const out = {};
  for (const k of Object.keys(LADDER)) if (yes[k]?.size >= BAR.days) out[k] = 'yes'; else if (line[k]?.size >= BAR.days) out[k] = 'line';
  return out;
}
/** Sets from before today: today's never change the plan in the middle of a workout. */
const earlier = (sessions, now) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return (sessions || []).filter(s => s && s.at < +d); };
const top = reps => +(String(reps).match(/\d+/g) || [0]).pop();
/**
 * Runs AFTER the pain, equipment and health rules, on what they left. ok(id): today's own rules for the lighter version.
 * A bar lift they have logged, or set a weight for, is never changed.
 */
export function lighterStart(items, { profile, sessions: all = [], override = {}, lib, ok = () => false, tooHeavy = () => false, now = Date.now() } = {}) {
  // tooHeavy(id): not a beginner, but 20 kg is more than their own first weight for this lift (js/startweight.js barTooHeavy, QK 28 Dec 2026).
  const newb = isBeginner(profile), mine = id => !!slotOf(id, lib) && (newb || tooHeavy(id));
  if (!items.some(it => mine(it[0]))) return items;
  const sessions = earlier(all, now), own = new Set(sessions.filter(s => !s.demo && s.kg > 0).map(s => s.ex)), ready = readySlots(sessions, lib);
  const used = new Set(items.map(it => it[0]));
  return items.map(it => {
    const slot = mine(it[0]) ? slotOf(it[0], lib) : null, tag = /^Sport · /.test(it[4] || '') ? it[4] : undefined;
    if (!slot || /^Rehab/.test(it[4] || '') || own.has(it[0]) || weightCounts(override[it[0]], all, now) || ready[slot] === 'yes') return it;
    const id = ready[slot] ? null : LADDER[slot].find(x => lib[x] && !used.has(x) && ok(x));
    if (!id) return [it[0], it[1], it[2], it[3], it[4] || LIGHT_BAR, ...it.slice(5)];
    used.add(id);
    const bw = ['Bodyweight', 'Bench', 'Band'].includes(lib[id].equipment);
    return [id, it[1], bw ? '10-15' : top(it[2]) < 8 ? '8-10' : it[2], it[3] > 120 ? 120 : it[3], ...(tag || it.length > 5 ? [tag, ...it.slice(5)] : [])];
  });
}
/* ---------- Russian twist: no weight first (QK approved 28 Dec 2026; it started at 10 kg) ---------- */
export const TWIST = Object.freeze({ id: 'russianTwist', kg: 4, days: 2, reps: 20 }); // [J] QK's coaching judgement: 4 kg is the next step, earned by two days of 20 reps ("two days of 20 reps is fine", 28 Dec 2026).
/** The exercise as the weight rules see it: bodyweight until every set reached 20 reps on two earlier days, then its plate.
 *  used: a weight is already logged or set, so it stays a weighted lift. safe: today's rules let this member's weights go up. */
export function twistLift(item, { sessions = [], used = false, safe = false, now = Date.now() } = {}) {
  if (item?.id !== TWIST.id || used) return item;
  const days = {};
  for (const s of earlier(sessions, now)) if (s.ex === TWIST.id && !s.demo && s.type !== 'W') (days[new Date(s.at).toDateString()] ||= []).push(+s.reps || 0);
  const full = Object.values(days).filter(d => Math.min(...d) >= TWIST.reps).length;
  return safe && full >= TWIST.days ? item : { ...item, equipment: 'Bodyweight' };
}
/** Changes whenever the answer above could: part of the day's cache key. */
export function startKey(all, override = {}, profile, lib, now = Date.now(), any = false) {
  if (!isBeginner(profile) && !any) return 0;
  const sessions = earlier(all, now);
  return [readySlots(sessions, lib), [...new Set(sessions.filter(s => !s.demo && s.kg > 0 && slotOf(s.ex, lib)).map(s => s.ex))], Object.keys(override || {}).filter(k => weightCounts(override[k], all || [], now))];
}
