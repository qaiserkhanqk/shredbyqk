// First open: the Welcome screen answers its first taps before the rest of the app has arrived.
//
// 25 Dec 2026. A new person's phone has none of the app saved, so everything must be downloaded: about 2 MB, which
// takes 20 seconds or more on a slow connection. Until then the Welcome screen was on show with buttons that did
// nothing. This file is small (it and what it imports are a few kilobytes) and is asked for before js/app.js, so it
// runs within a second or two and does three things:
//
//  1. Draws the screen in its final look (js/studio-shell.js studioLook), so nothing changes under the finger later.
//  2. For a NEW person only: "Build my plan" opens the first question ("A little about you") and its answers work;
//     its "Next" checks the answers and, on the short sign-up, shows the next question ("main focus").
//     "Try something now" shows its choices. These are the real steps, from the one shared copy of their code
//     (js/signup-about.js), not stand-ins. Nothing is saved here: the app saves when it replays "Next".
//  3. Any other button tapped before the app is here is held, says so in words, and is pressed for them the moment
//     the app arrives (takeOver, called by js/app.js as it finishes starting).
//  4. For a person who has ALREADY joined: takes the Welcome screen off at once. It is part of the page as written, so
//     until now it was on show, sign-up buttons and all, on every open until the app started and removed it. The app
//     still makes the real decision; if it finds the person has not joined after all it puts the screen back
//     (notJoined, called by js/app.js at the line where it decides).
//
// It never saves, reads a profile, builds a plan or decides anything about health or age: every rule stays where it
// was. The age line on the About step (under 13, under 18) is the shared code and behaves the same before and after.
//
// Who is "new": nothing saved on this phone (no app record, no sign-up draft) and a plain address. A link that opens
// a particular place (?tab=, ?calm, a shared plan link) is left to the app, which knows what those mean.
import { studioChoice, studioLook } from './studio-shell.js';
import { launchFlag } from './launch-flags.js';
import { about, renderAbout, bindAbout, aboutReady, drawRoutes } from './signup-about.js';

const d = document, $ = s => d.querySelector(s);
const st = { active: false, first: null, steps: [], pending: null, pendingSel: null, readyAt: null, tookOverAt: null, hidWelcome: false };
const WAIT_ID = 'firstOpenWait';
export const WAIT_TEXT = 'One moment. The app is still loading.';

try { if (studioChoice(location.search) === 'studio') studioLook(d); } catch { /* the app applies the look when it starts */ }

function isNew() {
  try {
    if (localStorage.getItem('shred_qk_v1') || localStorage.getItem('shred_signup_draft')) return false;
    const q = new URLSearchParams(location.search); q.delete('qkTheme');
    return ![...q.keys()].length && !location.hash;
  } catch { return false; } // storage blocked: the app decides what to show
}

/** The same test as joined() in js/app.js, read straight from the saved record: a name, or the short sign-up's mark. */
function hasJoined() {
  try { const p = JSON.parse(localStorage.getItem('shred_qk_v1') || 'null')?.profile; return !!(p?.name || p?.signedUp); }
  catch { return false; } // unreadable or blocked: leave the page as written; the app decides
}
/** Called by js/app.js when its own check says this person has not joined: put the Welcome screen back if it was taken off here. */
function notJoined() { if (st.hidWelcome && $('#welcome')) { $('#welcome').hidden = false; st.hidWelcome = false; return true; } return false; }

/** The first question step, shown the way the app's own step change shows it (the step counter comes with the app). */
function showAbout() {
  renderAbout();
  only('obAbout');
  if ($('#obIntro')) $('#obIntro').hidden = true;
  if ($('#obPrivacy')) $('#obPrivacy').hidden = true;
  $('#welcome').classList.add('stepped');
  $('#welcome').scrollTo?.(0, 0);
}
const only = id => { for (const el of d.querySelectorAll('#welcome > .ob')) el.hidden = el.id !== id; };
const shortPath = () => { try { return launchFlag('shortPlan') === true; } catch { return false; } }; // the app's own switch (shortPlan() in js/app.js)
/** "Next" on the first question. The short sign-up goes straight to "main focus", which can be drawn here; the full
 *  sign-up asks height and weight next, which is the app's step, so there the tap is held like any other. */
function aboutNext() {
  if (!shortPath()) return holdButton($('#aboutNext'));
  if (!aboutReady()) return; // says what is missing (or the under-13 line) in the app's own words
  st.steps.push('#aboutNext');
  drawRoutes(); only('obRoute'); $('#welcome').scrollTo?.(0, 0);
}
/** "Try something now": the same two lines as the app's own button. */
function showQuick() { $('#qkStart').hidden = false; $('#obStart').hidden = true; $('#qkStart').scrollIntoView?.({ block: 'start' }); }

