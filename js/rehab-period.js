// Injury & Recovery reports: the one read model (Injury & Recovery brief 02 and 04 C, 25 Dec 2026).
//
// One deterministic projection of a member's rehab records over a period. The weekly rehab report, the "Injury &
// Recovery" chapter of the monthly report, the printable version and the private export all read this and nothing else.
//   week    the previous local Monday to Sunday in the member's reporting time zone (an IANA zone)
//   month   the completed local calendar month; a month still running is a preview, labelled "Month to date"
// Both are counted from the original time-stamped records. A month is never the sum of its weeks and never an average
// of weekly percentages: a week that crosses a month end is split at local midnight.
//
// What this file is not: it prescribes nothing, moves no phase, lifts no hold and starts no session. Every function
// here reads; the only thing written is the small index of which report was made when (savePeriodRevision), in its own
// private store (S.rehabReports), never in S.reports (the copy a coach receives) and never in S.dayBrain.reports.
// No language model is used anywhere: arithmetic, evidence selection and wording are fixed code.
//
// Started from the brief's kit (progress/period.mjs): closedWindow and periodSummary are that file's functions, kept
// with the same behaviour so its tests still hold (tests/rehab-period.test.mjs carries them over unchanged).
//
// Counting rules. Clinical thresholds are not set here; these are display rules, each marked [J] (owner-level
// judgement) where no source decides it:
//   - A completed session is a local day with a session check-in that carries a pain-during-exercise number, or a day
//     with logged rehab sets. This is the app's existing rule (js/evidence.js rehabOn, js/rehab-adherence.js). A
//     symptom-only note or a next-morning answer is a check-in, never a session. Check-ins are counted separately.
//   - Planned sessions are the scheduled days of the programme: the member's own reminder days when they match the
//     agreed sessions per week, otherwise the app's default spread for that number (js/rehab-remind.js defaultDays). [J]
//   - A scheduled day under a programme pause, before the programme started or after it ended is not planned, so a
//     hold, medically required rest or a cancelled schedule can never count against the member. [J]
//   - Adherence is shown only when planned sessions are known. Sessions beyond the plan are listed as extra. Sessions
//     recorded while the programme was paused are listed apart and never praised.
//   - Pain is compared only on the same scale and timepoint. A missing answer stays missing; a true 0 is kept.
import { COND, painLight, evaluatePhase, isSurgeonLed, runHeld, needsReview } from './rehab.js';
import { pauseSpans } from './rehab-adherence.js';
import { rehabEvents, validSet } from './evidence.js';
import { defaultDays } from './rehab-remind.js';
import { ROM_TESTS } from './rom.js';
import { STRENGTH_TESTS } from './assess.js';

export const SCHEMA = 1;
export const RULES = 'rehab-period-1 (2026-12-25)';
export const TIMEPOINTS = Object.freeze(['before', 'during', 'after', 'later', 'nextMorning']);
export const DOMAINS = Object.freeze(['goal', 'symptoms', 'movement', 'plan', 'clinical', 'decisions', 'connected', 'next']);
/** Sections left out of an export unless the member ticks them (brief 02: sensitive sections excluded by default). */
export const SENSITIVE_DOMAINS = Object.freeze(['clinical', 'decisions', 'connected']);
export const KEEP_WEEKS = 60, KEEP_MONTHS = 24, CATCH_UP_WEEKS = 8, CATCH_UP_MONTHS = 3; // [J] how much history the index keeps and how far back a missed open catches up

/* ---------- Calendar (from the kit) ---------- */
const id = x => typeof x === 'string' && x.trim() !== '' && x.trim() === x;
const ms = x => Number.isSafeInteger(x) && x >= 0 && x <= 8640000000000000;
const iso = d => d.toISOString().slice(0, 10);
/** A function from an instant (epoch ms) to its local calendar date 'YYYY-MM-DD' in `zone`. */
export function calendar(zone) {
  if (!id(zone)) throw Error('Missing reporting zone');
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', calendar: 'iso8601', numberingSystem: 'latn' });
  return at => {
    if (!ms(at)) throw Error('Bad instant');
    const p = Object.fromEntries(fmt.formatToParts(at).map(x => [x.type, x.value]));
    return [p.year, p.month, p.day].join('-');
  };
}
// Calendar labels only. Publication time is a separate preference, never 24-hour arithmetic.
/** The last closed week or month before `asOf`: { cadence, zone, start, end } with end exclusive, both local dates. */
export function closedWindow(cadence, zone, asOf) {
  const today = calendar(zone)(asOf);
  const d = new Date(today + 'T00:00:00Z');
  if (cadence === 'week') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  else if (cadence === 'month') d.setUTCDate(1);
  else throw Error('Bad cadence');
  const end = iso(d);
  if (cadence === 'week') d.setUTCDate(d.getUTCDate() - 7);
  else d.setUTCMonth(d.getUTCMonth() - 1);
  return { cadence, zone, start: iso(d), end };
}
/** The kit's summary for one episode and side over the last closed period. Kept as shipped in the brief. */
export function periodSummary({ tenant, member, episode, side, zone, asOf, cadence, events }) {
  if (![tenant, member, episode, side].every(id) || !Array.isArray(events)) throw Error('Missing scope');
  const period = closedWindow(cadence, zone, asOf), date = calendar(zone);
  const latest = new Map(), seen = new Map();
  for (const e of events) {
    if (!e || e.tenant !== tenant || e.member !== member || e.episode !== episode || e.side !== side) continue;
    if (!id(e.id) || !ms(e.at) || !ms(e.recordedAt) || !Number.isSafeInteger(e.rev) || e.rev < 0) throw Error('Bad event');
    if (e.recordedAt > asOf) continue;
    const key = JSON.stringify([e.id, e.rev]);
    const signature = JSON.stringify([e.kind, e.at, e.recordedAt, e.deleted, e.sessionId, e.status, e.pain, e.timepoint]);
    if (seen.has(key) && seen.get(key) !== signature) throw Error('Reconcile conflicting revision');
    seen.set(key, signature);
    if (!latest.has(e.id) || e.rev > latest.get(e.id).rev) latest.set(e.id, e);
  }
  const sessions = new Set(), pain = new Map();
  let checkins = 0;
  for (const e of latest.values()) {
    if (e.deleted === true || e.at > asOf) continue;
    const day = date(e.at);
    if (day < period.start || day >= period.end) continue;
    if (e.kind === 'session' && e.status === 'completed') {
      if (!id(e.sessionId)) throw Error('Missing session identity');
      sessions.add(e.sessionId);
    }
    if (e.kind === 'checkin') {
      checkins++;
      if (!Number.isFinite(e.pain) || e.pain < 0 || e.pain > 10 ||
        !['before', 'during', 'after', 'later', 'nextMorning'].includes(e.timepoint)) continue;
      const p = pain.get(e.timepoint) || { count: 0, min: e.pain, max: e.pain };
      p.count++;
      p.min = Math.min(p.min, e.pain);
      p.max = Math.max(p.max, e.pain);
      pain.set(e.timepoint, p);
    }
  }
  return { period, completedSessions: sessions.size, checkins, painByTimepoint: Object.fromEntries(pain) };
}

