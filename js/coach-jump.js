// Coach dashboard jump row (clean pass round 2, 11 Dec 2026): the sticky row of section chips (#cdNav in coach.html)
// shows which section is on screen, and hides chips for sections that are hidden. Navigation only.
export function initCoachJump(doc = document) {
  const nav = doc.getElementById('cdNav'); if (!nav) return;
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const target = a => doc.getElementById(a.getAttribute('href').slice(1));
  const sync = () => links.forEach(a => { const t = target(a), h = !t || !!t.closest('[hidden]'); if (a.hidden !== h) a.hidden = h; }); // only real changes, or the observer would wake itself
  const mark = id => links.forEach(a => { if (a.getAttribute('href') === `#${id}`) { a.setAttribute('aria-current', 'true'); if (a.offsetLeft < nav.scrollLeft || a.offsetLeft + a.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - 8 }); } else a.removeAttribute('aria-current'); });
  sync();
  new MutationObserver(sync).observe(doc.getElementById('cdMain') || doc.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  if (!('IntersectionObserver' in globalThis)) return;
  const seen = new Map();
  const io = new IntersectionObserver(es => {
    es.forEach(e => seen.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : null));
    const top = [...seen].filter(([, y]) => y != null).sort((a, b) => a[1] - b[1])[0];
    if (top) mark(top[0]);
  }, { rootMargin: '-64px 0px -55% 0px' });
  links.forEach(a => { const t = target(a); if (t) io.observe(t); });
  nav.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a) mark(a.getAttribute('href').slice(1)); });
}
initCoachJump();
