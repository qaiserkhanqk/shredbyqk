// Friends' numbers and photo moments, drawn inside the existing "Train with friends" group (js/community/club-ui.js).
// Rules: js/community/friends.js. Nothing is ticked beforehand, and a photo is sent only from the Share button.
import * as FR from './friends.js';
import * as C from './club.js';
import { checkPhoto } from './photo-check.js';
import { keyOf } from '../evidence.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s), today = () => keyOf(Date.now());
const label = k => FR.KINDS.find(x => x.id === k);
const pics = new Map();   // moment id → picture, for this account and this visit only
let draft = null, fr = null, who = null, bad = null;   // bad: what is being reported { kind, id }
export const clear = () => { pics.clear(); draft = null; fr = null; who = null; bad = null; };

/** Ask the server for this group, and send today's figures for the numbers somebody may see. */
export async function load(X, api, run, club) {
  fr = null; fr = await run(api.friends(club));
  if (!C.peek(X.S).friends) { C.state(X.S).friends = true; X.persist(); } // so Delete stays within reach when every switch is off
  const kinds = [...new Set(fr.people.flatMap(p => p.mine || []))], c = C.peek(X.S);
  if ((c.sharing || []).join() !== kinds.join()) { C.state(X.S).sharing = kinds; X.persist(); } // so the next start knows whether to send
  await send(X, api, run);
}
export async function send(X, api, run) {
  const kinds = C.peek(X.S).sharing || [], v = kinds.length ? FR.numbers(X.S, kinds) : {};
  if (Object.keys(v).length) await run(api.friendPut(today(), v)).catch(() => {}); // sent again next time
}
const person = p => {
  const got = FR.KINDS.filter(k => p.theirs?.[k.id]).map(k => { const x = p.theirs[k.id], w = FR.dayWord(x.day, today()); return `<div><b>${esc(x.val)}${k.unit}</b><span class="muted small">${k.label}${w ? `, ${w}` : ''}</span></div>`; }).join('');
  return `<div class="card stack" data-friend="${esc(p.id)}"><div class="lr-row"><b style="flex:1">${esc(p.name)}</b><button type="button" class="ghost" data-club="fshare:${esc(p.id)}">${p.mine.length ? `Sharing ${p.mine.length}` : 'Share'}</button></div>
    ${got ? `<div class="ac-tiles">${got}</div>` : '<p class="muted small" style="margin:0">Nothing shared with you.</p>'}</div>`;
};
const moment = m => `<div class="card stack" data-moment="${esc(m.id)}"><div class="lr-row"><span style="flex:1"><b>${esc(m.mine ? 'You' : m.name)}</b> <span class="muted small">${esc(m.label)}, ${esc(m.mins)} min${FR.dayWord(m.day, today()) ? `, ${FR.dayWord(m.day, today())}` : ''}</span></span>${m.mine ? `<button type="button" class="linkbtn" data-club="fgone:${esc(m.id)}">Delete</button>` : `<button type="button" class="linkbtn" data-club="freport:moment:${esc(m.id)}">Report</button>`}</div>
  <div class="fr-pic" data-pic="${esc(m.id)}">${pics.has(m.id) ? `<img src="${pics.get(m.id)}" alt="Photo from ${esc(m.mine ? 'you' : m.name)}">` : ''}</div>${m.caption ? `<p class="small" style="margin:0">${esc(m.caption)}</p>` : ''}
  ${m.comments.map(k => `<div class="lr-row"><span class="small" style="flex:1"><b>${esc(k.mine ? 'You' : k.name)}</b> ${esc(k.body)}</span>${k.mine || m.mine ? `<button type="button" class="linkbtn" data-club="fkgone:${esc(k.id)}">Delete</button>` : ''}${k.mine ? '' : `<button type="button" class="linkbtn" data-club="freport:comment:${esc(k.id)}">Report</button>`}</div>`).join('')}
  <div class="lr-row"><input id="frC-${esc(m.id)}" maxlength="200" autocomplete="off" aria-label="Comment" placeholder="Comment" style="flex:1;min-width:0"><button type="button" class="ghost" data-club="fsay:${esc(m.id)}">Send</button></div></div>`;

