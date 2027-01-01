// The Sleep screen (#sleep): add a night in a few taps, the week in plain words, 14 nights with gaps left as gaps,
// device and typed figures side by side when they disagree, and heart readings by day. Logic: js/sleep-core.js.
// Five-star build-out, Sleep and wearables, 22 Dec 2026. Browser test: tests/sleep-ui.cjs.
// Saves only S.sleepLog (typed nights and choices). Sends nothing; reads Health data already on the phone.
import * as C from './sleep-core.js';
import * as I from './sleep-insight.js'; // 23 Dec 2026: one takeaway, sleep owed against her own usual, the short-night offer
import { localDay, addDay } from './daily-inputs.js';
import { ageNow } from './aigate.js';
import { testOpen } from './ux-fold.js';
import { SETTINGS } from './brain-rules.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
let ctx = null, pick = null, msg = '', earlier = false;

/** Today's decision says bed a little earlier: the same words as on Home (js/brain-rules.js SETTINGS), once, on this page too. */
/** What this page last drew: read by the Twin's check (js/twin-supervise.js), so a page that forgets the line is noticed. */
export const sleepShown = () => ({ earlier: !!document.getElementById('slEarly') });
export const sleepEarlier = () => { try { return !!ctx?.bedEarlier?.(); } catch { return false; } };
export function initSleep(c) {
  ctx = c;
  const root = $('#sleepRoot'); if (!root || root.dataset.wired) return; root.dataset.wired = '1';
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('toggle', e => { if (e.target.id === 'slEarlier') earlier = e.target.open; }, true);
  root.addEventListener('change', e => { if (e.target.id === 'slDay') { pick = e.target.value; msg = ''; renderSleep(); } });
}

const SRC = { recorded: 'Device', reported: 'Typed', corrected: 'Corrected by you' };
const dayName = (r, today) => (r.day === today ? 'Last night' : r.day === addDay(today, -1) ? 'The night before' : `Night to ${C.fmtDay(r.day)}`);
const times = r => (r.bedMin != null ? `${C.fmtClock(r.bedMin)} to ${C.fmtClock(r.wakeMin)}` : '');

/** 14 bars, one per night; a night with no record is an empty dashed slot, never a bar. Decorative: the list says the same. */
function bars(rows, refH = C.RULES.adultH) { // refH: 7 for adults, the CDC band's lower end under 18 (js/health.js sleepNeed)
  const W = 322, H = 86, n = rows.length, bw = W / n, top = Math.max(9, ...rows.map(r => r.h || 0));
  const y = h => H - 14 - h / top * (H - 20);
  const cols = rows.map((r, i) => { const x = i * bw + 3, w = bw - 6;
    return r.h == null ? `<rect class="sl-gap" x="${x.toFixed(1)}" y="${y(top * .5).toFixed(1)}" width="${w.toFixed(1)}" height="${(H - 14 - y(top * .5)).toFixed(1)}" rx="3"/>`
      : `<rect class="sl-bar ${r.src}" x="${x.toFixed(1)}" y="${y(r.h).toFixed(1)}" width="${w.toFixed(1)}" height="${(H - 14 - y(r.h)).toFixed(1)}" rx="3"/>`; }).join('');
  const ticks = rows.map((r, i) => (i % 2 === (n - 1) % 2 ? `<text class="sl-tick" x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 2}" text-anchor="middle">${+r.day.slice(8)}</text>` : '')).join('');
  return `<svg class="sl-chart" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><line class="sl-ref" x1="0" x2="${W}" y1="${y(refH).toFixed(1)}" y2="${y(refH).toFixed(1)}"/>${cols}${ticks}</svg>`;
}
/** A line of dots for a heart series; days with no reading leave a break in the line. */
function spark(s) {
  const W = 322, H = 44, vals = s.rows.filter(r => r.value != null).map(r => r.value), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const x = i => 4 + i * (W - 8) / (s.rows.length - 1), y = v => H - 6 - (v - lo) / span * (H - 12);
  let d = '', pen = false;
  s.rows.forEach((r, i) => { if (r.value == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.value).toFixed(1)}`; pen = true; });
  const dots = s.rows.map((r, i) => (r.value == null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(r.value).toFixed(1)}" r="2"/>`)).join('');
  return `<svg class="sl-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><path d="${d}"/>${dots}</svg>`;
}

