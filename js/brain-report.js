// The monthly report: a short summary at the top, then one compact card per app feature used this month.
//   Summary   the month in one line; what improved (up to 3, real numbers vs last month); small wins (up to 3);
//             what to work on next (up to 2 levers, each with one action); coming up (retests, bloods reminder).
//   Features  3–5 metrics each, with an arrow and the change vs last month; collapsed to the headline metric in the UI.
//             Only features with real data this month. Nothing is padded, nothing is invented.
//   Rules     weight only when the goal involves weight, and never for under-18s; no promised outcomes; encouraging.
//   Coach     can add one personal line before the report is sent (S.dayBrain.coach.reportLine[month]).
// Reads the app's existing stores (sessions, loads, food, readiness, health, mood, calm, skin, hair, rehab, lab) and
// js/lifelog.js monthSummary. Pure; tests/daybrain-report.test.mjs. Screen: js/brain-today-ui.js.
import { monthSummary, monthKey, inMonthOf } from './lifelog.js';
import { measured } from './readyone.js';
import { sleepByWakeDay, pickSleepSource, moodByDay } from './daily-inputs.js';
import { targets } from './nutrition.js';
import { mindSessions } from './brain-signals.js';
import { clockMin, clockSpread, hrvSeries, sleepNeed } from './health.js'; // the one clock-spread calculation, one HRV series, sleep by age (25 Dec 2026, twin brief 10 and 15)
import { isDue as bioScanDue } from './bioscan.js';
import { monthStory } from './winstory.js';
import { reportRecords } from './compevidence.js';
import { periodFigures } from './rehab-period.js';

