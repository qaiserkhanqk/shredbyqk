// Connects the personal model (js/personal-model.js) to the app's own logs. Reads what is already stored (check-ins,
// mood log, Apple Health / Health Connect nights and HRV, training log); stores nothing twice except a small daily
// digest in S.pmodel on this phone. Never sent to the coach (the coach copy is an allowlist in js/brain-today.js
// forSync), never to analytics, never to an AI service. Shadow mode: it does not change the plan.
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import * as PM from './personal-model.js';
import { dayKey } from './load.js';
import { measured } from './readyone.js';
import { nightSleepMin } from './health.js';
import { pageNights } from './daily-inputs.js';
import { dayPlan } from './plan-change.js';
import { pauseOn } from './opportunity.js'; // cycle-safe: opportunity.js imports this module too; both only call at run time
import { planDayFacts, sessionIndex, isDone, recordWhy } from './evidence.js'; // run-time only (21 Dec 2026)

const DAY = 864e5;
/** Which digest fields come from which data source (Settings → "What the brain uses" switches). Sleep belongs to the
 *  source that recorded it ('sleep:health' device nights, 'sleep:checkin' typed in a check-in): turning check-ins off
 *  removes check-in sleep from every stored day, however old (13 Dec 2026 review, coach.md C3), and leaves device sleep. */
// 14 Dec 2026 5/5 work (learning): steps (phone or watch, S.food.steps) belong to 'health' and protein (food log) to
// 'food', for the new links; switching either off removes them from every stored day like the others.
export const FIELDS_OF = Object.freeze({ health: ['sleep:health', 'hrv', 'rmssd', 'steps'], checkin: ['energy', 'mood', 'stress', 'sore', 'sleep:checkin'], training: ['rpe', 'slot', 'done', 'minutes'], food: ['protein'] });

/** The model, upgraded in place when it was saved by an older version (its stored days are re-read and re-learned). */
export function model(S) {
  const M = (S.pmodel ||= PM.newModel(null));
  if (M.v !== PM.LEARN_VERSION) { for (const [k, r] of Object.entries(M.rows || {})) M.rows[k] = PM.cleanRow(r); M.v = PM.LEARN_VERSION; PM.rebuild(M); }
  return M;
}
const offList = S => Object.entries(S?.dayBrainPrefs?.off || {}).filter(([, v]) => v).map(([k]) => k);
const GAP = 90 * 60e3, SAME = 20 * 60e3;
const slotOf = at => (new Date(at).getHours() < 12 ? 'am' : 'pm');
const planAt = (k, time) => { const m = /^(\d{1,2}):(\d{2})/.exec(time || ''); return m ? new Date(`${k}T${m[1].padStart(2, '0')}:${m[2]}:00`).getTime() : null; };

/**
 * Every session opportunity of each day, one by one: what was planned beforehand (S.plan days and time), what the
 * person answered (S.oppLog: missed, rescheduled, cancelled, partial...), what was logged in the app (sets grouped
 * into sessions) and what a watch or another app saved (counted once when it is the same workout). A planned day with
 * nothing logged and no answer stays 'unknown': silence is never a miss.
 */
