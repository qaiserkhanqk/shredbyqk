// Skin Log screen: progress photos (kept in this phone's own storage), morning and evening routine, weekly
// self-ratings and a sunscreen prompt. Logic in js/skin.js. Nothing is uploaded, and the app never grades a photo.
import * as K from './skin.js';
import * as Z from './skinzones.js';
import * as C from './skincare.js';
import * as BP from './beauty/profile.js';
import * as FO from './beauty/focus.js'; // today's focus and the red-flag sources (14 Dec 2026 5/5 work (skin))
import * as BL from './bloods.js';
import * as RU from './skinroutine-ui.js'; // personal routine, tracker and weak-link loop (2026-12-10)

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
  RU.initSkinRoutine(x);
  $('#skin').addEventListener('click', onClick);
  $('#skin').addEventListener('change', onChange);
}
/** Where they are, for the sun estimate: the prayer-times city or location if set, otherwise unknown. */
const place = () => X.place?.() || null;

/** Today's focus (js/beauty/focus.js). Cycle: only the days to her next expected period, read through the cycle
 *  module's own consent check while drawing; never stored, never synced. */
async function focusHTML(uv) {
  try {
    const S = X.S, kid = BP.isMinor(S), sk = BP.beauty(S).skin || {}, today = dayKey(Date.now());
    let cyc; if (S.profile?.sex === 'female' && !kid) { cyc = null; try { const m = await import('./cycle/ui.js'), inp = await m.hormoneInputs?.(); if (inp?.nextStart) cyc = { day: null, daysToNext: Math.round((new Date(`${inp.nextStart}T12:00`) - new Date(`${today}T12:00`)) / DAY) }; else if (inp === null) cyc = undefined; } catch { cyc = undefined; } }
    const acne = [].concat(sk.routine?.answers?.concerns || []).includes('breakouts'); // her own answer in the Skin routine
    const trained = (S.sessions || []).some(x => !x.demo && Number.isFinite(x?.at) && dayKey(x.at) === today);
    const f = FO.focus('skin', { ...FO.gather(S, { N: X.N, uv, bloods: BL.latestAll(S.longevity?.bloods || [], S.profile?.sex) }), minor: kid, acne, cycle: cyc, trainedToday: trained });
    const cards = f.cards.filter(c => c.id !== 'sun'); // the sun line is already the card above
    return `<div class="stack" id="skFocus" style="gap:6px"><span class="eyebrow">Today's focus, from your own logs</span>
      ${cards.length ? cards.map(c => { const m = String(c.text).match(/^.*?[.!?](\s|$)/), line = m ? m[0].trim() : c.text, rest = String(c.text).slice(line.length).trim(); // one short line, the rest under "More", no evidence-level label (same as the hair cards, QK 10 Dec 2026)
        return `<div class="hr-card" data-focus="${c.id}"><b>${esc(c.title)}</b><span class="small">${esc(line)}</span>
        <details class="small"><summary class="linkbtn small">More</summary>${rest ? `<p style="margin:4px 0">${esc(rest)}</p>` : ''}<p class="muted" style="margin:4px 0">Why: it comes from your own logs today.${c.basis === 'J' ? ' When to show it is our judgement, not a study.' : ''}</p><p class="muted" style="margin:0">Source: ${esc(c.source || 'our judgement')}</p></details></div>`; }).join('')
        : '<p class="muted small" style="margin:0" id="skFocusNone">Nothing else in today\'s logs changes your routine.</p>'}
      ${f.unknown.length ? `<p class="muted small" style="margin:0" id="skFocusUnknown">Not known today: ${esc(f.unknown.join('; '))}.</p>` : ''}
      <details class="small"><summary class="linkbtn small">What studies did not find</summary><ul class="sk-list">${f.honest.map(x => `<li class="small muted">${esc(x)}</li>`).join('')}</ul></details></div>`;
  } catch { return ''; }
}

