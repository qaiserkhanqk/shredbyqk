// Reported photos and comments, for a moderator, as one closed card on the coach page (1 Jan 2027). Loaded only when the
// friends switch is on for this browser. The server decides who is a moderator (friend_moderators, supabase/migrations/
// 20270101_club_friends.sql) and sends only what was reported: no names, and a photo only when Show photo is tapped.
import { makeApi, cloudTransport } from './api.js';
import { clubFlag } from './flags.js';
import { REASONS } from './friends.js';
import { enablePush, pushSupported } from '../push.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = iso => { const d = new Date(iso); return Number.isFinite(+d) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''; };
const SAY = { 'not-live': 'That one is already dealt with.', signin: 'Please sign in again.' };
const say = e => (e?.offline ? 'Could not reach the server. Nothing was changed.' : SAY[e?.code] || 'That did not work. Nothing was changed.');

export function modHTML(d, pics = {}) {
  const own = d.own ? `<p class="muted small" style="margin:0">${d.own === 1 ? '1 report is' : `${d.own} reports are`} about something you posted. Another moderator must look at ${d.own === 1 ? 'it' : 'them'}.</p>` : '';
  if (!d.items.length) return `<p class="small" style="margin:0">Nothing to review.</p>${own}`;
  return d.items.map(r => `<div class="card stack"><div><b>${r.kind === 'moment' ? 'Photo' : 'Comment'}</b> <span class="muted small">Reported ${r.n > 1 ? `${+r.n} times` : 'once'}, ${esc(day(r.at))}${r.why?.length ? `: ${esc(r.why.map(w => REASONS.find(x => x.id === w)?.label || w).join(', '))}` : ''}</span></div>
    ${r.words ? `<p class="small" style="margin:0;overflow-wrap:anywhere">${esc(r.words)}</p>` : ''}
    ${r.kind !== 'moment' ? '' : pics[r.id] ? `<div class="fr-pic"><img src="data:image/jpeg;base64,${esc(pics[r.id])}" alt="The reported photo"></div>` : `<button type="button" class="ghost" data-fm="photo:${esc(r.id)}">Show photo</button>`}
    <div class="btn-row" style="flex-wrap:wrap"><button type="button" class="ghost" data-fm="remove:${esc(r.id)}">Remove</button><button type="button" class="ghost" data-fm="keep:${esc(r.id)}">Keep</button><button type="button" class="ghost" data-fm="suspend:${esc(r.id)}">Remove and suspend</button></div></div>`).join('') + own;
}

export function initFriendModerate({ cloud, toast }) {
  if (!cloud || !clubFlag('clubFriends') || document.getElementById('friendMod')) return;
  const api = makeApi(cloudTransport(cloud)), box = document.createElement('details'); let pics = {}, d = null;
  box.className = 'card'; box.id = 'friendMod'; box.hidden = true;
  box.innerHTML = '<summary><b>Reported by friends</b> <span class="muted small" data-fmn></span></summary><div class="stack" data-fmbody style="margin-top:10px"></div>';
  (document.querySelector('main.cd') || document.body).append(box);
  // At the top of the page while something waits: nothing else tells a moderator.
  const notice = () => {
    const n = d?.items.length || 0; let el = document.getElementById('friendModNote'); if (!n) return void el?.remove();
    if (!el) { el = document.createElement('div'); el.className = 'card lr-row'; el.id = 'friendModNote'; el.setAttribute('role', 'status'); document.querySelector('main.cd')?.prepend(el); el.addEventListener('click', e => { if (!e.target.closest('button')) return; box.open = true; box.scrollIntoView({ block: 'start' }); }); }
    el.innerHTML = `<span style="flex:1"><b>${n} report${n === 1 ? '' : 's'}</b> from friends to review</span><button type="button" class="ghost">Review</button>`;
  };
  // Only where this browser can be reached and is not yet. The alert itself: tools/push-checkins.mjs reportAlerts.
  let told = true;
  const canTell = async () => { told = !pushSupported() || !!(await navigator.serviceWorker.getRegistration().then(r => r?.pushManager.getSubscription()).catch(() => null)); };
  const draw = note => {
    notice();
    box.querySelector('[data-fmn]').textContent = d ? `${d.items.length || 'nothing'} to review` : '';
    box.querySelector('[data-fmbody]').innerHTML = (note ? `<p class="small" role="status">${esc(note)}</p>` : '') + (d ? modHTML(d, pics) : '<button type="button" class="ghost" data-fm="reload:">Try again</button>') + (d && !told ? '<button type="button" class="ghost" data-fm="tell:">Alert this phone</button>' : '');
  };
  const load = async () => {
    if (!cloud.signedIn) return;
    try { d = await api.friendReports(); await canTell(); box.hidden = false; if (location.hash === '#reports' && d.items.length) box.open = true; draw(); } catch (e) { d = null; pics = {}; box.hidden = ['not-moderator', 'signin'].includes(e?.code); draw(say(e)); } // not a moderator: no card at all
  };
  box.addEventListener('toggle', () => { if (box.open) load(); else pics = {}; });
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-fm]'); if (!b) return;
    const [act, id] = b.dataset.fm.split(':');
    if (act === 'reload') return load();
    if (act === 'tell') {
      b.disabled = true; let yes = false;
      try { if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register('sw.js'); yes = await enablePush(cloud); } catch (err) { console.warn('alerts', err); }
      await canTell(); return draw(yes ? 'This phone will get an alert when something is reported.' : 'Alerts are not on. Allow notifications for Shred in your phone settings, then try again.');
    }
    if (act === 'remove' && !confirm('Remove this for everyone? It is deleted and cannot be brought back.')) return;
    if (act === 'suspend' && !confirm('Remove this and suspend the person who posted it? They can no longer share with friends until you ask for it to be lifted on the server.')) return;
    b.disabled = true;
    try {
      if (act === 'photo') { pics[id] = await api.friendReportPhoto(id); return draw(); }
      await api.friendModerate(id, act); delete pics[id]; toast?.(act === 'remove' ? 'Removed.' : act === 'suspend' ? 'Removed and suspended.' : 'Kept.'); await load();
    } catch (err) { await load(); if (d) draw(say(err)); }
  });
  load();
}