export function opportunities(S, from, to) {
  const out = {}, add = (k, o) => { if (k < from || k > to) return; (out[k] ||= []).push(o); };
  // Logged sessions. Sets stamped with a workout id (js/worklog.js workoutStamp, or a linked watch copy via
  // sameWorkoutAs) are one workout each, whatever their order or the clock: two morning workouts count twice, one that
  // crosses noon counts once in the slot it started. Older sets without an id: more than 90 minutes apart is a new
  // session. Demo sets and warm-up sets (type 'W') are not workouts.
  const ses = [], byId = new Map(), legacy = [];
  for (const x of S.sessions || []) {
    if (!x || x.demo || x.deleted || x.type === 'W' || !(x.at > 0)) continue;
    const id = idOK(x.sameWorkoutAs) ? x.sameWorkoutAs : idOK(x.workoutId) ? x.workoutId : null;
    if (!id) { legacy.push(x); continue; }
    const start = x.workoutStart > 0 ? x.workoutStart : x.at, w = byId.get(id);
    const rank = [idOK(x.sameWorkoutAs) ? 1 : 0, x.workoutStart > 0 ? 0 : 1, start];
    if (!w || rank < w.rank) byId.set(id, { id, start, end: Math.max(start, w?.end || 0, x.at), day: /^\d{4}-\d{2}-\d{2}$/.test(x.workoutDay) ? x.workoutDay : null, slot: x.workoutSlot === 'am' || x.workoutSlot === 'pm' ? x.workoutSlot : null, src: 'app', rank });
    else w.end = Math.max(w.end, x.at);
  }
  for (const w of byId.values()) ses.push(w);
  for (const x of legacy.sort((a, b) => a.at - b.at)) {
    const c = ses.findLast(m => !m.id && m.src === 'app');
    if (c && x.at - c.end <= GAP && x.at >= c.start) c.end = x.at; else ses.push({ start: x.at, end: x.at, src: 'app' });
  }
  for (const w of S.outside || []) if (+w.start && +w.end && !ses.some(m => m.src === 'app' && w.start <= m.end + SAME && w.end >= m.start - SAME)) ses.push({ start: +w.start, end: +w.end, src: 'watch' });
  const done = {};
  for (const m of ses.sort((a, b) => a.start - b.start || String(a.id).localeCompare(String(b.id)))) (done[m.day || dayKey(m.start)] ||= []).push(m);
  // Planned beforehand.
  const plan = S.plan || {}, days = Array.isArray(plan.days) ? plan.days : [];
  const answers = {};
  for (const e of S.oppLog || []) if (e?.day && e.id) answers[`${e.day}|${e.id}`] = e; // later entries win
  const start = Date.parse(`${from}T12:00:00`), end = Date.parse(`${to}T12:00:00`);
  for (let t = start; t <= end; t += DAY) {
    const k = dayKey(t), list = [...(done[k] || [])];
    if (days.includes(new Date(t).getDay())) {
      const at = planAt(k, plan.time), id = 'plan', slot = at ? slotOf(at) : list[0] ? (list[0].slot || slotOf(list[0].start)) : 'am';
      // 21 Dec 2026 (QK 4.7 brief Batch 1 item 3): the plan counts as done only by the shared rule (js/evidence.js
      // planDayFacts): any set or watch workout used to complete it, so one unfinished set or an unrelated run did.
      const ans = answers[`${k}|${id}`], F = planDayFacts(S, k);
      let status = ans?.status || 'unknown';
      const hit = F.status === 'completed' ? list.findIndex(m => (F.src === 'watch' ? m.src === 'watch' : m.src === 'app')) : -1;
      if (F.status === 'completed' && !['partial'].includes(status)) { status = 'completed'; if (hit >= 0) list.splice(hit, 1); }
      else if (F.status === 'partial' && status === 'unknown') status = 'partial';
      else if (F.status === 'safety-stop' && status === 'unknown') status = 'blocked';
      else if (S.dayBrain?.days?.[k]?.ill && status === 'unknown') status = 'blocked';
      add(k, { id, slot, status, ...(at ? { plannedAt: at } : {}), src: 'plan' });
    }
    // Extra workouts: 'completed' only when that workout finished (sessionIndex outcome); a watch workout is device-ended.
    const idx = list.length ? (sessionIndex(S, k, k)[k] || []) : [];
    for (const m of list) { const x = m.id ? idx.find(z => z.id === m.id) : null, st = m.src === 'watch' ? 'completed' : x ? (isDone(x.outcome) ? 'completed' : x.outcome === 'partial' ? 'partial' : 'unknown') : idx.some(z => z.legacy && isDone(z.outcome)) ? 'completed' : 'unknown';
      add(k, { id: m.id ? `w:${m.id}` : `${m.src}-${m.start}`, slot: m.slot || slotOf(m.start), status: st, src: m.src }); }
  }
  // Answers about opportunities that were not on the plan (an offered extra session, a moved one).
  for (const e of Object.values(answers)) if (e.id !== 'plan' && OPP_OK.includes(e.status) && (e.slot === 'am' || e.slot === 'pm') && !(out[e.day] || []).some(o => o.id === e.id)) add(e.day, { id: e.id, slot: e.slot, status: e.status, src: 'you' });
  return out;
}
const OPP_OK = PM.OPP_STATUS;
const idOK = x => typeof x === 'string' && /^[\w.:~-]{1,128}$/.test(x);

