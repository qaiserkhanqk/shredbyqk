// Scenario viewer (QK only): load a simulated person's app at week 1, 4, 12 or 26 and look around as they would.
// The snapshots come from the 6-month simulation (tools/simulate-6mo.mjs → data/scenarios/<id>/w<N>.json).
// Safety: the real data is backed up first and put back by "Back to my data"; while a scenario is loaded nothing
// syncs to the coach server (app.js makes no cloud client), and cycle data lives in its own encrypted store.
const KEY = 'shred_qk_v1', BACKUP = 'shred_qk_v1_real', ON = 'shred_scenario', OWNER = 'shred_scenarios_owner';
const DAY = 864e5;

const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };

/** { id, week, title } while a scenario is loaded, else null. */
export function scenarioOn() { try { return JSON.parse(get(ON) || 'null'); } catch { return null; } }
export const ownerOn = () => get(OWNER) === '1';
export function toggleOwner() { set(OWNER, ownerOn() ? null : '1'); return ownerOn(); }

/** Move every time in the snapshot so its "today" is the real today: ms timestamps and YYYY-MM-DD dates (values and keys). */
export function shiftTimes(state, simNow, now = Date.now()) {
  const dt = now - simNow, days = Math.round(dt / DAY);
  if (!simNow || !days) return state;
  const lo = simNow - 3 * 365 * DAY, hi = simNow + 365 * DAY, ISO = /^\d{4}-\d{2}-\d{2}$/;
  // 22 Dec 2026: the date is moved as a calendar date, at noon UTC. It was read at noon on the phone's own clock and
  // written back with toISOString (UTC), so on a phone 13 or 14 hours ahead of UTC every date came out a day early.
  const shiftDay = s => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
  const walk = v => {
    if (typeof v === 'number') return v > lo && v < hi ? v + dt : v;
    if (typeof v === 'string') return ISO.test(v) ? shiftDay(v) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[ISO.test(k) ? shiftDay(k) : k] = walk(x); return o; }
    return v;
  };
  return walk(state);
}

export async function scenarioIndex(base = 'data/scenarios/') {
  const r = await fetch(base + 'index.json'); if (!r.ok) throw new Error('no scenarios yet');
  return r.json();
}

/** Load one person at one week; the page reloads into it. */
export async function loadScenario({ id, week, title }, { base = 'data/scenarios/', reload = () => location.reload() } = {}) {
  const r = await fetch(`${base}${id}/w${week}.json`); if (!r.ok) throw new Error(`missing ${id} week ${week}`);
  const snap = await r.json(), meta = snap.__meta || {};
  const { __meta, __cycle, ...state } = snap;
  if (!scenarioOn()) set(BACKUP, get(KEY) ?? '{}'); // only the first time: never back up a scenario over the real data
  set(KEY, JSON.stringify(shiftTimes(state, meta.simNow)));
  set(ON, JSON.stringify({ id, week, title: title || id, cycle: __cycle ? shiftTimes(__cycle, meta.simNow) : null }));
  reload();
}

/** Put the real data back. */
export function exitScenario({ reload = () => location.reload() } = {}) {
  if (!scenarioOn()) return;
  const real = get(BACKUP);
  if (real != null) set(KEY, real);
  set(BACKUP, null); set(ON, null);
  reload();
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The banner shown on every screen while a scenario is loaded. */
export function bannerHTML(on = scenarioOn()) {
  if (!on) return '';
  return `<div class="scen-banner" role="status"><span>Scenario: <b>${esc(on.title)}</b> · week ${esc(on.week)}</span><button type="button" class="linkbtn" data-scen="exit">Back to my data</button></div>`;
}

/** The picker card on the Me screen (owner mode only). */
export function pickerHTML(index, on = scenarioOn(), chosen = on?.id) {
  const list = index?.personas || index || [];
  if (!list.length) return `<span class="eyebrow">Scenarios</span><p class="muted small" style="margin:0">No scenarios on this phone yet.</p>`;
  const cur = list.find(p => p.id === chosen) || list[0];
  return `<span class="eyebrow">Scenarios · QK only</span>
    <label class="field">Person<select id="scenPick">${list.map(p => `<option value="${esc(p.id)}" ${p.id === cur.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>
    <p class="muted small" style="margin:0">${esc(cur.summary || '')}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap">${(cur.weeks || [1, 4, 12, 26]).map(w => `<button type="button" class="${on && on.id === cur.id && +on.week === +w ? 'cta' : 'ghost'}" data-scen="load" data-week="${w}">Week ${w}</button>`).join('')}</div>
    ${on ? `<button type="button" class="ghost full" data-scen="exit">Back to my data</button>` : '<p class="muted small" style="margin:0">Your own data is kept safe and comes back with one tap.</p>'}`;
}
