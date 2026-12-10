// Coach dashboard: the corrective exercises the app added for a client (js/weaklinks.js), with Remove and a sets/reps
// edit. The addition still happens on the client's phone straight away; the coach sees it here and can change it.
// Client → coach: profile.correctives (sent by the normal sync; demo: this phone's own state).
// Coach → client: Supabase coach_correctives { edits }; with no server, saved on this device (demo key below), which
// the app on this phone reads (js/weaklinks-ui.js).
import { LIB } from './library.js';

const DEMO_KEY = 'qk_coach_correctives'; // { clientId: { edits, at } }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const read = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY) || '{}') || {}; } catch { return {}; } };
const day = t => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '–');
let ctx; // { state, cloud, toast, renderDetail }

export function initCoachCorrectives(c) {
  ctx = c; c.state.correctives ||= {};
  document.querySelector('#cdDetail')?.addEventListener('click', onClick);
}
export async function loadCorrectives(ids = []) {
  if (!ctx) return;
  if (ctx.state.demo) { ctx.state.correctives = read(); return; }
  ctx.state.correctives = {};
  for (const r of await ctx.cloud.correctives(ids).catch(() => [])) ctx.state.correctives[r.client_id] = { edits: r.edits || {}, at: r.updated_at };
}
const listOf = id => { const v = ctx?.state.raw?.profiles.find(p => p.id === id)?.correctives; return Array.isArray(v) ? v : []; };
const editsOf = id => ctx.state.correctives[id]?.edits || {};

export function correctivesHTML(c) {
  if (!ctx) return '';
  const list = listOf(c.id); if (!list.length) return '';
  const ed = editsOf(c.id);
  const rows = list.map(w => {
    const e = ed[w.rule] || {}, gone = e.remove || w.removed;
    return `<div class="stack" style="gap:4px;border-top:1px solid var(--line);padding-top:6px" data-ccrule="${esc(w.rule)}">
      <b class="small">${esc(w.label)}${gone ? ' · removed by you' : ''}</b>
      <span class="muted small">Added ${day(w.since)}${w.ex ? ` from ${esc(LIB[w.ex]?.name || w.ex)} sets` : ''} · re-check from ${day(w.retestAt)}</span>
      ${(w.items || []).map(i => { const x = e.items?.[i.id] || {}; return `<div class="hb-row"><span class="small">${esc(LIB[i.id]?.name || i.id)} (${i.where === 'warmup' ? 'warm-up' : 'end'})</span>
        <input class="cc-sets" data-ex="${esc(i.id)}" inputmode="numeric" maxlength="1" style="width:3em" aria-label="Sets" value="${esc(x.sets ?? i.sets)}"> ×
        <input class="cc-reps" data-ex="${esc(i.id)}" maxlength="12" style="width:6em" aria-label="Reps or time" value="${esc(x.reps ?? i.reps)}"></div>`; }).join('')}
      <div class="btn-row">${gone ? '' : `<button class="ghost" type="button" data-ccsave="${esc(w.rule)}">Save changes</button><button class="ghost" type="button" data-ccremove="${esc(w.rule)}">Remove</button>`}</div></div>`;
  }).join('');
  return `<div class="cd-food cd-correctives"><span class="eyebrow">Corrective exercises the app added</span>
    <p class="muted small" style="margin:0">From movement patterns the app kept noticing. Patterns, not a diagnosis. Remove or change them; ${esc(c.name.split(' ')[0])} sees it at the next sync.</p>${rows}</div>`;
}

async function save(id, edits) {
  const at = new Date().toISOString();
  if (ctx.state.demo) { const all = read(); all[id] = { edits, at }; try { localStorage.setItem(DEMO_KEY, JSON.stringify(all)); } catch {} }
  else await ctx.cloud.setCorrectives(id, edits);
  ctx.state.correctives[id] = { edits, at };
}
async function onClick(e) {
  const b = e.target.closest('[data-ccsave],[data-ccremove]'); if (!b || !ctx) return;
  const id = ctx.state.sel, rule = b.dataset.ccsave || b.dataset.ccremove, edits = { ...editsOf(id) };
  if (b.dataset.ccremove) edits[rule] = { remove: true };
  else {
    const box = b.closest('[data-ccrule]'), items = {};
    box.querySelectorAll('.cc-sets').forEach(i => { (items[i.dataset.ex] ||= {}).sets = Math.max(1, Math.min(6, +i.value || 2)); });
    box.querySelectorAll('.cc-reps').forEach(i => { (items[i.dataset.ex] ||= {}).reps = String(i.value || '').trim().slice(0, 12) || undefined; });
    edits[rule] = { items };
  }
  try { await save(id, edits); ctx.toast?.(b.dataset.ccremove ? 'Removed. It comes out of their plan at the next sync.' : 'Saved.'); ctx.renderDetail?.(); }
  catch (err) { ctx.toast?.(`Not saved: ${err.message}`); }
}
