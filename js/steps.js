// One question at a time (QK, 1 Jan 2027: "one everything on just one tap... no wordings"). Display only: the boxes stay in
// the page and are only hidden, so each screen's own save code and its checks read them exactly as before.
/** The simple layout members see; older browser tests keep every box in view (js/ux-fold.js sets it). */
export const simple = () => globalThis.document?.documentElement?.dataset?.homesimple === '1';

/** groups: [{ els: [elements], about?: RegExp }], in order. save: the form's own button, shown on the last step.
 *  err: where the form says what is wrong; the step it is about opens again. */
export function stepThrough(groups, { save, err = null } = {}) {
  const gs = groups.map(g => ({ ...g, els: (g.els || []).filter(Boolean) })).filter(g => g.els.length); if (!gs.length || !save) return null;
  const nav = document.createElement('div'); nav.className = 'step-nav';
  nav.innerHTML = '<span class="step-bar" aria-hidden="true"><i></i></span><span class="row"><button type="button" class="linkbtn" data-stepback>Back</button><button type="button" class="cta" data-stepnext>Next</button></span>';
  save.before(nav);
  let at = 0;
  const box = () => gs[at].els.map(e => (e.matches('input') ? e : e.querySelector('input:not([type=radio])'))).find(e => e && !e.closest('[hidden]'));
  const show = (i, focus = true) => {
    at = Math.max(0, Math.min(gs.length - 1, i)); const last = at === gs.length - 1;
    gs.forEach((g, n) => g.els.forEach(e => e.classList.toggle('step-off', n !== at)));
    nav.querySelector('i').style.width = `${Math.round((at + 1) / gs.length * 100)}%`;
    nav.querySelector('[data-stepback]').hidden = at === 0; nav.querySelector('[data-stepnext]').hidden = last; save.classList.toggle('step-off', !last);
    if (focus) box()?.focus({ preventScroll: true });
  };
  const next = () => { const b = box(); if (b && b.value === '') return b.focus(); if (err) err.textContent = ''; show(at + 1); };
  nav.addEventListener('click', e => { if (e.target.closest('[data-stepnext]')) next(); else if (e.target.closest('[data-stepback]')) show(at - 1); });
  gs.forEach(g => g.els.forEach(e => e.addEventListener('keydown', k => { if (k.key === 'Enter' && k.target.matches('input') && at < gs.length - 1) { k.preventDefault(); next(); } })));
  save.addEventListener('click', () => setTimeout(() => { const t = err?.isConnected ? err.textContent : ''; const i = t ? gs.findIndex(g => g.about?.test(t)) : -1; if (i >= 0) show(i); }, 0));
  show(0, false);
  return { show, to: el => { const i = gs.findIndex(g => g.els.some(e => e === el || e.contains(el))); if (i >= 0) show(i); } };
}
