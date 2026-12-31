// Draws "Your picture" (Longevity, section 01), the same "connected" list in Settings → Data sources, and the bloods
// loop strip. Logic and wording rules live in js/picture.js. Read-only: it never changes the app state.
// Each row is a button with data-go (the app's own navigation) and data-picfocus (the element to show once there).
import * as P from './picture.js';
import { readFlags } from './cycle/flags.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const platform = () => (globalThis.Capacitor?.isNativePlatform?.() ? globalThis.Capacitor.getPlatform?.() || null : null);
const cycleOn = () => { try { return !!readFlags().cycleTracking; } catch { return false; } };
export const opts = (now = Date.now()) => ({ now, platform: platform(), cycleOn: cycleOn() });

// Class names: 'app' would clash with the page's .app layout class, so that state is drawn as 'apponly'.
const cls = st => (st === 'app' ? 'apponly' : st);
function rowHTML(r) {
  const sub = r.state === 'off' ? `${r.status} ${r.friction}` : r.state === 'stale' ? `${r.status} ${r.friction}` : r.status;
  return `<li><button type="button" class="pic-row ${cls(r.state)}" data-go="${esc(r.go)}"${r.focus ? ` data-picfocus="${esc(r.focus)}"` : ''}${r.click ? ' data-picclick' : ''} data-picsrc="${esc(r.id)}">
    <span class="pic-dot ${cls(r.state)}" aria-hidden="true"></span><span class="pic-txt"><b>${esc(r.title)}</b><span class="small pic-sub">${esc(sub)}</span></span><span class="chev" aria-hidden="true">›</span></button></li>`;
}
export const listHTML = rows => `<ul class="pic-list" aria-label="Your data sources">${rows.map(rowHTML).join('')}</ul>`;

/** The big honest number, what it means, and the list. */
export function pictureHTML(p) {
  const segs = p.rows.filter(r => r.state !== 'app').map(r => `<i class="${r.state}"></i>`).join('');
  return `<span class="pic-eye">How much Shred can see</span>
    <p class="pic-hl">${p.connected === p.total ? 'Your picture is complete.' : p.connected ? 'More data. Clearer picture.' : 'Start your picture.'}</p>
    <p class="pic-count" id="picCount"><span class="num pic-big">${p.connected}</span> <span class="pic-of">of ${p.total} connected</span></p>
    <div class="pic-bar" aria-hidden="true">${segs}</div>
    <p class="small pic-means" style="margin:0">This shows how complete your picture is, not how healthy you are.</p>
    ${p.stale ? `<p class="small pic-stale" style="margin:0">${p.stale} ${p.stale === 1 ? 'is' : 'are'} out of date.</p>` : ''}
    ${listHTML(p.rows)}`;
}

export function renderPicture(S, el = document.querySelector('#lgPicture')) {
  if (!el) return null;
  const p = P.picture(S, opts());
  el.innerHTML = pictureHTML(p);
  return p;
}

/** Settings → Data sources: the same rows, with the count in one line. */
export function renderSourcesSettings(S, el = document.querySelector('#sourcesBody')) {
  if (!el) return null;
  const p = P.picture(S, opts());
  el.innerHTML = `<p class="muted small" style="margin:0"><b class="data">${p.connected} of ${p.total}</b> connected. This shows how complete your picture is, not how healthy you are. Tap a row to connect it.</p>${listHTML(p.rows)}`;
  const sum = document.querySelector('#sourcesSum'); if (sum) sum.textContent = `Data sources · ${p.connected} of ${p.total}`;
  return p;
}

/** Upload → Act → Retest → See the change, with where the person is now. */
export function loopHTML(S, now = Date.now()) {
  const l = P.bloodLoop(S.longevity?.bloods || [], S.profile?.sex, now);
  const step = (name, i) => { const cls = i === l.step ? 'now' : l.done[i] ? 'done' : 'todo';
    return `<li class="${cls}"${i === l.step ? ' aria-current="step"' : ''}><span class="pic-step-n" aria-hidden="true">${l.done[i] && i !== l.step ? '✓' : i + 1}</span><span>${esc(name)}</span>${cls === 'done' ? '<span class="sr-only"> (done)</span>' : ''}</li>`; };
  return `<div class="pic-loop-wrap" id="lgLoop"><span class="eyebrow">Your bloods loop</span>
    <ol class="pic-loop">${P.LOOP.map(step).join('')}</ol>
    <p class="small" style="margin:0" id="lgLoopLine">${esc(P.loopLine(l, now))}</p>
    ${l.step === 3 ? '<button type="button" class="linkbtn" data-picfocus="#lgChanges">See what changed</button>' : ''}</div>`;
}

const PILL = { urgent: 'needs attention today', review: 'worth a doctor\'s appointment', outside: 'outside the range', within: 'within the range', none: 'no range saved' };
/** Pill tags for the latest results; tapping one opens that test's history. */
export function pillsHTML(latest) {
  if (!latest.length) return '';
  return `<div class="pic-pills" role="group" aria-label="Your results">${latest.map(r => `<button type="button" class="pill ${r.level}" data-lghist="${esc(r.entry.id)}" data-lgpill>${esc(r.marker.name)}<span class="sr-only">, ${PILL[r.level] || ''}</span></button>`).join('')}</div>`;
}

// Once a row's screen is open, show the part that connects it: open a fold, scroll to it, or press it (Sleep opens the
// morning check-in). The screen and its lazy modules may still be drawing, so look for it a few times.
// sel may list fall-backs, best first: "#morningCheck|#readyCard" (the button is hidden once today's check-in is done).
function show(sel, press) {
  let n = 0; if (sel.includes('#readyCard')) document.querySelector('#readyCard')?.setAttribute('data-open', '1'); // it may be tucked behind the stage question
  const go = () => {
    const all = sel.split('|'), found = all.map(q => document.querySelector(q)).map(el => (el && el.offsetParent ? el : null));
    const i = found.findIndex(Boolean), el = found[i];
    if (!el || (i > 0 && n < 6)) { if (++n < 12) { setTimeout(go, 150); return; } if (!el) return; }
    if (el.tagName === 'DETAILS') el.open = true;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (press && i === 0) el.click();
  };
  setTimeout(go, 60);
}
if (typeof document !== 'undefined' && !globalThis.__picFocus) {
  globalThis.__picFocus = true;
  document.addEventListener('click', e => { const b = e.target.closest('[data-picfocus]'); if (b) show(b.dataset.picfocus, b.hasAttribute('data-picclick')); });
}
