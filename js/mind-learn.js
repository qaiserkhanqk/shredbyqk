// Mind learns: which library tool to put first, from the time of day, what she used and what she said helped.
// 23 Dec 2026 (software build-out, Mind). Pure. It extends the existing "what helped" learning (js/mind-adapt.js LEARN,
// js/helpnow.js S.mindTools): the same three numbers decide, and the same switch turns it off.
//
// WHAT THIS FILE NEVER DOES. It never reorders or hides Help now, "talk to a person" or the care card: it only picks
// one library tool to show first, in the library's own row, which sits below all three. While the care card is up it
// suggests nothing. It reads moods only through js/mood.js careDue; it changes no trigger.
//
// Saved: S.mindLib.uses, on this phone only (js/owner.js; tests/privacy-payloads.test.mjs "never" list).
import { LEARN, learningOn, setLearning } from './mind-adapt.js';
import { TOOLS, toolById } from './mind-lib.js';

/** Numbers, and where each comes from.
 *  minAnswers / minBetterShare / worseMin: js/mind-adapt.js LEARN (3 answers, 6 in 10, 2 "worse"). Not new.
 *  slots: four parts of the day by the phone's clock [J]. night matches the wind-down's own hours (21:00 to 04:00).
 *  slotMin: 2 "better" answers in this part of the day before the line names the part of the day [J].
 *  keep: 200 uses kept [J]: storage housekeeping only. skipDays: "Not this one" hides a suggestion for 7 days [J]. */
export const RULES = Object.freeze({ ...LEARN, slotMin: 2, keep: 200, skipDays: 7 });
export const SLOTS = Object.freeze(['morning', 'day', 'evening', 'night']);
export const slotOf = now => { const h = new Date(now).getHours(); return h >= 21 || h < 4 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'day' : 'evening'; };
const SLOT_WORD = Object.freeze({ morning: 'mornings', day: 'afternoons', evening: 'evenings', night: 'nights' });
const SLOT_NOW = Object.freeze({ morning: 'the morning', day: 'the daytime', evening: 'the evening', night: 'late at night' });
const ANSWERS = Object.freeze(['better', 'same', 'worse', 'skip']);
/** Help now's own tallies count too (js/mind-adapt.js FROM_HELP names the same pairs). */
const FROM_HELP = Object.freeze({ rest: 'breath', worry: 'worry', step: 'activate' });
const DAY = 864e5;

const st = S => (S.mindLib = S.mindLib && typeof S.mindLib === 'object' ? S.mindLib : {});
const uses = S => (Array.isArray(S?.mindLib?.uses) ? S.mindLib.uses : []);

/** She opened a tool. Returns the use, so her answer can be attached to it. */
export function used(S, id, now = Date.now()) {
  if (!toolById(id)) return null;
  const m = st(S), u = { id, at: now, slot: slotOf(now), ans: null };
  m.uses = [...uses(S), u].slice(-RULES.keep);
  return u;
}
/** Her answer to "Did that help?" for the latest use of this tool. 'skip' is kept as no answer. */
export function answer(S, id, ans, now = Date.now()) {
  if (!ANSWERS.includes(ans) || !toolById(id)) return false;
  const list = uses(S), u = [...list].reverse().find(x => x.id === id && x.ans == null) || used(S, id, now);
  if (!u) return false;
  u.ans = ans === 'skip' ? null : ans; u.asked = true;
  return true;
}
/** A use still waiting for "Did that help?": the latest one, opened in the last 6 hours and not yet asked. */
export function pending(S, now = Date.now()) {
  const u = uses(S)[uses(S).length - 1];
  return u && !u.asked && now - u.at < 6 * 36e5 ? u.id : null;
}

