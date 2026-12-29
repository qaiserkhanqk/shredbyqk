// Progress photos card on Progress (js/photos.js has the logic). Stored on this phone only (IndexedDB), never synced.
import * as P from './photos.js';

const DB = 'shred_photos', STORE = 'photos';
const db = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); /* let go when a restore or "Delete all my data" needs the store */ res(r.result); }; r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode), s = t.objectStore(STORE), out = fn(s); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); };
const all = async () => { const d = await db(); return new Promise((res, rej) => { const out = [], r = d.transaction(STORE).objectStore(STORE).openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return res(out); out.push({ key: c.key, ...c.value }); c.continue(); }; r.onerror = () => rej(r.error); }); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

async function shrink(file) {
  const img = await createImageBitmap(file), { w, h } = P.fitSize(img.width, img.height), c = document.createElement('canvas');
  c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); img.close?.();
  let light = null; try { light = P.brightness(c.getContext('2d').getImageData(0, 0, w, h).data); } catch { /* not measured: said as unknown */ }
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8)); c.width = c.height = 0; // the working copy is cleared at once
  if (!blob) throw new Error('no picture'); return { blob, w, h, light };
}
const UNLIKE = { light: 'The light is different', shape: 'The framing is different', unknown: 'Older photos were not checked for light' };
const unlikeText = pr => { const w = P.unlike(pr.first, pr.last); return w.length ? ` <span id="phUnlike">${w.map(x => UNLIKE[x]).join('. ')}, so look with care.</span>` : ''; };
const RETAKE = { dark: 'Saved. It is quite dark: try facing a window.', bright: 'Saved. It is very bright: try less light.', wide: 'Saved. Hold the phone upright next time.' };
let note = '', askAll = false;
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
      ${pr.same ? '<p class="muted small" style="margin:0">Take another one in a few weeks to compare.</p>' : `<p class="muted small" style="margin:0">${pr.days} days apart.${unlikeText(pr)}</p>`}
      ${dates.length > 2 ? `<label class="field">Compare from<select id="phFrom">${dates.slice(0, -1).map(p => `<option value="${p.key}"${p.key === pr.first.key ? ' selected' : ''}>${fmt(p.at)}</option>`).join('')}</select></label>` : ''}`
    : '<p class="empty" style="margin:0">No photo yet for this pose.</p>'}
    <details id="phGuide"><summary class="small">How to take it</summary><ul class="small">${P.GUIDE.map(g => `<li>${g}</li>`).join('')}</ul></details>
    ${note ? `<p class="small" id="phNote" role="status" style="margin:0">${note}</p>` : ''}
    <label class="cta ph-add">Add ${esc(P.POSES.find(p => p.id === pose).name.toLowerCase())} photo<input type="file" accept="image/*" id="phFile" hidden></label>
    ${pr ? `<button type="button" class="linkbtn" id="phDel" data-key="${pr.last.key}">Delete the ${fmt(pr.last.at)} photo</button>` : ''}
    ${list.length > 1 ? askAll ? '<p class="small" role="alert" style="margin:0">Delete every progress photo? This cannot be undone.</p><div class="btn-row"><button type="button" class="ghost" id="phAll2">Delete all</button><button type="button" class="linkbtn" id="phAllNo">Keep them</button></div>' : '<button type="button" class="linkbtn" id="phAll">Delete all photos</button>' : ''}`;
  card.hidden = false;
}
document.addEventListener('click', e => {
  const b = e.target.closest('#photoCard [data-ppose]'); if (b) { pose = b.dataset.ppose; from = null; note = ''; render(); return; }
  if (e.target.closest('#phAll, #phAllNo')) { askAll = !!e.target.closest('#phAll'); return render(); }
  if (e.target.closest('#phAll2')) { askAll = false; return void tx('readwrite', s => s.clear()).then(async () => { note = (await all()).length ? 'Some photos could not be deleted. Please try again.' : 'All photos deleted.'; render(); }).catch(() => { note = 'The photos could not be deleted. Please try again.'; render(); }); }
  const del = e.target.closest('#phDel'); if (del && confirm('Delete this photo? This cannot be undone.')) tx('readwrite', s => s.delete(del.dataset.key)).then(render);
});
document.addEventListener('change', async e => {
  if (e.target.id === 'phFrom') { from = e.target.value; return render(); }
  if (e.target.id !== 'phFile' || !e.target.files?.[0]) return;
  try { const m = await shrink(e.target.files[0]), at = Date.now(); await tx('readwrite', s => s.put({ pose, at, ...m }, P.photoKey(pose, at))); from = null; note = RETAKE[P.retake(m)] || ''; render(); } catch { alert('That photo could not be saved. Please try another.'); }
});
export const renderPhotos = render;
render();