import { workoutFacts, opportunityFacts, recordHistory, recordOutcome } from './workout-evidence.js';
const chronological = (xs, now) => (xs || []).filter(x=>x && (x.at==null || x.at<=now))
  .sort((a,b)=>(a.at||0)-(b.at||0) || (a.rev||0)-(b.rev||0) || JSON.stringify(a).localeCompare(JSON.stringify(b)));

// Missing arrays or a marked partial read do not authorise replacing a snapshot.
// Loaded [] means an explicit empty list. Revocation always beats preservation.
function retained(S, old, off, day) {
  const r={}, loading=S.modelLoading||{}, data=S.health?.data;
  const keep=(...keys)=>{for (const k of keys) if(old[k]!=null)r[k]=old[k]};
  if(!off.has('training')){
    if(loading.training || !Array.isArray(S.sessions)) keep('opps');
    if(loading.training || !Array.isArray(S.loads)) keep('rpe','minutes');
    if(loading.training || !Array.isArray(S.opportunities)) keep('opportunities');
  }
  const healthMissing=loading.health || !data?.nights || (S.modelCoverage?.health && day<S.modelCoverage.health);
  const checkMissing=loading.checkin || !Array.isArray(S.readiness);
  if(!off.has('checkin')){
    if(checkMissing) keep('sore','stress');
    if(loading.checkin || !Array.isArray(S.moodLog)) keep('mood','energy');
  }
  if(!off.has('health') && (loading.health || !S.food?.steps)) keep('steps');
  if(!off.has('food') && (loading.food || !Array.isArray(S.food?.log))) keep('protein');
  if(!off.has('health') && (loading.health || !data?.nightly?.hrv_sdnn || (S.modelCoverage?.health && day<S.modelCoverage.health))) keep('hrv');
  if(old.sleepSource==='health' ? !off.has('health') && healthMissing :
     old.sleepSource==='checkin' ? !off.has('checkin') && checkMissing :
     !off.has('health') && !off.has('checkin') && healthMissing && checkMissing) keep('sleep','sleepSource');
  return r;
}
export function rowsFrom(S, from, to, now=Infinity, events=opportunityFacts(S.opportunities,now)) {
  const off=new Set(offList(S)), T={}, loading=S.modelLoading||{};
  const row=k=> /^\d{4}-\d{2}-\d{2}$/.test(k) && k>=from && k<=to && Number.isFinite(Date.parse(k))
    && new Date(k).toISOString().slice(0,10)===k ? (T[k] ||= {}) : null;
  for(const [day,old] of Object.entries(S.pmodel?.rows||{})){
    if(day<from || day>to)continue;
    const r=retained(S,old,off,day);
    if(Object.keys(r).length)T[day]=r;
  }
  if(!off.has('checkin') && !loading.checkin) {
    for(const e of chronological(S.moodLog,now)){
      const r=row(e.day); if(!r)continue;
      if(e.energy)r.energy=e.energy; if(e.mood)r.mood=e.mood;
    }
    for(const c of chronological(measured(S.readiness),now)){
      const r=row(dayKey(c.at)); if(!r)continue;
      if(Number.isFinite(c.stress))r.stress=c.stress;
      if(Number.isFinite(c.soreness))r.sore=c.soreness;
      // 20 Dec 2026 (QK decision D): an explicit correction of the device night (sleepFix) is kept over the recording.
      if(+c.sleepH>0 && r.sleepSource!=='health'){r.sleep=+c.sleepH;r.sleepSource=c.sleepFix?'corrected':'checkin'}
    }
  }
  if (!off.has('health') && !loading.health) {
    const shift = k => dayKey(Date.parse(`${k}T12:00:00`) + DAY); // a night belongs to the morning after
    for (const [k, n] of Object.entries(S.health?.data?.nights || {})) { const r = row(shift(k)); if (r && n?.asleepMin > 0 && r.sleepSource !== 'corrected') { r.sleep = nightSleepMin(n) / 60; r.sleepSource = 'health'; } }
    for (const [k, v] of Object.entries(S.health?.data?.nightly?.hrv_sdnn || {})) { const r = row(shift(k)); if (r && Number.isFinite(v?.value)) r.hrv = v.value; }
    for (const [k, v] of Object.entries(S.health?.data?.nightly?.hrv_rmssd || {})) { const r = row(shift(k)); if (r && Number.isFinite(v?.value)) r.rmssd = v.value; }
  }
  if (!off.has('checkin') && !loading.checkin) for (const x of pageNights(S, { now })) { const r = row(x.day); if (r && (x.fix || r.sleep == null)) { r.sleep = x.h; r.sleepSource = x.fix ? 'corrected' : 'checkin'; } } // typed on the Sleep page
  if (!off.has('health') && !loading.health) for (const [k, v] of Object.entries(S.food?.steps || {})) { const r = row(k); if (r && v > 0) r.steps = +v; } // 0 = not allowed or not synced: unknown
  if (!off.has('food') && !loading.food && Array.isArray(S.food?.log)) {
    const day = {}; for (const e of eatenEntries(S.food.log, now)) if (e.protein > 0) { const k = dayKey(e.at); day[k] = (day[k] || 0) + e.protein; }
    for (const [k, g] of Object.entries(day)) { const r = row(k); if (r) r.protein = Math.round(g); }
  }
  if (!off.has('training') && !loading.training) {
    // A cache that has not loaded (no sessions array) keeps the stored days; an explicitly empty list is real.
    if (Array.isArray(S.sessions)) {
      for (const k of Object.keys(T)) delete T[k].opps;
      for (const [k, opps] of Object.entries(opportunities(S, from, to))) { const r = row(k); if (r) r.opps = opps; }
    }
    // Calendar plan events (S.opportunities, with revisions): kept for the day's record, never a label by themselves.
    for (const e of events) { if (['deleted', 'conflict'].includes(e.status)) continue; const r = row(e.day); if (r) (r.opportunities ||= []).push({ slot: e.slot, status: e.status }); }
    for (const l of chronological(S.loads, now)) { const r = row(dayKey(l.at)); if (!r) continue; if (l.rpe > 0) r.rpe = +l.rpe; if (l.minutes > 0) r.minutes = +l.minutes; }
  }
  return T;
}

