// "Test this plan" (Implementation Brief 03 §06, A2). Pure: no screen, no network, no writes.
//
// One question only: would these sessions have fitted the weeks the member actually had? Each planned session in up to
// eight recent weeks is counted once as
//   fits       there is enough information, and it all says the time was there
//   conflicts  something known rules it out (a known conflict wins even when other information is missing)
//   unknown    not enough information. Missing information is never treated as "no time".
// and, kept apart, excluded: a day inside a pause or a hold. No reason is shown for those.
// It does not predict results, effort, injury or how likely anyone is to keep going, and gives no percentage chance.
//
// Evidence, in the member's own local dates (the same for both plans being compared):
//   recorded (from the phone)   a logged session and when it ran; a day the member said they had only N minutes;
//                               a session the member moved; a pause or a hold
//   declared (said today)       recurring free times, protected commitments, nights at work, travel dates, a weekly limit.
//                               Always labelled "said today", never mixed up with what was recorded.
// A missed session, an empty evening or no logs prove nothing. A logged session proves only the time it ran.
import * as OPP from '../opportunity.js';

export const WEEKS_MAX = 8;
export const MIN_COVERAGE = 0.5; // [J] under half the sessions judged either way: say so, declare nothing
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const mins = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? Math.min(1440, +m[1] * 60 + +m[2]) : null; };
const part = m => (m == null ? '' : m < 12 * 60 ? ' mornings' : m < 17 * 60 ? ' afternoons' : ' evenings');
const minutesFor = (plan, wd) => { const m = plan?.minutes; return typeof m === 'number' ? m : m && typeof m === 'object' ? +m[wd] || null : null; };
const timeFor = (plan, wd) => mins(plan?.times?.[wd] ?? plan?.time);
/** Windows on one weekday as [from, to) minutes; a window that runs past midnight is split over the two days. */
function onDay(list, wd) {
  const out = [];
  for (const w of list || []) {
    const a = mins(w.from), b = mins(w.to); if (a == null || b == null || !Number.isInteger(w.wd)) continue;
    if (b > a) { if (w.wd === wd) out.push([a, b, w.label || '']); }
    else { if (w.wd === wd) out.push([a, 1440, w.label || '']); if ((w.wd + 1) % 7 === wd && b > 0) out.push([0, b, w.label || '']); }
  }
  return out;
}
const overlaps = (a, b, x, y) => a < y && x < b, covers = (a, b, x, y) => a <= x && y <= b;

/** The Mondays of the `n` full weeks before the week of `now`, oldest first. */
export function recentWeeks(now = Date.now(), n = WEEKS_MAX) {
  const t = OPP.todayKey(now), back = (OPP.weekdayOf(t) + 6) % 7, thisMon = OPP.keyAdd(t, -back);
  return Array.from({ length: Math.min(n, WEEKS_MAX) }, (_, i) => OPP.keyAdd(thisMon, -7 * (n - i)));
}
/** What the phone recorded on each date of those weeks. Read only. */
export function evidenceFrom(S, weeks, now = Date.now()) {
  const ev = {}, start = OPP.planStartKey?.(S) ?? null;
  const by = {};
  for (const s of S?.sessions || []) { if (!s || s.demo || s.deleted || !Number.isFinite(s.at)) continue; (by[OPP.todayKey(s.at)] ||= []).push(s.at); }
  for (const w of weeks) for (let i = 0; i < 7; i++) {
    const k = OPP.keyAdd(w, i), e = {};
    if (by[k]) { const a = Math.min(...by[k]), b = Math.max(...by[k]), d = new Date(a); e.session = { from: d.getHours() * 60 + d.getMinutes(), mins: Math.round((b - a) / 6e4) }; }
    const ex = OPP.exceptionOn(S, k); if (ex?.kind === 'time' && ex.mins) e.cap = ex.mins;
    const day = OPP.range(S, k, k, now)[0];
    if (day?.status === 'deferred') e.moved = true;
    if (OPP.pauseOn(S, k) || day?.status === 'held' || day?.status === 'void') e.excluded = true;
    if (start && k < start) e.before = true;
    if (Object.keys(e).length) ev[k] = e;
  }
  return ev;
}

/**
 * Judge one plan against the weeks. plan: { days:[weekday 0–6], minutes: n | {weekday:n}, time:'HH:MM', times:{weekday:'HH:MM'} }.
 * evidence: { 'YYYY-MM-DD': { session:{from,mins}, cap, moved, excluded } }.  declared: { free:[{wd,from,to}],
 * busy:[{wd,from,to,label}], travel:[{from:'YYYY-MM-DD',to}], limit:n }.  Returns counts, per-weekday counts and one row a session.
 */
