// Injury & Recovery brief §01 (QK, 25 Dec 2026), care helper: what the ONE daily card says and offers.
// Pure: no DOM, no storage, no network. js/ir-daily-ui.js draws it; js/app.js (renderRehabDashboard) gives it the
// plan, the exercise list it already built, and the answers of the existing safety paths. Tests: tests/ir-daily.test.mjs.
//
// The card answers "What do I do now?" with one main action. It decides nothing clinical:
//   - whether exercise may start is asked of the existing paths (js/rehab-stop.js exerciseBlock, and today's decision
//     DEC.mayDo('start-rehab') passed in as `may`). If either says no, or cannot be read, the card never offers Start.
//   - body part, side, phase name and count, goal, exercise count and equipment are read from the real plan. A fact
//     the plan does not hold is left off the card, never filled in.
import { exerciseBlock, rehabHolds } from './rehab-stop.js';
import { LIB } from './library.js';
import { goalOf, persistentPain, divergence } from './ir-care.js';

export const STATES = Object.freeze(['urgent', 'paused', 'held', 'first-test', 'morning', 'weekly', 'none', 'resting', 'ordinary']);
// Reasons from today's decision that stop a rehab start (the same list js/app.js rehabStopGuard uses), plus 'unknown':
// a decision that could not be read is treated as a no.
export const MAY_BLOCKS = Object.freeze(['unchecked', 'doctor', 'safety-stop', 'medical', 'warning', 'unknown']);

const AREA_KEY = Object.freeze({ 'Knee': 'aKnee', 'Shoulder': 'aShoulder', 'Lower back': 'aLowerBack', 'Upper back': 'aUpperBack', 'Neck': 'aNeck', 'Elbow': 'aElbow',
  'Wrist & hand': 'aWrist', 'Hip': 'aHip', 'Pelvis': 'aPelvis', 'Thigh': 'aThigh', 'Ankle & foot': 'aAnkle', 'Shin': 'aShin', 'General': 'aGeneral' });
const SIDED = new Set(['Knee', 'Shoulder', 'Elbow', 'Wrist & hand', 'Hip', 'Thigh', 'Ankle & foot', 'Shin']);
const EQUIP_KEY = Object.freeze({ Band: 'eBand', Dumbbell: 'eDumbbell', Dumbbells: 'eDumbbell', Barbell: 'eBarbell', Machine: 'eMachine', Cable: 'eCable', Bench: 'eBench', 'Hyperextension bench': 'eBench',
  Box: 'eBox', Step: 'eBox', Ball: 'eBall', Towel: 'eTowel', Chair: 'eChair', 'Exercise bike': 'eBike', 'Foam roller': 'eRoller', 'Pull-up bar': 'eBar' });
const NO_EQUIP = new Set(['None', 'Bodyweight', 'No equipment', 'Wall', '']);

/** Where it is, as text keys: { area: 'aKnee', side: 'left' | 'right' | null }. Side only for parts that have one. */
export function placeOf(cond, plan) {
  const area = AREA_KEY[cond?.area] || null;
  const side = SIDED.has(cond?.area) ? (plan?.injured === 'L' ? 'left' : plan?.injured === 'R' ? 'right' : null) : null;
  return { area, side };
}
/** Equipment the listed exercises need, as text keys, most used first. Things every home has are left out. */
export function equipmentOf(list = [], lib = LIB) {
  const n = new Map();
  for (const [id] of list) { const e = lib[id]?.equipment ?? ''; if (NO_EQUIP.has(e)) continue; const k = EQUIP_KEY[e] || 'eOther'; n.set(k, (n.get(k) || 0) + 1); }
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
}
/**
 * A rough length for the session, in minutes, from the dose text the plan already shows. [J] an estimate for planning
 * the day, shown with "about": a set of repetitions counts as 1 minute with its rest, a timed hold as its seconds plus
 * 30 s rest, a stated duration ("20 min") as itself (the lower figure of a range), anything unreadable as 2 minutes.
 * Returns null when there is nothing to add up.
 */
export function minutesOf(list = []) {
  if (!list.length) return null;
  let m = 0;
  for (const [, dose] of list) {
    const d = String(dose || '');
    const mins = /(\d+)(?:\s*[–-]\s*\d+)?\s*min/.exec(d), hold = /(\d+)\s*[×x]\s*(\d+)\s*s\b/.exec(d), sets = /(\d+)\s*[×x]\s*\d+/.exec(d), rounds = /(\d+)\s*rounds?\s*[×x]\s*(\d+)\s*s/.exec(d);
    if (mins) m += +mins[1];
    else if (rounds) m += (+rounds[1] * (+rounds[2] + 30)) / 60;
    else if (hold) m += (+hold[1] * (+hold[2] + 30)) / 60;
    else if (sets) m += +sets[1];
    else m += 2;
  }
  return Math.max(1, Math.round(m));
}

/**
 * ctx: { S, cond, list: [[id, dose]], firstTest, morningDue, weeklyDue, doneToday, week: { done, want, load }, limit,
 *        scan, gate, may: { ok, reason, text } | null, now, lib }
 * → { state, place, phase: { name, index, count }, goal, size: { n, minutes, equipment }, limit, week,
 *     main: { kind, key }, line: textKey | null, hold: { id, level, title, text } | null, showStart, demoted,
 *     persistent, review, unmonitored: true }
 * main.kind: 'start' | 'help' | 'tests' | 'morning' | 'weekly' | 'progress'.
 */
