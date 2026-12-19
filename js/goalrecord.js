// One auditable goal record per client, goal and revision (owner's brief §5A "Recognise goals beyond weight and support
// the next choice", 18 Dec 2026). Pure: no browser APIs; tested by tests/goal-record.test.mjs.
//
// What is STORED (S.goalRecords, small, on the phone and in the app's own saved state): the goal as the client set it
// (baseline, target, direction, units, start, deadline, the evidence it needs, where it came from), every revision, the
// client's confirmations and corrections, when a reached goal was first SHOWN to them (recognised), whether a message
// was sent, the next choice and a follow-up date, and a short audit trail.
// What is COMPUTED, never stored: whether and when the goal was first met. It is worked out from the evidence every time
// (like js/wins.js), so a deleted or corrected record retracts it by itself, a retry or restart cannot add a second
// one, and a second device or a late sync gets the same answer: the achievement time is the time of the evidence, not
// the time it was noticed.
//
// Rules: a weight goal needs a 7-day average from enough sensible weigh-ins; strength needs the same movement, a rep
// count inside the goal's range, the load, and clean technique (a camera-flagged set is withheld, department finding
// T1); a 5 km needs an eligible distance and a comparable timing protocol (treadmill, missing GPS, paused, partial and
// hybrid runs are set aside with a reason); habits count confirmed completions (a finished session, never raw sets) in
// the client's chosen weekly window, and planned rest or a pause is skipped, never missed; anything else (nutrition,
// sleep routine, recovery, rehab) needs a valid measurement or the client's own word, kept as a self-report. When the
// evidence is uncertain the answer is a neutral check-in or nothing. Nothing here infers recovery, a diagnosis or a
// physiological change from app use, and an unmet goal is never called reached.
import { keyOf, addDays, mondayOf, validSet, validRecord, isDone, sessionIndex, holdOn, dayEvidence } from './evidence.js';
import { techniqueOk } from './bests.js';
import { ageNow } from './aigate.js';

export const GOAL_RECORD_VERSION = 1;
export const STATES = Object.freeze(['no-goal', 'achieved', 'progressing', 'pending', 'missed', 'revised', 'withdrawn', 'paused', 'insufficient-evidence']);
export const KINDS = Object.freeze(['weight', 'strength', 'run5k', 'habit', 'confirm']);
export const HABITS = Object.freeze(['training', 'calm', 'nutrition', 'steps', 'sleep', 'recovery']);
export const NEXT = Object.freeze([
  { id: 'keep', label: 'Keep my routine' }, { id: 'new', label: 'Try something new' }, { id: 'less', label: 'Check in less often' },
  { id: 'pause', label: 'Take a break' }, { id: 'finish', label: 'Finish with a plan I can keep' },
]);
export const RULES = Object.freeze({
  weightWindowDays: 7,          // the same 7-day average as js/adapt.js goalReached
  weightMinReadings: 3,         // [J] at least 3 weigh-ins in that week before a goal weight is recognised
  weightRange: [25, 350],       // [J] kg a weigh-in can plausibly be (grams typed as kg, 0 and typos are dropped)
  weightConflictKg: 2,          // [J] two sources more than 2 kg apart on one day: that day is withheld and we ask
  sustainDays: 28,              // [J] still met 4 weeks after the first time: "sustained"
  run5kM: 5000,
  run5kWholeMaxM: 5050,         // [J] a whole run's time stands for 5 km only within 1% of the distance
  runPauseSec: 30,              // [J] stopped for more than 30 s: not one continuous timed effort
  checkEveryDays: 14,           // [J] neutral check-in on a goal only the client can confirm
  followUpDays: 28,             // [J] look back in 4 weeks after "keep my routine", "check in less" or a break
  ignoredLimit: 2,              // [J] shown on 2 days with no answer: stop (same as js/reminders.js MISS_LIMIT)
  quietStart: 23 * 60, quietEnd: 8 * 60, // the app's quiet hours (js/reminders.js, js/mealremind.js)
  auditMax: 40, confirmMax: 10, correctionMax: 20, weeksMax: 104,
});
const DAY = 864e5;
const uidOf = S => S?.ownerUid || S?.cloud?.uid || 'local';
const num = v => (v === null || v === undefined || v === '' || typeof v === 'boolean' ? null : Number.isFinite(+v) ? +v : null);
const dateOK = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
const SPEC = ['target', 'deadline', 'direction', 'reps', 'repMax', 'protocol', 'per', 'weeks', 'label'];
const list = S => (S.goalRecords ||= []);
const find = (S, id) => (S?.goalRecords || []).find(r => r && r.id === id) || null;
function audit(rec, event, now, extra = {}) {
  (rec.audit ||= []).push({ at: now, event, rev: rec.rev, ...extra });
  if (rec.audit.length > RULES.auditMax) rec.audit.splice(0, rec.audit.length - RULES.auditMax);
  rec.updatedAt = Math.max(rec.updatedAt || 0, now);
}
const snap = rec => Object.fromEntries(SPEC.filter(k => rec[k] !== undefined).map(k => [k, rec[k]]));

/* ---------- Writing the record ---------- */
/**
 * A new goal. spec: { kind, id?, domain?, label?, baseline, target, direction?, units, start (YYYY-MM-DD), deadline?,
 * tz?, source, evidence?: { need: 'measured'|'confirmed'|'either' }, ex, reps, repMax (strength), protocol ('outdoor'|
 * 'treadmill'|'any', 5 km), habit, per ('week'), weeks (habit), checkEvery (confirm) }. Idempotent: the same id again
 * (a retry, a second tap) returns the existing record.
 */
