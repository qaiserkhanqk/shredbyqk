// The supplements card on Nutrition → Today (QK, 1 Jan 2027): what they take with its amount and Taken / Not taken, what the
// app suggests, and adding one by search or by a photo of the label. Logic: js/supptoday.js. Rules and checks: js/supplements.js.
import * as ST from './supptoday.js';
import * as SUPP from './supplements.js';
import * as P from './foodplus.js';

let A, add = null, sug = null, amt = null; // the open add step, the suggestion being looked at, the amount being changed
/** api: { F, esc, tr, fmt, persist, toast, redraw, mark(id, s), uid, context, saveProduct, estimate, noCal, photoServer } */
export function initSuppDay(api) { A = api; }
const $ = q => document.querySelector(q);
const native = () => globalThis.Capacitor?.Plugins?.TextScan || null;
const mine = () => A.F().supp?.mine || [];
const nut = (m, n) => { const f = ST.foodOf(m); if (!f) return null; try { const e = A.estimate(f.ref, f.one(n)); return e?.kcal > 0 ? e : null; } catch { return null; } };
const nutLine = e => e ? [A.noCal() ? '' : `${A.fmt(e.kcal)} kcal`, `P ${Math.round(e.protein || 0)} g`].filter(Boolean).join(' · ') : '';

