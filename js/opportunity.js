// Canonical training opportunities (QK master prompt rev 3, 17 Dec 2026, section B "Canonical event, opportunity and
// plan model" and "First implementation priority" §1–§5). One answer to "what happened to this planned session?",
// read by the barrier question (js/barrier.js), the coach card (js/dash.js careSummary) and the evaluation
// (tools/eval-coach-intel.mjs). It is a derived view, not a second log:
//   • sessions, watch workouts and the person's own answers come from js/personal-model-app.js opportunities()
//     (S.sessions, S.outside, S.oppLog, S.dayBrain);
//   • a today-only change made with "Change today's session" comes from S.planChange (js/plan-change.js);
//   • this file keeps only what had no home before, in S.opps:
//       revs  – the plan's weekly days and minutes over time (so a past date is judged against the plan of that date);
//       ex    – one-off, dated exceptions ("just today": shorter, other kit, rest), never written to S.plan;
//       felt  – how a day felt, kept apart from whether it was done;
//       pause – a pause or clean finish the person chose.
// Statuses: planned (not due yet) · completed · partial · deferred · rest · held · missed · unknown · void.
// A planned day with nothing logged and no answer is UNKNOWN: a late watch sync, travel, a phone left at home and a
// rest the person forgot to mention all look the same as silence. Only "Skipping today" (S.oppLog 'missed') or the
// person confirming it makes a miss. Pure: no DOM, storage or network; pass `now`.
import { opportunities as loggedOpportunities } from './personal-model-app.js'; // eslint-disable-line no-unused-vars
import { planDayFacts, countsForPlan } from './evidence.js'; // runtime-only use: evidence.js imports daysOn from here

export const OPP_VERSION = 1;
export const STATUSES = Object.freeze(['planned', 'completed', 'partial', 'deferred', 'rest', 'held', 'missed', 'unknown', 'void']);
const DAY = 864e5;
export const REV_KEEP = 60;          // plan revisions kept on the phone [J] (a year of weekly edits is far fewer)
export const EX_KEEP_DAYS = 120;     // one-off exceptions and "how it felt" kept about four months [J]

/* ---------- Calendar keys (device time zone; DST-proof day arithmetic on dates, not milliseconds) ---------- */
const pad = n => String(n).padStart(2, '0');
export const todayKey = (now = Date.now()) => { const d = new Date(now); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const keyAdd = (key, n) => { const [y, m, d] = key.split('-').map(Number); const u = new Date(Date.UTC(y, m - 1, d + n)); return `${u.getUTCFullYear()}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())}`; };
export const weekdayOf = key => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const okKey = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);