// Last night is in and nobody asked to change a night: the form waits behind its name (27 Dec 2026).
const entry = (S, rows, today) => { const f = formHTML(S, rows, today), has = rows.find(r => r.day === today)?.h != null; return has && !pick && !msg && !testOpen() ? `<details class="card fold" id="slEntryFold"><summary><b>Add or change a night</b></summary>${f}</details>` : f; };
function formHTML(S, rows, today) {
  const day = rows.some(r => r.day === pick) ? pick : today, row = rows.find(r => r.day === day), mine = S.sleepLog?.nights?.[day];
  // Fastest path: the times of the last night typed here are filled in, so a usual night is one tap on Save.
  const last = Object.entries(S.sleepLog?.nights || {}).filter(([, v]) => v?.bed && v?.wake).sort((a, b) => b[1].at - a[1].at)[0]?.[1];
  // Correcting a device night starts from what the device recorded.
  const dev0 = !mine && row?.recordedH != null, devT = dev0 && row.timesFrom === 'device';
  const bed = mine?.bed || (devT ? C.fmtClock(row.bedMin) : !mine && !dev0 && last?.bed) || '', wake = mine?.wake || (devT ? C.fmtClock(row.wakeMin) : !mine && !dev0 && last?.wake) || '';
  const span = bed && wake ? C.spanHours(C.parseClock(bed), C.parseClock(wake)) : null, r2 = v => Math.round(v * 100) / 100;
  const hours = mine?.sleepH ?? (dev0 ? r2(Math.min(row.recordedH, span ?? row.recordedH)) : span != null ? r2(span) : '');
  const opts = [...rows].reverse().map(r => `<option value="${r.day}"${r.day === day ? ' selected' : ''}>${esc(r.day === today ? `Last night (woke ${C.fmtDay(r.day)})` : `Woke ${C.fmtDay(r.day)}`)}${r.h == null ? ' · no record' : ''}</option>`).join('');
  const dev = row?.recordedH != null ? `<p class="muted small" id="slDevNote" style="margin:0">Your device recorded ${esc(C.fmtDur(row.recordedH))} for this night${row.source ? ` (${esc(row.source)})` : ''}. If you save a different figure, yours is used for this day. The two are never added together.</p>` : '';
  const pre = !mine && !dev0 && last && bed ? '<p class="muted small" id="slPrefill" style="margin:0">Filled in from the last night you typed. Change what differs.</p>' : '';
  return `<div class="card stack" id="slEntry">
    <div><span class="eyebrow">Add or change a night</span></div>
    <label class="field">Which night<select id="slDay">${opts}</select></label>
    <div class="sl-times"><label class="field">Bed time<input id="slBed" type="time" value="${esc(bed)}"></label><label class="field">Wake time<input id="slWake" type="time" value="${esc(wake)}"></label></div>
    <label class="field">Hours asleep<input id="slHours" type="number" inputmode="decimal" min="0" max="16" step="0.25" value="${esc(hours)}" placeholder="e.g. 7.5"></label>
    <p class="muted small" id="slHoursNote" style="margin:0">Times fill in the hours. Lower the hours if you lay awake. Or type the hours on their own.</p>
    ${pre}${dev}
    <p class="small" id="slMsg" role="status" style="margin:0">${esc(msg)}</p>
    <button type="button" class="cta" id="slSave">Save this night</button>
  </div>`;
}

/** Last recorded night's stages as one bar (27 Dec 2026). The device's estimate, shown as it is: no score, no advice. */
function stagesHTML(rows, today) {
  const r = rows.find(x => x.day === today && x.stages); if (!r) return '';
  const parts = [['deep', 'Deep'], ['rem', 'REM'], ['light', 'Light']].filter(([k]) => r.stages[k] > 0), sum = parts.reduce((a, [k]) => a + r.stages[k], 0);
  return `<div class="card stack" id="slStages"><div><span class="eyebrow">Sleep stages</span></div>
    <div class="sl-stages" aria-hidden="true">${parts.map(([k]) => `<i class="${k}" style="flex:${(r.stages[k] / sum).toFixed(3)}"></i>`).join('')}</div>
    <div class="sl-stage-key">${parts.map(([k, name]) => `<span><i class="${k}" aria-hidden="true"></i>${name} <b>${esc(C.fmtDur(r.stages[k] / 60))}</b></span>`).join('')}</div>
    <p class="muted small" style="margin:0">Estimated by your device.</p></div>`;
}

