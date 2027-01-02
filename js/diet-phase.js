// The one decision about which diet phase comes next (QK, 26 Dec 2026: "this should be done by the app"). The member is
// never expected to know when to stop cutting, take a break, hold or build: the app reads the logs and offers ONE next
// step, and only a tap changes anything. Pure: no DOM, no storage.
//
// Who decides what, so no two parts of the app disagree:
//   js/adapt.js      the weekly check-in: food up or down inside a phase, goal weight reached, stepping up after a cut
//   js/phase.js      breakAdvice(): a diet break, from tiredness, stalls and weeks of real cutting
//   this file        every other change: end a long cut, hold, cut again, start or stop building; and the order of them all
//
// Evidence (docs/clinical-review/diet-phases.md has the table; each line marked [J] is a judgement, not a finding):
//  • No trial gives a longest safe cut. 16 weeks is one coaching company's limit, used here as [J]; 24 for much heavier
//    members [J], because the longest break trial in men with obesity ran 30 weeks (Byrne 2018).
//  • Hold for about two thirds of the cut, or half of a short one: coaching practice, [J].
//  • Straight to maintenance after a cut is the first choice. The one controlled comparison found no benefit from a slow
//    reverse (49 people, 15 weeks, p = 0.053; early conference report, many dropped out: PMC12381988). It stays available.
//  • Waist under half of height is NICE's line for health risk (NG246), used as the reason to stop building [J].
//  • No trial has tested an app that changes phases by itself. So: always an offer.
import * as N from './nutrition.js';
import { cutStartOf, activeBreak, steppingUp, massForHeight, intervalOf } from './phase.js';

const DAY = 864e5, WEEK = 7 * DAY;
export const LIMITS = Object.freeze({ cutWeeks: 16, cutWeeksHeavy: 24, heavy: 30, holdMin: 4, holdMax: 12, stable: 0.15, build: 16, buildMinForWaist: 4, waist: 0.5,
  restCut: 4, restHold: 8, restBuild: 12, stallWeeks: 6, oldest: 65, trainDays28: 8 });

/** Weeks of dieting in this whole cut, breaks taken out. dietFrom is set by note() and survives a diet break. */
export function dietWeeks(A = {}, weights = [], now = Date.now()) {
  const from = dietStart(A, weights, now);
  const rest = (A.breaks || []).filter(b => b.start >= from).reduce((a, b) => a + Math.max(0, Math.min(now, b.endedAt || b.end) - b.start), 0);
  return Math.max(0, (now - from - rest) / WEEK);
}
/** The day this whole cut began. Someone already cutting before this was recorded: the start of the block before their last break. */
function dietStart(A, weights, now) {
  if (A.dietFrom) return A.dietFrom;
  const from = cutStartOf(A, weights, now), b = (A.breaks || []).slice(-1)[0];
  return b && b.weeksCut > 0 && Math.abs((b.endedAt || b.end) - from) < DAY ? b.start - b.weeksCut * WEEK : from;
}
/** How long to hold after a cut of `weeks`. */
export const holdWeeks = weeks => Math.max(LIMITS.holdMin, Math.min(LIMITS.holdMax, Math.round(weeks * (weeks >= 8 ? 2 / 3 : 1 / 2))));

/**
 * Remember phase changes however they were made (a button, Muhammad, a dated goal, the check-in). Called on every render.
 * Without this a cut that ended outside "Your targets" kept its old start date and overstated the weeks. Returns true if
 * something changed.
 */
