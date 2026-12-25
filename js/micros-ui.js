// "Vitamins and minerals" on the Food tab (five-star roadmap: nutrition, 22 Dec 2026). The maths and every rule about
// what may be shown live in js/micros.js; this file only draws it. Browser test: tests/micros-ui.cjs.
//
// One folded card under the day's food (#foodMicros). Closed, it costs nothing. Open: this day or the 7-day average,
// one row per nutrient (amount, reference amount, bar), "not in our data" where the food could not be read, and a tap
// on a row for where it came from and which dishes in the app carry the most. No verdicts, no supplements: food first.
import * as M from './micros.js';
import { microNotes, REGION_NOTE } from './micro-notes.js';
import { entryCounts, classifyDay, STATUS } from './fooddays.js';
import * as MS from './micros-supp.js'; // 25 Dec 2026: the member's own supplements beside the food figures (switch microsSupplements, off by default)
import * as MM from './micros-main.js'; // 23 Dec 2026: the eight main ones first, fibre, the sodium floor, a "Why?" fold

let A = null, scope = 'day', open = null, allOpen = false, whyOpen = false;
const $ = s => document.querySelector(s);

/** ctx: { esc, log(), incomplete(), viewT(), viewDays(), profile(), targetKcal(), allow(dishId), setSearch(q), dayLabel(),
 *         suppTotals()? : js/suppcheck.js assess().totals, or null when the microsSupplements switch is off } */
export function initMicros(ctx) {
  A = ctx;
  const card = $('#foodMicros'); if (!card) return;
  card.addEventListener('toggle', e => {
    if (e.target.id === 'micAll') { allOpen = e.target.open; return; }
    if (e.target.id === 'micWhy') { whyOpen = e.target.open; return; }
    if (e.target === card) renderMicros();
  }, true); // toggle does not bubble: listen in the capture phase for the two folds inside
  card.addEventListener('click', e => {
    const sc = e.target.closest('[data-micscope]'); if (sc) { scope = sc.dataset.micscope; open = null; return renderMicros(); }
    const row = e.target.closest('[data-mic]'); if (row) { open = open === row.dataset.mic ? null : row.dataset.mic; return renderMicros(); }
    const find = e.target.closest('[data-micfind]'); if (find) { card.open = false; return A.setSearch(find.dataset.micfind); }
  });
}

const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const amount = (v, unit) => `${v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100} ${unit}`;

/** The member's supplements per nutrient, or {} when the switch is off or nothing is saved. Never throws into the card. */
function supp() { try { return MS.suppByNutrient(A.suppTotals?.() || []); } catch { return {}; } }

function detail(r, res, sup = {}) {
  const suppText = MS.suppLine(r.key, sup);
  const esc = A.esc, top = res.top?.[r.key] || [], offer = M.offerRule(A.profile() || {}), rich = M.richIn(r.key, { max: 5, allow: id => A.allow(id) && offer.allow(id) });
  return `<div class="mic-more stack-s" id="micMore">
    ${top.length ? `<p class="small" style="margin:0"><b>Most of it came from:</b> ${top.map(x => `${esc(x.name)} (${amount(x.amount, r.unit)})`).join(', ')}.</p>` : ''}
    ${suppText ? `<p class="small" data-micsupp="${r.key}" style="margin:0">${esc(suppText)}</p>` : ''}
    ${r.state === 'shown' && r.sharePct < 100 ? `<p class="muted small" data-miccover="${r.key}" style="margin:0">Read from about ${r.sharePct}% of what you logged, by energy. The rest has no figure for ${esc(M.lower(r.label))}.</p>` : ''}
    ${r.raw ? `<p class="muted small" style="margin:0">Counted before cooking. Heat and cooking water lower ${esc(M.lower(r.label))}, so what you ate is less than this.</p>` : ''}
    ${r.state === 'shown' && r.partial && !r.raw ? '<p class="muted small" style="margin:0">"At least": part of what you logged has no figure for this, so the true amount is this or more.</p>' : ''}
    ${r.ref && r.kind === 'AI' ? '<p class="muted small" style="margin:0">The reference here is an Adequate Intake: no firmer figure has been set.</p>' : ''}
    ${rich.length ? `<span class="eyebrow">Dishes with the most ${esc(M.lower(r.label))} per serving</span>
    <div class="list">${rich.map(x => `<div class="row"><div><b>${esc(x.name)}</b><div class="muted small">${amount(x.amount, r.unit)}${r.ref ? ` · about ${Math.round(x.amount / r.ref * 100)}% of the reference amount` : ''}${r.raw ? ' · before cooking' : ''}</div></div><button type="button" class="ghost" data-micfind="${esc(x.name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*\/.*$/, '').trim())}">Find it</button></div>`).join('')}</div>
    <p class="muted small" style="margin:0">One home-cooked serving of each, from its recipe. Your diet and allergy choices are applied.${offer.note ? ' ' + esc(offer.note) : ''}</p>` : ''}
  </div>`;
}

