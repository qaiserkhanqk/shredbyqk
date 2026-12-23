// Mind paths: short multi-day programmes built from the library's tools. 23 Dec 2026 (software build-out, Mind). Pure.
//   stress7  a 7-step stress reset
//   sleep14  a 14-step sleep reset on the habits used in courses for insomnia: one wake time, a wind-down, "bed is
//            for sleep", and a sleep diary.
//
// NO PRESSURE, BY DESIGN. A path counts steps done, never days in a row. Nothing is "missed": a rest day, a sick day, a
// period day or a month away leaves the path exactly where it was, and the line on return is a welcome. One step a
// day at most, because the sleep steps need a night in between.
//
// TWO TIERS. Everything in PATHS is safer-by-default habit advice and is live. Limiting time in bed ("sleep
// restriction") is prescriptive: it is built complete below (restrictionPlan) and is switched off until a clinician
// has reviewed it (RULE_REVIEW, docs/clinical-review/mind.md). REVIEWED is empty and is filled only when a named
// clinician signs the rule off; no name is ever written here by the app's builders.
import { toolById, SOURCES } from './mind-lib.js';

export const REVIEWED = Object.freeze({ /* 'mind.sleep.restriction': { by: '', reg: '', on: '' } */ });
export const RULE_REVIEW = Object.freeze({
  'mind.sleep.restriction': 'Limiting time in bed to match sleep (sleep restriction): the window, its floor, who is left out, and when it widens.',
});
export const ruleApproved = id => !RULE_REVIEW[id] || !!(REVIEWED[id] && String(REVIEWED[id].by || '').trim());

const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const s = (title, text, extra = {}) => Object.freeze({ title, text, ...extra });

/** Each step: title, one or two plain sentences, and either a library tool (`tool`) or a screen to open (`go`). */
export const PATHS = Object.freeze({
  stress7: Object.freeze({ id: 'stress7', name: '7-step stress reset', about: 'One short tool a day. Find the two that suit you.', sources: ['fincham2023', 'ekers2014'],
    steps: Object.freeze([
      s('Slow breathing', 'Five minutes at six breaths a minute. Notice how you feel before and after.', { tool: 'breath' }),
      s('Come back to now', 'One minute of 5-4-3-2-1. Use it the next time your head is racing.', { tool: 'ground' }),
      s('Let the body go', 'Tense and release, hands to feet. Good before bed.', { tool: 'pmr' }),
      s('Park your worries', 'Write worries down as they come. Look at them once, at a set time.', { tool: 'worry' }),
      s('Look at one thought', 'Take one thought that stung this week. Look at it from both sides.', { tool: 'thought' }),
      s('One small step', 'Pick one small thing that matters to you, and do it today.', { tool: 'activate' }),
      s('Keep what worked', 'Name what you care about. Then pick the two tools you will keep using.', { tool: 'values' }),
    ]) }),
  sleep14: Object.freeze({ id: 'sleep14', name: '2-week sleep reset', about: 'Small habits, one at a time. A sleep diary shows what changes.', sources: ['trauer2015', 'steinmetz2024', 'windred2024', 'scullin2018'],
    steps: Object.freeze([
      s('Start a sleep diary', 'Add last night on the Sleep screen: bed time, wake time, hours. Do it each morning.', { go: 'sleep' }),
      s('Pick one wake time', 'Choose a wake time you can keep all seven days. A steady wake time anchors the rest.', { wake: true }),
      s('Set a wind-down', 'Start winding down about an hour before bed. Lights low, phone down.', { tool: 'winddown' }),
      s('Bed is for sleep', 'Go to bed when you feel sleepy, not just because it is late. Keep work, food and scrolling out of bed.'),
      s('If you cannot sleep', 'Lying awake a long while? Get up if it is safe to. Do something quiet in low light. Go back when sleepy.'),
      s('Morning light', 'Get outside, or by a bright window, soon after you wake. Our judgement: no study was read for this step.'),
      s('Caffeine and late meals', 'Keep coffee, tea and energy drinks to the first half of your day. Leave a gap after a heavy meal. Our judgement.'),
      s('Relax the body', 'Do the muscle relaxation in the evening, before you get into bed.', { tool: 'pmr' }),
      s('Worry earlier', 'Give worries their slot in the early evening, so bed is not the first quiet moment.', { tool: 'worry' }),
      s('Tomorrow\'s list', 'Five minutes writing tomorrow\'s tasks before bed. In one small study people fell asleep sooner.', { tool: 'winddown' }),
      s('Read your week', 'Open the Sleep screen. Look at how steady your bed and wake times were.', { go: 'sleep' }),
      s('Naps', 'If you nap, keep it short and before mid-afternoon. Our judgement.'),
      s('After a bad night', 'Keep your wake time. Take an easier day if you want one. Do not chase sleep with a long lie-in.'),
      s('Keep what worked', 'Pick two habits to keep. If sleep is still poor most nights, a doctor can help. A course with a trained person is the usual next step.'),
    ]) }),
});
export const PATH_IDS = Object.freeze(Object.keys(PATHS));
export const pathById = id => PATHS[id] || null;
/** "Why?" lines for a path: each source with what it found. */
export const pathWhy = p => p.sources.map(k => SOURCES[k]).filter(Boolean).map(x => `${x.cite} (PMID ${x.pmid}). ${x.found}`);

