// The Food sheets added after the MyFitnessPal / MacroFactor comparison (docs/research/nutrition-compare-2026-12-05.md):
// Quick Add, scan a nutrition label, My recipes, foods high in a nutrient, the grocery list, and the big-meal planner.
// They open in the Food sheet (#foodSheetBody) so nothing new sits on the page until it's asked for (QK, 2026-12-05:
// "I don't want the nutrition tab way too crowded"). The logic lives in js/foodplus.js; this file only draws and wires.
import * as N from './nutrition.js';
import * as P from './foodplus.js';

let A; // api from food.js: { F, esc, fmt, r0, tr, toast, persist, S, addEntry, renderFood, closeSheet, openPlus, mealList, defaultMeal, readLabel, setSearch, profile }
let st = null; // the open sheet's state

export function initPlus(api) { A = api; registerCustom(); }
/** Your own foods (quick adds, labels, recipes) are products: register them so the log can look them up after a reload. */
export function registerCustom() { for (const p of A.F().custom || []) N.registerProduct(p); }
const custom = () => (A.F().custom ||= []);
export function keepCustom(p) {
  custom().unshift(p); N.registerProduct(p);
  // Old quick adds no one logs any more can go; labels and recipes stay until deleted.
  const quick = custom().filter(x => x.kind === 'quick'), used = new Set(A.F().log.map(e => e.ref?.id));
  if (quick.length > 80) A.F().custom = custom().filter(x => x.kind !== 'quick' || used.has(x.code) || quick.indexOf(x) < 80);
}
const back = '<button type="button" class="sheet-back" data-pback>&#8249; Back</button>';
const mealSeg = meal => `<div class="fq"><span class="eyebrow">${A.tr('Which meal?')}</span><div class="seg fseg" data-key="pmeal" role="group">${A.mealList().map(m => `<button type="button" data-v="${m}" class="${m === meal ? 'on' : ''}" aria-pressed="${m === meal}">${A.esc(A.tr(m))}</button>`).join('')}</div></div>`;
const num = (id, label, v = '', ph = '') => `<label class="field">${label}<input id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${v ?? ''}" placeholder="${ph}"></label>`;
const val = id => { const el = document.getElementById(id); return el && el.value !== '' ? +el.value : null; };
const body = () => document.getElementById('foodSheetBody');

/** Opens one of the sheets: 'quick' | 'label' | 'recipes' | 'recipe' | 'nutrient' | 'grocery'. */
export function open(kind, o = {}) {
  st = { kind, meal: o.meal || A.defaultMeal(), ...o };
  if (kind === 'recipe') st.r ||= { name: '', servings: null, items: [] }; // 25 Dec 2026: the plate count is asked, never assumed
  if (kind === 'nutrient') st.n ||= 'iron';
  if (kind === 'grocery') st.days ||= 7;
  A.openPlus(); draw();
}
export const isOpen = () => !!st;
export function close() { st = null; }

function draw() {
  const b = body(); if (!b || !st) return;
  b.innerHTML = back + ({ quick, label, recipes, recipe, nutrient, grocery }[st.kind] || (() => ''))();
}

/* ---------- Quick Add ---------- */
function quick() {
  return `<div><span class="eyebrow">Quick add</span><h2 class="display h2" style="margin-top:6px">Just the numbers</h2>
    <p class="muted small" style="margin:4px 0 0">For a label you're holding or a meal with no match. Calories alone are fine.</p></div>
    ${num('qkKcal', 'Calories (kcal)', st.kcal, 'e.g. 450')}
    <div class="grid3">${num('qkP', 'Protein g', st.p)}${num('qkC', 'Carbs g', st.c)}${num('qkF', 'Fat g', st.f)}</div>
    <label class="field">Name (optional)<input id="qkName" maxlength="60" placeholder="e.g. Office lunch box" value="${A.esc(st.name || '')}"></label>
    ${mealSeg(st.meal)}
    <p class="muted small" id="qkNote" style="margin:0"></p>
    <button type="button" class="cta" data-psave="quick">${A.esc(A.tr('Add to ' + st.meal.toLowerCase()))}</button>`;
}
function saveQuick() {
  const p = P.quickProduct({ kcal: val('qkKcal'), protein: val('qkP'), carbs: val('qkC'), fat: val('qkF'), name: document.getElementById('qkName')?.value });
  if (!p) return A.toast('Type the calories first.');
  keepCustom(p);
  A.addEntry({ t: 'bc', id: p.code }, { servings: 1 }, 'quick', { meal: st.meal });
  A.toast(p.guessedMacros ? `${Math.round(p.per100.kcal)} kcal added. Protein, carbs and fat are a typical split.` : 'Added');
  done();
}

