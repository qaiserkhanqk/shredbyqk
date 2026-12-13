import { visibleTests } from './fitnessage.js';
// Longevity overview (QK 2026-12-10): "Know your biology" tiles (js/biology.js) and "Your picture" (js/picture-ui.js).
// The bloods screen is js/bloods-ui.js. The old "Your checks" card (push-ups, waist, pulse, grip...) is gone from here;
// its saved results (S.longevity.tests) stay, and inputs() below still reads them for the Healthspan score maths.
import * as L from './longevity.js';
import * as PU from './picture-ui.js';
import * as BIO from './biology.js';
import { nextStep } from './lgnext.js';
import { initBloods, renderBloods } from './bloods-ui.js';
import { initFamily, renderFamily } from './family-ui.js';

let X = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;

/** Everything the score uses, from what the app already knows plus the tests logged here. */
export function inputs(S, now = Date.now()) {
  const p = S.profile || {}, t = S.longevity?.tests || [], v = id => L.latest(t, id, now)?.value ?? null;
  const fa = visibleTests(S,now).at(-1);
  const days = new Set((S.sessions || []).filter(x => !x.demo && now - x.at <= 28 * DAY).map(x => new Date(x.at).toDateString()));
  const steps = Object.entries(S.food?.steps || {}).filter(([k, n]) => now - new Date(k).getTime() <= 14 * DAY && +n > 0).map(([, n]) => +n);
  const sleep = (S.readiness || []).filter(r => now - r.at <= 14 * DAY && r.sleepQ).map(r => r.sleepQ);
  const pulse = v('restHr') ?? (S.vitals || []).filter(x => x.bpm && now - x.at <= 30 * DAY).slice(-1)[0]?.bpm ?? null;
  return { age: +p.age || null, sex: p.sex, heightCm: +p.heightCm || null, fitnessAge: fa ? fa.fitnessAge : null, pushups: v('pushups'),
    strengthPerWeek: (S.sessions || []).some(x => !x.demo) ? days.size / 4 : null, srt: v('srt'), oneLeg: v('oneLeg'),
    steps: steps.length >= 3 ? steps.reduce((a, b) => a + b, 0) / steps.length : null, waist: v('waist'), restHr: pulse, sleepQ: sleep.length >= 3 ? sleep.reduce((a, b) => a + b, 0) / sleep.length : null, grip: v('grip') };
}

export function initLongevity(x) { X = x; initBloods(x); initFamily(x); }
export { renderBloods, renderFamily };

const tileHTML = t => {
  const a = t.dir ? BIO.ARROWS[t.dir] : null;
  const inner = `<span class="bio-top"><b>${esc(t.title)}</b>${a ? `<span class="bio-arrow" aria-label="${a[1]}">${a[0]}</span>` : ''}</span>
    ${t.soon ? '<span class="bio-val muted">Coming soon</span>' : t.value != null ? `<span class="bio-val"><span class="num">${esc(t.value)}</span> <span class="small">${esc(t.unit)}</span></span>` : '<span class="bio-val muted small">Not checked yet</span>'}
    <span class="muted small bio-sub${t.look ? ' look' : ''}">${esc(t.soon ? t.sub : t.value == null ? 'Tap to start' : [t.sub, BIO.ago(t.at)].filter(Boolean).join(' · '))}</span>`;
  return t.soon ? `<div class="card bio-tile soon" data-bio="${t.id}" aria-disabled="true">${inner}</div>`
    : `<button type="button" class="card bio-tile" data-go="${t.go}" data-bio="${t.id}">${inner}</button>`;
};

export function renderLongevity() {
  const S = X.S;
  // "Your next step" leads (js/lgnext.js). The Genes tile is back after Family history (QK, 13 Dec 2026: "bring it back"):
  // greyed out, not tappable, never a value, and never the next step.
  const tiles = BIO.tiles(S), ns = nextStep(tiles);
  $('#lgBio').innerHTML = `${ns ? `<div class="card stack" id="lgNext" data-kind="${ns.kind}"><span class="eyebrow">Your next step</span><b id="lgNextLine">${esc(ns.line)}</b>${ns.cta ? `<button type="button" class="cta" id="lgNextBtn" data-go="${ns.go}">${esc(ns.cta)}</button>` : ''}</div>` : ''}
    <div class="bio-grid">${tiles.map(tileHTML).join('')}</div>
    <p class="muted small" style="margin:0">Patterns from your own readings. Not a diagnosis.</p>`;
  PU.renderPicture(S);
}
