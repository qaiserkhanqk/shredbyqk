// Coach dashboard: menus clients photographed (approve for everyone, fix, or turn down) and restaurants' own numbers
// (published with the "Verified by the restaurant" badge). Logic in js/menushare.js; server side in supabase/schema.sql
// (menu_submissions, shared_places, share_menu()). With no server, it works on this phone's sample data and the app
// on the same phone picks up what you approve.
import { DISH, estimate } from './nutrition.js';
import { suggestDish, loadPlaces } from './menus.js';
loadPlaces().catch(() => {}); // the coach page reads menus against the full restaurant lists
import { cleanMenu, pendingList, parseSheet, placeKey, rowKcal } from './menushare.js';
import { LOCAL_ID } from './dash.js';
import { priceText } from './cities.js'; // the menu's own city decides the money word: Rs in Pakistan, AED in the UAE (25 Dec 2026)
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const DEMO_SHARED = 'qk_demo_shared', DEMO_STATUS = 'qk_demo_menu_status';
let S = null, cloud = null, toast = () => {};
const M = { subs: [], shared: [], open: null, sheet: null };

// Sample mode: one made-up client menu, so the coach can try approving.
const SAMPLE = { id: 'sample-menu', client_id: 'demo-2', name: 'Al-Habib Tikka House', city: 'Lahore', status: 'pending', created_at: new Date(Date.now() - 3 * 36e5).toISOString(),
  items: [{ name: 'Chicken Tikka (leg)', dish: 'chicken_tikka', servings: 1 }, { name: 'Seekh Kabab (4 pcs)', dish: 'seekh_kebab', servings: 4 }, { name: 'Roghni Naan', dish: 'roghni_naan', servings: 1 }, { name: 'Raita', dish: 'raita', servings: 1, kcal: 90 }].filter(i => DISH[i.dish]) };

export function initCoachMenus(o) {
  S = o.state; cloud = o.cloud; toast = o.toast;
  $('#cmList').addEventListener('click', onClick);
  $('#cmList').addEventListener('change', onChange);
  $('#cmVerified').addEventListener('click', onSheetClick);
  $('#cmVerified').addEventListener('change', onSheetChange);
}

export async function loadMenus() {
  const ids = S.raw.profiles.map(p => p.id);
  if (S.demo) {
    const me = store.get('shred_qk_v1'), dec = store.get(DEMO_STATUS) || {};
    const mine = (me?.food?.menuSubs || []).map(m => ({ ...m, client_id: LOCAL_ID, created_at: new Date(m.at).toISOString(), status: dec[m.id]?.status || m.status }));
    M.subs = [...mine, ...(dec[SAMPLE.id] ? [] : [SAMPLE])];
    M.shared = store.get(DEMO_SHARED) || [];
  } else {
    [M.subs, M.shared] = await Promise.all([cloud.menuSubs(ids).catch(() => []), cloud.sharedPlaces(null).catch(() => [])]);
  }
  render();
}