/* ---------- More calendar, all on local dates (never 24-hour arithmetic) ---------- */
export const addDays = (day, n) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const weekday = day => new Date(day + 'T00:00:00Z').getUTCDay();
export const mondayOf = day => addDays(day, -((weekday(day) + 6) % 7));
const nextMonth = day => { const d = new Date(day.slice(0, 7) + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); return iso(d); };
const prevMonthStart = day => { const d = new Date(day.slice(0, 7) + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return iso(d); };
const daysIn = (a, b) => { const out = []; for (let d = a, g = 0; d < b && g < 400; d = addDays(d, 1), g++) out.push(d); return out; };
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** A window from its start date: a Monday for a week, the first of the month (or 'YYYY-MM') for a month. */
export function windowAt(cadence, zone, start) {
  if (!id(zone)) throw Error('Missing reporting zone');
  if (cadence === 'month') { const s = String(start).slice(0, 7) + '-01'; if (!DAY_RE.test(s)) throw Error('Bad start'); return { cadence, zone, start: s, end: nextMonth(s) }; }
  if (cadence !== 'week') throw Error('Bad cadence');
  if (!DAY_RE.test(start) || weekday(start) !== 1) throw Error('Bad start');
  return { cadence, zone, start, end: addDays(start, 7) };
}
/** The period still running at `asOf` (a preview: "Month to date", "This week so far"). */
export function openWindow(cadence, zone, asOf) { return windowAt(cadence, zone, closedWindow(cadence, zone, asOf).end); }
/** The period before a window, for "compared with the week (or month) before". */
export const previousWindow = w => (w.cadence === 'month' ? windowAt('month', w.zone, prevMonthStart(w.start)) : windowAt('week', w.zone, addDays(w.start, -7)));
/** The instant of a local wall-clock time in a zone (two passes, so it is right on both sides of a clock change). */
export function zonedInstant(zone, day, hour = 0, minute = 0) {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', calendar: 'iso8601', numberingSystem: 'latn' });
  const want = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), hour, minute);
  let t = want;
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(fmt.formatToParts(t).map(x => [x.type, x.value]));
    const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    if (shown === want) break;
    t += want - shown;
  }
  return t;
}
/** This phone's own zone, or null when the platform cannot say. */
export const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; } };
const zoneOk = z => { try { calendar(z)(0); return true; } catch { return false; } };

/* ---------- From the store to dated events ---------- */
const num = v => (typeof v === 'number' ? (Number.isFinite(v) ? v : null) : typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v) ? +v : null);
const pain10 = v => { const n = num(v); return n != null && n >= 0 && n <= 10 ? n : null; };
/** One programme is one episode. Its identity is its start time, as in js/rehab-share.js programmeId. */
export const episodeId = plan => `ep:${plan.startedAt}`;
/** L, R, or N for a programme that is not one-sided. */
export const sideOf = plan => (plan?.injured === 'L' || plan?.injured === 'R' ? plan.injured : 'N');
// A programme saved without a start time (an old record) starts at its earliest dated entry. With no dated entry at all
// it cannot be placed in any period and is left out.
const startOf = p => (ms(p?.startedAt) ? p.startedAt : Math.min(...['checkins', 'psfs', 'tests', 'notes', 'strength'].flatMap(k => (p?.[k] || []).map(x => x?.at).filter(ms))));
const plansOf = S => {
  const seen = new Map();
  for (const raw of [S?.rehab?.active, ...(S?.rehab?.history || [])]) {
    if (!raw) continue;
    const st = startOf(raw); if (!ms(st)) continue;
    const p = ms(raw.startedAt) ? raw : { ...raw, startedAt: st };
    const k = episodeId(p), had = seen.get(k);
    // A restored backup can hold the same programme twice. The open copy wins, then the copy that ended last.
    if (!had || (had.endedAt != null && (p.endedAt == null || p.endedAt > had.endedAt))) seen.set(k, p);
  }
  return [...seen.values()].sort((a, b) => a.startedAt - b.startedAt);
};
// 27 Dec 2026 (safety brief, phase 3): the workout's own outcome decides (js/evidence.js rehabEvents), so rehab sets left
// behind by a deleted or safety-stopped workout are no longer a completed session in the report.
const ANY_TIME = 4102444800000; // 2100: this list has no clock, each report applies its own dates
const finishedSets = (S, zone) => { const spans = rehabEvents(S, { now: ANY_TIME, tz: zone }).filter(e => e.source === 'sets'); return (S?.sessions || []).filter(s => validSet(s, ANY_TIME) && s.rehab === true && ms(s.at) && spans.some(e => s.at >= e.at && s.at <= e.end)); };
/**
 * Every dated record of every programme as a flat list of events: { tenant, member, episode, side, id, rev, at,
 * recordedAt, kind, ... }. kinds: checkin (pains by timepoint), session (completed or stopped), test, function,
 * rating, note. A record that carries its own id and rev keeps them, so a later shared episode record can be read
 * the same way; otherwise the identity is built from the record's own time.
 */
