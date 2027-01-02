// Activity facts: one canonical record per real walk, whichever device saw it (Connected coaching brief §1 and §3,
// 17 Dec 2026). Home's wins line, the weekly review and the monthly story all read walks from here, so the same walk
// is counted once everywhere. Pure; no browser APIs; tested in tests/acts.test.mjs.
//
// Where walks come from (each source publishes its record once; nothing here copies them):
//   • S.acts.log        walks the person logged on the phone ("Log a walk"). Self-reported.
//   • S.walking.days    the brisk-walk timer (js/walking.js timerWalk). Recorded by the phone.
//   • S.outside         walks and hikes another app or a watch saved to Apple Health (js/outside.js). Recorded.
// How one walk seen twice becomes one:
//   • the same native id (Apple Health UUID) is the same walk;
//   • otherwise two walks that overlap in time for at least half of the shorter one (allowing 5 minutes either side
//     for a time typed by hand) are the same walk [J]. Two walks that do not overlap are two walks, even on one day.
// Corrections: S.acts.edits[sourceId] = { rev, at, date?, startMin?, mins?, deleted? }. An edit applies to the whole
//   group (so moving the phone entry also moves the watch copy) and the newest revision wins. A confirmed correction
//   always beats a recorded value. Deleting a walk keeps it deleted even if the watch sends it again.
// Time zones: each walk keeps the zone it happened in (S.acts.tz, stamped once on first sight by ingest()). A walk
//   logged in Dubai stays on its Dubai date after a trip to Lahore; periods never move because the phone moved.
// Missing is not zero: a week with no source at all is "no record", never "0 walks".
import { keyOf, addDays, mondayOf, occurred } from './evidence.js';
import { ACTIVITIES, label } from './outside.js';

export const ACTS_VERSION = 1;
const MIN = 60e3;
// [J] hand-typed walk times are rarely exact; 5 minutes either side still keeps an 8 a.m. and an 8 p.m. walk apart.
export const SLACK_MIN = 5;
// [J] shorter than 3 minutes is a tap by mistake or crossing a room; longer than 6 hours is not one walk.
export const WALK_MIN = 3, WALK_MAX = 360;
// [J] "after dinner": the walk starts within 2.5 hours after a meal logged as Dinner, on the same local day. A meal
//   logged later than the walk (typed in afterwards) gives no link, and then the words "after dinner" are not used.
export const AFTER_MEAL_MIN = 150;
// Kept small: tz stamps and seen markers never grow without limit.
export const TZ_KEEP = 600;
export const EVIDENCE = Object.freeze(['recorded', 'self-reported', 'estimated', 'reviewed-clinical', 'reference']);

const num = v => (v === null || v === undefined || v === '' || typeof v === 'boolean' ? null : Number.isFinite(+v) ? +v : null);
const WALK_KINDS = new Set(['walking', 'hiking', 'walk']);

/** Every walk record from every source, unmerged: [{ sid, start, end, mins, source, device, evidence, nativeId, tz }]. */
export function sources(S = {}, { now = Date.now() } = {}) {
  const out = [], tzs = S.acts?.tz || {};
  const push = (sid, start, mins, extra) => {
    start = num(start); mins = num(mins);
    if (start == null || mins == null || mins < WALK_MIN || mins > WALK_MAX) return;
    if (occurred(start, now) !== 'ok') return; // a future or impossible time is never a walk
    out.push({ sid, start, end: start + mins * MIN, mins: Math.round(mins), tz: extra.tz || tzs[sid] || null, nativeId: extra.nativeId || null, ...extra });
  };
  for (const w of S.acts?.log || []) {
    if (!w || w.kind !== 'walk' || !w.id || w.demo) continue;
    push(`log:${w.id}`, w.start, w.mins, { source: 'phone', device: w.device || 'phone', evidence: 'self-reported', tz: w.tz, nativeId: w.nativeId, loggedAt: w.at ?? null });
  }
  for (const [day, d] of Object.entries(S.walking?.days || {})) {
    for (const t of d?.timer || []) if (t) push(`timer:${t.start}`, t.start, t.minutes, { source: 'timer', device: 'phone', evidence: 'recorded', day });
  }
  for (const w of S.outside || []) {
    if (!w || !WALK_KINDS.has(w.activity)) continue;
    const start = num(w.start), end = num(w.end);
    if (start == null || end == null || end <= start) continue;
    const name = String(w.source || '');
    push(`health:${w.uuid || w.nativeId || `${start}|${end}`}`, start, num(w.mins) ?? (end - start) / MIN,
      { source: 'health', device: /watch/i.test(name) ? 'watch' : name || 'health', evidence: 'recorded', nativeId: w.uuid || w.nativeId });
  }
  return out;
}

