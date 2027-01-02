// "A little about you": the first question step of sign-up (who they are and their age).
//
// 25 Dec 2026 (first open). This code lived in js/app.js. It moved here unchanged so that two files can use the one
// copy: js/app.js, as before, and js/first-open.js, the small start file that shows this step to a new person while
// the rest of the app is still arriving. It imports only the three small rule files below, on purpose: anything larger
// would have to be downloaded before a new person's first tap could be answered.
//
// What is asked and what each answer may switch on is decided in js/onboarding.js and js/person.js, not here.
// Saving the answers (applyAbout) stays in js/app.js, because that needs the saved profile.
import { personalise, GENDERS } from './onboarding.js';
import * as PERSON from './person.js';
import { ROUTES, MAIN, MORE } from './signup-draft.js';
import { launchFlag } from './launch-flags.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * Has this person joined? Read by the app and by js/first-open.js. signedUp says so; a name alone does too for members
 * from before that mark existed. 27 Dec 2026 (safety brief, phase 6): but a name typed on the first question is saved
 * straight away, so someone who closed the app half-way came back to an empty Home with no plan and no way to carry on.
 * With this step answered and nothing else done yet, they are still signing up: Welcome shows, with its Continue button.
 */
export function hasJoined(S) {
  const p = S?.profile; if (!p) return false;
  if (p.signedUp) return true;
  const done = p.startedAt || p.planAcceptedAt || p.quickStart || S.program?.id || S.plan?.days?.length || S.rehab?.active || S.sessions?.length || S.checkins?.length || S.food?.log?.length;
  return !!p.name && !(p.aboutDone && !done);
}

/** The answers so far on this step. One object for the whole page: the start file and the app read the same one. */
export const about = {};
const chips = (q, set) => `<div class="chips-wrap" role="group">${Object.entries(set).map(([v, l]) => `<button type="button" class="mchip ${about[q] === v ? 'on' : ''}" data-about="${q}" data-val="${v}" aria-pressed="${about[q] === v}">${l}</button>`).join('')}</div>`;
// Sign-up asks everyone's age (the calorie formula needs it); the period rules still work on "under 18 / 18 or over".
export const ageBandOf = a => (a >= 18 ? '18+' : a > 0 ? 'under18' : undefined);
export function renderAbout() {
  about.age = ageBandOf(about.years);
  const r = personalise({ gender: about.gender, age: about.age, periods: about.periods, notNow: about.notNow });
  $('#aboutYou').innerHTML = `<div class="about-q"><b>Which best describes you?</b>${chips('gender', GENDERS)}</div>
    <label class="field about-q" id="aboutAge"><b>How old are you?</b><input id="aboutYears" type="number" inputmode="numeric" min="13" max="99" placeholder="e.g. 30" value="${about.years || ''}"></label>
    <p class="note" id="aboutNote" ${about.age === 'under18' ? '' : 'hidden'}>${esc(about.age === 'under18' ? (r.note || '') : '')}</p>
    <p class="note">Stays on this phone. Change it any time.</p>`;
  // 1 Jan 2027: the under-18 note shows while the age is typed. Drawn on leaving the box, it pushed Next down in the middle
  // of a tap on it, and the tap was lost (found by tests/female-signup-ui.cjs).
  $('#aboutYears').oninput = e => { const ra = PERSON.readAge(e.target.value), young = ra.ok && ageBandOf(ra.years) === 'under18', n = $('#aboutNote'); if (!n || young === !n.hidden) return;
    n.textContent = young ? personalise({ gender: about.gender, age: 'under18' }).note || '' : ''; n.hidden = !young; };
  $('#aboutYears').onchange = e => { const ra = PERSON.readAge(e.target.value), er = $('#aboutErr'); about.years = ra.ok ? ra.years : undefined; /* 26 Dec 2026 (audit A01): completed years, never rounded */ delete about.periods; delete about.notNow;
    // The "answers needed" line is left alone here and cleared by Next: hiding it now moved the Next button up in the
    // middle of a tap on it, and the tap was lost (found by tests/e2e.cjs, 23 Dec 2026). Only the under-13 line changes here.
    if (er) { if (ra.under13) { er.hidden = false; er.textContent = PERSON.UNDER13_TEXT; } else if (ra.decimal) { er.hidden = false; er.textContent = PERSON.WHOLE_AGE_TEXT; } else if ([PERSON.UNDER13_TEXT, PERSON.WHOLE_AGE_TEXT].includes(er.textContent)) er.hidden = true; } if (ra.under13 || ra.decimal) return; // under 13: say so, kindly; never carry on in silence (23 Dec 2026)
    renderAbout(); };
}