/** Her answers for one tool: { better, same, worse, n, slotBetter, slotN } (the slot numbers are for `slot` only). */
export function tally(S, id, slot = null) {
  const t = { better: 0, same: 0, worse: 0, n: 0, slotBetter: 0, slotN: 0 };
  for (const u of uses(S)) if (u.id === id && u.ans) { t[u.ans]++; t.n++; if (slot && u.slot === slot) { t.slotN++; if (u.ans === 'better') t.slotBetter++; } }
  for (const [h, lib] of Object.entries(FROM_HELP)) if (lib === id) { const m = S?.mindTools?.[h]; if (m) for (const k of ['better', 'same', 'worse']) { const v = Math.max(0, Math.floor(+m[k] || 0)); t[k] += v; t.n += v; } }
  return t;
}
/** A tool she said made things worse, twice: never put first. */
export const avoided = (S, id) => tally(S, id).worse >= RULES.worseMin;
/** A tool she said helped: enough answers, and "better" for most of them. */
export function helpedTool(S, id) { const t = tally(S, id); return t.n >= RULES.minAnswers && t.better / t.n >= RULES.minBetterShare && t.worse < RULES.worseMin; }

const skipped = (S, id, now) => { const at = S?.mindLib?.skip?.[id]; return Number.isFinite(at) && now - at < RULES.skipDays * DAY; };
/** "Not this one": the suggestion steps aside for a week. Her answers are kept. */
export function notThisOne(S, id, now = Date.now()) { if (!toolById(id)) return false; const m = st(S); m.skip = { ...(m.skip || {}), [id]: now }; return true; }
/** Undo for "Not this one". */
export function bringBack(S, id) { const m = st(S); if (!m.skip?.[id]) return false; const { [id]: _gone, ...rest } = m.skip; m.skip = rest; return true; }

export { learningOn, setLearning };

/**
 * The one tool to show first, with one line saying why. null when nothing should be suggested.
 * @param ctx { careUp: the care card is showing, faith: she chose faith content, pathTool: today's step of her path }
 * @returns { id, tool, reason, basis: 'path' | 'helped' | 'time', learned: boolean } | null
 */
export function suggest(S, now = Date.now(), ctx = {}) {
  if (ctx.careUp) return null; // the care card speaks alone
  const slot = slotOf(now), list = TOOLS.filter(t => (t.kind !== 'faith' || ctx.faith) && !avoided(S, t.id) && !skipped(S, t.id, now));
  if (!list.length) return null;
  const pt = ctx.pathTool && list.find(t => t.id === ctx.pathTool);
  if (pt) return { id: pt.id, tool: pt, reason: 'Today\'s step in your path.', basis: 'path', learned: false };
  if (learningOn(S)) {
    const ranked = list.filter(t => helpedTool(S, t.id)).map(t => ({ t, y: tally(S, t.id, slot) }))
      .sort((a, b) => b.y.slotBetter - a.y.slotBetter || b.y.better / b.y.n - a.y.better / a.y.n || b.y.better - a.y.better);
    const top = ranked[0];
    if (top) {
      const y = top.y, bySlot = y.slotBetter >= RULES.slotMin;
      const reason = bySlot ? `You said it helped on ${y.slotBetter} of ${y.slotN} ${SLOT_WORD[slot]}.` : `You said it helped ${y.better} of ${y.n} times.`;
      return { id: top.t.id, tool: top.t, reason, basis: 'helped', learned: true };
    }
  }
  const fit = list.find(t => t.kind !== 'faith' && t.when.includes(slot)) || list[0];
  return { id: fit.id, tool: fit, reason: `A common pick for ${SLOT_NOW[slot]}.`, basis: 'time', learned: false };
}
/** The library list with the suggested tool first; the rest keep their own order. */
export function ordered(S, tools, now = Date.now(), ctx = {}) {
  const s = suggest(S, now, ctx); if (!s) return { tools, first: null };
  return { tools: [s.tool, ...tools.filter(t => t.id !== s.id)].filter(t => tools.includes(t)), first: s };
}
/** What she has told the app, in plain words, for the "What helped me" fold. Only tools with an answer. */
export function summary(S) {
  return TOOLS.map(t => ({ t, y: tally(S, t.id) })).filter(x => x.y.n > 0)
    .map(({ t, y }) => ({ id: t.id, name: t.name, line: `${t.name}: helped ${y.better} of ${y.n} ${y.n === 1 ? 'time' : 'times'}${y.worse ? `, felt worse ${y.worse}` : ''}.`, avoided: avoided(S, t.id) }));
}
