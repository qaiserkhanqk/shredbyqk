// Skin Log screen: progress photos (kept in this phone's own storage), morning and evening routine, weekly
// self-ratings and a sunscreen prompt. Logic in js/skin.js. Nothing is uploaded, and the app never grades a photo.
import * as K from './skin.js';

let X = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const st = () => (X.S.skin ||= { ratings: [], done: {}, photos: [] }); // photos: [{ id, at, light }] (the pictures themselves are in IndexedDB)
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/* ---------- Photo storage: IndexedDB on this phone ---------- */
const db = () => new Promise((res, rej) => { const r = indexedDB.open('shred_skin', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const put = async (id, blob) => { const d = await db(); await new Promise((res, rej) => { const t = d.transaction('photos', 'readwrite'); t.objectStore('photos').put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); d.close(); };
const get = async id => { const d = await db(); const v = await new Promise((res, rej) => { const r = d.transaction('photos').objectStore('photos').get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); d.close(); return v; };
const del = async id => { const d = await db(); await new Promise(res => { const t = d.transaction('photos', 'readwrite'); t.objectStore('photos').delete(id); t.oncomplete = res; t.onerror = res; }); d.close(); };
/** Shrinks a photo to 480 px wide (about 40 KB) and measures its brightness. */
async function shrink(file) {
  const img = await createImageBitmap(file), w = 480, h = Math.round(img.height / img.width * w), c = document.createElement('canvas');
  c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const light = K.brightness(g.getImageData(0, 0, w, h).data);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.75));
  return { blob, light };
}

export function initSkin(x) {
  X = x;
  $('#skin').addEventListener('click', onClick);
  $('#skin').addEventListener('change', onChange);
}
/** Where they are, for the sun estimate: the prayer-times city or location if set, otherwise unknown. */
const place = () => X.place?.() || null;

export async function renderSkin() {
  const s = st(), now = Date.now(), today = s.done[dayKey(now)] || { am: [], pm: [] }, routine = s.routine || K.DEFAULT_ROUTINE, pl = place();
  const uv = pl ? K.uvEstimate(pl.lat, pl.lng, new Date()) : null, sun = uv == null ? null : K.sunAdvice(uv);
  $('#skSun').innerHTML = `<div class="card-head"><b>Sun right now</b>${pl ? `<span class="muted small">${esc(pl.name)}</span>` : ''}</div>
    ${sun ? `<p style="margin:0" id="skSunText">${esc(sun.text)}</p><p class="muted small" style="margin:0">Estimated for a clear sky from the sun's height. Cloud lowers it.</p>`
      : '<p class="muted small" style="margin:0">Turn on prayer times in Me &gt; Profile (or pick your city there) and the app estimates the UV for where you are.</p>'}
    <p class="muted small" style="margin:0">Sunscreen on ${K.sunscreenDays(s.done, now)} of the last 7 days. In a 4.5-year trial, daily sunscreen slowed the visible signs of skin ageing.</p>`;

  const steps = part => routine[part].map(step => `<label class="check"><input type="checkbox" data-skstep="${part}|${esc(step)}" ${today[part]?.includes(step) ? 'checked' : ''}> ${esc(step)}</label>`).join('');
  const streak = K.routineStreak(s.done, routine, now);
  $('#skRoutine').innerHTML = `<div class="card-head"><b>Today's routine</b><span class="muted small">${streak ? `${streak} day${streak > 1 ? 's' : ''} in a row` : ''}</span></div>
    <span class="eyebrow">Morning</span>${steps('am')}<span class="eyebrow">Evening</span>${steps('pm')}`;

  const tr = K.ratingTrend(s.ratings), due = K.ratingDue(s.ratings, now);
  const arrow = c => (c == null ? '' : c < 0 ? ' · better' : c > 0 ? ' · worse' : ' · same');
  $('#skRate').innerHTML = `<div class="card-head"><b>How is your skin this week?</b><span class="muted small">${due ? 'your own rating' : `rated ${day(s.ratings[s.ratings.length - 1].at)}`}</span></div>
    ${K.RATINGS.map(r => { const t = tr.find(x => x.id === r.id); return `<div class="sk-rate"><span class="small"><b>${r.label}</b>${t.now != null ? ` <span class="muted">${K.SCALE[t.now]}${arrow(t.change)}</span>` : ''}</span>
      <div class="ob-scale sk-scale" role="group" aria-label="${r.label}">${K.SCALE.map((l, i) => `<button type="button" data-skrate="${r.id}|${i}" aria-label="${r.label}: ${l}" class="${X.draft?.[r.id] === i ? 'on' : ''}">${i}</button>`).join('')}</div></div>`; }).join('')}
    <p class="muted small" style="margin:0">0 = none, 4 = severe. You rate it; the app keeps the record and never judges your skin from a photo.</p>
    <button type="button" class="cta" data-sksave>Save this week</button>`;

  const first = s.photos[0], last = s.photos[s.photos.length - 1];
  const url = async p => { try { const b = await get(p.id); return b ? URL.createObjectURL(b) : ''; } catch { return ''; } };
  const [u1, u2] = await Promise.all([first ? url(first) : '', last && last !== first ? url(last) : '']);
  $('#skPhotos').innerHTML = `<div class="card-head"><b>Progress photos</b><span class="muted small">${s.photos.length ? `${s.photos.length} on this phone` : 'stay on this phone'}</span></div>
    ${first ? `<div class="sk-pair"><figure><img src="${u1}" alt="First photo, ${day(first.at)}"><figcaption class="muted small">${day(first.at)}</figcaption></figure>${u2 ? `<figure><img src="${u2}" alt="Latest photo, ${day(last.at)}"><figcaption class="muted small">${day(last.at)}</figcaption></figure>` : ''}</div>` : ''}
    <p class="small" style="margin:0" id="skLight">${esc(X.lightMsg || 'Same spot, same light, same time of day, no filter. Once a week is plenty.')}</p>
    <label class="cta sk-file">Take this week's photo<input type="file" id="skFile" accept="image/*" capture="user" hidden></label>
    ${s.photos.length ? '<button type="button" class="linkbtn del" data-skdelall>Delete all my skin photos</button>' : ''}`;

  $('#skDoctor').innerHTML = `<div class="card-head"><b>When to see a skin doctor</b></div><ul class="sk-list">${K.SEE_A_DOCTOR.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
    <p class="muted small" style="margin:0">This log is a record for you. It does not check your skin for conditions, and it does not measure hydration or vitamins: no phone camera can.</p>`;
}

function onClick(e) {
  const s = st(), r = e.target.closest('[data-skrate]');
  if (r) { const [id, v] = r.dataset.skrate.split('|'); (X.draft ||= {})[id] = +v; return renderSkin(); }
  if (e.target.closest('[data-sksave]')) {
    if (!X.draft || !Object.keys(X.draft).length) return X.toast('Tap a number for at least one line first.');
    s.ratings.push({ at: Date.now(), r: { ...X.draft } }); if (s.ratings.length > 200) s.ratings.shift();
    X.draft = null; X.persist(); renderSkin(); return X.toast('Saved. See you next week.');
  }
  if (e.target.closest('[data-skdelall]') && (typeof confirm !== 'function' || confirm('Delete all your skin photos from this phone?'))) {
    Promise.all(s.photos.map(p => del(p.id))).then(() => { s.photos = []; X.lightMsg = ''; X.persist(); renderSkin(); X.toast('Photos deleted'); });
  }
}
async function onChange(e) {
  const s = st(), c = e.target.closest('[data-skstep]');
  if (c) { const [part, step] = c.dataset.skstep.split('|'), k = dayKey(Date.now()), d = (s.done[k] ||= { am: [], pm: [] }); d[part] = c.checked ? [...new Set([...(d[part] || []), step])] : (d[part] || []).filter(x => x !== step);
    for (const key of Object.keys(s.done)) if (Date.now() - new Date(key).getTime() > 120 * DAY) delete s.done[key];
    X.persist(); return renderSkin(); }
  if (e.target.id === 'skFile' && e.target.files?.[0]) {
    try {
      const { blob, light } = await shrink(e.target.files[0]), chk = K.lightCheck(light, s.photos[0]?.light ?? null);
      X.lightMsg = chk.text;
      if (!chk.ok && light >= 60 && light <= 215) { /* different light: keep it, but say so */ }
      else if (!chk.ok) { renderSkin(); return X.toast('Photo not saved: check the light and try again.'); }
      const id = `p${Date.now()}`; await put(id, blob); s.photos.push({ id, at: Date.now(), light: Math.round(light) }); X.persist(); renderSkin(); X.toast('Photo saved on this phone');
    } catch { X.toast('Couldn\'t read that photo. Try again.'); }
  }
}
