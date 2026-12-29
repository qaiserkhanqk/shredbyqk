// One safety banner for blood results, the same words on every screen (QK one-phone brief §3, 22 Dec 2026):
// Home, Longevity, Blood results and the Studio health pages all draw alertsHTML(). It leads with:
//   1. a confirmed result past an existing urgent line (the sentence is js/bloods.js assess()'s own, unchanged);
//   2. a value that WOULD be urgent but is not confirmed yet, or is one side of a conflict: "check it against your
//      report now", never worded as a confirmed result;
//   3. unresolved conflicts (two different values for one test in one sample) with the buttons that settle them.
// It never depends on a score, a tile, age or a panel being present, and it prints no value unless the screen asks
// for values (the Studio share view does not). No threshold is defined here.
// 25 Dec 2026 (Digital Twin brief 07.01): only the LATEST confirmed result of a marker is an open urgent alert. An older
// urgent result with a newer one saved is drawn as dated history (both dates, no emergency wording), never erased; it
// is left off Home ('today'), where only what is open now belongs. The reading uses the member's health profile
// (js/bloodsplan.js safetyAlertsFor: a declared diabetes changes what a low glucose result says).
import * as B from './bloods.js';
import { pendingEntries, savedDraft } from './bloodimport.js';
import { safetyAlertsFor } from './bloodsplan.js';
import { saveBloods } from './blood-guard.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const shown = e => { const s = B.shown(e); return `${e.q ? e.q + ' ' : ''}${s.value} ${s.unit}`; };

/** What the banner holds, as data (also used by tests). */
export function alertModel(S, { now = Date.now() } = {}) {
  const log = S?.longevity?.bloods || [], draft = savedDraft(S); B.ensureResultIds(log);
  const alerts = safetyAlertsFor(S, now, draft ? pendingEntries(draft, now, { profileName: S?.profile?.name || '' }) : []);
  return { urgent: alerts.filter(a => a.kind === 'urgent'), verify: alerts.filter(a => a.kind === 'verify'), history: alerts.filter(a => a.kind === 'history'), conflicts: B.conflictsIn(log), draft: !!draft };
}
/**
 * The banner. where: the screen it is on ('bloods' hides the "Open blood results" button). values: false prints no
 * number, unit or date (share view). Returns '' when there is nothing to say.
 */
export function alertsHTML(S, { now = Date.now(), where = '', values = true } = {}) {
  const m = alertModel(S, { now }), past = where === 'today' ? [] : m.history;
  if (!m.urgent.length && !m.verify.length && !m.conflicts.length && !past.length) return '';
  const open = where === 'bloods' ? '' : '<button type="button" class="cta ba-open" data-bago="bloods">Open blood results</button>';
  const head = a => `${esc(a.marker.name)}${values ? ` ${esc(shown(a.entry))} · ${esc(day(a.entry.at))}` : ''}`;
  const urgent = m.urgent.map(a => `<div class="alert urgent ba-item" role="alert" data-ba="urgent" data-ba-id="${esc(a.entry.id)}"><b>${head(a)}</b><span class="small">${esc(a.text)}</span></div>`).join('');
  const verify = m.verify.map(a => `<div class="alert urgent ba-item" role="alert" data-ba="verify" data-ba-id="${esc(a.entry.id)}"><b>Check this result: ${head(a)}</b><span class="small">${esc(a.text)}</span></div>`).join('');
  const history = past.map(a => `<div class="alert assess ba-item" data-ba="history" data-ba-id="${esc(a.entry.id)}"><b>Earlier result, kept as history: ${head(a)}</b><span class="small">${esc(a.text)}${values ? ` Newer result: ${esc(shown(a.newer))} · ${esc(day(a.newer.at))}.` : ''}</span></div>`).join('');
  const conflicts = m.conflicts.map(c => {
    const mk = B.marker(c.id), d = day(c.entries[0].at);
    return `<div class="alert assess ba-item" data-ba="conflict" data-ba-id="${esc(c.id)}"><b>Two different ${esc(mk.name)} values${values ? ` for ${esc(d)}` : ''}</b>
      <span class="small">Two different values are saved for the same sample, so neither is used in your trends, scores or plan. Choose the one printed on your report.</span>
      ${values ? `<span class="row ba-choices" style="gap:8px;flex-wrap:wrap">${c.entries.map((e, i) => `<button type="button" class="ghost" data-bakeep="${esc(c.key)}" data-bai="${i}" data-baid="${esc(e.resultId)}" data-bashown="${esc(c.entries.map(x => x.resultId).join(' '))}">Keep ${esc(shown(e))}</button>`).join('')}<button type="button" class="linkbtn" data-batwo="${esc(c.key)}">Both are right: two separate blood draws</button></span>` : ''}</div>`;
  }).join('');
  return `<div class="ba-alerts stack" data-ba="alerts" aria-label="Blood results that need your attention">${urgent}${verify}${conflicts}${history}${open}</div>`;
}
/** Draw the banner into a host element (kept hidden when empty). */
export function paintAlerts(host, S, opts) { if (!host) return; const h = alertsHTML(S, opts); host.innerHTML = h; host.hidden = !h; }

let installed = false;
/** One click handler for every copy of the banner. ctx: { S(), persist(), tab(id), repaint(), toast(msg) }. */
export function installAlerts(ctx) {
  if (installed || typeof document === 'undefined') return; installed = true;
  document.addEventListener('click', e => {
    const go = e.target.closest?.('[data-bago]'); if (go) { ctx.tab(go.dataset.bago); return; }
    const kp = e.target.closest?.('[data-bakeep]'), two = e.target.closest?.('[data-batwo]'); if (!kp && !two) return;
    const S = ctx.S(), lg = (S.longevity ||= {}), log = lg.bloods || [], key = (kp || two).dataset[kp ? 'bakeep' : 'batwo'], c = B.conflictsIn(log).find(x => x.key === key); if (!c) return;
    const after = () => { ctx.persist(); ctx.repaint(); };
    // By its own id, never its place in the list: another window may have added a value since this was drawn.
    if (kp) { const e2 = c.entries.find(x => x.resultId === kp.dataset.baid); if (!e2) return ctx.repaint(); const t = Date.now(), on = (kp.dataset.bashown || '').split(' '), ids = c.entries.map(x => x.resultId); saveBloods(S, () => { S.longevity.bloods = S.longevity.bloods.map(x => (B.isLive(x) && ids.includes(x.resultId) && x.resultId !== e2.resultId ? { ...x, superseded: t, supersededWhy: 'conflict-resolved' } : x)); }, { named: on, cancel: () => ctx.repaint(), done: () => { ctx.toast(`${B.marker(c.id).name}: kept ${shown(e2)}. The other value is kept as history.`); after(); } }); }
    else saveBloods(S, () => { const xs = S.longevity.bloods, c2 = B.conflictsIn(xs).find(x => x.key === key); S.longevity.bloods = B.splitConflict(xs, c2, Date.now()); }, { cancel: () => ctx.repaint(), done: () => { ctx.toast('Saved as two separate blood draws.'); after(); } });
  });
}
