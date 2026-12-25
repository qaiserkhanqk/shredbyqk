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
// 25 Dec 2026, second round. Each is behind its own launch switch (js/launch-flags.js), all OFF by default:
import * as MG from './micros-gap.js'; //   microsGapFoods: everyday foods for the nutrients the 7-day average runs under
import * as MT from './micros-trend.js'; //  microsTrend: the last 4 or 12 weeks, week by week
import * as MTG from './micros-target.js'; // microsDoctorTargets: a target the member's own doctor or dietitian gave her
import { ur as urdu } from './micros-ur.js'; // microsUrdu: the card's own lines in Urdu (NOT yet read by a native reader)

let A = null, scope = 'day', open = null, allOpen = false, whyOpen = false, span = MT.TREND_SPANS[0], targetMsg = '';
const $ = s => document.querySelector(s);

/** ctx: { esc, log(), incomplete(), viewT(), viewDays(), profile(), targetKcal(), allow(dishId), setSearch(q), dayLabel(),
 *         suppTotals()? : js/suppcheck.js assess().totals, or null when the microsSupplements switch is off,
 *         flag(name)? : a launch switch; allowRef(ref)? : the member's food rules for any food reference;
 *         guards()? : js/nutrition-conditions.js guardsOf(); lang()? : 'ur' | 'en';
 *         targets()? : saved own targets { key: { v, at } }; setTarget(key, v | null)? : save or remove one } */
export function initMicros(ctx) {
  A = ctx;
  const card = $('#foodMicros'); if (!card) return;
  card.addEventListener('toggle', e => {
    if (e.target.id === 'micAll') { allOpen = e.target.open; return; }
    if (e.target.id === 'micWhy') { whyOpen = e.target.open; return; }
    if (e.target === card) renderMicros();
  }, true); // toggle does not bubble: listen in the capture phase for the two folds inside
  // A target from the member's own doctor or dietitian (js/micros-target.js, switch microsDoctorTargets).
  card.addEventListener('submit', e => {
    const f = e.target.closest('[data-mictarget]'); if (!f) return;
    e.preventDefault(); if (!flag('microsDoctorTargets')) return;
    const p = A.profile() || {}, c = MTG.checkTarget(f.dataset.mictarget, f.querySelector('input')?.value, M.referenceFor(p), p);
    if (c.ok) { targetMsg = ''; try { A.setTarget?.(f.dataset.mictarget, c.value); } catch {} } else targetMsg = c.why;
    renderMicros(); if (!c.ok) $('#micTargetIn')?.focus();
  });
  card.addEventListener('click', e => {
    const sc = e.target.closest('[data-micscope]'); if (sc) { scope = sc.dataset.micscope; open = null; return renderMicros(); }
    const sp = e.target.closest('[data-micspan]'); if (sp) { span = +sp.dataset.micspan; return renderMicros(); }
    const clr = e.target.closest('[data-mictargetclear]'); if (clr) { targetMsg = ''; try { A.setTarget?.(clr.dataset.mictargetclear, null); } catch {} return renderMicros(); }
    const row = e.target.closest('[data-mic]'); if (row) { open = open === row.dataset.mic ? null : row.dataset.mic; targetMsg = ''; return renderMicros(); }
    const find = e.target.closest('[data-micfind]'); if (find) { card.open = false; return A.setSearch(find.dataset.micfind); }
  });
}

const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const amount = (v, unit) => `${v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100} ${unit}`;

const flag = name => { try { return !!A.flag?.(name); } catch { return false; } };
/** Urdu for one line when the member reads the app in Urdu and the microsUrdu switch is on; else the line as written. */
const urOn = () => { try { return flag('microsUrdu') && A.lang?.() === 'ur'; } catch { return false; } };
const T = s => (s && urOn() ? urdu(s) : s);
/** "9.2 mg of 18 mg": in Urdu the reference amount comes first ("18 mg میں سے 9.2 mg"). Figures stay left to right. */
const ofRef = (amt, ref, unit, esc) => (urOn()
  ? `<span class="muted"><bdi>${esc(String(ref))}&nbsp;${esc(unit)}</bdi> ${esc(T('of'))}</span> <bdi>${esc(amt)}</bdi>`
  : `<bdi>${esc(amt)}</bdi> <span class="muted">of ${esc(String(ref))}&nbsp;${esc(unit)}</span>`);