let cycleTap = null; // the app's own handler for a "Your cycle" answer on this step (js/cycle/setup-ui.js); none before the app is here
/**
 * Wires the taps on this step. Called by js/first-open.js (no cycle handler yet) and again by js/app.js (with it);
 * the second call replaces the first, so there is never more than one handler.
 */
export function bindAbout({ onCycleSetup } = {}) {
  if (onCycleSetup) cycleTap = onCycleSetup;
  $('#aboutYou').onclick = e => {
    const c = e.target.closest('[data-cysetup]');
    if (c) { if (!cycleTap) return; about.cycle = cycleTap(about.cycle || {}, c.dataset.cysetup, c.dataset.val); return renderAbout(); }
    const b = e.target.closest('[data-about]'); if (!b) return;
    const q = b.dataset.about; about[q] = b.dataset.val;
    for (const k of ({ gender: ['periods', 'notNow'], periods: ['notNow'] })[q] || []) delete about[k]; // later answers depend on this one
    renderAbout();
  };
}

/**
 * "Next" on this step: are the answers there? Sex and age are needed before any plan ("Other or prefer not to say" is
 * an answer); under 13 the sign-up stops here with a kind line and nothing typed is saved (23 Dec 2026, audit finding 1).
 * Says what is missing in the step's own line and moves the cursor there. savedGender: the answer already on the
 * profile when this step was done before (the app passes it; the start file has no profile and passes nothing).
 */
export function aboutReady(savedGender = null) {
  const miss = PERSON.aboutMissing({ gender: about.gender || savedGender || null, age: $('#aboutYears')?.value || about.years || '' }), er = $('#aboutErr');
  if (miss) { if (er) { er.hidden = false; er.textContent = miss === 'under13' ? PERSON.UNDER13_TEXT : PERSON.ABOUT_NEED[miss]; } (miss === 'gender' || miss === 'both' ? $('#aboutYou .mchip') : $('#aboutYears'))?.focus(); return false; }
  if (er) er.hidden = true;
  return true;
}

// Stage 3: five routes (js/signup-draft.js ROUTES); data-area keeps the identifiers the rest of the app uses.
const OB_ROUTE_AREA = { physical: 'physical', sport: 'performance', hybrid: 'hybrid', rehab: 'rehab', wellbeing: 'mental' };
/** The "main focus" choices. Drawing only: what a choice leads to is the app's business. */
export function drawRoutes() {
  // 27 Dec 2026 (QK approved the flow): the short sign-up asks for one main goal. Injury, another sport and the rest are
  // asked next as add-ons, so nobody has to choose between "my knee hurts" and "I want muscle".
  let short = false; try { short = launchFlag('shortPlan'); } catch { /* the longer path */ }
  if (short) {
    const b = g => `<button type="button" data-main="${g.id}"><b>${esc(g.label)}</b></button>`, t = $('#obFocusTitle'); if (t) t.textContent = 'What\'s your main goal?';
    $('#obAreas').innerHTML = MAIN.map(b).join('') + `<details class="ob-know"><summary>More</summary><div class="ob-pick">${MORE.map(b).join('')}</div></details>`; return;
  }
  $('#obAreas').innerHTML = ROUTES.map(r => `<button type="button" data-area="${OB_ROUTE_AREA[r.id]}" data-route="${r.id}" data-focus="${r.focus}"${r.id === 'hybrid' ? ' id="obHybrid"' : ''}><b>${esc(r.label)}</b><span>${esc(r.sub)}</span></button>`).join(''); }