/**
 * Bring the model up to today (only days it has not seen, plus today again for late logs), then note today's final
 * plan decision. Called after the daily brain decides. Returns the model.
 */
export function update(S, d = null, now = Date.now()) {
  if (!PM.LEARN_FLAGS.enabled) return null;
  const M = model(S), today = dayKey(now);
  // A source switched off since last time: remove its fields and re-learn without them (never resurrected).
  const off = offList(S).flatMap(k => FIELDS_OF[k] || []), was = M.off || [];
  if (off.some(f => !was.includes(f))) PM.purge(M, off);
  M.off = off;
  // Re-read the last 14 days every time (late logs, edits, a watch that synced late, deletions), older days once.
  const back = dayKey(now - 14 * DAY), from0 = M.last && M.last < back ? M.last : M.last ? back : dayKey(now - 120 * DAY);
  // "Forget what you've learned" (PM.forget): days logged before it are never read back in.
  const from = M.forgotOn && M.forgotOn > from0 ? M.forgotOn : from0;
  // Calendar plan revisions: a dated record of what was planned before it happened, and later corrected outcomes kept
  // apart from it (M.forecasts / M.evaluations, js/workout-evidence.js). Never rewritten afterwards.
  const trainingOff = offList(S).includes('training');
  const events = trainingOff || S.modelLoading?.training ? [] : opportunityFacts(S.opportunities, now);
  recordHistory(M, events, dayKey(now - (PM.KEEP_DAYS - 1) * DAY), now, trainingOff);
  if (trainingOff) { M.schedule = null; delete M.lastOffer; }
  const T = rowsFrom(S, from, today, now, events);
  for (const k of Object.keys(M.rows)) if (k >= from && k <= today && !T[k]) PM.unobserve(M, k); // logs deleted
  // Older days: a session the person deleted is forgotten even outside the 14-day re-read (review 12 Dec 2026). Only when
  // the sessions list is really loaded: a missing list is an incomplete load, never a deletion.
  if (Array.isArray(S.sessions) && !S.modelLoading?.training && !trainingOff) {
    const appDays = new Set(S.sessions.filter(x => x && !x.demo && Number.isFinite(x.at)).map(x => dayKey(x.at)));
    for (const k of Object.keys(M.rows)) if (k < from && (!M.forgotOn || k >= M.forgotOn) && (M.rows[k].opps || []).some(o => o.src === 'app') && !appDays.has(k)) {
      const R = rowsFrom(S, k, k, now, events); PM.unobserve(M, k); if (R[k]) PM.observe(M, k, R[k]);
    }
  }
  for (const k of Object.keys(T).sort()) PM.observe(M, k, T[k]);
  if (d?.day === today) PM.noteDecision(M, d);
  return M;
}

