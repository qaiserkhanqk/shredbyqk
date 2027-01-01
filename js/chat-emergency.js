// The emergency button at the top of Muhammad's chat (QK, 1 Jan 2027: "Yes, always show it"). It is on the screen
// whatever someone types, because no list of words catches every emergency. Numbers and the country rule come only from
// js/helpnow.js (helpCountries, shared with the Help now page): nothing is added here. It works offline, and nothing is
// sent or recorded.
import { emergencyCalls, helpCountries, tel } from './helpnow.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** One country: "Emergency? Call 998". Not sure which: each number with its country's name. Country not
 *  known, or no number for it: a button to Help now, never another country's number. */
export function chatEmergencyHTML(S, zone) {
  const shown = helpCountries(S, zone), { calls } = emergencyCalls(S, shown);
  if (!calls.length) return '<button type="button" class="ghost danger" data-chatsos>Emergency? Get help now</button>';
  const name = id => shown.find(c => c.id === id)?.label || '';
  const words = c => shown.length > 1 ? `${name(c.country)}${c.first ? '' : ' police'}` : c.first ? 'Emergency? Call' : 'Police';
  return `${shown.length > 1 ? '<b class="small">Emergency?</b>' : ''}${calls.map(c =>
    `<a class="ghost danger" href="${tel(c.n)}" aria-label="${esc(`Emergency. ${c.label}, ${c.n}`)}">${esc(words(c))} <b>${esc(c.n)}</b></a>`).join('')}`;
}

/** Draws it now and each time the chat opens, so a changed country shows the right number. x: { S, go }. */
export function initChatEmergency(x) {
  const sheet = document.getElementById('chatSheet'), box = document.getElementById('chatSos');
  if (!sheet || !box) return;
  const draw = () => { box.innerHTML = chatEmergencyHTML(x.S); };
  draw();
  new MutationObserver(() => { if (!sheet.hidden) draw(); }).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
  box.addEventListener('click', e => { if (e.target.closest('[data-chatsos]')) { document.getElementById('chatClose')?.click(); x.go('help'); } });
}