function row(r, res, sup) {
  const esc = A.esc, isOpen = open === r.key, pct = r.pct == null ? 0 : Math.min(100, r.pct);
  const right = r.state === 'gap' ? '<span class="muted">not in our data</span>'
    : `<span class="data"><bdi>${esc(amount(r.amount, r.unit))}</bdi>${r.ref ? ` <span class="muted">of ${esc(String(r.ref))}&nbsp;${esc(r.unit)}</span>` : ''}</span>`;
  const note = r.state === 'gap' ? '' : r.raw ? 'before cooking' : r.partial ? 'at least' : '';
  return `<div class="mic-item" data-mickey="${r.key}" data-micstate="${r.state}">
    <button type="button" class="mic-row mbar" data-mic="${r.key}" aria-expanded="${isOpen}"${isOpen ? ' aria-controls="micMore"' : ''}>
      <span class="row"><span>${esc(r.label)}${note ? ` <span class="muted small">· ${note}</span>` : ''}</span>${right}</span>
      ${r.state === 'shown' && r.ref ? `<i aria-hidden="true"><b style="width:${pct}%"></b></i>` : ''}
    </button>${isOpen ? detail(r, res, sup) : ''}</div>`;
}

export function renderMicros() {
  const card = $('#foodMicros'), body = $('#microsBody'); if (!A || !card || !body) return;
  const future = A.viewDays() < 0;
  card.hidden = future; if (future || !card.open) { if (!card.open) body.innerHTML = ''; return; }
  const esc = A.esc, p = A.profile() || {}, reference = M.referenceFor(p);
  const t = A.viewT(), key = dayKey(t), entries = (A.log() || []).filter(e => entryCounts(e) && dayKey(e.at) === key); // the app's one rule for what counts as eaten
  const week = scope === 'week' ? M.weekMicros(A.log(), { now: t, incomplete: A.incomplete(), target: A.targetKcal() }) : null;
  const res = week ? (week.enough ? week : null) : M.dayMicros(entries);
  const seg = `<div class="seg" role="group" aria-label="Which days">${[['day', A.dayLabel()], ['week', '7-day average']].map(([id, label]) => `<button type="button" data-micscope="${id}" class="${scope === id ? 'on' : ''}" aria-pressed="${scope === id}">${esc(label)}</button>`).join('')}</div>`;
  let main;
  if (week && !week.enough) main = `<p class="small" id="micEmpty" style="margin:0">The 7-day average needs ${M.WEEK_MIN_DAYS} complete food days. You have ${week.days} so far. A day you marked as not fully logged is left out.</p>`;
  else if (!week && !entries.length) main = '<p class="small" id="micEmpty" style="margin:0">Nothing logged for this day yet. Log a meal and its vitamins and minerals show here.</p>';
  else {
    const rs = M.rows(res, reference), split = MM.splitRows(rs), groups = [...new Set(split.rest.map(r => r.group))];
    const sup = supp(), both = MS.combinedOver(res, sup, p); // 25 Dec 2026: food and supplements together (js/micros-supp.js); empty when the switch is off
    const notes = microNotes({ profile: p }, res); // 23 Dec 2026: salt guide, upper levels, region (js/micro-notes.js)
    // Fibre and the sodium floor (js/micros-main.js). The 7-day view averages the same complete days the rows use.
    const dayLists = week ? completeDays(t) : [entries];
    const fib = dayLists.map(MM.fibreDay), fibre = MM.fibreLine({ g: fib.reduce((a, f) => a + f.g, 0) / (fib.length || 1), known: fib.reduce((a, f) => a + f.known, 0), of: fib.reduce((a, f) => a + f.of, 0) }, MM.fibreRef(p));
    const na = MM.sodiumLine(week ? MM.sodiumFloorDays(dayLists) : MM.sodiumFloor(entries));
    main = `<p class="small" id="micShare" style="margin:0">${week ? `Average of your ${week.days} complete food days. ` : ''}${esc(M.shareLine(res))}</p>
      <div class="stack-s" id="micMain"><span class="eyebrow">The main ones</span>${split.main.map(r => row(r, res, sup)).join('')}
        <div class="mic-line mbar" id="micFibre" data-micstate="${fibre.state}"><span class="row"><span>Fibre</span><span class="${fibre.state === 'shown' ? 'data' : 'muted'}">${esc(fibre.text)}</span></span>${fibre.pct != null ? `<i aria-hidden="true"><b style="width:${fibre.pct}%"></b></i>` : ''}</div>
        <p class="small" id="micNa" data-micstate="${na.state}" style="margin:0"><b>Sodium (salt):</b> ${esc(na.text)} ${esc(notes.salt)}</p></div>
      ${notes.over.map(o => `<p class="small" data-micover="${o.key}" style="margin:0">${esc(o.text)}</p>`).join('')}
      ${both.map(o => `<p class="small" data-micboth="${o.key}" style="margin:0">${esc(o.text)}</p>`).join('')}
      <details class="fold" id="micAll"${allOpen || (open && !MM.isMain(open)) ? ' open' : ''}><summary><b>All vitamins and minerals</b> <span class="muted small">${split.rest.length} more</span></summary><div class="stack" style="margin-top:8px">
      ${groups.map(g => `<div class="stack-s"><span class="eyebrow">${esc(g)}</span>${split.rest.filter(r => r.group === g).map(r => row(r, res, sup)).join('')}</div>`).join('')}</div></details>`;
  }
  // Who the reference amounts are for stays in view (in pregnancy it points to the doctor or midwife); the sources fold.
  body.innerHTML = `${seg}${main}
    <p class="muted small" id="micBasis" style="margin:0">${reference.ref ? `Reference amounts are for ${esc(reference.basis)}. ${esc(reference.note)} ${esc(REGION_NOTE)}` : esc(reference.why)}</p>
    <details class="fold" id="micWhy"${whyOpen ? ' open' : ''}><summary><b>Why?</b> <span class="muted small">where the numbers come from</span></summary><div class="stack-s" style="margin-top:8px">
    <p class="muted small" style="margin:0">${esc(MM.WHY_MAIN)}</p><p class="muted small" style="margin:0">${esc(MM.WHY_FIBRE)}</p><p class="muted small" style="margin:0">${esc(MM.WHY_SODIUM)}</p>
    <p class="muted small" id="micAbout" style="margin:0">Added up from the raw ingredients in each dish's recipe, using USDA FoodData Central figures. Foods from the Indian recipe list, packaged foods and restaurant items with their own numbers can't be read this way, so they are left out, never counted as zero. Reference amounts: ${esc(M.REF_SOURCE)}. This is a guide to your food, not a medical test: a food log can't show what your body absorbs or stores. If your doctor has given you a target, follow theirs. Not yet checked by a dietitian.</p></div></details>`;
}
/** The entries of each complete food day of the last 7, the same days js/micros.js weekMicros averages. */
function completeDays(t) {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const key = dayKey(t - i * 864e5), c = classifyDay((A.log() || []).filter(e => e && dayKey(e.at) === key), { marked: !!A.incomplete()?.[key], target: A.targetKcal() });
    if (c.status === STATUS.COMPLETE) out.push(c.entries);
  }
  return out;
}