/** The member's supplements per nutrient, or {} when the switch is off or nothing is saved. Never throws into the card. */
function supp() { try { return MS.suppByNutrient(A.suppTotals?.() || []); } catch { return {}; } }

/** The field for a target from her own doctor or dietitian; '' unless the switch is on and the card holds reference amounts. */
function targetForm(r, reference) {
  if (!flag('microsDoctorTargets') || !reference?.ref || !A.setTarget) return '';
  const esc = A.esc;
  return `<form class="stack-s" data-mictarget="${r.key}" novalidate><label class="small" for="micTargetIn">${esc(T(MTG.TARGET_ASK))}</label>
    <span class="row" style="gap:8px;align-items:center;justify-content:flex-start"><input id="micTargetIn" type="text" inputmode="decimal" autocomplete="off" size="7" value="${r.own ? esc(String(r.ref)) : ''}" aria-describedby="micTargetNote" style="max-width:7rem"> <span class="small"><bdi>${esc(r.unit)}</bdi> ${esc(T('a day'))}</span>
    <button type="submit" class="ghost">${esc(T('Save'))}</button>${r.own ? `<button type="button" class="ghost" data-mictargetclear="${r.key}">${esc(T('Use the general amount'))}</button>` : ''}</span>
    <p class="muted small" id="micTargetNote" style="margin:0">${esc(T(MTG.TARGET_NOTE))}</p>
    <p class="small" id="micTargetMsg" role="status" style="margin:0">${esc(T(targetMsg))}</p></form>`;
}

function detail(r, res, sup = {}, reference = null) {
  const suppText = MS.suppLine(r.key, sup);
  const esc = A.esc, top = res.top?.[r.key] || [], offer = M.offerRule(A.profile() || {}), rich = M.richIn(r.key, { max: 5, allow: id => A.allow(id) && offer.allow(id) });
  const name = M.lower(r.label);
  return `<div class="mic-more stack-s" id="micMore">
    ${top.length ? `<p class="small" style="margin:0"><b>${esc(T('Most of it came from:'))}</b> ${top.map(x => `${esc(x.name)} (<bdi>${amount(x.amount, r.unit)}</bdi>)`).join(', ')}.</p>` : ''}
    ${suppText ? `<p class="small" data-micsupp="${r.key}" style="margin:0">${esc(T(suppText))}</p>` : ''}
    ${r.state === 'shown' && r.sharePct < 100 ? `<p class="muted small" data-miccover="${r.key}" style="margin:0">${esc(T(`Read from about ${r.sharePct}% of what you logged, by energy. The rest has no figure for ${name}.`))}</p>` : ''}
    ${r.raw ? `<p class="muted small" style="margin:0">${esc(T(`Counted before cooking. Heat and cooking water lower ${name}, so what you ate is less than this.`))}</p>` : ''}
    ${r.state === 'shown' && r.partial && !r.raw ? `<p class="muted small" style="margin:0">${esc(T('"At least": part of what you logged has no figure for this, so the true amount is this or more.'))}</p>` : ''}
    ${r.own ? `<p class="small" data-micown="${r.key}" style="margin:0">${esc(T(MTG.ownLine(r.key, reference)))}</p>` : ''}
    ${r.ref && r.kind === 'AI' && !r.own ? `<p class="muted small" style="margin:0">${esc(T('The reference here is an Adequate Intake: no firmer figure has been set.'))}</p>` : ''}
    ${targetForm(r, reference)}
    ${rich.length ? `<span class="eyebrow">${esc(T(`Dishes with the most ${name} per serving`))}</span>
    <div class="list">${rich.map(x => `<div class="row"><div><b>${esc(x.name)}</b><div class="muted small"><bdi>${amount(x.amount, r.unit)}</bdi>${r.ref ? ` · ${esc(T(`about ${Math.round(x.amount / r.ref * 100)}% of the reference amount`))}` : ''}${r.raw ? ` · ${esc(T('before cooking'))}` : ''}</div></div><button type="button" class="ghost" data-micfind="${esc(x.name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*\/.*$/, '').trim())}">${esc(T('Find it'))}</button></div>`).join('')}</div>
    <p class="muted small" style="margin:0">${esc(T('One home-cooked serving of each, from its recipe. Your diet and allergy choices are applied.'))}${offer.note ? ' ' + esc(T(offer.note)) : ''}</p>` : ''}
  </div>`;
}