export function createGoal(S, spec = {}, now = Date.now()) {
  if (!S || !KINDS.includes(spec.kind)) return null;
  // Same spec at the same moment (a retry, a double tap) gives the same id, so it is created once.
  const sig = [spec.kind, spec.habit, spec.ex, spec.domain, spec.label, spec.target, spec.start, spec.deadline].join('|');
  let h = 0; for (let i = 0; i < sig.length; i++) h = (h * 31 + sig.charCodeAt(i)) >>> 0;
  const uid = uidOf(S), id = typeof spec.id === 'string' && spec.id ? spec.id : `g:${uid}:${spec.kind}:${now.toString(36)}:${h.toString(36)}`;
  const had = find(S, id); if (had) return had;
  const tz = typeof spec.tz === 'string' ? spec.tz : null;
  const dir = ['up', 'down'].includes(spec.direction) ? spec.direction
    : spec.kind === 'run5k' ? 'down' : spec.kind === 'weight' && num(spec.baseline) != null && num(spec.target) != null && +spec.baseline > +spec.target ? 'down' : 'up';
  const rec = { v: GOAL_RECORD_VERSION, id, uid, kind: spec.kind, rev: 1, status: 'active',
    ...(spec.domain ? { domain: String(spec.domain).slice(0, 20) } : {}), ...(spec.label ? { label: String(spec.label).slice(0, 120) } : {}),
    baseline: num(spec.baseline), target: num(spec.target), direction: dir, units: spec.units || null,
    start: dateOK(spec.start) ? spec.start : keyOf(now, tz || undefined), deadline: dateOK(spec.deadline) ? spec.deadline : null, tz,
    evidence: { need: ['measured', 'confirmed', 'either'].includes(spec.evidence?.need) ? spec.evidence.need : spec.kind === 'confirm' ? 'confirmed' : 'measured' },
    source: spec.source || 'client', createdAt: now, updatedAt: now };
  if (spec.kind === 'strength') Object.assign(rec, { ex: String(spec.ex || ''), reps: Math.max(1, num(spec.reps) || 1), ...(num(spec.repMax) ? { repMax: num(spec.repMax) } : {}) });
  if (spec.kind === 'run5k') rec.protocol = ['outdoor', 'treadmill', 'any'].includes(spec.protocol) ? spec.protocol : 'outdoor';
  if (spec.kind === 'habit') Object.assign(rec, { habit: HABITS.includes(spec.habit) ? spec.habit : 'training', per: 'week', weeks: Math.max(1, Math.min(52, num(spec.weeks) || 1)) });
  if (spec.kind === 'confirm') rec.checkEvery = Math.max(1, num(spec.checkEvery) || RULES.checkEveryDays);
  rec.revs = [{ rev: 1, at: now, ...snap(rec) }];
  audit(rec, 'created', now);
  list(S).push(rec);
  return rec;
}
/** A changed target, date, rep range… is a new revision. Evidence for it counts from the change; the old revision keeps
 *  what it achieved (goalStatus with { rev }). */
export function revise(S, id, patch = {}, now = Date.now()) {
  const rec = find(S, id); if (!rec || rec.status === 'withdrawn') return null;
  const changed = {};
  for (const k of SPEC) if (patch[k] !== undefined && JSON.stringify(patch[k]) !== JSON.stringify(rec[k])) changed[k] = k === 'target' || k === 'reps' || k === 'repMax' || k === 'weeks' ? num(patch[k]) : k === 'deadline' ? (dateOK(patch[k]) ? patch[k] : null) : patch[k];
  if (!Object.keys(changed).length) return rec;
  Object.assign(rec, changed); rec.rev += 1;
  rec.revs.push({ rev: rec.rev, at: now, ...snap(rec) });
  if (rec.next && rec.next.rev !== rec.rev) { rec.next = null; rec.followUp = null; }
  audit(rec, 'revised', now, { changed: Object.keys(changed) });
  return rec;
}
export function withdraw(S, id, now = Date.now()) { const r = find(S, id); if (!r) return null; r.status = 'withdrawn'; r.withdrawnAt ??= now; audit(r, 'withdrawn', now); return r; }
export function pause(S, id, now = Date.now()) {
  const r = find(S, id); if (!r || r.status === 'withdrawn') return null;
  r.status = 'paused'; (r.pauses ||= []).push({ from: keyOf(now, r.tz || undefined), to: null }); audit(r, 'paused', now); return r;
}
export function resume(S, id, now = Date.now()) {
  const r = find(S, id); if (!r || r.status !== 'paused') return null;
  r.status = 'active'; const p = (r.pauses || []).at(-1); if (p && !p.to) p.to = addDays(keyOf(now, r.tz || undefined), -1); audit(r, 'resumed', now); return r;
}
/** The client's own word: 'yes' (reached), 'not-yet', 'no'. The latest answer for the current revision wins. */
export function confirm(S, id, answer, now = Date.now()) {
  const r = find(S, id); if (!r || !['yes', 'not-yet', 'no'].includes(answer)) return null;
  (r.confirmations ||= []).push({ rev: r.rev, answer, at: now });
  if (r.confirmations.length > RULES.confirmMax) r.confirmations.splice(0, r.confirmations.length - RULES.confirmMax);
  promptAnswered(S, id, now); audit(r, 'confirmed', now, { answer }); return r;
}
/** Stable id of one piece of evidence, for corrections: 'set' | 'weight' | 'run'. */
export function evidenceId(type, x = {}) {
  return type === 'set' ? `s:${x.ex}:${x.at}` : type === 'weight' ? `w:${x.at}` : type === 'run' ? `r:${x.id || x.at}` : `x:${x.id || x.at}`;
}
/** The client corrects the record: these evidence ids no longer count (e.g. a mistyped weight). */
export function correct(S, id, { exclude = [], note = '' } = {}, now = Date.now()) {
  const r = find(S, id); if (!r) return null;
  (r.corrections ||= []).push({ at: now, exclude: [...new Set(exclude.map(String))].slice(0, 20), ...(note ? { note: String(note).slice(0, 140) } : {}) });
  if (r.corrections.length > RULES.correctionMax) r.corrections.splice(0, r.corrections.length - RULES.correctionMax);
  audit(r, 'corrected', now); return r;
}
const excluded = rec => new Set((rec.corrections || []).flatMap(c => c.exclude || []));

