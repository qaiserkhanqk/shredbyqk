// My Bowl screen (Connected coaching brief §7; built 18 Dec 2026 when QK asked for it: "build the My Bowl screen").
// A folded card on Nutrition, above "What the app has learned" (which stays last). It saves the bowls, plates, cups and
// katoris a person eats from, then turns "how full" into millilitres with js/bowl.js. Grams come only from the person's
// scale: the app has no density table for foods yet, so it never guesses grams from volume (gramsFrom abstains).
// Every estimate says how it was worked out, its biggest uncertainty, and that it is not yet checked against weighed
// meals (bowl.js VALIDATION). Nothing here logs food or changes a target; the person uses the number as they choose.
// Loaded lazily from js/app.js on the Nutrition tab, only when BOWL_FLAGS.myBowl is on.
import { BOWL_FLAGS, KINDS, saveVessel, deleteVessel, fillVolume, gramsFrom, present, VALIDATION } from './bowl.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
const HOW = { capacity: 'I know how much it holds', marks: 'I measured fill marks', size: 'I measured its size' };
const MARK_ROWS = 3; // [J] three marks (a quarter, half and full, say) give a fill curve; more can be added later

/** What a saved vessel was measured with, in plain words. */
export function measuredBy(v) {
  if (v.marks) return `fill marks (${v.marks.length})`;
  if (v.dims) return `its size (${v.dims.rimMm} mm across the top, ${v.dims.depthMm} mm deep)`;
  return `how much it holds (${v.capacityMl} ml)`;
}

/** The result line for a fill, or the reason there is none. Pure, so it can be unit tested. */
export function estimate(v, { full = false, heightMm = null, scaleG = null } = {}) {
  const vol = fillVolume(v, full ? { full: true } : { heightMm: num(heightMm) });
  const g = gramsFrom(vol.ml, { scaleG: num(scaleG) });
  if (vol.ml == null && g.g == null) return { ok: false, text: vol.why };
  const p = present({ ml: vol.ml, g: g.g, method: g.method === 'scale' ? 'scale' : vol.method, label: g.method === 'scale' ? g.label : vol.label });
  const parts = [p.ml != null ? `About ${p.ml} ml` : null, p.g != null ? `${p.g} g on your scale` : null].filter(Boolean).join(' · ');
  return { ok: true, ml: p.ml, g: p.g, quality: p.quality, text: `${parts}. ${p.quality[0].toUpperCase()}${p.quality.slice(1)}, ${vol.label || p.label}.`,
    uncertainty: p.biggestUncertainty ? `Biggest uncertainty: ${p.biggestUncertainty}.` : '', validation: p.validation ? 'Not yet checked against weighed meals.' : '',
    grams: g.g == null ? 'For grams, weigh it or use a household measure: the app does not turn millilitres into grams yet.' : '' };
}

