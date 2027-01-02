// The same photo every time: light, distance and framing for face and scalp photos, the plain "then and now" view,
// and the tinted-sunscreen step for dark marks (build 2, item 10; 23 Dec 2026). Pure: strings and small models only.
// Evidence and labels:
//  - Computer reading of skin photos, and dermatologists reading photos, both did worse on dark skin in the Diverse
//    Dermatology Images study (PMID 35960806), and public skin-image sets hold few dark-skin images (PMIDs 34772649,
//    34550305). Source: research R2, finding 8. The member line says only that.
//  - Visible light darkens marks on deeper skin tones and iron-oxide tints reduce that: PMIDs 25443629, 32335182
//    (register entry skin.tinted in js/skin-rules.js, a "basic", live, cosmetic step).
//  - Distances, the window, "no flash" and "same time of day" are photography practice, our judgement [J]. The scans
//    already check light and sharpness in code (js/skincheck.js lightCheck, js/scalp.js quality); this is the written
//    guide shown BEFORE the camera opens, so the first photo is one that can be compared later.
export const HONEST = 'Camera checks are tested least, and work least well, on darker skin. Trust what you see in the mirror over a number here.';
export const HONEST_SOURCE = 'PMID 35960806';
export const NO_NAMES = 'A photo cannot name a skin or scalp condition, and this app never tries to.';
export const GUIDE = Object.freeze({
  face: Object.freeze({ title: 'The same photo every time', steps: Object.freeze([
    { id: 'light', label: 'Light', text: 'Face a window in daylight. No flash, no lamp above you, no sun on your face.' },
    { id: 'distance', label: 'Distance', text: 'Hold the phone at arm\'s length, level with your eyes. Your face fills the oval.' },
    { id: 'frame', label: 'Framing', text: 'No hat, glasses or mask. Hair and hands off your face. Look straight ahead with a relaxed face.' },
    { id: 'same', label: 'Same each time', text: 'Same spot, same time of day, clean skin with no make-up.' },
  ]) }),
  scalp: Object.freeze({ title: 'The same photo every time', steps: Object.freeze([
    { id: 'light', label: 'Light', text: 'Same room and the same window or lamp each time. No flash.' },
    { id: 'distance', label: 'Distance', text: 'About one hand-span from your scalp, so hair and scalp fill the circle.' },
    { id: 'frame', label: 'Framing', text: 'Line up with the faint copy of your last photo. Same parting.' },
    { id: 'same', label: 'Same each time', text: 'Same number of days since washing, dry hair, the same products or none.' },
  ]) }),
});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The folded guide shown before the camera opens. kind: 'face' | 'scalp'. */
export function guideHTML(kind, { open = false } = {}) {
  const g = GUIDE[kind]; if (!g) return '';
  return `<details class="pg-guide" id="pgGuide-${kind}"${open ? ' open' : ''}><summary class="linkbtn small">${esc(g.title)}</summary>
    <ul class="pg-steps">${g.steps.map(s => `<li class="small" data-pg="${s.id}"><b>${esc(s.label)}.</b> ${esc(s.text)}</li>`).join('')}</ul>
    <p class="small" style="margin:0" data-pg="honest">${esc(HONEST)}</p><p class="muted small" style="margin:0">${esc(NO_NAMES)}</p></details>`;
}

/* ---------- then and now ---------- */
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/**
 * A plain two-column view from js/skincheck.js sinceStart(): the first check in similar light, and the newest.
 * @returns null when there is nothing fair to compare, else { then, now, days, rows: [{ label, then, now, word }], note }
 */
export function thenNow(ss) {
  if (!ss || !ss.fairLight || !ss.rows?.length) return null;
  return { then: { at: ss.base.at, id: ss.base.id, photo: !!ss.base.photo, date: day(ss.base.at) }, now: { at: ss.cur.at, id: ss.cur.id, photo: !!ss.cur.photo, date: day(ss.cur.at) }, days: ss.days,
    rows: ss.rows.map(r => ({ id: r.id, label: r.label, then: Math.round(r.start), now: Math.round(r.now), word: r.word })), note: 'Both taken in similar light. Light, angle and camera still move these, so small changes mean nothing.' };
}
export function thenNowHTML(m, why = '') {
  if (!m) return why ? `<p class="muted small" style="margin:0" id="pgThenNowNone">${esc(why)}</p>` : '';
  const bar = v => `<span class="pg-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></span>`;
  return `<section class="pg-tn" id="pgThenNow" aria-label="Then and now"><div class="pg-tn-head"><span><span class="eyebrow">Then</span><b>${esc(m.then.date)}</b></span><span><span class="eyebrow">Now</span><b>${esc(m.now.date)}</b></span></div>
    <div class="pg-tn-photos" id="pgPhotos" hidden></div>
    <ul class="pg-tn-rows">${m.rows.map(r => `<li data-pgrow="${esc(r.id)}" aria-label="${esc(`${r.label}: ${r.word}`)}"><span class="small"><b>${esc(r.label)}</b> · ${esc(r.word)}</span><span class="pg-pair">${bar(r.then)}${bar(r.now)}</span></li>`).join('')}</ul>
    <p class="muted small" style="margin:0">${esc(m.note)}</p></section>`;
}

/* ---------- tinted sunscreen for dark marks: a cosmetic step ---------- */
export const TINTED = Object.freeze({ rule: 'skin.tinted', title: 'For dark marks: a tinted sunscreen',
  lines: Object.freeze(['Choose a sunscreen with a tint, SPF 30 or higher.', 'On the label, look for "iron oxides" or CI 77491, CI 77492 or CI 77499.', 'Pick a shade close to your skin. Wear it every morning, also indoors by a window.']),
  why: 'Daylight you can see also darkens marks, most on deeper skin tones. Sunscreen filters alone do not block it. The tint does (PMIDs 25443629, 32335182).',
  limit: 'This is a cosmetic step. It may help keep marks from getting darker. It does not remove them. Show a dermatologist any mark that grows, changes or worries you.' });
/** Shown when she has said pigmentation is a concern, or accepted the routine's pigmentation offer. */
export function tintedHTML(show) {
  if (!show) return '';
  return `<div class="card stack pg-tint" id="pgTinted" data-rule="${TINTED.rule}"><b>${esc(TINTED.title)}</b><ul class="sk-list">${TINTED.lines.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
    <details class="fold"><summary>Why?</summary><p class="small">${esc(TINTED.why)}</p></details><p class="muted small" style="margin:0">${esc(TINTED.limit)}</p></div>`;
}