function weekHTML(S, now) {
  const w = C.weekSummary(S, { now }), adult = C.ageLine(w.usual, ageNow(S.profile, now), S.profile?.ageBand === 'under18'), long = C.persistentLine(S, { now });
  const take = I.takeaway(w), owedLine = I.owedLine(w.rows, w.usual);
  return `<div class="card stack" id="slWeek"><div><span class="eyebrow">Last 7 nights</span><b class="sl-head" id="slHeadline">${esc(w.headline)}</b></div>
    ${take ? `<p class="sl-take" id="slTake" data-take="${take.id}">${esc(take.line)}</p>` : ''}
    ${adult ? `<p class="small" id="slAdult" style="margin:0">${esc(adult)}</p>` : ''}
    ${long ? `<p class="small sl-note" id="slLong" style="margin:0">${esc(long)}</p>` : ''}
    <details${testOpen() ? ' open' : ''}><summary class="small">More about this week</summary><ul class="small sl-lines" id="slLines">${[...w.lines.slice(0, 2), ...(owedLine ? [owedLine] : []), ...w.lines.slice(2)].map(l => `<li>${esc(l)}</li>`).join('')}</ul><p class="muted small" style="margin:8px 0 0">Hours only. This is separate from your weekly Recovery number, which comes from your full morning check-ins.</p>
    <p class="muted small" id="slWhyDiffer" style="margin:6px 0 0">${esc(I.WHY_DIFFER)}</p></details></div>`;
}

/** Last night short for her: an offer, never a change. The choice and its Undo live on Home's check-in card. */
function shortHTML(S, now) {
  const n = I.shortNight(S, { now }); if (!n.short) return '';
  return `<div class="card stack" id="slShort"><p class="small" id="slShortLine" style="margin:0">${esc(n.line)}</p>
    <button type="button" class="ghost" data-go="today" id="slShortGo">Go to this morning's check-in</button>
    <p class="muted small" style="margin:0">Your plan stays as written unless you choose the easier session there.</p></div>`;
}

function listHTML(rows, today, refH = C.RULES.adultH) {
  const items = [...rows].reverse().map(r => { // 27 Dec 2026: the last three nights show, the rest under "Earlier nights"
    const figure = r.h != null ? `<b>${esc(C.fmtDur(r.h))}</b>` : `<span class="muted">${r.today ? 'Not in yet' : 'No record'}</span>`;
    const sub = [r.h != null ? SRC[r.src] + (r.src !== 'reported' && r.source ? ` · ${r.source}` : '') : '', times(r), r.napMin ? `nap ${r.napMin} min, not added` : ''].filter(Boolean).join(' · ');
    const both = r.disagree ? `<div class="sl-both" data-slboth="${r.day}"><span class="small">Device ${esc(C.fmtDur(r.recordedH))} · you typed ${esc(C.fmtDur(r.reportedH))}. Using ${r.src === 'corrected' ? 'yours' : 'the device\'s'}.</span>
      <button type="button" class="ghost sl-btn" data-sluse="${r.src === 'corrected' ? 'device' : 'mine'}" data-day="${r.day}">${r.src === 'corrected' ? 'Use the device\'s' : 'Use mine'}</button></div>` : '';
    const act = r.h == null ? `<button type="button" class="ghost sl-btn" data-sladd="${r.day}">Add</button>` : r.typedHere ? `<button type="button" class="ghost sl-btn" data-sledit="${r.day}">Change</button>` : `<button type="button" class="ghost sl-btn" data-sledit="${r.day}">${r.src === 'recorded' ? 'Correct' : 'Change'}</button>`;
    return `<li class="sl-row${r.h == null ? ' none' : ''}" data-slday="${r.day}" data-src="${r.src || ''}"><div class="sl-main"><span class="sl-date">${esc(dayName(r, today))}</span>${figure}${sub ? `<span class="muted small">${esc(sub)}</span>` : ''}</div>${act}${both}
      ${r.typedHere ? `<button type="button" class="linkbtn sl-del" data-sldel="${r.day}">Remove what I typed</button>` : ''}</li>`;
  });
  return `<div class="card stack" id="slNights"><div><span class="eyebrow">Last ${rows.length} nights</span></div>${bars(rows, refH)}
    <p class="muted small" style="margin:0">Line: ${refH} hours. Empty: no record.</p>
    <div id="slList"><ul class="sl-list">${items.slice(0, 3).join('')}</ul><details id="slEarlier"${earlier || testOpen() ? ' open' : ''}><summary>Earlier nights</summary><ul class="sl-list">${items.slice(3).join('')}</ul></details></div></div>`;
}