function clearWait() { $('#' + WAIT_ID)?.remove(); for (const b of d.querySelectorAll('#welcome [data-first-open-held]')) { b.removeAttribute('aria-busy'); b.removeAttribute('data-first-open-held'); } }
/** Where to find a button again after the app has redrawn its step: its id, or its first data-… answer inside the step. */
function selOf(b) {
  if (b.id) return '#' + CSS.escape(b.id);
  const host = b.parentElement?.closest('[id]'), k = Object.keys(b.dataset)[0];
  return host && k ? `#${CSS.escape(host.id)} [data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(b.dataset[k])}"]` : null;
}
/** A button the app must answer: remember it (the latest one wins) and say, next to it, that the app is on its way. */
function holdButton(b) {
  clearWait(); st.pending = b; st.pendingSel = selOf(b); b.setAttribute('aria-busy', 'true'); b.setAttribute('data-first-open-held', '');
  const p = d.createElement('p'); p.id = WAIT_ID; p.className = 'small muted'; p.setAttribute('role', 'status'); p.textContent = WAIT_TEXT;
  b.after(p);
}
function hold(e) {
  if (!st.active) return;
  const b = e.target.closest?.('button'); if (!b || !$('#welcome').contains(b)) return;
  if (b.id === 'obMake' || b.id === 'obExplore' || b.id === 'aboutNext' || b.closest('#aboutYou')) return; // served here
  e.preventDefault(); e.stopImmediatePropagation();
  holdButton(b);
}

function start() {
  st.active = true;
  bindAbout();
  $('#obMake').onclick = () => { st.first = 'obMake'; showAbout(); };
  $('#obExplore').onclick = () => { st.first = 'obExplore'; showQuick(); };
  $('#aboutNext').onclick = aboutNext;
  $('#welcome').addEventListener('click', hold, true);
  st.readyAt = performance.now();
}

/**
 * Called once by js/app.js when it has finished starting. The app's own buttons are in place by now (they replaced
 * the two set above), so the taps made early are pressed again on them: the app then does everything it always did
 * for that tap (its records, the draft, the step counter). What the person had typed and where they were is kept.
 */
function takeOver() {
  if (!st.active) return false;
  st.active = false; st.tookOverAt = performance.now();
  $('#welcome').removeEventListener('click', hold, true);
  clearWait();
  const yrs = $('#aboutYears'), typed = yrs ? yrs.value : null, focusId = d.activeElement?.id || null, top = $('#welcome').scrollTop;
  if (st.first) $('#' + st.first)?.click();
  // The app drew the About step again from the shared answers. An age still being typed is not an answer yet
  // (it becomes one when the box is left), so put the typed digits back before anything reads them.
  if (st.first === 'obMake') { const now = $('#aboutYears'); if (now && typed != null && now.value !== typed) now.value = typed; }
  // Steps passed here are pressed again on the app's own buttons, in order: the app checks and SAVES them now.
  for (const sel of st.steps) $(sel)?.click();
  if (st.first === 'obMake' && !st.steps.length) { // still on the first question: keep the cursor and the scroll position
    if (focusId && d.activeElement?.id !== focusId) { try { $('#' + CSS.escape(focusId))?.focus({ preventScroll: true }); } catch { /* focus is a comfort, not a need */ } }
    if (top) $('#welcome').scrollTop = top;
  }
  const p = (st.pending?.isConnected ? st.pending : null) || (st.pendingSel ? $(st.pendingSel) : null); st.pending = null; st.pendingSel = null;
  if (p && !p.disabled && p.getClientRects().length) p.click();
  return true;
}

globalThis.__firstOpen = {
  takeOver, notJoined,
  /** For tests and the timing tool: what this file did. */
  state: () => ({ active: st.active, hidWelcome: st.hidWelcome, first: st.first, steps: [...st.steps], pending: st.pending?.id || st.pendingSel || null, readyAt: st.readyAt, tookOverAt: st.tookOverAt, answers: { ...about } }),
};

try { if (hasJoined() && $('#welcome') && !globalThis.__shred) { $('#welcome').hidden = true; st.hidWelcome = true; } } catch (e) { console.warn('first open', e); }
try { if (isNew() && $('#welcome') && $('#obMake') && $('#obExplore') && $('#aboutYou') && $('#aboutNext') && $('#obAreas') && !globalThis.__shred) start(); } catch (e) { console.warn('first open', e); }
