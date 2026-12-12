// Connects the personal model (js/personal-model.js) to the app's own logs. Reads what is already stored (check-ins,
// mood log, Apple Health / Health Connect nights and HRV, training log); stores nothing twice except a small daily
// digest in S.pmodel on this phone. Never sent to the coach (the coach copy is an allowlist in js/brain-today.js
// forSync), never to analytics, never to an AI service. Shadow mode: it does not change the plan.
import * as PM from './personal-model.js';
import { dayKey } from './load.js';
import { measured } from './readyone.js';

const DAY = 864e5;
/** Which digest fields come from which data source (Settings → "What the brain uses" switches). */
export const FIELDS_OF = Object.freeze({ health: ['sleep', 'hrv', 'rmssd'], checkin: ['energy', 'mood', 'stress', 'sore'], training: ['rpe', 'slot', 'done', 'minutes'] });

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
  // Logged sessions: sets more than 90 minutes apart start a new session.
  const ses = [];
  for (const x of (S.sessions || []).filter(x => !x.demo && x.at).sort((a, b) => a.at - b.at)) {
    const c = ses[ses.length - 1];
    if (c && x.at - c.end <= GAP) c.end = x.at; else ses.push({ start: x.at, end: x.at, src: 'app' });
  }
  for (const w of S.outside || []) if (+w.start && +w.end && !ses.some(m => m.src === 'app' && w.start <= m.end + SAME && w.end >= m.start - SAME)) ses.push({ start: +w.start, end: +w.end, src: 'watch' });
  const done = {};
  for (const m of ses.sort((a, b) => a.start - b.start)) (done[dayKey(m.start)] ||= []).push(m);
  // Planned beforehand.
  const plan = S.plan || {}, days = Array.isArray(plan.days) ? plan.days : [];
  const answers = {};
  for (const e of S.oppLog || []) if (e?.day && e.id) answers[`${e.day}|${e.id}`] = e; // later entries win
  const start = Date.parse(`${from}T12:00:00`), end = Date.parse(`${to}T12:00:00`);
  for (let t = start; t <= end; t += DAY) {
    const k = dayKey(t), list = [...(done[k] || [])];
    if (days.includes(new Date(t).getDay())) {
      const at = planAt(k, plan.time), id = 'plan', slot = at ? slotOf(at) : list[0] ? slotOf(list[0].start) : 'am';
      const ans = answers[`${k}|${id}`], hit = list.findIndex(m => m.src === 'app' || m.src === 'watch');
      let status = ans?.status || 'unknown';
      if (hit >= 0 && !['partial'].includes(status)) { status = 'completed'; list.splice(hit, 1); }
      else if (S.dayBrain?.days?.[k]?.ill && status === 'unknown') status = 'blocked';
      add(k, { id, slot, status, ...(at ? { plannedAt: at } : {}), src: 'plan' });
    }
    for (const m of list) add(k, { id: `${m.src}-${m.start}`, slot: slotOf(m.start), status: 'completed', src: m.src });
  }
  // Answers about opportunities that were not on the plan (an offered extra session, a moved one).
  for (const e of Object.values(answers)) if (e.id !== 'plan' && OPP_OK.includes(e.status) && (e.slot === 'am' || e.slot === 'pm') && !(out[e.day] || []).some(o => o.id === e.id)) add(e.day, { id: e.id, slot: e.slot, status: e.status, src: 'you' });
  return out;
}
const OPP_OK = PM.OPP_STATUS;

/** One row per day from the stored logs, between `from` and `to` (day keys), respecting switched-off sources. */
export function rowsFrom(S, from, to) {
  const off = new Set(offList(S)), T = {}, row = k => (k >= from && k <= to ? (T[k] ||= {}) : null);
  if (!off.has('checkin')) {
    for (const e of S.moodLog || []) { const r = row(e.day); if (!r) continue; if (e.energy) r.energy = e.energy; if (e.mood) r.mood = e.mood; }
    for (const c of measured(S.readiness)) { const r = row(dayKey(c.at)); if (!r) continue; if (Number.isFinite(c.stress)) r.stress = c.stress; if (Number.isFinite(c.soreness)) r.sore = c.soreness; if (+c.sleepH > 0 && r.sleep == null) r.sleep = +c.sleepH; }
  }
  if (!off.has('health')) {
    const shift = k => dayKey(Date.parse(`${k}T12:00:00`) + DAY); // a night belongs to the morning after
    for (const [k, n] of Object.entries(S.health?.data?.nights || {})) { const r = row(shift(k)); if (r && n?.asleepMin > 0) r.sleep = n.asleepMin / 60; }
    for (const [k, v] of Object.entries(S.health?.data?.nightly?.hrv_sdnn || {})) { const r = row(shift(k)); if (r && Number.isFinite(v?.value)) r.hrv = v.value; }
    for (const [k, v] of Object.entries(S.health?.data?.nightly?.hrv_rmssd || {})) { const r = row(shift(k)); if (r && Number.isFinite(v?.value)) r.rmssd = v.value; }
  }
  if (!off.has('training')) {
    for (const [k, opps] of Object.entries(opportunities(S, from, to))) { const r = row(k); if (r) r.opps = opps; }
    for (const l of S.loads || []) { const r = row(dayKey(l.at)); if (!r) continue; if (l.rpe > 0) r.rpe = +l.rpe; if (l.minutes > 0) r.minutes = +l.minutes; }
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
  const back = dayKey(now - 14 * DAY), from = M.last && M.last < back ? M.last : M.last ? back : dayKey(now - 120 * DAY);
  const T = rowsFrom(S, from, today);
  for (const k of Object.keys(M.rows)) if (k >= from && k <= today && !T[k]) PM.unobserve(M, k); // logs deleted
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
  const o = (opportunities(S, day, day)[day] || []).find(x => x.id === 'plan');
  return o && o.status === 'unknown' ? { day, yesterday } : null;
}
/** "Not now": no answer, no miss; the question does not come back for that day. Old entries are dropped after 2 weeks. */
export function askLater(S, day, now = Date.now()) {
  const t = (S.trainAsk ||= {}); t[day] = 'later';
  for (const k of Object.keys(t)) if (k < dayKey(now - 14 * DAY)) delete t[k];
}