const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
const dk = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const r1 = v => (v == null ? null : Math.round(v * 10) / 10);
const sd = xs => { if (xs.length < 2) return null; const m = avg(xs); return Math.sqrt(xs.reduce((a, v) => a + (v - m) ** 2, 0) / (xs.length - 1)); };
export const prevMonth = mk => { let [y, m] = mk.split('-').map(Number); if (--m < 1) { m = 12; y--; } return `${y}-${pad(m)}`; };
const daysIn = mk => { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = mk => MONTHS[+mk.slice(5) - 1];

/** Report day: the last day of the month, or day 30 for someone who started less than a month ago. */
export function isReportDay(S, now = Date.now()) {
  const d = new Date(now), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  if (d.getDate() === last) return true;
  const since = S.dayBrain?.since || S.profile?.startedAt; if (!since) return false;
  return Math.round((now - since) / DAY) === 29 && !S.dayBrain?.reports?.[monthKey(now)];
}

/** A metric with its change vs last month. better: 'up' | 'down' | null (null = no good or bad direction). */
/** ' weeks' after 1 (or -1) reads ' week': '+1 week', '1 day', '1 session'. Other units are left as they are. */
const SINGULAR = { ' weeks': ' week', ' days': ' day', ' sessions': ' session', ' runs': ' run', ' nights': ' night', ' hairs': ' hair' };
export const unitFor = (n, unit) => (Math.abs(+n) === 1 && SINGULAR[unit] ? SINGULAR[unit] : unit);
function metric(label, v, p, { unit = '', better = 'up', fmt = x => x, round = 0 } = {}) {
  if (v == null) return null;
  const k = 10 ** round, delta = p == null ? null : Math.round((v - p) * k) / k;
  const arrow = delta == null || delta === 0 ? '→' : delta > 0 ? '↑' : '↓';
  const good = delta == null || !better || delta === 0 ? null : (delta > 0) === (better === 'up');
  return { label, value: v, prev: p ?? null, delta, unit, arrow, good, text: `${fmt(v)}${unitFor(v, unit)}`, change: delta == null ? 'new' : `${delta > 0 ? '+' : ''}${fmt(delta)}${unitFor(delta, unit)}` };
}
const keepReal = ms => ms.filter(Boolean);
/**
 * "Strongest month yet" only when it really is: more sessions completed than EVERY earlier month the app knows about
 * (logged sessions, plus the lifetime month totals in S.life.months), and at least one earlier month to beat.
 */
export function bestMonth(S, mk, tr = training(S, mk)) {
  if (!tr?.sessions) return false;
  // 26 Dec 2026: a month's sessions are its distinct training days (monthSummary days), counted here in one pass. Each
  // earlier month used to have its whole summary made only to read that one number.
  const dates = new Map(), earlier = new Map();
  for (const s of S.sessions || []) { if (s.demo) continue; const d = dk(s.at), m = d.slice(0, 7); if (m < mk) (dates.get(m) || dates.set(m, new Set()).get(m)).add(d); }
  for (const [m, ds] of dates) earlier.set(m, ds.size);
  for (const [m, v] of Object.entries(S.life?.months || {})) if (m < mk) earlier.set(m, Math.max(earlier.get(m) || 0, v?.days || 0));
  return earlier.size > 0 && tr.sessions > Math.max(...earlier.values());
}

/* ---------- Per-feature numbers for one month (null when the feature wasn't used) ---------- */
function training(S, mk) {
  const L = monthSummary(S, mk), inM = inMonthOf(mk); if (!L.days) return null;
  const weeks = daysIn(mk) / 7, goal = +S.profile?.weeklyGoal || S.plan?.days?.length || 0;
  const rpes = (S.loads || []).filter(l => inM(l.at) && l.rpe > 0).map(l => +l.rpe);
  const days = [...new Set((S.sessions || []).filter(s => !s.demo && inM(s.at)).map(s => dk(s.at)))].sort();
  let streak = 0, run = 0, prev = null; // longest run of weeks with at least one session
  for (const d of days) { const w = Math.floor(Date.parse(d) / (7 * DAY)); run = prev != null && w - prev === 1 ? run + 1 : prev === w ? run : 1; prev = w; streak = Math.max(streak, run); }
  return { sessions: L.days, planned: goal ? Math.round(goal * weeks) : null, kg: L.kg, lifts: L.lifts, rpe: rpes.length ? r1(avg(rpes)) : null, streakWeeks: streak };
}
function form(S, mk) {
  const inM = inMonthOf(mk), checks = (S.sessions || []).filter(s => !s.demo && s.faults && inM(s.at));
  if (!checks.length) return null;
  const L = monthSummary(S, mk);
  const found = checks.reduce((a, s) => a + (Array.isArray(s.faults) ? s.faults.length : Object.keys(s.faults || {}).length), 0);
  const wl = S.weakLinks || {}, fixed = (wl.history || wl.resolved || []).filter(h => monthKey(h.at || 0) === mk).length;
  const corr = Object.values(wl.done || {}).filter(t => monthKey(+t || 0) === mk).length;
  return { checks: checks.length, goodReps: L.form, faults: found, fixed: fixed || null, correctives: corr || null };
}
function cardio(S, mk) {
  const runs = (S.run?.log || []).filter(r => monthKey(r.at) === mk), km = runs.reduce((a, r) => a + (+r.km || 0), 0);
  const cMins = (S.loads || []).filter(l => monthKey(l.at) === mk && /run|cardio|hyrox|bike|row|swim/i.test(l.kind || '')).reduce((a, l) => a + (+l.minutes || 0), 0);
  const rhr = Object.entries(S.health?.data?.daily?.resting_hr || {}).filter(([k]) => k.startsWith(mk)).map(([, v]) => +v.value).filter(Number.isFinite);
  if (!runs.length && !cMins && rhr.length < 7) return null;
  return { runs: runs.length || null, km: km ? r1(km) : null, minutes: cMins || null, rhr: rhr.length >= 7 ? Math.round(avg(rhr)) : null };
}
function nutrition(S, mk, ctx) {
  const by = {}, inM = inMonthOf(mk); for (const e of S.food?.log || []) if (inM(e.at)) { const d = (by[dk(e.at)] ||= { kcal: 0, protein: 0 }); d.kcal += +e.kcal || 0; d.protein += +e.protein || 0; }
  const days = Object.values(by).filter(d => d.kcal >= 300); if (!days.length) return null;
  const t = (() => { try { return targets(S.profile || {}); } catch { return null; } })();
  const hit = t?.protein ? Math.round(days.filter(d => d.protein >= 0.9 * t.protein).length / days.length * 100) : null;
  const ws = (S.food?.weights || []).filter(w => monthKey(w.at) === mk && w.kg > 0).sort((a, b) => a.at - b.at);
  const weight = ctx.weightGoal && !ctx.minor && ws.length >= 2 ? r1(ws[ws.length - 1].kg - ws[0].kg) : null;
  return { days: days.length, kcal: Math.round(avg(days.map(d => d.kcal))), kcalTarget: t?.kcal || null, protein: Math.round(avg(days.map(d => d.protein))), proteinTarget: t?.protein || null, proteinHit: hit, weightChange: weight };
}
function recovery(S, mk, o = {}) {
  const nights = Object.entries(S.health?.data?.nights || {}).filter(([k]) => k.startsWith(mk)).map(([, n]) => n);
  // 17 Dec 2026: sleep by wake date from js/daily-inputs.js (the same reading as Mind's Recent changes): invalid and
  // future readings dropped, one figure a day, and the input with more days in this month (a tie goes to recorded).
  const sl = sleepByWakeDay(S, { now: o.now ?? Date.now() }), inMonth = d => d.startsWith(mk), src = pickSleepSource(sl, inMonth);
  const hrs = src ? sl[src].filter(x => inMonth(x.day)).map(x => x.h) : [];
  // 25 Dec 2026 (twin brief 15). Wake times are clock times: the spread is the circular one from js/health.js (a
  // straight-line SD gave 764 minutes for eight wake times within ten minutes of midnight). HRV is ONE metric from ONE
  // source for the month (hrvSeries): an empty SDNN object used to hide valid RMSSD nights, and nothing is ever blended.
  const wake = nights.filter(n => Number.isFinite(n?.end)).map(n => clockMin(n.end, n.tz));
  const hs = hrvSeries(S.health?.data?.nightly, inMonth), hrv = hs ? hs.rows.map(([, v]) => v) : [];
  const adjusted = Object.entries(S.dayBrain?.days || {}).filter(([k, d]) => k.startsWith(mk) && Object.keys(d.set || {}).length).length;
  if (hrs.length < 5 && hrv.length < 5) return null;
  return { sleepH: hrs.length >= 5 ? r1(avg(hrs)) : null, wakeSpread: wake.length >= 7 ? Math.round(clockSpread(wake).sd) : null, hrv: hrv.length >= 5 ? Math.round(avg(hrv)) : null, hrvType: hs?.type || null, hrvName: hs?.name || null, hrvSource: hs?.source ?? null, hrvSourceName: hs?.sourceName || null, adjusted: adjusted || null };
}
function mind(S, mk, o = {}) {
  const m = moodByDay(S.moodLog, { now: o.now ?? Date.now() }).moods.filter(e => e.day.startsWith(mk)), st = measured(S.readiness).filter(r => monthKey(r.at) === mk && r.stress > 0).map(r => r.stress);
  const [y, mo] = mk.split('-').map(Number), a = new Date(y, mo - 1, 1).getTime() - 1, b = new Date(y, mo, 1).getTime() - 1, sess = mindSessions(S, a, b);
  if (m.length < 3 && !sess && st.length < 3) return null;
  return { mood: m.length >= 3 ? r1(avg(m.map(e => e.mood))) : null, stress: st.length >= 3 ? r1(avg(st)) : null, sessions: sess || null };
}
function habits(S, mk) {
  const h = Object.entries(S.dayBrain?.habits || {}).filter(([k]) => k.startsWith(mk)).map(([, v]) => v), n = k => h.filter(v => v[k] === true).length;
  const other = Object.entries(S.habits?.log || {}).filter(([k]) => k.startsWith(mk)).reduce((a, [, v]) => a + Object.values(v || {}).filter(Boolean).length, 0);
  if (!h.length && !other) return null;
  return { caffeine: n('caffeine') || null, light: n('light') || null, winddown: n('winddown') || null, kept: other || null };
}
function cycleCard(S, mk, cyc) {
  if (!cyc || cyc.status !== 'natural') return null;
  // Only what was known by the end of this month: a cycle that ends in a later month is not this month's length
  // (ChatGPT review 02A, 2026-12-12).
  const st = [...(cyc.starts || [])].filter(s => s.slice(0, 7) <= mk).sort(), inM = st.filter(s => s.startsWith(mk));
  const lens = st.slice(1).map((s, i) => Math.round((Date.parse(s) - Date.parse(st[i])) / DAY)).filter(n => n >= 15 && n <= 60);
  const sym = {}; for (const e of S.moodLog || []) if (e.day?.startsWith(mk)) for (const k of ['cramps', 'irritability', 'cravings']) if ((e.x?.[k] ?? 0) >= 2) sym[k] = (sym[k] || 0) + 1;
  const top = Object.entries(sym).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `${k} (${n} ${n === 1 ? 'day' : 'days'})`);
  if (!inM.length && !top.length && !lens.length) return null;
  return { length: lens.length ? lens[lens.length - 1] : null, ovulation: cyc.ovulation == null ? null : cyc.ovulation ? 'yes' : 'not seen', evidence: cyc.evidenceText || null, symptoms: top.join(', ') || null };
}
function bloodsCard(B, mk) {
  const ms = Object.values(B || {}); if (!ms.length) return null;
  // The brain's bloods (js/brain-signals.js bloodsForBrain) say stale: true once a retest is due, and carry the band of
  // the result before (sim100 B6). A marker "improved" when its band moved closer to optimal.
  const n = b => ms.filter(m => m.band === b).length, due = ms.filter(m => m.stale || m.retestDue).length;
  const RANKB = { optimal: 0, preferred: 0, within: 0, borderline: 1, out: 2, outside: 2, urgent: 3 };
  const improved = ms.filter(m => m.previousBand && RANKB[m.band] != null && RANKB[m.previousBand] != null && RANKB[m.band] < RANKB[m.previousBand]).length;
  return { inRange: n('optimal') + n('preferred'), borderline: n('borderline'), out: n('out') + n('urgent'), improved: improved || null, retests: due || null };
}
function skin(S, mk) {
  const done = Object.entries(S.skin?.done || {}).filter(([k]) => k.startsWith(mk)).map(([, v]) => v);
  const bo = new Set([...(S.moodLog || []).filter(e => e.day?.startsWith(mk) && e.x?.breakouts).map(e => e.day), ...Object.entries(S.skin?.feel || {}).filter(([k, f]) => k.startsWith(mk) && f?.tags?.includes('spots')).map(([k]) => k)]).size;
  if (!done.length && !bo) return null;
  return { am: done.filter(v => v?.am?.length).length || null, pm: done.filter(v => v?.pm?.length).length || null, breakouts: bo };
}
function hair(S, mk) {
  const H = S.beauty?.hair || {}, photos = (H.photos || []).filter(p => monthKey(p.at || 0) === mk).length, c = (H.counts || []).filter(x => monthKey(x.at) === mk).map(x => x.n);
  if (!photos && !c.length) return null;
  return { photo: photos ? 'yes' : 'no', comb: c.length ? Math.round(avg(c)) : null };
}
// 25 Dec 2026 (Injury & Recovery brief 02): the rehab figures come from the one rehab read model (js/rehab-period.js).
// Before, a check-in counted as a session, an unanswered pain question counted as 0, and a programme that ended earlier
// in the month was left out. Now: sessions and check-ins are separate, pain is the highest recorded during exercise (or
// absent), and every programme active in the month counts. The full chapter is drawn apart and never enters this card.
function rehabLab(S, mk, o = {}) {
  const f = periodFigures(S, { cadence: 'month', start: `${mk}-01`, asOf: o.now ?? Date.now() }), lab = (S.lab || []).filter(l => monthKey(l.at || 0) === mk);
  if (!f && !lab.length) return null;
  return { sessions: f?.sessions || null, checkins: f?.checkins || null, pain: f?.pain ? f.pain.max : null, tests: lab.length || null };
}

