// Skin Log screen: progress photos (kept in this phone's own storage), morning and evening routine, weekly
// self-ratings and a sunscreen prompt. Logic in js/skin.js. Nothing is uploaded, and the app never grades a photo.
import * as K from './skin.js';
import * as Z from './skinzones.js';
import * as C from './skincare.js';
import * as BP from './beauty/profile.js';
import * as FO from './beauty/focus.js'; // today's focus and the red-flag sources (14 Dec 2026 5/5 work (skin))
import * as BL from './bloods.js';
import * as RU from './skinroutine-ui.js'; // personal routine, tracker and weak-link loop (2026-12-10)
import * as SC from './skinscan.js'; // guided face scan: saved, good-quality scans only (19 Dec 2026)
import { idbRequest, deleteAll } from './scanprivacy.js';
import { skinSummary } from './skin-summary.js'; // one ranked summary (23 Dec 2026)
import { buildRoutine, missing as routineMissing } from './skinroutine.js';
import { heldActives } from './skin-rules.js';

let X = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const st = () => (X.S.skin ||= { ratings: [], done: {}, photos: [] }); // photos: [{ id, at, light }] (the pictures themselves are in IndexedDB)
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/* ---------- Photo storage: IndexedDB on this phone ---------- */
// Errors reject (19 Dec 2026): a failed write or delete is never reported as done.
const req = (mode, fn) => idbRequest('shred_skin', 'photos', mode, fn);
const put = (id, blob) => req('readwrite', s => s.put(blob, id));
const get = id => req('readonly', s => s.get(id));
const del = id => req('readwrite', s => s.delete(id));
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
async function focusInputs(uv) {
  const S = X.S, kid = BP.isMinor(S), sk = BP.beauty(S).skin || {}, today = dayKey(Date.now());
  let cyc; if (S.profile?.sex === 'female' && !kid) { cyc = null; try { const m = await import('./cycle/ui.js'), inp = await m.hormoneInputs?.(); if (inp?.nextStart) cyc = { day: null, daysToNext: Math.round((new Date(`${inp.nextStart}T12:00`) - new Date(`${today}T12:00`)) / DAY) }; else if (inp === null) cyc = undefined; } catch { cyc = undefined; } }
  const acne = [].concat(sk.routine?.answers?.concerns || []).includes('breakouts'); // her own answer in the Skin routine
  const trained = (S.sessions || []).some(x => !x.demo && Number.isFinite(x?.at) && dayKey(x.at) === today);
  return { ...FO.gather(S, { N: X.N, uv, bloods: BL.latestAll(S.longevity?.bloods || [], S.profile?.sex) }), minor: kid, acne, cycle: cyc, trainedToday: trained };
}
async function focusHTML(uv, inputs = null, folded = false) {
  try {
    const f = FO.focus('skin', inputs || await focusInputs(uv));
    const cards = f.cards.filter(c => c.id !== 'sun'); // the sun line is already the card above
    // With a summary above, today's cards sit behind one fold so the page stays short (23 Dec 2026).
    const open = folded ? '<details id="skFocusFold"><summary class="linkbtn small">More from today\'s logs</summary>' : '', close = folded ? '</details>' : '';
    return `${open}<div class="stack" id="skFocus" style="gap:6px"><span class="eyebrow">Today's focus, from your own logs</span>
      ${cards.length ? cards.map(c => { const m = String(c.text).match(/^.*?[.!?](\s|$)/), line = m ? m[0].trim() : c.text, rest = String(c.text).slice(line.length).trim(); // one short line, the rest under "More", no evidence-level label (same as the hair cards, QK 10 Dec 2026)
        return `<div class="hr-card" data-focus="${c.id}"><b>${esc(c.title)}</b><span class="small">${esc(line)}</span>
        <details class="small"><summary class="linkbtn small">More</summary>${rest ? `<p style="margin:4px 0">${esc(rest)}</p>` : ''}<p class="muted" style="margin:4px 0">Why: it comes from your own logs today.${c.basis === 'J' ? '<span data-srcs> When to show it is our judgement, not a study.</span>' : ''}</p><p class="muted" data-srcs style="margin:0">Source: ${esc(c.source || 'our judgement')}</p></details></div>`; }).join('')
        : '<p class="muted small" style="margin:0" id="skFocusNone">Nothing else in today\'s logs changes your routine.</p>'}
      ${f.unknown.length ? `<p class="muted small" style="margin:0" id="skFocusUnknown">Not known today: ${esc(f.unknown.join('; '))}.</p>` : ''}
      <details class="small"><summary data-srcs class="linkbtn small">What studies did not find</summary><ul class="sk-list">${f.honest.map(x => `<li class="small muted">${esc(x)}</li>`).join('')}</ul></details></div>${close}`;
  } catch { return ''; }
}

