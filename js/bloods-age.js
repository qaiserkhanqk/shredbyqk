// Under-18s and blood results (five-star roadmap, Longevity gap 5, 25 Dec 2026). Pure: no DOM, no storage.
//
// Why: every range, band, plan idea, supplement card and trend on the blood screens is written for adults. The typical
// ranges in js/bloods.js are adult ranges and the rules in js/bloods-rules.js are adult rules; children and teenagers
// have different reference ranges for many tests, which their own doctor reads. So a member known to be under 18 is
// not shown an adult reading of a result, and nothing from a blood result changes their plan.
//
// What stays for an under-18 (safety is never switched off, and this gate sits behind no switch):
//   - the one safety banner (js/bloodalerts-ui.js): an urgent line is drawn from the value itself;
//   - the urgent record the activity gate reads (js/bloodsplan.js syncBloodsUrgent) and any training hold it opened;
//   - their own saved numbers, listed with the date and unit only, so they can be shown to a doctor. Nothing is deleted.
//
// Who counts as under 18: the same reading as js/aigate.js (whole years counted forward from when the age was entered),
// else the sign-up band. Age unknown is NOT treated as under 18 here: sign-up asks every member's age, and a member
// with no age on file keeps the screen they already had. [J] 18 is the app's adult line (js/aigate.js ADULT_AGE; owner
// decision 9 Dec 2026), not a clinical cut-off.
import { ageNow, ADULT_AGE } from './aigate.js';

/** True only when the member is known to be under 18 today. profile: S.profile */
export function bloodsMinor(profile, now = Date.now()) {
  const a = ageNow(profile, now);
  if (a != null) return a < ADULT_AGE;
  return profile?.ageBand === 'under18';
}

export const MINOR_TITLE = 'Blood results here are for adults';
export const MINOR_TEXT = 'The ranges and plan ideas in this part of the app are written for people aged 18 and over. Under 18, many results are read against different ranges, so the app does not read yours. Please go through your report with your doctor, with a parent or guardian.';
export const MINOR_SHORT = 'Blood results here are for adults (18 and over), so the app does not read yours. Your saved numbers are listed below for you to show your doctor.';
export const MINOR_KEPT = 'Your saved numbers are still here and stay on this phone. Nothing has been deleted.';
export const MINOR_URGENT = 'If a result above is marked as needing attention, that message still applies to you: follow it today.';
export const MINOR_HOLD = 'No increase in your training until a doctor has seen your result.';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * The saved results of an under-18 as plain rows: name, value with unit, sample date. No range, no "low" or "high",
 * no direction. rows: [{ name, value, date }], newest first (the caller builds them from js/bloods.js).
 */
export function minorRows(rows = []) {
  return rows.filter(r => r && r.name && r.value != null).map(r => ({ name: String(r.name), value: String(r.value), date: String(r.date || '') }));
}

/**
 * The whole Bloods page for an under-18.
 * @param o { alerts: html of the safety banner ('' when none), rows: minorRows() input, hold: boolean (a training hold
 *            from an urgent result is open), canResolve: boolean (show "I've seen a doctor about this result") }
 */
export function minorPageHTML({ alerts = '', rows = [], hold = false, canResolve = false } = {}) {
  const list = minorRows(rows);
  return `<div id="bdAlerts">${alerts}</div>
    <div class="card stack" id="bdMinor" role="region" aria-labelledby="bdMinorT">
      <b id="bdMinorT">${esc(MINOR_TITLE)}</b>
      <p class="small" style="margin:0" id="bdMinorText">${esc(MINOR_TEXT)}</p>
      ${alerts ? `<p class="small" style="margin:0" id="bdMinorUrgent"><b>${esc(MINOR_URGENT)}</b></p>` : ''}
      ${hold ? `<p class="small" style="margin:0" id="bdMinorHold">${esc(MINOR_HOLD)}</p>${canResolve ? '<div class="btn-row"><button type="button" class="ghost" data-bp="resolve">I\'ve seen a doctor about this result</button></div>' : ''}` : ''}
    </div>
    ${list.length ? `<div class="card stack" id="bdMinorSaved"><b>Your saved numbers</b>
      <ul class="lg-hist-list" id="bdMinorList">${list.map(r => `<li class="lg-hist-row"><span class="small">${esc(r.name)}</span><span><span class="data small">${esc(r.value)}</span> <span class="muted small">${esc(r.date)}</span></span></li>`).join('')}</ul>
      <p class="muted small" style="margin:0" id="bdMinorKept">${esc(MINOR_KEPT)}</p></div>` : ''}
    <p class="muted small bd-foot" style="margin:0">General guidance, not a diagnosis.</p>`;
}