function heartHTML(S, now) {
  const t = C.heartTrend(S, { now });
  if (!t.any) return `<div class="card stack" id="slHeart"><div><span class="eyebrow">Heart readings</span></div>
    <p class="small" id="slHeartEmpty" style="margin:0">No resting heart rate or HRV on this phone yet. A watch, ring or band that writes to Apple Health or Health Connect fills this in; so does a one-minute morning reading with the phone's camera.</p>
    <div class="btn-row"><button type="button" class="ghost" data-go="progress" data-slhealth>Connect a device</button><button type="button" class="ghost" data-go="vitals">Take a camera reading</button></div></div>`;
  const block = (s, id) => (s ? `<div class="stack sl-series" id="${id}" style="gap:6px"><b>${esc(s.name)}</b>${s.n >= 2 ? spark(s) : ''}<p class="small" style="margin:0">${esc(C.heartLine(s))}</p></div>` : '');
  return `<div class="card stack" id="slHeart"><div><span class="eyebrow">Heart readings · last ${C.RULES.heartDays} days</span></div>
    ${block(t.rhr, 'slRhr')}${block(t.hrv, 'slHrv')}${block(t.camera, 'slCam')}
    <p class="muted small" style="margin:0">Worked out by your device or the camera, not measured by this app. Each line uses one source only. Compare them with your own earlier readings, not with another person's. What Today does with them is unchanged and explained on Home.</p></div>`;
}

const aboutHTML = () => `<details class="card" id="slAbout"><summary data-srcs>Where these numbers come from</summary><div class="stack" style="margin-top:14px">
  <p class="small" style="margin:0">One figure per night. A night your watch, ring or phone recorded is used as it is. Hours you type are used for a night with no recording, or in place of the recording when you correct it here or on the morning card. Recorded and typed hours are never added.</p>
  <p class="small" style="margin:0">A night you type here counts wherever the app shows your sleep hours, including the average on Home and the sleep line beside Recovery. It does not change the Recovery number.</p>
  <ul class="small sl-lines">${[...C.SOURCES, ...I.SOURCES].map(s => `<li>${esc(s)}</li>`).join('')}</ul>
  <p class="small" style="margin:0">Bed and wake times, this list and the heart readings stay on this phone. This screen sends nothing. It cannot tell you why you slept as you did, and it is not a medical check.</p></div></details>`;

export function renderSleep() {
  const root = $('#sleepRoot'); if (!root || !ctx) return;
  const S = ctx.S, now = Date.now(), today = localDay(now), rows = C.nights(S, { now });
  const none = !rows.some(r => r.h != null);
  root.innerHTML = (none ? `<div class="card stack" id="slEmpty"><b>No nights yet</b><p class="small" style="margin:0">Add last night below: bed time, wake time, Save. Or connect a watch, ring or band under Me and your nights arrive by themselves.</p></div>` : '')
    + (sleepEarlier() ? `<p class="small" id="slEarly" style="margin:0">${esc(SETTINGS.recovery['sleep-early'].text)}</p>` : '')
    + (none ? '' : shortHTML(S, now) + stagesHTML(rows, today) + weekHTML(S, now)) + heartHTML(S, now) + entry(S, rows, today) + (none ? '' : listHTML(rows, today, C.refHours(ageNow(S.profile, now), S.profile?.ageBand === 'under18'))) + aboutHTML();
}

function onInput(e) {
  if (e.target.id !== 'slBed' && e.target.id !== 'slWake') return;
  const b = C.parseClock($('#slBed').value), w = C.parseClock($('#slWake').value);
  if (b != null && w != null) { const h = C.spanHours(b, w); if (h != null) $('#slHours').value = Math.round(h * 100) / 100; }
}
function done(text) { ctx.persist(); msg = text; renderSleep(); }
function onClick(e) {
  const S = ctx.S, t = e.target.closest('button'); if (!t) return;
  if (t.id === 'slSave') {
    const day = $('#slDay').value, r = C.saveNight(S, day, { bed: $('#slBed').value, wake: $('#slWake').value, hours: $('#slHours').value });
    if (!r.ok) { msg = r.error; const m = $('#slMsg'); /* 28 Dec 2026: a refusal is easy to see */ m.textContent = `Not saved. ${msg}`; m.style.color = 'var(--warn)'; m.style.fontWeight = '600'; return; }
    pick = day; done(`Saved: ${C.fmtDur(r.h)}.${r.corrected ? ' Your figure is used for this night in place of the device\'s.' : ''}`);
    return;
  }
  const go = t.dataset.sladd || t.dataset.sledit;
  if (go) { pick = go; msg = ''; renderSleep(); $('#slEntry')?.scrollIntoView({ block: 'start' }); $('#slBed')?.focus({ preventScroll: true }); return; }
  if (t.dataset.sluse) { if (C.chooseFigure(S, t.dataset.day, t.dataset.sluse)) done(t.dataset.sluse === 'mine' ? 'Using your figure for that night.' : 'Using the device\'s figure for that night.'); return; }
  if (t.dataset.sldel) { if (C.removeNight(S, t.dataset.sldel)) done('Removed what you typed for that night.'); }
}