const items = m => m.items || [];
function render() {
  const list = pendingList(M.subs, S.raw.profiles, M.shared);
  $('#cmCount').textContent = list.length ? `${list.length} waiting` : '';
  const verified = M.shared.filter(p => p.verified), approved = M.shared.filter(p => !p.verified);
  $('#cmList').innerHTML = (list.length ? list.map(m => {
    const open = M.open === m.id;
    return `<div class="cm-sub ${open ? 'open' : ''}" data-sub="${esc(m.id)}">
      <button type="button" class="cd-today" data-cmopen="${esc(m.id)}"><span><span><b>${esc(m.name)}</b>${m.city ? ` · ${esc(m.city)}` : ''}</span><span class="why">${esc(m.who)} · ${items(m).length} items${m.exists ? ' · adds to the shared menu' : ''}</span></span><span class="cd-act">${open ? 'Close' : 'Check'} ›</span></button>
      ${open ? subHTML(m) : ''}</div>`;
  }).join('') : '<p class="empty">No menus waiting. When a client photographs a menu, it appears here for you to check.</p>')
    + (M.shared.length ? `<p class="muted small" style="margin:8px 0 0">Shared with everyone: ${approved.length} approved menu${approved.length === 1 ? '' : 's'}, ${verified.length} verified by the restaurant${verified.length ? ` (${esc(verified.slice(0, 4).map(p => p.name).join(', '))}${verified.length > 4 ? '…' : ''})` : ''}.</p>` : '');
}
const dishOpts = (name, cur) => { const ids = [...new Set([cur, ...suggestDish(name, 6).map(d => d.id)].filter(id => DISH[id]))]; return ids.map(id => `<option value="${id}" ${id === cur ? 'selected' : ''}>${esc(DISH[id].name)}</option>`).join(''); };
function subHTML(m) {
  return `<div class="cm-items">${items(m).map((it, i) => `<div class="cm-item">
      <span class="cm-name">${esc(it.name)}${it.price ? ` <span class="muted small">${esc(priceText(it.price, { city: m.city }))}</span>` : ''}</span>
      <select data-cmdish="${i}" aria-label="Dish for ${esc(it.name)}">${dishOpts(it.name, it.dish)}</select>
      <input type="number" min="20" max="5000" inputmode="numeric" data-cmkcal="${i}" value="${esc(it.kcal || '')}" placeholder="${rowKcal({ ...it, kcal: null }) ?? ''}" aria-label="Calories for ${esc(it.name)} (empty = estimate)">
      <button type="button" class="cdp-x" data-cmdel="${i}" aria-label="Remove ${esc(it.name)}">✕</button></div>`).join('')}</div>
    <p class="muted small" style="margin:4px 0">Calories left empty use the dish estimate (shown faint). Type a number only if the menu printed one.</p>
    <label class="field">Note to the client if you turn it down (optional)<input id="cmNote" maxlength="300" placeholder="e.g. Photo too blurry, please retake"></label>
    <div class="btn-row"><button type="button" class="cta" data-cmok="${esc(m.id)}">Approve for everyone</button><button type="button" class="ghost" data-cmno="${esc(m.id)}">Don't share</button></div>`;
}

/** Approved items go first; items already shared under the same place and city stay unless replaced by name. */
export function mergeShared(existing, menu) {
  if (!existing) return menu;
  const seen = new Set(menu.items.map(i => i.name.toLowerCase()));
  return { ...menu, area: menu.area || existing.area || '', items: [...menu.items, ...(existing.items || []).filter(i => !seen.has(String(i.name).toLowerCase()))].slice(0, 150) };
}
async function publish(menu, subId, verified = null) {
  const existing = M.shared.find(p => placeKey(p.name, p.city) === placeKey(menu.name, menu.city));
  const place = mergeShared(existing, menu), at = new Date().toISOString();
  if (S.demo) {
    const row = { id: existing?.id || 'demo-' + Date.now().toString(36), name: place.name, city: place.city, area: place.area, items: place.items, verified: verified || existing?.verified || null, updated_at: at };
    M.shared = [...M.shared.filter(p => p !== existing), row]; store.set(DEMO_SHARED, M.shared);
    if (subId) store.set(DEMO_STATUS, { ...(store.get(DEMO_STATUS) || {}), [subId]: { status: 'approved' } });
  } else {
    await cloud.shareMenu(subId, place, verified);
    M.shared = await cloud.sharedPlaces(null).catch(() => M.shared);
  }
  if (subId) { const s = M.subs.find(x => x.id === subId); if (s) s.status = 'approved'; }
}
async function onClick(e) {
  const op = e.target.closest('[data-cmopen]');
  if (op) { M.open = M.open === op.dataset.cmopen ? null : op.dataset.cmopen; return render(); }
  const sub = M.subs.find(x => x.id === M.open); if (!sub) return;
  const del = e.target.closest('[data-cmdel]');
  if (del) { sub.items = items(sub).filter((_, i) => i !== +del.dataset.cmdel); return render(); }
  if (e.target.closest('[data-cmok]')) {
    const menu = cleanMenu(sub); if (!menu) return toast('Nothing left to share: every item was removed.');
    try {
      await publish(menu, sub.id);
      M.open = null; render();
      toast(S.demo && sub.client_id !== LOCAL_ID ? `Sample mode: ${menu.name} would now be in everyone's search.` : S.demo ? `Approved. Open the app on this phone: ${menu.name} shows "Approved by QK".` : `${menu.name} is now in everyone's search.`);
    } catch (err) { toast(`Couldn't approve: ${err.message}`); }
  }
  if (e.target.closest('[data-cmno]')) {
    const note = ($('#cmNote')?.value || '').trim();
    try {
      if (S.demo) store.set(DEMO_STATUS, { ...(store.get(DEMO_STATUS) || {}), [sub.id]: { status: 'rejected', note } });
      else await cloud.reviewMenu(sub.id, 'rejected', note);
      sub.status = 'rejected'; M.open = null; render(); toast(`Not shared. ${sub.who || 'The client'} keeps it on their own phone.`);
    } catch (err) { toast(`Couldn't save: ${err.message}`); }
  }
}
function onChange(e) {
  const sub = M.subs.find(x => x.id === M.open); if (!sub) return;
  const a = e.target.dataset;
  if (a.cmdish != null) { sub.items[+a.cmdish].dish = e.target.value; render(); }
  if (a.cmkcal != null) { const v = Math.round(+e.target.value); sub.items[+a.cmkcal].kcal = v >= 20 && v <= 5000 ? v : null; }
}