/* ---------- Evidence, per kind ---------- */
const zoneOf = (rec, opts) => rec.tz || opts.tz || undefined;
const startTime = key => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d) - 14 * 36e5; }; // safely before local midnight anywhere
/** The revision's spec and its evidence window: from (ms, null = the goal's start day), until (ms or Infinity). */
function revWindow(rec, rev) {
  const i = rec.revs.findIndex(r => r.rev === rev); if (i < 0) return null;
  const r = rec.revs[i], next = rec.revs[i + 1];
  return { spec: { ...rec, ...r, rev }, from: i === 0 ? null : r.at, until: next ? next.at : Infinity };
}
const inWindow = (t, w, tz, rec) => (w.from == null ? keyOf(t, tz) >= rec.start : t >= w.from) && t < w.until;

function weightEvidence(S, rec, w, now, tz) {
  const ex = excluded(rec), [lo, hi] = RULES.weightRange;
  let dropped = 0; const seen = new Set(), ok = [];
  for (const x of S.food?.weights || []) {
    if (!x || !Number.isFinite(+x.at) || +x.at > now || x.demo || x.deleted) continue;
    const kg = +x.kg; if (!(kg >= lo && kg <= hi)) { dropped++; continue; }
    if (ex.has(evidenceId('weight', x))) continue;
    const k = `${x.at}|${kg}`; if (seen.has(k)) continue; seen.add(k);
    ok.push({ at: +x.at, kg, src: x.src || x.source || 'manual', day: keyOf(+x.at, tz) });
  }
  // Conflicting sources on one day: withhold that day (never pick the convenient one), and ask.
  const byDay = new Map(); for (const x of ok) (byDay.get(x.day) || byDay.set(x.day, []).get(x.day)).push(x);
  let conflicts = 0; const bad = new Set();
  for (const [d, xs] of byDay) { const srcs = new Set(xs.map(x => x.src)), kgs = xs.map(x => x.kg); if (srcs.size > 1 && Math.max(...kgs) - Math.min(...kgs) > RULES.weightConflictKg) { conflicts++; bad.add(d); } }
  const rs = ok.filter(x => !bad.has(x.day)).sort((a, b) => a.at - b.at), cps = [];
  for (const r of rs) {
    if (r.at >= w.until || !inWindow(r.at, w, tz, rec)) continue;
    const win = rs.filter(x => x.at > r.at - RULES.weightWindowDays * DAY && x.at <= r.at);
    if (win.length < RULES.weightMinReadings) continue;
    const avg = Math.round(win.reduce((a, x) => a + x.kg, 0) / win.length * 1000) / 1000;
    cps.push({ at: r.at, day: r.day, value: avg, met: w.spec.direction === 'down' ? avg <= w.spec.target : avg >= w.spec.target, quality: 'weigh-ins' });
  }
  return { cps, comparable: cps.length > 0, value: cps.at(-1)?.value ?? null, dropped, conflicts, relapse: true,
    ask: conflicts ? 'Two weigh-ins on the same day are more than 2 kg apart, so that day is left out. Which one is right? You can correct it in your weight log.' : null };
}

function strengthEvidence(S, rec, w, now, tz) {
  const sp = w.spec, ex = excluded(rec), cps = []; let withheld = null, comparable = false, best = null;
  for (const s of S.sessions || []) {
    if (!s || s.ex !== sp.ex || !validSet(s, now) || s.deleted || s.deletedAt || s.guided || s.type === 'W') continue;
    const kg = num(s.kg), reps = num(s.reps); if (!(kg > 0) || !(reps > 0)) continue;
    if (reps < sp.reps || (sp.repMax && reps > sp.repMax)) continue; // outside the rep range: not the comparison
    if (ex.has(evidenceId('set', s)) || keyOf(s.at, tz) < rec.start) continue;
    if (!techniqueOk(s)) { if (kg >= sp.target && inWindow(s.at, w, tz, rec) && (!withheld || s.at < withheld.at)) withheld = { at: s.at, kg, reps, reason: 'technique' }; continue; }
    comparable = true; if (!best || kg > best.kg) best = { kg, reps };
    if (!inWindow(s.at, w, tz, rec)) continue;
    const camera = s.good !== undefined && s.good !== null && !s.manual;
    cps.push({ at: s.at, day: dateOK(s.workoutDay) ? s.workoutDay : keyOf(s.at, tz), value: kg, met: kg >= sp.target, quality: camera ? 'camera-clean' : 'logged' });
  }
  cps.sort((a, b) => a.at - b.at);
  const firstMet = cps.find(c => c.met);
  if (withheld && firstMet && firstMet.at < withheld.at) withheld = null;
  return { cps, comparable, value: best?.kg ?? null, best, withheld, relapse: false,
    ask: withheld ? `Your ${withheld.kg} kg set had form flags from the camera, so it isn't counted toward your goal yet. Want another go at it when you feel fresh?` : null };
}

