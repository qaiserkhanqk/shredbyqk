// "Vitamins and minerals" on the Food tab (five-star roadmap: nutrition, 22 Dec 2026). The maths and every rule about
// what may be shown live in js/micros.js; this file only draws it. Browser test: tests/micros-ui.cjs.
//
// One folded card under the day's food (#foodMicros). Closed, it costs nothing. Open: this day or the 7-day average,
// one row per nutrient (amount, reference amount, bar), "not in our data" where the food could not be read, and a tap
// on a row for where it came from and which dishes in the app carry the most. No verdicts, no supplements: food first.
import * as M from './micros.js';
import { microNotes, REGION_NOTE } from './micro-notes.js';
import { entryCounts } from './fooddays.js';

let A = null, scope = 'day', open = null;
const $ = s => document.querySelector(s);

/** ctx: { esc, log(), incomplete(), viewT(), viewDays(), profile(), targetKcal(), allow(dishId), setSearch(q), dayLabel() } */
export function initMicros(ctx) {
  A = ctx;
  const card = $('#foodMicros'); if (!card) return;
  card.addEventListener('toggle', () => renderMicros());
  card.addEventListener('click', e => {
    const sc = e.target.closest('[data-micscope]'); if (sc) { scope = sc.dataset.micscope; open = null; return renderMicros(); }
    const row = e.target.closest('[data-mic]'); if (row) { open = open === row.dataset.mic ? null : row.dataset.mic; return renderMicros(); }
    const find = e.target.closest('[data-micfind]'); if (find) { card.open = false; return A.setSearch(find.dataset.micfind); }
  });
}

const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const amount = (v, unit) => `${v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100} ${unit}`;

function detail(r, res) {
  const esc = A.esc, top = res.top?.[r.key] || [], offer = M.offerRule(A.profile() || {}), rich = M.richIn(r.key, { max: 5, allow: id => A.allow(id) && offer.allow(id) });
  return `<div class="mic-more stack-s" id="micMore">
    ${top.length ? `<p class="small" style="margin:0"><b>Most of it came from:</b> ${top.map(x => `${esc(x.name)} (${amount(x.amount, r.unit)})`).join(', ')}.</p>` : ''}
    ${r.raw ? `<p class="muted small" style="margin:0">Counted before cooking. Heat and cooking water lower ${esc(M.lower(r.label))}, so what you ate is less than this.</p>` : ''}
    ${r.state === 'shown' && r.partial && !r.raw ? '<p class="muted small" style="margin:0">"At least": part of what you logged has no figure for this, so the true amount is this or more.</p>' : ''}
    ${r.ref && r.kind === 'AI' ? '<p class="muted small" style="margin:0">The reference here is an Adequate Intake: no firmer figure has been set.</p>' : ''}
    ${rich.length ? `<span class="eyebrow">Dishes with the most ${esc(M.lower(r.label))} per serving</span>
    <div class="list">${rich.map(x => `<div class="row"><div><b>${esc(x.name)}</b><div class="muted small">${amount(x.amount, r.unit)}${r.ref ? ` · about ${Math.round(x.amount / r.ref * 100)}% of the reference amount` : ''}${r.raw ? ' · before cooking' : ''}</div></div><button type="button" class="ghost" data-micfind="${esc(x.name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*\/.*$/, '').trim())}">Find it</button></div>`).join('')}</div>
    <p class="muted small" style="margin:0">One home-cooked serving of each, from its recipe. Your diet and allergy choices are applied.${offer.note ? ' ' + esc(offer.note) : ''}</p>` : ''}
  </div>`;
}

function row(r, res) {
  const esc = A.esc, isOpen = open === r.key, pct = r.pct == null ? 0 : Math.min(100, r.pct);
  const right = r.state === 'gap' ? '<span class="muted">not in our data</span>'
    : `<span class="data"><bdi>${esc(amount(r.amount, r.unit))}</bdi>${r.ref ? ` <span class="muted">of ${esc(String(r.ref))}&nbsp;${esc(r.unit)}</span>` : ''}</span>`;
  const note = r.state === 'gap' ? '' : r.raw ? 'before cooking' : r.partial ? 'at least' : '';
  return `<div class="mic-item" data-mickey="${r.key}" data-micstate="${r.state}">
    <button type="button" class="mic-row mbar" data-mic="${r.key}" aria-expanded="${isOpen}"${isOpen ? ' aria-controls="micMore"' : ''}>
      <span class="row"><span>${esc(r.label)}${note ? ` <span class="muted small">· ${note}</span>` : ''}</span>${right}</span>
      ${r.state === 'shown' && r.ref ? `<i aria-hidden="true"><b style="width:${pct}%"></b></i>` : ''}
    </button>${isOpen ? detail(r, res) : ''}</div>`;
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
    const rs = M.rows(res, reference), groups = [...new Set(rs.map(r => r.group))];
    const notes = microNotes({ profile: p }, res); // 23 Dec 2026: salt guide, upper levels, region (js/micro-notes.js)
    main = `<p class="small" id="micShare" style="margin:0">${week ? `Average of your ${week.days} complete food days. ` : ''}${esc(M.shareLine(res))}</p>
      ${groups.map(g => `<div class="stack-s"><span class="eyebrow">${esc(g)}</span>${rs.filter(r => r.group === g).map(r => row(r, res)).join('')}</div>`).join('')}
      ${notes.over.map(o => `<p class="small" data-micover="${o.key}" style="margin:0">${esc(o.text)}</p>`).join('')}
      ${M.NOT_HELD.map(x => `<p class="small" id="micNa" style="margin:0"><b>${esc(x.label)}:</b> <span class="muted">not in our data.</span> ${esc(x.why)} ${esc(notes.salt)}</p>`).join('')}`;
  }
  body.innerHTML = `${seg}${main}
    <p class="muted small" id="micBasis" style="margin:0">${reference.ref ? `Reference amounts are for ${esc(reference.basis)}. ${esc(reference.note)} ${esc(REGION_NOTE)}` : esc(reference.why)}</p>
    <p class="muted small" id="micAbout" style="margin:0">Added up from the raw ingredients in each dish's recipe, using USDA FoodData Central figures. Foods from the Indian recipe list, packaged foods and restaurant items with their own numbers can't be read this way, so they are left out, never counted as zero. Reference amounts: ${esc(M.REF_SOURCE)}. This is a guide to your food, not a medical test: a food log can't show what your body absorbs or stores. If your doctor has given you a target, follow theirs. Not yet checked by a dietitian.</p>`;
}