function row(r, res, sup, reference) {
  const esc = A.esc, isOpen = open === r.key, pct = r.pct == null ? 0 : Math.min(100, r.pct);
  const right = r.state === 'gap' ? `<span class="muted">${esc(T('not in our data'))}</span>`
    : `<span class="data">${r.ref ? ofRef(amount(r.amount, r.unit), r.ref, r.unit, esc) : `<bdi>${esc(amount(r.amount, r.unit))}</bdi>`}</span>`;
  const note = r.state === 'gap' ? '' : r.raw ? 'before cooking' : r.partial ? 'at least' : '';
  const mine = r.own && r.state !== 'gap' ? ` <span class="muted small" data-micmine>· ${A.esc(T('your own target'))}</span>` : '';
  return `<div class="mic-item" data-mickey="${r.key}" data-micstate="${r.state}">
    <button type="button" class="mic-row mbar" data-mic="${r.key}" aria-expanded="${isOpen}"${isOpen ? ' aria-controls="micMore"' : ''}>
      <span class="row"><span>${esc(T(r.label))}${note ? ` <span class="muted small">· ${esc(T(note))}</span>` : ''}${mine}</span>${right}</span>
      ${r.state === 'shown' && r.ref ? `<i aria-hidden="true"><b style="width:${pct}%"></b></i>` : ''}
    </button>${isOpen ? detail(r, res, sup, reference) : ''}</div>`;
}

