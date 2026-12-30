// "Your cycle" questions (QK 2026-12-10): the same three optional questions at sign-up (js/app.js renderAbout) and in
// cycle settings (js/cycle/ui.js). Pure HTML and answer handling; the rules are js/cycle/status-rules.js.
import { CONTRACEPTION, AFFECTS, REGULARITY } from './status-rules.js';
import { cleanSetup, toggleAffect } from './status.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Legacy key (before 13 Dec 2026): sign-up answers sat here unencrypted and unowned until Cycle consent. It is never
// written now and anything found under it is untrusted: dropped unread, never attached to whoever opens Cycle next
// (complete brief, section 9: no reproductive answers in a shared pending key before consent).
export const PENDING_KEY = 'shred_cycle_setup_pending';
// Sign-up answers now wait in memory only, tagged with the local account they came from, until she consents in Cycle.
// If the app restarts first they are gone and Cycle simply asks again; nothing sensitive is stored before consent.
let held = null;
export function holdPending(cyc, owner) { held = cyc ? { cyc, owner: owner || null, at: Date.now() } : null; }
/** One more answer for the same account (23 Dec 2026: "irregular periods" reported on the skin and hair screen, passed on
 *  by her own tap). Added to what is already held for her; another account's hold is replaced, never mixed in. */
export function holdAlso(cyc, owner) { if (cyc && owner) held = { cyc: { ...(held && held.owner === owner ? held.cyc : {}), ...cyc }, owner, at: Date.now() }; }
/** The held answers for this account, once. Another account's (or an unowned) hold is discarded. */
export function takePending(owner) {
  const h = held; held = null;
  try { globalThis.localStorage?.removeItem(PENDING_KEY); } catch { /* blocked storage: nothing to drop */ }
  return h && h.owner && h.owner === owner ? h.cyc : null;
}

const chip = (q, v, label, on) => `<button type="button" class="mchip ${on ? 'on' : ''}" data-cysetup="${q}" data-val="${v}" aria-pressed="${!!on}">${esc(label)}</button>`;
/** The three questions. setup: current answers (or {}). */
export function setupHTML(setup = {}, { id = 'cySetup', intro = true, hideTopics = false } = {}) {
  const s = cleanSetup(setup);
  return `<div class="stack cy-setup" id="${id}" style="gap:10px">
    ${intro ? '<b>Your cycle</b><p class="muted small" style="margin:0">All optional, and you can change them later. This only changes what the cycle screens show.</p>' : ''}
    <div class="about-q"><b class="small">Hormonal contraception?</b><div class="chips-wrap" role="group">${Object.entries(CONTRACEPTION).map(([k, l]) => chip('contraception', k, l, s.contraception === k)).join('')}</div></div>
    <div class="about-q"><b class="small">Anything that affects your cycle right now? Pick any.</b><div class="chips-wrap" role="group">${Object.entries(AFFECTS).filter(([k]) => !hideTopics || !['pregnant', 'breastfeeding', 'recentBaby'].includes(k)).map(([k, l]) => chip('affects', k, l, s.affects.includes(k))).join('')}</div></div>
    <div class="about-q"><b class="small">Your cycle is usually</b><div class="chips-wrap" role="group">${Object.entries(REGULARITY).map(([k, l]) => chip('regularity', k, l, s.regularity === k)).join('')}</div></div>
  </div>`;
}
/** The answers after tapping a chip: single choices toggle off when tapped again. */
export function nextSetup(cur = {}, q, v) {
  const s = cleanSetup(cur, cur.at);
  if (q === 'affects') s.affects = toggleAffect(s.affects, v);
  else if (q === 'contraception' || q === 'regularity') s[q] = s[q] === v ? null : v;
  return s;
}
export const answered = s => !!(s && (s.contraception || s.regularity || s.affects?.length));

/* "You told us" (js/cycle/stated.js; QK brief section 5): her own sense of sleep before her period. Private Cycle screen
   only (never the sign-up form, which is before consent). Labelled as stated, never as detected. Tap again to clear. */
export const STATED_SPANS = Object.freeze({ '1-2': { min: 1, max: 2, label: '1–2 nights' }, '3-4': { min: 3, max: 4, label: '3–4 nights' }, '5-7': { min: 5, max: 7, label: 'About a week' } });
export function statedHTML(st) {
  const cur = st?.nights ? `${st.nights.min}-${st.nights.max}` : null;
  return `<div class="about-q" id="cyStated"><b class="small">Is sleep often harder before your period? If so, for how long?</b>
    <div class="chips-wrap" role="group">${Object.entries(STATED_SPANS).map(([k, v]) => `<button type="button" class="mchip ${cur === k ? 'on' : ''}" data-cystated="${k}" aria-pressed="${cur === k}">${esc(v.label)}</button>`).join('')}</div>
    ${st ? `<p class="small" style="margin:0">${esc(st.summary)} ${esc(st.text)}</p>` : '<p class="muted small" style="margin:0">Optional. Your answer is saved as something you told us, not as a pattern the app found.</p>'}</div>`;
}