export function eventsFromState(S, { zone, member = 'local', tenant = 'self' } = {}) {
  const date = calendar(zone), out = [], plans = plansOf(S), rehabSets = finishedSets(S, zone);
  // A check-in is its own finished session only when the shared list says so; after a workout stopped for safety it is not.
  const alone = new Map(); for (const e of rehabEvents(S || {}, { now: ANY_TIME, tz: zone })) if (e.source === 'checkin') alone.set(e.ck, [...(alone.get(e.ck) || []), e.at]); // the check-in, and when its sessions were done
  const setDays = new Set(rehabSets.map(s => date(s.at)));
  for (const p of plans) {
    const episode = episodeId(p), base = { tenant, member, episode, side: sideOf(p) };
    // Two records written in the same millisecond (the app logs two notes at a programme's start) are two records:
    // the second and later get an ordinal, in the order the store keeps them.
    const used = new Map(), own = (key, at) => { const k = `${key}:${episode}:${at}`, n = used.get(k) || 0; used.set(k, n + 1); return n ? `${k}#${n}` : k; };
    const ev = (key, at, rec, rest) => out.push({ ...base, id: id(rec?.id) ? rec.id : own(key, at), rev: Number.isSafeInteger(rec?.rev) && rec.rev >= 0 ? rec.rev : 0, at, recordedAt: ms(rec?.recordedAt) ? rec.recordedAt : at, deleted: rec?.deleted === true, ...rest });
    const sessions = new Map();
    const session = (at, source, sessionId) => {
      const key = id(sessionId) ? sessionId : `${episode}:${date(at)}`, had = sessions.get(key);
      if (!had) sessions.set(key, { at, sources: [source], sets: source === 'sets' ? 1 : 0 });
      else { had.at = Math.min(had.at, at); if (!had.sources.includes(source)) had.sources.push(source); if (source === 'sets') had.sets++; }
    };
    for (const k of p.checkins || []) {
      if (!k || !ms(k.at)) continue;
      const pains = {};
      for (const t of TIMEPOINTS) { const v = pain10(k[t]); if (v != null) pains[t] = v; }
      ev('ck', k.at, k, { kind: 'checkin', pains, symptomOnly: k.symptomOnly === true });
      if (k.deleted !== true && k.symptomOnly !== true && pains.during != null && (alone.has(k.at) || setDays.has(date(k.at)))) for (const t of alone.get(k.at) || [k.at]) session(t, 'checkin', k.sessionId);
    }
    for (const s of rehabSets) if (s.at >= p.startedAt && (p.endedAt == null || s.at <= p.endedAt)) session(s.at, 'sets', s.sessionId);
    for (const [key, s] of sessions) out.push({ ...base, id: `ss:${key}`, rev: 0, at: s.at, recordedAt: s.at, deleted: false, kind: 'session', status: 'completed', sessionId: key, sources: s.sources.sort(), sets: s.sets });
    for (const n of p.notes || []) {
      if (!n || !ms(n.at)) continue;
      const text = String(n.text || '');
      ev('nt', n.at, n, { kind: 'note', text, noteKind: n.kind || null });
      if (/^Programme paused\. Session stopped/.test(text)) out.push({ ...base, id: `st:${episode}:${n.at}`, rev: 0, at: n.at, recordedAt: n.at, deleted: false, kind: 'session', status: 'stopped', sessionId: `${episode}:stopped:${n.at}`, sources: ['stop'], sets: 0 });
    }
    for (const t of [...(p.tests || []), ...(p.kneeTests || []).map(x => ({ ...x, test: 'singleLegSquat' }))]) {
      if (!t || !ms(t.at) || !t.test) continue;
      const values = {};
      for (const s of ['L', 'R']) { const v = num(t[s]) ?? (t.side === s ? num(t.value) : null); if (v != null) values[s] = v; }
      if (!t.side && num(t.L) == null && num(t.R) == null && num(t.value) != null) values.N = num(t.value);
      if (!Object.keys(values).length) continue;
      ev(`ts:${t.test}:${t.side || ''}`, t.at, t, { kind: 'test', test: t.test, values, method: t.method || 'camera', quality: t.quality ?? null, by: t.by || null });
    }
    for (const t of p.strength || []) {
      if (!t || !ms(t.at) || !t.test) continue;
      const values = {};
      for (const s of ['L', 'R']) { const v = num(t[s]); if (v != null) values[s] = v; }
      if (num(t.value) != null) values.N = num(t.value);
      if (Object.keys(values).length) ev(`sg:${t.test}`, t.at, t, { kind: 'strength', test: t.test, values, method: t.method || 'self', by: t.by || null });
    }
    for (const f of p.psfs || []) if (f && ms(f.at)) ev('fn', f.at, f, { kind: 'function', score: num(f.score), ratings: Array.isArray(f.ratings) ? f.ratings.map(num) : [] });
    for (const r of p.sane || []) if (r && ms(r.at) && num(r.value) != null) ev('rs', r.at, r, { kind: 'rating', scale: 'sane', value: num(r.value) });
    for (const r of p.groc || []) if (r && ms(r.at) && num(r.value) != null) ev('rg', r.at, r, { kind: 'rating', scale: 'groc', value: num(r.value) });
  }
  return out;
}

