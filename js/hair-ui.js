// Hair screen (Longevity tab): profile, care plan, comb count, pull test guide, optional parting photos, the person's own
// patterns, and the doctor card. Logic in js/hair.js. Everything stays on this phone: answers and counts in the app
// store (so they are in the backup file and in "Delete all my data"); photos only if the person chooses to keep them,
// in this phone's own storage (IndexedDB 'shred_hair'), never uploaded and never in the backup file.
// Cycle dates are read from the encrypted cycle store only while drawing, only when she turns it on, and never stored.
import * as H from './hair.js';
import * as B from './bloods.js';
import { LEVELS } from './beauty/evidence.js';
import { beauty, isMinor } from './beauty/profile.js';

let X = null, editing = false, starts = null, sessionPhoto = '';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
// Stored in the shared beauty profile: S.beauty.hair (js/beauty/profile.js), next to S.beauty.skin.
const st = () => { const h = beauty(X.S).hair; h.profile ||= {}; h.counts ||= []; h.pulls ||= []; h.photos ||= []; return h; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/* ---------- Photo storage (only when "keep photos" is on) ---------- */
const db = () => new Promise((res, rej) => { const r = indexedDB.open('shred_hair', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const put = async (id, blob) => { const d = await db(); await new Promise((res, rej) => { const t = d.transaction('photos', 'readwrite'); t.objectStore('photos').put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); d.close(); };
const get = async id => { const d = await db(); const v = await new Promise((res, rej) => { const r = d.transaction('photos').objectStore('photos').get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); d.close(); return v; };
const clearAll = async () => { const d = await db(); await new Promise(res => { const t = d.transaction('photos', 'readwrite'); t.objectStore('photos').clear(); t.oncomplete = res; t.onerror = res; }); d.close(); };
async function shrink(file) {
  const img = await createImageBitmap(file), w = 480, h = Math.round(img.height / img.width * w), c = document.createElement('canvas');
  c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  let s = 0, n = 0; const px = g.getImageData(0, 0, w, h).data; for (let i = 0; i < px.length; i += 16) { s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; n++; }
  return { blob: await new Promise(r => c.toBlob(r, 'image/jpeg', 0.75)), light: n ? s / n : 0 };
}

export function initHair(x) {
  X = x;
  $('#hair').addEventListener('click', onClick);
  $('#hair').addEventListener('change', onChange);
}

const region = () => H.regionOf({ shopsIn: X.S.profile?.shopsIn, city: X.place?.()?.name || X.S.prefs?.prayer?.city });
const minor = () => isMinor(X.S);
/** Last 7 days of food against targets (js/nutrition.js through X.N); false when there is no food log or no targets. */
function foodLow(endAt = Date.now()) {
  try { const t = X.N?.targets(X.S.profile); if (!t) return null; const days = [0, 1, 2, 3, 4, 5, 6].map(i => X.N.dayTotals(X.S.food?.log || [], endAt - i * DAY)); return days.filter(d => d.items.length).length >= 4 ? H.lowFood(days, t) : null; } catch { return null; }
}
/** Weekly sources for the pattern engine, from the app's own logs. */
function sources() {
  const s = st(), out = {};
  if (s.useCycle && starts) out.starts = starts;
  if (X.S.food?.log?.length) { const fw = {}; const first = Math.min(...X.S.food.log.map(e => e.at)); for (let t = Date.now(); t > first - 7 * DAY; t -= 7 * DAY) { const v = foodLow(t); if (v != null) fw[H.weekKey(t)] = v; } out.foodWeeks = fw; }
  if ((X.S.readiness || []).length) { const by = {}; for (const r of X.S.readiness) (by[H.weekKey(r.at)] ||= []).push(r);
    const ww = {}; for (const [k, xs] of Object.entries(by)) if (xs.length >= 3) { const a = f => xs.reduce((p, r) => p + (+r[f] || 0), 0) / xs.length; ww[k] = a('sleepQ') >= 5 || a('stress') >= 5; } out.wellWeeks = ww; }
  return out;
}

export async function renderHair() {
  const s = st(), p = s.profile, reg = region(), kid = minor();
  // Pre-fill the water answer for the UAE and the Gulf (they can change it).
  const pre = H.waterPrefill(reg); if (pre && p.water == null) { s.profile = H.answer(p, 'water', pre.value); s.waterPrefilled = true; X.persist(); }
  const prof = s.profile, todo = H.missing(prof), flags = H.redFlags(prof, s.counts);
  if (s.useCycle) { try { starts = await X.periodStarts?.(); } catch { starts = null; } } else starts = null;

  // Doctor card first when a red flag applies.
  $('#hrFlags').hidden = !flags.length;
  $('#hrFlags').innerHTML = flags.length ? `<div class="card-head"><b>Please see a doctor about this</b></div>
    <ul class="sk-list">${flags.map(f => `<li class="small">${esc(H.DOCTOR_LINES[f])}</li>`).join('')}</ul>
    <p class="small" style="margin:0">${kid ? 'Tell a parent or carer, and see a doctor. ' : ''}A dermatologist (skin and hair doctor) is usually the right person; a GP or family doctor can start with blood tests. Take this page with you. The tips below are general care while you wait for advice.</p>` : '';

  $('#hrMinor').hidden = !kid; $('#hrMinor').innerHTML = kid ? `<p class="small" style="margin:0">${esc(H.MINOR_NOTE)}</p>` : '';

  const open = editing || todo.length;
  $('#hrProfile').innerHTML = `<div class="card-head"><b>Your hair profile</b><span class="muted small">${todo.length ? `${H.QUESTIONS.length - todo.length} of ${H.QUESTIONS.length} answered` : 'done'}</span></div>
    ${open ? H.QUESTIONS.map(q => `<div class="hr-q"><span class="small"><b>${esc(q.q)}</b></span><div class="chips-wrap" role="group" aria-label="${esc(q.q)}">${q.options.map(o => { const on = [].concat(prof[q.id] ?? []).includes(o.id); return `<button type="button" class="mchip${on ? ' on' : ''}" aria-pressed="${on}" data-hrq="${q.id}|${o.id}">${esc(o.label)}</button>`; }).join('')}</div>
      ${q.id === 'water' && s.waterPrefilled && pre ? `<p class="muted small" style="margin:0" id="hrWaterWhy">${esc(pre.why)}</p>` : ''}</div>`).join('')
      + (todo.length ? '' : '<button type="button" class="cta" data-hrdone>Done</button>')
      : `<p class="small" style="margin:0">Answers saved on this phone.</p><button type="button" class="linkbtn" data-hredit>Change answers</button>`}`;

  const cards = todo.length > 4 ? [] : H.plan(prof, { region: reg, minor: kid, lowFood: !!foodLow() });
  $('#hrPlan').innerHTML = `<div class="card-head"><b>Your hair care plan</b><span class="muted small">ordered by how strong the evidence is</span></div>
    ${cards.length ? cards.map(c => `<div class="hr-card" data-card="${c.id}"><b>${esc(c.title)}</b><span class="small">${esc(c.text)}</span>
      <span class="hr-ev ${c.level}">${esc(LEVELS[c.level].label)}</span>
      <details class="small"><summary>Why you're seeing this</summary><p style="margin:4px 0">${esc(c.why)}</p><p class="muted" style="margin:0">Source: ${esc(c.source)}</p></details></div>`).join('')
      : '<p class="muted small" style="margin:0" id="hrPlanNeed">Answer the questions above to see your plan.</p>'}
    ${cards.length && !kid ? '<p class="muted small" style="margin:0">Products are suggested by ingredient, not brand. This plan has no paid placements.</p>' : ''}`;

  const hasDish = id => !!X.N?.DISH?.[id], fs = H.foods(prof, hasDish);
  $('#hrFood').innerHTML = `<div class="card-head"><b>Foods with protein, iron or vitamin D</b><span class="muted small">from the app's food list</span></div>
    <div class="chips-wrap">${fs.map(f => `<span class="mchip">${esc(f.name)} <span class="muted">${f.why.map(w => ({ iron: 'iron', protein: 'protein', vitD: 'vitamin D' }[w])).join(', ')}</span></span>`).join('')}</div>
    <p class="muted small" style="margin:0">Hair needs enough protein and iron, like the rest of your body. No single food makes the difference. Log meals in Nutrition and the app can show your own patterns here.</p>`;

  const tr = H.countTrend(s.counts), pts = H.chart(s.counts, 300, 90), due = H.countDue(s.counts);
  $('#hrComb').innerHTML = `<div class="card-head"><b>60-second comb count</b><span class="muted small">${due ? 'once a week' : 'done this week'}</span></div>
    <ol class="small" style="margin:0;padding-left:18px">${H.COMB_HOW.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    ${pts.length > 1 ? `<svg viewBox="-6 -6 312 102" class="hr-chart" role="img" aria-label="Your weekly comb counts"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${pts.map(q => `${q.x},${q.y}`).join(' ')}"/>${pts.map(q => `<circle cx="${q.x}" cy="${q.y}" r="3"><title>${day(q.at)}: ${q.n}</title></circle>`).join('')}</svg>` : ''}
    ${s.counts.length ? `<p class="small" style="margin:0" id="hrTrend">Last count ${s.counts[s.counts.length - 1].n} on ${day(s.counts[s.counts.length - 1].at)}.${tr ? ` Your first weeks averaged ${tr.first}; your latest weeks ${tr.last} (${tr.dir === 'up' ? 'higher' : tr.dir === 'down' ? 'lower' : 'about the same'}).` : ''}</p>` : ''}
    <div class="lg-row"><label class="field">Hairs counted<input id="hrCount" type="number" inputmode="numeric" min="0" max="500" step="1"></label><button type="button" class="cta" data-hrcount>Save count</button></div>
    <p class="muted small" style="margin:0">${esc(H.COMB_NOTE)}</p>`;

  const lastPull = s.pulls[s.pulls.length - 1];
  $('#hrPull').innerHTML = `<details><summary><b>Pull check: a rough guide</b></summary>
    <ol class="small" style="margin:6px 0;padding-left:18px">${H.PULL_HOW.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <p class="muted small" style="margin:0">${esc(H.PULL_NOTE)}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-hrpull="few">A few came away</button><button type="button" class="ghost" data-hrpull="many">More than 5 each time</button></div>
    ${lastPull ? `<p class="small" style="margin:0" id="hrPullLast">Last time (${day(lastPull.at)}): ${lastPull.r === 'many' ? 'more than 5 each time. Show your doctor.' : 'a few.'}</p>` : ''}</details>`;

  const first = s.photos[0], last = s.photos[s.photos.length - 1];
  const url = async ph => { try { const b = await get(ph.id); return b ? URL.createObjectURL(b) : ''; } catch { return ''; } };
  const [u1, u2] = s.keepPhotos ? await Promise.all([first ? url(first) : '', last && last !== first ? url(last) : '']) : ['', ''];
  $('#hrPhoto').innerHTML = `<div class="card-head"><b>Parting and hairline photo</b><span class="muted small">optional</span></div>
    <p class="small" style="margin:0">Same spot, same light, same parting, once a month. The app checks the light only. It cannot measure how thick your hair is from a photo.</p>
    <label class="check"><input type="checkbox" data-hrkeep ${s.keepPhotos ? 'checked' : ''}> Keep my photos on this phone to compare side by side</label>
    ${s.keepPhotos && first ? `<div class="sk-pair"><figure><img src="${u1}" alt="First photo, ${day(first.at)}"><figcaption class="muted small">${day(first.at)}</figcaption></figure>${u2 ? `<figure><img src="${u2}" alt="Latest photo, ${day(last.at)}"><figcaption class="muted small">${day(last.at)}</figcaption></figure>` : ''}</div>` : ''}
    ${!s.keepPhotos && sessionPhoto ? `<figure><img src="${sessionPhoto}" alt="The photo you just took"><figcaption class="muted small">Not saved. Turn on "keep my photos" to compare over time.</figcaption></figure>` : ''}
    <p class="small" style="margin:0" id="hrLight">${esc(X.hairLight || (s.keepPhotos ? 'Photos stay on this phone and are not in the backup file.' : 'Off: only the date and the light reading are saved, not the photo.'))}</p>
    <label class="cta sk-file">Take a photo<input type="file" id="hrFile" accept="image/*" capture="environment" hidden></label>`;

  // Patterns: only after enough weeks, always with the number of weeks behind them.
  const pat = s.counts.length >= H.PATTERN_MIN_WEEKS ? H.patterns(s.counts, sources()) : {};
  const line = (name, r, a, b) => r ? `<li class="small"><b>${name}:</b> ${a} your count averaged ${r.inGroup.avg} (${r.inGroup.n} weeks); ${b} ${r.other.avg} (${r.other.n} weeks). Based on ${r.weeks} weeks.</li>` : '';
  const lines = [line('Cycle', pat.cycle, 'in the first week of your cycle', 'in other weeks'), line('Food', pat.food, '6 to 14 weeks after a week of eating well below your targets,', 'otherwise'), line('Sleep and stress', pat.sleepStress, 'in weeks of poor sleep or high stress', 'in other weeks')].filter(Boolean);
  const bl = B.latestAll(X.S.longevity?.bloods || [], X.S.profile?.sex).filter(r => ['ferritin', 'vitd', 'tsh'].includes(r.entry.id));
  const countNear = t => { const c = s.counts.filter(x => Math.abs(x.at - t) <= 14 * DAY).sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t))[0]; return c ? ` Your comb count nearest that date: ${c.n}.` : ''; };
  $('#hrLinks').innerHTML = `<div class="card-head"><b>Your own patterns</b><span class="muted small">${s.counts.length} week${s.counts.length === 1 ? '' : 's'} of counts</span></div>
    ${lines.length ? `<ul class="sk-list">${lines.join('')}</ul><p class="muted small" style="margin:0">${esc(H.PATTERN_NOTE)}</p>`
      : `<p class="muted small" style="margin:0" id="hrPatNeed">Patterns show after at least ${H.PATTERN_MIN_WEEKS} weekly counts${s.counts.length < H.PATTERN_MIN_WEEKS ? ` (you have ${s.counts.length})` : ', with enough weeks on both sides of a comparison'}. They compare your count with your food log, sleep and stress check-ins${X.S.profile?.sex === 'female' ? ' and, if you allow it, your cycle log' : ''}.</p>`}
    ${X.S.profile?.sex === 'female' ? `<label class="check"><input type="checkbox" data-hrcycle ${s.useCycle ? 'checked' : ''}> Use my cycle log for these patterns</label>${s.useCycle && !starts ? '<p class="muted small" style="margin:0">Your cycle log isn\'t available: turn on cycle tracking in the Cycle tab first.</p>' : ''}` : ''}
    <span class="eyebrow">Blood results</span>
    ${bl.length ? bl.map(r => `<p class="small" style="margin:0"><b>${esc(r.marker.name)}</b> ${B.show(r.marker, r.entry.unit, r.entry.si)} ${esc(r.entry.unit)} on ${day(r.entry.at)}: ${esc(r.text)}${countNear(r.entry.at)}</p>`).join('')
      : '<p class="muted small" style="margin:0">No ferritin, vitamin D or thyroid (TSH) results yet. If your doctor tests them, add them in the blood test log.</p>'}
    <button type="button" class="linkbtn" data-hrbloods>Add a blood result</button>`;

  // Under 18: tips only (compliance review): no self-checks, photos, patterns or blood results.
  for (const id of ['hrComb', 'hrPull', 'hrPhoto', 'hrLinks']) $('#' + id).hidden = kid;
  $('#hrDoctor').innerHTML = `<div class="card-head"><b>When to see a doctor</b></div><ul class="sk-list">${['patches', 'sudden', 'scalpSore', 'brows', 'hairline', 'hormone', 'long'].map(k => `<li class="small">${esc(H.DOCTOR_LINES[k])}</li>`).join('')}<li class="small">Shedding with tiredness, feeling cold, weight change you did not plan, or after a new medicine.</li></ul>
    <p class="muted small" style="margin:0">This page is general hair care, not medical advice. It does not check your hair or scalp for any condition.</p>`;
}

function onClick(e) {
  const s = st(), q = e.target.closest('[data-hrq]');
  if (q) { const [id, opt] = q.dataset.hrq.split('|'), qq = H.QUESTIONS.find(x => x.id === id);
    s.profile = qq.type === 'many' ? H.toggle(s.profile, id, opt) : H.answer(s.profile, id, opt);
    if (id === 'water') s.waterPrefilled = false;
    X.persist(); return renderHair(); }
  if (e.target.closest('[data-hredit]')) { editing = true; return renderHair(); }
  if (e.target.closest('[data-hrdone]')) { editing = false; renderHair(); return X.toast('Saved. Your plan is below.'); }
  if (e.target.closest('[data-hrcount]')) {
    const next = H.logCount(s.counts, $('#hrCount').value); if (!next) return X.toast('Type the number of hairs, from 0 to 500.');
    s.counts = next; X.persist(); renderHair(); return X.toast('Count saved for this week.');
  }
  const pl = e.target.closest('[data-hrpull]');
  if (pl) { s.pulls.push({ at: Date.now(), r: pl.dataset.hrpull }); if (s.pulls.length > 50) s.pulls.shift(); X.persist(); renderHair(); return X.toast(pl.dataset.hrpull === 'many' ? 'Saved. Please show your doctor rather than repeating the check.' : 'Saved.'); }
  if (e.target.closest('[data-hrbloods]')) return X.go?.('longevity');
}
async function onChange(e) {
  const s = st();
  if (e.target.matches('[data-hrkeep]')) {
    if (!e.target.checked && s.photos.some(p => p.kept) && typeof confirm === 'function' && !confirm('Delete your saved hair photos from this phone?')) { e.target.checked = true; return; }
    s.keepPhotos = e.target.checked;
    if (!s.keepPhotos) { try { await clearAll(); } catch {} s.photos = s.photos.map(p => ({ id: p.id, at: p.at, light: p.light })); }
    X.persist(); return renderHair();
  }
  if (e.target.matches('[data-hrcycle]')) { s.useCycle = e.target.checked; X.persist(); return renderHair(); }
  if (e.target.id === 'hrFile' && e.target.files?.[0]) {
    try {
      const { blob, light } = await shrink(e.target.files[0]), chk = H.lightCheck(light, s.photos[0]?.light ?? null);
      X.hairLight = chk.text;
      if (!chk.ok && (light < 60 || light > 215)) { renderHair(); return X.toast('Photo not saved: check the light and try again.'); }
      const id = `h${Date.now()}`;
      if (s.keepPhotos) { await put(id, blob); s.photos.push({ id, at: Date.now(), light: Math.round(light), kept: true }); }
      else { s.photos.push({ id, at: Date.now(), light: Math.round(light) }); sessionPhoto = URL.createObjectURL(blob); }
      X.persist(); renderHair(); X.toast(s.keepPhotos ? 'Photo saved on this phone' : 'Light checked. The photo was not saved.');
    } catch { X.toast('Couldn\'t read that photo. Try again.'); }
  }
}