export async function renderSkin() {
  const s = st(), now = Date.now(), today = s.done[dayKey(now)] || { am: [], pm: [] }, routine = s.routine || K.DEFAULT_ROUTINE, pl = place();
  const uv = pl ? K.uvEstimate(pl.lat, pl.lng, new Date()) : null, sun = uv == null ? null : K.sunAdvice(uv);
  renderPhotoCheck();
  $('#skSun').innerHTML = `<div class="card-head"><b>Sun right now</b>${pl ? `<span class="muted small">${esc(pl.name)}</span>` : ''}</div>
    ${sun ? `<p style="margin:0" id="skSunText">${esc(sun.text)}</p>` : '<p class="muted small" style="margin:0">Pick your city in Me &gt; Profile to see the UV here.</p>'}
    <p class="muted small" style="margin:0">Sunscreen on ${K.sunscreenDays(s.done, now)} of the last 7 days.</p>
    ${sun ? '<details><summary class="linkbtn small">More</summary><p class="muted small" style="margin:4px 0 0">Estimated for a clear sky from the sun\'s height. Cloud lowers it.</p></details>' : ''}
    <div id="skFocusSlot"></div>`;
  // Today's focus is filled in afterwards: it waits for the cycle module, and the rest of the page must not wait for it.
  focusHTML(uv).then(h => { const el = $('#skFocusSlot'); if (el) el.innerHTML = h; }).catch(() => {});

  const steps = part => routine[part].map(step => `<label class="check"><input type="checkbox" data-skstep="${part}|${esc(step)}" ${today[part]?.includes(step) ? 'checked' : ''}> ${esc(step)}</label>`).join('');
  const streak = K.routineStreak(s.done, routine, now);
  $('#skRoutine').innerHTML = RU.skinCard() ?? `<div class="card-head"><b>Today's routine</b><span class="muted small">${streak ? `${streak} day${streak > 1 ? 's' : ''} in a row` : ''}</span></div>
    <span class="eyebrow">Morning</span>${steps('am')}<span class="eyebrow">Evening</span>${steps('pm')}${RU.startHTML()}`;

  const tr = K.ratingTrend(s.ratings), due = K.ratingDue(s.ratings, now);
  const arrow = c => (c == null ? '' : c < 0 ? ' · better' : c > 0 ? ' · worse' : ' · same');
  $('#skRate').innerHTML = `<div class="card-head"><b>How is your skin this week?</b><span class="muted small">${due ? 'your own rating' : `rated ${day(s.ratings[s.ratings.length - 1].at)}`}</span></div>
    ${K.RATINGS.map(r => { const t = tr.find(x => x.id === r.id); return `<div class="sk-rate"><span class="small"><b>${r.label}</b>${t.now != null ? ` <span class="muted">${K.SCALE[t.now]}${arrow(t.change)}</span>` : ''}</span>
      <div class="ob-scale sk-scale" role="group" aria-label="${r.label}">${K.SCALE.map((l, i) => `<button type="button" data-skrate="${r.id}|${i}" aria-label="${r.label}: ${l}" class="${X.draft?.[r.id] === i ? 'on' : ''}">${i}</button>`).join('')}</div></div>`; }).join('')}
    <p class="muted small" style="margin:0">0 none · 4 severe</p>
    <button type="button" class="cta" data-sksave>Save this week</button>`;

  const first = s.photos[0], last = s.photos[s.photos.length - 1];
  const url = async p => { try { const b = await get(p.id); return b ? URL.createObjectURL(b) : ''; } catch { return ''; } };
  const [u1, u2] = await Promise.all([first ? url(first) : '', last && last !== first ? url(last) : '']);
  $('#skPhotos').innerHTML = `<div class="card-head"><b>Progress photos</b><span class="muted small">${s.photos.length ? `${s.photos.length} on this phone` : 'stay on this phone'}</span></div>
    ${first ? `<div class="sk-pair"><figure><img src="${u1}" alt="First photo, ${day(first.at)}"><figcaption class="muted small">${day(first.at)}</figcaption></figure>${u2 ? `<figure><img src="${u2}" alt="Latest photo, ${day(last.at)}"><figcaption class="muted small">${day(last.at)}</figcaption></figure>` : ''}</div>` : ''}
    <p class="small" style="margin:0" id="skLight">${esc(X.lightMsg || 'Same spot and light, once a week.')}</p>
    <label class="cta sk-file">Take this week's photo<input type="file" id="skFile" accept="image/*" capture="user" hidden></label>
    ${s.photos.length ? '<button type="button" class="linkbtn del" data-skdelall>Delete all my skin photos</button>' : ''}`;

  $('#skDoctor').innerHTML = `<details id="skDoctorFold"><summary><b>When to see a doctor</b></summary><ul class="sk-list">${K.SEE_A_DOCTOR.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
      <p class="small" style="margin:4px 0">${esc(FO.SEE_WHO)}</p><details class="small"><summary class="linkbtn small">Where this comes from</summary><ul class="sk-list">${K.SEE_A_DOCTOR_KEYS.map(k => `<li class="small muted">${esc(FO.RED_FLAG_SOURCES.skin[k].source)}</li>`).join('')}</ul></details></details>
    <p class="muted small" style="margin:0">Cosmetic guidance, not a diagnosis.</p>`;
}