/* ---------- Evidence for one episode and period ---------- */
const stable = v => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x));
/**
 * The records that count for one scope. Order of arrival never matters: the latest revision of each id wins, the same
 * id and revision arriving twice counts once, and the same id and revision with different content is refused.
 * Left out: another member, tenant, episode or side; anything recorded after `asOf` or dated after it; deletions.
 * Returns { inPeriod, upToEnd, left: { scope, future, deleted, duplicate, outside }, refs }.
 */
export function collectPeriodEvidence({ events, scope, window, asOf }) {
  const { tenant, member, episode, side } = scope || {};
  if (![tenant, member, episode, side].every(id) || !Array.isArray(events)) throw Error('Missing scope');
  if (!ms(asOf)) throw Error('Bad instant');
  const date = calendar(window.zone), latest = new Map(), seen = new Map();
  const left = { scope: 0, future: 0, deleted: 0, duplicate: 0, outside: 0 };
  for (const e of events) {
    if (!e || e.tenant !== tenant || e.member !== member || e.episode !== episode || e.side !== side) { left.scope++; continue; }
    if (!id(e.id) || !ms(e.at) || !ms(e.recordedAt) || !Number.isSafeInteger(e.rev) || e.rev < 0) throw Error('Bad event');
    if (e.recordedAt > asOf) { left.future++; continue; }
    const key = JSON.stringify([e.id, e.rev]), signature = stable(e);
    if (seen.has(key)) { if (seen.get(key) !== signature) throw Error('Reconcile conflicting revision'); left.duplicate++; continue; }
    seen.set(key, signature);
    if (!latest.has(e.id) || e.rev > latest.get(e.id).rev) latest.set(e.id, e);
  }
  const inPeriod = [], upToEnd = [];
  for (const e of [...latest.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) {
    if (e.deleted === true) { left.deleted++; continue; }
    if (e.at > asOf) { left.future++; continue; }
    const day = date(e.at);
    if (day >= window.end) { left.outside++; continue; }
    upToEnd.push({ ...e, day });
    if (day >= window.start) inPeriod.push({ ...e, day }); else left.outside++;
  }
  return { inPeriod, upToEnd, left, refs: inPeriod.map(e => `${e.id}@${e.rev}`) };
}

/**
 * Programmes active at any time in the window, including one that started, paused or ended inside it and one that
 * ended earlier in the month. [{ episode, plan, side, startDay, endDay, open }], oldest first.
 */
export function listEpisodesOverlapping(S, window, { asOf = Date.now() } = {}) {
  const date = calendar(window.zone), out = [];
  for (const plan of plansOf(S)) {
    if (plan.startedAt > asOf) continue;
    const startDay = date(plan.startedAt), endDay = ms(plan.endedAt) && plan.endedAt <= asOf ? date(plan.endedAt) : null;
    if (startDay >= window.end || (endDay != null && endDay < window.start)) continue;
    out.push({ episode: episodeId(plan), plan, side: sideOf(plan), startDay, endDay, open: endDay == null });
  }
  return out;
}

/* ---------- One episode's section ---------- */
const range = xs => (xs.length ? { n: xs.length, min: Math.min(...xs), max: Math.max(...xs), values: [...xs] } : null);
const painBy = evs => {
  const by = {};
  for (const t of TIMEPOINTS) { const r = range(evs.filter(e => e.kind === 'checkin').map(e => e.pains?.[t]).filter(v => v != null)); if (r) by[t] = r; }
  return by;
};
const METHOD_SOURCE = { camera: 'camera', sensor: 'sensor', clinician: 'clinician', entered: 'member', tape: 'clinician', self: 'member', dynamometer: 'clinician' };
const testName = t => ROM_TESTS[t]?.name || STRENGTH_TESTS[t]?.name || (t === 'singleLegSquat' ? 'Single-leg squat knee test' : t);
const testUnit = t => ROM_TESTS[t]?.unit || STRENGTH_TESTS[t]?.unit || (t === 'singleLegSquat' ? '°' : '');
const sched = plan => {
  const want = num(plan.sessionsPerWeek);
  if (want == null || want < 1 || want > 7) return null;
  const n = Math.round(want), mine = Array.isArray(plan.remind?.days) ? [...new Set(plan.remind.days.map(Number))].filter(d => Number.isInteger(d) && d >= 0 && d <= 6) : [];
  return mine.length === n ? { perWeek: n, days: mine.sort(), source: 'reminder-days' } : { perWeek: n, days: defaultDays(n), source: 'default-spread' };
};

const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };

