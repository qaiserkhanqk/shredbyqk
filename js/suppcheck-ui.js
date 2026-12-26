// "Check what I take" screen (QK, 14 Dec 2026). Logic and the evidence table: js/suppcheck.js. Draws into #suppCheck.
// The person adds each supplement they already take (pick from the list, or type the product with its ingredients and
// amounts from the label). A label photo is offered only when the app passes in a reader (x.readLabel, which exists
// only where the photo server does); whatever it reads stays unjudged until the person confirms it line by line.
// Nothing here is sent to a coach, and nothing is suggested: the screen only reviews what is already taken.
import * as SC from './suppcheck.js';
import * as SU from './supplements.js';
import * as BL from './bloods.js';
import { eatenEntries } from './fooddays.js';

let X = null, open = false, pick = '';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const TONE = { fits: 'good', food: 'info', little: 'info', over: 'warn', doctor: 'warn', advised: 'info', unknown: 'muted', unclear: 'warn', pending: 'muted' };

/** Everything assess() needs, from the app state. Exported for tests. deps: { now, MICRO (js/nutrition.js), cycleStatus } */
export function context(S = {}, { now = Date.now(), MICRO = {}, cycleStatus = null, entryMicro = null } = {}) { // entryMicro: js/suppcheck.js foodIntake (switch suppCheckFullFood, off)
  const c = SU.contextOf(S, { cycleStatus }), p = S.profile || {}, log = S.food?.log || [];
  const days = new Set((S.sessions || []).filter(x => !x.demo && x.at <= now && now - x.at <= 28 * DAY).map(x => new Date(x.at).toDateString()));
  let vitDLow = false;
  try {
    const d = BL.latestAll(S.longevity?.bloods || [], p.sex).find(b => b?.entry?.id === 'vitd' && !b.invalid);
    vitDLow = !!d && d.where === 'below' && now - d.entry.at <= 365 * DAY;
  } catch { vitDLow = false; }
  const today = new Date(now).toDateString();
  // 26 Dec 2026 (audit J02): the whole shared context, not a hand-picked copy: the kidney review and the exclusions were left out.
  return { ...c, sex: p.sex || null,
    trains: days.size >= 4, // [J] about one session a week over the last four weeks
    vitDLow,
    food: SC.foodIntake(log, { now, MICRO, weightKg: +p.weightKg || null, fishDays: SU.fishDays(log, now), entryMicro }),
    foodCaffeine: SU.foodCaffeine(eatenEntries(log, now).filter(e => new Date(e.at).toDateString() === today)) };
}