/* ---------- Skin check, first card: take a photo, the four-zone map, what to use and avoid ---------- */
const LVL = v => (v == null ? 'none' : v >= 75 ? 'l3' : v >= 50 ? 'l2' : v >= 25 ? 'l1' : 'l0');
// A simple face outline; each zone is drawn where it sits on a face (left/right as in a mirror photo).
const MAP_SHAPES = {
  forehead: '<ellipse cx="60" cy="38" rx="30" ry="14"/>',
  nose: '<rect x="52" y="58" width="16" height="34" rx="8"/>',
  cheeks: '<ellipse cx="31" cy="84" rx="14" ry="17"/><ellipse cx="89" cy="84" rx="14" ry="17"/>',
  chin: '<ellipse cx="60" cy="128" rx="17" ry="10"/>',
};
function mapSVG(table) {
  return `<svg class="sk-zmap" viewBox="0 0 120 150" role="img" aria-label="Face zones from your last skin check">
    <ellipse class="sk-zface" cx="60" cy="78" rx="52" ry="70"/>
    ${Z.MAP_ZONES.map(z => { const v = table ? Z.zoneLevel(table[z.id]) : null; return `<g class="sk-z ${LVL(v)}" data-skzone="${z.id}"><title>${esc(z.label)}${v == null ? '' : `: ${Z.word(v).toLowerCase()}`}</title>${MAP_SHAPES[z.id]}</g>`; }).join('')}</svg>`;
}
function renderPhotoCheck() {
  const el = $('#skPhotoCheck'); if (!el) return;
  const checks = X.S.skinCheck?.checks || [], c = checks[checks.length - 1] || null, table = c ? Z.zoneTable(c.zones) : null;
  const t = BP.skinType(X.S), pregnant = BP.isPregnant(X.S);
  const rec = C.recommend({ type: t.type, sensitive: t.sensitive, typeWhy: t.why, concerns: c && c.lightOk !== false ? C.concernsFrom(c.zones) : {}, pregnant, minor: BP.isMinor(X.S) });
  const ua = Z.useAvoid(rec, table, { pregnant, sensitive: t.sensitive, type: t.type });
  const cell = (row, col) => { if (!row || row[col.id] == null) return '<td class="muted">–</td>'; return `<td class="${LVL(row[col.id])}">${col.counted ? `${row.breakoutCount ?? 0}` : Z.word(row[col.id])}</td>`; };
  el.innerHTML = `<div class="card-head"><b>Skin check</b><span class="muted small">${c ? new Date(c.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'on this phone'}</span></div>
    <p class="small" style="margin:0">${c ? 'Oil, pigmentation, redness and breakouts, by zone.' : 'One face photo shows oil, pigmentation, redness and breakouts by zone.'}</p>
    <div class="sk-zwrap">${mapSVG(table)}
      ${table ? `<table class="sk-ztable" id="skZones"><thead><tr><th scope="col"><span class="sr-only">Zone</span></th>${Z.COLS.map(col => `<th scope="col">${esc(col.label)}</th>`).join('')}</tr></thead>
        <tbody>${Z.MAP_ZONES.map(z => `<tr data-zone="${z.id}"><th scope="row">${esc(z.label)}</th>${Z.COLS.map(col => cell(table[z.id], col)).join('')}</tr>`).join('')}</tbody></table>`
        : '<p class="muted small" style="margin:0">Your zones show here after your first photo.</p>'}</div>
    ${c?.lightOk === false ? '<p class="small plan-short" style="margin:0">Light was not ideal in that photo. Try again by a window.</p>' : ''}
    <button type="button" class="cta" data-go="skincheck" id="lgSkinCheck">${c ? 'Take a new skin photo' : 'Take a skin photo'}</button>
    <div class="grid2 sk-ua"><div class="stack" style="gap:4px" id="skUse"><span class="eyebrow">Use</span><ul class="sk-list">${ua.use.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul></div>
      <div class="stack" style="gap:4px" id="skAvoid"><span class="eyebrow">Avoid</span><ul class="sk-list">${ua.avoid.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul></div></div>
    ${c ? '<button type="button" class="linkbtn" data-go="skincheck">More: full check, skin type and ingredients</button>' : ''}`;
}

function onClick(e) {
  if (RU.onCardClick(e)) return renderSkin();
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
