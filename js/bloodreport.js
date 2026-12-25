// A private report for ONE blood collection (QK one-phone brief §4, 22 Dec 2026). Pure: no DOM, no network, no clock.
//   collections(log)        the blood draws on file, newest first
//   reportModel(S, key)     everything the report says, as data: date, source, units as printed, the lab's own ranges,
//                           comparable history, direction, unresolved items, questions for a practitioner, ONE next step
//   reportHTML(model)       the same on the phone screen
//   reportPDF(model)        the same as a small-page PDF (A5, readable on a phone, prints on A4), made on the phone
//   sharePlan(model, …)     what a detailed share would contain, for the recipient preview. Nothing is ever sent here.
// Rules: only confirmed, live results (js/bloods.js usableLog). A result is compared with the range printed on the
// person's own report, never with a range invented here. "Direction" is up, down or about the same: it is never called
// better or worse. A test that is not on the report is not described at all, and the report says so. No score.
// The monthly summary is a different thing (js/lg-ui.js) and is not part of this file. Tests: tests/bloodreport.test.mjs.
import * as B from './bloods.js';
import { noteLine, NOTE_CAVEAT } from './bloods-notes.js'; // Longevity roadmap gap 1 (25 Dec 2026): only when the caller asks (switch bloodNotes)
import { bloodRecord } from './health-record.js';

const txt = (s, n = 200) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const longDay = d => { const [y, m, dd] = String(d).split('-').map(Number); return `${dd} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`; };
const keyOf = e => (e.draw ? `d:${e.draw}` : `day:${B.dayKey(e.at)}`);
const rangeText = (m, e) => (e.lo == null && e.hi == null ? null : `${e.lo != null ? B.show(m, e.unit, e.lo) : ''}${e.lo != null && e.hi != null ? ' to ' : e.hi != null ? 'up to ' : ' and above'}${e.hi != null ? B.show(m, e.unit, e.hi) : ''} ${e.unit}`);
const valText = (m, e, unit = e.unit) => `${e.q ? e.q + ' ' : ''}${unit === e.unit && e.value != null ? e.value : B.show(m, unit, e.si)} ${unit}`;