/* ---------- Scan a nutrition label ---------- */
function label() {
  const v = st.v || {}, per = v.per || '100g';
  return `<div><span class="eyebrow">Your own packaged food</span><h2 class="display h2" style="margin-top:6px">Scan a nutrition label</h2>
    <p class="muted small" style="margin:4px 0 0">Snap the table on the back of the pack. The app reads the numbers; check them against the label, then save. It's in your search from then on.</p></div>
    ${A.canRead ? `<button type="button" class="ghost full" data-plabel="snap">${st.reading ? 'Reading the label…' : '📷 Snap the label'}</button><input type="file" accept="image/*" capture="environment" id="plLabelPhoto" hidden>` : A.minorRead ? '<p class="muted small" style="margin:0">Label photo reading is for adults. Type the numbers from the label instead.</p>' : '<p class="muted small" style="margin:0">Photo reading needs QK\'s server. Type the numbers from the label instead.</p>'}
    <label class="field">Name on the front<input id="plName" maxlength="60" placeholder="e.g. Shan bihari masala, Nestlé Milkpak" value="${A.esc(v.name || '')}"></label>
    <div class="fq"><span class="eyebrow">The label shows values</span><div class="seg fseg" data-key="lper" role="group"><button type="button" data-v="100g" class="${per === '100g' ? 'on' : ''}" aria-pressed="${per === '100g'}">Per 100 g</button><button type="button" data-v="serving" class="${per === 'serving' ? 'on' : ''}" aria-pressed="${per === 'serving'}">Per serving</button></div></div>
    ${num('plServ', per === 'serving' ? 'One serving is (grams)' : 'One serving is (grams, optional)', v.servingG, 'e.g. 30')}
    <div class="grid2">${num('plKcal', 'Calories (kcal)', v.kcal)}${num('plP', 'Protein g', v.protein)}</div>
    <div class="grid2">${num('plC', 'Carbohydrate g', v.carbs)}${num('plF', 'Fat g', v.fat)}</div>
    <details class="fold"><summary class="small">Fibre, sugar, salt</summary><div class="grid3">${num('plFi', 'Fibre g', v.fibre)}${num('plSu', 'Sugar g', v.sugar)}${num('plSa', 'Salt g', v.salt)}</div></details>
    <p class="small warn-note" id="plWarn" ${st.warn ? '' : 'hidden'}>${A.esc(st.warn || '')}</p>
    <button type="button" class="cta" data-psave="label">Save and add 1 serving to ${A.esc(st.meal.toLowerCase())}</button>
    <button type="button" class="ghost full" data-psave="labelOnly">Just save it to my foods</button>`;
}
function readLabelForm() {
  return { name: document.getElementById('plName')?.value, per: st.v?.per || '100g', servingG: val('plServ'), kcal: val('plKcal'), protein: val('plP'), carbs: val('plC'), fat: val('plF'), fibre: val('plFi'), sugar: val('plSu'), salt: val('plSa') };
}
function saveLabel(andLog) {
  const p = P.labelProduct(readLabelForm());
  if (p.error) { st.v = readLabelForm(); st.warn = p.error; return draw(); }
  if (p.warn && !st.warned) { st.v = readLabelForm(); st.warn = `${p.warn} Tap save again if the label really says this.`; st.warned = true; return draw(); }
  keepCustom(p);
  if (andLog) A.addEntry({ t: 'bc', id: p.code }, p.servingG ? { servings: 1 } : { grams: 100 }, 'label', { meal: st.meal });
  A.toast(andLog ? `${p.name} saved and added` : `${p.name} saved. Search for it any time.`);
  done();
}
async function snapLabel(file) {
  st.v = readLabelForm(); st.reading = true; draw();
  try {
    const r = await A.readLabel(file);
    if (!st || st.kind !== 'label') return;
    st.reading = false;
    if (!r || !(r.kcal > 0)) { A.toast('Couldn\'t read that label. Try a sharper photo in good light, or type the numbers.'); return draw(); }
    st.v = { ...st.v, ...Object.fromEntries(Object.entries(r).filter(([, x]) => x != null && x !== '')), name: st.v.name || r.name || '' };
    st.warn = 'Check each number against the label before saving.'; st.warned = false;
    draw();
  } catch { if (st) { st.reading = false; A.toast('Couldn\'t read the label right now. Type the numbers instead.'); draw(); } }
}