/* ---------- The person's own answer about today's planned session (S.oppLog, on this phone only) ---------- */
// 'rescheduled' = "Doing it another day": not an outcome, so it never counts as a miss.
// 'missed'      = "Skipping today": the person said it will not happen, so it is a real miss.
// A session logged later the same day still wins (opportunities() marks it completed). null takes the answer back.
// 'completed'   = "Yes, I trained" from the evening question (trained without logging it in the app).
export const PLAN_ANSWERS = Object.freeze(['rescheduled', 'missed', 'completed']);
const KEEP_ANSWERS = 200;
export function answerPlan(S, status, now = Date.now(), day = dayKey(now)) {
  if (status !== null && !PLAN_ANSWERS.includes(status)) return undefined;
  const log = (S.oppLog ||= []);
  for (let i = log.length - 1; i >= 0; i--) if (log[i]?.day === day && log[i].id === 'plan') log.splice(i, 1);
  if (status) log.push({ day, id: 'plan', status, at: now });
  if (log.length > KEEP_ANSWERS) log.splice(0, log.length - KEEP_ANSWERS);
  return status;
}
/** Today's answer, or null. */
export const planAnswer = (S, now = Date.now()) => (S.oppLog || []).filter(e => e?.day === dayKey(now) && e.id === 'plan').pop()?.status || null;