export function judge(plan, weeks, evidence = {}, declared = {}) {
  const rows = [], byDay = {}, days = [...new Set((plan?.days || []).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
  const limit = Number.isInteger(declared?.limit) && declared.limit > 0 ? declared.limit : null;
  for (const w of weeks) {
    let n = 0;
    for (let i = 0; i < 7; i++) {
      const k = OPP.keyAdd(w, i), wd = OPP.weekdayOf(k); if (!days.includes(wd)) continue;
      n++;
      const need = minutesFor(plan, wd), at = timeFor(plan, wd), e = evidence[k] || {}, end = at != null && need ? at + need : null;
      let status = 'unknown', why = 'No time information for that day', basis = null;
      const busy = at != null && end != null ? onDay(declared.busy, wd).find(([a, b]) => overlaps(a, b, at, end)) : null;
      const away = (declared.travel || []).some(t => t.from <= k && k <= (t.to || t.from));
      if (e.excluded) { status = 'excluded'; why = 'A pause or a hold'; }
      else if (limit && n > limit) { status = 'conflicts'; why = `More than the ${limit} sessions a week you set`; basis = 'declared'; }
      else if (e.cap && need && e.cap < need) { status = 'conflicts'; why = `You said you had about ${e.cap} minutes that day`; basis = 'recorded'; }
      else if (e.moved) { status = 'conflicts'; why = 'You moved the session that day'; basis = 'recorded'; }
      else if (away) { status = 'conflicts'; why = 'You said you were travelling'; basis = 'declared'; }
      else if (busy) { status = 'conflicts'; why = busy[2] ? `Overlaps ${busy[2]}` : 'Overlaps a time you protected'; basis = 'declared'; }
      else if (need && e.session && e.session.mins >= need && (at == null || (e.session.from <= at + 15 && e.session.from + e.session.mins >= end - 15))) { status = 'fits'; why = 'A session of that length was recorded then'; basis = 'recorded'; }
      else if (at != null && end != null && onDay(declared.free, wd).some(([a, b]) => covers(a, b, at, end))) { status = 'fits'; why = 'Inside a time you said is free'; basis = 'declared'; }
      else if (at == null && !e.session) why = 'The plan has no time of day and nothing was recorded';
      rows.push({ date: k, wd, status, why, basis });
      const d = (byDay[wd] ||= { fits: 0, conflicts: 0, unknown: 0, excluded: 0 }); d[status]++;
    }
  }
  const c = s => rows.filter(r => r.status === s).length, total = rows.length, excluded = c('excluded'), fits = c('fits'), conflicts = c('conflicts'), unknown = c('unknown');
  const judged = total - excluded, worst = Object.entries(byDay).sort((a, b) => b[1].conflicts - a[1].conflicts)[0];
  return { total, fits, conflicts, unknown, excluded, judged, coverage: judged ? (fits + conflicts) / judged : null, byDay, rows,
    sessionsPerWeek: days.length, minutesPerWeek: days.reduce((s, d) => s + (minutesFor(plan, d) || 0), 0),
    main: worst && worst[1].conflicts > 0 ? `${NAMES[+worst[0]]}${part(timeFor(plan, +worst[0]))}` : null, mainDay: worst && worst[1].conflicts > 0 ? +worst[0] : null,
    declaredUsed: rows.some(r => r.basis === 'declared'), recordedUsed: rows.some(r => r.basis === 'recorded') };
}

/**
 * One permitted alternative: the same number of sessions and the same minutes, with the weekday that conflicted most
 * moved to another day. `moves` lists the moves the existing plan editor allows ([{ from, to }]); with none given, any
 * rest day may be tried. Returns { plan, from, to } or null. It never drops a session to look better.
 */
export function alternative(plan, weeks, evidence, declared, moves = null) {
  const base = judge(plan, weeks, evidence, declared); if (base.mainDay == null) return null;
  const from = base.mainDay, taken = new Set(plan.days);
  const targets = (moves ? moves.filter(m => m.from === from).map(m => m.to) : [0, 1, 2, 3, 4, 5, 6]).filter(d => !taken.has(d));
  let best = null;
  for (const to of targets) {
    const days = plan.days.filter(d => d !== from).concat(to).sort((a, b) => a - b);
    const minutes = plan.minutes && typeof plan.minutes === 'object' ? Object.fromEntries(Object.entries(plan.minutes).map(([d, m]) => [+d === from ? to : d, m])) : plan.minutes;
    const times = plan.times ? Object.fromEntries(Object.entries(plan.times).map(([d, t]) => [+d === from ? to : d, t])) : undefined;
    const p = { ...plan, days, minutes, ...(times ? { times } : {}) }, j = judge(p, weeks, evidence, declared);
    if (!best || j.conflicts < best.j.conflicts || (j.conflicts === best.j.conflicts && j.fits > best.j.fits)) best = { plan: p, from, to, j };
  }
  return best ? { plan: best.plan, from, to: best.to } : null;
}

const s = n => (n === 1 ? '' : 's');
/** "Of 12 planned sessions, 7 fit your recorded times, 3 conflicted and 2 had no time information." */
export function line(j, { preview = false } = {}) {
  if (!j.total) return 'There are no sessions to test.';
  const src = j.declaredUsed && !j.recordedUsed ? 'the times you gave today' : j.declaredUsed ? 'your recorded times and the times you gave today' : 'your recorded times';
  const ex = j.excluded ? ` ${j.excluded} fell in a pause and ${j.excluded === 1 ? 'is' : 'are'} left out.` : '';
  return `Of ${j.total} planned session${s(j.total)}${preview ? ' next week' : ''}, ${j.fits} fit ${src}, ${j.conflicts} conflicted and ${j.unknown} had no time information.${ex}${j.main ? ` ${j.main} were the main issue.` : ''}`;
}
/**
 * The whole test. Read only. opts: { plan, declared, weeks (override), evidence (override), moves, now, locked }.
 * Returns { mode, a, b, alt, lines, verdict, checked, notChecked, canApply }.
 *   mode  'history' (recent weeks) | 'preview' (no history: next week against what was said today) | 'none' (nothing to go on)
 */
export function run(S, opts = {}) {
  const now = opts.now ?? Date.now(), plan = opts.plan || S?.plan || {}, declared = opts.declared || S?.club?.windows || {};
  let weeks = opts.weeks || recentWeeks(now), evidence = opts.evidence || evidenceFrom(S, weeks, now), mode = 'history';
  const hasDeclared = !!((declared.free || []).length || (declared.busy || []).length || (declared.travel || []).length || declared.limit);
  // Keep only weeks we know something about; with none, look ahead one week using only what was said today.
  if (!opts.weeks) { const known = weeks.filter(w => Array.from({ length: 7 }, (_, i) => OPP.keyAdd(w, i)).some(k => evidence[k] && !evidence[k].before)); weeks = known; }
  if (!weeks.length) {
    if (!hasDeclared) return { mode: 'none', a: null, b: null, alt: null, verdict: 'none', lines: ['There is no history yet and no times have been given, so there is nothing to test against. Add the times you are usually free to see next week.'], checked: [], notChecked: ['Recorded sessions', 'Times you are free'], canApply: false };
    mode = 'preview'; const t = OPP.todayKey(now); weeks = [OPP.keyAdd(t, 7 - ((OPP.weekdayOf(t) + 6) % 7))]; evidence = {};
  }
  const a = judge(plan, weeks, evidence, declared), alt = alternative(plan, weeks, evidence, declared, opts.moves || null), b = alt ? judge(alt.plan, weeks, evidence, declared) : null;
  const lines = [`This plan. ${line(a, { preview: mode === 'preview' })}`];
  let verdict = 'one';
  if (b) {
    lines.push(`${NAMES[alt.from]} moved to ${NAMES[alt.to]}. ${line(b, { preview: mode === 'preview' })}`);
    const same = a.sessionsPerWeek === b.sessionsPerWeek && a.minutesPerWeek === b.minutesPerWeek;
    if (!same) lines.push('The two are not the same amount of training, so they are not ranked.');
    if (a.coverage == null || b.coverage == null || a.coverage < MIN_COVERAGE || b.coverage < MIN_COVERAGE) { verdict = 'unsure'; lines.push('Too much is unknown to say which fits better.'); }
    else if (!same) verdict = 'unranked';
    else if (b.conflicts < a.conflicts) { verdict = 'alt'; lines.push(`Moving ${NAMES[alt.from]} to ${NAMES[alt.to]} had ${a.conflicts - b.conflicts} fewer conflict${s(a.conflicts - b.conflicts)}. Same sessions, same length.`); }
    else { verdict = 'plan'; lines.push('Moving that day did not fit better.'); }
  } else if (a.coverage != null && a.coverage < MIN_COVERAGE) { verdict = 'unsure'; lines.push('Most of these sessions have no time information, so this is not a full picture.'); }
  if (mode === 'preview') lines.push('This uses only the times you gave today, not your history.');
  const checked = [a.recordedUsed || mode === 'history' ? 'Sessions you recorded, and when' : null, 'Days you said time was short', 'Sessions you moved', (declared.free || []).length ? 'Times you said are free (said today)' : null,
    (declared.busy || []).length ? 'Times you protected (said today)' : null, (declared.travel || []).length ? 'Travel dates (said today)' : null, declared.limit ? 'Your weekly limit (said today)' : null].filter(Boolean);
  const notChecked = ['Your calendar (never read)', 'Where you were (never read)', (declared.free || []).length ? null : 'Times you are usually free', (declared.busy || []).length ? null : 'Protected commitments'].filter(Boolean);
  return { mode, a, b, alt, verdict, lines, checked, notChecked, weeks: weeks.length, canApply: verdict === 'alt' && !opts.locked, locked: !!opts.locked };
}
/** What was actually recorded in those weeks, each day judged against the plan in force that day (never the new plan). */
export function actual(S, weeks, now = Date.now()) {
  if (!weeks.length) return null;
  const s = OPP.summary(S, weeks[0], OPP.keyAdd(weeks.at(-1), 6), now);
  return { due: s.due, done: s.completed, partial: s.partial, unknown: s.unknown, held: s.held, line: `In those weeks: ${s.completed} of ${s.due} planned sessions were recorded as done${s.unknown ? `, ${s.unknown} have no record` : ''}.` };
}