function section(ep, S, window, asOf, events, scope) {
  const { plan } = ep, c = COND[plan.cond] || null, date = calendar(window.zone), asOfDay = date(asOf);
  const sc = { ...scope, episode: ep.episode, side: ep.side };
  const cur = collectPeriodEvidence({ events, scope: sc, window, asOf });
  const before = collectPeriodEvidence({ events, scope: sc, window: previousWindow(window), asOf });
  const all = cur.upToEnd, inP = cur.inPeriod, of = (list, kind) => list.filter(e => e.kind === kind);

  // Days the programme existed in this window, and which of them were under a pause.
  const lastDay = [addDays(window.end, -1), ep.endDay, asOfDay].filter(Boolean).sort()[0];
  const firstDay = ep.startDay > window.start ? ep.startDay : window.start;
  const days = firstDay <= lastDay ? daysIn(firstDay, addDays(lastDay, 1)) : [];
  const spans = pauseSpans(plan).filter(s => ms(s.from) && s.from <= asOf).map(s => ({ from: date(s.from), to: s.to != null && ms(s.to) && s.to <= asOf ? date(s.to) : null }));
  const held = d => spans.some(s => s.from <= d && (s.to == null || s.to > d)); // paused at the end of that day
  const heldDays = days.filter(held);

  /* 4. Plan and execution */
  const done = of(inP, 'session').filter(e => e.status === 'completed'), stopped = of(inP, 'session').filter(e => e.status === 'stopped');
  const s = sched(plan), eligible = days.filter(d => !held(d));
  const plannedDays = s ? eligible.filter(d => s.days.includes(weekday(d))) : [];
  const onPlan = done.filter(e => !held(e.day)), whileHeld = done.filter(e => held(e.day));
  let toward = 0;
  for (const wk of [...new Set(days.map(mondayOf))]) toward += Math.min(plannedDays.filter(d => mondayOf(d) === wk).length, onPlan.filter(e => mondayOf(e.day) === wk).length);
  const reason = !s ? 'schedule-unavailable' : plannedDays.length ? null : heldDays.length ? 'on-hold' : 'none-scheduled';
  const ev = (() => { if (!c || !ep.open) return null; try { return evaluatePhase(c, plan.phase, structuredClone(plan), asOf); } catch { return null; } })();
  const phase = c && c.phases[plan.phase] ? { index: plan.phase + 1, count: c.phases.length, name: c.phases[plan.phase].name, goal: c.phases[plan.phase].goal || '', since: ms(plan.phaseStartedAt) ? date(plan.phaseStartedAt) : ep.startDay } : null;
  const planPart = {
    phase, painLimit: num(plan.painLimit) ?? num(c?.painLimit), doseLevel: plan.doseLevel || null,
    sessions: { completed: done.length, towardPlan: reason ? null : toward, planned: reason ? null : plannedDays.length, extra: reason ? null : onPlan.length - toward, whileHeld: whileHeld.length, stopped: stopped.length, reason,
      perWeek: s?.perWeek ?? null, scheduleSource: s?.source ?? null, days: done.map(e => ({ day: e.day, sources: e.sources || [], sets: e.sets || 0, held: held(e.day) })), stoppedDays: stopped.map(e => e.day) },
    coverage: { days: days.length, heldDays: heldDays.length, from: days[0] || null, to: days[days.length - 1] || null },
    criteria: ev ? { met: ev.items.filter(i => i.met && !i.advisory).map(i => i.label), outstanding: ev.items.filter(i => !i.met && !i.advisory).map(i => ({ label: i.label, detail: i.detail || '' })), allMet: !!ev.allMet } : null,
  };

  /* 1. Goal and daily function */
  const fnAll = of(all, 'function').filter(e => e.score != null), fnIn = fnAll.filter(e => e.day >= window.start), fnBefore = fnAll.filter(e => e.day < window.start);
  const acts = (plan.acts || []).map(String), goalText = id(plan.goal?.text) ? plan.goal.text : id(plan.goal) ? plan.goal : acts[0] || null;
  const pick = (e, i) => (e ? { value: i == null ? e.score : e.ratings?.[i] ?? null, day: e.day } : null);
  const rated = i => ({ now: pick(fnIn[fnIn.length - 1], i), previous: pick(fnBefore[fnBefore.length - 1], i), baseline: pick(fnAll[0], i) });
  const lastRating = scale => { const r = of(all, 'rating').filter(e => e.scale === scale), now = r.filter(e => e.day >= window.start).pop() || null, first = r[0] || null; return r.length ? { now: now ? { value: now.value, day: now.day } : null, last: { value: r[r.length - 1].value, day: r[r.length - 1].day }, baseline: { value: first.value, day: first.day } } : null; };
  const goal = { text: goalText, fromActivity: !id(plan.goal?.text) && !id(plan.goal) && !!acts[0], ratings: fnIn.length, overall: rated(null),
    activities: acts.map((name, i) => ({ name, ...rated(i) })), sane: lastRating('sane'), groc: lastRating('groc') };

  /* 2. Symptoms and response */
  const cks = of(inP, 'checkin'), limit = planPart.painLimit, usual = num(plan.usualMorning);
  const flare = cks.filter(e => { if (e.pains.during == null || limit == null) return false; try { return painLight({ during: e.pains.during, after: e.pains.after ?? null, nextMorning: e.pains.nextMorning ?? null, usualMorning: usual }, limit).light === 'red'; } catch { return false; } });
  const symptoms = { checkins: cks.length, pain: painBy(inP), previous: painBy(before.inPeriod), limit, usualMorning: usual, flareDays: flare.map(e => e.day),
    missing: TIMEPOINTS.filter(t => ['during', 'after', 'nextMorning'].includes(t) && !painBy(inP)[t]) };

  /* 3. Movement and camera */
  const rows = [];
  const series = (kind) => {
    const by = new Map();
    for (const e of of(all, kind)) for (const [sd, v] of Object.entries(e.values)) {
      if (ep.side !== 'N' && sd !== ep.side) continue; // only the injured side's readings belong to this episode
      const key = `${e.test}|${sd}|${e.method}`;
      (by.get(key) || by.set(key, []).get(key)).push({ day: e.day, value: v, quality: e.quality ?? null, by: e.by || null });
    }
    for (const [key, list] of by) {
      const [test, sd, method] = key.split('|'), inside = list.filter(x => x.day >= window.start), earlier = list.filter(x => x.day < window.start);
      rows.push({ kind, test, name: testName(test), unit: testUnit(test), side: sd, method, source: METHOD_SOURCE[method] || 'member',
        inPeriod: inside, last: list[list.length - 1], previous: earlier[earlier.length - 1] || null, baseline: list[0], retested: inside.length > 0 });
    }
  };
  series('test'); series('strength');
  const movement = { tests: rows.filter(r => r.kind === 'test'), strength: rows.filter(r => r.kind === 'strength') };

  /* 5. Clinical status (as it stands when the report is made) */
  const cl = Object.entries(plan.clinicians || {}).map(([name, x]) => ({ name, role: x?.role || null, verified: x?.verified === true }));
  const crit = c ? c.phases.flatMap(p => p.criteria || []) : [];
  const docs = (S?.rehab?.imaging || []).filter(d => d && ms(d.at) && d.at <= asOf);
  const clinical = {
    paused: plan.paused && ms(plan.paused.at) && plan.paused.at <= asOf ? { day: date(plan.paused.at), reason: String(plan.paused.reason || ''), where: plan.paused.where || null } : null,
    holds: spans.filter(x => x.from < window.end && (x.to == null || x.to >= window.start)),
    restrictions: plan.restrictions ? { text: String(plan.restrictions.text || ''), by: plan.restrictions.by || null, day: ms(plan.restrictions.at) ? date(plan.restrictions.at) : null } : null,
    surgeonLed: !!c && isSurgeonLed(c, plan), needsReview: !!c && ep.open && (() => { try { return !!needsReview(c, plan); } catch { return false; } })(),
    approvalNeeded: !!plan.requireApproval, diagnosed: !!plan.diagnosed, confirmedBy: plan.confirmedBy || null,
    signOffs: Object.entries(plan.signOffs || {}).filter(([, v]) => v && ms(v.at) && v.at <= asOf).map(([k, v]) => ({ label: crit.find(x => x.type === 'clinician' && x.id === k)?.label || k, by: v.by || null, day: date(v.at) })),
    clinicians: cl, documents: ep.open && docs.length ? { count: docs.length, lastDay: date(Math.max(...docs.map(d => d.at))) } : null,
  };

  /* 6. Safety and decisions: the programme's own dated log for this period */
  const kindOf = t => (/^Programme paused|restarted the paused programme/.test(t) ? 'hold' : /Moved to phase|Stepped back to phase|phase/i.test(t) && /Moved|Stepped|set|changed/i.test(t) ? 'phase' : /Flare-up|flare-up|Worse the next morning/.test(t) ? 'flare' : /clinician|goniometer|Clinician/.test(t) ? 'clinician' : /Warning sign/.test(t) ? 'hold' : 'log');
  const decisions = { log: of(inP, 'note').map(e => ({ day: e.day, text: e.text, type: e.noteKind === 'safety' ? 'hold' : kindOf(e.text) })),
    phaseMoved: of(inP, 'note').some(e => /Moved to phase|Stepped back to phase/.test(e.text)), stayedBecause: planPart.criteria && !planPart.criteria.allMet ? planPart.criteria.outstanding.map(x => x.label) : [] };

  /* 7. Connected factors: counts only, no cause claimed */
  const inWin = t => ms(t) && t <= asOf && (d => d >= window.start && d < window.end)(date(t));
  const trainDays = new Set((S?.sessions || []).filter(x => x && !x.demo && !x.deleted && x.rehab !== true && inWin(x.at)).map(x => date(x.at)));
  const runs = [...(S?.runs || []).filter(r => r && !r.internal && !r.deleted && +r.distM > 0 && inWin(r.at)), ...(S?.run?.log || []).filter(r => r && +r.km > 0 && inWin(r.at))];
  const connected = { trainingDays: trainDays.size, runs: new Set(runs.map(r => date(r.at))).size, runHeld: !!c && ep.open && (() => { try { return !!runHeld(c, plan.phase, plan); } catch { return false; } })(), sessionsWhileHeld: whileHeld.length };

  /* 8. Next week: read from the plan as it stands; a report never sets any of this */
  const nextCheck = ep.open && ms(plan.lastReassessAt || plan.startedAt) ? date((plan.lastReassessAt || plan.startedAt) + 7 * 864e5) : null; // the app's weekly check-in interval (js/rehab-remind.js REASSESS_DAYS)
  const next = { goal: goalText, focus: phase ? { name: phase.name, goal: phase.goal } : null, nextCheck, checkDue: !!nextCheck && nextCheck <= asOfDay, open: ep.open, paused: !!clinical.paused, restrictions: clinical.restrictions?.text || null };

  return { episode: ep.episode, cond: plan.cond, condName: c?.name || null, area: c?.area || null, side: ep.side, known: !!c,
    started: ep.startDay, ended: ep.endDay, open: ep.open, startedInPeriod: ep.startDay >= window.start, endedInPeriod: ep.endDay != null && ep.endDay < window.end,
    discharged: !!plan.discharge, checkins: cks.length, sessionIds: done.map(e => e.sessionId), sessionDays: done.map(e => ({ id: e.sessionId, day: e.day })), refs: cur.refs.length, left: cur.left,
    // The pinned evidence: the period's own records, its schedule and any pause or instruction dated before it closed.
    // What the plan says today (phase, next check) is shown "as it stands" and is not part of this.
    evidence: hash(stable({ events: inP.map(({ day, ...e }) => e), schedule: s, holds: clinical.holds, restrictions: clinical.restrictions && clinical.restrictions.day && clinical.restrictions.day < window.end ? clinical.restrictions : null })),
    domains: { goal, symptoms, movement, plan: planPart, clinical, decisions, connected, next } };
}


