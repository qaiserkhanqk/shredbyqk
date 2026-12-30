// Set techniques for muscle-building plans: slow lowering, pauses, rest-pause, clusters, drop sets, stretched half reps.
// (QK, 29 Dec 2026.) The app picks them; the member reads one short line on the exercise.
//
// WHAT THE EVIDENCE SAYS: with sets and effort matched, no technique reliably builds more muscle than ordinary hard
// sets. They save time or add variety, so no wording here may promise more growth. [E] PMID 41718208.
//   Drop sets: same size in half to a third of the time [E] 37523092. Rest-pause: same size at equal volume [E] 34260860.
//   Clusters: same size and strength, less fatigue [E] 33475986. Slow lowering: same size [E] 42709703; reps of
//   0.5-8 s are alike and over 10 s looks worse [E] 25601394. Stretched half reps: same as full range [E] 39959841.
// JUDGEMENT [J], no study sets these: which week and month each one appears in, the limits per session, week and muscle,
// counting one hard technique set as two ordinary sets, and every "who not" rule below.
// LEFT OUT on purpose: blood-flow restriction (needs screening and live supervision), overloaded lowering (needs a
// spotter or machine), pre-exhaustion (slightly less growth in its one trial, 42516618), giant sets (no trial found).
// Pure; tested by tests/techniques.test.mjs.
import { heavyCompound } from './worklog.js';

export const TECH = Object.freeze({
  tempo: { name: 'Slow lowering', text: 'Lower for 3 seconds, lift normally.' },
  pause: { name: 'Pause', text: 'Pause for 1 second at the bottom of each rep.' },
  cluster: { name: 'Cluster', text: 'Rest 20 seconds halfway through each set.' },
  fast: { name: 'Lift fast', text: 'Lower with control, then lift as fast as you can.' },
  restPause: { name: 'Rest-pause', text: 'Last set: stop with 1 rep left, rest 20 seconds, then do a few more.', hard: true },
  drop: { name: 'Drop set', text: 'Last set: stop with 1 rep left, take 20% off, then go again.', hard: true },
  partials: { name: 'Stretched half reps', text: 'Last set: half reps only, in the stretched half.', hard: true },
});
export const LIMITS = Object.freeze({ day: 2, week: 6, muscle: 2, control: 2, cluster: 2 }); // [J]

/** Goals these belong to. Strength, power, sport, fat-loss circuits and rehab keep plain sets. */
const GOALS = ['Muscle building', 'Muscle · home', 'Physique', 'Glutes', 'Gains', 'Power building'];
export const usesTechniques = def => GOALS.some(g => String(def?.goal || '').startsWith(g));
/** Strength plans get one cue instead: lift the heavy lifts with fast intent. Heavy lifting with fast intent is ordinary
 *  power practice (NSCA statement, PMID 36952649) [C]; showing it on these plans is [J]. */
const FAST_GOALS = ['Powerlifting', 'Strength'];
export const usesFastCue = def => FAST_GOALS.some(g => String(def?.goal || '').startsWith(g));
export const hasLines = def => usesTechniques(def) || usesFastCue(def);

const SMALL = ['curl', 'triExt', 'raise', 'fly', 'kneeExt', 'kneeFlex', 'calf'];
const STRETCH = ['calf', 'kneeFlex'];
const topRep = it => { const m = /^(\d+)(?:-(\d+))?$/.exec(String(it[2])); return m ? +(m[2] || m[1]) : 0; };
const gym = x => !!x && (x.kind || 'gym') === 'gym' && !x.hold && (!x.coach || x.coach === 'camera');
const steady = x => ['Machine', 'Cable'].includes(x.equipment);
const plain = it => !it[5] && !/^(Rehab|Sport · )/.test(it[4] || ''); // not in a superset, not rehab or sport work