/* ---------- The evening question: "Did you train today?" ---------- */
// On a planned day with nothing logged and no answer: from 19:00, or two hours after the planned time if later. Until
// noon the next morning it asks about yesterday instead. "Not now" (S.trainAsk[day]) leaves the day silent: unknown,
// never a miss. Returns { day, yesterday } or null.
export const ASK_FROM_HOUR = 19;
export function trainAsk(S, now = Date.now()) {
  const h = new Date(now).getHours(), yesterday = h < 12, day = dayKey(yesterday ? now - DAY : now);
  if (!(S.plan?.days || []).includes(new Date(`${day}T12:00:00`).getDay())) return null;
  if (!yesterday) {
    const pa = planAt(day, S.plan?.time), from = Math.max(pa ? pa + 2 * 3600e3 : 0, new Date(`${day}T${String(ASK_FROM_HOUR).padStart(2, '0')}:00:00`).getTime());
    if (now < from) return null;
  }
  if (S.trainAsk?.[day]) return null;
  // 19 Dec 2026 (journey brief §1, check 02): a rest the person chose (or a session they moved away) is an answer
  // already; asking "Did you train?" that evening would contradict it. Undo brings the question back.
  if (dayPlan(S, day).rest) return null;
  // 20 Dec 2026 (journey brief §3, check 07; found by the 100,000-scenario suite): after Finish, or during a pause the
  // person chose, routine prompts stop. js/opportunity.js pauseOn is the one rule for both (a newer goal ends an old finish).
  if (pauseOn(S, day)) return null;
  // 21 Dec 2026 (QK 4.7 B1-3 follow-up): working sets logged with no Finish leave the plan "started"; that person trained,
  // so the evening question stays away (the app offers Resume). Working = a valid set (js/evidence.js recordWhy) that is
  // not a warm-up (type 'W') and has reps; a warm-up alone still gets the question.
  if (planDayFacts(S, day).status === 'started' && (S.sessions || []).some(x => x && x.type !== 'W' && Number(x.reps) > 0
    && recordWhy('set', x, now) === null && dayKey(+x.at) === day)) return null;
  const o = (opportunities(S, day, day)[day] || []).find(x => x.id === 'plan');
  return o && o.status === 'unknown' ? { day, yesterday } : null;
}
/* ---------- "Did you finish this workout?" (QK, 22 Dec 2026) ---------- */
// QK's decision: a planned workout counts as done only when it is finished. People forget to tap Finish, so when real
// sets were logged and the workout has no ending recorded, Home asks once. "Yes" writes the same finish record as the
// Finish button (S.opportunities), so the calendar, Home, rewards and this model agree. "No" leaves it started.
// Asked from FINISH_QUIET after the last set [J: the gap this file already treats as a new session] to the end of the
// next day. Never for a warm-up alone, a workout that was ended (Finish with work left is 'stopped', a deliberate early
// end), a paused plan, or a set with no workout id (there is no record to attach the answer to).
export const FINISH_QUIET = GAP;
const setOf = s => (idOK(s?.sameWorkoutAs) ? s.sameWorkoutAs : idOK(s?.workoutId) ? s.workoutId : null);
const noKey = q => `${q.day}|${q.workoutId}`; // kept in S.trainAsk beside "Not now"; the same two-week clean-up applies
export function finishAsk(S, now = Date.now()) {
  const today = dayKey(now), from = dayKey(now - DAY), idx = sessionIndex(S, from, today, { now });
  const open = Object.values(idx).flat().filter(x => x.outcome === 'started' && x.kind === 'strength' && !x.legacy && now - x.end >= FINISH_QUIET)
    .sort((a, b) => b.end - a.end);
  for (const x of open) {
    const sets = (S.sessions || []).filter(s => setOf(s) === x.id && s.type !== 'W' && Number(s.reps) > 0 && recordWhy('set', s, now) === null);
    const w = sets.find(s => idOK(s.opportunityId) && s.workoutDay === x.day && s.workoutSlot); if (!w) continue;
    if (S.trainAsk?.[noKey({ day: x.day, workoutId: x.id })] || pauseOn(S, x.day)) continue;
    if ((S.oppLog || []).some(e => e?.day === x.day && e.id === 'plan' && e.status === 'completed')) continue; // said so already
    if (planDayFacts(S, x.day, { now }).status !== 'started') continue; // the day already has its answer
    return { day: x.day, yesterday: x.day !== today, workoutId: x.id, opportunityId: w.opportunityId, workoutDay: x.day, workoutSlot: w.workoutSlot, sets: new Set(sets.map(s => s.setId || `${s.ex}@${s.at}`)).size };
  }
  return null;
}
export function answerFinish(S, q, yes, now = Date.now()) {
  if (!q) return null;
  if (!yes) { (S.trainAsk ||= {})[noKey(q)] = 'no'; return null; }
  const rec = recordOutcome(S, q, 'completed', now, { kind: 'strength' });
  if (rec && S.wl?.identity?.workoutId === q.workoutId) S.wl.done = true; // Home stops offering Resume
  return rec;
}
/** "Not now": no answer, no miss; the question does not come back for that day. Old entries are dropped after 2 weeks. */
export function askLater(S, day, now = Date.now()) {
  const t = (S.trainAsk ||= {}); t[day] = 'later';
  for (const k of Object.keys(t)) if (k < dayKey(now - 14 * DAY)) delete t[k];
}