// Biomechanics Scan (js/bioscan.js): the month's latest scan. Joint angles in degrees; weak spots = patterns found.
function biomech(S, mk) {
  const s = (S.bioScan?.scans || []).filter(x => monthKey(x.at) === mk); if (!s.length) return null;
  // Compared with the scan before it, even if that was two months ago (a skipped month still gets a comparison).
  const c = s[s.length - 1], all = S.bioScan.scans, before = all.filter(x => x.at < c.at).pop();
  const pick = x => ({ found: (x.findings || []).filter(f => f.seen).length, ...x.nums });
  return { ...pick(c), prev: before ? pick(before) : null };
}

/* ---------- Feature cards: headline first, then up to 4 more metrics ---------- */
const FEATURES = [
  ['training', 'Training', null], // builder set below
  ['form', 'Form and weak spots', (c, p) => [metric('Camera checks', c.checks, p?.checks), metric('Good reps', c.goodReps, p?.goodReps, { unit: '%' }), metric('Faults found', c.faults, p?.faults, { better: 'down' }), metric('Weak spots fixed', c.fixed, p?.fixed), metric('Correctives done', c.correctives, p?.correctives)]],
  ['cardio', 'Conditioning and cardio', (c, p) => [metric('Cardio minutes', c.minutes, p?.minutes), metric('Runs', c.runs, p?.runs), metric('Distance', c.km, p?.km, { unit: ' km', round: 1 }), metric('Resting heart rate', c.rhr, p?.rhr, { unit: ' bpm', better: 'down' })]],
  ['nutrition', 'Nutrition', (c, p) => [metric('Protein target hit', c.proteinHit, p?.proteinHit, { unit: '% of days' }), metric('Days logged', c.days, p?.days),
    metric('Average calories', c.kcal, p?.kcal, { unit: ' kcal', better: null, fmt: v => v.toLocaleString('en-GB') }), metric('Average protein', c.protein, p?.protein, { unit: ' g' }), metric('Weight change', c.weightChange, p?.weightChange, { unit: ' kg', better: null, round: 1 })]],
  ['recovery', 'Recovery and sleep', (c, p) => [metric('Average sleep', c.sleepH, p?.sleepH, { unit: ' h', round: 1 }), metric('Wake-time spread', c.wakeSpread, p?.wakeSpread, { unit: ' min', better: 'down' }), metric(`Average ${c.hrvName || 'HRV'}${c.hrvSourceName ? `, ${c.hrvSourceName}` : ''}`, c.hrv, p && p.hrvType === c.hrvType && p.hrvSource === c.hrvSource ? p.hrv : null, { unit: ' ms' }) /* last month is compared only when it is the same metric from the same source */, metric('Days the plan was adjusted', c.adjusted, p?.adjusted, { better: null })]],
  ['mind', 'Mind', (c, p) => [metric('Average mood', c.mood, p?.mood, { unit: '/5', round: 1 }), metric('Average stress', c.stress, p?.stress, { unit: '/7', better: 'down', round: 1 }), metric('Mind sessions', c.sessions, p?.sessions)]],
  ['habits', 'Habits', (c, p) => [metric('Coffee before 1 p.m.', c.caffeine, p?.caffeine, { unit: ' days' }), metric('Morning light', c.light, p?.light, { unit: ' days' }), metric('Wind-down', c.winddown, p?.winddown, { unit: ' days' }), metric('Habits ticked', c.kept, p?.kept)]],
  ['cycle', 'Cycle', (c, p) => [metric('Cycle length', c.length, p?.length, { unit: ' days', better: null }), c.ovulation && { label: 'Ovulation seen', value: c.ovulation, text: c.ovulation + (c.evidence ? ` (${c.evidence})` : ''), arrow: '', change: '' }, c.symptoms && { label: 'Most logged', value: c.symptoms, text: c.symptoms, arrow: '', change: '' }]],
  ['bloods', 'Bloods', (c, p) => [metric('Markers in range', c.inRange, p?.inRange), metric('Borderline', c.borderline, p?.borderline, { better: 'down' }), metric('Out of range', c.out, p?.out, { better: 'down' }), metric('Improved', c.improved, p?.improved), metric('Retests due', c.retests, null, { better: null })]],
  ['skin', 'Skin', (c, p) => [metric('Breakout days', c.breakouts, p?.breakouts, { better: 'down' }), metric('Morning routine days', c.am, p?.am), metric('Evening routine days', c.pm, p?.pm)]],
  ['hair', 'Hair', (c, p) => [c.photo && { label: 'Hairline photo taken', value: c.photo, text: c.photo, arrow: '', change: '' }, metric('Comb count (weekly average)', c.comb, p?.comb, { unit: ' hairs', better: 'down' })]],
  ['biomech', 'Biomechanics', (c, _p, p = c.prev) => [metric('Weak spots found', c.found, p?.found, { better: 'down' }), metric('Ankle bend', c.ankle, p?.ankle, { unit: '°' }), metric('Overhead reach', c.reach, p?.reach, { unit: '°' }),
    metric('Squat depth (knee angle)', c.depth, p?.depth, { unit: '°', better: 'down' }), metric('Hip hinge', c.hinge, p?.hinge, { unit: '°', better: 'down' })]],
  ['rehab', 'Rehab and Performance Lab', (c, p) => [metric('Rehab sessions', c.sessions, p?.sessions), metric('Rehab check-ins', c.checkins, p?.checkins, { better: null }), metric('Highest pain during exercise', c.pain, p?.pain, { unit: '/10', better: 'down', round: 1 }), metric('Lab tests', c.tests, p?.tests)]],
];
const READ = { training, form, cardio, nutrition: (S, mk, o) => nutrition(S, mk, o.ctx), recovery, mind, habits, cycle: (S, mk, o) => cycleCard(S, mk, o.cycle), bloods: (S, mk, o) => bloodsCard(o.bloods, mk), skin, hair, biomech, rehab: rehabLab };
FEATURES[0][2] = (c, p) => [
  { ...metric('Sessions', c.sessions, p?.sessions), text: c.planned ? `${c.sessions} of ${c.planned}` : `${c.sessions}` },
  metric('Total volume', c.kg, p?.kg, { unit: ' kg', fmt: v => Math.round(v).toLocaleString('en-GB') }),
  ...Object.entries(c.lifts || {}).slice(0, 1).map(([ex, v]) => ({ ...metric(`Best ${ex}`, v, p?.lifts?.[ex], { unit: ' kg', round: 1 }), pr: p?.lifts?.[ex] != null && v > p.lifts[ex] })),
  metric('Average session effort', c.rpe, p?.rpe, { unit: '/10', better: null, round: 1 }),
  metric('Longest weekly streak', c.streakWeeks, p?.streakWeeks, { unit: ' weeks' })];

