// Food suggestions that learn (audit fixes, 23 Dec 2026; QK: "learns behaviour over time"). The plan already learns
// taste from picks and swaps (js/foodmemory.js). This adds the one-tap ideas: what she actually logs comes first, and an
// idea she keeps passing over stops being offered. Every change is small, says why in one line, and can be undone.
// A learned change only re-orders or removes an idea. It never adds a food her rules, the halal setting or a condition
// guard keep out: the caller passes `allow`, and anything it refuses stays refused.
// [J] all thresholds below are product judgement, not research: listed in docs/clinical-review/nutrition.md as such.
// Stored in S.food.learn = { off?: true, seen: { ideaKey: { days: ['YYYY-MM-DD'], taps: n } }, undone: { noteId: at } }.
// Pure: no DOM or clock (pass now).
const DAY = 864e5;
export const RULES = Object.freeze({ repeatDays: 28, repeatMin: 3, skipShownDays: 5, skipWindowDays: 30, keepDays: 60 });
const pad = n => String(n).padStart(2, '0');
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const keyOf = ref => (ref ? `${ref.t}:${ref.id}` : '');
const store = S => ((S.food ||= {}).learn ||= { seen: {}, undone: {} });
export const isOn = S => S?.food?.learn?.off !== true;
export function setOn(S, on) { store(S).off = on ? undefined : true; if (on) delete store(S).off; return isOn(S); }

/** On how many of the last 28 days each food was logged: Map "t:id" → days. Deleted and demo entries do not count. */
export function repeats(log = [], now = Date.now()) {
  const since = now - RULES.repeatDays * DAY, by = new Map();
  for (const e of log) {
    if (!e?.ref || e.deleted || e.demo || !(e.at >= since && e.at <= now)) continue;
    const k = keyOf(e.ref); (by.get(k) || by.set(k, new Set()).get(k)).add(dayKey(e.at));
  }
  return new Map([...by].map(([k, v]) => [k, v.size]));
}
/** How often she logs this food: 0 when it is not a regular (fewer than 3 days in 28). */
export const prefer = (S, now = Date.now()) => { const r = isOn(S) ? repeats(S?.food?.log || [], now) : new Map(); return ref => { const n = r.get(keyOf(ref)) || 0; return n >= RULES.repeatMin ? n : 0; }; };

/** Record that these ideas were shown today (once a day each), and trim old days. */
export function noteShown(S, ideas = [], now = Date.now()) {
  const st = store(S), today = dayKey(now), cut = dayKey(now - RULES.keepDays * DAY); let changed = false;
  for (const i of ideas) {
    const k = i.key || keyOf(i.ref) || i.id; if (!k) continue;
    const s = (st.seen[k] ||= { days: [], taps: 0 });
    if (!s.days.includes(today)) { s.days.push(today); s.days = s.days.filter(d => d >= cut); changed = true; }
  }
  return changed;
}
/** She tapped an idea: it is not a skipped one. */
export function noteTapped(S, idea) { const k = idea?.key || keyOf(idea?.ref) || idea?.id; if (!k) return; const s = (store(S).seen[k] ||= { days: [], taps: 0 }); s.taps = (s.taps || 0) + 1; s.lastTap = Date.now(); }
/** Ideas shown on 5 or more days in the last 30, never tapped and never logged in that time. */
export function skipped(S, now = Date.now()) {
  const st = S?.food?.learn; if (!st?.seen) return [];
  const cut = dayKey(now - RULES.skipWindowDays * DAY), rep = repeats(S.food.log || [], now);
  return Object.entries(st.seen).filter(([k, s]) => !(s.taps > 0) && (s.days || []).filter(d => d >= cut).length >= RULES.skipShownDays && !rep.get(k)).map(([k]) => k);
}
/**
 * Apply what was learned to a list of one-tap ideas.
 * ideas: [{ id, label, ref }]; o: { now, allow(ref) → boolean (rules, halal and condition guards), min (never go below this many) }
 * @returns { ideas, notes: [{ id, text }] }   notes: one line per change, each undoable with undo(S, id)
 */
export function adjust(S, ideas = [], o = {}) {
  const now = o.now ?? Date.now(), allow = o.allow || (() => true), list = ideas.filter(i => allow(i.ref));
  if (!isOn(S) || !list.length) return { ideas: list, notes: [] };
  const st = store(S), undone = st.undone || {}, notes = [], pref = prefer(S, now), skip = new Set(skipped(S, now));
  let out = list;
  const drop = out.filter(i => skip.has(keyOf(i.ref)) && !undone[`skip:${keyOf(i.ref)}`]);
  if (drop.length && out.length - drop.length >= (o.min ?? 1)) {
    out = out.filter(i => !drop.includes(i));
    for (const i of drop) notes.push({ id: `skip:${keyOf(i.ref)}`, text: `${i.label} was offered on ${RULES.skipShownDays} days and never picked, so the app stopped offering it.` });
  }
  const lead = out.filter(i => pref(i.ref) > 0 && !undone[`lead:${keyOf(i.ref)}`]).sort((a, b) => pref(b.ref) - pref(a.ref));
  if (lead.length && out.indexOf(lead[0]) > 0) {
    out = [...lead, ...out.filter(i => !lead.includes(i))];
    notes.push({ id: `lead:${keyOf(lead[0].ref)}`, text: `${lead[0].label} comes first because you logged it on ${pref(lead[0].ref)} of the last ${RULES.repeatDays} days.` });
  }
  return { ideas: out, notes };
}
/** Everything the app would currently change, for the "What the app has learned" list: [{ id, text }]. */
export function summary(S, ideas = [], o = {}) { return adjust(S, ideas, { ...o, min: 0 }).notes; }
/** Put one learned change back. */
export function undo(S, id) { (store(S).undone ||= {})[id] = Date.now(); if (id.startsWith('skip:')) delete store(S).seen[id.slice(5)]; }
/** Forget everything learned here. */
export function forget(S) { if (S.food) S.food.learn = { seen: {}, undone: {}, ...(S.food.learn?.off ? { off: true } : {}) }; }
