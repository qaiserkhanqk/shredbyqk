// Coach view of readiness, training load, jumps and the Athlete Combine (comparison doc Part 2, gap #2), plus the
// programme QK assigns from the dashboard. Pure functions, unit tested (tests/coachperf.test.mjs).
//
// Client side: perfSummary(S) builds a numbers-only summary that the app's normal sync writes to the client's own
// profile (profiles.perf, js/sync.js). Only numbers, dates (YYYY-MM-DD) and fixed ids (test, quality, sport, role):
// never notes, names, chat, photos or video. Mood is not in the app as a number, so it is not sent.
// Coach side: cleanPerf() re-checks it (anything a client writes is untrusted), alertsFor() turns it into alerts that
// say why, with the numbers, and the detail view draws 6-week trends from it.
// Alert wording describes patterns in the client's own numbers. It never names a cause or a condition.
import { readiness, weekStats, loadSpike, dayKey } from './load.js';
import { isPrivatePlan } from './mommyplans.js';
import { jumpDays } from './jump-avg.js';
import { SPIKE, LOW, loadEntries } from './loadone.js';
import { measured } from './readyone.js';
import { typedReadiness } from './daily-inputs.js'; // 26 Dec 2026 (audit J01): hours only when she typed them
import { profile as combineProfile, TESTS, QUALITIES } from './combine/combine.js';
import { PROGRAMS, byId as programById } from './programs.js';
import * as athletes from './athletes.js';
import { validate, finalize } from './builder.js';
import { LIB } from './library.js';
import { allWeights, nextCheckinAt } from './adapt.js';

const D = 864e5;
export const DAYS = 42; // 6 weeks of daily readiness
export const WEEKS = 6;
/** Alert thresholds. Each alert's text quotes the threshold it crossed. */
export const RULES = {
  readinessBelow: 15,   // points below the client's own usual readiness …
  readinessDays: 3,     // … on this many days running
  baselineMin: 7,       // check-ins needed before "usual" means anything
  acwr: SPIKE,          // this week's load ÷ the average of the 3 weeks before: the app's ONE threshold (js/loadone.js; was 1.5 here)
  jumpDropPct: 10,      // latest jump this % below the average of the client's last 3
  jumpPrev: 3,
  jumpFreshDays: 14,    // only a jump from the last 2 weeks raises an alert
  checkinHabit: 5,      // morning check-ins in the 2 weeks before the gap: it's a habit worth noticing
  checkinGap: 3,        // days without a morning check-in
  weeklyOverdue: 2,     // days past the weekly weigh-in check-in
};