function rowHTML(r) {
  return `<div class="hr-card sc-row sc-${r.verdict}" data-verdict="${r.verdict}" data-key="${esc(r.key || '')}">
    <b>${esc(r.name)}</b><span class="small sc-verdict tone-${TONE[r.verdict]}">${esc(r.label)}</span>
    <span class="small">${esc(r.text)}</span>
    ${r.notes.map(n => `<span class="muted small">${esc(n)}</span>`).join('')}
    ${r.sources.length ? `<details class="small"><summary data-srcs>Where this comes from</summary><ul class="muted small" style="margin:4px 0 0;padding-left:18px">${r.sources.map(s => `<li>${esc(s)}</li>`).join('')}</ul></details>` : ''}
  </div>`;
}
function productHTML(p, item) {
  const reason = SC.REASONS.find(r => r.id === p.reason)?.label || '';
  if (p.pending) return `<div class="card stack sc-product sc-pending" data-product="${esc(p.id)}"><div class="card-head"><b>${esc(p.product)}</b><span class="muted small">read from your photo</span></div>
    <p class="small" style="margin:0">Check each line against the label. The app has not judged anything yet.</p>
    <ul class="small" style="margin:0;padding-left:18px">${(item?.ingredients || []).map(i => `<li>${esc(i.name)}${i.unclear ? `: "${esc(i.raw || '')}" can't be read for sure (${esc(i.unclear)})` : i.amount ? `: ${esc(i.amount)} ${esc(i.unit)}` : ': no amount read'}</li>`).join('')}</ul>
    <div class="row" style="gap:8px"><button type="button" class="cta" data-scconfirm="${esc(p.id)}">Yes, this matches my label</button><button type="button" class="ghost" data-scdel="${esc(p.id)}">Remove it, I'll type it</button></div></div>`;
  return `<div class="card stack sc-product" data-product="${esc(p.id)}"><div class="card-head"><b>${esc(p.product)}</b><span class="muted small">${esc(reason)}</span></div>
    ${p.rows.map(rowHTML).join('')}
    <button type="button" class="linkbtn small" data-scdel="${esc(p.id)}" aria-label="Remove ${esc(p.product)} from this check">Remove</button></div>`;
}
function totalsHTML(totals) {
  const rows = totals.filter(t => t.max != null || t.sources.length > 1);
  if (!rows.length) return '';
  return `<div class="card stack" id="scTotals"><div class="card-head"><b>Added up across your products</b></div>
    ${rows.map(t => `<p class="small${t.over ? ' sc-over' : ''}" style="margin:0" data-total="${t.key}"><b>${esc(t.name)}:</b> ${t.amount.toLocaleString('en')} ${esc(t.unit)} a day${t.sources.length > 1 ? ` (${esc(t.sources.join(' + '))})` : ''}${t.max != null ? `. Upper level ${t.max.toLocaleString('en')} ${esc(t.unit)} (${esc(t.who)}).${t.over ? ' Above it.' : ''}` : '.'}${t.gaps ? ` Not complete: the amount in ${esc([...new Set((t.gapSources || []).map(g => g.product))].join(', ') || 'one product')} could not be read and is not counted.` : ''}</p>`).join('')}</div>`;
}
function formHTML() {
  const k = SC.TABLE.find(r => r.id === pick);
  return `<form class="card stack" id="scForm"><div class="card-head"><b>Add a supplement you take</b></div>
    <label class="small" for="scPick">Pick one</label>
    <select id="scPick"><option value="">Something else, or a product with several ingredients</option>${SC.CHOICES.map(c => `<option value="${c.id}"${c.id === pick ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <label class="small" for="scName">Product name</label><input id="scName" type="text" maxlength="80" autocomplete="off" value="${esc(k?.name || '')}">
    <label class="small" for="scIngs">${k ? 'Amount in one serving, from the label' : 'Ingredients and amounts in one serving, from the label, one per line'}</label>
    <textarea id="scIngs" rows="${k ? 1 : 4}" placeholder="${k ? (k.unit ? `e.g. ${k.id === 'vitd' ? '1000 IU' : `100 ${k.unit}`}` : 'e.g. 5 g') : 'Vitamin D3 1000 IU\nMagnesium 100 mg\nZinc 10 mg'}"></textarea>
    <label class="small" for="scPerDay">Servings a day</label><input id="scPerDay" type="number" inputmode="numeric" min="1" max="10" value="1">
    <label class="small" for="scReason">Why do you take it?</label>
    <select id="scReason">${SC.REASONS.map(r => `<option value="${r.id}">${esc(r.label)}</option>`).join('')}</select>
    <div class="row" style="gap:8px"><button type="submit" class="cta">Check it</button><button type="button" class="ghost" data-sccancel>Cancel</button></div>
    ${X?.readLabel ? `<label class="small" for="scPhoto">Or take a photo of the label. You will check what was read before the app judges it.</label><input id="scPhoto" type="file" accept="image/*" capture="environment">` : ''}
  </form>`;
}

export function renderSuppCheck() {
  const root = $('#suppCheck'); if (!root || !X) return;
  const S = X.S, items = SC.list(S), res = SC.assess(items, context(S, { now: Date.now(), MICRO: X.MICRO || {}, cycleStatus: X.cycleStatus?.() || null, entryMicro: X.entryMicro?.() || null }));
  const mine = (S.food?.supp?.mine || []).filter(m => !items.some(i => i.product === m.name));
  // 14 Dec 2026: a fold, closed until something is added or the form is open, so the Food tab stays short (ease-ui).
  const unfold = open || items.length > 0 || scOpen;
  root.innerHTML = `<details class="stack" id="scRoot"${unfold ? ' open' : ''}>
    <summary class="card-head"><b>Check what I take</b><span class="muted small">private to this phone</span></summary>
    <p class="muted small" style="margin:0">Add the supplements you already take. For each ingredient the app says whether published studies support it for your reason, whether your food already covers it, and whether your total is above the upper level. It only uses a fixed table of studies; anything outside the table is "can't assess", never a guess.</p>
    ${res.restricted ? `<p class="small sc-restricted" id="scRestricted" style="margin:0">${esc(res.restricted)}</p>` : ''}
    ${res.incomplete?.length ? `<p class="small sc-incomplete" id="scIncomplete" role="status" style="margin:0"><b>Not complete.</b> Correct ${res.incomplete.length > 1 ? 'these amounts' : 'this amount'} for a full check: ${esc(res.incomplete.map(g => `${g.name} in ${g.product}${g.raw ? ` ("${g.raw}")` : ''}`).join('; '))}. Remove the product and add it again with the amount as it reads on the label.</p>` : ''}
    ${totalsHTML(res.totals)}
    ${res.products.map(p => productHTML(p, items.find(i => i.id === p.id))).join('')}
    ${open ? formHTML() : `<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta" data-scadd>Add a supplement</button>${mine.length ? `<button type="button" class="ghost" data-scmine>Bring in the ${mine.length} on my list</button>` : ''}</div>`}
    ${res.notes.map(n => `<p class="muted small" style="margin:0">${esc(n)}</p>`).join('')}
  </details>`;
}

function save() {
  const k = SC.TABLE.find(r => r.id === $('#scPick').value), text = $('#scIngs').value.trim(), name = $('#scName').value.trim();
  let ingredients = SC.parseLabel(text);
  // One picked ingredient: the box holds only its amount, so a number with no unit is asked about, not dropped.
  if (k) ingredients = [{ name: k.name, ...SC.readAmount(text, k.name, { needUnit: true }), ...(text ? { raw: text } : {}) }];
  else if (!ingredients.length && name) ingredients = [{ name, amount: null, unit: '' }];
  const item = SC.add(X.S, { product: name || k?.name, reason: $('#scReason').value, perDay: $('#scPerDay').value, ingredients, src: k ? 'list' : 'typed', label: text });
  if (!item) return X.toast?.('Type the product name or pick one from the list');
  open = false; pick = ''; X.persist(); renderSuppCheck();
}

let scOpen = false;
export function initSuppCheck(x) {
  X = x;
  document.addEventListener('toggle', e => { if (e.target?.id === 'scRoot') scOpen = e.target.open; }, true);
  document.addEventListener('click', e => {
    const t = e.target.closest?.('#scRoot [data-scadd],#scRoot [data-sccancel],#scRoot [data-scdel],#scRoot [data-scconfirm],#scRoot [data-scmine]'); if (!t) return;
    if (t.dataset.scadd != null) { open = true; pick = ''; return renderSuppCheck(); }
    if (t.dataset.sccancel != null) { open = false; return renderSuppCheck(); }
    if (t.dataset.scdel) { SC.remove(X.S, t.dataset.scdel); X.persist(); return renderSuppCheck(); }
    if (t.dataset.scconfirm) { SC.confirm(X.S, t.dataset.scconfirm); X.persist(); return renderSuppCheck(); }
    if (t.dataset.scmine != null) { for (const p of SC.fromMine((X.S.food?.supp?.mine || []).filter(m => !SC.list(X.S).some(i => i.product === m.name)))) SC.add(X.S, p); X.persist(); return renderSuppCheck(); }
  });
  document.addEventListener('change', async e => {
    if (e.target.id === 'scPick' && e.target.closest('#scForm')) { pick = e.target.value; return renderSuppCheck(); }
    if (e.target.id === 'scPhoto' && X.readLabel && e.target.files?.[0]) {
      try {
        const read = await X.readLabel(e.target.files[0]); // { product, text } from the photo server
        const item = SC.add(X.S, { product: read?.product || 'Product from photo', ingredients: SC.parseLabel(read?.text || ''), src: 'photo', label: read?.text || '' });
        if (!item) return X.toast?.('The label could not be read. Type it in instead.');
        open = false; X.persist(); renderSuppCheck();
      } catch { X.toast?.('The label could not be read. Type it in instead.'); }
    }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'scForm') { e.preventDefault(); save(); } });
  renderSuppCheck();
}