/* ---------- Plan revisions ---------- */
const normDays = days => [...new Set((Array.isArray(days) ? days : []).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
const normMinutes = m => (m == null ? null : typeof m === 'number' ? m : typeof m === 'object' ? Object.fromEntries(Object.entries(m).filter(([, v]) => Number.isFinite(+v)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, +v])) : null);
/** A stable fingerprint of the weekly plan (days + minutes). Any writer that changes either changes this. */
export const planSig = S => JSON.stringify({ d: normDays(S?.plan?.days), m: normMinutes(S?.plan?.minutes) });
const opps = S => (S.opps ||= { v: OPP_VERSION, revs: [], ex: {}, felt: {}, pause: null });
/** The current plan revision number (0 = none recorded yet). */
export const planRev = S => S?.opps?.revs?.at(-1)?.rev || 0;
/**
 * Record the plan as it is now, if it changed since the last record. js/app.js calls this from persist(), so every
 * writer of plan.days or plan.minutes (Training days, onboarding, programme day changes, quick start, the barrier
 * review) gets a revision, a date it took effect and a new fingerprint, without each writer having to remember.
 * Returns the current revision.
 */
export function trackPlan(S, now = Date.now(), by = 'app') {
  if (!S) return 0;
  const O = opps(S), sig = planSig(S), last = O.revs.at(-1);
  if (last?.sig === sig) return last.rev;
  const rev = (last?.rev || 0) + 1;
  O.revs.push({ rev, from: todayKey(now), at: now, sig, days: normDays(S.plan?.days), minutes: normMinutes(S.plan?.minutes), by });
  if (O.revs.length > REV_KEEP) O.revs.splice(0, O.revs.length - REV_KEEP);
  return rev;
}
/** The plan's training weekdays on a date: the revision in force that day; before the first record, today's plan. */
export function daysOn(S, key) {
  const revs = S?.opps?.revs || [];
  let r = null; for (const x of revs) if (x.from <= key) r = x;
  return r ? r.days : revs[0] ? revs[0].days : normDays(S?.plan?.days); // before the first record: the oldest plan we know
}
/** First day the plan is known to exist: plan set, account start or programme start. null = unknown (nothing is due). */
export function planStartKey(S) {
  const known = [S?.plan?.setAt, S?.profile?.planAcceptedAt, S?.profile?.startedAt, S?.program?.start].filter(t => typeof t === 'number' && t > 0);
  const first = S?.opps?.revs?.[0];
  if (!known.length) return first ? first.from : null;
  return todayKey(Math.max(...known));
}

/* ---------- One-off exceptions (dated; never touch S.plan) ---------- */
/** "Just today" record. ex: { kind: 'time'|'equipment'|'rest', mins?, setup?, prescribed? }. Returns the record. */
export function addException(S, key, ex, now = Date.now()) {
  if (!okKey(key) || !ex || !['time', 'equipment', 'rest'].includes(ex.kind)) return null;
  const O = opps(S), rec = { kind: ex.kind, ...(ex.mins ? { mins: +ex.mins } : {}), ...(ex.setup ? { setup: ex.setup } : {}), ...(ex.prescribed != null ? { prescribed: ex.prescribed } : {}), at: now, by: 'client', rev: planRev(S) };
  O.ex[key] = rec; prune(O, now);
  return rec;
}
export function removeException(S, key) { const O = S?.opps; if (!O?.ex?.[key]) return false; delete O.ex[key]; return true; }
export const exceptionOn = (S, key) => S?.opps?.ex?.[key] || null;
/** How it felt, apart from whether it was done: 'easy' | 'right' | 'hard' | 'disliked'. */
export const FELT = Object.freeze(['easy', 'right', 'hard', 'disliked']);
export function recordFelt(S, key, felt, now = Date.now()) { if (!okKey(key) || !FELT.includes(felt)) return false; const O = opps(S); O.felt[key] = { felt, at: now }; prune(O, now); return true; }
function prune(O, now) {
  const cut = todayKey(now - EX_KEEP_DAYS * DAY);
  for (const m of [O.ex, O.felt]) for (const k of Object.keys(m)) if (k < cut) delete m[k];
}

/* ---------- Pause and finish (the person's choice) ---------- */
/** kind 'pause' (with an until key) or 'finished' (goal reached, no more planned training). */
export function setPause(S, { kind = 'pause', from, until = null, now = Date.now() } = {}) {
  if (!['pause', 'finished'].includes(kind)) return null;
  const O = opps(S), start = from || todayKey(now);
  keepPause(O, keyAdd(start, -1)); // the earlier one stays true for the days before this one starts
  O.pause = { kind, from: start, until: kind === 'pause' ? until : null, at: now };
  return O.pause;
}
/* 26 Dec 2026 (Codex brief 25 Dec, Phase 5): one break was remembered. A second break replaced the first, and the days
 * of the first turned from "held" into "unknown". Ended breaks and finishes now stay in opps.pauses with the last day
 * they really covered, so an agreed rest never becomes a missed or unexplained session. */
export const PAUSE_KEEP = 60; // [J] far more breaks than anyone takes; only stops endless growth
function keepPause(O, lastDay) {
  const p = O.pause; if (!p || !okKey(p.from)) return;
  const until = p.until && p.until < lastDay ? p.until : lastDay;
  if (until < p.from) return; // it never covered a day before the new one
  O.pauses = [...(Array.isArray(O.pauses) ? O.pauses : []), { ...p, until }].slice(-PAUSE_KEEP);
}
/** End the current break or finish now. The days it already covered stay covered; today is open again. */
export const clearPause = (S, now = Date.now()) => { if (!S?.opps) return; keepPause(S.opps, keyAdd(todayKey(now), -1)); S.opps.pause = null; };
/** The break or finish in force on a day: the current one, else the latest earlier one that covered it. */
export function pauseOn(S, key) {
  const now = covers(S, S?.opps?.pause, key); if (now) return now;
  const past = S?.opps?.pauses; if (!Array.isArray(past)) return null;
  for (let i = past.length - 1; i >= 0; i--) { const p = covers(S, past[i], key); if (p) return p; }
  return null;
}
function covers(S, p, key) {
  if (!p || key < p.from) return null;
  // 19 Dec 2026 (follow-up Phase 7): a finish is the answer to the goal that was reached. A goal set (or changed) after
  // it is a newer explicit choice, so the old finish no longer voids planned days. Read, not cleared, so a finish
  // arriving late from another phone is judged the same way.
  if (p.kind === 'finished' && Number.isFinite(p.at) && latestGoalAt(S) > p.at) return null;
  return p.until && key > p.until ? null : p;
}
/** When the member last set or changed a goal themselves (js/goalrecord.js records, withdrawn ones excluded), or 0.
 *  until: leave out anything dated after it (a wrong clock on another phone). */
export function latestGoalAt(S, until = Infinity) {
  let t = 0;
  for (const r of S?.goalRecords || []) {
    if (!r || r.status === 'withdrawn') continue;
    for (const x of [r.createdAt, ...(r.revs || []).map(v => v?.at)]) if (Number.isFinite(x) && x > t && x <= until) t = x;
  }
  return t;
}

/** 28 Dec 2026 (audit, part 2): one answer to "did they leave, and are they back?", read by the messages
 *  (js/motivate.js) and the coach's report (js/usage.js), which used to disagree. A return is confirmed by the member:
 *  signing in again as this phone's owner, or setting a newer goal. A meal alone is not. S.serviceExit is never
 *  cleared (it is history), and billing and consent are not touched. returnedAt: an accepted sign-in after it (noteReturn),
 *  so signing out again does not turn a return back into an exit. Returns null | 'left' | 'returned'. */
export function exitState(S, now = Date.now()) {
  const at = S?.serviceExit?.at; if (!Number.isFinite(at)) return null;
  const uid = S.cloud?.session?.user?.id, own = typeof uid === 'string' && uid && (!S.ownerUid || S.ownerUid === uid);
  return own || S.serviceExit.returnedAt >= at || latestGoalAt(S, now) > at ? 'returned' : 'left';
}
/** An accepted sign-in after leaving: kept beside the exit, which stays on record. */
export function noteReturn(S, now) { if (S && Number.isFinite(S.serviceExit?.at)) S.serviceExit.returnedAt = Math.max(now, S.serviceExit.at); } // the phone clock may have been moved back

/* ---------- Status of each planned day ---------- */
const HELD_ANSWERS = { blocked: 'held', cancelled: 'void', rescheduled: 'deferred', partial: 'partial', missed: 'missed', completed: 'completed' };
// js/app.js stamps today-only changes with Date#toDateString() ("Thu Dec 17 2026") and moves with YYYY-MM-DD.
const normKey = x => (okKey(x) ? x : typeof x === 'string' && Number.isFinite(Date.parse(x)) ? todayKey(Date.parse(x)) : null);
function planChangeOn(S, key) {
  for (const ch of Object.values(S?.planChange?.changes || {})) if (normKey(ch?.before?.date) === key || normKey(String(ch?.sessionId || '').split(':')[0]) === key) return ch;
  return null;
}
/** The person's own answer about the planned session that day (js/personal-model-app.js answerPlan), or null. */
const answerOn = (S, k) => (S?.oppLog || []).filter(e => e?.day === k && e.id === 'plan').pop()?.status || null;
/** Where the work was recorded: 'app' (sets, runs, classes, a logged session), 'watch' (Apple Health / Health Connect). */
// 21 Dec 2026 (QK 4.7 brief Batch 1 item 3): this used to return 'app' for ANY set that day (a warm-up included), any
// run, class or check-in, and 'watch' for any watch workout, and range() then called the day completed. The day's
// facts now come from the one shared rule, js/evidence.js planDayFacts (built on sessionIndex).
function minutesOn(S, key) {
  const revs = S?.opps?.revs || []; let r = null; for (const x of revs) if (x.from <= key) r = x;
  const m = r ? r.minutes : revs[0] ? revs[0].minutes : normMinutes(S?.plan?.minutes);
  return typeof m === 'number' ? m : m && typeof m === 'object' ? m[weekdayOf(key)] ?? null : null;
}

/**
 * Every planned training day from `from` to `to` (YYYY-MM-DD), each with the four facts kept apart:
 *   prescribed  – what the plan said (minutes when known)
 *   adjustment  – an accepted one-off change (shorter, other kit, rest, moved), or null
 *   done        – what was actually recorded ('app' | 'watch' | 'you' (said so) | null)
 *   felt        – how it felt, if the person said
 * and one status. equivalence is always 'unknown' for an adjusted day: a 20-minute version is followed-through
 * work, never the same work as the 45-minute plan.
 */
export function range(S, from, to, now = Date.now()) {
  const out = [], today = todayKey(now), start = planStartKey(S);
  if (!S || !okKey(from) || !okKey(to) || from > to) return out;
  for (let k = from; k <= to; k = keyAdd(k, 1)) {
    const planned = start != null && k >= start && daysOn(S, k).includes(weekdayOf(k));
    const ex = exceptionOn(S, k), pc = planChangeOn(S, k), movedIn = Object.values(S?.planChange?.changes || {}).find(c => c?.choice === 'move' && normKey(c?.after?.date) === k);
    if (!planned && !movedIn) continue;
    const ans = answerOn(S, k), F = planDayFacts(S, k, { now });
    let status, done = null, started = false;
    if (F.status === 'completed' || F.status === 'self-reported') { status = 'completed'; done = F.src; }
    else if (F.status === 'partial' || ans === 'partial') { status = 'partial'; done = F.src || 'you'; }
    else if (ans === 'completed') { status = 'completed'; done = 'you'; } // the person said so (js/personal-model-app.js answerPlan)
    else if (F.status === 'safety-stop') status = 'held'; // stopped for a warning sign: never a miss, never done
    else if (F.status === 'started' && k < today) { status = 'unknown'; started = true; } // trained but no finish: neither done nor missed
    else if (pauseOn(S, k)) status = pauseOn(S, k).kind === 'finished' ? 'void' : 'held';
    else if (HELD_ANSWERS[ans] === 'held' || S?.dayBrain?.days?.[k]?.ill) status = 'held';
    else if (ex?.kind === 'rest' || pc?.after?.rest) status = 'rest';
    else if (pc?.choice === 'move' && pc.before?.date === k) status = 'deferred';
    else if (HELD_ANSWERS[ans] === 'deferred') status = 'deferred';
    else if (HELD_ANSWERS[ans] === 'void') status = 'void';
    else if (k >= today) { status = 'planned'; started = F.status === 'started'; } // not due until the day is over; started: offer Resume
    else if (ans === 'missed') status = 'missed';
    else { status = 'unknown'; started = F.status === 'started'; } // sets with no finish: unfinished, never guessed complete
    const adjustment = ex ? { kind: ex.kind, ...(ex.mins ? { mins: ex.mins } : {}), ...(ex.setup ? { setup: ex.setup } : {}) }
      : pc ? { kind: pc.choice, ...(pc.after?.minutes ? { mins: pc.after.minutes } : {}) } : movedIn && !planned ? { kind: 'moved-in' }
      : F.adjusted && status === 'completed' ? { kind: 'lighter' } : null; // a confirmed lighter version (completed-adjusted)
    out.push({ key: k, status, prescribed: { minutes: minutesOn(S, k) }, adjustment, done, felt: S?.opps?.felt?.[k]?.felt || null,
      ...(started ? { started: true } : {}), ...(F.other.length ? { other: F.other } : {}), sessions: F.sessions.filter(x => countsForPlan(x) || x.kind === 'run').length,
      equivalence: adjustment && (status === 'completed' || status === 'partial') ? 'unknown' : null });
  }
  return out;
}

/** Counts by status for a window, plus coverage: how many due days we actually know about. */
export function summary(S, from, to, now = Date.now()) {
  const r = range(S, from, to, now), c = Object.fromEntries(STATUSES.map(s => [s, 0]));
  for (const x of r) c[x.status]++;
  const due = r.filter(x => !['planned', 'void', 'rest', 'held'].includes(x.status)).length;
  const known = due - c.unknown;
  const adjusted = r.filter(x => x.adjustment && (x.status === 'completed' || x.status === 'partial')).length;
  return { ...c, due, known, coverage: due ? known / due : null, adjusted, asPrescribed: c.completed - r.filter(x => x.adjustment && x.status === 'completed').length,
    disliked: r.filter(x => x.felt === 'disliked' && (x.status === 'completed' || x.status === 'partial')).length };
}
/** Confirmed misses (explicit skip or confirmed by the person) in the last `days` days before today. Keys. */
export function confirmedMisses(S, now = Date.now(), days = 14) {
  const t = todayKey(now);
  return range(S, keyAdd(t, -days), keyAdd(t, -1), now).filter(x => x.status === 'missed').map(x => x.key);
}
/** Last day anything training-related was recorded (session, watch workout, an answer), or null. */
export function lastActivityKey(S) {
  let best = null;
  const bump = t => { if (typeof t === 'number' && t > 0) { const k = todayKey(t); if (!best || k > best) best = k; } };
  for (const s of S?.sessions || []) if (!s?.demo) bump(s.at);
  for (const w of S?.outside || []) bump(+w.start);
  for (const r of [...(S?.runs || []), ...(S?.run?.log || [])]) bump(r?.at);
  for (const c of S?.classes || []) bump(c.at);
  for (const c of S?.checkins || []) bump(c.at);
  return best;
}

/**
 * Plain words that keep the four facts apart, for a finished day. Never says an adjusted day equalled the plan.
 */
export function factsLine(d) {
  if (!d) return '';
  const plan = d.prescribed?.minutes ? `Planned: about ${d.prescribed.minutes} min.` : 'Planned session.';
  if (d.status === 'completed' && d.adjustment?.kind === 'time') return `${plan} You chose a ${d.adjustment.mins}-minute version and did it. That's following through; it isn't the same work as the full session.`;
  if (d.status === 'completed' && d.adjustment) return `${plan} You did an adjusted version. That's following through; it isn't the same work as the planned session.`;
  if (d.status === 'completed') return `${plan} Done.${d.felt === 'disliked' ? ' You said it didn\'t feel right, so it\'s worth changing.' : ''}`;
  if (d.status === 'partial') return `${plan} Part of it done.`;
  if (d.status === 'unknown') return `${plan} Nothing recorded yet. If a watch or another app saves it later, it will show here.`;
  if (d.status === 'missed') return `${plan} You said you'd skip it. That's fine.`;
  if (d.status === 'rest') return `${plan} You took it as a rest day.`;
  if (d.status === 'held') return `${plan} On hold. Nothing counts against you.`;
  if (d.status === 'deferred') return `${plan} Moved to another day.`;
  return plan;
}