/* ---------- second round, 25 Dec 2026: each block is empty unless its switch is on ---------- */
/** Foods for the nutrients the 7-day average runs under (js/micros-gap.js). week: the 7-day result for the day in view. */
function gapBlock(week, reference, p) {
  if (!flag('microsGapFoods')) return '';
  let g; try { g = MG.gapFoods(week, reference, { allow: ref => (A.allowRef ? A.allowRef(ref) : ref.t === 'dish' ? A.allow(ref.id) : false), guards: A.guards?.() || null, offer: M.offerRule(p), profile: p }); } catch { return ''; }
  if (!g.items.length && !g.notes.length) return '';
  const esc = A.esc;
  return `<div class="stack-s" id="micGap"><span class="eyebrow">${esc(T('Under the reference amount this week'))}</span>
    <p class="muted small" style="margin:0">${esc(T(`From the average of your ${g.days} complete food days.`))} ${esc(T(MG.GAP_INTRO))}</p>
    ${g.notes.map(n => `<p class="small" data-micgapnote style="margin:0">${esc(T(n))}</p>`).join('')}
    ${g.items.map(it => `<div class="stack-s" data-micgap="${it.key}"><p class="small" style="margin:0"><b>${esc(T(it.label))}</b>: ${esc(T(`about ${it.amount} ${it.unit} a day on average, of ${it.ref} ${it.unit}.`))}</p>
      ${it.note ? `<p class="muted small" style="margin:0">${esc(T(it.note))}</p>` : ''}
      ${it.foods.length ? `<div class="list">${it.foods.map(f => `<div class="row"><div><b>${esc(f.name)}</b><div class="muted small">${esc(T(f.portion))} · <bdi>${amount(f.amount, f.unit)}</bdi></div></div><button type="button" class="ghost" data-micfind="${esc(f.find)}">${esc(T('Find it'))}</button></div>`).join('')}</div>` : ''}</div>`).join('')}
    ${g.more ? `<p class="muted small" style="margin:0">${esc(T(`${g.more} more are under the reference amount. Open a row above to see each one.`))}</p>` : ''}
    ${g.items.some(it => it.foods.length) ? `<p class="muted small" style="margin:0">${esc(T('Everyday foods from the app\'s own list, one usual portion each. Your diet, allergy and health choices are applied. Food comes first: nothing here is a medicine or a tablet.'))}</p>` : ''}</div>`;
}
/** The last 4 or 12 weeks, week by week, for the eight main nutrients (js/micros-trend.js). */
function trendView(t, reference) {
  const esc = A.esc, tr = MT.trendMicros(A.log(), { now: t, incomplete: A.incomplete(), target: A.targetKcal(), weeks: span }), rs = MT.trendRows(tr, reference);
  const pick = `<div class="seg" role="group" aria-label="${esc(T('How many weeks'))}">${MT.TREND_SPANS.map(n => `<button type="button" data-micspan="${n}" class="${span === n ? 'on' : ''}" aria-pressed="${span === n}">${esc(T(`${n} weeks`))}</button>`).join('')}</div>`;
  if (!tr.withFigures) return `${pick}<p class="small" id="micEmpty" style="margin:0">${esc(T(MT.trendLine(tr)))}</p>`;
  const words = (r, p) => `${T(MT.weekName(p.ago))}: ${T(MT.pointText(p, r.unit))}`;
  return `${pick}<p class="small" id="micShare" style="margin:0">${esc(T(MT.trendLine(tr)))}</p>
    <div class="stack" id="micTrend">${rs.map(r => `<div class="mic-trend stack-s" data-mictrend="${r.key}">
      <span class="row"><span>${esc(T(r.label))}${r.raw ? ` <span class="muted small">· ${esc(T('before cooking'))}</span>` : ''}</span>${r.ref ? `<span class="muted small">${esc(T('reference amount'))} <bdi>${esc(String(r.ref))}&nbsp;${esc(r.unit)}</bdi></span>` : ''}</span>
      <div class="mic-bars" role="img" aria-label="${esc(r.points.map(p => words(r, p)).join('. '))}" style="display:grid;grid-template-columns:repeat(${r.points.length},1fr);gap:${span > 4 ? 3 : 6}px;align-items:end;height:44px">${r.points.map(p => `<i data-micpt="${p.state}" style="display:block;border-radius:3px;${p.state === 'shown' ? `height:${Math.max(6, p.pct == null ? Math.round(p.amount / (Math.max(...r.points.map(x => x.amount || 0)) || 1) * 100) : p.pct)}%;background:var(--accent, var(--zone))` : 'height:3px;background:none;border-bottom:2px dashed var(--text-3, currentColor);opacity:.5'}"></i>`).join('')}</div>
      <p class="muted small" style="margin:0">${span <= 4 ? r.points.map(p => esc(words(r, p))).join(' · ')
        : r.shown ? `${esc(T(`${r.shown} of ${span} weeks have a figure.`))} ${esc(T('Earliest'))}: ${esc(words(r, r.first))}. ${esc(T('Latest'))}: ${esc(words(r, r.last))}.` : esc(T('No week has a figure for this yet.'))}</p></div>`).join('')}</div>
    <p class="muted small" style="margin:0">${esc(T(MT.TREND_NOTE))}</p>`;
}

