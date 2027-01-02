// The gut guide sheet (js/gutguide.js holds the logic and the sources). Opened from Longevity's "Gut health" row, and
// from an organ in the 3D viewer. Loaded with import() on first open, so start-up is unchanged. Writes only
// S.gutGuide.ticks (foods tapped in) through toggle(); the plate is not saved: it is a place to try ideas.
import { ensureCss } from './move-ui.js';
import * as G from './gutguide.js';
import { may } from './food-names.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PLATE_PICKS = ['atta', 'rice', 'naan', 'paratha', 'daal', 'chana', 'chicken', 'egg', 'fish', 'spinach', 'okra', 'cucumber', 'carrot', 'guava', 'banana', 'dahi', 'raita', 'lassi', 'cola', 'sweet'];

/** Ring showing count of goal, drawn as SVG so it scales and reads well at any size. */
function ring(count, goal) {
  const r = 46, c = 2 * Math.PI * r, f = Math.min(1, count / goal);
  return `<svg class="gg-ring" viewBox="0 0 110 110" role="img" aria-label="${count} of ${goal} different plants this week">
    <circle cx="55" cy="55" r="${r}" class="gg-ring-bg"/><circle cx="55" cy="55" r="${r}" class="gg-ring-fg" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 55 55)"/>
    <text x="55" y="53" text-anchor="middle" class="gg-ring-n">${count}</text><text x="55" y="72" text-anchor="middle" class="gg-ring-of">of ${goal}</text></svg>`;
}

/**
 * Open the sheet. opts: { doc, S, save, now, tz, on3d, onClose }. save(): persist S after a tap. on3d(organ): open the
 * 3D viewer on that organ (the app passes it; absent means no 3D button). Returns { close, state }.
 */