/* ---- Verified by the restaurant: QK pastes the sheet the restaurant sent ---- */
function renderSheet() {
  const box = $('#cmSheetRows'), r = M.sheet;
  if (!r) { box.innerHTML = ''; $('#cmPublish').hidden = true; return; }
  box.innerHTML = (r.rows.length ? `<div class="cm-items">${r.rows.map((it, i) => `<div class="cm-item">
      <label class="cm-name"><input type="checkbox" data-vson="${i}" ${it.on ? 'checked' : ''}> ${esc(it.name)}${it.unsure && it.dish ? ' <span class="muted small">(check the dish)</span>' : ''}</label>
      <select data-vsdish="${i}" aria-label="Closest dish for ${esc(it.name)}"><option value="">Pick the closest dish…</option>${dishOpts(it.name, it.dish)}</select>
      <span class="data">${it.kcal} kcal${it.protein != null ? ` · P ${it.protein}` : ''}${it.carbs != null ? ` · C ${it.carbs}` : ''}${it.fat != null ? ` · F ${it.fat}` : ''}</span></div>`).join('')}</div>` : '')
    + (r.bad.length ? `<p class="muted small">Skipped (no calories found): ${esc(r.bad.slice(0, 5).join(' · '))}${r.bad.length > 5 ? '…' : ''}</p>` : '');
  const n = r.rows.filter(x => x.on && x.dish).length;
  $('#cmPublish').hidden = !r.rows.length; $('#cmPublish').disabled = !n; $('#cmPublish').textContent = `Publish ${n} item${n === 1 ? '' : 's'} with the Verified badge`;
}
async function onSheetClick(e) {
  if (e.target.id === 'cmRead') { M.sheet = parseSheet($('#cmSheet').value); renderSheet(); if (!M.sheet.rows.length) toast('No lines with calories found. One item a line: name, kcal (then protein, carbs, fat if you have them).'); return; }
  if (e.target.id !== 'cmPublish' || !M.sheet) return;
  const name = $('#cmPlace').value.trim(), city = $('#cmCity').value.trim(), source = $('#cmSource').value.trim();
  if (!name) return toast('Add the restaurant\'s name.');
  if (!source) return toast('Say what the restaurant sent and when, e.g. "Nutrition sheet emailed by the owner".');
  const menu = cleanMenu({ name, city, items: M.sheet.rows.filter(x => x.on && x.dish) }); if (!menu) return toast('Pick the closest dish for at least one item.');
  try {
    await publish(menu, null, { by: 'restaurant', source: source.slice(0, 120), at: localDay() });
    M.sheet = null; $('#cmSheet').value = ''; renderSheet(); render();
    toast(`${menu.name} is published with "Verified by the restaurant" (${menu.items.length} items).`);
  } catch (err) { toast(`Couldn't publish: ${err.message}`); }
}
function onSheetChange(e) {
  if (!M.sheet) return;
  const a = e.target.dataset;
  if (a.vson != null) { M.sheet.rows[+a.vson].on = e.target.checked; renderSheet(); }
  if (a.vsdish != null) { const r = M.sheet.rows[+a.vsdish]; r.dish = e.target.value || null; r.on = !!r.dish; renderSheet(); }
}
export const _test = { M, estimate, subHTML };
