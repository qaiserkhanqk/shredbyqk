// Food settings and the condition-aware cards on the Food screen (audit fixes, 23 Dec 2026). One place for:
//   - "Show non-halal foods" (off by default, js/halal.js);
//   - health details that matter for food (js/nutrition-conditions.js FOOD_DETAILS), added to the shared health profile;
//   - what the plan has taken into account, the guard lines, and general information per condition (not yet reviewed);
//   - what the one-tap ideas have learned (js/food-learn.js), with Undo;
//   - today's food line for a hard cycle day (js/cycle-food.js) and the Ramadan day (js/ramadan-plan.js).
// Thin by design: js/food.js calls render functions and passes its own callbacks. All rules live in the pure modules.
import * as H from './halal.js';
import * as C from './nutrition-conditions.js';
import * as L from './food-learn.js';
import { carbLine, proteinMealNote } from './nutrition-targets.js';
import * as PAT from './nutrition-patterns.js'; // 23 Dec 2026 (build 2): what a signed pattern changes, and the two dates it needs

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let X = null; // { S, persist, toast, rerender, rebuildPlan, cycleStatus, ideas }
export function initFoodPrefs(ctx) {
  X = ctx;
  for (const id of ['foodPrefs', 'foodCare']) { const el = document.getElementById(id); if (el) el.onclick = onClick; }
  const el = document.getElementById('foodPrefs'); if (el) el.onchange = onChange;
}
const opts = () => ({ cycleStatus: X?.cycleStatus?.() || null });

/** The one line on the plan card: which conditions were taken into account. '' when none. */
export function planLineHTML(S, o = {}) {
  const line = C.planLine(S, o); if (!line) return '';
  return `<p class="small plan-cond" id="planCond" style="margin:0">${esc(line)}</p><details class="fold" id="planCondWhat"><summary class="small">What this means for your plan</summary>${(g => (g.cutCap == null ? g.active.map(a => (a.id === 'hypoMeds.noBigCut' ? 'You take a medicine that can cause low blood sugar. Never skip a meal to hit a number.' : a.text)) : g.lines))(C.guardsOf(S, o)).map(x => `<p class="small" style="margin:6px 0 0">${esc(x)}</p>`).join('')}</details>`;
}
/** One line under the day's numbers: what the carbohydrate figure follows, the condition hold, protein after 65. */
export function targetNotesHTML(S, t) {
  if (!t) return '';
  const out = [];
  if (t.condHeld) out.push(`<p class="muted small" id="condHeld" style="margin:4px 0">${esc(t.condWhy)}</p>`);
  const cl = carbLine(t); if (cl) out.push(`<p class="muted small" id="carbWhy" style="margin:4px 0 0">${esc(cl)}</p>`);
  const pm = proteinMealNote(S.profile || {}); if (pm && !C.guardsOf(S, opts()).noProteinBoost) out.push(`<p class="muted small" id="proteinMeal" style="margin:4px 0 0">${esc(pm)}</p>`);
  return out.join('');
}