/** The sentences of the "about" paragraph, one by one so each can be put into Urdu (the text is unchanged). */
export const ABOUT = Object.freeze([
  'Added up from the raw ingredients in each dish\'s recipe, using USDA FoodData Central figures.',
  'Foods from the Indian recipe list, packaged foods and restaurant items with their own numbers can\'t be read this way, so they are left out, never counted as zero.',
  'This is a guide to your food, not a medical test: a food log can\'t show what your body absorbs or stores.',
  'If your doctor has given you a target, follow theirs.',
  'Not yet checked by a dietitian.',
]);
const aboutText = () => `${T(ABOUT[0])} ${T(ABOUT[1])} ${T('Reference amounts:')} ${M.REF_SOURCE}. ${T(ABOUT[2])} ${T(ABOUT[3])} ${T(ABOUT[4])}`;
/** "women 19–30, pregnancy" → the same in Urdu, piece by piece (the age band stays in figures). */
function basisText(basis) {
  if (!urOn()) return basis;
  const m = /^(women|men \(no sex saved\)|men) (\S+)( \(no age saved\))?(, .+)?$/.exec(basis); if (!m) return basis;
  return `${T(m[1])} ${m[2]}${m[3] ? ` ${T('(no age saved)')}` : ''}${m[4] ? `، ${T(m[4].slice(2))}` : ''}`;
}