export function note({ profile, adapt: A, weights = [], now = Date.now() }) {
  const g = N.dietGoal(profile || {}), was = A.goalSeen;
  // A cut the app is holding (pregnancy, missed periods, underweight) is not dieting: the weeks start again when it lifts.
  if (g === 'lose' && was === 'lose') {
    const h = N.deficitHeld(profile, now), held = !!h && h !== 'break' && h !== 'hunger'; // a few hungry days are still the same diet
    if (held) { if (A.cutHeld) return false; A.cutHeld = now; return true; }
    if (A.cutHeld) { delete A.cutHeld; A.dietFrom = now; A.cutStart = now; return true; }
  } else delete A.cutHeld;
  if (was === g) { if (g === 'lose' && !A.dietFrom) { A.dietFrom = dietStart(A, weights, now); return true; } return false; }
  A.goalSeen = g;
  if (was === undefined) { // first look: nothing is assumed about the past
    if (g === 'lose') A.dietFrom ||= dietStart(A, weights, now);
    else if (g === 'gain') A.buildFrom = now;
    return true;
  }
  const cutFor = was === 'lose' ? dietWeeks(A, weights, now) : 0;
  delete A.hold; delete A.phaseRest;
  if (g === 'lose') { A.dietFrom = now; A.cutStart = now; } else { delete A.dietFrom; delete A.cutStart; }
  if (g === 'gain') A.buildFrom = now; else delete A.buildFrom;
  if (g === 'maintain' && (cutFor >= 4 || was === 'gain')) A.hold = { since: now, weeks: was === 'gain' ? LIMITS.holdMin : holdWeeks(cutFor), from: was === 'gain' ? 'build' : 'cut', more: !!A.moreToLose, ...(A.moreToLose > 1 ? { goalKg: A.moreToLose } : {}) };
  delete A.moreToLose;
  (A.phases ||= []).push({ id: g, at: now }); if (A.phases.length > 40) A.phases.splice(0, A.phases.length - 40);
  return true;
}

/** May the app offer a calorie cut to this person at all? The same holds as js/nutrition.js, plus an age line [J]. */
// GLP-1 medicines already lower appetite, and the prescriber sets the pace (2025 expert advisory, 10.1002/oby.24336).
const GLP1 = /\b(semaglutide|ozempic|wegovy|rybelsus|liraglutide|victoza|saxenda|tirzepatide|mounjaro|zepbound|dulaglutide|trulicity|exenatide|byetta)\b/i;
const onGlp1 = p => GLP1.test(p.medsAlso || '') || GLP1.test(typeof p.meds === 'string' ? p.meds : (Array.isArray(p.meds) ? p.meds : []).map(m => (typeof m === 'string' ? m : m?.name || '')).join(' '));
export function mayCut(p = {}, tdee = 1, now = Date.now()) {
  return !onGlp1(p) && !(+p.age >= LIMITS.oldest) && !N.ownHeld({ ...p, dietGoal: 'lose', dietBreak: null }, tdee || 1, now);
}

/**
 * The next phase to offer, or null (carry on). One answer.
 * o: { profile, adapt, weights, signals (js/signals.js), trendPct (% a week), breakAdv (js/phase.js breakAdvice), target
 *      (N.targets), whtr, goalKg, trainDays28, tired (js/phase-train.js tiredSigns length), rehab, ramadan, now }
 * → { to: 'break'|'hold'|'cut'|'build', title, line, yes, no, weeks?, kcal?, why }
 */