/** Draw (or redraw) the card. ctx: { S, persist, toast }. Hidden when the switch is off. */
export function renderBowls(card, ctx) {
  if (!card) return;
  if (!BOWL_FLAGS.myBowl) { card.hidden = true; card.innerHTML = ''; return; }
  card.hidden = false;
  const st = card._st ||= { how: 'capacity', adding: false, pick: null, full: false, result: null, err: '' };
  const vessels = ctx.S.bowls?.vessels || [];
  if (!vessels.some(v => v.id === st.pick)) st.pick = vessels[0]?.id || null;
  const wasOpen = card.open;
  card.innerHTML = `<summary><b>My bowls</b></summary>
    <div class="stack" style="padding-bottom:12px">
      <p class="muted small" style="margin:0">Optional. A saved bowl turns "half full" into millilitres. For grams, a scale is best.</p>
      ${vessels.length ? `<ul class="stack" style="list-style:none;margin:0;padding:0" aria-label="Your saved bowls">${vessels.map(v => `<li class="row" style="justify-content:space-between;gap:8px" data-vessel="${esc(v.id)}">
          <span><b>${esc(v.nickname)}</b><span class="muted small" style="display:block">${esc(KINDS[v.kind])} · measured by ${esc(measuredBy(v))}</span></span>
          <button type="button" class="linkbtn small" data-bwdel="${esc(v.id)}" aria-label="Delete ${esc(v.nickname)}" style="min-height:44px">Delete</button></li>`).join('')}</ul>` : '<p class="small" style="margin:0" id="bwNone">No bowls saved yet.</p>'}
      ${vessels.length ? `<div class="stack" id="bwCalc"><b class="small">How much is in it?</b>
        <label class="small" for="bwPick">Bowl</label>
        <select id="bwPick" style="min-height:44px">${vessels.map(v => `<option value="${esc(v.id)}"${v.id === st.pick ? ' selected' : ''}>${esc(v.nickname)}</option>`).join('')}</select>
        <label class="small" for="bwHeight">Height of the food from the bottom (mm)</label>
        <input id="bwHeight" type="number" inputmode="decimal" min="1" max="400" placeholder="e.g. 35" value="${esc(st.height || '')}">
        <label class="small" for="bwScale">Weight on your scale (g), if you weighed it</label>
        <input id="bwScale" type="number" inputmode="decimal" min="1" max="5000" placeholder="optional" value="${esc(st.scale || '')}">
        <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta" data-bwcalc>Work it out</button><button type="button" class="ghost" data-bwfull>It's full</button></div>
        ${st.result ? `<div class="stack" id="bwResult" role="status" aria-live="polite">${st.result.ok
          ? `<p class="small" style="margin:0"><b>${esc(st.result.text)}</b></p>${st.result.uncertainty ? `<p class="muted small" style="margin:0">${esc(st.result.uncertainty)}</p>` : ''}${st.result.grams ? `<p class="muted small" style="margin:0">${esc(st.result.grams)}</p>` : ''}${st.result.validation ? `<p class="muted small" style="margin:0">${esc(st.result.validation)}</p>` : ''}`
          : `<p class="small" style="margin:0">${esc(st.result.text)}</p>`}</div>` : ''}
      </div>` : ''}
      ${st.adding ? addForm(st) : `<button type="button" class="${vessels.length ? 'ghost' : 'cta'}" data-bwadd>Add a bowl, plate, cup or katori</button>`}
      <p class="muted small" style="margin:0">Estimates from a saved bowl are ${esc(VALIDATION)}. Saved on this phone with the rest of your food.</p>
    </div>`;
  card.open = wasOpen || st.adding || !!st.result;
  if (!card._bound) { card._bound = true; bind(card, ctx); }
}

function addForm(st) {
  return `<form class="stack" id="bwForm" novalidate><b class="small">Add a bowl, plate, cup or katori</b>
    <label class="small" for="bwName">Nickname</label><input id="bwName" type="text" maxlength="30" autocomplete="off" placeholder="e.g. Ammi's katori">
    <label class="small" for="bwKind">What is it?</label>
    <select id="bwKind" style="min-height:44px">${Object.entries(KINDS).map(([k, w]) => `<option value="${k}">${esc(w)}</option>`).join('')}</select>
    <fieldset class="stack" style="border:0;margin:0;padding:0"><legend class="small">How do you know its size?</legend>
      ${Object.entries(HOW).map(([k, w]) => `<label class="check small" style="min-height:44px"><input type="radio" name="bwHow" value="${k}"${st.how === k ? ' checked' : ''}> ${esc(w)}</label>`).join('')}</fieldset>
    ${st.how === 'capacity' ? `<label class="small" for="bwCap">How much it holds when full (ml)</label><input id="bwCap" type="number" inputmode="decimal" min="1" max="5000" placeholder="e.g. 250">
      <p class="muted small" style="margin:0">Fill it with water from a measuring jug to find out. With this alone, only "full" can be worked out.</p>` : ''}
    ${st.how === 'marks' ? `<p class="muted small" style="margin:0">Pour in water a little at a time from a measuring jug. Each time, note the millilitres and the height of the water from the bottom.</p>
      ${Array.from({ length: MARK_ROWS }, (_, i) => `<div class="row" style="gap:8px"><label class="small" style="flex:1">Mark ${i + 1}: height (mm)<input data-mh="${i}" type="number" inputmode="decimal" min="1" max="400"></label><label class="small" style="flex:1">water (ml)<input data-mm="${i}" type="number" inputmode="decimal" min="1" max="5000"></label></div>`).join('')}` : ''}
    ${st.how === 'size' ? `<p class="muted small" style="margin:0">A rough estimate that assumes straight sides. Measure inside the rim.</p>
      <label class="small" for="bwRim">Across the top (mm)</label><input id="bwRim" type="number" inputmode="decimal" min="1" max="500">
      <label class="small" for="bwBase">Across the bottom (mm)</label><input id="bwBase" type="number" inputmode="decimal" min="0" max="500">
      <label class="small" for="bwDepth">Depth (mm)</label><input id="bwDepth" type="number" inputmode="decimal" min="1" max="400">` : ''}
    <div class="row" style="gap:8px"><button type="submit" class="cta">Save it</button><button type="button" class="ghost" data-bwcancel>Cancel</button></div></form>`;
}