function runEvidence(S, rec, w, now, tz) {
  const sp = w.spec, ex = excluded(rec), cps = [], ineligible = []; let best = null;
  for (const r of S.runs || []) {
    if (!validRecord(r, now) || ex.has(evidenceId('run', r)) || keyOf(r.at, tz) < rec.start) continue;
    const id = r.id || String(r.at), distM = num(r.distM) || 0, moving = num(r.movingSec) || 0, elapsed = num(r.elapsedSec) || moving;
    const tread = !!(r.treadmill || r.indoor || r.source === 'treadmill');
    let why = null;
    if (r.hybrid || r.kind === 'hybrid' || r.segment) why = 'hybrid';
    else if (!(distM > 0)) why = 'no-distance';
    else if (distM < RULES.run5kM) why = 'partial';
    else if (tread && sp.protocol === 'outdoor') why = 'treadmill';
    else if (!tread && sp.protocol === 'treadmill') why = 'outdoor';
    else if ((num(r.pauses) || 0) > 0 || elapsed - moving > RULES.runPauseSec) why = 'paused';
    const split = num(r.best?.['5k']), whole = distM <= RULES.run5kWholeMaxM ? (moving || elapsed) : null, secs = split > 0 ? split : whole > 0 ? whole : null;
    if (!why && !secs) why = 'no-time';
    if (why) { ineligible.push({ id, reason: why }); continue; }
    const self = r.source === 'manual';
    if (!best || secs < best) best = secs;
    if (!inWindow(r.at, w, tz, rec)) continue;
    cps.push({ at: r.at, day: keyOf(r.at, tz), value: secs, met: secs <= sp.target, selfReport: self,
      quality: self ? 'self-report' : r.source === 'health' ? 'imported' : tread ? 'treadmill' : 'gps' });
  }
  cps.sort((a, b) => a.at - b.at);
  return { cps, comparable: best != null, value: best, ineligible, relapse: false,
    ask: cps.some(c => c.selfReport && c.met) ? 'You entered a 5 km time yourself. Was it one continuous, timed 5 km?' : null };
}

const inPause = (rec, key) => (rec.pauses || []).some(p => key >= p.from && (!p.to || key <= p.to));
function habitEvidence(S, rec, w, now, tz) {
  const sp = w.spec, today = keyOf(now, tz), from = w.from == null ? rec.start : keyOf(w.from, tz);
  let mon = mondayOf(from); const weeks = [], cps = [];
  const last = mondayOf(today), self = sp.habit === 'sleep';
  const idx = sp.habit === 'training' ? sessionIndex(S, mon, today, { now, tz }) : null;
  let run = 0, met = false, any = false;
  for (let n = 0; mon <= last && n < RULES.weeksMax; n++, mon = addDays(mon, 7)) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    const rest = days.every(k => k < from || holdOn(S, k, tz) || inPause(rec, k));
    const wk = { from: mon, rest, done: 0, self: 0 };
    weeks.push(wk); if (rest) continue;
    const times = [];
    for (const k of days) {
      if (k < from || k > today || holdOn(S, k, tz) || inPause(rec, k)) continue;
      if (idx) {
        for (const x of idx[k] || []) {
          if (x.kind === 'self-report') { wk.self++; continue; }
          if (isDone(x.outcome) && (!w.until || x.end < w.until)) { wk.done++; times.push(x.end); }
        }
      } else {
        const ev = dayEvidence(S, k, { now, tz });
        const hit = sp.habit === 'calm' ? ev.mind.finished > 0 : sp.habit === 'nutrition' ? ev.nutrition.met && !ev.nutrition.incomplete
          : sp.habit === 'steps' ? ev.activity.met : sp.habit === 'recovery' ? ev.recovery.actions > 0 : sp.habit === 'sleep' ? ev.sleep.logged : false;
        if (hit) { if (self) wk.self++; else wk.done++; times.push(startTime(k) + 26 * 36e5); }
      }
    }
    const count = self ? wk.self : wk.done; if (count > 0) any = true;
    wk.met = count >= sp.target;
    const complete = addDays(mon, 6) < today;
    if (wk.met) { run++; times.sort((a, b) => a - b); if (run >= sp.weeks) cps.push({ at: times[sp.target - 1], day: keyOf(times[sp.target - 1], tz), value: count, met: true, selfReport: self, quality: self ? 'self-report' : 'completions' }); met = true; }
    else if (complete) { any = true; run = 0; if (met) cps.push({ at: startTime(addDays(mon, 7)), day: addDays(mon, 6), value: count, met: false, quality: 'completions' }); }
  }
  const cur = weeks.filter(x => !x.rest).at(-1);
  return { cps, comparable: any, value: cur ? (self ? cur.self : cur.done) : null, weeks, selfReport: self, relapse: true, ask: self ? 'Your sleep entries are your own reports. Do you feel you have kept to your sleep routine?' : null };
}