/** Under the name: the amount. A powder counts in scoops; everything else is its saved dose, which a tap changes. */
export function amountHTML(m, n, future) {
  const { esc, tr } = A;
  if (ST.foodOf(m)) return `<span class="supp-qty">${future ? '' : `<button type="button" class="ghost" data-suppn="${esc(m.id)}|-1" aria-label="${esc(tr('Less'))}: ${esc(m.name)}"${n <= 1 ? ' disabled' : ''}>−</button>`}<span class="data small">${n} ${tr(n === 1 ? 'scoop' : 'scoops')}</span>${future ? '' : `<button type="button" class="ghost" data-suppn="${esc(m.id)}|1" aria-label="${esc(tr('More'))}: ${esc(m.name)}"${n >= ST.MAX_SCOOPS ? ' disabled' : ''}>+</button>`}</span><span class="muted small supp-nut">${nutLine(nut(m, n))}</span>`;
  if (amt === m.id) return `<span class="supp-amt"><input id="suppAmt" value="${esc(ST.shortDose(m.dose))}" maxlength="30" placeholder="5 g" aria-label="${esc(tr('Amount'))}: ${esc(m.name)}"><button type="button" class="ghost" data-suppamtok="${esc(m.id)}">${tr('Save')}</button></span>`;
  return `<button type="button" class="linkbtn supp-dose" data-suppamt="${esc(m.id)}" aria-label="${esc(tr('Amount'))}: ${esc(m.name)}">${esc(ST.shortDose(m.dose) || '+ ' + tr('Amount'))}</button>`;
}
/** The guide's items not on the list yet. "Not taken" opens the one thing to watch; only then can it be marked. */
export function suggestHTML(items) {
  const { esc, tr } = A; if (!items.length) return '';
  return `<span class="eyebrow supp-sug-h">${tr('Suggested for you')}</span>${items.map(i => { const p = i.id === 'protein', open = sug === i.id;
    return `<div class="supp-sug" data-suppsug-item="${esc(i.id)}"><div class="supp-row"><div class="supp-what"><b>${esc(i.name)}</b><span class="muted small">${p ? `1 ${tr('scoop')} · ${nutLine(nut(i, 1))}` : esc(ST.shortDose(i.dose))}</span></div><div class="supp-act"><button type="button" class="ghost supp-tog" data-suppsug="${esc(i.id)}" aria-expanded="${open}" aria-label="${esc(i.name)}: ${esc(tr('Not taken'))}">${tr('Not taken')}</button></div></div>
      ${open ? `<div class="stack-s supp-sug-more">${i.caution ? `<p class="small" style="margin:0">${esc(i.caution)}</p>` : ''}<p class="muted small" style="margin:0">${tr('Check with your doctor or pharmacist before starting a supplement.')}</p><button type="button" class="cta" data-suppsugok="${esc(i.id)}">${tr('I took it')}</button></div>` : ''}</div>`; }).join('')}`;
}
const resHTML = () => { const q = add.q.trim(), hits = ST.find(q); return hits.map(n => `<button type="button" class="mchip" data-supppick="${A.esc(n)}">${A.esc(n)}</button>`).join('') + (q && !hits.some(n => n.toLowerCase() === q.toLowerCase()) ? `<button type="button" class="mchip" data-supppick="${A.esc(q)}">+ ${A.esc(q)}</button>` : ''); };
const field = (id, label, v) => `<label class="field">${label}<input id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${v ?? ''}"></label>`;
/** Add: search or photo, then one short step with the amount. */
export const addBtn = () => (add ? '' : `<button type="button" class="linkbtn supp-add" data-suppadd>+ ${A.tr('Add supplement')}</button>`); // in the card's heading, so it takes no row of its own
export function addHTML() {
  const { esc, tr } = A;
  if (!add) return '';
  const close = `<button type="button" class="linkbtn" data-suppaddx>${tr('Cancel')}</button>`;
  if (!add.pick) return `<div class="stack-s supp-new" id="suppNew"><div class="card-head"><b>${tr('Add supplement')}</b>${close}</div>
    <div class="supp-find"><input id="suppQ" type="search" value="${esc(add.q)}" placeholder="${tr('Search')}" aria-label="${tr('Search a supplement')}" autocomplete="off" maxlength="60"><button type="button" class="ghost" data-suppphoto>${add.reading ? tr('Reading…') : '📷 ' + tr('Label')}</button></div>
    <div class="chips-wrap" id="suppHits">${resHTML()}</div><input type="file" id="suppFile" accept="image/*" capture="environment" hidden></div>`;
  const p = add.pick, powder = ST.isPowder(p), nums = powder || p.kcal > 0;
  return `<div class="stack-s supp-new" id="suppNew"><div class="card-head"><b>${tr(p.photo ? 'Check the label' : 'Add supplement')}</b>${close}</div>
    <label class="field">${tr('Name')}<input id="snName" value="${esc(p.name)}" maxlength="60"></label>
    ${powder ? '' : `<label class="field">${tr('Amount')}<input id="snDose" value="${esc(p.dose || '')}" maxlength="30" placeholder="5 g"></label>`}
    ${nums ? `<details class="fold" data-inner${p.photo ? ' open' : ''}><summary class="small"><b>${tr('Numbers from the label')}</b></summary><div class="grid2">${field('snG', tr('One scoop, grams'), p.servingG)}${field('snK', tr('Calories'), p.kcal)}</div><div class="grid3">${field('snP', tr('Protein g'), p.protein)}${field('snC', tr('Carbs g'), p.carbs)}${field('snF', tr('Fat g'), p.fat)}</div></details>` : ''}
    <p class="small warn-note" id="snWarn"${p.warn ? '' : ' hidden'}>${esc(p.warn || '')}</p>
    <button type="button" class="cta" data-suppnew>${tr('Add')}</button></div>`;
}
const val = id => { const e = document.getElementById(id); return e && e.value !== '' ? +e.value : null; };
function readForm() { const p = add.pick; p.name = ($('#snName')?.value || '').trim(); if ($('#snDose')) p.dose = $('#snDose').value.trim(); if ($('#snG')) Object.assign(p, { servingG: val('snG'), kcal: val('snK'), protein: val('snP'), carbs: val('snC'), fat: val('snF') }); return p; }
function saveNew() {
  const p = readForm(), no = t => { p.warn = t; A.redraw(); };
  if (!p.name) return no('Add the name.');
  const row = { id: A.uid(), name: p.name.slice(0, 60), dose: (p.dose || '').slice(0, 30), time: '', at: Date.now() };
  if (p.kcal > 0 || p.protein > 0) { // their own label's numbers, checked the same way as a packaged food
    const prod = P.labelProduct({ ...p, per: 'serving' });
    if (prod.error) return no(prod.error);
    if (prod.warn && p.warned !== prod.warn) { p.warned = prod.warn; return no(`${prod.warn} Tap Add again if the label really says this.`); }
    A.saveProduct(prod); row.food = { code: prod.code };
  }
  (A.F().supp ||= { flags: [] }).mine ||= []; A.F().supp.mine.push(row); add = null; A.persist(); A.redraw(); A.toast(`${row.name} added`);
}
function fill(read, photo) {
  if (!add) return; add.reading = false; const got = read && (read.dose || read.kcal > 0 || read.protein > 0 || (read.name && SUPP.match(read.name)));
  if (!got) { A.redraw(); return A.toast('Couldn\'t read that label. Try a sharper photo, or search for it.'); }
  // Figures printed per 100 g are turned into one scoop only when the label also gives the scoop.
  if (read.per === '100g') for (const k of ['kcal', 'protein', 'carbs', 'fat']) read[k] = read.servingG && read[k] != null ? Math.round(read[k] * read.servingG) / 100 : null;
  add.pick = { ...read, photo }; A.redraw();
}
async function photo() {
  const TS = native(); if (!TS) { if (A.photoServer()) return $('#suppFile')?.click(); return A.toast('Label photos work in the iPhone app. Search for it here.'); }
  add.reading = true; A.redraw();
  try { const r = await TS.scan({ title: 'Supplement label', message: 'A clear photo of the facts panel on the pack.' }); fill(ST.readLabel(r.lines || []), true); }
  catch (e) { if (add) { add.reading = false; A.redraw(); } if (!/cancel/i.test(String(e?.message || e))) A.toast('Couldn\'t read that label. Try a sharper photo, or search for it.'); }
}
export async function onChange(e) {
  if (e.target.id !== 'suppFile' || !e.target.files?.[0] || !add) return;
  const f = e.target.files[0]; add.reading = true; A.redraw();
  try { fill({ name: 'Protein powder', dose: '', per: '100g', ...(await A.readLabel(f)) }, true); } catch { fill(null); }
}
export function onInput(e) { if (e.target.id === 'suppQ' && add) { add.q = e.target.value; $('#suppHits').innerHTML = resHTML(); } }
/** Taps inside the card that are not Taken / Not taken. Returns true when handled. */
export function onClick(e) {
  const t = q => e.target.closest(q); let b;
  if (t('[data-suppadd]')) { add = { q: '', pick: null }; sug = amt = null; A.redraw(); $('#suppQ')?.focus({ preventScroll: true }); return true; }
  if (t('[data-suppaddx]')) { add = null; A.redraw(); return true; }
  if (t('[data-suppphoto]')) { if (!add.reading) photo(); return true; }
  if ((b = t('[data-supppick]'))) { add.pick = { name: b.dataset.supppick, dose: '' }; A.redraw(); return true; }
  if (t('[data-suppnew]')) { saveNew(); return true; }
  if ((b = t('[data-suppamt]'))) { amt = b.dataset.suppamt; A.redraw(); $('#suppAmt')?.focus({ preventScroll: true }); return true; }
  if ((b = t('[data-suppamtok]'))) { const m = mine().find(x => x.id === b.dataset.suppamtok), v = ($('#suppAmt')?.value || '').trim().slice(0, 30); amt = null;
    if (m && v !== ST.shortDose(m.dose)) { m.dose = v; delete m.guide; } A.persist(); A.redraw(); return true; } // their own figure now: checked as typed
  if ((b = t('[data-suppsug]'))) { sug = sug === b.dataset.suppsug ? null : b.dataset.suppsug; A.redraw(); return true; }
  if ((b = t('[data-suppsugok]'))) {
    // Checked again at the tap (audit J02): a condition, a medicine or a blood result may have been added since it was drawn.
    const g = SUPP.guide(A.context()), it = (g.items || []).find(i => i.id === b.dataset.suppsugok); sug = null;
    if (g.blocked || !it || it.askFirst || it.noAdd) { A.redraw(); A.toast(g.blocked || g.gateLine?.text || 'This is no longer on your guide.'); return true; }
    (A.F().supp ||= { flags: [] }).mine ||= [];
    let m = A.F().supp.mine.find(x => SUPP.match(x.name)?.id === it.id);
    if (!m) { m = { id: A.uid(), name: it.name, dose: it.dose, time: '', at: Date.now(), guide: true }; A.F().supp.mine.push(m); }
    A.mark(m.id, 'taken'); return true;
  }
  return false;
}
