// Food screen additions of build 2, nutrition (23 Dec 2026). Draws only; every rule lives in a pure module:
//   js/food-tips.js      the day brain's food tips, one line each, "Not today" hides one until tomorrow
//   js/log-speed.js      "Again": foods eaten before that match the search, one tap for the same amount
//   js/eatout-picks.js   picks from the searched restaurant that fit what is left today; the travel-day card
//   js/adapt-reason.js   the weekly check-in's one-line reason, the rules holding the target, a kind line after a gap
//   js/plan-micros.js    fibre, iron and B12 lines under the plan
//   js/nutrition-patterns.js  lines from condition patterns a dietitian has signed (none today)
// js/food.js calls these with its own callbacks (thin hooks). Browser test: tests/food-build2-ui.cjs.
import * as TIPS from './food-tips.js';
import * as SPEED from './log-speed.js';
import * as PICKS from './eatout-picks.js';
import * as AR from './adapt-reason.js';
import * as PM from './plan-micros.js';
import * as PAT from './nutrition-patterns.js';
import { richIn, offerRule } from './micros.js';
import { dayFoodFigures } from './food-target.js';
import { itemNutrition } from './menus.js';
import * as N from './nutrition.js';
import { wholeFood } from './foodtext.js';
import { openTo } from './pages.js';

let X = null, tipOpen = null, againCache = [];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const PROTEIN_SNACKS = ['boiled_egg', 'greek_yogurt', 'dahi', 'roasted_chana', 'chana_chaat'];

/**
 * ctx: { S, persist(), toast(), rerender(), hooks(), guards(), noCal(), ramadan(), viewDays(), allowDish(id), dishName(id),
 *        hasDish(id), setSearch(q), openMenu(placeId, itemIndex), log(), logItems(items, source, keepMeals), allowItem(item), outBudget(), signals(), targets(), fmt(n) }
 */