function confirmEvidence(S, rec, w, now, tz) {
  const ans = (rec.confirmations || []).filter(c => c.rev === w.spec.rev).sort((a, b) => a.at - b.at).at(-1) || null;
  const cps = ans?.answer === 'yes' ? [{ at: ans.at, day: keyOf(ans.at, tz), value: null, met: true, selfReport: true, quality: 'self-report', confirmed: true }] : [];
  const lastAsk = ans?.at ?? startTime(rec.start), due = now - lastAsk >= (rec.checkEvery || RULES.checkEveryDays) * DAY
    || (rec.deadline && keyOf(now, tz) > rec.deadline);
  return { cps, comparable: !!ans, value: null, selfReport: true, relapse: false, due: !ans || ans.answer !== 'yes' ? due : false,
    ask: `A quick check on your goal${rec.label ? ` "${rec.label}"` : ''}: where are you with it? Only you can say, and there is no wrong answer.` };
}

const EVAL = { weight: weightEvidence, strength: strengthEvidence, run5k: runEvidence, habit: habitEvidence, confirm: confirmEvidence };

/* ---------- Status: the small pure API other code (and the simulator) reads ---------- */
/**
 * goalStatus(S, goalId, { now, tz, rev }) → { id, rev, state, firstAchievedAt, recognisedAt, evidence }.
 * state: one of STATES. evidence: { kind, quality, value, target, units, direction, late, phase ('first'|'repeat'|
 * 'sustained'|'relapsed'|'regained'|null), current, selfReport, ask (a neutral check-in, or null), retracted, … }.
 */
export function goalStatus(S = {}, goalId, opts = {}) {
  const now = opts.now ?? Date.now(), rec = find(S, goalId);
  if (!rec) return { id: goalId, rev: null, state: 'no-goal', firstAchievedAt: null, recognisedAt: null, evidence: null };
  const rev = Number.isInteger(opts.rev) ? opts.rev : rec.rev, w = revWindow(rec, rev);
  if (!w) return { id: goalId, rev, state: 'no-goal', firstAchievedAt: null, recognisedAt: null, evidence: null };
  // A withdrawn goal stops collecting evidence at the withdrawal (19 Dec 2026, study finding I): sessions logged after
  // the client gave it up never earn it an achieved date. Older records without withdrawnAt use the audit entry.
  const stop = rec.status === 'withdrawn' ? (rec.withdrawnAt ?? (rec.audit || []).findLast(a => a.event === 'withdrawn')?.at ?? Infinity) : Infinity;
  const tz = zoneOf(rec, opts), today = keyOf(now, tz), cap = Math.min(now, w.until, stop);
  const e = EVAL[rec.kind](S, rec, w, cap, tz);
  // A self-reported checkpoint counts only with the client's yes (given at or after it) for this revision.
  const yes = (rec.confirmations || []).filter(c => c.rev === rev).sort((a, b) => a.at - b.at).at(-1);
  const valid = e.cps.filter(c => !c.selfReport || c.confirmed || (yes?.answer === 'yes' && yes.at >= c.at));
  const first = valid.find(c => c.met) || null, deadline = w.spec.deadline;
  const awaiting = !first && e.cps.some(c => c.met && c.selfReport && !valid.includes(c));
  let phase = null, current = null;
  if (first) {
    const after = valid.filter(c => c.at >= first.at), lastC = after.at(-1);
    current = !!lastC.met;
    if (e.relapse && !lastC.met) phase = 'relapsed';
    else if (e.relapse && after.some(c => !c.met)) phase = 'regained';
    else if (lastC.at - first.at >= RULES.sustainDays * DAY && after.filter(c => c.met).length > 1) phase = 'sustained';
    else phase = after.filter(c => c.met).length > 1 ? 'repeat' : 'first';
  } else if (valid.length) current = !!valid.at(-1).met;
  const recognisedAt = rec.recognised?.[String(rev)]?.at ?? null;
  const evidence = { kind: rec.kind, ...(rec.domain ? { domain: rec.domain } : {}), target: w.spec.target, units: rec.units, direction: w.spec.direction,
    value: e.value, quality: (first || valid.at(-1) || e.cps.at(-1))?.quality || null, selfReport: !!(first?.selfReport || e.selfReport || (awaiting && e.cps.some(c => c.selfReport))),
    late: first ? !!(deadline && first.day > deadline) : null, phase, current, deadline,
    ask: e.ask && (awaiting || e.conflicts || e.withheld || (rec.kind === 'confirm' && !first) || (rec.kind === 'habit' && e.selfReport && awaiting)) ? e.ask : null,
    retracted: !!recognisedAt && !first,
    ...(e.dropped != null ? { dropped: e.dropped } : {}), ...(e.conflicts != null ? { conflicts: e.conflicts } : {}),
    ...(e.withheld ? { withheld: e.withheld } : {}), ...(e.ineligible ? { ineligible: e.ineligible } : {}), ...(e.weeks ? { weeks: e.weeks } : {}), ...(e.best ? { best: e.best } : {}) };
  const out = st => ({ id: rec.id, rev, state: st, firstAchievedAt: first?.at ?? null, recognisedAt, evidence });
  if (rev < rec.rev) return out('revised');
  if (rec.status === 'withdrawn') return out('withdrawn');
  if (first) return out('achieved');
  if (awaiting) return out('pending');
  if (rec.status === 'paused' || holdOn(S, today, tz) || inPause(rec, today)) return out('paused');
  if (rec.kind === 'confirm') return out(e.due ? 'pending' : e.comparable ? 'progressing' : 'insufficient-evidence');
  if (deadline && today > deadline) return out(e.comparable ? 'missed' : 'insufficient-evidence');
  return out(e.comparable ? 'progressing' : 'insufficient-evidence');
}
/** Every goal's status, newest first. */
export const goalStatuses = (S = {}, opts = {}) => [...(S.goalRecords || [])].sort((a, b) => b.createdAt - a.createdAt).map(r => goalStatus(S, r.id, opts));