/**
 * The report for month `mk` (default: this month). opts: { now, bloods, cycle, ctx: { weightGoal, minor }, names }.
 * @returns { month, title, summary: { line, improved, wins, next, coming, coachLine }, features: [{ id, title, headline, metrics }], lines }
 */
export function buildReport(S, opts = {}) {
  const now = opts.now ?? Date.now(), mk = opts.month || monthKey(now), pm = prevMonth(mk), p = S.profile || {};
  S = reportRecords(S, now); // 19 Dec 2026 (QK final brief §3): the same eligible records as points, Home and the weekly report
  const ctx = { weightGoal: /lose|recomp|gain|weight/i.test(p.goal || ''), minor: p.ageBand === 'under18' || (+p.age > 0 && +p.age < 18), ...(opts.ctx || {}) };
  const o = { ...opts, ctx }, features = [];
  for (const [id, title, build] of FEATURES) {
    const cur = READ[id](S, mk, o); if (!cur) continue;
    const prev = READ[id](S, pm, o), ms = keepReal(build(cur, prev)).filter(m => m.value != null && (m.label !== 'Weight change' || (ctx.weightGoal && !ctx.minor)));
    if (!ms.length) continue;
    features.push({ id, title, headline: ms[0], metrics: ms.slice(0, 5), raw: cur });
  }
  const F = Object.fromEntries(features.map(f => [f.id, f]));
  // What improved: the biggest real improvements against last month (only metrics with a direction).
  const improved = features.flatMap(f => f.metrics.filter(m => m.good === true).map(m => ({ f: f.title, m }))).slice(0, 3).map(({ m }) => `${m.label}: ${m.text}, ${m.change} on ${monthName(pm)}`);
  // Small wins (Connected coaching brief §5, 17 Dec 2026): first the shared month story (js/winstory.js), which counts
  // from the same day facts and canonical walks as Home and the weekly review, so a walk or a session is never chosen
  // or counted differently here. Then the legitimate historic milestones only this report knows (a new best, a run of
  // weeks), then the kept habits. The story's own lines are not repeated by a second wording.
  const dim = daysIn(mk), wins = [];
  const story = (() => { try { return monthStory(S, mk, { now, uid: S.ownerUid || 'local' }); } catch { return null; } })();
  for (const w of story?.wins || []) if (w.cat !== 'sleep' || !ctx.minor) wins.push(w.text.replace(/\.$/, ''));
  const pr = F.training?.metrics.find(m => m.pr); if (pr) wins.push(`New best: ${pr.label.replace('Best ', '')} ${pr.text}`);
  if (F.training?.raw.streakWeeks >= 3) wins.push(`Trained every week for ${F.training.raw.streakWeeks} weeks running`);
  const hb = F.habits?.raw; if (hb?.caffeine) wins.push(`Coffee before 1 p.m. on ${hb.caffeine} of ${dim} days`); if (hb?.light) wins.push(`Morning light on ${hb.light}${unitFor(hb.light, ' days')}`);
  if (F.mind?.raw.sessions >= 4) wins.push(`${F.mind.raw.sessions} Mind sessions`); // always 4+, so plural
  // Work on next month: up to 2 levers, each with one action.
  const next = [], n = F.nutrition?.raw, tr = F.training?.raw, rc = F.recovery?.raw;
  if (n?.proteinHit != null && n.proteinHit < 70) next.push(`Protein hit on ${n.proteinHit}% of days → add a protein snack or shake on training days`);
  if (rc?.sleepH != null && rc.sleepH < sleepNeed(p.age, { minor: ctx.minor }).minH) next.push( /* 7 for adults; 8 at 13 to 17, 9 under 13 (CDC, sources.csv 14) */ `Sleep averaged ${rc.sleepH} h → aim for bed 30 minutes earlier on weeknights`);
  if (tr?.planned && tr.sessions / tr.planned < 0.75) next.push(`${tr.sessions} of ${tr.planned} sessions → book your sessions into the calendar like meetings`);
  if (rc?.wakeSpread != null && rc.wakeSpread > 60) next.push(`Wake time varied by about ${rc.wakeSpread} minutes → keep the same wake time at weekends`);
  if (n && n.days < dim / 3 && !ctx.minor) next.push(`Food logged on ${n.days}${unitFor(n.days, ' days')} → log just breakfast and lunch on weekdays`);
  // Coming up.
  const coming = [], B = opts.bloods || {};
  const dueB = Object.values(B).filter(m => m && (m.stale || m.retestDue));
  if (!Object.keys(B).length) coming.push('No blood results yet: upload your last test, or book one, for tips based on your bloods');
  else if (dueB.length) coming.push(`${dueB.length === 1 ? `${dueB[0].label || dueB[0].id}: due a retest` : `${dueB.length} blood markers due a retest`}`);
  if (S.weakLinks?.active && Object.values(S.weakLinks.active).some(a => a.due)) coming.push('A camera re-check of your weak spot is due');
  if (S.bioScan?.scans?.length && bioScanDue(S, now + 7 * DAY)) coming.push('Your monthly Biomechanics Scan: see what changed since last month');
  const lastLab = (S.lab || []).map(l => l.at || 0).sort().pop(); if (S.lab?.length && now - lastLab > 42 * DAY) coming.push('Time for your next Performance Lab test');
  // The month in one line.
  const bits = [];
  if (tr) bits.push(tr.planned ? `${tr.sessions} of ${tr.planned} sessions` : `${tr.sessions}${unitFor(tr.sessions, ' sessions')}`);
  const sl = F.recovery?.metrics.find(m => m.label === 'Average sleep'); if (sl?.delta) bits.push(`sleep ${sl.delta > 0 ? 'up' : 'down'} ${Math.round(Math.abs(sl.delta) * 60)} min`);
  if (!bits.length && features.length) bits.push(features[0].headline.label.toLowerCase() + ' ' + features[0].headline.text);
  const best = bestMonth(S, mk, tr);
  const line = !features.length ? null : `${best ? 'Strongest month yet' : improved.length ? 'A good month' : 'Another month in the bank'}: ${bits.join(', ')}.`;
  const coachLine = S.dayBrain?.coach?.reportLine?.[mk] || opts.coachLine || null;
  const summary = { line, improved, wins: wins.slice(0, 3), next: next.slice(0, 2), coming: coming.slice(0, 2), coachLine };
  return { month: mk, title: `${monthName(mk)} ${mk.slice(0, 4)}`, summary, story, features: features.map(({ raw, ...f }) => f), lines: summaryLines(summary) };
}
/** The summary as text lines: at most 12, and never a section header without at least one item under it (sim100 B9).
 * When it would run over, the longest lists lose items first (improved and wins before next steps and coming up). */