/** The top of the group: everyone's numbers, then photos. */
export function groupTop(X, labelOf) {
  if (!FR.allowed(X.S)) return '<p class="muted small">Sharing with friends is for adults. Add your age in your profile.</p>';
  if (!fr) return '<p class="muted small">Could not load your friends just now.</p>';
  const list = FR.listed(fr.people, today()), me = fr.people.find(p => p.me);
  const name = me && me.name === 'Friend' && list.length ? '<label class="field">Name friends see<input id="frName" maxlength="24" autocomplete="off"></label><button type="button" class="ghost" data-club="fname">Save name</button>' : '';
  return `${name}${list.map(person).join('')}${list.length ? '<button type="button" class="cta" data-club="fnew">Share a photo</button>' : ''}${fr.moments.map(m => moment({ ...m, label: labelOf(m.what) })).join('')}`;
}
const FROM = { sleep: 'only hours you type in', recovery: 'from your morning answers' };
/** One person: four choices, each its own yes. */
export function shareHTML() {
  const p = fr?.people.find(x => x.id === who); if (!p) return '<p class="small">This person is not in the group any more.</p>';
  return `<h2 class="display h2">Share with ${esc(p.name)}</h2>${FR.KINDS.map(k => `<label class="check"><input type="checkbox" data-frk="${k.id}" ${p.mine.includes(k.id) ? 'checked' : ''}> ${k.label}${FROM[k.id] ? ` <span class="muted small">${FROM[k.id]}</span>` : ''}</label>`).join('')}
    <p class="muted small" style="margin:0">What you tick is sent to our server, and only ${esc(p.name)} sees it. Untick to stop at once.</p><button type="button" class="linkbtn" data-club="block:${esc(p.id)}">Block ${esc(p.name)}</button>${FR.canRemove(fr, p) ? `<button type="button" class="linkbtn" data-club="fremove:${esc(p.id)}">Remove ${esc(p.name)} from the group</button>` : ''}`;
}
export function newHTML(X) {
  const acts = FR.shareable(X.S), list = FR.listed(fr?.people || [], today()); draft ||= { to: [], photo: null, act: acts[0] || null, caption: '' };
  if (!acts.length) return '<h2 class="display h2">Share a photo</h2><p class="small">Add an activity on the Training page first, then share a photo of it.</p>';
  return `<h2 class="display h2">Share a photo</h2><label class="field">Activity<select id="frAct">${acts.map(a => `<option value="${esc(a.id)}"${draft.act?.id === a.id ? ' selected' : ''}>${esc(a.label)}, ${a.mins} min${a.day === today() ? '' : ', yesterday'}</option>`).join('')}</select></label>
    ${draft.photo ? `<div class="fr-pic"><img src="${draft.photo}" alt="Your photo"></div>` : ''}<label class="field">Photo<input id="frPhoto" type="file" accept="image/*"></label>
    <p class="muted small" style="margin:0">If someone else is in the photo, ask them first.</p>
    <label class="field">Words (optional)<input id="frCap" maxlength="200" autocomplete="off" value="${esc(draft.caption)}"></label>
    <fieldset class="stack" style="border:0;padding:0;margin:0"><legend class="eyebrow">Who can see it</legend>${list.map(p => `<label class="check"><input type="checkbox" data-frto="${esc(p.id)}" ${draft.to.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</fieldset>
    <button type="button" class="cta" data-club="fpost"${FR.ready(draft) ? '' : ' disabled'}>Share</button>`;
}
export const reportHTML = () => (bad ? `<h2 class="display h2">Report this ${bad.kind === 'moment' ? 'photo' : 'comment'}</h2><p class="small" style="margin:0">You will not see it again, and a moderator will look at it. What is wrong?</p>${FR.REASONS.map(r => `<button type="button" class="ghost" data-club="fwhy:${r.id}">${r.label}</button>`).join('')}` : '');
/** Redrawn small and checked for nudity on this phone. Redrawing also drops the place and time a camera writes into a photo. */
async function shrink(file) {
  const img = await createImageBitmap(file), { w, h } = FR.fit(img.width, img.height), c = document.createElement('canvas');
  c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); img.close?.();
  await checkPhoto(c);
  for (const q of [0.8, 0.65, 0.5, 0.35]) { const u = c.toDataURL('image/jpeg', q); if (u.startsWith('data:image/jpeg') && (u.length - 23) * 0.75 <= FR.PHOTO_BYTES) return u; }
  throw new Error('photo');
}
/** After every draw: fetch pictures, and listen to the boxes that are not buttons. T: { X, api, run, view, draw, call, error }. */
export function wire(T) {
  const box = $('#clubSheet'); if (!box) return;
  for (const el of box.querySelectorAll('[data-pic]')) { const id = el.dataset.pic; if (pics.has(id) || !id) continue;
    T.run(T.api.momentPhoto(id)).then(b => { if (!/^[A-Za-z0-9+/=]+$/.test(b || '')) return; pics.set(id, `data:image/jpeg;base64,${b}`); const e = box.querySelector(`[data-pic="${CSS.escape(id)}"]`); if (e) { e.innerHTML = '<img alt="Photo from a friend">'; e.firstChild.src = pics.get(id); } }).catch(() => {}); }
  for (const i of box.querySelectorAll('[data-frk]')) i.onchange = () => T.call(T.api.friendShare(T.club, who, i.dataset.frk, i.checked));
  if (T.view !== 'moment' || !draft) return;
  const go = () => { const b = box.querySelector('[data-club="fpost"]'); if (b) b.disabled = !FR.ready(draft); };
  for (const i of box.querySelectorAll('[data-frto]')) i.onchange = () => { draft.to = [...box.querySelectorAll('[data-frto]:checked')].map(x => x.dataset.frto); go(); };
  const d = draft, acts = FR.shareable(T.X.S);
  $('#frAct')?.addEventListener('change', e => { d.act = acts.find(a => a.id === e.target.value) || null; go(); });
  $('#frCap')?.addEventListener('input', e => { d.caption = e.target.value; });
  $('#frPhoto')?.addEventListener('change', async e => { const f = e.target.files?.[0]; if (!f) return; try { d.photo = await shrink(f); } catch (x) { return T.error(x?.message === 'refused' ? 'That photo cannot be shared. Try another one.' : x?.message === 'no-check' ? 'The photo could not be checked, so it was not added.' : 'That photo could not be read. Try another one.'); } if (d === draft) T.draw(); });
}
/** A tap on one of this file's buttons. Returns true when it was one. */
export function tap(T, act, a, b) {
  const { api, call } = T;
  if (act === 'fshare') { who = a; T.go('share'); return true; }
  if (act === 'fnew') { draft = null; T.go('moment'); return true; }
  if (act === 'fname') { const n = ($('#frName')?.value || '').trim(); if (n) call(api.perms(T.club, { name: n })); return true; }
  if (act === 'fremove') {
    const p = fr?.people.find(x => x.id === a);
    if (p && confirm(`Remove ${p.name} from the group? What they shared here is deleted. To come back they need a new code.`)) call(api.friendRemove(T.club, a), 'Removed.', () => { pics.clear(); T.go('group', false); });
    return true;
  }
  if (act === 'fgone') { if (confirm('Delete this photo for everyone?')) { pics.delete(a); call(api.momentRemove(a)); } return true; }
  if (act === 'fkgone') { call(api.commentRemove(a)); return true; }
  if (act === 'fsay') { const t = ($(`#frC-${CSS.escape(a)}`)?.value || '').trim(); if (t) call(api.comment(a, t)); return true; }
  if (act === 'freport') { bad = { kind: a, id: b }; T.go('report'); return true; }
  if (act === 'fwhy') { const r = bad; if (r) { bad = null; pics.delete(r.id); call(api.report(T.club, r.kind, r.id, a), 'Reported.', () => T.go('group', false)); } return true; }
  if (act === 'fpost') {
    const d = draft; if (!FR.ready(d)) return true;
    const btn = document.querySelector('[data-club="fpost"]'); if (btn) btn.disabled = true; // one tap, one photo
    T.call(api.momentPost({ club: T.club, to: d.to, what: d.act.what, mins: d.act.mins, day: d.act.day, caption: d.caption.trim(), photo: d.photo.split(',')[1] }), 'Shared.', () => { draft = null; T.go('group', false); });
    return true;
  }
  return false;
}