/* ---------- Recognition (shown to the client) and messages (sent to them): two separate things ---------- */
/** Call when the reached goal was actually presented (on screen or announced). Once per revision, ever. */
export function recognise(S, id, { now = Date.now(), tz, visible = false } = {}) {
  const rec = find(S, id); if (!rec) return { recognised: false, reason: 'no-goal' };
  if (!visible) return { recognised: false, reason: 'not-visible' };
  const st = goalStatus(S, id, { now, tz });
  if (st.state !== 'achieved') return { recognised: false, reason: st.state };
  const k = String(rec.rev); rec.recognised ||= {};
  if (rec.recognised[k]) return { recognised: true, first: false };
  rec.recognised[k] = { at: now, evidenceAt: st.firstAchievedAt }; audit(rec, 'recognised', now);
  return { recognised: true, first: true };
}
/**
 * Presentation (audit brief Phase 4, 18 Dec 2026). A render is not a presentation: js/barrier-ui.js offers the goal card
 * to the presentation gate (js/usage.js presenceGate: app in front, Training showing, the card on screen for the 600 ms
 * dwell, or reached by assistive technology) under presentKey(), and only presented() then recognises the goal and counts
 * the prompt as shown. The key names the client, the goal, its revision, its corrections and the evidence that reached
 * it, so another account, a new revision, a correction or a retracted set cancels a presentation still waiting.
 * null: nothing to present (not achieved, withdrawn, a next choice already made for this revision).
 */
export function presentKey(S, id, { now = Date.now(), tz } = {}) {
  const rec = find(S, id); if (!rec || rec.status === 'withdrawn' || (rec.next && rec.next.rev === rec.rev)) return null;
  const st = goalStatus(S, id, { now, tz }); if (st.state !== 'achieved') return null;
  return [uidOf(S), rec.id, rec.rev, (rec.corrections || []).length, st.firstAchievedAt].join('|');
}
/** The card was presented under `key`. A key that no longer matches (stale) changes nothing. */
export function presented(S, id, key, { now = Date.now(), tz } = {}) {
  if (!key || presentKey(S, id, { now, tz }) !== key) return { recognised: false, reason: 'stale' };
  const r = recognise(S, id, { now, tz, visible: true }); promptShown(S, id, now); return r;
}
/** Shown on enough presented days with no answer: the card stops. Hidden renders never add to this (presented() only). */
export const ignoredPrompt = (S, id) => { const r = find(S, id); return !!r && (r.prompts?.shown || []).length >= RULES.ignoredLimit && !r.prompts?.answeredAt; };
const localMinutes = (t, tz) => {
  if (!tz) { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); }
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
  return (+p.hour % 24) * 60 + +p.minute;
};
export const inQuietHours = (t, tz) => { const m = localMinutes(t, tz); return m >= RULES.quietStart || m < RULES.quietEnd; };
/** May the app send a message about this goal now? { eligible, reason }. Never for an unmet goal, never twice, never
 *  in quiet hours, after an opt-out or after prompts were ignored. Recognition in the app does not depend on this. */
export function messageEligible(S, id, { now = Date.now(), tz } = {}) {
  const rec = find(S, id); if (!rec) return { eligible: false, reason: 'no-goal' };
  const st = goalStatus(S, id, { now, tz }); if (st.state !== 'achieved') return { eligible: false, reason: 'not-achieved' };
  if (rec.prompts?.optOut || S.prefs?.goalMessages === false) return { eligible: false, reason: 'opted-out' };
  if (rec.messaged?.[String(rec.rev)]) return { eligible: false, reason: 'already-sent' };
  if ((rec.prompts?.shown || []).length >= RULES.ignoredLimit && !rec.prompts?.answeredAt) return { eligible: false, reason: 'ignored' };
  if (inQuietHours(now, tz || rec.tz || undefined)) return { eligible: false, reason: 'quiet-hours' };
  return { eligible: true, reason: null };
}
export function markMessaged(S, id, now = Date.now()) { const r = find(S, id); if (!r) return null; (r.messaged ||= {})[String(r.rev)] = now; audit(r, 'messaged', now); return r; }
/** A goal prompt (card, check-in) was shown on this day. Two days shown with no answer: it stops. */
export function promptShown(S, id, now = Date.now()) {
  const r = find(S, id); if (!r) return null; const p = (r.prompts ||= {}), k = keyOf(now, r.tz || undefined);
  if (!(p.shown ||= []).includes(k)) { p.shown.push(k); if (p.shown.length > 10) p.shown.shift(); r.updatedAt = Math.max(r.updatedAt || 0, now); }
  return r;
}
export function promptAnswered(S, id, now = Date.now()) { const r = find(S, id); if (!r) return null; const p = (r.prompts ||= {}); p.answeredAt = now; p.shown = []; return r; }
export function optOut(S, id, now = Date.now()) { const r = find(S, id); if (!r) return null; (r.prompts ||= {}).optOut = true; audit(r, 'opted-out', now); return r; }