export function dailyCard(ctx = {}) {
  const S = ctx.S || {}, p = S.rehab?.active, c = ctx.cond;
  if (!p || !c) return null;
  const list = ctx.list || [], now = ctx.now ?? Date.now();
  const ph = c.phases?.[p.phase];
  const base = {
    place: placeOf(c, p),
    phase: ph ? { name: ph.name, index: p.phase + 1, count: c.phases.length } : null,
    goal: goalOf(p),
    size: { n: list.length, minutes: minutesOf(list), equipment: equipmentOf(list, ctx.lib || LIB) },
    limit: Number.isFinite(ctx.limit) ? ctx.limit : null,
    week: ctx.week && Number.isFinite(ctx.week.want) ? { done: Math.min(ctx.week.done || 0, 7), want: ctx.week.want, load: Math.max(ctx.week.done || 0, ctx.week.load || 0) } : null,
    persistent: persistentPain(p),
    review: divergence(p, { now }).diverges,
    unmonitored: true, // no provider is connected (js/ir-service.js); the card never implies anyone is watching
  };
  const out = (state, main, line, extra = {}) => ({ ...base, state, main, line, hold: null, showStart: main.kind === 'start', demoted: false, ...extra });

  // 1. Anything that stops exercise leads, and Start is not offered. Asked of the existing paths, never decided here.
  let block = null, holds = [];
  try { block = exerciseBlock(S, { scan: ctx.scan || null, gate: ctx.gate || null }); holds = rehabHolds(S, { scan: ctx.scan || null }); }
  catch { return out('held', { kind: 'help', key: 'sPausedBtn' }, 'sCheckLine', { hold: { id: 'check-failed', level: 'assess', title: '', text: '' } }); }
  if (block) {
    const emergency = block.level === 'emergency';
    // A pause that an emergency or urgent sign caused is an urgent state: the next step is the advice, not "paused".
    if (block.id === 'warning' || block.id === 'urgent' || (block.id === 'paused' && ['emergency', 'urgent'].includes(block.level))) return out('urgent', { kind: 'help', key: emergency ? 'sEmergencyBtn' : 'sUrgentBtn' }, 'sUrgentLine', { hold: block });
    if (block.id === 'paused') return out('paused', { kind: 'help', key: 'sPausedBtn' }, 'sPausedLine', { hold: block });
    return out('held', { kind: 'help', key: 'sPausedBtn' }, 'sHeldLine', { hold: block });
  }
  const may = ctx.may === undefined ? { ok: true } : ctx.may;
  if (!may || (!may.ok && MAY_BLOCKS.includes(may.reason))) return out('held', { kind: 'help', key: 'sPausedBtn' }, may ? 'sHeldLine' : 'sCheckLine', { hold: { id: may?.reason || 'unknown', level: 'assess', title: '', text: may?.text || '' } });

  // 2. One next step, in this order.
  if (ctx.firstTest) return out('first-test', { kind: 'tests', key: null }, 'sFirstLine');
  if (ctx.morningDue) return out('morning', { kind: 'morning', key: 'sMorningBtn' }, 'sMorningLine');
  if (ctx.weeklyDue) return out('weekly', { kind: 'weekly', key: 'sWeeklyBtn' }, 'sWeeklyLine');
  if (!list.length) return out('none', { kind: 'help', key: 'sNoneBtn' }, 'sNoneLine');
  if (ctx.doneToday) return out('resting', { kind: 'progress', key: 'sRestBtn' }, 'sDoneLine');
  if (base.week && base.week.load >= base.week.want) return out('resting', { kind: 'progress', key: 'sRestBtn' }, 'sWeekDoneLine');
  // A hold that does not stop exercise (review advised, ease off, restrictions) keeps its own notice first; Start stays
  // available but is no longer the filled button (js/rehab-now-ui.js already draws it that way).
  return out('ordinary', { kind: 'start', key: 'start' }, null, { demoted: holds.length > 0, hold: holds[0] || null });
}

/** Text keys for "Why this plan?", each with its values. Facts only; unknown things are said to be unknown. */
export function whyPlan(ctx = {}) {
  const S = ctx.S || {}, p = S.rehab?.active, c = ctx.cond; if (!p || !c) return [];
  const L = [], ph = c.phases?.[p.phase];
  if (p.diagnosed && p.confirmedBy) L.push(['whyConfirmed', p.confirmedBy]);
  else if (p.diagnosed) L.push(['whyFromYou']);
  else if (p.screened || c.general) L.push(['whyFromCheck']);
  else L.push(['whyFromPick']);
  if (ph) L.push(['whyPhase', p.phase + 1, c.phases.length, ph.name]);
  if (Number.isFinite(ctx.limit)) L.push(['whyPain', ctx.limit]);
  if (p.phase >= c.phases.length - 1) L.push(['whyLast']);
  else if (Array.isArray(ctx.unmet)) L.push(ctx.unmet.length ? ['whyNext', ...ctx.unmet.slice(0, 4)] : ['whyNextNone']);
  if (ctx.holdText) L.push(['whyHold', ctx.holdText]);
  if (persistentPain(p)) { L.push(['ppLine']); L.push(['ppLine2']); }
  if (!(p.strength || []).length) L.push(['whyUnknown', 'whyUnknownStrength']);
  L.push(['whyNobody']); L.push(['whyNobody2']); L.push(['whySources']);
  return L;
}