export function openGutGuide({ doc = globalThis.document, S = {}, save = () => {}, now = () => Date.now(), tz, on3d = null, onPlan = null, onClose } = {}) {
  ensureCss(doc);
  doc.querySelector('.gg-sheet')?.__ggClose?.();
  const st = { group: 'pulse', plate: [], q: '', msg: '' };
  const back = doc.activeElement, ac = new AbortController();
  const el = doc.createElement('div');
  el.className = 'av-sheet gg-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ggTitle');
  doc.body.appendChild(el);

  function render() {
    const wk = G.week(S, { now: now(), tz }), ctx = G.context(S), idea = G.nextIdea(S, wk), today = wk.to;
    const have = new Set(wk.plants.map(p => p.id)), src = Object.fromEntries(wk.plants.map(p => [p.id, p.src]));
    const tappedToday = new Set((S.gutGuide?.ticks || []).filter(t => t.day === today).map(t => `${t.kind}:${t.id}`));
    const pl = G.plate(st.plate, S);
    const fermToday = wk.fermentDays.includes(today);
    el.innerHTML = `
    <div class="av-head"><div><span class="av-kind">Longevity · gut</span><h2 id="ggTitle">Your gut</h2></div>
      <button type="button" class="av-close" data-gg="close" aria-label="Close the gut guide">Close</button></div>
    ${ctx.banner ? `<p class="gg-banner" role="note">${esc(ctx.banner)}</p>` : ''}
    ${ctx.ibs ? `<p class="gg-banner" role="note">With IBS, a low-FODMAP diet can help, but it is meant to be done for a short time with a dietitian, not on your own. <a href="https://doi.org/${G.SOURCES.lacy2021.doi}" target="_blank" rel="noopener">ACG guideline</a></p>` : ''}

    <section class="gg-card" aria-labelledby="ggPlantsH">
      <div class="gg-top">${ring(wk.count, wk.goal)}
        <div><h3 id="ggPlantsH">Plants this week</h3><p class="av-muted">Different plant foods since Monday: grains, daal, vegetables, fruit, nuts, herbs. Each counts once.</p>
        <div class="gg-groups">${Object.entries(G.GROUPS).map(([k, g]) => `<span class="gg-gchip${wk.groups[k] ? ' on' : ''}" data-group-count="${k}"><span aria-hidden="true">${g.icon}</span> ${esc(g.name)} <b>${wk.groups[k]}</b></span>`).join('')}</div></div></div>
      ${idea ? `<div class="gg-idea" data-why="${esc(idea.why)}"><span class="eyebrow">Next idea</span><p>${esc(idea.text)}</p><div class="gg-actions">${idea.id && !have.has(idea.id) ? `<button type="button" data-gg="tick" data-kind="plant" data-id="${esc(idea.id)}">I had this today</button>` : ''}${idea.id && onPlan && G.planChipFor(S, idea.id) ? `<button type="button" data-gg="plan" data-id="${esc(idea.id)}">Add to my plan</button>` : ''}</div></div>` : ''}
      <p class="gg-planmsg" id="ggPlanMsg" role="status" aria-live="polite">${esc(st.msg || '')}</p>
      <div class="av-row gg-tabs" role="tablist" aria-label="Plant groups">${Object.entries(G.GROUPS).map(([k, g]) => `<button type="button" role="tab" data-gg="group" data-g="${k}" aria-selected="${st.group === k}">${g.icon} ${esc(g.name)}</button>`).join('')}</div>
      <div class="gg-chips" role="group" aria-label="Tap what you ate today">${G.PLANTS.filter(p => p.group === st.group).map(p => {
        const on = tappedToday.has(`plant:${p.id}`), fromLog = src[p.id] === 'log';
        return `<button type="button" class="gg-chip${have.has(p.id) ? ' have' : ''}" data-gg="tick" data-kind="plant" data-id="${p.id}" aria-pressed="${on || fromLog}"${fromLog ? ' disabled title="From your food log"' : ''}>${esc(p.name)}${fromLog ? ' <span class="gg-src">log</span>' : ''}</button>`; }).join('')}</div>
      <p class="av-muted gg-fine">Tap what you ate today; meals you log in Nutrition count on their own. Thirty a week is a goal from a large study of volunteers (<a href="https://doi.org/${G.SOURCES.mcdonald2018.doi}" target="_blank" rel="noopener">McDonald 2018</a>), not a rule.</p>
    </section>

    <section class="gg-card" aria-labelledby="ggFermH">
      <h3 id="ggFermH">Fermented foods</h3>
      <ol class="gg-week" aria-label="Days this week with a fermented food">${wk.days.map((d, i) => `<li class="${wk.fermentDays.includes(d) ? 'on' : ''}${d === today ? ' today' : ''}${d > today ? ' later' : ''}"><span class="gg-dot" aria-hidden="true"></span><span>${DAY[i]}</span><span class="sr">${wk.fermentDays.includes(d) ? 'had one' : d > today ? 'still to come' : 'none'}</span></li>`).join('')}</ol>
      <div class="gg-chips" role="group" aria-label="Fermented food today">${G.FERMENTED.map(f => `<button type="button" class="gg-chip" data-gg="tick" data-kind="ferment" data-id="${f.id}" aria-pressed="${tappedToday.has(`ferment:${f.id}`)}">${esc(f.name)}</button>`).join('')}</div>
      <p class="av-muted gg-fine">${fermToday ? 'Done for today.' : 'One a day is plenty' + (may(S)('dairy') ? ': dahi with lunch or a glass of lassi.' : '.')} In a small trial, more fermented food went with a more varied microbiome (<a href="https://doi.org/${G.SOURCES.wastyk2021.doi}" target="_blank" rel="noopener">Wastyk 2021</a>). Achar isn't counted: most shop pickles aren't live-fermented and are very salty.</p>
    </section>

    <section class="gg-card" aria-labelledby="ggFibreH">
      <h3 id="ggFibreH">Fibre</h3><p id="ggFibre">${esc(G.fibreLine(S, wk))}</p>
      <p class="av-muted gg-fine">Large studies link 25 to 29 g of fibre a day with less heart disease, type 2 diabetes and bowel cancer (<a href="https://doi.org/${G.SOURCES.reynolds2019.doi}" target="_blank" rel="noopener">Reynolds 2019</a>). Your target comes from your calories, the same one Nutrition shows.</p>
    </section>

    <section class="gg-card" aria-labelledby="ggPlateH">
      <h3 id="ggPlateH">Build a plate</h3><p class="av-muted">Put a usual meal together and see what it covers. Nothing here is saved or logged.</p>
      <div class="gg-plate" aria-live="polite">
        <div class="gg-plate-dish" aria-label="Your plate">${pl.items.length ? pl.items.map(i => `<button type="button" class="gg-on-plate" data-gg="unplate" data-id="${i.id}" aria-label="Take ${esc(i.name)} off the plate">${esc(i.name)} ×</button>`).join('') : '<span class="av-muted">Empty plate</span>'}</div>
        <ul class="gg-slots">${pl.slots.map(s => `<li class="${s.on ? 'on' : ''}" data-slot="${s.id}"><span aria-hidden="true">${s.on ? '✓' : '○'}</span> ${esc(s.name)}</li>`).join('')}</ul>
        <p class="gg-line" id="ggPlateLine">${esc(pl.line)}</p>
        ${pl.swaps.map(w => `<div class="gg-swap"><span>${esc(w.text)}</span><button type="button" data-gg="swap" data-to="${w.to}" data-from="${w.from}"${w.add ? ' data-add="1"' : ''}>${w.add ? 'Add it' : 'Swap it'}</button></div>`).join('')}
      </div>
      <div class="gg-chips" role="group" aria-label="Foods to put on the plate">${PLATE_PICKS.map(id => G.itemOf(id)).map(i => `<button type="button" class="gg-chip" data-gg="plate" data-id="${i.id}" aria-pressed="${st.plate.includes(i.id)}">${esc(i.name)}</button>`).join('')}</div>
    </section>

    ${on3d ? `<section class="gg-card"><h3>See it in 3D</h3><p class="av-muted">Turn the body round and tap the stomach, the intestines or the liver to see what each does and which foods help.</p>
      <div class="av-row"><button type="button" data-gg="3d" data-organ="large intestine">Large intestine</button><button type="button" data-gg="3d" data-organ="stomach">Stomach</button><button type="button" data-gg="3d" data-organ="liver">Liver</button></div></section>` : ''}

    <details class="gg-card gg-warn"><summary>When to see a doctor instead</summary>
      <p>If you have any of these, food changes can wait: please see a doctor.</p>
      <ul>${G.WARNING_SIGNS.map(w => `<li>${esc(w.q)}${w.level === 'urgent' ? ' <b>(today)</b>' : ''}</li>`).join('')}</ul></details>
    <details class="gg-card"><summary data-srcs>Where this comes from</summary>
      <ul class="gg-src-list">${Object.values(G.SOURCES).map(s => `<li>${esc(s.says)} <span class="av-muted">${esc(s.cite)}${s.doi ? `, <a href="https://doi.org/${s.doi}" target="_blank" rel="noopener">doi:${esc(s.doi)}</a>` : ''}</span></li>`).join('')}</ul>
      <p class="av-muted">${esc(G.REVIEW_STATUS)}. Everyday food habits for the gut in general, not medical care.</p></details>`;
  }

  const close = () => { if (!el.isConnected) return; ac.abort(); el.remove(); back?.focus?.(); onClose?.(); };
  el.__ggClose = close;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-gg]'); if (!b || b.disabled) return;
    const a = b.dataset.gg, keep = b.dataset.gg + (b.dataset.id || b.dataset.g || b.dataset.to || '');
    if (a === 'close') return close();
    if (a === 'tick') { G.toggle(S, b.dataset.kind, b.dataset.id, { now: now(), tz }); save(); }
    if (a === 'group') st.group = b.dataset.g;
    if (a === 'plate') st.plate = st.plate.includes(b.dataset.id) ? st.plate.filter(x => x !== b.dataset.id) : [...st.plate, b.dataset.id];
    if (a === 'unplate') st.plate = st.plate.filter(x => x !== b.dataset.id);
    // Checked again at the tap (journey brief check 13, 19 Dec 2026): a swap still on screen after Nutrition's rules
    // changed is not applied unless it is still the allowed swap for that food.
    if (a === 'swap') { const ok = G.swapFor(S, b.dataset.from); if (ok && ok.to === b.dataset.to) st.plate = b.dataset.add ? [...new Set([...st.plate, b.dataset.to])] : [...new Set(st.plate.map(x => (x === b.dataset.from ? b.dataset.to : x)))]; }
    if (a === '3d') return on3d?.(b.dataset.organ);
    if (a === 'plan') { const c = G.planChipFor(S, b.dataset.id); if (c && onPlan) st.msg = G.planMessage(onPlan(c.meal, c.chip), c.label); else if (!c) st.msg = 'Nutrition keeps this food out for you, so it was not added.'; }
    render();
    // Keep focus on the control that was pressed (or its replacement) so keyboard and screen-reader users don't lose their place.
    const again = [...el.querySelectorAll('[data-gg]')].find(x => x.dataset.gg + (x.dataset.id || x.dataset.g || x.dataset.to || '') === keep);
    (again || el.querySelector('.av-close'))?.focus();
  }, { signal: ac.signal });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }, { signal: ac.signal });
  render(); el.querySelector('.av-close').focus();
  return { close, state: st, render };
}