/** Do two walk records describe the same walk? Same native id, or overlapping for half the shorter one. */
export function sameWalk(a, b) {
  if (a.nativeId && b.nativeId) return a.nativeId === b.nativeId;
  // Overlap with 5 minutes' slack on each record, at least half the shorter walk. Walks more than about 5 minutes apart
  // never join; a pause of a minute or two inside one walk does (it is one walk) [J].
  const s = SLACK_MIN * MIN, shorter = Math.min(a.end - a.start, b.end - b.start);
  return overlapCore(a, b) + 2 * s >= 0.5 * shorter;
}
// Raw overlap without slack, in ms (negative when there is a gap).
const overlapCore = (a, b) => Math.min(a.end, b.end) - Math.max(a.start, b.start);

/** Latest correction for a group (highest revision, then newest). */
function editFor(S, members) {
  const E = S.acts?.edits || {};
  return members.map(m => E[m.sid]).filter(Boolean).sort((a, b) => (b.rev || 0) - (a.rev || 0) || (b.at || 0) - (a.at || 0))[0] || null;
}

/**
 * Canonical walks: one per real walk, newest last. opts: { uid, now, tz (fallback zone), meals: false to skip the
 * dinner link }. Each: { id, uid, members: [sid], start, end, mins, localDate, week, month, tz, devices, sources,
 * evidence, edited, rev, deleted, afterMeal: { meal, at } | null, v }.
 */