export function renderFoodPrefs() {
  const box = document.getElementById('foodPrefs'); if (!box || !X) return;
  const S = X.S, g = C.guardsOf(S, opts()), chips = C.detailChips(S), have = new Set(S.profile?.healthFlags || []);
  const pats = C.patternsFor(S, opts()), notes = L.summary(S, X.ideas?.() || [], { allow: X.allow });
  const wasOpen = box.querySelector('details')?.open || box.dataset.open === '1'; box.dataset.open = '';
  box.innerHTML = `<details class="card fold" id="foodPrefsFold"${wasOpen ? ' open' : ''}><summary><b>Halal, health and calories</b>${g.considered.length ? ` <span class="muted small">${g.considered.length} health ${g.considered.length > 1 ? 'details' : 'detail'} in use</span>` : ''}</summary><div class="stack" style="margin-top:12px">
    <label class="check small" id="noCalRow"><input type="checkbox" id="foodNoCal"${X.noCal?.() ? ' checked' : ''}> <span><b>Calorie-free mode</b> <span class="muted">Log meals, portions and protein with no calorie numbers anywhere.</span></span></label>
    <label class="check small" id="halalRow"><input type="checkbox" id="halalShow"${H.showNonHalal(S) ? ' checked' : ''}> <span><b>${esc(H.SETTING.label)}</b> <span class="muted">${esc(H.SETTING.sub)}</span></span></label>
    <div class="stack-s" id="condBox"><span class="eyebrow">Health details for food</span>
      <p class="muted small" style="margin:0">Tick what applies. The app then keeps unsuitable foods and plans away. Kidney, heart, blood pressure, thyroid, PCOS, anaemia and pregnancy are read from the health answers you already gave. This is not a diagnosis.</p>
      <div class="chips-wrap">${chips.map(d => `<button type="button" class="mchip${have.has(d.id) ? ' on' : ''}" data-fooddetail="${d.id}" aria-pressed="${have.has(d.id)}">${esc(d.label)}</button>`).join('')}</div>
      ${g.flags.has('hypoMeds') ? `<label class="check small" id="docAgreedRow"><input type="checkbox" id="docAgreed"${S.profile?.doctorAgreedCut === true ? ' checked' : ''}> <span><b>My doctor has agreed my eating plan</b> <span class="muted">Only then does the app allow a bigger calorie cut. Untick it any time.</span></span></label>` : ''}
    </div>
    ${g.lines.length ? `<div class="stack-s" id="guardBox"><span class="eyebrow">What the app does because of this</span>${g.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}</div>` : ''}
    ${pats.length ? `<details class="fold" id="patBox"><summary><b>General information for your conditions</b></summary><div class="stack-s" style="margin-top:8px">
      ${pats.map(p => `<div class="stack-s"><b class="small">${esc(p.title)}</b><p class="small" style="margin:0">${esc(p.rule)}</p><p class="muted small" style="margin:0">${p.approved ? 'Reviewed by a dietitian for the app.' : esc(C.NOT_REVIEWED)} <span data-srcs>Source: ${esc(p.src.split(';')[0].split(',')[0])}</span></p></div>`).join('')}</div></details>` : ''}
    ${stageAskHTML(S, pats)}
    <div class="stack-s" id="learnBox"><label class="check small"><input type="checkbox" id="learnOn"${L.isOn(S) ? ' checked' : ''}> <span><b>Let quick ideas follow what I log</b> <span class="muted">Small changes only, each with a reason and an Undo. Never past your food rules or health details.</span></span></label>
      ${notes.map(n => `<p class="small" style="margin:0">${esc(n.text)} <button type="button" class="linkbtn" data-learnundo="${esc(n.id)}">Undo</button></p>`).join('')}</div>
  </div></details>`;
}

/**
 * The two dates a signed pregnancy or breastfeeding pattern needs to add its extra energy (js/nutrition-patterns.js
 * stageOf). Asked ONLY when that pattern is approved in the register; until then nothing is asked or stored.
 */