export function phaseNext(o = {}) {
  const p = o.profile || {}, A = o.adapt || {}, now = o.now ?? Date.now(), pct = o.trendPct, g = N.effectiveGoal(p, now);
  // Healing, fasting, pregnancy, under 18, underweight, missed periods, a break or a step-up already running: say nothing.
  if (o.rehab || o.ramadan || activeBreak(p, now) || +p.dietBreak?.until > now || steppingUp(A)) return null;
  if (N.dietGoal(p) === 'lose' && g !== 'lose') return null;
  const resting = A.phaseRest?.until > now ? A.phaseRest.to : null;
  const say = x => (resting && (resting === x.to) ? null : x);

  if (g === 'lose') {
    const wk = dietWeeks(A, o.weights || [], now), limit = (massForHeight(p) || 0) >= LIMITS.heavy ? LIMITS.cutWeeksHeavy : LIMITS.cutWeeks;
    const logged = (o.signals?.engagement?.foodDays14 ?? 0) >= 10, atFloor = o.target?.kcal > 0 && o.target?.floor > 0 && o.target.kcal <= o.target.floor + 50;
    const weeks = holdWeeks(wk);
    if (atFloor && logged && pct != null && pct > -LIMITS.stable && pct <= 0.25 && wk >= LIMITS.stallWeeks) {
      const x = say({ to: 'hold', why: 'floor', weeks, title: 'Time to stop cutting', line: `Your food is as low as the app goes, and your weight is steady. Eat more and hold for ${weeks} weeks.`, yes: 'Start holding', no: 'Not now' }); if (x) return x; }
    if (wk >= limit) {
      const x = say({ to: 'hold', why: 'long', weeks, title: `${Math.floor(wk)} weeks of cutting`, line: `That is a long cut. Hold your weight for ${weeks} weeks. Then the app looks again.`, yes: 'Start holding', no: 'Not now' }); if (x) return x; }
    const b = o.breakAdv;
    if (b?.due) return { to: 'break', why: b.why, weeks: b.weeks, kcal: b.kcal, title: 'Take a diet break', line: `${b.weeksCut} weeks of cutting${b.signs?.length ? `, and signs you are tired` : ''}. Eat more for ${b.weeks === 1 ? '1 week' : `${b.weeks} weeks`}, then carry on.`, yes: 'Start my break', no: 'Not now' };
    return null;
  }

  if (g === 'gain') {
    const wk = A.buildFrom ? (now - A.buildFrom) / WEEK : 0;
    if (o.whtr >= LIMITS.waist && wk >= LIMITS.buildMinForWaist) return say({ to: 'hold', why: 'waist', weeks: LIMITS.holdMin, title: 'Time to stop building', line: 'Your waist has reached half your height. Hold your weight for now.', yes: 'Start holding', no: 'Keep building' });
    if (wk >= LIMITS.build) return say({ to: 'hold', why: 'long-build', weeks: LIMITS.holdMin, title: `${Math.floor(wk)} weeks of building`, line: 'Good work. Hold your weight for 4 weeks. Then the app looks again.', yes: 'Start holding', no: 'Keep building' });
    return null;
  }

  // Holding. Someone who simply chose to stay the same has no hold record, and is never asked to change.
  const h = A.hold; if (!h || now - h.since < h.weeks * WEEK) return null;
  if (pct == null || Math.abs(pct) > LIMITS.stable) return null; // not settled, or not enough weigh-ins
  // Weight can drift down in a hold: someone already at the goal they set has nothing more to lose.
  const ws = (o.weights || []).filter(w => w.at > now - 14 * DAY), nowKg = ws.length ? ws.reduce((a, w) => a + w.kg, 0) / ws.length : +p.weightKg;
  const more = h.more && !(h.goalKg > 0 && nowKg <= h.goalKg);
  if ((more || o.whtr >= LIMITS.waist) && mayCut(p, o.target?.tdee, now)) return say({ to: 'cut', why: more ? 'more' : 'waist', title: 'Ready to lose again?', line: `You held steady for ${Math.floor((now - h.since) / WEEK)} weeks. Start a gentle cut?`, yes: 'Start cutting', no: 'Stay here' });
  if (!more && o.whtr > 0 && o.whtr < LIMITS.waist && (o.trainDays28 || 0) >= LIMITS.trainDays28 && !(o.tired >= 2) && !N.ownHeld(p, o.target?.tdee || 1, now))
    return say({ to: 'build', why: 'ready', title: 'Ready to build', line: 'Your weight is steady and you are training well. Eat a little more to build muscle?', yes: 'Start building', no: 'Stay here' });
  return null;
}

/**
 * The member tapped. choice: 'yes' | 'no'. A diet break is started by js/phase.js startBreak (the caller does it).
 * burn: the calories their own logs say they burn (js/energy.js), or null for the formula.
 * Returns the new phase id, or null when nothing changed.
 */
