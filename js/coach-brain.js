// Coach dashboard: each client's daily brain decision (what changed today and why), the coach's override or lock,
// the monthly report (same per-feature cards the client sees) with one personal line the coach can add, and a team
// view sortable by any feature's headline metric.
// Client → coach: profile.brain { decision, report } (normal sync; demo: this phone's own state via js/dash.js).
// Coach → client: Supabase coach_brain { locks, report_line }; with no server, saved on this device (DEMO_KEY), which
// the app on this phone reads (js/brain-today-ui.js). Private signals (cycle) reach the coach only as
// "a private signal on their phone".
const DEMO_KEY = 'qk_coach_brain'; // { clientId: { locks, report_line, at } }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const read = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY) || '{}') || {}; } catch { return {}; } };
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
let ctx; // { state, cloud, toast, renderDetail }
let sortBy = 'training';

export function initCoachBrain(c) {
  ctx = c; c.state.brainCoach ||= {};
  document.querySelector('#cdDetail')?.addEventListener('click', onClick);
  document.addEventListener('click', onTeam);
}
export async function loadBrain(ids = []) {
  if (!ctx) return;
  if (ctx.state.demo) { ctx.state.brainCoach = read(); return; }
  ctx.state.brainCoach = {};
  for (const r of await (ctx.cloud.coachBrains?.(ids) || Promise.resolve([])).catch(() => [])) ctx.state.brainCoach[r.client_id] = { locks: r.locks || {}, report_line: r.report_line || {}, at: r.updated_at };
}
const brainOf = id => { const b = ctx?.state.raw?.profiles.find(p => p.id === id)?.brain; return b && typeof b === 'object' ? b : null; };
const mine = id => ctx.state.brainCoach[id] || { locks: {}, report_line: {} };