/** The blood draws on file, newest first. Older results without a draw are grouped by their day. */
export function collections(log = []) {
  const by = new Map();
  for (const e of B.usableLog(log).filter(B.validEntry)) { const k = keyOf(e); if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
  // Conflicted results are not usable, but their collection still has to be listed so the report can say what is open.
  for (const c of B.conflictsIn(log)) for (const e of c.entries) { const k = keyOf(e); if (!by.has(k)) by.set(k, []); }
  return [...by.entries()].map(([key, es]) => {
    const any = es[0] || B.conflictsIn(log).flatMap(c => c.entries).find(e => keyOf(e) === key);
    const at = es.length ? Math.min(...es.map(e => e.at)) : any.at;
    return { key, draw: any.draw || null, date: any.drawDate || B.dayKey(at), time: any.drawTime || '', at, n: es.length,
      specimen: txt(es.find(e => e.specimen)?.specimen || '', 40), source: es.every(e => e.via === 'report') && es.length ? 'report' : es.every(e => e.via !== 'report') ? 'typed' : 'mixed' };
  }).sort((a, b) => b.at - a.at || (a.key < b.key ? 1 : -1));
}

const SOURCE_WORDS = { report: 'A lab report you added and checked line by line', typed: 'Results you typed in from your report', mixed: 'A lab report you added, with some results typed in by you' };
/**
 * The report for one collection. key: from collections(); omitted → the newest.
 * @returns null when there is no such collection, else { key, head, rows, groups, unresolved, questions, next, history, counts, notes }
 */
export function reportModel(S, key, { now = Date.now(), notes = false } = {}) {
  const log = S?.longevity?.bloods || [], sex = S?.profile?.sex, cols = collections(log), col = key ? cols.find(c => c.key === key) : cols[0];
  if (!col) return null;
  const usable = B.usableLog(log).filter(B.validEntry), mine = usable.filter(e => keyOf(e) === col.key);
  const earlier = usable.filter(e => keyOf(e) !== col.key && e.at < col.at);
  const rows = mine.map(e => {
    const m = B.marker(e.id), a = B.assess(e, sex, B.resultContext(S)), hasLab = e.lo != null || e.hi != null;
    const prev = earlier.filter(x => x.id === e.id).sort((x, y) => y.at - x.at)[0] || null;
    // Comparable: the earlier value is shown in THIS result's unit; a result with a "<" or ">" sign has no direction.
    const comparable = !!prev && !e.q && !prev.q;
    const diff = comparable ? e.si - prev.si : null, dir = !comparable ? null : Math.abs(diff) <= Math.max(Math.abs(prev.si) * 0.02, 1e-9) ? 'same' : diff > 0 ? 'up' : 'down';
    return { id: e.id, name: m.name, group: m.group, value: valText(m, e), unit: e.unit, q: e.q || '', si: e.si,
      labRange: rangeText(m, e), where: hasLab ? B.whereIn(e.si, { lo: e.lo ?? null, hi: e.hi ?? null }) || 'within' : null,
      level: a.level === 'urgent' || a.level === 'review' ? a.level : hasLab ? a.level : 'no-range', levelText: a.level === 'urgent' || a.level === 'review' ? a.text : '',
      previous: prev ? { value: valText(m, prev, e.unit), date: B.dayKey(prev.at), sign: !!(prev.q || e.q) } : null, direction: dir, change: comparable ? changeOf(m, e, prev, dir) : null,
      source: e.via === 'report' ? 'Lab report' : 'Typed', printed: txt(e.src?.line || '', 160), corrected: !!e.corrects, at: e.at,
      ...(notes && noteLine(e.id) ? { about: noteLine(e.id) } : {}) }; // what the test measures: about the test, never about this value
  }).sort((a, b) => (rank(b.level) - rank(a.level)) || a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  const conflicts = B.conflictsIn(log).filter(c => c.entries.some(e => keyOf(e) === col.key)).map(c => ({ kind: 'conflict', id: c.id, name: B.marker(c.id).name, values: c.entries.map(e => valText(B.marker(c.id), e)),
    text: `${B.marker(c.id).name}: two different values are saved (${c.entries.map(e => valText(B.marker(c.id), e)).join(' and ')}). Neither is used until you choose the one on your report.` }));
  const noRange = rows.filter(r => r.level === 'no-range').map(r => ({ kind: 'no-range', id: r.id, name: r.name, text: `${r.name}: no lab range is saved, so it is not compared with anything. Add the range printed on your report.` }));
  const other = (S?.longevity?.otherRows || []).filter(o => o.date === col.date).map(o => ({ kind: 'other', text: txt(o.line, 160) }));
  const draft = S?.longevity?.importDraft?.collections?.some(c => c.date === col.date && c.rows.some(r => !r.ok)) ? [{ kind: 'draft', text: 'Some rows from a report for this date are still waiting to be checked. They are not in this report.' }] : [];
  const unresolved = [...conflicts, ...noRange, ...draft];
  const urgent = rows.filter(r => r.level === 'urgent'), review = rows.filter(r => r.level === 'review'), outside = rows.filter(r => r.where && r.where !== 'within' && r.level !== 'urgent' && r.level !== 'review');
  const within = rows.filter(r => r.where === 'within' && r.level !== 'urgent' && r.level !== 'review');
  const when = longDay(col.date);
  // Questions to take to a practitioner: built from the facts above only. They ask; they never answer.
  const qs = [];
  for (const r of [...urgent, ...review, ...outside]) qs.push(`My ${r.name} was ${r.value} on ${when}${r.labRange ? `, ${r.where === 'above' ? 'above' : r.where === 'below' ? 'below' : 'against'} the lab's range of ${r.labRange}` : ''}. What does this mean for me, and should it be repeated?`);
  for (const r of rows.filter(x => x.direction && x.direction !== 'same' && !qs.some(q => q.includes(`My ${x.name} `))).slice(0, 3)) qs.push(`My ${r.name} went ${r.direction} from ${r.previous.value} (${longDay(r.previous.date)}) to ${r.value}. Is that change meaningful?`);
  for (const c of conflicts) qs.push(`My report shows two values for ${c.name} (${c.values.join(' and ')}). Which one is right?`);
  for (const r of noRange.slice(0, 2)) qs.push(`Which range applies to my ${r.name} result?`);
  if (!qs.length) qs.push('Is there anything in these results you would like me to repeat or follow up?');
  // ONE next step, most pressing first.
  const next = urgent.length ? { id: 'urgent', label: 'Contact a doctor today', why: urgent[0].levelText }
    : conflicts.length ? { id: 'resolve-conflict', label: `Choose the right ${conflicts[0].name} value`, why: 'Two different values are saved for this sample, so neither is used.' }
    : review.length ? { id: 'see-doctor', label: "Book a doctor's appointment", why: review[0].levelText }
    : noRange.length ? { id: 'add-range', label: `Add the lab range for ${noRange.length} result${noRange.length === 1 ? '' : 's'}`, why: 'Without the range printed on your report these results are not compared with anything.' }
    : outside.length ? { id: 'ask-doctor', label: 'Take this report to your doctor', why: `${outside.length} result${outside.length === 1 ? ' is' : 's are'} outside your lab's range. The questions below are a start.` }
    : { id: 'keep', label: 'Keep this report with your records', why: 'Every result on it with a lab range is inside that range. Repeat the tests when your doctor advises.' };
  const groups = [...new Set(rows.map(r => r.group))].map(g => ({ group: g, rows: rows.filter(r => r.group === g) }));
  const hasHistory = rows.some(r => r.previous);
  return { key: col.key, head: { date: col.date, dateWords: when, time: col.time, specimen: col.specimen, source: SOURCE_WORDS[col.source], madeAt: now, member: txt(S?.profile?.name || '', 60) },
    rows, groups, unresolved, other, questions: qs.slice(0, 6), next,
    history: hasHistory ? `${rows.filter(r => r.previous).length} of ${rows.length} results have an earlier result to compare with.` : earlier.length ? 'None of these tests has an earlier result on file, so there is nothing to compare yet.' : 'This is your first report in the app, so there is nothing to compare it with yet.',
    counts: { total: rows.length, urgent: urgent.length, review: review.length, outside: outside.length, within: within.length, noRange: noRange.length, conflicts: conflicts.length },
    notes: [`This report covers ${rows.length} test${rows.length === 1 ? '' : 's'} from one blood sample. A test that is not listed was not on this report; nothing is said about it.`,
      'Ranges are the ones printed on your own lab report. A result with no printed range is not compared with anything.',
      'Up and down describe the number only. They do not say whether a change is good or bad.',
      'Made on your phone from results you confirmed. General information, not a diagnosis. Private to you unless you choose to share it.',
      ...(notes && rows.some(r => noteLine(r.id)) ? [`"What it measures": ${NOTE_CAVEAT}`] : [])] };
}
/** The size of the change since the earlier result, in this result's own unit. The number only: no judgement.
 *  A percentage result (HbA1c 6.3 % → 5.7 %) changes by percentage points, not by per cent. */
function changeOf(m, e, prev, dir) {
  const was = prev.unit === e.unit && prev.value != null ? +prev.value : parseFloat(B.show(m, e.unit, prev.si)), nowV = e.value != null ? +e.value : parseFloat(B.show(m, e.unit, e.si));
  if (!Number.isFinite(was) || !Number.isFinite(nowV)) return null;
  const diff = Math.round((nowV - was) * 1000) / 1000, size = Math.abs(diff), unit = e.unit === '%' ? `percentage point${size === 1 ? '' : 's'}` : e.unit;
  return { diff, from: was, to: nowV, unit: e.unit, since: B.dayKey(prev.at), text: dir === 'same' ? `About the same as on ${longDay(B.dayKey(prev.at))}` : `${diff < 0 ? 'Down' : 'Up'} ${size} ${unit} since ${longDay(B.dayKey(prev.at))}` };
}
/* ---------- The returning member's first screen (QK one-phone brief Edition 2, §4A; 22 Dec 2026) ----------
 * Three answers at a glance: what changed since the last visit, where each number came from, and one next step.
 * Built only from confirmed, usable results (the same list the report, trends and body view read), so a correction or
 * a deletion changes this at once. A test with no earlier result is listed as such; nothing is compared with a guess. */
const refOf = e => `${e.at}|${e.id}|${e.draw || ''}`;
const shortDay = d => { const [y, m, dd] = String(d).split('-').map(Number); return `${dd} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`; };
/**
 * @returns null with no results, else { key, date, first, prevDates, changes: [{ id, name, now: { text, date, ref }, before: { text, date, ref },
 *   direction, change, level }], noEarlier: [{ id, name, now }], next, review: [{ kind, text }], total, headline }
 */
export function sinceLast(S, { now = Date.now() } = {}) {
  const log = S?.longevity?.bloods || [], cols = collections(log); if (!cols.length) return null;
  const m = reportModel(S, cols[0].key, { now }); if (!m) return null;
  const usable = B.usableLog(log).filter(B.validEntry), mine = usable.filter(e => keyOf(e) === m.key), earlier = usable.filter(e => keyOf(e) !== m.key && e.at < cols[0].at);
  const point = (mk, e, unit) => ({ text: valText(mk, e, unit), date: B.dayKey(e.at), ref: refOf(e) });
  const changes = [], noEarlier = [];
  for (const r of m.rows) {
    const e = mine.find(x => x.id === r.id && x.at === r.at) || mine.find(x => x.id === r.id); if (!e) continue;
    const mk = B.marker(e.id), prev = earlier.filter(x => x.id === e.id).sort((x, y) => y.at - x.at)[0] || null;
    if (!prev) { noEarlier.push({ id: r.id, name: r.name, now: point(mk, e) }); continue; }
    changes.push({ id: r.id, name: r.name, now: point(mk, e), before: point(mk, prev, e.unit), direction: r.direction, level: r.level,
      change: r.change ? r.change.text.replace(/ since .*$/, '').replace(/ as on .*$/, '') : 'Printed with a < or > sign, so no direction is given' });
  }
  const prevDates = [...new Set(changes.map(c => c.before.date))].sort();
  const first = !changes.length;
  const moved = changes.filter(c => c.direction === 'up' || c.direction === 'down').length;
  return { key: m.key, date: m.head.date, first, prevDates, changes, noEarlier, next: m.next, review: m.unresolved, total: m.rows.length,
    headline: first ? (cols.length > 1 ? `Your results of ${longDay(m.head.date)}. None of these tests has an earlier result on file, so there is nothing to compare yet.` : `Your first report: ${longDay(m.head.date)}. There is nothing to compare it with yet.`)
      : `${prevDates.length === 1 ? shortDay(prevDates[0]) : 'Earlier results'} to ${shortDay(m.head.date)}: ${moved} of ${changes.length} result${changes.length === 1 ? '' : 's'} moved.` };
}
/** Where one number came from: the saved source details of a point (ref from sinceLast or pointsOf). null when it is no longer on file. */
export function sourceOf(S, ref) {
  const log = S?.longevity?.bloods || [], e = B.usableLog(log).find(x => refOf(x) === ref); if (!e) return null;
  const rec = bloodRecord(e, { S, log }), mk = B.marker(e.id), src = e.src || {};
  return { ref, id: e.id, name: mk.name, value: valText(mk, e), date: B.dayKey(e.at), dateWords: longDay(B.dayKey(e.at)), time: e.drawTime || '', specimen: e.specimen || '',
    how: rec.source.text, method: rec.method.text, printed: src.line || '', printedValue: src.raw || '', column: src.column || null, dateLine: src.dateLine || '', page: src.page ?? null,
    printedPrevious: src.printedPrevious || null, pickedBy: src.pickedBy || '', range: rangeText(mk, e), verification: rec.verification.text, quality: rec.quality.notes,
    corrections: rec.corrections.map(c => ({ text: `${c.q ? c.q + ' ' : ''}${c.value} ${c.unit}`, date: c.date, why: c.why === 'corrected' ? 'replaced by a correction' : 'not the value you chose', changedAt: c.changedAt })),
    documentKept: false };
}
/** Every dated value of one test, oldest first, each with the ref that opens its source. */
export function pointsOf(S, id) {
  const mk = B.marker(id); if (!mk) return [];
  return B.usableLog(S?.longevity?.bloods || []).filter(e => e.id === id && B.validEntry(e)).sort((a, b) => a.at - b.at).map(e => ({ ref: refOf(e), date: B.dayKey(e.at), text: valText(mk, e), unit: e.unit, value: e.value, si: e.si }));
}

/**
 * Delete one blood sample for good (Edition 2 §4A step 4). Every saved result of it, including values that were
 * corrected or not chosen, is replaced by a marker that holds no value, unit, range or printed line: only which test
 * and sample it was and when it was deleted. The marker is what stops an older copy of the app (another window, a
 * phone that was offline) from writing the results back. Lines kept as text for that sample go too.
 * The app cannot reach a PDF that was already downloaded or sent: it says so and never promises otherwise.
 * @returns {{ ok, removed: number, date }} `S` is changed in place.
 */
export function deleteCollection(S, key, { now = Date.now() } = {}) {
  const lg = S?.longevity, log = lg?.bloods || [], col = collections(log).find(c => c.key === key); if (!col) return { ok: false, removed: 0, date: '' };
  const hit = e => e && !e.erased && !e.demo && keyOf(e) === key;
  const imports = new Set(log.filter(hit).map(e => e.src?.report).filter(Boolean)), n = log.filter(e => hit(e) && B.isLive(e)).length;
  lg.bloods = log.map(e => (hit(e) ? { id: e.id, at: e.at, ...(e.draw ? { draw: e.draw } : {}), ...(e.drawDate ? { drawDate: e.drawDate } : {}), deletedAt: now, erased: true } : e));
  // Text lines of that sample: those saved by the same import for that date, and any with that date when nothing else is left on it.
  const dayLeft = collections(lg.bloods).some(c => c.date === col.date);
  if (lg.otherRows) lg.otherRows = lg.otherRows.filter(o => !((o.date || '') === col.date && (imports.has(o.import) || !dayLeft)));
  if (lg.reports) lg.reports = lg.reports.map(r => (r.draws?.includes(col.draw) ? { ...r, draws: r.draws.filter(d => d !== col.draw), deletedDraws: (r.deletedDraws || 0) + 1 } : r));
  // What the app worked out FROM that sample goes with it: the dated notes of plan changes it led to ("results from
  // 10 Dec") and their cards. The caller then recalculates the plan from the results that remain (onSaved).
  const bp = S.bloodPlan, ofDay = d => d != null && !dayLeft && B.dayKey(d) === col.date;
  if (bp) { if (bp.history) bp.history = bp.history.filter(h => !ofDay(h.day)); if (bp.cards) bp.cards = bp.cards.filter(c => !ofDay(c.day)); }
  (lg.deletions ||= []).push({ at: now, date: col.date, n }); lg.deletions = lg.deletions.slice(-50);
  return { ok: true, removed: n, date: col.date };
}
const rank = l => ({ urgent: 4, review: 3, outside: 2, 'no-range': 1 }[l] || 0);
const DIR = { up: 'up', down: 'down', same: 'about the same' };
const WHERE = { within: "inside your lab's range", above: "above your lab's range", below: "below your lab's range" };
/** One row as a plain sentence (screen reader text and the PDF use the same words). */
export const rowLine = r => `${r.name}: ${r.value}. ${r.labRange ? `Lab range ${r.labRange}, ${WHERE[r.where]}.` : 'No lab range saved.'}${r.previous ? ` Earlier: ${r.previous.value} on ${longDay(r.previous.date)}${r.direction ? `, ${DIR[r.direction]} since then` : ''}.` : ' No earlier result.'}`;

/* ---------------- on the phone ---------------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function reportHTML(m) {
  if (!m) return '';
  const row = r => `<li class="br-row br-${esc(r.level)}" data-br="${esc(r.id)}" aria-label="${esc(rowLine(r))}"><span class="br-top"><b>${esc(r.name)}</b><span class="data">${esc(r.value)}</span></span>
    <span class="small muted">${r.labRange ? `Lab range ${esc(r.labRange)} · ${esc(WHERE[r.where])}` : 'No lab range saved'}</span>
    <span class="small muted">${r.previous ? `Earlier ${esc(r.previous.value)} · ${esc(longDay(r.previous.date))}${r.direction ? ` · ${esc(DIR[r.direction])}` : ''}` : 'No earlier result'} · ${esc(r.source)}${r.corrected ? ' · corrected' : ''}</span>
    ${r.levelText ? `<span class="small br-flag">${esc(r.levelText)}</span>` : ''}${r.about ? `<span class="small muted" data-br-about>${esc(r.about)}</span>` : ''}</li>`;
  return `<article class="br" id="brReport" data-br-key="${esc(m.key)}">
    <header class="br-head"><span class="eyebrow">Blood report</span><h3 class="br-title">Sample taken ${esc(m.head.dateWords)}${m.head.time ? `, ${esc(m.head.time)}` : ''}</h3>
      <p class="small muted" style="margin:0">${esc(m.head.source)}${m.head.specimen ? ` · ${esc(m.head.specimen)}` : ''}</p></header>
    <section class="br-next" id="brNext" data-next="${esc(m.next.id)}"><span class="eyebrow">Your next step</span><b>${esc(m.next.label)}</b><p class="small" style="margin:0">${esc(m.next.why)}</p></section>
    <p class="small" id="brCounts" style="margin:0">${m.counts.total} result${m.counts.total === 1 ? '' : 's'}: ${m.counts.within} inside the lab's range, ${m.counts.outside + m.counts.review + m.counts.urgent} outside it, ${m.counts.noRange} with no range saved${m.counts.conflicts ? `, ${m.counts.conflicts} not settled` : ''}.</p>
    <p class="small muted" id="brHistory" style="margin:0">${esc(m.history)}</p>
    ${m.groups.map(g => `<section class="br-group"><h4 class="br-h">${esc(g.group)}</h4><ul class="br-list">${g.rows.map(row).join('')}</ul></section>`).join('')}
    ${m.unresolved.length ? `<section class="br-group" id="brOpen"><h4 class="br-h">Not settled yet</h4><ul class="br-plain">${m.unresolved.map(u => `<li class="small">${esc(u.text)}</li>`).join('')}</ul></section>` : ''}
    ${m.other.length ? `<section class="br-group" id="brOther"><h4 class="br-h">Other results</h4><p class="small muted" style="margin:0">Lines from your report the app keeps as text. It does not score or interpret them.</p><ul class="br-plain">${m.other.map(u => `<li class="small">${esc(u.text)}</li>`).join('')}</ul></section>` : ''}
    <section class="br-group" id="brAsk"><h4 class="br-h">Questions for your doctor</h4><ol class="br-plain">${m.questions.map(q => `<li class="small">${esc(q)}</li>`).join('')}</ol></section>
    <footer class="br-foot">${m.notes.map(n => `<p class="small muted" style="margin:0">${esc(n)}</p>`).join('')}</footer></article>`;
}

/* ---------------- as a PDF, written by hand so nothing is downloaded or uploaded to make it ---------------- */
// Helvetica widths (1/1000 em) for ASCII 32..126; anything else is counted as 556.
const W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
function widthOf(s, size, bold) { let w = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); w += c >= 32 && c <= 126 ? W[c - 32] : 556; } return (w * size / 1000) * (bold ? 1.06 : 1); }
export const textWidth = widthOf;
// Text a standard PDF font can draw (Latin-1). Common lab symbols are spelt out; other scripts cannot be drawn.
export const pdfSafe = s => String(s ?? '').replace(/[–—]/g, '-').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/⁹/g, '^9').replace(/⁶/g, '^6').replace(/¹²/g, '^12').replace(/₂/g, '2').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/µ|μ/g, '\u00b5').replace(/[^\u0020-\u007e\u00a0-\u00ff]/g, '?');
const pdfStr = s => '(' + pdfSafe(s).replace(/[\\()]/g, c => '\\' + c) + ')';
function wrap(text, size, bold, max) {
  const words = pdfSafe(text).split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (let w of words) {
    while (widthOf(w, size, bold) > max) { let i = w.length; while (i > 1 && widthOf(w.slice(0, i), size, bold) > max) i--; if (cur) { lines.push(cur); cur = ''; } lines.push(w.slice(0, i)); w = w.slice(i); }
    const t = cur ? cur + ' ' + w : w;
    if (widthOf(t, size, bold) <= max) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}
/**
 * The report as PDF bytes. Page: A5 portrait (420 x 595 pt), so a phone shows a whole page at a readable size.
 * A row is never split across pages. Every page carries the sample date and "page X of Y".
 * @returns {{ bytes: Uint8Array, pages: number, name: string }}
 */
export function reportPDF(m) {
  const PW = 419.53, PH = 595.28, MX = 32, TOP = PH - 44, BOTTOM = 46, MAXW = PW - 2 * MX;
  const pages = [[]]; let y = TOP;
  const page = () => pages[pages.length - 1];
  const need = h => { if (y - h < BOTTOM) { pages.push([]); y = TOP; } };
  // A block: lines of { text, size, bold, gray, indent }. Kept together on one page.
  const block = (parts, gapAfter = 6) => {
    // right: a value drawn at the right edge of the same line as its name when both fit; otherwise on the next line.
    const lines = parts.flatMap(p => { const ls = wrap(p.text, p.size, p.bold, MAXW - (p.indent || 0)).map(t => ({ ...p, text: t, right: null }));
      if (p.right) { const last = ls[ls.length - 1], rw = widthOf(pdfSafe(p.right), p.size, p.bold); if (widthOf(last.text, p.size, p.bold) + rw + 14 <= MAXW - (p.indent || 0)) last.right = p.right; else ls.push({ ...p, text: p.right, right: null, indent: (p.indent || 0) + 8 }); }
      return ls; });
    const h = lines.reduce((s, l) => s + l.size * 1.32, 0) + gapAfter; need(Math.min(h, TOP - BOTTOM));
    for (const l of lines) { if (y - l.size * 1.32 < BOTTOM) { pages.push([]); y = TOP; } y -= l.size * 1.32; page().push(`BT /${l.bold ? 'F2' : 'F1'} ${l.size} Tf ${l.gray ? '0.38 g' : '0 g'} 1 0 0 1 ${(MX + (l.indent || 0)).toFixed(2)} ${y.toFixed(2)} Tm ${pdfStr(l.text)} Tj ET`);
      if (l.right) page().push(`BT /${l.bold ? 'F2' : 'F1'} ${l.size} Tf 0 g 1 0 0 1 ${(PW - MX - widthOf(pdfSafe(l.right), l.size, l.bold)).toFixed(2)} ${y.toFixed(2)} Tm ${pdfStr(l.right)} Tj ET`); }
    y -= gapAfter;
  };
  const rule = () => { need(8); page().push(`0.8 G 0.5 w ${MX} ${(y).toFixed(2)} m ${(PW - MX).toFixed(2)} ${(y).toFixed(2)} l S`); y -= 8; };
  const h2 = t => block([{ text: t, size: 11.5, bold: true }], 4);
  block([{ text: 'Blood report', size: 17, bold: true }], 2);
  block([{ text: `Sample taken ${m.head.dateWords}${m.head.time ? ', ' + m.head.time : ''}`, size: 11.5, bold: true }, ...(m.head.member && pdfSafe(m.head.member).replace(/[? ]/g, '') ? [{ text: `For: ${m.head.member}`, size: 9.5 }] : []),
    { text: `Source: ${m.head.source}${m.head.specimen ? '. Sample type: ' + m.head.specimen : ''}`, size: 9.5, gray: true }, { text: `Made on ${longDay(B.dayKey(m.head.madeAt))}`, size: 9.5, gray: true }], 8);
  rule();
  block([{ text: `Next step: ${m.next.label}`, size: 11.5, bold: true }, { text: m.next.why, size: 9.5 }], 8);
  block([{ text: `${m.counts.total} result${m.counts.total === 1 ? '' : 's'}: ${m.counts.within} inside the lab's range, ${m.counts.outside + m.counts.review + m.counts.urgent} outside it, ${m.counts.noRange} with no range saved${m.counts.conflicts ? `, ${m.counts.conflicts} not settled` : ''}.`, size: 9.5 }, { text: m.history, size: 9.5, gray: true }], 8);
  for (const g of m.groups) {
    h2(g.group);
    for (const r of g.rows) block([{ text: r.name, right: r.value, size: 10.5, bold: true },
      { text: r.labRange ? `Lab range ${r.labRange}: ${WHERE[r.where]}` : 'No lab range saved', size: 9, indent: 8, gray: !r.where || r.where === 'within' },
      { text: `${r.previous ? `Earlier ${r.previous.value} on ${longDay(r.previous.date)}${r.direction ? ' (' + DIR[r.direction] + ')' : ''}` : 'No earlier result'}. ${r.source}${r.corrected ? ', corrected' : ''}.`, size: 9, indent: 8, gray: true },
      ...(r.levelText ? [{ text: r.levelText, size: 9, indent: 8, bold: true }] : []),
      ...(r.about ? [{ text: r.about, size: 8.5, indent: 8, gray: true }] : [])], 5);
    y -= 3;
  }
  if (m.unresolved.length) { h2('Not settled yet'); for (const u of m.unresolved) block([{ text: '- ' + u.text, size: 9.5, indent: 4 }], 3); y -= 3; }
  if (m.other.length) { h2('Other results (kept as text, not interpreted)'); for (const u of m.other) block([{ text: '- ' + u.text, size: 9, indent: 4 }], 3); y -= 3; }
  h2('Questions for your doctor'); m.questions.forEach((q, i) => block([{ text: `${i + 1}. ${q}`, size: 9.5, indent: 4 }], 3));
  y -= 4; rule(); for (const n of m.notes) block([{ text: n, size: 8.5, gray: true }], 2);
  // Header and footer on every page, now that the page count is known.
  const N = pages.length;
  pages.forEach((ops, i) => {
    ops.push(`BT /F1 8 Tf 0.38 g 1 0 0 1 ${MX} ${(PH - 26).toFixed(2)} Tm ${pdfStr(`Blood report · sample taken ${m.head.dateWords}`.replace('·', '-'))} Tj ET`);
    const pn = `Page ${i + 1} of ${N}`; ops.push(`BT /F1 8 Tf 0.38 g 1 0 0 1 ${(PW - MX - widthOf(pn, 8)).toFixed(2)} ${(PH - 26).toFixed(2)} Tm ${pdfStr(pn)} Tj ET`);
    ops.push(`BT /F1 7.5 Tf 0.38 g 1 0 0 1 ${MX} 24 Tm ${pdfStr('Private. Made on your phone from results you confirmed. General information, not a diagnosis.')} Tj ET`);
  });
  // Objects: 1 catalog, 2 pages, 3 Helvetica, 4 Helvetica-Bold, then a page and its content for each page.
  const objs = ['<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) >>', `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + 2 * i} 0 R`).join(' ')}] /Count ${N} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  pages.forEach((ops, i) => { const c = ops.join('\n'); objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + 2 * i} 0 R >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`); });
  let out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info << /Title ${pdfStr('Blood report ' + m.head.date)} /Producer (QK Wellness Lab, on this phone) >> >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return { bytes, pages: N, name: `blood-report-${m.head.date}.pdf` };
}

/**
 * A detailed share (with values) is a separate, explicit step. This only describes it for the recipient preview:
 * who it is for, and exactly which lines the file holds. It sends nothing and returns ok:false without both.
 */
export function sharePlan(m, { explicit = false, recipient = '' } = {}) {
  const who = txt(recipient, 60);
  if (!m) return { ok: false, why: 'no-report' };
  if (explicit !== true) return { ok: false, why: 'needs-explicit-action' };
  if (who.length < 2) return { ok: false, why: 'needs-recipient' };
  return { ok: true, sent: false, recipient: who, lines: m.rows.map(rowLine), includes: ['Your results with their units and lab ranges', 'Earlier results for the same tests', 'The questions for your doctor'],
    excludes: ['Other reports', 'DNA, mood, cycle, photos and video', 'Anything from your training or food logs'], file: `blood-report-${m.head.date}.pdf` };
}
/** A line for the share log: who and when, never the values. */
export const shareLogEntry = (m, plan, now = Date.now()) => ({ at: now, recipient: plan.recipient, collection: m.key, date: m.head.date, results: m.rows.length, how: 'file' });