/** May this exercise end on a hard technique set? Machines, cables and small moves only, never a heavy free-bar lift. */
export const hardOk = (it, lib) => { const x = lib[it[0]]; return gym(x) && plain(it) && it[1] >= 3 && topRep(it) >= 8 && !heavyCompound(x) && (steady(x) || SMALL.includes(x.pattern)); };

/** Who gets no hard technique (and no cluster): the same people the last-set rule holds back, plus high blood pressure. */
export const heldBack = (who = {}) => !!(who.beginner || who.minor || who.pregnant || who.pain || who.rehab || who.hold || who.bp || who.limited || who.ageUnknown); // limited: a condition or age rule against all-out efforts

/**
 * The week's techniques. They are chosen for the whole week so the weekly and per-muscle limits hold.
 * o: { lib, block (month, from 1), week (1-4), light, who, cutting, home }
 * @returns one map per day: [{ exerciseId: techniqueId }]
 */
export function weekTechniques(def, plan, { lib, block = 1, week = 1, light = false, who = {}, cutting = false, home = false } = {}) {
  const out = plan.map(() => ({}));
  if (usesFastCue(def)) {
    if (!light && !heldBack(who)) plan.forEach((d, i) => d.items.filter(it => heavyCompound(lib[it[0]]) && plain(it)).slice(0, 2).forEach(it => { out[i][it[0]] = 'fast'; }));
    return out;
  }
  if (!usesTechniques(def) || light || week === 4 || who.rehab || who.pain || who.hold) return out;
  const month = (block - 1) % 3, held = heldBack(who); // 0 control, 1 clusters and rest-pause, 2 drop sets

  // Control work suits everyone, and is all a beginner gets.
  if (month === 0 || held) {
    const id = held && month === 1 ? 'pause' : 'tempo';
    plan.forEach((d, i) => d.items.filter(it => gym(lib[it[0]]) && plain(it) && topRep(it) >= 6 && !heavyCompound(lib[it[0]])).slice(0, LIMITS.control).forEach(it => { out[i][it[0]] = id; }));
    return out;
  }
  if (week === 1) return out; // ordinary sets first, so the weights are found before anything is added

  if (month === 1) {
    let n = 0;
    plan.forEach((d, i) => { const it = d.items.find(x => heavyCompound(lib[x[0]]) && plain(x) && topRep(x) >= 4 && x[1] >= 3); if (it && n < LIMITS.cluster && !out.some(m => m[it[0]])) { out[i][it[0]] = 'cluster'; n++; } });
  }
  const perDay = cutting || week === 2 ? 1 : LIMITS.day, muscle = {}, count = plan.map(() => 0); let total = 0;
  // One a day first, then a second where the week still has room. The last exercises come first: least tiring to finish on.
  for (let round = 0; round < perDay; round++) plan.forEach((d, i) => {
    if (total >= LIMITS.week || count[i] > round) return;
    const it = [...d.items].reverse().find(x => hardOk(x, lib) && !out[i][x[0]] && (!cutting || SMALL.includes(lib[x[0]].pattern)) && (muscle[lib[x[0]].muscles?.[0]] || 0) < LIMITS.muscle);
    if (!it) return;
    const x = lib[it[0]], m = x.muscles?.[0];
    // At home there is often one pair of dumbbells, so the weight stays the same and the rest is short instead.
    out[i][it[0]] = month === 1 || home || !(steady(x) || x.equipment === 'Dumbbells') ? 'restPause' : round === 1 && STRETCH.includes(x.pattern) ? 'partials' : 'drop';
    muscle[m] = (muscle[m] || 0) + 1; count[i]++; total++;
  });
  return out;
}

/** Today's items with a drop or rest-pause set standing in for two ordinary ones, so the week's work stays level. */
export const withTechniques = (items, map = {}) => items.map(it => (['drop', 'restPause'].includes(map[it[0]]) && !it[5] && it[1] >= 3 ? /* paired by a time limit: no technique line, so no set removed */ [it[0], it[1] - 1, ...it.slice(2)] : it));
export const techniqueLine = (map, id) => TECH[map?.[id]]?.text || '';