export function initBuild2(ctx) {
  X = ctx;
  const tips = $('#foodTips');
  if (tips) tips.onclick = e => {
    const off = e.target.closest('[data-tipoff]'), find = e.target.closest('[data-tipfind]'), dish = e.target.closest('[data-tipdish]');
    if (off) { TIPS.dismiss(X.S, off.dataset.tipoff); X.persist(); tipOpen = null; renderTips(); X.toast('Hidden for today.'); return; }
    if (dish) { tipOpen = null; renderTips(); return X.setSearch(dish.dataset.tipdish); }
    if (find) {
      const t = currentTips().find(x => x.key === find.dataset.tipfind); if (!t) return;
      if (t.action === 'water') { const w = document.querySelector('#waterCard, #foodWater, [data-water]'); openTo(w); return void w?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } // water is behind "Water and more" (1 Jan 2027)
      if (t.action === 'ramadan') { const r = $('#ramadanDay'); if (r) { if ('open' in r) r.open = true; r.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
      tipOpen = tipOpen === t.key ? null : t.key; renderTips();
    }
  };
  // "Again" in the search results: the person's own last amount, one tap.
  $('#foodResults')?.addEventListener('click', e => {
    const pk = e.target.closest('[data-pick]');
    if (pk) { e.stopPropagation(); const [pid, i] = pk.dataset.pick.split('|'); return void X.openMenu(pid, +i); }
    const b = e.target.closest('[data-again]'); if (!b) return;
    const a = againCache[+b.dataset.again]; if (!a) return;
    e.stopPropagation();
    X.logItems([a.item], 'again'); X.toast(`${a.item.name} added${a.label ? `: ${a.label}` : ''}`); X.setSearch(''); X.rerender();
  });
}

/* ---------- the day brain's food tips ---------- */
const currentTips = () => (X && X.viewDays() === 0 ? TIPS.foodTips(X.hooks(), { guards: X.guards(), noCal: X.noCal(), dismissed: TIPS.dismissedToday(X.S), ramadan: X.ramadan() }) : []);
function dishesFor(t) {
  if (t.nutrient) { const offer = offerRule(X.S.profile || {}); return richIn(t.nutrient, { max: 3, allow: id => X.allowDish(id) && offer.allow(id) }).map(d => d.name); }
  if (t.action === 'protein') return PROTEIN_SNACKS.filter(id => X.hasDish(id) && X.allowDish(id)).slice(0, 3).map(X.dishName);
  return [];
}
export function renderTips() {
  const box = $('#foodTips'); if (!box || !X) return;
  const tips = currentTips();
  if (!tips.length) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<span class="eyebrow">Worth doing today</span>${tips.map(t => {
    const open = tipOpen === t.key, names = open ? dishesFor(t) : [];
    return `<div class="tip-row" data-tipkey="${esc(t.key)}"><p class="small" style="margin:0">${esc(t.text)}</p>
      <div class="tip-acts">${t.find ? `<button type="button" class="linkbtn tip-act" data-tipfind="${esc(t.key)}" aria-expanded="${open}">${esc(t.find)}</button>` : ''}<button type="button" class="linkbtn tip-act" data-tipoff="${esc(t.key)}" aria-label="Hide this tip for today">Not today</button></div>
      ${open ? (names.length ? `<div class="chips-scroll">${names.map(n => `<button type="button" class="mchip" data-tipdish="${esc(n.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*\/.*$/, '').trim())}">${esc(n)}</button>`).join('')}</div>` : '<p class="muted small" style="margin:0">No dish in the app fits your food rules for this one.</p>') : ''}</div>`;
  }).join('')}`;
}

/* ---------- search results: "Again" and restaurant picks ---------- */
/**
 * HTML to put above the search results. q: what is typed; menu: js/menus.js searchPlaces results ([{ place, item }]).
 * okItem(item) → the person's food rules allow this menu item.
 */
export function resultsExtraHTML(q, menu = [], okItem = () => true) {
  if (!X) return '';
  againCache = SPEED.againFor(X.log(), q, { allow: X.allowItem });
  const again = againCache.length ? `<div class="again stack-s" id="foodAgain"><span class="eyebrow">Again</span><div class="chips-scroll">${againCache.map((a, i) =>
    `<button type="button" class="mchip" data-again="${i}">+ ${esc(a.item.name)}${a.label ? ` <span class="muted">· ${esc(a.label)}</span>` : ''}${a.kcal ? `<span class="kc muted"> · ${X.fmt(a.kcal)} kcal</span>` : ''}</button>`).join('')}</div></div>` : '';
  let picksHTML = '';
  const place = menu[0]?.place;
  // Only when the search is the place and nothing else ("kfc", "bait al mandi"): someone who typed "kfc zinger" knows
  // what they want. The rows carry data-pick, not data-menu, so the ordinary results stay the first menu rows.
  const bare = t => String(t).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '');
  // A word that is a food ("apple", "naan", "paratha") means the food, not the place with that word in its name (30 Dec 2026).
  const isFood = !!wholeFood(q) || N.search(q, 3).some(h => h.tier === 1 && !h.loose && !h.name.includes(' · '));
  if (place && !isFood && X.viewDays() === 0 && bare(q).length >= 3 && String(q).trim().split(/\s+/).every(w => !bare(w) || bare(place.name).includes(bare(w)))) {
    const fig = dayFoodFigures(X.S, dayKey(Date.now())), noCal = X.noCal();
    const items = (place.items || []).filter(okItem).map(item => ({ place, item, n: itemNutrition(item) }));
    const r = PICKS.picks(items, { left: fig.visible && fig.target ? fig.left : null, budget: X.outBudget(), noCal });
    if (r.picks.length) picksHTML = `<div class="stack-s" id="foodPicks"><span class="eyebrow">${esc(place.name)} · picks for today</span><p class="muted small" style="margin:0">${esc(r.line)}</p>
      <div class="list">${r.picks.map(p => `<button type="button" class="row food-hit" data-pick="${esc(place.id)}|${place.items.indexOf(p.item)}"><div><b>${esc(p.item.name)}</b><div class="muted small">${p.protein} g protein · ${p.official ? 'the restaurant\'s own figures' : 'QK estimate from the recipe'}</div></div>${p.kcal != null ? `<span class="r data">${X.fmt(p.kcal)} kcal</span>` : ''}</button>`).join('')}</div></div>`;
  }
  return again + picksHTML;
}

/* ---------- the travel-day card (drawn by js/food-prefs-ui.js renderFoodCare) ---------- */
export function travelCard(tags) {
  if (!X) return null;
  return PICKS.travelDay(tags, { has: X.hasDish, allow: X.allowDish, nameOf: X.dishName, fluidLimit: !!X.guards().fluidLimit });
}

/* ---------- the weekly check-in ---------- */
export function reasonHTML(decision, usedBurn = false) {
  if (!X || !decision) return '';
  const line = AR.reasonLine(decision, { loggedDays: X.signals()?.engagement?.fullDays14 ?? X.signals()?.engagement?.foodDays14 ?? null, usedBurn });
  const held = AR.guardsHolding(X.targets(), decision), plateau = AR.isPlateau(decision);
  return `${line ? `<p class="small" id="adaptWhy" style="margin:0">${esc(line)}</p>` : ''}
    ${plateau ? `<p class="small" id="adaptKind" style="margin:0">${esc(AR.PLATEAU_LINE)}</p>` : ''}
    ${held.map(h => `<p class="muted small" data-adaptheld="${h.id}" style="margin:0">${esc(h.text)}</p>`).join('')}
    <details class="fold" id="adaptLimits"><summary class="small">The limits the app keeps</summary><div class="stack-s" style="margin-top:6px">${AR.limitsText({ noCal: X.noCal() }).map(t => `<p class="muted small" style="margin:0">${esc(t)}</p>`).join('')}</div></details>`;
}
export function welcomeBackHTML(weights, adapt) {
  const t = AR.welcomeBack(weights, adapt);
  return t ? `<p class="small" id="adaptBack" style="margin:0">${esc(t)}</p>` : '';
}

/* ---------- under the diet plan ---------- */
export function planExtraHTML(plan, opts = {}) {
  if (!X || !plan) return '';
  const p = X.S.profile || {}, lines = PM.planMicroLines(plan, p, { tip: !(g => g.noPotassiumPush || g.flags.has('ibs'))(X.guards()) }), pp = PAT.patternPlan(X.S, opts);
  const fibre = lines.find(l => l.id === 'fibre'), veg = lines.filter(l => l.id !== 'fibre');
  const aim = PAT.fibreAim(pp, plan.target?.kcal);
  return `${fibre ? `<p class="small" id="planFibre" style="margin:0">${esc(fibre.text)}${aim ? ` Your reviewed aim is ${aim} g.` : ''}</p>` : ''}
    ${veg.length ? `<details class="fold" id="planVeg"><summary class="small"><b>Iron and B12 in this plan</b></summary><div class="stack-s" style="margin-top:6px">${veg.map(l => `<p class="small" style="margin:0">${esc(l.text)}</p>`).join('')}</div></details>` : ''}
    ${pp.notes.length || pp.needs.length ? `<div class="stack-s" id="planPattern"><span class="eyebrow">Reviewed for your health details</span>${[...pp.notes.map(n => n.text), ...pp.needs].map(t => `<p class="small" style="margin:0">${esc(t)}</p>`).join('')}</div>` : ''}`;
}
/** The plan's fibre per option, for js/nutrition-patterns.js applyToPlan. */
export const fibreOfOption = o => PM.optionMicros(o).fibre;