/* ---------- The next choice, one plain win, the goal card ---------- */
/** Record the client's next choice after a reached goal (keep, new, less, pause, finish). Refused for an unmet goal. */
export function setNext(S, id, choice, now = Date.now(), { tz } = {}) {
  const r = find(S, id); const c = choice === 'routine' ? 'keep' : choice;
  if (!r || !NEXT.some(n => n.id === c)) return null;
  if (goalStatus(S, id, { now, tz }).state !== 'achieved') return null;
  r.next = { choice: c, at: now, rev: r.rev };
  r.followUp = ['keep', 'less', 'pause'].includes(c) ? now + RULES.followUpDays * DAY : null; // "finish" is a success: no follow-up
  promptAnswered(S, id, now); audit(r, 'next', now, { choice: c });
  return r.next;
}
export const followUpDue = (S, id, now = Date.now()) => { const r = find(S, id); return !!(r?.followUp && now >= r.followUp && r.status !== 'withdrawn'); };
/** The reached goal Home's goal card should offer, or null: achieved for its current revision, no next choice yet. */
export function cardGoal(S = {}, { now = Date.now(), tz } = {}) {
  for (const r of [...(S.goalRecords || [])].sort((a, b) => a.createdAt - b.createdAt)) {
    if (r.status === 'withdrawn' || (r.next && r.next.rev === r.rev)) continue;
    const st = goalStatus(S, r.id, { now, tz });
    if (st.state === 'achieved') return { id: r.id, rev: r.rev, status: st };
  }
  return null;
}
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const fmt = (v, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d);
const dateText = (t, tz) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(tz ? { timeZone: tz } : {}) });
function describe(rec, spec = rec) {
  if (rec.kind === 'weight') return `an average of ${fmt(spec.target)} kg`;
  if (rec.kind === 'strength') return `${fmt(spec.target, 2)} kg for ${spec.reps}${spec.repMax ? `–${spec.repMax}` : ''} reps`;
  if (rec.kind === 'run5k') return `5 km in ${mmss(spec.target)}`;
  if (rec.kind === 'habit') return `${spec.target} ${rec.units || 'times'} a week for ${spec.weeks} week${spec.weeks === 1 ? '' : 's'}`;
  return rec.label ? `"${rec.label}"` : 'the goal you set';
}
/**
 * One plain win and one next choice: { win, next: { id, label }, others: [{ id, label }] }. Only an achieved goal is
 * ever called reached; otherwise the line acknowledges the work and what the evidence shows.
 */
export function winAndNext(S = {}, id, { now = Date.now(), tz } = {}) {
  const rec = find(S, id), st = goalStatus(S, id, { now, tz });
  if (!rec || ['no-goal', 'withdrawn', 'revised'].includes(st.state)) return { win: null, next: null, others: [] };
  const e = st.evidence, z = zoneOf(rec, { tz });
  const effort = (() => {
    if (rec.kind === 'weight' && e.value != null) return `Your 7-day average is ${fmt(e.value)} kg, ${fmt(Math.abs(e.value - e.target))} kg from your goal of ${fmt(e.target)} kg.`;
    if (rec.kind === 'strength' && e.best) return `Your best comparable set so far: ${fmt(e.best.kg, 2)} kg for ${e.best.reps}.`;
    if (rec.kind === 'run5k' && e.value) return `Your best eligible 5 km so far: ${mmss(e.value)}.`;
    if (rec.kind === 'habit' && e.weeks) return `${e.value || 0} of ${e.target} this week.`;
    if (rec.kind === 'confirm') return `You're working on ${describe(rec)}.`;
    return 'Every session you log adds to the picture.';
  })();
  if (st.state === 'achieved') {
    const self = e.selfReport ? 'You told us you reached your goal' : 'You reached your goal';
    return { win: `${self}: ${describe(rec)}, on ${dateText(st.firstAchievedAt, z)}.`, next: NEXT[0], others: NEXT.slice(1) };
  }
  if (st.state === 'pending') return { win: e.ask || 'A quick check on your goal when you have a moment.', next: { id: 'confirm', label: 'Answer the check-in' }, others: [{ id: 'later', label: 'Not now' }] };
  if (st.state === 'paused') return { win: 'Your goal is on hold. Nothing counts against you while it is.', next: { id: 'resume', label: 'Pick it up again' }, others: [] };
  if (st.state === 'missed') return { win: `${effort} The date you set has passed.`, next: { id: 'revise', label: 'Set a new date' }, others: [{ id: 'new', label: 'Try something new' }, { id: 'pause', label: 'Take a break' }] };
  if (st.state === 'insufficient-evidence') return { win: e.ask || 'Not enough logged yet to show where you are.', next: { id: 'log', label: 'Log it next time' }, others: [{ id: 'revise', label: 'Change the goal' }] };
  return { win: e.ask ? `${effort} ${e.ask}` : effort, next: { id: 'keep-going', label: 'Keep going with the plan' }, others: [{ id: 'revise', label: 'Change the goal' }, { id: 'pause', label: 'Take a break' }] };
}

