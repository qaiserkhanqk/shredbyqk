// The one place training asks "which diet phase is this person in, and what does that mean for today?" (26 Dec 2026).
// Reads the state it is given and changes nothing. The phase comes from js/phase.js (food side), the rules from
// js/phase-train.js. Used by the day's brain, the learned adjustment and the new month's plan, so they cannot disagree.
import { phaseOf } from './phase.js';
import { readSignals } from './signals.js';
import { trainFor } from './phase-train.js';

const WEEK = 7 * 864e5;
const NAME = { cut: 'cut', break: 'break', reverse: 'reverse', maintain: 'hold', gain: 'build' };

export function trainPhase(S, now = Date.now()) {
  const p = S?.profile || {}, A = S?.food?.adapt || {}, P = S?.program || {};
  // Someone who has never set a food goal has no phase: training keeps its own rules.
  if (!p.dietGoal && !p.dietBreak && !['lose', 'gain'].includes(p.goal)) return trainFor({});
  const weights = [...(S.food?.weights || []), ...(S.scans || []).filter(x => x.weight).map(x => ({ at: x.at, kg: +x.weight }))];
  const phase = NAME[phaseOf(p, A, weights, now).id] || null;
  const start = P.blockStart || P.start, light = Math.max(+P.lightAt || 0, +P.lastDeload || 0);
  const lightWeek = (light > 0 && now - light < WEEK) || (start > 0 && Math.min(4, Math.floor((now - start) / WEEK) + 1) === 4);
  return trainFor({ phase, weeksIn: phase === 'reverse' && A.stepUp?.since ? (now - A.stepUp.since) / WEEK : 0, signals: readSignals(S, now), lightWeek });
}