function bind(card, ctx) {
  const $ = s => card.querySelector(s), st = () => card._st, redraw = () => renderBowls(card, ctx);
  const calc = full => {
    const v = (ctx.S.bowls?.vessels || []).find(x => x.id === st().pick);
    Object.assign(st(), { height: $('#bwHeight')?.value || '', scale: $('#bwScale')?.value || '' });
    st().result = estimate(v, { full, heightMm: st().height, scaleG: st().scale });
    redraw(); $('#bwResult')?.scrollIntoView?.({ block: 'nearest' });
  };
  card.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.matches('[data-bwadd]')) { Object.assign(st(), { adding: true, err: '' }); redraw(); $('#bwName')?.focus(); }
    else if (t.matches('[data-bwcancel]')) { Object.assign(st(), { adding: false, err: '' }); redraw(); }
    else if (t.matches('[data-bwcalc]')) calc(false);
    else if (t.matches('[data-bwfull]')) calc(true);
    else if (t.dataset.bwdel) {
      const v = ctx.S.bowls?.vessels?.find(x => x.id === t.dataset.bwdel);
      if (v && deleteVessel(ctx.S, v.id)) { st().result = null; ctx.persist(); redraw(); ctx.toast?.(`${v.nickname} deleted.`); }
    }
  });
  // 19 Dec 2026 (ported from QK's reference patch 28bc5749): changing the fill or the scale clears the old result, so a
  // number never sits next to inputs it was not worked out from.
  card.addEventListener('input', e => {
    if (['bwHeight', 'bwScale'].includes(e.target.id)) { st().result = null; $('#bwResult')?.remove(); }
  });
  card.addEventListener('change', e => {
    if (e.target.name === 'bwHow') {
      // Keep what was typed in the name and kind when switching how the size is known.
      const name = $('#bwName')?.value, kind = $('#bwKind')?.value;
      Object.assign(st(), { how: e.target.value, err: '' }); redraw();
      if ($('#bwName')) $('#bwName').value = name || ''; if ($('#bwKind') && kind) $('#bwKind').value = kind;
      card.querySelector(`input[name=bwHow][value="${e.target.value}"]`)?.focus();
    }
    if (e.target.id === 'bwPick') { Object.assign(st(), { pick: e.target.value, result: null, height: '', scale: '' }); redraw(); $('#bwPick')?.focus(); }
  });
  card.addEventListener('submit', e => {
    e.preventDefault();
    const s = st(), marks = s.how === 'marks' ? Array.from({ length: MARK_ROWS }, (_, i) => ({ heightMm: num($(`[data-mh="${i}"]`)?.value), ml: num($(`[data-mm="${i}"]`)?.value) })).filter(m => m.heightMm && m.ml) : null;
    try {
      const v = saveVessel(ctx.S, { nickname: $('#bwName')?.value, kind: $('#bwKind')?.value,
        capacityMl: s.how === 'capacity' ? num($('#bwCap')?.value) : null, marks,
        dims: s.how === 'size' ? { rimMm: num($('#bwRim')?.value), baseMm: Number($('#bwBase')?.value || 0), depthMm: num($('#bwDepth')?.value) } : null });
      Object.assign(s, { adding: false, err: '', pick: v.id, result: null }); ctx.persist(); redraw(); ctx.toast?.(`${v.nickname} saved.`);
    } catch (err) {
      // Show the problem in place, keeping everything typed so far.
      let p = $('#bwErr'); if (!p) { p = document.createElement('p'); p.id = 'bwErr'; p.className = 'small'; p.setAttribute('role', 'alert'); p.style.margin = '0'; $('#bwForm button[type=submit]').parentElement.before(p); }
      p.textContent = err.message;
    }
  });
}