/* ---------- The existing weight goal (profile.goal + goalKg) as a record ---------- */
const WEIGHT_GOALS = { lose: 'down', gain: 'up' };
const minor = p => p?.ageBand === 'under18' || (() => { const a = ageNow(p || {}); return a != null && a < 18; })();
/** Keep one record in step with the profile's goal weight: created once, revised when goalKg changes, withdrawn when
 *  the goal is no longer to lose or gain. Under-18s see no weight, so they get no weight goal. Returns the record or null. */
export function fromProfile(S = {}, { now = Date.now(), tz } = {}) {
  const p = S.profile || {}, dir = WEIGHT_GOALS[p.goal], kg = num(p.goalKg);
  const mine = (S.goalRecords || []).filter(r => r.kind === 'weight' && r.source === 'profile');
  const live = mine.find(r => r.status !== 'withdrawn') || null;
  if (minor(p) || !dir || !(kg > 0)) { if (live) withdraw(S, live.id, now); return null; }
  if (live) { if (live.target !== kg || live.direction !== dir) revise(S, live.id, { target: kg, direction: dir }, now); return live; }
  const first = (S.food?.weights || []).filter(w => w && +w.kg >= RULES.weightRange[0] && +w.kg <= RULES.weightRange[1] && +w.at <= now).sort((a, b) => a.at - b.at)[0];
  return createGoal(S, { id: `g:${uidOf(S)}:profile-weight:${mine.length}`, kind: 'weight', baseline: first ? +first.kg : num(p.weight), target: kg, direction: dir,
    units: 'kg', start: keyOf(now, tz), deadline: dateOK(p.goalDate) ? p.goalDate : null, tz: tz || null, source: 'profile' }, now);
}

/* ---------- Two copies of the records (two devices, a restore): one deterministic merge ---------- */
const minAt = (a = {}, b = {}) => { const out = {}; for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) { const x = a[k], y = b[k]; const ax = typeof x === 'object' ? x?.at : x, ay = typeof y === 'object' ? y?.at : y; out[k] = ax == null ? y : ay == null ? x : ax <= ay ? x : y; } return out; };
const union = (a = [], b = [], key, max) => { const m = new Map(); for (const x of [...a, ...b]) { const k = key(x); if (!m.has(k)) m.set(k, x); } const out = [...m.values()].sort((x, y) => (x.at - y.at) || (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0)); return max ? out.slice(-max) : out; };
/** Merge two lists of goal records. Order-independent and repeatable: recognition and messages keep the EARLIEST time
 *  (shown once is shown), the definition comes from the higher revision. */
export function merge(a = [], b = []) {
  const by = new Map();
  for (const r of [...a, ...b]) { if (!r?.id) continue; const o = by.get(r.id); by.set(r.id, o ? mergeOne(o, r) : r); }
  return [...by.values()].sort((x, y) => (x.createdAt - y.createdAt) || (x.id < y.id ? -1 : 1)).map(r => JSON.parse(JSON.stringify(r)));
}
function mergeOne(x, y) {
  const jx = JSON.stringify(x), jy = JSON.stringify(y);
  const base = x.rev !== y.rev ? (x.rev > y.rev ? x : y) : (x.updatedAt || 0) !== (y.updatedAt || 0) ? ((x.updatedAt || 0) > (y.updatedAt || 0) ? x : y) : jx >= jy ? x : y;
  const later = (x.next?.at || 0) !== (y.next?.at || 0) ? ((x.next?.at || 0) > (y.next?.at || 0) ? x : y) : base;
  const px = x.prompts || {}, py = y.prompts || {};
  const prompts = (x.prompts || y.prompts) ? { ...((px.optOut || py.optOut) ? { optOut: true } : {}), shown: [...new Set([...(px.shown || []), ...(py.shown || [])])].sort().slice(-10),
    ...((px.answeredAt || py.answeredAt) ? { answeredAt: Math.max(px.answeredAt || 0, py.answeredAt || 0) } : {}) } : undefined;
  const out = { ...base,
    revs: union(x.revs, y.revs, r => String(r.rev).padStart(6, '0')).sort((p, q) => p.rev - q.rev),
    createdAt: Math.min(x.createdAt, y.createdAt), updatedAt: Math.max(x.updatedAt || 0, y.updatedAt || 0),
    audit: union(x.audit, y.audit, e => `${e.at}|${e.event}|${e.rev}`, RULES.auditMax),
    next: later.next ?? null, followUp: later.followUp ?? null };
  if (x.recognised || y.recognised) out.recognised = minAt(x.recognised, y.recognised);
  if (x.messaged || y.messaged) out.messaged = minAt(x.messaged, y.messaged);
  if (x.confirmations || y.confirmations) out.confirmations = union(x.confirmations, y.confirmations, c => `${c.at}|${c.rev}|${c.answer}`, RULES.confirmMax);
  if (x.corrections || y.corrections) out.corrections = union(x.corrections, y.corrections, c => `${c.at}|${(c.exclude || []).join(',')}`, RULES.correctionMax);
  if (x.pauses || y.pauses) out.pauses = union(x.pauses?.map(p => ({ ...p, at: 0 })), y.pauses?.map(p => ({ ...p, at: 0 })), p => `${p.from}|${p.to}`).map(({ at, ...p }) => p);
  if (prompts) out.prompts = prompts;
  return out;
}