/* ---------- My recipes ---------- */
function recipes() {
  const list = custom().filter(p => p.kind === 'recipe' && !p.hidden);
  return `<div><span class="eyebrow">Home cooking</span><h2 class="display h2" style="margin-top:6px">My recipes</h2>
    <p class="muted small" style="margin:4px 0 0">Add the ingredients and how many plates the pot makes, once. Then log one plate in a tap.</p></div>
    ${list.length ? `<div class="list">${list.map(p => `<div class="row"><div><b>${A.esc(p.name)}</b><div class="muted small">${A.fmt(p.per100.kcal)} kcal · P ${A.r0(p.per100.protein)} g a plate · makes ${p.servings}</div></div>
      <span class="row-btns"><button type="button" class="ghost" data-precipe-log="${p.code}">Log a plate</button><button type="button" class="linkbtn" data-precipe-edit="${p.code}">Edit</button></span></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">No recipes yet. Ammi\'s pulao, your daal, the Sunday karahi: add the ones you eat most.</p>'}
    ${drafts().length ? `<span class="eyebrow">Drafts: not finished, so not counted yet</span><div class="list">${drafts().map(d => `<div class="row"><div><b>${A.esc(d.name)}</b><div class="muted small">${A.esc(d.reason || 'Something is missing.')}</div></div><span class="row-btns"><button type="button" class="ghost" data-pdraft-edit="${d.code}">Finish</button><button type="button" class="linkbtn del" data-pdraft-del="${d.code}" aria-label="Delete draft ${A.esc(d.name)}">✕</button></span></div>`).join('')}</div>` : ''}
    <button type="button" class="cta" data-precipe-new>+ New recipe</button>`;
}
const drafts = () => (A.F().recipeDrafts ||= []);
const hasOilItem = items => items.some(it => /\b(oil|ghee|butter|makhan)\b/i.test(`${it.ref?.id || ''} ${it.name || ''}`));
const oilOf = r => hasOilItem(r.items) ? 'listed' : r.oil === 'none' ? 'none' : null; // no oil row and no "none used" answer: not known yet
const gapsOf = r => P.recipeGaps({ items: r.items, servings: r.servings, oil: oilOf(r) || 'unknown' });
// The totals box and the save button, drawn from the recipe as it is now. Used by the full draw and by refreshSum(),
// which updates just these two in place: redrawing the whole sheet while a box has the keyboard throws the typing away.
function sumInner(r) {
  const gaps = r.items.length ? gapsOf(r) : [], tot = recipeTotals(r.items), n = P.isKnown(r.servings) && +r.servings >= 1 ? Math.round(+r.servings) : null;
  return gaps.length || !n ? `<div><span class="eyebrow">Not final yet</span><b class="small">${A.esc(gaps.map(g => g.text).join(' '))}</b><span class="muted small">It is kept as a draft and nothing is counted until this is filled in.</span></div>`
    : `<div><span class="eyebrow">Whole pot</span><b class="data">${A.fmt(tot.kcal)} kcal</b></div><div><span class="eyebrow">One plate (÷ ${n})</span><b class="data">${A.fmt(tot.kcal / n)} kcal · P ${A.r0(tot.protein / n)} g</b></div>`;
}
const recipeSaveText = r => (r.items.length && gapsOf(r).length ? 'Save as a draft' : r.code ? 'Save changes' : 'Save recipe');
function refreshSum() { const s = body().querySelector('.recipe-sum'), b = body().querySelector('[data-psave="recipe"]'); if (s) s.innerHTML = sumInner(st.r); if (b) b.textContent = recipeSaveText(st.r); }
function recipe() {
  const r = st.r, tot = recipeTotals(r.items), n = P.isKnown(r.servings) && +r.servings >= 1 ? Math.round(+r.servings) : null, gaps = r.items.length ? gapsOf(r) : [];
  const hits = st.q ? N.search(st.q, 6) : [];
  return `<div><span class="eyebrow">${r.code ? 'Edit recipe' : 'New recipe'}</span><h2 class="display h2" style="margin-top:6px">${A.esc(r.name || 'My recipe')}</h2></div>
    <label class="field">Name<input id="prName" maxlength="60" placeholder="e.g. Ammi's chicken pulao" value="${A.esc(r.name)}"></label>
    <label class="field">How many plates does the pot make?<input id="prServ" type="number" inputmode="numeric" min="1" max="40" value="${n ?? ''}" placeholder="e.g. 4"></label>
    <span class="eyebrow">Ingredients for the whole pot</span>
    ${r.items.length ? `<div class="list">${r.items.map((it, i) => `<div class="row recipe-item"><div><b>${A.esc(it.name)}</b><div class="muted small">${P.isKnown(it.kcal) ? `${A.fmt(it.kcal)} kcal` : 'Food values not known: remove it or pick a close match'}</div></div>
      <span class="meal-step"><input type="number" inputmode="decimal" min="0" step="any" class="amt" data-pamt="${i}" value="${it.ref.t === 'ing' || (it.ref.t === 'bc' && it.opts.grams) ? it.opts.grams : it.opts.servings}" aria-label="Amount of ${A.esc(it.name)}"><span class="small muted">${it.ref.t === 'ing' || it.opts.grams ? 'g' : '×'}</span><button type="button" class="linkbtn del" data-pdel="${i}" aria-label="Remove ${A.esc(it.name)}">✕</button></span></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">Search each ingredient: chicken 1 kg, rice 500 g, oil 4 tbsp (60 g)…</p>'}
    <label class="field"><span class="search-wrap"><input id="prSearch" type="search" placeholder="Add an ingredient: chicken, chawal, ghee…" autocomplete="off" value="${A.esc(st.q || '')}"></span></label>
    ${hits.length ? `<div class="list">${hits.map(h => `<button type="button" class="row food-hit" data-padd="${A.esc(JSON.stringify(h.ref))}"><div><b>${A.esc(h.name)}</b><div class="muted small">${h.ref.t === 'ing' ? 'Ingredient · grams' : 'Dish · portions'}</div></div><span class="r">+</span></button>`).join('')}</div>` : ''}
    ${r.items.length && !hasOilItem(r.items) ? `<div class="fq"><span class="eyebrow">Oil or ghee in the pot?</span><div class="seg fseg" data-key="proil" role="group" aria-label="Oil or ghee in the pot"><button type="button" data-v="none" class="${r.oil === 'none' ? 'on' : ''}" aria-pressed="${r.oil === 'none'}">None used</button><button type="button" data-v="unknown" class="${r.oil !== 'none' ? 'on' : ''}" aria-pressed="${r.oil !== 'none'}">Used: I will add it above</button></div></div>` : ''}
    ${r.items.length ? `<div class="recipe-sum">${sumInner(r)}</div>` : ''}
    <button type="button" class="cta" data-psave="recipe">${recipeSaveText(r)}</button>
    ${r.code ? '<button type="button" class="ghost full" data-precipe-delete>Delete this recipe</button>' : ''}`;
}
function recipeTotals(items) { return items.reduce((s, e) => ({ kcal: s.kcal + (+e.kcal || 0), protein: s.protein + (+e.protein || 0), carbs: s.carbs + (+e.carbs || 0), fat: s.fat + (+e.fat || 0), fibre: s.fibre + (+e.fibre || 0) }), { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }); } // display only, and only shown when recipeGaps() is empty
// An ingredient the food list no longer knows keeps its row with its values marked not known (it used to be dropped
// from an edited recipe without a word, which lowered the total).
function ingItem(ref, opts, was = null) { const hit = N.lookup(ref); if (!hit) return { ref, opts, name: was?.name || 'Ingredient', kcal: null, protein: null, carbs: null, fat: null, fibre: null }; const e = N.estimate(ref, opts); return { ref, opts, name: hit.name || 'Ingredient', kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre ?? null }; }
function saveRecipe(andLog = false) {
  const r = st.r; keepRecipeInputs();
  const p = P.recipeProduct({ name: r.name, servings: r.servings, items: r.items, oil: oilOf(r) || 'unknown' });
  if (p.error) return A.toast(p.error);
  if (p.draft) { // kept with its reason; never logged, never searchable, never counted (25 Dec 2026, Brief 01 2D)
    // A saved recipe being edited stays as it was (plates already logged and the saved numbers are untouched); the unfinished edit is a draft beside it.
    const d = { ...p, code: r.draftCode || p.code, ...(r.code ? { of: r.code } : {}) };
    A.F().recipeDrafts = [d, ...drafts().filter(x => x.code !== d.code)].slice(0, 30);
    A.toast(`Saved as a draft. ${p.reason}`); st = { kind: 'recipes', meal: st.meal }; A.persist(); return draw();
  }
  if (r.draftCode) A.F().recipeDrafts = drafts().filter(x => x.code !== r.draftCode);
  if (r.code) { p.code = r.code; A.F().custom = custom().filter(x => x.code !== r.code); }
  keepCustom(p);
  // Plates already logged keep the numbers they were logged with; new plates use the new recipe.
  A.toast(r.code ? 'Recipe updated' : `${p.name} saved: ${A.fmt(p.per100.kcal)} kcal a plate`);
  if (andLog) A.addEntry({ t: 'bc', id: p.code }, { servings: 1 }, 'recipe', { meal: st.meal });
  st = { kind: 'recipes', meal: st.meal }; A.persist(); draw(); A.renderFood();
}

/* ---------- Foods high in a nutrient ---------- */
function nutrient() {
  const p = A.profile(), t = N.targets(p), info = P.nutrientFoods(st.n, { sex: p.sex, kcal: t?.kcal || 2000, diet: A.F().planAnswers?.diet || null });
  return `<div><span class="eyebrow">Want more of a nutrient?</span><h2 class="display h2" style="margin-top:6px">Desi foods high in ${A.esc(info.label.toLowerCase())}</h2></div>
    <div class="chips-scroll" role="group" aria-label="Nutrient">${Object.entries(P.NUTRIENTS).map(([id, n]) => `<button type="button" class="mchip ${id === st.n ? 'on' : ''}" data-pnut="${id}" aria-pressed="${id === st.n}">${A.esc(n.label)}</button>`).join('')}</div>
    <p class="small" style="margin:0">A general daily amount for adults is about <b>${info.daily} ${info.unit}</b> (US NIH). Your own needs may differ, for example in pregnancy or over 50. ${A.esc(info.note || '')}</p>
    <div class="list">${info.foods.map(f => `<div class="row"><div><b>${A.esc(f.name)}</b><div class="muted small">${f.v} ${info.unit} · about ${Math.round(f.v / info.daily * 100)}% of a day</div></div><button type="button" class="ghost" data-pfind="${A.esc(f.q)}">Find it</button></div>`).join('')}</div>
    <p class="muted small" style="margin:0">Amounts per portion from USDA FoodData Central; daily amounts from the US National Institutes of Health. A guide, not a diagnosis: if a doctor has said you're low, follow their advice.</p>`;
}

/* ---------- Grocery list from the diet plan ---------- */
function grocery() {
  const list = P.groceryList(A.F().plan, st.days), got = st.got ||= {};
  if (!list.length) return '<p class="muted small">Make your diet plan first (below on Food), then the app can turn it into a shopping list.</p>';
  return `<div><span class="eyebrow">From your plan</span><h2 class="display h2" style="margin-top:6px">Shopping list</h2>
    <p class="muted small" style="margin:4px 0 0">Everything for the meals shown as "Your plan", with home dishes broken into what goes in the pot. Spices and salt aren't listed.</p></div>
    <div class="seg fseg" data-key="gdays" role="group" aria-label="How many days">${[3, 7].map(d => `<button type="button" data-v="${d}" class="${d === st.days ? 'on' : ''}" aria-pressed="${d === st.days}">${d} days</button>`).join('')}</div>
    ${list.map(b => `<div class="stack-s"><span class="eyebrow">${A.esc(b.aisle)}</span>${b.items.map(i => `<label class="check grocery-item ${got[i.id] ? 'got' : ''}"><input type="checkbox" data-pgot="${A.esc(i.id)}" ${got[i.id] ? 'checked' : ''}> <span>${A.esc(i.name)}</span><span class="data r">${A.esc(i.text)}</span></label>`).join('')}</div>`).join('')}
    <button type="button" class="cta" data-pgshare>${typeof navigator !== 'undefined' && navigator.share ? 'Share the list' : 'Copy the list'}</button>`;
}
async function shareGrocery() {
  const text = P.groceryText(P.groceryList(A.F().plan, st.days), st.days);
  try {
    if (navigator.share) await navigator.share({ title: 'Shopping list', text });
    else { await navigator.clipboard.writeText(text); A.toast('Copied. Paste it into WhatsApp or your notes.'); }
  } catch (e) { if (e?.name !== 'AbortError') A.toast('Couldn\'t share. Long-press to copy instead.'); }
}

/* ---------- Clicks, typing and photos in the sheet ---------- */
function done() { st = null; A.persist(); A.closeSheet(); A.renderFood(); }
export function onClick(e) {
  if (!st) return;
  if (e.target.closest('[data-pback]')) {
    if (st.kind === 'recipe') { st = { kind: 'recipes', meal: st.meal }; return draw(); }
    st = null; return A.closeSheet();
  }
  const sg = e.target.closest('.fseg [data-v]');
  if (sg) {
    const key = sg.closest('.fseg').dataset.key;
    if (key === 'pmeal') { st.meal = sg.dataset.v; keepInputs(); return draw(); }
    if (key === 'lper') { st.v = { ...readLabelForm(), per: sg.dataset.v }; return draw(); }
    if (key === 'gdays') { st.days = +sg.dataset.v; return draw(); }
  }
  const sv = e.target.closest('[data-psave]');
  if (sv) { const k = sv.dataset.psave; return k === 'quick' ? saveQuick() : k === 'label' ? saveLabel(true) : k === 'labelOnly' ? saveLabel(false) : saveRecipe(); }
  if (e.target.closest('[data-plabel]')) return document.getElementById('plLabelPhoto')?.click();
  if (e.target.closest('[data-precipe-new]')) { st = { kind: 'recipe', meal: st.meal, r: { name: '', servings: null, items: [] } }; return draw(); }
  const rl = e.target.closest('[data-precipe-log]');
  if (rl) { const p = custom().find(x => x.code === rl.dataset.precipeLog); if (p) { A.addEntry({ t: 'bc', id: p.code }, { servings: 1 }, 'recipe', { meal: st.meal }); A.toast(`A plate of ${p.name} added to ${st.meal.toLowerCase()}`); done(); } return; }
  const re = e.target.closest('[data-precipe-edit]');
  if (re) { const p = custom().find(x => x.code === re.dataset.precipeEdit); if (p) { st = { kind: 'recipe', meal: st.meal, r: { code: p.code, name: p.name, servings: p.servings, oil: p.oil || null, items: (p.parts || []).filter(x => x.ref).map(x => ingItem(x.ref, x.opts, x)) } }; draw(); } return; }
  const de = e.target.closest('[data-pdraft-edit]');
  if (de) { const d = drafts().find(x => x.code === de.dataset.pdraftEdit); if (d) { st = { kind: 'recipe', meal: st.meal, r: { draftCode: d.code, ...(d.of ? { code: d.of } : {}), name: d.name, servings: d.servings, oil: d.oil === 'unknown' ? null : d.oil, items: (d.parts || []).filter(x => x.ref).map(x => ingItem(x.ref, x.opts, x)) } }; draw(); } return; }
  const dd = e.target.closest('[data-pdraft-del]');
  if (dd) { A.F().recipeDrafts = drafts().filter(x => x.code !== dd.dataset.pdraftDel); A.persist(); return draw(); }
  const oilBtn = e.target.closest('[data-key="proil"] [data-v]');
  if (oilBtn) { keepRecipeInputs(); st.r.oil = oilBtn.dataset.v === 'none' ? 'none' : 'unknown'; return draw(); }
  if (e.target.closest('[data-precipe-delete]') && (typeof confirm !== 'function' || confirm('Delete this recipe? Plates you already logged stay in your diary.'))) {
    // A recipe already in the diary stays stored (hidden) so those entries can still be opened; otherwise it goes.
    const code = st.r.code;
    if (A.F().log.some(l => l.ref?.id === code)) { const p = custom().find(x => x.code === code); if (p) p.hidden = true; }
    else A.F().custom = custom().filter(x => x.code !== code);
    st = { kind: 'recipes', meal: st.meal }; A.persist(); return draw();
  }
  const ad = e.target.closest('[data-padd]');
  if (ad) { const ref = JSON.parse(ad.dataset.padd), opts = ref.t === 'ing' ? { grams: 100 } : { servings: 1, style: 'home' }; keepRecipeInputs(); st.r.items.push(ingItem(ref, opts)); st.q = ''; draw(); document.getElementById('prSearch')?.focus(); return; }
  const dl = e.target.closest('[data-pdel]'); if (dl) { keepRecipeInputs(); st.r.items.splice(+dl.dataset.pdel, 1); return draw(); }
  const nu = e.target.closest('[data-pnut]'); if (nu) { st.n = nu.dataset.pnut; return draw(); }
  const fd = e.target.closest('[data-pfind]'); if (fd) { const q = fd.dataset.pfind; st = null; A.closeSheet(); return A.setSearch(q); }
  if (e.target.closest('[data-pgshare]')) return shareGrocery();
}
function keepInputs() { if (st.kind === 'quick') Object.assign(st, { kcal: val('qkKcal'), p: val('qkP'), c: val('qkC'), f: val('qkF'), name: document.getElementById('qkName')?.value }); if (st.kind === 'label') st.v = readLabelForm(); }
function keepRecipeInputs() { const r = st.r, el = document.getElementById('prServ'); r.name = document.getElementById('prName')?.value ?? r.name; if (el) r.servings = el.value === '' ? null : (+el.value >= 1 ? +el.value : null); } // an empty box is "not filled in", never the old number
let qTimer = null;
export function onInput(e) {
  if (!st) return;
  if (e.target.id === 'prSearch') { st.q = e.target.value; clearTimeout(qTimer); qTimer = setTimeout(() => { keepRecipeInputs(); const pos = e.target.selectionStart; draw(); const i = document.getElementById('prSearch'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }, 220); return; }
  const a = e.target.closest('[data-pamt]');
  if (a) { const it = st.r.items[+a.dataset.pamt], v = Math.max(0, +a.value || 0); if (!v) return; const o = it.opts.grams != null || it.ref.t === 'ing' ? { ...it.opts, grams: v } : { ...it.opts, servings: v }; Object.assign(it, ingItem(it.ref, o)); keepRecipeInputs(); refreshSum(); }
}
export function onChange(e) {
  if (!st) return;
  if (e.target.id === 'prServ' && st.kind === 'recipe') { keepRecipeInputs(); refreshSum(); return; } // 26 Dec 2026: in place, so the box being typed into next is not replaced
  if (e.target.id === 'plLabelPhoto') { const f = e.target.files?.[0]; e.target.value = ''; if (f) snapLabel(f); }
  const g = e.target.closest('[data-pgot]'); if (g) { st.got[g.dataset.pgot] = g.checked; g.closest('.grocery-item')?.classList.toggle('got', g.checked); }
}

/* ---------- Big meal coming (shaadi, dawat): drawn inside the folded "Weight, weekly report and targets" ---------- */
export function eventsHTML() {
  const F = A.F(), today = P.dayKey(Date.now()), evs = (F.events ||= []).filter(e => e.day >= today).sort((a, b) => a.day.localeCompare(b.day));
  F.events = evs; // past events drop off
  const t = N.targets(A.profile());
  const nice = k => new Date(k + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const days = Array.from({ length: 14 }, (_, i) => P.dayKey(Date.now() + (i + 1) * 864e5));
  return `<div class="card-head"><b>Shaadi or dawat coming?</b></div>
    <p class="muted small" style="margin:0">The app adds calories that day and takes a little from the days before, so the week still adds up. Protein stays the same every day.</p>
    ${evs.map(e => { const c = t ? P.eventCover(e, { kcal: t.kcal, floor: t.floor || 0, today }) : null; return `<div class="row event-row"><div><b>${A.esc(e.label)} · ${nice(e.day)}</b><div class="muted small">+${A.fmt(e.extra)} kcal that day${c ? (c.days ? ` · about ${A.fmt(c.perDay)} less on the ${c.days} day${c.days > 1 ? 's' : ''} before` : ' · too close to spread out. Enjoy it.') : ''}</div></div><button type="button" class="linkbtn del" data-evdel="${e.day}" aria-label="Remove ${A.esc(e.label)}">✕</button></div>`; }).join('')}
    ${t?.held ? `<p class="muted small" style="margin:0">${A.esc(t.heldWhy || 'Your targets are held right now, so the app won\'t move calories between days.')}</p>` : `<div class="event-form">
      <label class="field">What<select id="evLabel"><option>Shaadi</option><option>Dawat</option><option>Birthday</option><option>Eid</option><option>Big meal out</option></select></label>
      <label class="field">When<select id="evDay">${days.map((k, i) => `<option value="${k}" ${i === 4 ? 'selected' : ''}>${nice(k)}</option>`).join('')}</select></label>
      <label class="field">Extra<select id="evExtra">${[300, 500, 700, 1000].map(x => `<option value="${x}" ${x === 700 ? 'selected' : ''}>+${A.fmt(x)} kcal</option>`).join('')}</select></label>
      <button type="button" class="ghost" id="evAdd">Plan it</button></div>`}`;
}
export function onEventsClick(e) {
  const F = A.F();
  if (e.target.closest('#evAdd')) {
    const ev = P.makeEvent(document.getElementById('evDay').value, document.getElementById('evExtra').value, document.getElementById('evLabel').value);
    F.events = [...(F.events || []).filter(x => x.day !== ev.day), ev];
    A.persist(); A.renderFood(); A.toast(`${ev.label} planned: +${A.fmt(ev.extra)} kcal that day. See it on the day calendar at the top of Food`); return true;
  }
  const d = e.target.closest('[data-evdel]');
  if (d) { F.events = (F.events || []).filter(x => x.day !== d.dataset.evdel); A.persist(); A.renderFood(); return true; }
  return false;
}