/**
 * The protected record for one member and period. opts: { cadence: 'week' | 'month', zone, asOf, start?, member, tenant,
 * events? }. With no `start` it is the last closed period; a period still running comes back with status 'preview'.
 * Returns null when no programme was active at any time in it (so there is no rehab report and no reminder).
 * { schema, rules, member, tenant, cadence, zone, start, end, status, generatedAt, generatedBy, sourceRevision,
 *   episodes: [section], totals: { sessions, checkins, episodes }, weeks? }
 */
export function buildRehabPeriod(S, { cadence = 'week', zone, asOf = Date.now(), start = null, member = 'local', tenant = 'self', events = null } = {}) {
  const window = start ? windowAt(cadence, zone, start) : closedWindow(cadence, zone, asOf);
  const date = calendar(zone), today = date(asOf);
  if (window.start > today) return null; // a period that has not begun
  const eps = listEpisodesOverlapping(S, window, { asOf });
  if (!eps.length) return null;
  const evs = events || eventsFromState(S, { zone, member, tenant });
  const episodes = eps.map(ep => section(ep, S, window, asOf, evs, { tenant, member }));
  const shared = new Set(episodes.flatMap(e => e.sessionIds)); // a session that serves two episodes is counted once here
  const rec = { schema: SCHEMA, rules: RULES, member, tenant, cadence, zone, start: window.start, end: window.end,
    status: today >= window.end ? 'final' : 'preview', episodes, totals: { sessions: shared.size, checkins: episodes.reduce((a, e) => a + e.checkins, 0), episodes: episodes.length } };
  if (cadence === 'month') {
    rec.weeks = [...new Set(daysIn(window.start, window.end).map(mondayOf))].map(wk => {
      const wEnd = addDays(wk, 7), from = wk < window.start ? window.start : wk, to = wEnd > window.end ? window.end : wEnd;
      const ids = new Set(episodes.flatMap(e => e.sessionDays).filter(x => x.day >= from && x.day < to).map(x => x.id));
      return { start: wk, end: wEnd, from, to, spansMonths: wk < window.start || wEnd > window.end, sessions: ids.size, closed: today >= wEnd, begun: wk <= today, active: eps.some(x => x.startDay < to && (x.endDay == null || x.endDay >= from)) };
    });
  }
  rec.sourceRevision = hash(stable([cadence, zone, window.start, window.end, member, tenant, episodes.map(e => [e.episode, e.side, e.evidence])]));
  rec.generatedAt = asOf; rec.generatedBy = 'open'; // made on this phone when the app was opened; no background job is claimed
  return rec;
}