function stageAskHTML(S, pats) {
  const p = S.profile || {}, need = id => pats.some(x => x.id === id && x.approved), out = [];
  if (need('pregnant.pattern')) out.push(`<label class="field small" id="dueRow">Your due date <input type="date" id="stageDue" value="${esc(p.dueDate || '')}"></label>`);
  if (need('breastfeeding.pattern')) out.push(`<label class="field small" id="bornRow">Your baby's birth date <input type="date" id="stageBorn" value="${esc(p.babyBorn || '')}"></label>`);
  return out.length ? `<div class="stack-s" id="stageBox"><span class="eyebrow">For your reviewed plan</span>${out.join('')}<p class="muted small" style="margin:0">Used only to set the extra energy your plan adds. Kept on this phone with your profile.</p></div>` : '';
}
/** Today's food line for a hard cycle day, and the Ramadan day. card / ram come from the pure modules. */
export function renderFoodCare({ card = null, ram = null } = {}) {
  const box = document.getElementById('foodCare'); if (!box) return;
  const parts = [];
  if (card) parts.push(`<div class="stack-s" id="cycleFood"><b>${esc(card.title)}</b>${card.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}
    ${card.foods.length ? `<div class="chips-scroll">${card.foods.map(f => `<button type="button" class="mchip" data-carefood="${esc(f.id)}">+ ${esc(f.name)}</button>`).join('')}</div>` : ''}
    ${card.blood ? `<p class="small" style="margin:0">${esc(card.blood)}</p>` : ''}<p class="muted small" style="margin:0">${esc(card.why)}</p></div>`);
  if (ram) parts.push(ram.doctorFirst ? `<div class="stack-s" id="ramadanDay"><b>Ramadan</b><p class="small" style="margin:0">${esc(ram.text)}</p></div>`
    : `<details class="fold" id="ramadanDay"><summary><b>Your Ramadan day</b> <span class="muted small">sehri, iftar, water, training</span></summary><div class="stack-s" style="margin-top:8px">
      ${ram.meals.map(m => `<p class="small" style="margin:0"><b>${esc(m.name)}</b> <span class="muted">${esc(m.when)}${m.kcal ? ` · about <span class="kc">${m.kcal.toLocaleString('en')} kcal · </span>${m.protein} g protein` : m.protein ? ` · about ${m.protein} g protein` : ''}${m.from.length ? ` · your plan's ${esc(m.from.join(' and ').toLowerCase())}` : ''}</span><br>${esc(m.line)}</p>`).join('')}
      <span class="eyebrow">Water</span>${ram.fluids.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}
      <span class="eyebrow">Training</span>${ram.training.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}
      ${ram.notes.map(l => `<p class="muted small" style="margin:0">${esc(l)}</p>`).join('')}</div></details>`);
  box.innerHTML = parts.join(''); box.hidden = !parts.length;
}

function onChange(e) {
  const S = X.S, t = e.target;
  if (t.id === 'halalShow') { (S.food ||= {}).showNonHalal = t.checked; X.persist(); X.rebuildPlan?.(); X.rerender?.(); X.toast?.(t.checked ? 'Non-halal foods can now show in search and ideas.' : 'Non-halal foods are hidden again.'); }
  else if (t.id === 'foodNoCal') { (S.prefs ||= {}).noCalories = t.checked; const twin = document.getElementById('tNoCal'); if (twin) twin.checked = t.checked; X.persist(); keepOpen(); X.rerender?.(); X.toast?.(t.checked ? 'Calorie-free: no calorie numbers are shown.' : 'Calorie numbers are back.'); }
  else if (t.id === 'docAgreed') { (S.profile ||= {}).doctorAgreedCut = t.checked ? true : undefined; if (!t.checked) delete S.profile.doctorAgreedCut; X.persist(); keepOpen(); X.rerender?.(); }
  else if (t.id === 'stageDue' || t.id === 'stageBorn') { const k = t.id === 'stageDue' ? 'dueDate' : 'babyBorn', p = (S.profile ||= {}); if (/^\d{4}-\d{2}-\d{2}$/.test(t.value)) p[k] = t.value; else delete p[k]; X.persist(); keepOpen(); X.rebuildPlan?.(); X.rerender?.(); }
  else if (t.id === 'learnOn') { L.setOn(S, t.checked); X.persist(); keepOpen(); X.rerender?.(); }
}
const keepOpen = () => { const b = document.getElementById('foodPrefs'); if (b) b.dataset.open = '1'; };
function onClick(e) {
  const S = X.S, d = e.target.closest('[data-fooddetail]'), u = e.target.closest('[data-learnundo]'), o = e.target.closest('[data-foodprefs]');
  if (d) { const on = !(S.profile?.healthFlags || []).includes(d.dataset.fooddetail); C.setDetail(S, d.dataset.fooddetail, on); X.persist(); keepOpen(); X.rebuildPlan?.(); X.rerender?.(); X.toast?.(on ? 'Noted. Your plan and ideas now take this into account.' : 'Removed.'); return; }
  if (u) { L.undo(S, u.dataset.learnundo); X.persist(); keepOpen(); X.rerender?.(); X.toast?.('Put back.'); return; }
  if (o) openFoodPrefs();
}
export function openFoodPrefs() {
  const fold = document.getElementById('foodPrefsFold');
  if (fold) { fold.open = true; fold.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); }
}