export const MAX_LINES = 12;
export function summaryLines(s) {
  if (!s.line) return [];
  const head = [s.line, ...(s.coachLine ? [`From your coach: ${s.coachLine}`] : [])];
  const secs = [['What improved', [...(s.improved || [])]], ['Small wins', [...(s.wins || [])]], ['Work on next month', [...(s.next || [])]], ['Coming up', [...(s.coming || [])]]].filter(([, xs]) => xs.length);
  const count = () => head.length + secs.reduce((a, [, xs]) => a + (xs.length ? 1 + xs.length : 0), 0);
  while (count() > MAX_LINES) {
    const big = [...secs].filter(([, xs]) => xs.length > 1).sort((a, b) => b[1].length - a[1].length)[0];
    if (big) big[1].pop();
    else { const i = secs.findIndex(([, xs]) => xs.length); if (i < 0) break; secs[i][1].length = 0; }
  }
  const out = [...head];
  for (const [h, xs] of secs) if (xs.length) out.push(h, ...xs.map(x => `• ${x}`));
  return out;
}
/** What the share image / PDF shows: the summary plus one headline line per feature. */
export function shareLines(r) {
  return [`Shred · ${r.title}`, ...r.lines, ...(r.features.length ? ['This month by feature'] : []), ...r.features.map(f => `${f.title}: ${f.headline.label} ${f.headline.text}${f.headline.arrow && f.headline.change && f.headline.change !== 'new' ? ` ${f.headline.arrow} ${f.headline.change}` : ''}`)];
}
/* Social share card (UX & retention brief, monthly report P0, 17 Dec 2026). The share image used to be the whole
 * private report (shareLines: summary line, coach line, every department's headline, Mind, cycle, bloods and rehab
 * included). Now a social card is built only from areas the person picks, from this allowlist, and never carries the
 * summary line, the coach line, notes, weight or calories. The full report stays a separate private save (PDF). */