export function applyPhase({ profile: p, adapt: A, next, choice, weights = [], goalKg = null, burn = null, now = Date.now() }) {
  if (!next) return null;
  if (choice !== 'yes') {
    const wks = next.to === 'break' ? 2 : N.dietGoal(p) === 'gain' ? LIMITS.restBuild : next.to === 'hold' ? LIMITS.restCut : LIMITS.restHold;
    if (next.to === 'break') A.breakSnoozeUntil = now + wks * WEEK; else A.phaseRest = { to: next.to, until: now + wks * WEEK };
    return null;
  }
  if (next.to === 'break') return 'break';
  const last = weights[weights.length - 1]?.kg ?? +p.weightKg;
  if (next.to === 'hold') {
    if (N.dietGoal(p) === 'lose') A.moreToLose = goalKg > 0 ? (last > goalKg ? goalKg : false) : next.why !== 'floor';
    toMaintenance(p, burn, now);
  } else {
    clearKcal(p); p.goalPlan = null;
    if (next.to === 'cut') { p.dietGoal = 'lose'; p.pace = N.PACES[0].id; delete A.stepUp;
      // The goal weight they were heading for comes back; a cut offered because of the waist has none.
      if (next.why === 'more' && A.hold?.goalKg > 0) { p.goalKg = A.hold.goalKg; p.goalKgFor = 'lose'; } else { delete p.goalKg; delete p.goalKgFor; } }
    if (next.to === 'build') { p.dietGoal = 'gain'; p.gainPace = 'slow'; delete A.gainAck; }
  }
  note({ profile: p, adapt: A, weights, now });
  return next.to;
}
const clearKcal = p => { if (p.ownTargets?.kcal) { delete p.ownTargets.kcal; if (!Object.keys(p.ownTargets).length) delete p.ownTargets; } };
/** Food goes to the calories they burn: their own logs when known, else the formula. The same ±600 limit as the check-in. */
export function toMaintenance(p, burn = null, now = Date.now()) {
  clearKcal(p); p.dietGoal = 'maintain'; p.goalPlan = null; delete p.pace; p.kcalAdjust = 0;
  const m = N.maintenance(p); if (m && burn > 1000) p.kcalAdjust = Math.round(Math.max(-600, Math.min(600, burn - N.baseKcal(p, m.tdee, now))));
}

/** The phase as a small ring for the screen: a name, how far through, and a few words. Null when there is nothing to show. */
export function phaseRing({ profile: p = {}, adapt: A = {}, weights = [], now = Date.now() } = {}) {
  const b = activeBreak(p, now), wkOf = (n, of) => ({ week: Math.max(1, Math.floor(n) + 1), of, pct: Math.max(0.04, Math.min(1, n / of)) });
  if (b) return { id: 'break', name: 'Diet break', ...wkOf((now - b.start) / WEEK, Math.round((b.end - b.start) / WEEK)) };
  if (N.dietGoal(p) !== N.effectiveGoal(p, now)) return null;
  const g = N.effectiveGoal(p, now);
  if (g === 'lose' && steppingUp(A)) return { id: 'reverse', name: 'Eating back up', week: Math.floor((now - A.stepUp.since) / WEEK) + 1, of: null, pct: null };
  if (g === 'lose') return { id: 'cut', name: 'Cutting', ...wkOf(dietWeeks(A, weights, now), Math.max(intervalOf(p, A), (massForHeight(p) || 0) >= LIMITS.heavy ? LIMITS.cutWeeksHeavy : LIMITS.cutWeeks)) };
  if (g === 'gain') return A.buildFrom ? { id: 'build', name: 'Building', ...wkOf((now - A.buildFrom) / WEEK, LIMITS.build) } : null;
  const h = A.hold; return h ? { id: 'hold', name: 'Holding', ...(now - h.since < h.weeks * WEEK ? wkOf((now - h.since) / WEEK, h.weeks) : { week: null, of: null, pct: 1 }) } : null;
}

const KEEP = ['check', 'weigh', 'more', 'on-break', 'ramadan', 'cycle', 'unusual', 'settle', 'gaining', 'goal-reached', 'stepup', 'stepup-hold', 'stepup-done', 'gain-review'];
/** The weekly check-in with the phase change in it, so a member is asked one thing and not two. Breaks: js/phase.js withBreak. */
export function withPhase(decision, next) {
  if (!decision || !next || next.to === 'break' || KEEP.includes(decision.kind)) return decision;
  return { ...decision, kind: 'phase', next, title: next.title, message: next.line, choices: [{ id: 'phase', label: next.yes }, { id: 'phaseno', label: next.no }] };
}
