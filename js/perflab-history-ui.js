// Performance Lab: "My results" inside the Athlete Combine (five-star build-out, 22 Dec 2026; docs/roadmap/perflab.md).
// A card on the Combine dashboard opens this view in the same screen: each test over time with its personal best, the
// change since the last test day said against the test's own noise, the athlete's same-day spread, when to re-test,
// recordings that were not read and why, left against right, a note of today's test conditions, and the export
// (CSV file, a text summary, the printed report). Logic: js/perflab-history.js, js/perflab-conditions.js,
// js/perflab-export.js. This file draws and handles taps; the only thing it saves is today's conditions note.
// No band, score or limiter is drawn here, so the Combine's under-16 rule is untouched.
import { overview, summaryLine, fmtValue, fmtDate, dayKey, changeText, trendPoints, legWord, sourceWord, CAMERA_LINE } from './perflab-history.js';
import { SAME_WAY, FIELDS, conditionsFor, setCondition, conditionsDiff, diffText, conditionsText } from './perflab-conditions.js';
import { csvRows, toCsv, csvName, summaryText, bestLine, reportHtml } from './perflab-export.js';

let H = null, opts = {};
const e = s => (H?.esc ? H.esc(s ?? '') : String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]));
const C = () => H.S.combine;
const root = () => H.$('#combineRoot');

/** Called once from the Combine (initCombine). opts: { redraw(): draw the Combine dashboard, print(): print its report }. */
export function mountPerfHistory(host, o = {}) {
  H = host; opts = o;
  root()?.addEventListener('click', onClick);
}

/** The card on the Combine dashboard. Shown before the first result too, as the empty state. */
export function entryHTML(c, now = Date.now()) {
  const o = overview(c, H?.S, now);
  return `<div class="card stack" id="phEntry"><span class="eyebrow">My results</span>
    <p class="small" style="margin:0">${e(summaryLine(o))}</p>
    <button class="ghost full" type="button" data-ph="open">${o.empty ? 'How to test the same way each time' : 'History, personal bests and export'}</button></div>`;
}
/** The table for the printed Combine report (js/combine/ui.js reportHTML). */
export const historyReportHTML = (c, now = Date.now()) => reportHtml(c, H?.S, now, e);