export const SHAREABLE = Object.freeze(['training', 'form', 'cardio', 'nutrition', 'habits', 'biomech']);
export const NEVER_SHARE = Object.freeze(['mind', 'recovery', 'cycle', 'bloods', 'rehab', 'skin', 'hair']); // health-sensitive: private only
const PRIVATE_METRIC = /weight|kcal|calorie|body fat|waist/i;
export function shareCard(r, { areas = ['training'] } = {}) {
  const pick = areas.filter(a => SHAREABLE.includes(a) && !NEVER_SHARE.includes(a));
  const lines = [`Shred · ${r.title}`], used = [];
  for (const f of r.features || []) {
    if (!pick.includes(f.id)) continue;
    const ms = [f.headline, ...(f.metrics || [])].filter((m, i, a) => m && !PRIVATE_METRIC.test(`${m.label} ${m.text}`) && a.findIndex(x => x?.label === m.label) === i).slice(0, 2);
    if (!ms.length) continue;
    used.push(f.id); lines.push(f.title, ...ms.map(m => `• ${m.label}: ${m.text}`));
  }
  return { lines, areas: used, alt: lines.join('. ') };
}
/** Save a compact copy (for the coach and history); keeps the last 13. */
export function saveReport(S, r) {
  const b = (S.dayBrain ||= {}); b.reports ||= {};
  b.reports[r.month] = { at: Date.now(), title: r.title, lines: r.lines, features: r.features.map(f => ({ id: f.id, title: f.title, headline: f.headline, metrics: f.metrics })) };
  for (const k of Object.keys(b.reports).sort().slice(0, -13)) delete b.reports[k];
  return b.reports[r.month];
}
/** Report-day reminders for js/localnotify.js channel 'report': 6 p.m. on the next report day(s). */
export function reportReminders(S, now = Date.now(), { off = false } = {}) {
  if (off) return [];
  const out = [], d = new Date(now);
  for (let i = 0; i < 2; i++) {
    const last = new Date(d.getFullYear(), d.getMonth() + 1 + i, 0, 18, 0, 0);
    out.push({ key: `report:${monthKey(+last)}`, at: +last, title: 'Your monthly report is ready', body: `${MONTHS[last.getMonth()]} in a few lines: what went well and one thing to try next.`, url: './?tab=today&report=1' });
  }
  return out;
}