const st = S => (S.mindLib = S.mindLib && typeof S.mindLib === 'object' ? S.mindLib : {});
const cur = S => { const p = S?.mindLib?.path; return p && PATHS[p.id] && Array.isArray(p.done) ? p : null; };

/** Begin a path (or carry on with the same one). Starting another path puts the current one away, with its place kept. */
export function start(S, id, now = Date.now()) {
  if (!PATHS[id]) return false;
  const m = st(S), c = cur(S);
  if (c?.id === id) return true;
  if (c) m.shelf = { ...(m.shelf || {}), [c.id]: c };
  m.path = m.shelf?.[id] || { id, startedAt: now, done: [] };
  if (m.shelf?.[id]) { const { [id]: _back, ...rest } = m.shelf; m.shelf = rest; }
  return true;
}
/** Put the current path away. Its place is kept, so it can be picked up again. */
export function putAway(S) { const m = st(S), c = cur(S); if (!c) return false; m.shelf = { ...(m.shelf || {}), [c.id]: c }; m.path = null; return true; }
/** Where a path was left on the shelf: steps done, or null. */
export const shelved = (S, id) => { const p = S?.mindLib?.shelf?.[id]; return p && Array.isArray(p.done) ? p.done.length : null; };

/**
 * Where she is. null with no path. { path, i (0-based next step), n, step, doneToday, finished, away (whole days since
 * the last step, or since the start), line }. `line` is the one sentence the screen shows; it never counts days missed.
 */
export function today(S, now = Date.now()) {
  const c = cur(S); if (!c) return null;
  const path = PATHS[c.id], steps = stepsFor(c.id), n = steps.length, i = Math.min(c.done.length, n), finished = i >= n, last = c.done[c.done.length - 1] || null;
  const doneToday = !!last && last.day === dayKey(now), away = Math.max(0, Math.floor((now - (last ? last.at : c.startedAt)) / 864e5));
  const line = finished ? `All ${n} steps done. Keep the ones that helped.`
    : doneToday ? 'That is today\'s step. The next one is here tomorrow, or whenever you come back.'
    : i === 0 ? `Step 1 of ${n} is ready when you are.`
    : away >= 2 ? `Welcome back. Step ${i + 1} of ${n} is where you left it.`
    : `Step ${i + 1} of ${n} is ready when you are.`;
  return { path, i, n, step: finished ? null : steps[i], doneToday, finished, away, line };
}
/** Mark today's step done. One a day; a second tap the same day changes nothing. */
export function complete(S, now = Date.now()) {
  const t = today(S, now); if (!t || t.finished || t.doneToday) return false;
  const m = st(S); m.path = { ...m.path, done: [...m.path.done, { i: t.i, at: now, day: dayKey(now) }] };
  if (m.path.done.length >= t.n) m.pathsDone = [...(m.pathsDone || []), { id: t.path.id, at: now }].slice(-20);
  return true;
}
/** Undo for the step marked today. */
export function undoToday(S, now = Date.now()) {
  const c = cur(S), last = c?.done[c.done.length - 1]; if (!last || last.day !== dayKey(now)) return false;
  const m = st(S); m.path = { ...c, done: c.done.slice(0, -1) };
  if (c.done.length >= stepsFor(c.id).length) m.pathsDone = (m.pathsDone || []).filter(x => !(x.id === c.id && x.at === last.at));
  return true;
}
/** The library tool behind today's step, for "what to show first" (js/mind-learn.js). */
export const todayTool = (S, now = Date.now()) => { const t = today(S, now); return t && !t.finished && !t.doneToday && t.step.tool && toolById(t.step.tool) ? t.step.tool : null; };