/** Report cards: the same per-feature cards the client sees, collapsed to the headline. Pure, exported for tests. */
export function reportCardsHTML(rep) {
  if (!rep?.features?.length) return '';
  return rep.features.map(f => `<details class="bx-feat" data-bxfeat="${esc(f.id)}"><summary><b class="small">${esc(f.title)}</b> <span class="muted small">${esc(f.headline?.label)}: ${esc(f.headline?.text)} ${esc(f.headline?.arrow || '')}</span></summary>
    <ul class="bx-list small">${(f.metrics || []).map(m => `<li>${esc(m.label)}: <b>${esc(m.text)}</b> ${esc(m.arrow || '')} ${esc(m.change && m.change !== 'new' ? m.change : '')}</li>`).join('')}</ul></details>`).join('');
}
export function brainHTML(c) {
  if (!ctx) return '';
  const b = brainOf(c.id), d = b?.decision, rep = b?.report, m = mine(c.id), k = today(), lock = m.locks?.[k], first = esc(String(c.name || '').split(' ')[0]);
  if (!d && !rep) return '';
  const rows = d?.day === k && d.changes?.length ? d.changes.map(x => `<li><b>${esc(x.text)}</b>${x.undone ? ' (undone by client)' : ''}<br><span class="muted small">${esc(x.why)}</span></li>`).join('') : '<li class="muted small">No changes today.</li>';
  const btn = (v, w) => `<button class="${lock?.intensity === v || (v === 'lock' && lock?.lock) ? 'cta' : 'ghost'}" type="button" data-cbset="${v}">${w}</button>`;
  return `<div class="cd-food cd-brain" id="cdBrain"><span class="eyebrow">Today's plan, decided by the app</span>
    <ul class="bx-list">${rows}</ul>${d?.day === k && d.coachNote ? `<p class="small" style="margin:0" id="cbNote"><b>${esc(d.coachNote)}</b>. Your harder session was kept as planned.</p>` : ''}
    <p class="muted small" style="margin:0">Override or lock today. The app follows you over its own rules, except it never raises intensity on a day with illness or recovery signs.${lock ? ` Set: ${esc(lock.lock ? 'locked as planned' : lock.intensity)}.` : ''}</p>
    <div class="btn-row">${btn('lock', 'Lock as planned')}${btn('lighter', 'Lighter')}${btn('rest', 'Recovery day')}${lock ? '<button class="ghost" type="button" data-cbset="clear">Clear</button>' : ''}</div>
    ${rep ? `<span class="eyebrow">${esc(rep.title || 'Monthly report')}</span>${(rep.lines || []).slice(0, 3).map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}${reportCardsHTML(rep)}
    <label class="field small">Your line for ${first}'s report (one line)<input id="cbLine" maxlength="140" value="${esc(m.report_line?.[rep.month || ''] || '')}"></label>
    <div class="btn-row"><button class="ghost" type="button" data-cbline="${esc(rep.month || '')}">Save line</button></div>` : ''}</div>`;
}
/** Team view rows: one per client with a report, sorted by the chosen feature's headline value (highest first). */
export function teamRows(profiles, by = 'training') {
  return (profiles || []).map(p => { const f = p.brain?.report?.features?.find(x => x.id === by); return { id: p.id, name: p.name, v: f?.headline?.value, text: f?.headline?.text, arrow: f?.headline?.arrow }; })
    .filter(r => r.v != null).sort((a, b) => (typeof b.v === 'number' ? b.v : -1) - (typeof a.v === 'number' ? a.v : -1));
}
export function teamHTML(profiles) {
  const ids = [...new Set((profiles || []).flatMap(p => p.brain?.report?.features?.map(f => f.id) || []))];
  if (!ids.length) return '<p class="empty">Monthly reports appear here on the last day of the month.</p>';
  if (!ids.includes(sortBy)) sortBy = ids[0];
  const titles = Object.fromEntries((profiles || []).flatMap(p => p.brain?.report?.features || []).map(f => [f.id, f.title]));
  return `<div class="seg" role="group" aria-label="Sort by">${ids.map(i => `<button type="button" class="${i === sortBy ? 'on' : ''}" data-cbsort="${esc(i)}" aria-pressed="${i === sortBy}">${esc(titles[i])}</button>`).join('')}</div>
    <table class="bx-table"><tbody>${teamRows(profiles, sortBy).map(r => `<tr><td><button type="button" class="linkish" data-client="${esc(r.id)}">${esc(r.name)}</button></td><td><b>${esc(r.text)}</b> ${esc(r.arrow || '')}</td></tr>`).join('')}</tbody></table>`;
}
export function renderTeam() { const el = document.querySelector('#cbTeam'); if (el && ctx) el.innerHTML = teamHTML(ctx.state.raw?.profiles); }

async function save(id, row) {
  const at = new Date().toISOString(), all = ctx.state.brainCoach;
  all[id] = { ...mine(id), ...row, at };
  if (ctx.state.demo) { const d = read(); d[id] = all[id]; try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch {} }
  else await ctx.cloud.setCoachBrain?.(id, { locks: all[id].locks, report_line: all[id].report_line });
}
async function onClick(e) {
  const b = e.target.closest('[data-cbset],[data-cbline]'); if (!b || !ctx) return;
  const id = ctx.state.sel, m = mine(id), k = today();
  if (b.dataset.cbset) {
    const locks = { ...(m.locks || {}) }, v = b.dataset.cbset;
    if (v === 'clear') delete locks[k]; else locks[k] = v === 'lock' ? { lock: true } : { intensity: v };
    for (const d of Object.keys(locks)) if (d < k) delete locks[d];
    await save(id, { locks }); ctx.toast(v === 'clear' ? 'Cleared. The app decides today again.' : 'Saved. The app follows this at the next sync.');
  } else {
    const line = String(document.querySelector('#cbLine')?.value || '').trim().slice(0, 140);
    await save(id, { report_line: { ...(m.report_line || {}), [b.dataset.cbline]: line } }); ctx.toast('Your line is added to their report.');
  }
  ctx.renderDetail();
}
function onTeam(e) {
  if (!ctx) return;
  const pick = e.target.closest('#cbTeam [data-client]'); if (pick) return ctx.select?.(pick.dataset.client);
  const b = e.target.closest('[data-cbsort]'); if (!b) return; sortBy = b.dataset.cbsort; renderTeam();
}