/** The ranked summary (js/skin-summary.js): what we see, what may be contributing, what to try, when to see a dermatologist. */
function summaryHTML(inputs) {
  const S = X.S, sk = BP.beauty(S).skin || {}, r = sk.routine || {}, checks = SC.usableChecks(S.skinCheck?.checks || []);
  if (!checks.length) return '';
  const a = r.answers ? BP.routineAnswers(S) : null, ready = a && !routineMissing(a).length; // never the saved answers alone: pregnant may have been said elsewhere since
  const routine = ready ? buildRoutine(a, { minor: BP.isMinor(S), check: checks[checks.length - 1], adjust: r.adjust || [], now: Date.now(), held: heldActives(BP.conditions(S)) }) : null;
  const m = skinSummary({ checks, inputs, answers: a, routine, flags: BP.conditions(S), minor: BP.isMinor(S), adjust: r.adjust || [] });
  if (m.empty) return '';
  const li = (xs, f) => xs.map(x => `<li class="small">${f(x)}</li>`).join('');
  return `<details class="sk-short" id="sksFold"><summary><b>Your skin, in short</b></summary><div class="stack">
    <span class="eyebrow">What we see</span><ul class="sk-list" id="sksSee">${li(m.see, x => `${esc(x.text)}${x.change ? ` <span class="muted">(${esc(x.change)})</span>` : ''}`) || '<li class="small">No visible sign stood out.</li>'}</ul>
    ${m.since ? `<p class="muted small" style="margin:0" id="sksSince">${esc(m.since)}</p>` : ''}
    <span class="eyebrow">What may be contributing</span>${m.may.length ? `<ul class="sk-list" id="sksMay">${li(m.may, x => esc(x.text))}</ul>` : '<p class="small" style="margin:0" id="sksMay">Nothing in your logs stands out today.</p>'}
    ${m.unknown.length ? `<p class="muted small" style="margin:0" id="sksUnknown">Not known today: ${esc(m.unknown.join(', '))}.</p>` : ''}
    <span class="eyebrow">Try for 4 weeks</span><ol class="sk-list" id="sksTry">${li(m.try, x => `${esc(x.text)}${x.go ? ` <button type="button" class="linkbtn small" data-go="${x.go}">Start</button>` : ''}`)}</ol>
    <p class="small" style="margin:0" id="sksRecheck">${esc(m.recheck.text)}</p>
    ${m.learned.length ? `<span class="eyebrow">What your skin responded to</span><ul class="sk-list" id="sksLearned">${m.learned.map(x => `<li class="small" data-skslearn="${esc(x.result)}">${esc(x.text)} <button type="button" class="linkbtn small" data-srundo="${esc(x.id)}">Take it out</button></li>`).join('')}</ul>` : ''}
    <details class="small"><summary data-srcs class="linkbtn small">Why and sources</summary><ul class="sk-list">${[...m.may, ...m.try].map(x => `<li class="small muted">${esc(x.text.split(':')[0])}: ${x.basis === 'J' ? 'our judgement. ' : ''}${esc(x.source)}</li>`).join('')}</ul></details>
    <p class="muted small" style="margin:0" id="sksFooter">${esc(m.footer)}</p></div></details>
    <details id="sksDoctor"><summary class="linkbtn small">See a dermatologist if</summary><ul class="sk-list">${li([...m.doctor, ...m.doctorMore], esc)}</ul></details>`;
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
  focusInputs(uv).then(async inputs => {
    const sum = $('#skSummary'), h = summaryHTML(inputs);
    if (sum) { sum.innerHTML = h; sum.hidden = !h; }
    const el = $('#skFocusSlot'); if (el) el.innerHTML = await focusHTML(uv, inputs, !!h);
  }).catch(() => {});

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
      <p class="small" style="margin:4px 0">${esc(FO.SEE_WHO)}</p><details class="small"><summary data-srcs class="linkbtn small">Where this comes from</summary><ul class="sk-list">${K.SEE_A_DOCTOR_KEYS.map(k => `<li class="small muted">${esc(FO.RED_FLAG_SOURCES.skin[k].source)}</li>`).join('')}</ul></details></details>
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
/** The "Use" and "Avoid" lists for this person and their last good scan. */
export function useAvoidFor(S, c = null, table = null) {
  const t = BP.skinType(S), pregnant = BP.isPregnant(S), planning = BP.avoidsProducts(S) && !pregnant;
  const rec = BP.forPlanning(C.recommend({ type: t.type, sensitive: t.sensitive, typeWhy: t.why, concerns: c ? C.concernsFrom(c.zones) : {}, pregnant, minor: BP.isMinor(S), rx: BP.routineAnswers(S).rx, held: heldActives(BP.conditions(S)) }), S);
  return Z.useAvoid(rec, table, { pregnant, planning, sensitive: t.sensitive, type: t.type });
}
function renderPhotoCheck() {
  const el = $('#skPhotoCheck'); if (!el) return;
  // Only saved, good-quality scans feed the map, the table and the use / avoid list (QK final brief §5, 19 Dec 2026).
  const c = SC.usableChecks(X.S.skinCheck?.checks || []).slice(-1)[0] || null, table = c ? Z.zoneTable(c.zones) : null;
  const ua = useAvoidFor(X.S, c, table), warn = ua.avoid.filter(x => /pregnan|baby|breastfeed|under 18|doctor/i.test(x)); // 30 Dec 2026: the lists are one tap away; a warning about this person stays open
  const cell = (row, col) => { if (!row || row[col.id] == null) return '<td class="muted">–</td>'; return `<td class="${LVL(row[col.id])}">${col.counted ? `${row.breakoutCount ?? 0}` : Z.word(row[col.id])}</td>`; };
  el.innerHTML = `<div class="card-head"><b>Scan face</b><span class="muted small">on this phone</span></div>
    <button type="button" class="cta" data-go="skincheck" id="lgSkinCheck" data-scanface>Scan face</button>
    <p class="small" id="skLast" style="margin:0">${c ? `Last scan ${day(c.at)}: ${esc(SC.shortLine(c.zones))}` : 'No saved scans yet.'}</p>
    <div class="btn-row sc-links"><button type="button" class="linkbtn small" data-go="skinroutine">Your routine ›</button><button type="button" class="linkbtn small" data-go="skincheck">History and skin type ›</button></div>
    ${warn.map(x => `<p class="small sk-warn" style="margin:0"><b>Avoid:</b> ${esc(x)}</p>`).join('')}
    <details id="skUaFold"><summary class="linkbtn small">Use and avoid</summary>
    ${table ? `<details id="skZoneFold"><summary class="linkbtn small">Zones from your last scan</summary><div class="sk-zwrap">${mapSVG(table)}
      <table class="sk-ztable" id="skZones"><thead><tr><th scope="col"><span class="sr-only">Zone</span></th>${Z.COLS.map(col => `<th scope="col">${esc(col.label)}</th>`).join('')}</tr></thead>
        <tbody>${Z.MAP_ZONES.map(z => `<tr data-zone="${z.id}"><th scope="row">${esc(z.label)}</th>${Z.COLS.map(col => cell(table[z.id], col)).join('')}</tr>`).join('')}</tbody></table></div></details>` : ''}
    <div class="grid2 sk-ua"><div class="stack" style="gap:4px" id="skUse"><span class="eyebrow">Use</span><ul class="sk-list">${ua.use.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul></div>
      <div class="stack" style="gap:4px" id="skAvoid"><span class="eyebrow">Avoid</span><ul class="sk-list">${ua.avoid.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul></div></div></details>`;
}

function onClick(e) {
  // "Scan face" opens the camera on arrival (js/skincheck-ui.js reads this once, within a few seconds of the tap).
  if (e.target.closest('[data-scanface]')) globalThis.__qkScanIntent = { kind: 'face', at: Date.now() };
  if (RU.onCardClick(e)) return renderSkin();
  const s = st(), r = e.target.closest('[data-skrate]');
  if (r) { const [id, v] = r.dataset.skrate.split('|'); (X.draft ||= {})[id] = +v; return renderSkin(); }
  if (e.target.closest('[data-sksave]')) {
    if (!X.draft || !Object.keys(X.draft).length) return X.toast('Tap a number for at least one line first.');
    s.ratings.push({ at: Date.now(), r: { ...X.draft } }); if (s.ratings.length > 200) s.ratings.shift();
    X.draft = null; X.persist(); renderSkin(); return X.toast('Saved. See you next week.');
  }
  if (e.target.closest('[data-skdelall]') && (typeof confirm !== 'function' || confirm('Delete all your skin photos from this phone?'))) {
    // Only what was really deleted leaves the list; a failed delete says so (19 Dec 2026: it used to say "Photos deleted" anyway).
    const keep = []; deleteAll(s.photos.map(p => () => del(p.id).catch(e => { keep.push(p); throw e; }))).then(r => {
      s.photos = keep; X.lightMsg = ''; X.persist(); renderSkin();
      X.toast(r.ok ? 'Photos deleted' : `${r.failed} photo${r.failed === 1 ? '' : 's'} could not be deleted. Try again.`);
    });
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
