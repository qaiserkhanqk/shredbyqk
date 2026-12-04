// Progress photos card on Progress (js/photos.js has the logic). Stored on this phone only (IndexedDB), never synced.
import * as P from './photos.js';

const DB = 'shred_photos', STORE = 'photos';
const db = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode), s = t.objectStore(STORE), out = fn(s); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); };
const all = async () => { const d = await db(); return new Promise((res, rej) => { const out = [], r = d.transaction(STORE).objectStore(STORE).openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return res(out); out.push({ key: c.key, ...c.value }); c.continue(); }; r.onerror = () => rej(r.error); }); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

async function shrink(file) {
  const img = await createImageBitmap(file), { w, h } = P.fitSize(img.width, img.height), c = document.createElement('canvas');
  c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); img.close?.();
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
}
let pose = 'front', from = null, urls = [];
async function render() {
  const card = document.getElementById('photoCard'); if (!card || !('indexedDB' in window)) return;
  urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  let list = []; try { list = await all(); } catch {}
  const pr = P.pair(list, pose, from), dates = P.datesFor(list, pose);
  const img = p => { const u = URL.createObjectURL(p.blob); urls.push(u); return `<figure><img src="${u}" alt="${esc(P.POSES.find(x => x.id === p.pose).name)} photo, ${fmt(p.at)}"><figcaption>${fmt(p.at)}</figcaption></figure>`; };
  card.innerHTML = `<div class="card-head" style="margin:0"><div><span class="eyebrow">Progress photos</span><h2 class="display h2">Compare how you look</h2></div></div>
    <p class="muted small" style="margin:0">Same spot, same light, same time of day works best. Photos are kept only in this app on your phone. The app never sends them anywhere.</p>
    <div class="seg ph-seg" role="group" aria-label="Pose">${P.POSES.map(p => `<button type="button" data-ppose="${p.id}" class="${p.id === pose ? 'on' : ''}">${p.name}</button>`).join('')}</div>
    ${pr ? `<div class="ph-pair${pr.same ? ' one' : ''}">${pr.same ? img(pr.last) : img(pr.first) + img(pr.last)}</div>
      ${pr.same ? '<p class="muted small" style="margin:0">Take another one in a few weeks to compare.</p>' : `<p class="muted small" style="margin:0">${pr.days} days apart.</p>`}
      ${dates.length > 2 ? `<label class="field">Compare from<select id="phFrom">${dates.slice(0, -1).map(p => `<option value="${p.key}"${p.key === pr.first.key ? ' selected' : ''}>${fmt(p.at)}</option>`).join('')}</select></label>` : ''}`
    : '<p class="empty" style="margin:0">No photo yet for this pose.</p>'}
    <label class="cta ph-add">Add ${esc(P.POSES.find(p => p.id === pose).name.toLowerCase())} photo<input type="file" accept="image/*" id="phFile" hidden></label>
    ${pr ? `<button type="button" class="linkbtn" id="phDel" data-key="${pr.last.key}">Delete the ${fmt(pr.last.at)} photo</button>` : ''}`;
  card.hidden = false;
}
document.addEventListener('click', e => {
  const b = e.target.closest('#photoCard [data-ppose]'); if (b) { pose = b.dataset.ppose; from = null; render(); return; }
  const del = e.target.closest('#phDel'); if (del && confirm('Delete this photo? This cannot be undone.')) tx('readwrite', s => s.delete(del.dataset.key)).then(render);
});
document.addEventListener('change', async e => {
  if (e.target.id === 'phFrom') { from = e.target.value; return render(); }
  if (e.target.id !== 'phFile' || !e.target.files?.[0]) return;
  try { const blob = await shrink(e.target.files[0]), at = Date.now(); await tx('readwrite', s => s.put({ pose, at, blob }, P.photoKey(pose, at))); from = null; render(); } catch { alert('That photo could not be saved. Please try another.'); }
});
export const renderPhotos = render;
render();