export function renderMicros() {
  const card = $('#foodMicros'), body = $('#microsBody'); if (!A || !card || !body) return;
  const future = A.viewDays() < 0;
  { const title = card.querySelector(':scope > summary > b'); if (title) { const want = T('Vitamins and minerals'); if (title.textContent !== want) title.textContent = want; } }
  card.hidden = future; if (future || !card.open) { if (!card.open) body.innerHTML = ''; return; }
  const esc = A.esc, p = A.profile() || {}, U = urOn();
  // The general reference amounts, with the member's own doctor-given targets in place when that switch is on.
  let reference = M.referenceFor(p);
  if (flag('microsDoctorTargets')) { try { reference = MTG.withTargets(reference, A.targets?.() || {}, p); } catch { /* the general amounts stand */ } }
  if (scope === 'trend' && !flag('microsTrend')) scope = 'day';
  const t = A.viewT(), key = dayKey(t), entries = (A.log() || []).filter(e => entryCounts(e) && dayKey(e.at) === key); // the app's one rule for what counts as eaten
  const weekOf = () => M.weekMicros(A.log(), { now: t, incomplete: A.incomplete(), target: A.targetKcal() });
  const week = scope === 'week' ? weekOf() : null;
  const res = week ? (week.enough ? week : null) : M.dayMicros(entries);
  const scopes = [['day', A.dayLabel()], ['week', '7-day average'], ...(flag('microsTrend') ? [['trend', 'Weeks']] : [])];
  const seg = `<div class="seg" role="group" aria-label="${esc(T('Which days'))}">${scopes.map(([id, label]) => `<button type="button" data-micscope="${id}" class="${scope === id ? 'on' : ''}" aria-pressed="${scope === id}">${esc(T(label))}</button>`).join('')}</div>`;
  let main;
  if (scope === 'trend') main = trendView(t, reference);
  else if (week && !week.enough) main = `<p class="small" id="micEmpty" style="margin:0">${esc(T(`The 7-day average needs ${M.WEEK_MIN_DAYS} complete food days. You have ${week.days} so far. A day you marked as not fully logged is left out.`))}</p>`;
  else if (!week && !entries.length) main = `<p class="small" id="micEmpty" style="margin:0">${esc(T('Nothing logged for this day yet. Log a meal and its vitamins and minerals show here.'))}</p>`;
  else {
    const rs = M.rows(res, reference), split = MM.splitRows(rs), groups = [...new Set(split.rest.map(r => r.group))];
    const sup = supp(), both = MS.combinedOver(res, sup, p); // 25 Dec 2026: food and supplements together (js/micros-supp.js); empty when the switch is off
    const notes = microNotes({ profile: p }, res); // 23 Dec 2026: salt guide, upper levels, region (js/micro-notes.js)
    // Fibre and the sodium floor (js/micros-main.js). The 7-day view averages the same complete days the rows use.
    const dayLists = week ? completeDays(t) : [entries];
    const fib = dayLists.map(MM.fibreDay), fibre = MM.fibreLine({ g: fib.reduce((a, f) => a + f.g, 0) / (fib.length || 1), known: fib.reduce((a, f) => a + f.known, 0), of: fib.reduce((a, f) => a + f.of, 0) }, MM.fibreRef(p));
    const pack = { packaged: flag('microsPackagedSodium') }; // 25 Dec 2026: the label sodium of scanned packaged food (off by default)
    const na = MM.sodiumLine(week ? MM.sodiumFloorDays(dayLists, pack) : MM.sodiumFloor(entries, pack));
    // Foods for the nutrients the 7-day average runs under: under the rows on either view (switch microsGapFoods).
    const gap = flag('microsGapFoods') ? gapBlock(week || weekOf(), reference, p) : '';
    main = `<p class="small" id="micShare" style="margin:0">${week ? `${esc(T(`Average of your ${week.days} complete food days.`))} ` : ''}${esc(T(M.shareLine(res)))}</p>
      <div class="stack-s" id="micMain"><span class="eyebrow">${esc(T('The main ones'))}</span>${split.main.map(r => row(r, res, sup, reference)).join('')}
        <div class="mic-line mbar" id="micFibre" data-micstate="${fibre.state}"><span class="row"><span>${esc(T('Fibre'))}</span><span class="${fibre.state === 'shown' ? 'data' : 'muted'}">${esc(T(fibre.text))}</span></span>${fibre.pct != null ? `<i aria-hidden="true"><b style="width:${fibre.pct}%"></b></i>` : ''}</div>
        <p class="small" id="micNa" data-micstate="${na.state}" style="margin:0"><b>${esc(T('Sodium (salt):'))}</b> ${esc(T(na.text))} ${esc(T(notes.salt))}</p></div>
      ${notes.over.map(o => `<p class="small" data-micover="${o.key}" style="margin:0">${esc(T(o.text))}</p>`).join('')}
      ${both.map(o => `<p class="small" data-micboth="${o.key}" style="margin:0">${esc(T(o.text))}</p>`).join('')}
      ${gap}
      <details class="fold" id="micAll"${allOpen || (open && !MM.isMain(open)) ? ' open' : ''}><summary><b>${esc(T('All vitamins and minerals'))}</b> <span class="muted small">${esc(T(`${split.rest.length} more`))}</span></summary><div class="stack" style="margin-top:8px">
      ${groups.map(g => `<div class="stack-s"><span class="eyebrow">${esc(T(g))}</span>${split.rest.filter(r => r.group === g).map(r => row(r, res, sup, reference)).join('')}</div>`).join('')}</div></details>`;
  }
  // Who the reference amounts are for stays in view (in pregnancy it points to the doctor or midwife); the sources fold.
  body.innerHTML = `${seg}${main}
    <p class="muted small" id="micBasis" style="margin:0">${reference.ref ? `${U ? esc(T('Reference amounts are for {}.').replace('{}', basisText(reference.basis))) : `Reference amounts are for ${esc(reference.basis)}.`} ${esc(T(reference.note))} ${esc(T(REGION_NOTE))}` : esc(T(reference.why))}</p>
    <details class="fold" id="micWhy"${whyOpen ? ' open' : ''}><summary><b>${esc(T('Why?'))}</b> <span class="muted small">${esc(T('where the numbers come from'))}</span></summary><div class="stack-s" style="margin-top:8px">
    <p class="muted small" style="margin:0">${esc(T(MM.WHY_MAIN))}</p><p class="muted small" style="margin:0">${esc(T(MM.WHY_FIBRE))}</p><p class="muted small" style="margin:0">${esc(T(MM.WHY_SODIUM))}</p>${flag('microsPackagedSodium') ? `<p class="muted small" id="micWhyPack" style="margin:0">${esc(T(MM.WHY_SODIUM_PACK))}</p>` : ''}
    <p class="muted small" id="micAbout" style="margin:0">${esc(aboutText())}</p>${U ? `<p class="muted small" id="micUrNote" style="margin:0">${esc(urdu('This Urdu has not yet been checked by a native reader.'))}</p>` : ''}</div></details>`;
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