const DATE = /^\d{4}-\d{2}-\d{2}$/, ID = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const parseDay = d => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); };
const addDays = (d, n) => dayKey(parseDay(d) + n * D + 12 * 36e5); // noon, so a clock change never skips a day
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / D);
/** "Fri 4 Dec" for a YYYY-MM-DD day. */
export const nice = d => new Date(parseDay(d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const mean = xs => xs.reduce((a, v) => a + v, 0) / xs.length;
const isNum = v => typeof v === 'number' && Number.isFinite(v);

/* ------------------------------------------------------------------ client side ------------------------------------------------------------------ */

/**
 * Numbers-only summary for the coach. Returns null when there is nothing to send.
 * { at, today: {r, sq, fa, st, so, sh} | null, days: [{d, r, sq, fa, st, so, sh}], weeks: [{w, load, acwr, r, n}],
 *   load: {week, chronic, acwr}, jumps: [{d, cm}], combine: {sport, role, at, limiter, scores: [{t, q, s, v}]} | null,
 *   weekly: {due} | null }
 */
export function perfSummary(S, now = Date.now()) {
  if (!S) return null;
  // Only answers the client actually gave: a one-tap Great/OK/Rough is not four ratings (review 02C, 2026-12-12).
  const checks = measured(typedReadiness(S, { now })).filter(c => isNum(c?.at) && [c.sleepQ, c.fatigue, c.stress, c.soreness].every(isNum)).sort((a, b) => a.at - b.at);
  const from = now - DAYS * D, days = [];
  checks.forEach((c, i) => {
    if (c.at < from || c.at > now) return;
    const r = readiness(c, checks.slice(0, i));
    days.push({ d: dayKey(c.at), r: r.score, sq: c.sleepQ, fa: c.fatigue, st: c.stress, so: c.soreness, sh: isNum(c.sleepH) ? r1(c.sleepH) : null });
  });
  const today = days.find(x => x.d === dayKey(now)) || null;
  const loads = loadEntries(S, { now, rehab: false }).filter(s => isNum(s?.at)); // rated sessions and ticked runs (js/loadone.js). Rehab sessions stay out: rehab reaches a coach only when the member shares it
  const weeks = [];
  for (let w = WEEKS - 1; w >= 0; w--) {
    const end = now - w * 7 * D, start = dayKey(end - 6 * D), ws = weekStats(loads, end), sp = loadSpike(loads, end);
    const inWeek = days.filter(x => x.d >= start && x.d <= dayKey(end));
    weeks.push({ w: start, load: ws.load, acwr: sp.ratio, r: inWeek.length ? Math.round(mean(inWeek.map(x => x.r))) : null, n: inWeek.length });
  }
  const sp = loadSpike(loads, now);
  // build 2, 23 Dec 2026: one row per test day. cm is the day's AVERAGE (m: 'a') where the test saved one, else the best of the day (m: 'b', the older method). js/jump-avg.js.
  const jumps = jumpDays((S.jumps || []).filter(j => isNum(j?.at) && isNum(j.cm) && j.cm > 0)).slice(-12).map(d => ({ d: d.day, cm: r1(d.method === 'average' ? d.avgCm : d.bestCm), m: d.method === 'average' ? 'a' : 'b' }));
  let weekly = null;
  try { const ws = allWeights(S); const at = ws.length ? nextCheckinAt(ws, S.food?.adapt || {}, now) : null; if (isNum(at)) weekly = { due: dayKey(at) }; } catch { weekly = null; }
  const out = {
    at: dayKey(now), today, days, weeks,
    load: { week: sp.thisWeek, chronic: Math.round(sp.chronic), acwr: sp.ratio },
    jumps, combine: combineSummary(S.combine), weekly,
  };
  return days.length || loads.length || jumps.length || out.combine || weekly ? out : null;
}

/** The Combine's latest measured scores (no self-ratings), by fixed test and quality ids. */
export function combineSummary(c) {
  if (!c?.sport || !ID.test(c.sport) || !c.results) return null;
  let p; try { p = combineProfile(c); } catch { return null; }
  const scores = p.qualities.filter(q => !q.self && q.value != null && TESTS[q.test]).map(q => ({ t: q.test, q: q.quality, s: q.score, v: r2(q.value) }));
  if (!scores.length) return null;
  const ats = Object.values(c.results).map(x => x?.at).filter(isNum);
  return { sport: c.sport, role: ID.test(c.role || '') ? c.role : null, at: ats.length ? dayKey(Math.max(...ats)) : null, limiter: p.limiter?.test || null, scores };
}

/* ------------------------------------------------------------------ coach side ------------------------------------------------------------------ */

const num = (v, lo, hi) => (isNum(v) && v >= lo && v <= hi ? v : null);
const date = v => (typeof v === 'string' && DATE.test(v) ? v : null);
const id = v => (typeof v === 'string' && ID.test(v) ? v : null);
const day = x => (x && typeof x === 'object' && date(x.d) ? { d: x.d, r: num(x.r, 0, 100), sq: num(x.sq, 1, 7), fa: num(x.fa, 1, 7), st: num(x.st, 1, 7), so: num(x.so, 1, 7), sh: num(x.sh, 0, 24) } : null);
/** Rebuild a synced summary from known fields only: numbers in range, dates, ids. Anything else is dropped. */
export function cleanPerf(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  const arr = (v, n) => (Array.isArray(v) ? v.slice(-n) : []);
  const c = p.combine && typeof p.combine === 'object' ? p.combine : null;
  return {
    at: date(p.at),
    today: day(p.today),
    days: arr(p.days, 60).map(day).filter(Boolean),
    weeks: arr(p.weeks, 8).map(w => (w && date(w.w) ? { w: w.w, load: num(w.load, 0, 1e6), acwr: num(w.acwr, 0, 50), r: num(w.r, 0, 100), n: num(w.n, 0, 7) } : null)).filter(Boolean),
    load: p.load && typeof p.load === 'object' ? { week: num(p.load.week, 0, 1e6), chronic: num(p.load.chronic, 0, 1e6), acwr: num(p.load.acwr, 0, 50) } : null,
    jumps: arr(p.jumps, 20).map(j => (j && date(j.d) && num(j.cm, 0, 150) ? { d: j.d, cm: j.cm, m: j.m === 'a' ? 'a' : 'b' } : null)).filter(Boolean),
    combine: c && id(c.sport) ? { sport: c.sport, role: id(c.role), at: date(c.at), limiter: id(c.limiter), scores: arr(c.scores, 30).map(s => (s && id(s.t) ? { t: s.t, q: id(s.q), s: num(s.s, 0, 100), v: num(s.v, -1e5, 1e5) } : null)).filter(Boolean) } : null,
    weekly: p.weekly && date(p.weekly.due) ? { due: p.weekly.due } : null,
  };
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/**
 * Alerts for one client, most important first. Each says what pattern was seen and the numbers behind it.
 * @param perf cleaned summary (cleanPerf), @returns [{ kind, title, why }]
 */
export function alertsFor(perf, { now = Date.now() } = {}) {
  if (!perf) return [];
  const out = [], today = dayKey(now), R = RULES;
  // 1. Readiness well below the client's own usual, N days running (the last of them today or yesterday).
  const days = perf.days.filter(x => x.r != null).sort((a, b) => (a.d < b.d ? -1 : 1));
  if (days.length >= R.baselineMin + R.readinessDays) {
    const last = days.slice(-R.readinessDays), before = days.slice(0, -R.readinessDays).slice(-28);
    const run = last.every((x, i) => i === 0 || daysBetween(last[i - 1].d, x.d) === 1) && daysBetween(last.at(-1).d, today) <= 1;
    const usual = Math.round(mean(before.map(x => x.r)));
    if (run && before.length >= R.baselineMin && last.every(x => x.r <= usual - R.readinessBelow))
      out.push({ kind: 'readiness', title: `Readiness below their usual ${R.readinessDays} days running`, why: `Readiness ${last.map(x => x.r).join(', ')} on the last ${R.readinessDays} days, against their usual ${usual} (alert at ${R.readinessBelow}+ points below on each day).` });
  }
  // 2. Load spike: this week's load against the average of the 3 weeks before.
  const L = perf.load;
  if (L?.acwr != null && L.acwr > R.acwr)
    out.push({ kind: 'load', title: 'Training load jumped', why: `${(L.week ?? 0).toLocaleString('en-GB')} training points in the last 7 days against a usual ${(L.chronic ?? 0).toLocaleString('en-GB')} a week: ×${L.acwr.toFixed(2)} (alert above ×${R.acwr}). A change in load to talk through with them. It does not predict anything.` });
  // 3. Jump height: the latest jump against the average of the client's previous 3.
  // Like with like: only days measured the same way as the latest one (average with average, best with best).
  const Jall = [...perf.jumps].sort((a, b) => (a.d < b.d ? -1 : 1)), jm = Jall.at(-1)?.m || 'b', J = Jall.filter(j => (j.m || 'b') === jm), jw = jm === 'a' ? 'average jump' : 'best jump';
  if (J.length > R.jumpPrev && daysBetween(J.at(-1).d, today) <= R.jumpFreshDays) {
    const lastJ = J.at(-1), prev = J.slice(-1 - R.jumpPrev, -1), avg = mean(prev.map(j => j.cm)), drop = (avg - lastJ.cm) / avg * 100;
    if (drop >= R.jumpDropPct)
      out.push({ kind: 'jump', title: 'Jump height down', why: `Latest ${jw} ${lastJ.cm.toFixed(1)} cm (${nice(lastJ.d)}) against ${avg.toFixed(1)} cm, the mean of their 3 test days before: ${Math.round(drop)}% lower (alert at ${R.jumpDropPct}%).` });
  }
  // 4. Missed check-ins: the morning check-in they usually do, and the weekly weigh-in.
  const allDays = perf.days.map(x => x.d).sort();
  if (allDays.length) {
    const lastD = allDays.at(-1), gap = daysBetween(lastD, today);
    const habit = allDays.filter(d => daysBetween(d, lastD) < 14).length;
    if (gap >= R.checkinGap && habit >= R.checkinHabit)
      out.push({ kind: 'checkin', title: 'Morning check-ins stopped', why: `No morning check-in for ${plural(gap, 'day')} (last on ${nice(lastD)}). They did ${habit} in the 2 weeks before that.` });
  }
  if (perf.weekly?.due) {
    const late = daysBetween(perf.weekly.due, today);
    if (late >= R.weeklyOverdue) out.push({ kind: 'checkin', title: 'Weekly check-in missed', why: `Their weekly weigh-in check-in was due on ${nice(perf.weekly.due)}, ${plural(late, 'day')} ago.` });
  }
  return out;
}

/** Short chips for the client list: "Ready 54", "Load ×1.62", "Jump 38.2 cm", "Combine 61". */
export function perfChips(perf, now = Date.now()) {
  if (!perf) return [];
  const t = perf.days.find(x => x.d === dayKey(now));
  const c = perf.combine?.scores?.filter(s => s.s != null) || [];
  return [
    t?.r != null ? { k: 'ready', text: `Ready ${t.r}`, tone: t.r >= 60 ? 'good' : t.r >= 40 ? 'mid' : 'low' } : null,
    perf.load?.acwr != null ? { k: 'load', text: `Load ×${perf.load.acwr.toFixed(2)}`, tone: perf.load.acwr > RULES.acwr ? 'low' : perf.load.acwr < LOW ? 'mid' : 'good' } : null,
    perf.jumps.length ? { k: 'jump', text: `Jump ${perf.jumps.at(-1).cm.toFixed(1)} cm`, tone: '' } : null,
    c.length ? { k: 'combine', text: `Combine ${Math.round(mean(c.map(s => s.s)))}`, tone: '' } : null,
  ].filter(Boolean);
}

/** What each readiness contributor means (Hooper items, 1 = very good … 7 = very bad). */
export const CONTRIBUTORS = [['sq', 'Sleep quality'], ['fa', 'Tiredness'], ['st', 'Stress'], ['so', 'Muscle soreness']];
export const testName = t => TESTS[t]?.name || t;
export const qualityName = q => QUALITIES[q]?.name || q;
export const testUnit = t => TESTS[t]?.unit || '';

/* ------------------------------------------------------------------ programmes QK assigns ------------------------------------------------------------------ */

/** Demo hand-off (no server): the dashboard on this device writes { id, note, at }, the app adds acceptedAt. */
export const DEMO_PROGRAM = 'qk_demo_program';

/** Every programme QK can assign: the app's gym programmes, and each sport position in each season phase. */
export function assignable() {
  const gym = PROGRAMS.map(p => ({ id: p.id, name: p.name, group: 'Gym programmes', sub: `${p.goal} · ${p.days} days a week` }));
  const sport = athletes.SPORTS.flatMap(s => s.roles.map(r => ({ sport: s, role: r }))).map(({ sport: s, role: r }) => ({ id: `ath-${s.id}-${r.id}`, name: r.name, group: `${s.name}` }));
  return { gym, sport, phases: athletes.PHASES.map(p => ({ id: p.id, name: p.name })) };
}
/** A programme id the app can start, or null. Sport ids are `ath-<sport>-<role>-<phase>`. */
export function validProgramId(pid) {
  if (typeof pid !== 'string') return null;
  if (isPrivatePlan(pid)) return null; // a plan before, during or after pregnancy is hers to start from her own answers (js/mommyplans.js)
  if (programById(pid)) return pid;
  const a = athletes.parseId(pid);
  return a && athletes.roleOf(a.sport, a.role) && athletes.PHASES.some(p => p.id === a.phase) ? pid : null;
}
/* 27 Dec 2026 (best-app gaps): a programme the coach writes themself. It travels with the assignment (coach_programs.plan)
 * and is rebuilt here from known exercises and plain numbers on BOTH sides, so nothing else in it can reach the app. Once
 * started it is an ordinary programme: sore areas, conditions, age and equipment rules change it day by day as usual. */
export const OWN_ID = /^coach-[a-z0-9]{4,20}$/, OWN_MAX = { days: 7, items: 15 };
export const newOwnId = (now = Date.now()) => 'coach-' + now.toString(36);
const words = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** Rebuild a coach's own programme: { id, name, plan: [{ name, items: [[exercise, sets, reps, rest]] }] }. Null if any part is not usable. */
export function cleanOwn(o, id) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.plan) || !OWN_ID.test(id || '')) return null;
  const days = o.plan.filter(d => d && Array.isArray(d.items) && d.items.length);
  if (!days.length || days.length > OWN_MAX.days || days.some(d => d.items.length > OWN_MAX.items || d.items.some(it => !Array.isArray(it)))) return null;
  const plan = days.map(d => ({ name: words(d.name, 40), focus: '', items: d.items.map(it => [String(it[0]), Math.round(+it[1]), words(it[2], 12), Math.min(600, Math.max(0, Math.round(+it[3]) || 0))]) }));
  const draft = { id, name: words(o.name, 60), goal: 'Your programme', level: 'Written by your coach', weeks: 8, custom: true, byCoach: true, tagline: 'Written for you by your coach.', method: 'Written for you by your coach.', plan };
  return plan.some(d => d.items.some(it => !Object.hasOwn(LIB, it[0]) || LIB[it[0]].rehab)) || validate(draft, LIB).length ? null : finalize(draft);
}
/** The name a person sees: "Glute Lab", or "Cricket: Spin bowler · Pre-season". */
export function programLabel(pid) {
  const p = programById(pid); if (p) return p.name;
  const a = athletes.parseId(pid); if (!a) return 'Programme';
  const s = athletes.sportById(a.sport), r = athletes.roleOf(a.sport, a.role), ph = athletes.PHASES.find(x => x.id === a.phase);
  return `${s?.name || a.sport}: ${r?.name || a.role}${ph ? ` · ${ph.name}` : ''}`;
}
/** A programme assignment as stored (coach_programs row, or the demo hand-off). Null if it isn't one the app knows. */
export function cleanAssign(a) {
  if (!a || typeof a !== 'object') return null;
  const raw = a.program_id ?? a.id, own = OWN_ID.test(raw || '') ? cleanOwn(a.plan ?? a.own, raw) : null;
  const pid = own ? raw : validProgramId(raw), at = a.assigned_at ?? a.at;
  if (!pid || typeof at !== 'string' || Number.isNaN(Date.parse(at))) return null;
  const acc = a.accepted_at ?? a.acceptedAt;
  return { id: pid, ...(own ? { own } : {}), note: String(a.note ?? '').slice(0, 200), at, acceptedAt: typeof acc === 'string' && !Number.isNaN(Date.parse(acc)) ? acc : null };
}
/** Should the app show "QK set your programme"? Not once accepted or put aside, and not if they're already on it. */
export function assignPending(a, S) {
  const x = cleanAssign(a); if (!x || x.acceptedAt) return null;
  const seen = S?.coachProgram;
  if (seen?.at === x.at && (seen.accepted || seen.later)) return null;
  if (S?.program?.id === x.id) return null;
  return x;
}