/* ---------- The monthly report's private chapter ---------- */
/**
 * Puts the chapter on a monthly report under `private.rehab`. It is never added to `features` or `lines`, which are
 * the parts js/brain-report.js saveReport copies and js/brain-today.js coachReport may send. Returns the same report.
 */
export function attachPrivateRehabChapter(report, chapter) {
  if (!report || typeof report !== 'object') return report;
  if (chapter) report.private = { ...(report.private || {}), rehab: chapter };
  return report;
}

/* ---------- The private index of reports made ---------- */
export const storeOf = S => (S.rehabReports ||= { v: 1, zone: null, records: {}, note: null });
const keyOf = r => `${r.member}|${r.cadence}|${r.start}`;
const compact = r => ({ sessions: r.totals.sessions, checkins: r.totals.checkins, episodes: r.totals.episodes });
/**
 * One logical report per member, cadence and period. Saving the same content again changes nothing (two opens at the
 * same moment, a retry). Content that changed because an entry arrived late or was corrected is a dated revision of
 * the same report: the earlier counts stay listed, nothing is rewritten in silence, and no second reminder is due.
 * Only a closed period is saved. Returns { key, created, revised, entry }.
 */
export function savePeriodRevision(store, record, { now = record?.generatedAt ?? Date.now(), caughtUp = false } = {}) {
  if (!store || !record || record.status !== 'final') return { key: null, created: false, revised: false, entry: null };
  store.records ||= {};
  const key = keyOf(record), had = store.records[key];
  if (had && had.sourceRevision === record.sourceRevision) return { key, created: false, revised: false, entry: had };
  if (had) {
    had.revisions.push({ at: now, sourceRevision: record.sourceRevision, ...compact(record), reason: 'late-or-corrected' });
    had.revisions = had.revisions.slice(-12);
    Object.assign(had, { sourceRevision: record.sourceRevision, revisedAt: now, counts: compact(record), episodes: record.episodes.map(e => e.episode) });
    return { key, created: false, revised: true, entry: had };
  }
  const entry = { schema: SCHEMA, rules: RULES, member: record.member, tenant: record.tenant, cadence: record.cadence, zone: record.zone, start: record.start, end: record.end, status: 'final',
    generatedAt: now, generatedBy: 'open', caughtUp: !!caughtUp, sourceRevision: record.sourceRevision, episodes: record.episodes.map(e => e.episode), counts: compact(record),
    revisions: [{ at: now, sourceRevision: record.sourceRevision, ...compact(record), reason: 'first' }] };
  store.records[key] = entry;
  for (const [cad, keep] of [['week', KEEP_WEEKS], ['month', KEEP_MONTHS]]) {
    const mine = Object.keys(store.records).filter(k => store.records[k].member === record.member && store.records[k].cadence === cad).sort((a, b) => (store.records[a].start < store.records[b].start ? -1 : 1));
    for (const k of mine.slice(0, Math.max(0, mine.length - keep))) delete store.records[k];
  }
  return { key, created: true, revised: false, entry };
}
/** This member's saved reports of one cadence, newest first. Another account's entries on the same phone are never listed. */
export const listRecords = (store, member, cadence) => Object.values(store?.records || {}).filter(r => r.member === member && r.cadence === cadence).sort((a, b) => (a.start < b.start ? 1 : -1));

