// A summary for a health professional, made only when the person asks for it. Pure functions: nothing is stored,
// sent or logged. It describes what the person entered, in plain figures, and nothing else:
//  • periods (an open period keeps no end date), cycle lengths, spotting days, counts for symptom categories that are
//    switched on, situations marked, and ovulation-test (LH) results only while that research logging is on;
//  • flow on period days and her answers to the two impact questions (bleeding in the way of her day; pain stopping
//    usual things), and the "worth talking to a doctor" points from doctorchecks.js with their figures (2026-11-29);
//  • NO estimates or predictions, no pattern findings, no wearable or temperature data, no fertility content.
// Days without an entry are unknown, never "none". Not a diagnosis and not clinically reviewed.
import { pregnantSpans } from './checkins.js';
import * as M from './model.js';
import { isDate, diffDays } from './dates.js';
import { doctorChecks, doctorChecksLines } from './doctorchecks.js';
import { scoreLines } from './symptom-score.js';
import { FLUIDS_QUESTION, HELP_NOW } from './pregnancy.js';

export const SUMMARY_MONTHS = [3, 6, 12, 24];

/** The date `months` calendar months before `t` (clamped to the last day of a shorter month). */
function monthsBefore(t, months) {
  const [y, m, d] = t.split('-').map(Number), total = y * 12 + (m - 1) - months, ny = Math.floor(total / 12), nm = total % 12 + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

export function clinicianSummary(s, { today, months = 12 } = {}) {
  if (!M.hasConsent(s)) throw new M.CycleError('NO_CONSENT');
  if (!isDate(today) || !SUMMARY_MONTHS.includes(months)) throw new M.CycleError('INVALID_INPUT');
  const from = monthsBefore(today, months), inWindow = d => d >= from && d <= today;
  const periods = [...s.periods].filter(p => inWindow(p.start)).sort((a, b) => a.start.localeCompare(b.start))
    .map(p => ({ start: p.start, end: p.end ?? null, days: p.end ? diffDays(p.start, p.end) + 1 : null }));
  // A gap that contains a pregnancy is listed, but it is not a cycle, so it is left out of the figures (fixed after ec0c0f4).
  const spans = pregnantSpans(s), crosses = c => spans.some(p => c.start < p.to && c.nextStart > p.from);
  const cycles = M.cycles(s).filter(c => inWindow(c.start)).map(c => crosses(c)
    ? { start: c.start, nextStart: c.nextStart, length: c.length, usable: false, reason: 'This gap includes a pregnancy, so it is not a cycle.' }
    : { start: c.start, nextStart: c.nextStart, length: c.length, usable: c.usable, reason: c.reason });
  const used = cycles.filter(c => c.usable).map(c => c.length), closed = periods.filter(p => p.days).map(p => p.days);
  const days = Object.entries(s.days).filter(([d]) => inWindow(d));
  const symptoms = Object.entries(M.CATEGORIES).filter(([k]) => M.categoryOn(s, k)).map(([k, c]) => {
    const vals = days.map(([, d]) => d[k]).filter(v => v != null);
    return { category: k, label: c.label, daysLogged: vals.length, counts: c.options.map(([value, label]) => ({ value, label, days: vals.filter(v => v === value).length })).filter(x => x.days) };
  });
  const count = (field, value) => days.filter(([, d]) => d[field] === value).length;
  const flowDays = days.filter(([, d]) => d.flow).length;
  const flow = { daysLogged: flowDays, counts: Object.entries(M.FLOW).map(([value, label]) => ({ value, label, days: count('flow', value) })).filter(x => x.days),
    inTheWay: { yes: count('flowImpact', 'yes'), no: count('flowImpact', 'no') } };
  const painImpact = M.categoryOn(s, 'pain') ? { yes: count('painImpact', 'yes'), no: count('painImpact', 'no') } : null;
  // "Can you keep drinks down?" (25 Dec 2026, Twin brief 06): her own answers, with the days she said No, so the
  // summary never files the one urgent sign under ordinary nausea counts.
  const keepFluids = M.categoryOn(s, 'nausea') ? { yes: count('keepFluids', 'yes'), no: count('keepFluids', 'no'), noDates: days.filter(([, d]) => d.keepFluids === 'no').map(([d]) => d).sort() } : null;
  const dc = doctorChecks(s, today);
  const marked = k => [...(s.situationLog || [])].reverse().find(e => e.key === k && e.on)?.at?.slice(0, 10) || null;
  return {
    generatedOn: today, from, to: today, months,
    periods, cycles,
    cycleStats: used.length ? { count: used.length, shortest: Math.min(...used), longest: Math.max(...used) } : null,
    periodStats: closed.length ? { count: closed.length, shortest: Math.min(...closed), longest: Math.max(...closed) } : null,
    spottingDays: days.filter(([, d]) => d.bleeding === 'spotting').length,
    flow, painImpact, keepFluids,
    doctorChecks: { applicable: dc.applicable, why: dc.why, from: dc.lookback.from, to: dc.lookback.to, checks: dc.checks.map(c => ({ id: c.id, seen: c.seen })) },
    symptoms, symptomCheck: scoreLines(s, from, today),
    situations: Object.keys(s.situation || {}).filter(k => s.situation[k] && M.SITUATIONS[k]).map(k => ({ key: k, label: M.SITUATIONS[k].label, marked: marked(k) })),
    lhTests: s.consent.lhTests ? days.filter(([, d]) => d.lh).map(([date, d]) => ({ date, result: d.lh, label: M.LH_RESULTS[d.lh] })).sort((a, b) => a.date.localeCompare(b.date)) : null,
  };
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Plain text for printing or saving. */
export function summaryText(x) {
  const L = [
    'Cycle summary for a health professional',
    `Made on ${x.generatedOn}, on request, from your own entries in Shred by QK. Covers ${x.from} to ${x.to}.`,
    'This is not a diagnosis and contains no predictions. It has not been reviewed by a clinician. Days without an entry are unknown, not "none".',
    '',
    `Periods logged (${x.periods.length})`,
    ...(x.periods.length ? x.periods.map(p => `  ${p.start}${p.end ? ` to ${p.end} (${plural(p.days, 'day')})` : ', end not logged yet'}`) : ['  No periods logged in this time.']),
    ...(x.periodStats ? [`  Logged period length: shortest ${plural(x.periodStats.shortest, 'day')}, longest ${plural(x.periodStats.longest, 'day')} (${x.periodStats.count} with an end date).`] : []),
    '',
    'Cycle lengths (from one logged start to the next)',
    ...(x.cycles.length ? x.cycles.map(c => `  ${c.start}: ${plural(c.length, 'day')}${c.usable ? '' : `, not used in the figures: ${c.reason}`}`) : ['  A cycle length needs two logged starts.']),
    ...(x.cycleStats ? [`  Usable cycles: ${x.cycleStats.count}. Shortest ${plural(x.cycleStats.shortest, 'day')}, longest ${plural(x.cycleStats.longest, 'day')}.`] : []),
    '',
    `Spotting: logged on ${plural(x.spottingDays, 'day')}.`,
    x.flow.daysLogged ? `Flow: logged on ${plural(x.flow.daysLogged, 'day')}: ${x.flow.counts.map(v => `${v.label.toLowerCase()} ${v.days}`).join(', ')}.` : 'Flow: not logged in this time.',
    ...(x.flow.inTheWay.yes + x.flow.inTheWay.no ? [`"${M.IMPACT_QUESTIONS.flowImpact}" Yes on ${plural(x.flow.inTheWay.yes, 'day')}, no on ${plural(x.flow.inTheWay.no, 'day')}.`] : []),
    ...(x.painImpact && x.painImpact.yes + x.painImpact.no ? [`"${M.IMPACT_QUESTIONS.painImpact}" Yes on ${plural(x.painImpact.yes, 'day')}, no on ${plural(x.painImpact.no, 'day')}.`] : []),
  ];
  if (x.keepFluids && x.keepFluids.yes + x.keepFluids.no) L.push(`"${FLUIDS_QUESTION}" No on ${plural(x.keepFluids.no, 'day')}${x.keepFluids.noDates.length ? ` (${x.keepFluids.noDates.join(', ')})` : ''}, yes on ${plural(x.keepFluids.yes, 'day')}.`,
    ...(x.keepFluids.no ? [`  Not being able to keep fluids down is an urgent warning sign. If it is happening now, do not wait for an appointment. ${HELP_NOW}`] : []));
  L.push('', `Points worth raising, from the logs of ${x.doctorChecks.from} to ${x.doctorChecks.to} (figures set against published limits; not a diagnosis)`,
    ...(!x.doctorChecks.applicable ? [`  Not checked. ${x.doctorChecks.why || ''}`.trimEnd()] : x.doctorChecks.checks.length ? doctorChecksLines(x.doctorChecks) : ['  None of the checks were met in these logs. That does not rule anything out.']));
  if (x.symptoms.length) L.push('', 'Symptoms (only the categories switched on; counts are days with that entry)',
    ...x.symptoms.map(c => `  ${c.label}: ${plural(c.daysLogged, 'day')} logged${c.counts.length ? `: ${c.counts.map(v => `${v.label.toLowerCase()} ${v.days}`).join(', ')}` : ''}`));
  if (x.symptomCheck?.length) L.push(...x.symptomCheck);
  if (x.situations.length) L.push('', 'Situations marked', ...x.situations.map(v => `  ${v.label}${v.marked ? ` (marked ${v.marked})` : ''}`));
  if (x.lhTests) L.push('', 'Ovulation test (LH) results, as recorded (not interpreted)',
    ...(x.lhTests.length ? x.lhTests.map(r => `  ${r.date}: ${r.label}`) : ['  None recorded in this time.']));
  return L.join('\n');
}