function trendSvg(t) {
  const pts = trendPoints(t.id, t.sessions); if (!pts.length) return '';
  const W = 280, Hh = 64, px = p => 10 + p.x * (W - 20), py = p => Hh - 10 - p.y * (Hh - 20);
  const first = t.sessions[0], last = t.sessions.at(-1);
  const label = `${t.name} over ${t.sessions.length} test days: ${fmtValue(t.id, first.v)} on ${fmtDate(first.at)}, ${fmtValue(t.id, last.v)} on ${fmtDate(last.at)}.${t.higher ? '' : ' Lower is better: the line rises as the result improves.'}`;
  return `<svg class="ph-trend" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${e(label)}" preserveAspectRatio="none">
    <polyline points="${pts.map(p => `${px(p).toFixed(1)},${py(p).toFixed(1)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    ${pts.map(p => `<circle cx="${px(p).toFixed(1)}" cy="${py(p).toFixed(1)}" r="3" fill="currentColor"/>`).join('')}</svg>${t.higher ? '' : '<p class="muted small ph-trendnote">Lower is better here, so the line rises when the result improves.</p>'}`;
}
const metaLine = (c, s) => [fmtDate(s.at), sourceWord(s.source), s.fps ? `${s.fps} fps` : '', conditionsText(conditionsFor(c, s.day))].filter(Boolean).join(' · ');
function attemptsLine(a) {
  if (!a?.notRead) return '';
  return `<p class="small ph-notread" style="margin:0"><b>${a.notRead} recording${a.notRead > 1 ? 's' : ''} not read.</b>${a.lastReason ? ` Last reason: ${e(a.lastReason)}` : ''}${a.hint ? ` <span class="ph-hint">Try this: ${e(a.hint)}</span>` : ''}</p>`;
}
function testCard(c, t) {
  const note = t.previous ? diffText(conditionsDiff(conditionsFor(c, t.previous.day), conditionsFor(c, t.latest.day))) : '';
  const best = !t.best ? '' : t.isBest ? `<span class="pill cam ph-best">${t.change?.call === 'within' ? 'Best so far' : 'Personal best'}</span>` : '';
  const bestText = !t.best || t.sessions.length < 2 ? '' : t.isBest ? bestLine(t) : `Personal best: ${fmtValue(t.id, t.best.v)} on ${fmtDate(t.best.at)}${t.best.source !== t.latest.source ? ` (${sourceWord(t.best.source)})` : ''}.`;
  const spread = t.id === 'slHop' ? '' : t.spread ? `On days you tested more than once, your readings differed by about ${fmtValue(t.id, t.spread.typical)} (from ${t.spread.days} day${t.spread.days > 1 ? 's' : ''}).`
    : 'Your same-day spread is not known yet: test twice on one day and the app will show how much your readings vary.';
  const rows = [...t.sessions].reverse().map(s => `<tr><td>${e(fmtDate(s.at))}</td><td>${e(fmtValue(t.id, s.v))}${s.L != null ? `<br><span class="muted">L ${e(s.L)} · R ${e(s.R)}</span>` : ''}</td><td>${s.n > 1 ? `${s.n} (${e(fmtValue(t.id, s.min))} to ${e(fmtValue(t.id, s.max))})` : '1'}</td><td>${e(conditionsText(conditionsFor(c, s.day)) || '–')}</td></tr>`).join('');
  return `<section class="card stack ph-test" data-test="${e(t.id)}" aria-labelledby="phT_${e(t.id)}">
    <div class="ph-top"><h3 class="ph-name" id="phT_${e(t.id)}">${e(t.name)}</h3><span class="ph-latest">${e(fmtValue(t.id, t.latest.v))}</span></div>
    <span class="muted small">${e(metaLine(c, t.latest))} ${best}</span>
    ${t.change ? `<p class="small ph-change" data-call="${e(t.change.call)}" style="margin:0">${e(changeText(t.id, t.change))}</p>` : '<p class="small ph-change" style="margin:0">Your first test day. The next one shows the change.</p>'}
    ${note ? `<p class="small ph-diff" style="margin:0">${e(note)}</p>` : ''}
    ${bestText ? `<p class="small" style="margin:0">${e(bestText)}</p>` : ''}
    ${trendSvg(t)}
    ${spread ? `<p class="muted small ph-spread" style="margin:0">${e(spread)}</p>` : ''}
    <p class="muted small ph-retest" data-state="${e(t.retest?.state || '')}" style="margin:0">${e(t.retest?.text || '')}</p>
    ${attemptsLine(t.attempts)}
    <details><summary class="small" style="cursor:pointer">All test days (${t.sessions.length})</summary>
      <div class="ph-scroll"><table class="rp ph-table"><thead><tr><th scope="col">Date</th><th scope="col">Result</th><th scope="col">Readings that day</th><th scope="col">Conditions</th></tr></thead><tbody>${rows}</tbody></table></div></details>
  </section>`;
}
function sidesCard(o) {
  if (!o.sides.length) return '';
  return `<section class="card stack" id="phSides" aria-labelledby="phSidesH"><h3 class="ph-name" id="phSidesH">Left against right</h3>
    ${o.sides.map(s => {
      const rows = [...s.rows].reverse().filter(r => r.gap != null);
      return `<div class="stack ph-side" data-side="${e(s.id)}"><b>${e(s.name)}</b>
        <p class="small" style="margin:0">${e(s.text)}</p>
        ${/* [J] "may be within noise": our reading of a lower side that swaps; said as a possibility, not a finding */ ''}${s.swapped ? '<p class="small" style="margin:0">The lower side was the other one last time, so the gap may be within test-to-test noise.</p>' : ''}
        ${s.target ? `<p class="muted small" style="margin:0">${e(s.target)}</p>` : ''}
        ${rows.length > 1 ? `<div class="ph-scroll"><table class="rp ph-table"><thead><tr><th scope="col">Date</th><th scope="col">Gap</th><th scope="col">Lower side</th></tr></thead><tbody>${rows.map(r => `<tr><td>${e(fmtDate(r.at))}</td><td>${e(r.gap)}%</td><td>${r.lower ? e(legWord(r.lower)) : r.L != null ? 'level' : 'not kept'}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>`;
    }).join('')}
    <p class="muted small" style="margin:0">Both legs are compared only when they were tested on the same day.</p></section>`;
}
function conditionsCard(c, now) {
  const day = dayKey(now), n = conditionsFor(c, day);
  return `<section class="card stack" id="phSame" aria-labelledby="phSameH"><h3 class="ph-name" id="phSameH">Test the same way each time</h3>
    <ul class="issues notes">${SAME_WAY.map(x => `<li>${e(x)}</li>`).join('')}</ul>
    <span class="eyebrow">Today's test note (optional)</span>
    ${Object.entries(FIELDS).map(([f, d]) => `<div class="fq"><span class="small" id="phc_${f}"><b>${e(d.label)}</b></span><div class="chips-wrap" role="group" aria-labelledby="phc_${f}">${d.options.map(([v, l]) => `<button type="button" class="mchip ${n[f] === v ? 'on' : ''}" data-phc="${f}" data-v="${v}" aria-pressed="${n[f] === v}">${e(l)}</button>`).join('')}</div></div>`).join('')}
    <p class="muted small" style="margin:0">The note is a label on today's results. It does not change a result or your programme.</p></section>`;
}
function pendingCard(o) {
  if (!o.pending.length) return '';
  return `<section class="card stack" id="phPending" aria-labelledby="phPendH"><h3 class="ph-name" id="phPendH">Not read yet</h3>
    ${o.pending.map(x => `<div class="stack" data-pending="${e(x.id)}"><b>${e(x.name)}</b>${attemptsLine(x.attempts)}</div>`).join('')}</section>`;
}

/** The whole view. Exported for tests. */
export function viewHTML(c, S, now = Date.now()) {
  const o = overview(c, S, now);
  return `<div class="stack ph" id="phView">
    <button class="ghost" type="button" data-ph="back" id="phBack">Back to the tests</button>
    <h2 class="display h2" id="phTitle" tabindex="-1" style="margin:0">My results</h2>
    ${o.empty ? `<div class="card stack" id="phEmpty"><b>No saved results yet</b><p class="muted small" style="margin:0">Do one test and it appears here with its date. From the second test day you see the change, your personal best and a trend line. Start with the jump: it takes 30 seconds.</p>
      <button class="cta" type="button" data-ph="back">Go to the tests</button></div>` : ''}
    ${o.tests.map(t => testCard(c, t)).join('')}
    ${sidesCard(o)}
    ${pendingCard(o)}
    ${conditionsCard(c, now)}
    ${o.empty ? '' : `<section class="card stack" id="phExport" aria-labelledby="phExpH"><h3 class="ph-name" id="phExpH">Share or keep a copy</h3>
      <p class="muted small" style="margin:0">Every saved reading with its date, for you or a coach. The file holds no name; it goes only where you send it.</p>
      <div class="btn-row"><button class="ghost" type="button" data-ph="csv">Save as a spreadsheet (CSV)</button><button class="ghost" type="button" data-ph="copy">Copy a summary</button></div>
      <button class="ghost" type="button" data-ph="print">Print or save the report (PDF)</button></section>`}
    <p class="muted small" style="margin:0">${e(CAMERA_LINE)} "No change yet" means the difference is inside what this test can tell apart on a phone, not that training has not worked.</p>
  </div>`;
}

function show(focus = true) {
  const r = root(); if (!r) return;
  r.innerHTML = viewHTML(C(), H.S, Date.now());
  const box = H.$('#combineResult'); if (box) { box.hidden = true; box.innerHTML = ''; }
  if (focus) { const h = H.$('#phTitle'); h?.focus?.({ preventScroll: true }); h?.scrollIntoView?.({ block: 'start' }); }
}
function onClick(ev) {
  const chip = ev.target.closest('[data-phc]');
  if (chip) {
    if (setCondition(C(), dayKey(Date.now()), chip.dataset.phc, chip.dataset.v)) H.persist();
    const f = chip.dataset.phc, v = chip.dataset.v; show(false);
    return root().querySelector(`[data-phc="${f}"][data-v="${v}"]`)?.focus?.({ preventScroll: true });
  }
  const t = ev.target.closest('[data-ph]'); if (!t) return;
  const act = t.dataset.ph, c = C(), now = Date.now();
  if (act === 'open') return show();
  if (act === 'back') { opts.redraw?.(); const b = root().querySelector('[data-ph="open"]'); b?.focus?.({ preventScroll: true }); b?.scrollIntoView?.({ block: 'center' }); return; }
  if (act === 'csv') {
    const rows = csvRows(c, H.S, now);
    Promise.resolve(H.saveFile?.(csvName(now), toCsv(rows), 'text/csv')).then(() => H.toast?.(`Saved ${rows.length - 1} row${rows.length === 2 ? '' : 's'}.`), () => H.toast?.('Couldn\'t save the file. Try again.'));
    return;
  }
  if (act === 'copy') {
    const text = summaryText(c, H.S, now, H.S.profile?.name || '');
    if (navigator.share) return void navigator.share({ title: 'My performance results', text }).catch(() => {});
    return void (navigator.clipboard?.writeText(text).then(() => H.toast?.('Copied. Paste it in a message.'), () => H.toast?.('Couldn\'t copy.')) ?? H.toast?.('Couldn\'t copy.'));
  }
  if (act === 'print') return opts.print?.();
}