/* ---------- Her chosen wake time (sleep14, step 2) ---------- */
const CLOCK = /^([01]?\d|2[0-3]):([0-5]\d)$/;
export function setWake(S, hhmm) { if (!CLOCK.test(String(hhmm || ''))) return false; st(S).wake = String(hhmm).padStart(5, '0'); return true; }
export const wake = S => (CLOCK.test(String(S?.mindLib?.wake || '')) ? S.mindLib.wake : null);

/* ---------- Limiting time in bed: BUILT, NOT LIVE (rule mind.sleep.restriction) ----------
 * Why it is held: it deliberately shortens time in bed, which causes daytime sleepiness at first. That is a risk for
 * driving and machine work, in pregnancy, with epilepsy or bipolar disorder, and for the young. A clinician must set
 * the numbers and the list of who is left out before any member sees it.
 * What the evidence says: it is the most effective single part of the course (Steinmetz 2024, PMID 39504928), and a
 * nurse-led version worked in general practice (Kyle 2023, PMID 37573859). Neither abstract gives the numbers below,
 * so every number here is a placeholder judgement [J] for the reviewer to replace. */
export const RESTRICT = Object.freeze({
  minNights: 7,      // [J] diary nights needed before a window is worked out
  floorH: 5.5,       // [J] the window is never shorter than this
  ceilingH: 9,       // [J] nor longer than this
  roundMin: 15,      // [J] the window is rounded to a quarter of an hour
  adultAge: 18,      // adults only
  leftOut: Object.freeze(['pregnant', 'epilepsy', 'bipolar', 'sleepApnoea', 'shiftWork', 'drivesForWork']), // [J] flags that stop the step
});
/**
 * The time-in-bed window from her diary. Held unless the rule is approved (the test passes `approved` to check the sums).
 * @param nights [{ h }] diary nights, newest last; @param o { wake: 'HH:MM', age, flags: Set|array, approved }
 * @returns { status: 'held' | 'left-out' | 'few' | 'no-wake' | 'ready', windowH, bed, wake, reason? }
 */
export function restrictionPlan(nights, { wake: w = null, age = null, flags = [], approved = ruleApproved('mind.sleep.restriction') } = {}) {
  if (!approved) return { status: 'held', reason: 'Waiting for a clinician\'s review.' };
  const f = new Set(flags);
  if (!(Number.isFinite(age) && age >= RESTRICT.adultAge)) return { status: 'left-out', reason: 'Adults only.' };
  const hit = RESTRICT.leftOut.find(x => f.has(x)); if (hit) return { status: 'left-out', reason: hit };
  const hs = (nights || []).map(n => +n?.h).filter(h => Number.isFinite(h) && h > 0).slice(-14);
  if (hs.length < RESTRICT.minNights) return { status: 'few', have: hs.length, need: RESTRICT.minNights };
  const m = CLOCK.exec(String(w || '')); if (!m) return { status: 'no-wake' };
  const avg = hs.reduce((a, b) => a + b, 0) / hs.length, q = RESTRICT.roundMin / 60;
  const windowH = Math.min(RESTRICT.ceilingH, Math.max(RESTRICT.floorH, Math.round(avg / q) * q));
  const wakeMin = +m[1] * 60 + +m[2], bedMin = ((wakeMin - windowH * 60) % 1440 + 1440) % 1440;
  const hhmm = x => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(Math.round(x % 60)).padStart(2, '0')}`;
  return { status: 'ready', windowH, bed: hhmm(bedMin), wake: hhmm(wakeMin), avgH: Math.round(avg * 100) / 100 };
}
/** The steps a member sees. The held step is not in the list at all until the rule is approved. */
export function stepsFor(id, { approved = ruleApproved('mind.sleep.restriction') } = {}) {
  const p = PATHS[id]; if (!p) return [];
  if (id !== 'sleep14' || !approved) return p.steps;
  const extra = s('Match time in bed to your sleep', 'A set bed time worked out from your diary. Follow it only as your clinician advised.', { restriction: true });
  return [...p.steps.slice(0, 11), extra, ...p.steps.slice(11)];
}
