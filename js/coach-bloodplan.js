// Coach dashboard: the client's blood results (band and "Why") and the changes the app made to their plan from them
// (js/bloodsplan.js). The coach can remove a change, or edit it: a note to the client, and how many times a week for
// a training change. Same pattern as js/coach-correctives.js.
// Client → coach: profile.blood_plan (sent by the normal sync; demo: this phone's own state).
// Coach → client: Supabase coach_bloodplan { edits }; with no server, saved on this device (demo key below), which the
// app on this phone reads (js/bloodsplan-ui.js).
const DEMO_KEY = 'qk_coach_bloodplan'; // { clientId: { edits, at } }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const read = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY) || '{}') || {}; } catch { return {}; } };
const day = t => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '–');
const STATUS = { never: 'never uploaded', current: 'up to date', retest: 'retest due' };
const BAND = { optimal: 'good', preferred: 'within the lab range', borderline: 'borderline', out: 'out of range', urgent: 'see a doctor soon' };
let ctx; // { state, cloud, toast, renderDetail }

export function initCoachBloodPlan(c) {
  ctx = c; c.state.bloodPlan ||= {};
  document.addEventListener('click', onClick);
}
export async function loadBloodPlan(ids = []) {
  if (!ctx) return;
  if (ctx.state.demo) { ctx.state.bloodPlan = read(); return; }
  ctx.state.bloodPlan = {};
  for (const r of await ctx.cloud.bloodPlans?.(ids).catch(() => []) || []) ctx.state.bloodPlan[r.client_id] = { edits: r.edits || {}, at: r.updated_at };
}
const planOf = id => ctx?.state.raw?.profiles.find(p => p.id === id)?.blood_plan || null;
const editsOf = id => ctx.state.bloodPlan[id]?.edits || {};

export function bloodPlanHTML(c) {
  if (!ctx) return '';
  const p = planOf(c.id); if (!p) return '';
  const status = `<p class="small" style="margin:0" id="cdBloodsStatus" data-status="${esc(p.status || '')}"><b>Bloods:</b> ${esc(STATUS[p.status] || 'not known')}</p>`;
  if (!(p.results?.length || p.changes?.length)) return `<div class="cd-food cd-bloodplan"><span class="eyebrow">Blood results and plan changes</span>${status}</div>`;
  const ed = editsOf(c.id);
  const results = (p.results || []).map(r => `<li class="small"><b>${esc(r.name)}</b> · ${esc(BAND[r.band] || r.band)} <span class="muted">${esc(r.why)}${r.retestAt ? ` · retest ${day(r.retestAt)}` : ''}</span></li>`).join('');
  const rows = (p.changes || []).map(ch => {
    const e = ed[ch.key] || {}, gone = e.remove || ch.removed;
    return `<div class="stack" style="gap:4px;border-top:1px solid var(--line);padding-top:6px" data-cbkey="${esc(ch.key)}">
      <b class="small">${esc(ch.text)}${gone ? ' · removed by you' : ''}</b><span class="muted small">Why: ${esc(ch.why)} · since ${day(ch.since)}</span>
      ${gone ? '' : `${ch.area === 'training' ? `<label class="small">Times a week <input class="cb-week" inputmode="numeric" maxlength="1" style="width:3em" value="${esc(e.perWeek ?? ch.perWeek ?? 1)}"></label>` : ''}
      <label class="small">Note to client <input class="cb-note" maxlength="140" style="width:100%" value="${esc(e.note ?? ch.note ?? '')}"></label>
      <div class="btn-row"><button class="ghost" type="button" data-cbsave="${esc(ch.key)}">Save changes</button><button class="ghost" type="button" data-cbremove="${esc(ch.key)}">Remove</button></div>`}</div>`;
  }).join('');
  return `<div class="cd-food cd-bloodplan"><span class="eyebrow">Blood results and plan changes</span>
    <p class="muted small" style="margin:0">Patterns to plan around, not a diagnosis. Remove or change them; ${esc((c.name || '').split(' ')[0])} sees it at the next sync.</p>
    ${status}
    ${p.hold ? '<p class="small" style="margin:0">An urgent result: no training increase this week.</p>' : ''}
    ${results ? `<ul class="bp-list">${results}</ul>` : ''}${rows}</div>`;
}

/** The irregular-periods flag (js/cycle/status.js irregularCard): only the flag and its date, never cycle data. */
export function cycleFlagHTML(c) {
  const f = ctx?.state.raw?.profiles.find(p => p.id === c.id)?.cycle_flag;
  if (!f?.irregular) return '';
  return `<div class="cd-food cd-cycleflag" id="cdCycleFlag"><span class="eyebrow">Periods</span>
    <p class="small" style="margin:0">The app showed ${esc((c.name || '').split(' ')[0])} its card about irregular periods for 3 months, with a high training load or low logged eating (since ${day(f.at)}). It suggested a doctor and an eating check. Not a diagnosis: check in kindly, and look at their food and training load together.</p></div>`;
}

async function save(id, edits) {
  const at = new Date().toISOString();
  if (ctx.state.demo) { const all = read(); all[id] = { edits, at }; try { localStorage.setItem(DEMO_KEY, JSON.stringify(all)); } catch {} }
  else await ctx.cloud.setBloodPlan(id, edits);
  ctx.state.bloodPlan[id] = { edits, at };
}
async function onClick(e) {
  const b = e.target.closest('[data-cbsave],[data-cbremove]'); if (!b || !ctx) return;
  const id = ctx.state.sel, key = b.dataset.cbsave || b.dataset.cbremove, edits = { ...editsOf(id) };
  if (b.dataset.cbremove) edits[key] = { remove: true };
  else {
    const box = b.closest('[data-cbkey]'), wk = box.querySelector('.cb-week'), note = box.querySelector('.cb-note');
    edits[key] = { ...(wk ? { perWeek: Math.max(1, Math.min(4, +wk.value || 1)) } : {}), note: String(note?.value || '').trim().slice(0, 140) };
  }
  try { await save(id, edits); ctx.toast?.(b.dataset.cbremove ? 'Removed. It comes out of their plan at the next sync.' : 'Saved.'); ctx.renderDetail?.(); }
  catch (err) { ctx.toast?.(`Not saved: ${err.message}`); }
}