export function walks(S = {}, { uid = 'local', now = Date.now(), tz, meals = true, includeDeleted = false } = {}) {
  const rows = sources(S, { now }).sort((a, b) => a.start - b.start || a.sid.localeCompare(b.sid));
  const groups = [];
  // Rows are sorted by start, so only groups that end after this row starts (less slack) can hold the same walk;
  // the same nativeId can match from anywhere, so those are looked up directly.
  const byNative = new Map(), open = [];
  for (const r of rows) {
    let g = r.nativeId != null ? byNative.get(r.nativeId) : null;
    if (!g) { for (let i = open.length - 1; i >= 0; i--) { if (open[i].end < r.start - 2 * SLACK_MIN * MIN) { open.splice(i, 1); continue; } if (open[i].g.some(m => sameWalk(m, r))) { g = open[i].g; break; } } }
    if (g) g.push(r); else { g = [r]; groups.push(g); open.push({ g, end: r.end }); }
    const o = open.find(x => x.g === g); if (o) o.end = Math.max(o.end, r.end);
    if (r.nativeId != null) byNative.set(r.nativeId, g);
  }
  const out = [], dinners = meals ? dinnerIndex(S, now) : null; // dinners grouped by day once, not scanned per walk
  for (const g of groups) {
    const rec = g.filter(m => m.evidence === 'recorded'), base = (rec.length ? rec : g).slice().sort((a, b) => b.mins - a.mins)[0];
    const zone = g.map(m => m.tz).find(Boolean) || tz || undefined;
    let start = Math.min(...g.map(m => m.start)), mins = base.mins, localDate = keyOf(start, zone);
    const ed = editFor(S, g);
    if (ed?.mins != null && num(ed.mins) >= WALK_MIN && num(ed.mins) <= WALK_MAX) mins = Math.round(num(ed.mins));
    if (ed?.date && /^\d{4}-\d{2}-\d{2}$/.test(ed.date) && ed.date <= keyOf(now, zone)) {
      // Moving a walk to another day keeps its time of day; the day it counts on is the one the person chose.
      const shift = Math.round((Date.parse(ed.date + 'T12:00:00Z') - Date.parse(localDate + 'T12:00:00Z')) / 864e5);
      start += shift * 864e5; localDate = ed.date;
    }
    const deleted = !!ed?.deleted;
    if (deleted && !includeDeleted) continue;
    const id = `${uid}:walk:${g.map(m => m.sid).sort()[0]}`;
    out.push({
      id, uid, members: g.map(m => m.sid), start, end: start + mins * MIN, mins, localDate, week: mondayOf(localDate), month: localDate.slice(0, 7),
      tz: zone || null, devices: [...new Set(g.map(m => m.device))], sources: [...new Set(g.map(m => m.source))],
      evidence: ed ? 'self-reported' : rec.length ? 'recorded' : 'self-reported', edited: !!ed, rev: ed?.rev || 0, deleted, v: ACTS_VERSION,
      afterMeal: meals ? dinnerLink(S, start, localDate, zone, now, dinners) : null,
    });
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * Dinner times by local day, built once: (localDate, zone) → [at]. Zones are indexed lazily, so a person who travelled
 * still gets each walk's own zone.
 */
export function dinnerIndex(S, now = Date.now()) {
  const ats = [];
  for (const e of S.food?.log || []) {
    if (!e || e.demo || !/^dinner$/i.test(String(e.meal || ''))) continue;
    const at = num(e.eatenAt ?? e.at); if (at != null && occurred(at, now) === 'ok') ats.push(at);
  }
  const byZone = new Map();
  return (localDate, tz) => {
    let m = byZone.get(tz || ''); if (!m) { m = new Map(); for (const at of ats) { const k = keyOf(at, tz); (m.get(k) || m.set(k, []).get(k)).push(at); } byZone.set(tz || '', m); }
    return m.get(localDate) || [];
  };
}
/** The Dinner entry this walk followed, or null. Needs a dinner logged before the walk on the same local day. */
export function dinnerLink(S, start, localDate, tz, now = Date.now(), index = null) {
  let best = null;
  for (const at of (index || dinnerIndex(S, now))(localDate, tz)) {
    const gap = (start - at) / MIN;
    if (gap >= 0 && gap <= AFTER_MEAL_MIN && (!best || at > best.at)) best = { meal: 'Dinner', at, gapMin: Math.round(gap) };
  }
  return best;
}

/* ---------- Writing: logging, correcting, deleting, first-sight zone stamps ---------- */
const newId = now => globalThis.crypto?.randomUUID?.() || `w${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
/** Log a walk on the phone. Returns the stored entry, or null when the time or length is not a walk. */
export function logWalk(S, { start, mins, tz, now = Date.now(), id, nativeId } = {}) {
  start = num(start); mins = num(mins);
  if (start == null || mins == null || mins < WALK_MIN || mins > WALK_MAX || occurred(start, now) !== 'ok') return null;
  const A = (S.acts ||= {}); A.log ||= [];
  const e = { id: id || newId(now), kind: 'walk', start, mins: Math.round(mins), tz: tz || null, at: now, device: 'phone', ...(nativeId ? { nativeId } : {}) };
  if (A.log.some(x => x.id === e.id)) return A.log.find(x => x.id === e.id); // the same entry saved twice is one entry
  A.log.push(e);
  return e;
}
/**
 * Correct or delete a walk. walk: a canonical walk (from walks()). patch: { date, mins, deleted }. The correction is
 * stored against every source of that walk, with a revision number one higher than any before it.
 */
export function editWalk(S, walk, patch = {}, now = Date.now()) {
  if (!walk?.members?.length) return null;
  // A correction can't move a walk into the future or to a date that isn't a date; such a patch changes nothing.
  if (patch.date !== undefined && !(/^\d{4}-\d{2}-\d{2}$/.test(patch.date) && patch.date <= keyOf(now, walk.tz || undefined))) return null;
  if (patch.mins !== undefined && !(num(patch.mins) >= WALK_MIN && num(patch.mins) <= WALK_MAX)) return null;
  const A = (S.acts ||= {}); A.edits ||= {};
  const rev = Math.max(0, ...walk.members.map(m => A.edits[m]?.rev || 0)) + 1;
  const prev = walk.members.map(m => A.edits[m]).filter(Boolean).sort((a, b) => (b.rev || 0) - (a.rev || 0))[0] || {};
  const e = { ...prev, rev, at: now };
  if (patch.date !== undefined) e.date = patch.date;
  if (patch.mins !== undefined) e.mins = patch.mins;
  if (patch.deleted !== undefined) e.deleted = !!patch.deleted;
  for (const m of walk.members) A.edits[m] = e;
  return e;
}
/** Stamp the zone of walks seen for the first time (call when sources change). Returns how many were stamped. */
export function ingest(S, { now = Date.now(), tz } = {}) {
  if (!tz) return 0;
  const A = (S.acts ||= {}); A.tz ||= {};
  let n = 0;
  for (const r of sources(S, { now })) if (!r.tz && !A.tz[r.sid]) { A.tz[r.sid] = tz; n++; }
  const keys = Object.keys(A.tz);
  if (keys.length > TZ_KEEP) for (const k of keys.slice(0, keys.length - TZ_KEEP)) delete A.tz[k];
  return n;
}
/** Account switch / logout: forget this phone's walk log, corrections and stamps (the sources themselves are owned elsewhere). */
export function forget(S) { delete S.acts; }

/* ---------- Habits ---------- */
// A habit goal: S.goals.habits[id] = { id, kind: 'walk', after: 'Dinner' | null, perWeek, since }. Optional; nobody is
// asked to set one. Without one, walks still show as a plain count.
export const habitOf = (S = {}, id = 'walk-after-dinner') => {
  const h = S.goals?.habits?.[id];
  return h && h.kind === 'walk' && num(h.perWeek) > 0 ? { id, kind: 'walk', after: h.after || null, perWeek: Math.min(14, Math.round(num(h.perWeek))), since: h.since || null } : null;
};
export function setHabit(S, { id = 'walk-after-dinner', after = 'Dinner', perWeek = 3, now = Date.now() } = {}) {
  const n = num(perWeek); if (!(n > 0)) { if (S.goals?.habits) delete S.goals.habits[id]; return null; }
  ((S.goals ||= {}).habits ||= {})[id] = { id, kind: 'walk', after, perWeek: Math.min(14, Math.round(n)), since: S.goals?.habits?.[id]?.since || now };
  return habitOf(S, id);
}

/**
 * One week of a walk habit. week: the Monday key. Counts distinct evenings for an after-dinner habit (two walks after
 * the same dinner are one evening, both kept in history) and distinct days otherwise [J].
 * Returns { week, walks, days, linkedDays, allLinked, count, goal, remaining, reached, hasRecord }.
 */
export function habitWeek(S, habit, week, opts = {}) {
  const ws = walks(S, opts).filter(w => w.week === week);
  const days = [...new Set(ws.map(w => w.localDate))].sort();
  const linkedDays = [...new Set(ws.filter(w => w.afterMeal).map(w => w.localDate))].sort();
  const allLinked = ws.length > 0 && ws.every(w => w.afterMeal);
  const after = habit?.after === 'Dinner';
  const count = after ? linkedDays.length : days.length;
  const goal = habit?.perWeek || null;
  return { week, walks: ws, days, linkedDays, allLinked, count, goal, after, remaining: goal ? Math.max(0, goal - count) : null, reached: !!goal && count >= goal, hasRecord: ws.length > 0 };
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export const inWords = n => (n >= 0 && n < 10 ? WORDS[n] : String(n));
export const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const cap = s => s[0].toUpperCase() + s.slice(1);

/**
 * The Home sentence for this week's walks, computed from the records. ctx: { recovery (plan says recover today),
 * restricted (walking is not allowed today), canPlan (a reminder can be set) }.
 * Returns { text, action: { id, label } | null, key (message key), facts } or null when there is nothing to say.
 */
export function walkLine(hw, { recovery = false, restricted = false, canPlan = false } = {}) {
  if (!hw?.hasRecord) return null;
  const n = hw.walks.length, useDinner = hw.after && hw.allLinked && hw.count > 0;
  const facts = { walks: n, evenings: hw.linkedDays.length, goal: hw.goal, week: hw.week };
  let text, key;
  if (useDinner) { text = `You walked after dinner ${times(hw.count)} this week.`; key = 'walk.after-dinner'; }
  else { text = `You've logged ${inWords(n)} walk${n === 1 ? '' : 's'} this week.`; key = 'walk.count'; }
  // The goal half only when the count it refers to is the goal's own count, and never on a recovery or restricted day.
  const goalCountable = hw.goal && (hw.after ? useDinner : true);
  if (goalCountable && !recovery && !restricted) {
    if (hw.reached) { text += hw.count === hw.goal ? ' You reached your goal.' : ' That\'s past your goal for the week.'; key += '.reached'; }
    else if (hw.remaining === 1) { text += ' One more and you\'ll reach your goal.'; key += '.one-more'; }
    else { text += ` ${cap(inWords(hw.remaining))} more to reach your goal.`; key += '.more'; }
  }
  const action = !recovery && !restricted && canPlan && goalCountable && !hw.reached ? { id: 'plan-walk', label: 'Plan my next walk' } : null;
  return { text, action, key, facts };
}

/**
 * The walk that earned today's praise, or null: a walk on today's local date that is part of this week's count.
 * The id is the walk's own (not the date's), and every source id is listed, so a watch copy arriving later, an edited
 * date or a re-import can never earn the praise again.
 */
export function walkWin(S, habit, { uid = 'local', now = Date.now(), tz } = {}) {
  const today = keyOf(now, tz), hw = habitWeek(S, habit, mondayOf(today), { uid, now, tz });
  const todays = hw.walks.filter(w => w.localDate === today && (!hw.after || !habit || w.afterMeal || !hw.allLinked));
  if (!todays.length) return null;
  const w = todays.at(-1), line = walkLine(hw);
  return { id: `${uid}:habit:${habit?.id || 'walk'}:${w.members.slice().sort()[0]}`, day: today, cat: 'activity', title: line.text, why: `${w.mins} minute${w.mins === 1 ? '' : 's'}, ${provenanceText(w)}.`,
    provenance: w.sources, selfReport: w.evidence === 'self-reported', members: w.members, key: line.key, v: ACTS_VERSION };
}
export function provenanceText(w) {
  const by = w.devices.includes('watch') ? (w.sources.includes('phone') || w.sources.includes('timer') ? 'phone and watch' : 'watch') : w.sources.includes('health') ? 'Apple Health' : w.sources.includes('timer') ? 'walk timer' : 'logged on your phone';
  return `${by}${w.edited ? ', corrected by you' : ''}`;
}

/** Monday keys of the weeks that touch a month (for the weekly bars). */
export function weeksOfMonth(mk) {
  const first = `${mk}-01`, [y, m] = mk.split('-').map(Number), last = `${mk}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
  const out = []; for (let w = mondayOf(first); w <= last; w = addDays(w, 7)) out.push(w);
  return out;
}

/** Monday key of the current week in a zone (device zone when tz is omitted). */
export const mondayOfNow = (tz, now = Date.now()) => mondayOf(keyOf(now, tz));
// [J] with no walk history, a reminder at 8:30 p.m. (after a usual UAE/Pakistan dinner time).
export const DEFAULT_WALK_MIN_OF_DAY = 20 * 60 + 30;
/**
 * When to remind for the next walk: the median time of day of the person's recent after-dinner walks (else all recent
 * walks, else 8:30 p.m.), today if that is still at least 30 minutes away and no walk is logged today, otherwise tomorrow.
 */
export function nextWalkAt(S, now = Date.now(), { tz } = {}) {
  const recent = walks(S, { now, tz }).filter(w => now - w.start < 42 * 864e5);
  const pick = recent.filter(w => w.afterMeal).length ? recent.filter(w => w.afterMeal) : recent;
  const mins = pick.map(w => { const d = new Date(w.start); return d.getHours() * 60 + d.getMinutes(); }).sort((a, b) => a - b);
  const m = mins.length ? mins[mins.length >> 1] : DEFAULT_WALK_MIN_OF_DAY;
  const d = new Date(now); d.setHours(Math.floor(m / 60), m % 60, 0, 0);
  const walkedToday = recent.some(w => w.localDate === keyOf(now, tz));
  if (walkedToday || d.getTime() - now < 30 * MIN) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/* ---------- Any activity, by hand or from the watch (1 Jan 2027) ---------- */
/** Add one activity. A walk is stored as a walk (logWalk), everything else beside it in S.acts.log. Null when it cannot be right. */
export function logActivity(S, { activity, start, mins, tz, now = Date.now() } = {}) {
  if (activity === 'walking') return logWalk(S, { start, mins, tz, now });
  start = num(start); mins = num(mins);
  if (!ACTIVITIES[activity] || start == null || mins == null || mins < WALK_MIN || mins > 720 || occurred(start, now) !== 'ok') return null;
  const e = { id: newId(now), kind: 'activity', activity, start, mins: Math.round(mins), tz: tz || null, at: now };
  const A = (S.acts ||= {}); (A.log ||= []).push(e); return e;
}
/** Every activity outside the app's own workouts: Apple Health's list plus the ones added by hand, each real one once (the watch copy wins). */
export function activities(S = {}, { now = Date.now() } = {}) {
  const seen = S.outside || [], hand = (S.acts?.log || []).filter(e => e?.kind === 'activity' && !e.demo).map(e => ({ id: `log:${e.id}`, activity: e.activity, start: e.start, end: e.start + e.mins * MIN, mins: e.mins }));
  for (const w of (S.acts?.log || []).some(e => e?.kind === 'walk') ? walks(S, { now, meals: false }) : []) if (w.sources.includes('phone') && !w.sources.includes('health')) hand.push({ id: w.members.find(m => m.startsWith('log:')), activity: 'walking', start: w.start, end: w.end, mins: w.mins });
  const own = hand.filter(h => !seen.some(w => w.activity === h.activity && sameWalk(w, h))).map(h => ({ ...h, label: label(h.activity), kcal: null, source: null, hand: true }));
  return own.length ? [...seen, ...own].sort((a, b) => b.start - a.start) : seen;
}
/** Take out one added by hand. */
export function removeActivity(S, id, now = Date.now()) {
  const L = S.acts?.log || [], i = L.findIndex(e => `log:${e.id}` === id); if (i < 0) return false;
  if (L[i].kind === 'walk') { const w = walks(S, { now, meals: false }).find(x => x.members.includes(id)); return !!(w && editWalk(S, w, { deleted: true }, now)); }
  L.splice(i, 1); return true;
}