/** The reporting zone: the one pinned when the first report was made, so travel does not move old week boundaries. */
export function reportZone(S, { device = deviceZone() } = {}) {
  const st = S?.rehabReports;
  if (st?.zone && zoneOk(st.zone)) return st.zone;
  return device && zoneOk(device) ? device : 'UTC';
}

/**
 * Called when the app opens (and after a sync). Makes every closed report that is due and not yet made: last week,
 * last month, and any missed while the app was closed (up to CATCH_UP_WEEKS and CATCH_UP_MONTHS back), oldest first.
 * It writes only the private index. Returns { made: [entry], revised: [entry], latestWeek, latestMonth }.
 * A catch-up makes several reports but is one piece of news: the caller shows one line and at most one reminder.
 */
export function reportTick(S, { now = Date.now(), zone = reportZone(S), member = 'local', tenant = 'self' } = {}) {
  const out = { made: [], revised: [], latestWeek: null, latestMonth: null };
  if (!plansOf(S).length) return out;
  const store = storeOf(S);
  if (!store.zone) store.zone = zone;
  const events = eventsFromState(S, { zone, member, tenant });
  const run = (cadence, back) => {
    let w = closedWindow(cadence, zone, now);
    const due = [];
    for (let i = 0; i < back; i++, w = previousWindow(w)) due.unshift(w);
    due.forEach((win, i) => {
      const latest = i === due.length - 1, key = `${member}|${cadence}|${win.start}`;
      if (!latest && store.records?.[key]) return; // an older report is only remade when it is opened
      const rec = buildRehabPeriod(S, { cadence, zone, asOf: now, start: win.start, member, tenant, events });
      if (!rec) return;
      const r = savePeriodRevision(store, rec, { now, caughtUp: !latest });
      if (r.created) out.made.push(r.entry); else if (r.revised) out.revised.push(r.entry);
      if (latest) out[cadence === 'week' ? 'latestWeek' : 'latestMonth'] = r.entry;
    });
  };
  run('week', CATCH_UP_WEEKS); run('month', CATCH_UP_MONTHS);
  return out;
}

/**
 * The one weekly reminder. Nothing is planned without the member's own opt-in, with notifications off, or with no
 * programme open (a member with no relevant episode gets no rehab reminder). `general` true means the app's existing
 * "your week is ready" reminder already goes out that Monday, so this one is not added on top.
 * Returns null or { key, at, title, body }: next Monday 09:00 in the reporting zone, a generic line, no health detail.
 */
export function weeklyReminder(S, { now = Date.now(), zone = reportZone(S), optIn = S?.prefs?.rehabReportNote === true, off = false, general = false } = {}) {
  if (!optIn || off || general) return null;
  const p = S?.rehab?.active;
  if (!p || (ms(p.startedAt) && p.startedAt > now)) return null;
  const open = openWindow('week', zone, now), at = zonedInstant(zone, open.end, 9, 0);
  return { key: `rehab-week:${open.start}`, at, title: 'Your weekly report is ready.', body: 'Open the app to read it.' };
}
/** True once per week key: the caller schedules only when this says so, so a second open never adds a second one. */
export function claimReminder(store, plan) {
  if (!store || !plan) return false;
  if (store.note?.key === plan.key && store.note?.at === plan.at) return false;
  store.note = { key: plan.key, at: plan.at };
  return true;
}

/**
 * The few rehab figures the general weekly review and the monthly feature card show, from the same read model:
 * { start, sessions, checkins, pain: { n, min, max } | null, episodes }, or null with no programme in the period.
 * `at` is any instant inside the wanted period (the general reports hand over their own week or month start).
 * A check-in is never counted as a session, and pain that was not recorded comes back as null, never 0.
 */
export function periodFigures(S, { cadence = 'week', at = null, start = null, asOf = Date.now(), zone = reportZone(S), member = 'local', tenant = 'self' } = {}) {
  try {
    const day = start || calendar(zone)(at ?? asOf), s = cadence === 'month' ? day.slice(0, 7) + '-01' : mondayOf(day);
    const rec = buildRehabPeriod(S, { cadence, zone, asOf, start: s, member, tenant });
    if (!rec) return null;
    const during = rec.episodes.flatMap(e => e.domains.symptoms.pain.during?.values || []);
    return { start: rec.start, status: rec.status, sessions: rec.totals.sessions, checkins: rec.totals.checkins, episodes: rec.totals.episodes,
      pain: during.length ? { n: during.length, min: Math.min(...during), max: Math.max(...during), mean: Math.round(during.reduce((a, b) => a + b, 0) / during.length * 10) / 10 } : null };
  } catch { return null; }
}
