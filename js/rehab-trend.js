// Pain and function over time, as dated points (five-star build-out, rehab, 22 Dec 2026).
//
// Before this file: the programme drew "Pain during exercise" with the points numbered 1 to 12 (no dates), the printed
// report gave the last 7 pain numbers on one line with no dates, the CSV left out "pain after the session", and the
// daily-activity and overall ratings showed first and latest only. A member could not see WHEN it hurt, and a physio
// could not line a flare-up up with a date.
//
// This file turns the records the programme already keeps into dated rows with their units and scales. It gives NO
// verdict: no "better", "worse", "improving", no colour, no arrow that judges. Reading the trend is for the member and
// their clinician. The only reference shown is the pain limit the programme already uses, labelled as that.
// Scales and their wording are the ones on the screens where the numbers are entered (js/app.js openCheckin,
// openReassess, openRating; js/outcomes.js OUTCOME_MEASURES; js/assess.js GROC). No new number.
// Pure: no DOM, no storage, no clock. Tested by tests/rehab-trend.test.mjs.
import { COND, checkinDays } from './rehab.js';
import { OUTCOME_MEASURES } from './outcomes.js';
import { GROC } from './assess.js';

/** Local calendar date, ISO: the day the person lived it, not UTC. */
export const isoDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);

export const SCALES = Object.freeze({
  pain: { unit: '/10', scale: '0 to 10. 0 = no pain, 10 = worst imaginable.' },
  psfs: { unit: '/10', scale: '0 to 10. 0 = can\'t do it, 10 = as well as before. Average of the person\'s own activities.' },
  sane: { unit: '%', scale: '0 to 100% of normal, the person\'s own rating.' },
  groc: { unit: '', scale: 'The person\'s own answer, compared with the start of the programme.' },
});

/**
 * One row per session day, oldest first: the worst pain during exercise that day, the worst pain after, and the
 * next-morning answer when given (js/rehab.js checkinDays, so three check-ins in a day are one row). An entry with no
 * pain number is left out; it is never shown as 0.
 */
export function painPoints(plan) {
  const ok = (plan?.checkins || []).filter(k => k && !k.deleted && Number.isFinite(k.at) && num(k.during) != null).map(k => ({ ...k, during: +k.during }));
  return checkinDays(ok).map(d => ({ at: d.at, date: isoDay(d.at), during: d.during, after: num(d.after), nextMorning: num(d.nextMorning) }));
}

/** Function ratings, oldest first: daily activities (PSFS), overall % of normal (SANE), compared with the start (GROC),
 *  and any questionnaire total the person or a clinician entered. */
export function functionPoints(plan) {
  const out = [];
  for (const x of plan?.psfs || []) if (x && Number.isFinite(x.at) && num(x.score) != null) out.push({ at: x.at, date: isoDay(x.at), measure: 'psfs', name: 'Daily activities', value: +x.score, text: `${+x.score}/10`, by: 'patient' });
  for (const x of plan?.sane || []) if (x && Number.isFinite(x.at) && num(x.value) != null) out.push({ at: x.at, date: isoDay(x.at), measure: 'sane', name: 'Overall, % of normal', value: +x.value, text: `${+x.value}%`, by: 'patient' });
  for (const x of plan?.groc || []) if (x && Number.isFinite(x.at) && num(x.value) != null) out.push({ at: x.at, date: isoDay(x.at), measure: 'groc', name: 'Compared with the start', value: +x.value, text: (GROC.find(([v]) => v === +x.value) || [, String(x.value)])[1], by: 'patient' });
  for (const x of plan?.outcomes || []) { const m = x && OUTCOME_MEASURES[x.id]; if (m && Number.isFinite(x.at) && num(x.value) != null) out.push({ at: x.at, date: isoDay(x.at), measure: x.id, name: m.name, value: +x.value, text: `${+x.value} (scale ${m.min} to ${m.max}; a ${m.better === 'higher' ? 'higher' : 'lower'} score is the better direction)`, by: x.method === 'clinician' ? 'clinician mode' : 'patient' }); }
  return out.sort((a, b) => a.at - b.at);
}

/** The pain limit the programme uses, for the reference line. Null when the programme is unknown. */
export const painLimitOf = plan => (plan ? plan.painLimit ?? COND[plan.cond]?.painLimit ?? null : null);

/**
 * What the screen and the record show. `limit` rows of each, newest first (all rows with limit = Infinity).
 * { pain: { rows, total, first, latest }, func: { rows, total }, painLimit, empty }
 */
export function trendView(plan, { limit = 14 } = {}) {
  const pain = painPoints(plan), func = functionPoints(plan);
  return {
    pain: { rows: [...pain].reverse().slice(0, limit), total: pain.length, first: pain[0] || null, latest: pain[pain.length - 1] || null },
    func: { rows: [...func].reverse().slice(0, limit), total: func.length },
    painLimit: painLimitOf(plan), empty: !pain.length && !func.length,
  };
}

/** Chart input: values with short date labels, oldest first, last `n` points. key: 'during' | 'after' | 'nextMorning'. */
export function painSeries(plan, key = 'during', n = 12, fmt = isoDay) {
  const pts = painPoints(plan).filter(p => p[key] != null).slice(-n);
  return { values: pts.map(p => p[key]), labels: pts.map(p => fmt(p.at)) };
}

const dash = v => (v == null ? '–' : String(v));
/** Plain-text block for the report a member sends to their physio. Empty string when there is nothing to show. */
export function trendText(plan, { limit = 28 } = {}) {
  const v = trendView(plan, { limit }), L = [];
  if (v.pain.total) {
    L.push(`Pain by session day (${SCALES.pain.scale} Programme pain limit during exercise: ${dash(v.painLimit)}/10.)`);
    L.push('date · during · after · next morning');
    for (const r of [...v.pain.rows].reverse()) L.push(`${r.date} · ${r.during} · ${dash(r.after)} · ${dash(r.nextMorning)}`);
    if (v.pain.total > v.pain.rows.length) L.push(`(latest ${v.pain.rows.length} of ${v.pain.total} session days; the data export has all of them)`);
  }
  if (v.func.total) {
    if (L.length) L.push('');
    L.push('Function ratings by date:');
    for (const r of [...v.func.rows].reverse()) L.push(`${r.date} · ${r.name}: ${r.text}${r.by === 'clinician mode' ? ' · entered in clinician mode' : ''}`);
  }
  return L.join('\n');
}

const cell = v => { const s = String(v ?? ''), formula = typeof v === 'string' && /^[=+\-@\t\r]/.test(s); return formula || /[",\n\r]/.test(s) ? `"${(formula ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
/** Every dated point as CSV (date, measure, value, unit, entered by), oldest first. Dates are local calendar days. */
export function trendCsv(plan) {
  const rows = [];
  for (const p of painPoints(plan)) {
    rows.push([p.date, 'pain during exercise', p.during, '0-10', 'patient']);
    if (p.after != null) rows.push([p.date, 'pain after the session', p.after, '0-10', 'patient']);
    if (p.nextMorning != null) rows.push([p.date, 'pain or stiffness the next morning', p.nextMorning, '0-10', 'patient']);
  }
  for (const f of functionPoints(plan)) rows.push([f.date, f.name, f.value, f.measure === 'psfs' ? '0-10' : f.measure === 'sane' ? '% of normal' : f.measure === 'groc' ? '-3 to +3' : `${OUTCOME_MEASURES[f.measure].min}-${OUTCOME_MEASURES[f.measure].max}`, f.by]);
  rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return [['date', 'measure', 'value', 'scale', 'entered by'], ...rows].map(r => r.map(cell).join(',')).join('\n');
}
