// Your skin routine (Longevity > Skin > Your routine) and the "Today's routine" card on the Skin page.
// Logic: js/skinroutine.js (questions, routine, loop, patterns), js/skinactives.js (how to use, clash checker).
// Initialised by js/skin-ui.js. Stores numbers and answers only, in S.beauty.skin.routine; ticks go in S.skin.done
// (the Skin page's existing format, so the sunscreen count keeps working) and the daily rating in S.skin.feel.
// No evidence labels in the UI (QK, 2026-12-10): sources live in data/skin-routine-sources.json and the docs.
import { setBreastfeeding, skinSays, setLifeStage, skinStage } from './lifestage.js';
import * as FO from './beauty/focus.js';
import * as R from './skinroutine.js';
import * as A from './skinactives.js';
import * as BP from './beauty/profile.js';
import * as PT from './beauty/patterns.js';
import { heldActives, isMedicine } from './skin-rules.js';
import { heldScan } from './skinscan.js';
import { rulesOf } from './dietplan.js';
import * as SP from './skinproducts-ui.js'; // 29 Dec 2026: real products per step, similar ones, My products
import { facts, contains } from './skinfacts.js';
import { forCheck, checkName } from './skinproducts.js';
import { tintedHTML } from './photo-guide.js'; // 23 Dec 2026: tinted sunscreen for dark marks, a cosmetic step (register entry skin.tinted)

let X = null, bound = false;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY = 864e5;

export function initSkinRoutine(x) {
  X = Object.assign(X || {}, x);
  SP.initSkinProducts({ store: rs, who, persist: () => X.persist(), toast: m => X.toast(m), label, changed: () => { if (!$('#srPlan').hidden) renderToday(); renderMine(); },
    clash: name => { const c = clashes().find(c => c.level !== 'ok' && c.names.includes(name)); return c ? `${c.level === 'stop' ? 'Stop' : 'Check'}: ${c.text}` : ''; },
    tick: (part, step, day) => { const d = shownDay(day); d[part] = [...new Set([...(d[part] || []), step])]; unskip(part, step); X.persist(); renderToday(); },
    skip: (part, step, day) => { const k = day || $('#srPlan').dataset.day, s = rs().skip; rs().skip = { day: k, steps: [...new Set([...(s?.day === k ? s.steps : []), `${part}|${step}`])] }; const d = skinLog().done?.[k]; if (d) d[part] = (d[part] || []).filter(x => x !== step); X.persist(); renderToday(); } });
  const root = $('#skinroutine');
  if (root && !bound) { bound = true; root.addEventListener('click', onClick); root.addEventListener('change', onTick); }
}
const rs = () => { const s = BP.beauty(X.S).skin; s.routine ||= {}; s.routine.adjust ||= []; s.routine.products ||= []; return s.routine; };
const skinLog = () => (X.S.skin ||= { ratings: [], done: {}, photos: [] });
/** Answers, with what other screens were told about pregnancy and skin type filled in (js/beauty/profile.js). */
const answers = () => BP.routineAnswers(X.S);
const ready = () => !R.missing(answers()).length;
// Today's scan counts even when the member chose not to save it (numbers only, in memory: js/skinscan.js). Changes over
// time (runLoop) still need saved scans.
const latestCheck = () => R.usable([...(X.S.skinCheck?.checks || []), heldScan(X.S)].filter(Boolean)).slice(-1)[0] || null;
/** What the scan showed that this routine can help with, ticked ready for the member to confirm. */
const fromScan = () => Object.entries(R.buildRoutine({}, { check: latestCheck() }).concerns).filter(([, w]) => w === 'zone').map(([c]) => c);
// Leave-on actives held for a declared condition or medicine until a dermatologist has reviewed the rule (js/skin-rules.js).
const held = () => heldActives(BP.conditions(X.S));
function build() {
  const r = rs(), a = answers(), feel = skinLog().feel || {};
  const make = no => R.buildRoutine(a, { minor: BP.isMinor(X.S), check: latestCheck(), adjust: r.adjust, retinoidStart: r.retinoidStart, irritatedAt: R.lastIrritated(feel), now: Date.now(), held: held(), done: skinLog().done, ...no });
  const routine = SP.loaded() ? SP.fitRoutine(make, (s, part) => SP.productFor(s, part, r.products) || SP.choiceFor(s)) : make({}); // a treatment nothing suits is left out
  if (routine.nights.retinoid && !r.retinoidStart) { r.retinoidStart = Date.now(); X.persist(); }
  return routine;
}
/** The weak-link loop, run whenever the routine is shown. The calming change applies at once; a change that would add a
 *  product is only OFFERED (23 Dec 2026): it waits in `offer` until the member taps "Try it" or "Not now". */
let offer = null;
function runLoop() {
  offer = null;
  if (!ready()) return;
  const r = rs(), a = answers(), cur = R.buildRoutine(a, { minor: BP.isMinor(X.S), check: latestCheck(), adjust: r.adjust, now: Date.now(), held: held() });
  // A note saved by the older version named a medicine it had added. The routine no longer has it: say so once.
  if (r.line && /benzoyl|azelaic/i.test(r.line.text || '')) { r.line = { id: r.line.id, text: 'Your routine no longer suggests pharmacy medicines. A pharmacist or dermatologist can advise on those.', at: Date.now() }; X.persist(); }
  const next = R.nextAdjustment(X.S.skinCheck?.checks || [], a, r, Date.now(), { has: [...cur.am, ...cur.pm].map(s => s.id), held: held() });
  if (next.add) { r.adjust.push(next.add); r.line = { id: next.add.id, text: next.line, at: Date.now() }; if (r.adjust.length > 30) r.adjust.shift(); X.persist(); }
  offer = next.offer || null;
}
function lineHTML(id = 'srAdjust') {
  const r = rs(), l = r.line, adj = l && r.adjust.find(x => x.id === l.id);
  const parts = [];
  if (offer) parts.push(`<div class="ev-card sr-adjust" id="${id}Offer" data-sroffer="${esc(offer.rule)}" role="status"><p class="small" style="margin:0">${esc(offer.text)}</p><div class="btn-row"><button type="button" class="ghost" data-srofferno>Not now</button><button type="button" class="ghost" data-srofferyes>Try it</button></div><p class="muted small" style="margin:0">From photos only. Your routine changes only if you say so.</p></div>`);
  if (l && (adj ? !adj.undone : true) && !l.seen && !/showed pigmentation/.test(l.text) && // an old line about a reading that is no longer shown (js/skinheld.js)
    Date.now() - l.at < 14 * DAY) parts.push(`<div class="ev-card sr-adjust" id="${id}" role="status"><p class="small" style="margin:0">${esc(l.text)}</p><div class="btn-row">${adj ? `<button type="button" class="linkbtn" data-srundo="${esc(adj.id)}">Undo</button>` : ''}<button type="button" class="linkbtn" data-srseen>OK</button></div></div>`);
  for (const x of r.adjust.filter(a => !a.undone && !a.reviewed)) {
    const v = R.review(x, X.S.skinCheck?.checks || []);
    if (v?.text) parts.push(`<div class="ev-card" data-srreview="${esc(x.id)}"><p class="small" style="margin:0">${esc(v.text)}</p>${v.due ? '<button type="button" class="linkbtn" data-go="skincheck">Take a skin photo</button>' : `<div class="btn-row">${v.still ? `<button type="button" class="linkbtn" data-srundo="${esc(x.id)}">Take it out</button>` : ''}<button type="button" class="linkbtn" data-srreviewed="${esc(x.id)}">${v.still ? 'Keep it' : 'OK'}</button></div>`}</div>`);
  }
  return parts.join('');
}

/* ---------- The Skin page card: today's routine, ticks and "how is your skin today" ---------- */
export function skinCard() {
  if (!ready()) return null;
  runLoop();
  const routine = build(), now = Date.now(), k = R.dayKey(now), s = skinLog(), today = s.done?.[k] || { am: [], pm: [] }, steps = R.stepsFor(routine, now);
  const feel = s.feel?.[k] || {}, night = routine.week[(new Date(now).getDay() + 6) % 7]?.active;
  const box = (part, st) => `<label class="check"><input type="checkbox" data-skstep="${part}|${esc(st.short)}" ${today[part]?.includes(st.short) ? 'checked' : ''}> ${esc(st.short)}${st.area ? ` <span class="muted small">(${esc(st.area)})</span>` : ''}</label>`;
  const n = R.doneDays(s.done || {}, routine, now);
  return `<div class="card-head"><b>Today's routine</b><span class="muted small">${n ? `${n} of the last 7 days done` : 'made for you'}</span></div>
    ${lineHTML()}
    <span class="eyebrow">Morning</span>${steps.am.map(st => box('am', st)).join('')}
    <span class="eyebrow">Evening${night === 'retinoid' ? ' · retinoid night' : night === 'acid' ? ' · acid night' : routine.nights.retinoid || routine.nights.acid ? ' · rest night' : ''}</span>${steps.pm.map(st => box('pm', st)).join('')}
    <div class="stack" id="srFeel" style="gap:4px"><b class="small">How is your skin today?</b>
      <div class="chip-wrap">${R.FEEL.map(f => `<button type="button" class="chip ${feel.v === f.v ? 'on' : ''}" data-srfeel="${f.v}" aria-pressed="${feel.v === f.v}">${f.label}</button>`).join('')}</div>
      ${feel.v != null ? `<div class="chip-wrap">${R.FEEL_TAGS.map(t => `<button type="button" class="chip ${feel.tags?.includes(t.id) ? 'on' : ''}" data-srtag="${t.id}" aria-pressed="${!!feel.tags?.includes(t.id)}">${t.label}</button>`).join('')}</div>` : ''}</div>
    <button type="button" class="linkbtn" data-go="skinroutine" id="srOpen">Your full routine, products and patterns</button>`;
}
/** The default card's call to action when there is no personal routine yet. */
export const startHTML = () => '<button type="button" class="cta" data-go="skinroutine" id="srStart">Make it yours: 5 quick questions</button>';

/** Clicks on the Skin page card. Returns true when handled (the caller re-renders). */
export function onCardClick(e) {
  const f = e.target.closest('[data-srfeel]'), t = e.target.closest('[data-srtag]'), u = e.target.closest('[data-srundo]'), seen = e.target.closest('[data-srseen]'), rv = e.target.closest('[data-srreviewed]');
  const oy = e.target.closest('[data-srofferyes]'), on = e.target.closest('[data-srofferno]');
  if (!(f || t || u || seen || rv || oy || on)) return false;
  const s = skinLog(), k = R.dayKey(Date.now()), r = rs();
  if (f) { s.feel ||= {}; s.feel[k] = { ...(s.feel[k] || {}), v: +f.dataset.srfeel, tags: s.feel[k]?.tags || [] }; trimFeel(s.feel); }
  if (t) { s.feel ||= {}; const d = (s.feel[k] ||= { v: 1, tags: [] }); const id = t.dataset.srtag; d.tags = d.tags?.includes(id) ? d.tags.filter(x => x !== id) : [...(d.tags || []), id]; }
  if (u) { const x = R.undo(r, u.dataset.srundo); if (r.line) r.line.seen = true; X.toast(x ? 'Undone. Your routine is back as it was.' : 'Nothing to undo'); }
  if (seen && r.line) r.line.seen = true;
  if ((oy || on) && offer) { const a = R.answerOffer(r, offer, !!oy); if (oy && a) r.line = { id: a.id, text: offer.accepted, at: Date.now() }; X.toast(oy ? 'Added. Undo any time.' : 'Left as it is. We will not ask again for 6 weeks.'); offer = null; }
  if (rv) { const x = r.adjust.find(a => a.id === rv.dataset.srreviewed); if (x) x.reviewed = true; }
  X.persist();
  return true;
}
function trimFeel(feel) { const cut = R.dayKey(Date.now() - 180 * DAY); for (const key of Object.keys(feel)) if (key < cut) delete feel[key]; }

/* ---------- The routine screen ---------- */
export async function renderSkinRoutine() {
  if (!$('#skinroutine')) return;
  if (ready()) runLoop();
  renderQs();
  const has = ready();
  for (const id of ['#srPlan', '#srSteps', '#srIngr', '#srPatterns']) $(id).hidden = !has;
  $('#srLine').innerHTML = has ? lineHTML('srAdjustHere') : ''; $('#srLine').hidden = !$('#srLine').innerHTML;
  if (has) { renderToday(); renderPlan(); renderIngr(); }
  $('#srMoreAbout').hidden = !has || !!X.editR; $('#srQs').hidden = has && !X.editR;
  renderMine(); if (has && !SP.loaded()) SP.loadProducts().then(() => { if (!$('#srPlan').hidden) renderToday(); }).catch(() => {}); // the app's choice for each step, and saved products brought in line with the list
  $('#srDoctor').innerHTML = `<details id="srDoctorFold"><summary><b>When to see a doctor</b></summary><ul class="sk-list">${R.RED_FLAGS.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
      <p class="small" style="margin:4px 0">${esc(FO.SEE_WHO)}</p><details class="small"><summary data-srcs class="linkbtn small">Where this comes from</summary><ul class="sk-list">${R.RED_FLAG_KEYS.map(k => `<li class="small muted">${esc(FO.RED_FLAG_SOURCES.skin[k].source)}</li>`).join('')}</ul></details></details>
    <p class="muted small" style="margin:0" id="srFooter">${esc(R.FOOTER)}</p>`;
  if (has) await renderPatterns();
}

function renderQs() {
  const done = ready() && !X.editR; X.toldR = BP.followPreg(X.draftR, X.toldR, X.S);
  if (!done && !X.draftR) { const a0 = answers(), miss = R.missing(a0), pre = fromScan(); X.askR = X.editR ? null : miss; X.draftR = { ...a0, ...(miss.includes('concerns') && pre.length ? { concerns: pre } : {}) }; }
  const a = X.draftR || answers();
  if (done) {
    const r = R.buildRoutine(answers(), { check: latestCheck() }), cs = (a.concerns || []).filter(c => c !== 'none');
    const label = (qid, id) => R.QUESTIONS.find(q => q.id === qid).options.find(o => o.id === id)?.label.replace(/:.*$/, '').replace(/ \(.*\)$/, '');
    const zone = Object.entries(r.concerns).filter(([, w]) => w === 'zone').map(([c]) => c);
    $('#srMoreAbout').innerHTML = `<div class="card-head"><b>About your skin</b><button type="button" class="linkbtn small" data-sr="edit">Change</button></div>
      <p class="small" style="margin:0" id="srAbout">${esc(R.TYPE_NAME[a.type] || '')}${a.sensitive === 'yes' ? ', sensitive' : ''}${cs.length ? ` · ${esc(cs.map(c => label('concerns', c)).join(', '))}` : ' · the basics'}${a.preg && a.preg !== 'no' ? ` · ${esc(label('preg', a.preg).toLowerCase())}` : ''}</p>
      ${zone.length ? `<p class="muted small" style="margin:0">Also from your last skin check: ${esc(zone.map(z => ({ oil: 'shine', breakouts: 'small red spots', redness: 'redness', pigment: 'pigmentation' }[z])).join(', '))}.</p>` : ''}`;
    return;
  }
  const ask = R.QUESTIONS.filter(Q => !X.askR || X.askR.includes(Q.id)), q = ask.map(Q => `<fieldset class="sc-q" data-q="${Q.id}"><legend class="small"><b>${esc(Q.q)}</b></legend><div class="chip-wrap">${Q.options.map(o => {
    const on = Q.type === 'many' ? (a[Q.id] || []).includes(o.id) : a[Q.id] === o.id;
    return `<button type="button" class="chip ${on ? 'on' : ''}" data-srq="${Q.id}|${o.id}" aria-pressed="${on}">${esc(o.label)}</button>`; }).join('')}</div></fieldset>`).join('');
  $('#srQs').innerHTML = `<div class="card-head"><b>About your skin</b><span class="muted small">${ask.length === 1 ? '1 quick question' : `${ask.length} quick questions`}</span></div>
    ${q}${ask.some(Q => Q.id === 'type') ? '<p class="muted small" style="margin:0">Not sure of your type? <button type="button" class="linkbtn small" data-go="skincheck">Scan your face</button></p>' : ''}
    <button type="button" class="cta" data-sr="save" id="srSave">Build my routine</button>`;
}

const stepHTML = s => `<li class="sr-step" data-step="${esc(s.id)}"><b class="small">${esc(s.title)}</b>${s.area ? ` <span class="muted small">on your ${esc(s.area)}</span>` : ''}
  <span class="muted small"> · ${esc(s.freq.text)}</span>${s.line ? `<p class="small" style="margin:0">${esc(s.line)}</p>` : ''}</li>`;
/** The routine itself: today's morning and evening steps, ticked off here or on the Skin page (the same ticks). */
function renderToday() {
  const now = Date.now(), k = R.dayKey(now), done = skinLog().done?.[k] || { am: [], pm: [] }, r = build(), steps = R.stepsFor(r, now);
  // A prescription is never prompted or ticked in bulk: it follows the prescriber's nights, and in pregnancy may need to stop.
  const own = x => x.id === 'rx';
  $('#srPlan').dataset.day = k; // ticks belong to the day on screen, even after midnight
  // 29 Dec 2026: one step at a time. Your products on a shelf, then one half of the day: what is done shrinks to a chip,
  // the next step stands out with one big tick, later steps are pale. "All done" ticks the rest.
  const mine = rs().products, w = who(), open = (X.srPart?.day === k && X.srPart.part) || R.partNow(now);
  const part = (id, list) => { const isDone = x => !!done[id]?.includes(x.short), isSkip = x => !isDone(x) && skipped(k).includes(`${id}|${x.short}`), left = list.filter(x => !isDone(x) && !own(x) && !isSkip(x)), next = left[0], n = list.filter(isDone).length;
    const row = x => { const state = isDone(x) ? ' done' : isSkip(x) ? ' skip' : x === next ? ' now' : own(x) ? '' : ' later', m = SP.productFor(x, id, mine), c = m ? null : SP.choiceFor(x);
      const text = isDone(x) || isSkip(x) ? `${esc(x.short)}${isSkip(x) ? ' <span class="muted small">skipped</span>' : ''}` : `${esc(own(x) ? x.short : R.actionFor(x))}${m || c ? ` <span class="muted small" data-no-ur>${esc(m ? m.name : checkName(c))}</span>` : x.area ? ` <span class="muted small">${esc(x.area)}</span>` : ''}${own(x) && x.line ? `<br><span class="small">${esc(x.line)}</span>` : ''}`;
      const tick = `<label class="check${state}"><input type="checkbox" data-srtick="${id}|${esc(x.short)}" ${isDone(x) ? 'checked' : ''}${own(x) || isSkip(x) ? ' data-own' : ''}> <span>${text}</span></label>`;
      return isDone(x) || isSkip(x) || own(x) ? tick : `<div class="sr-row${state}">${SP.stepButton(x, id, mine, R.actionFor(x))}${tick}</div>`; };
    const has = contains(list.map(x => SP.productFor(x, id, mine)).filter(Boolean), w), one = has.find(h => h.id === X.srIng);
    return `<div data-part="${id}" class="stack" ${id === open ? '' : 'hidden'}><div class="sc-bar" aria-hidden="true" style="--p:${Math.round(100 * n / Math.max(1, list.length))}%"></div><span class="muted small" data-srcount="${id}">${n} of ${list.length} done</span>
      <div class="sr-ticks" id="sr${id === 'am' ? 'Am' : 'Pm'}Today">${[...list.filter(x => isDone(x) || isSkip(x)), ...list.filter(x => !isDone(x) && !isSkip(x))].map(row).join('')}</div>
      ${has.length ? `<div class="sr-has" data-srhas><b class="small">Contains</b>${has.map(h => `<button type="button" class="linkbtn small" data-sring="${h.id}" aria-expanded="${h === one}">${esc(h.name)}</button>`).join('')}</div>${one ? `<p class="small sr-hasline" role="status">${esc(one.line)}</p>` : ''}` : ''}
      ${left.length > 1 ? `<button type="button" class="ghost full" data-sr="all" data-part="${id}">All done</button>` : ''}</div>`; };
  const shelf = `<div class="sr-shelf" role="group" aria-label="My products">${mine.map(m => { const f = facts(m, w); return `<button type="button" class="sp-btn" data-srshelf="${esc(m.pid || m.id)}" aria-label="${esc(m.name)}${f.level === 'stop' ? ': stop' : ''}">${SP.picHTML(m)}${f.level === 'stop' ? '<i class="sr-stopdot" aria-hidden="true">!</i>' : ''}</button>`; }).join('')}<button type="button" class="sp-btn" data-sr="find" aria-label="Add a product"><span class="sp-pic" aria-hidden="true"><b>+</b></span></button></div>`;
  // Safety lines are never folded away: what was left out and why, who to ask, and every clash between their own products.
  const say = [...r.left, ...r.notes], warn = clashes().filter(c => c.level !== 'ok');
  $('#srPlan').innerHTML = `${shelf}${clashSay(warn.filter(c => c.level === 'stop'))}<div class="seg" role="group" aria-label="Time of day">${[['am', 'Morning'], ['pm', 'Evening']].map(([id, t]) => `<button type="button" class="${id === open ? 'on' : ''}" aria-pressed="${id === open}" data-sr="part" data-part="${id}">${t}</button>`).join('')}</div>${part('am', steps.am)}${part('pm', steps.pm)}`
    + clashSay(warn.filter(c => c.level !== 'stop')) + say.map(n => `<p class="small" style="margin:0" data-srsay>${esc(n)}</p>`).join('') + r.ask.map(n => `<p class="small" style="margin:0" data-srsay data-srask>${esc(n)}</p>`).join('') + '<button type="button" class="ghost full" data-sr="shelf">My products</button>';
}
const clashSay = list => list.map(c => `<p class="small sp-say lv-${c.level === 'stop' ? 'stop' : 'ask'}" role="alert" ${c.level === 'stop' ? 'data-srstop' : 'data-srwarn'}><b>${c.level === 'stop' ? 'Stop' : 'Change'}: ${esc(c.names.join(' + '))}.</b> ${esc(c.text)}</p>`).join('');
function onTick(e) {
  const c = e.target.closest('[data-srtick]'); if (!c) return;
  const [part, step] = c.dataset.srtick.split('|'), d = shownDay();
  d[part] = c.checked ? [...new Set([...(d[part] || []), step])] : (d[part] || []).filter(x => x !== step);
  if (c.checked) unskip(part, step);
  X.persist(); renderToday();
  (c.checked && $(`#sr${part === 'am' ? 'Am' : 'Pm'}Today .now input`) || $(`[data-srtick="${CSS.escape(c.dataset.srtick)}"]`))?.focus();
}
/** One tap for the whole morning or evening: exactly the steps shown today, nothing else. */
const shownDay = day => ((skinLog().done ||= {})[day || $('#srPlan').dataset.day || R.dayKey(Date.now())] ||= { am: [], pm: [] });
function tickAll(part) {
  const d = shownDay(), shown = [...document.querySelectorAll(`#sr${part === 'am' ? 'Am' : 'Pm'}Today input:not([data-own])`)].map(i => i.dataset.srtick.slice(part.length + 1));
  d[part] = [...new Set([...(d[part] || []), ...shown])];
  X.persist(); renderToday(); $(`#sr${part === 'am' ? 'Am' : 'Pm'}Today input`)?.focus();
}
function renderPlan() {
  const r = build();
  $('#srSteps').innerHTML = `<div class="card-head"><b>Each step</b><span class="muted small">in this order</span></div>
    <span class="eyebrow">Morning</span><ol class="sk-list" id="srAm">${r.am.map(stepHTML).join('')}</ol>
    <span class="eyebrow">Evening</span><ol class="sk-list" id="srPm">${r.pm.map(stepHTML).join('')}</ol>
    ${r.nights.retinoid || r.nights.acid ? `<div class="sr-week" id="srWeek" aria-label="Your evenings this week">${r.week.map((w, i) => `<span class="sr-night ${w.active || 'rest'}"><b>${DAYS[i]}</b><span>${w.active === 'retinoid' ? 'Retinoid' : w.active === 'acid' ? 'Acid' : 'Rest'}</span></span>`).join('')}</div>` : ''}
    <p class="muted small" style="margin:0">Add one new product at a time, a week or two apart.</p>
    ${tintedHTML((answers().concerns || []).includes('pigment') || (rs().adjust || []).some(x => x?.rule === 'pigment' && !x.undone))}`;
}
function renderIngr() {
  const r = build(), w = who();
  $('#srIngr').innerHTML = `<div class="card-head"><b>How to use them</b></div>
    ${r.guide.map(id => { const g = A.GUIDE[id]; return `<details class="ev-card" data-guide="${id}"><summary><b class="small">${esc(g.name)}</b></summary><p class="small" style="margin:0">${esc(g.line)}</p><ul class="sk-list">${g.how.map(h => `<li class="small">${esc(h)}</li>`).join('')}</ul></details>`; }).join('')}
    <details class="ev-card" data-guide="others"><summary class="linkbtn small">More ingredients</summary>${Object.entries(A.GUIDE).filter(([id]) => !r.guide.includes(id) && !isMedicine(id) && !(id === 'retinoid' && (w.pregnant || w.minor))).map(([id, g]) => `<div data-guide="${id}"><b class="small">${esc(g.name)}</b><p class="small" style="margin:0">${esc(g.line)}</p></div>`).join('')}</details>`;
}

/* ---------- Your own products and the clash checker ---------- */
// The one description of this person that every product fact is read against (the extra answers are from the ingredient checker).
const who = () => { const a = answers(), pf = X.S.skinCheck?.ingPrefs || {}; return { pregnant: !!a.preg && a.preg !== 'no', rx: a.rx || [], minor: BP.isMinor(X.S), held: held(), sensitive: a.sensitive === 'yes', type: a.type, breakoutProne: (a.concerns || []).includes('breakouts'), itchy: !!pf.itchy, darkMarks: !!pf.darkMarks, halal: pf.halal === true, concerns: R.concernSet(a, { check: latestCheck(), adjust: rs().adjust }), careful: declared() }; };
// Any declared condition, medicine or food she avoids, which may be an allergy (food likes and "doctor has cleared" are not one): a list nobody checked against the pack is not offered.
const declared = () => [...BP.conditions(X.S)].some(f => !['exerciseCleared', 'none', 'halal', 'vegan', 'vegetarian'].includes(f)) || rulesOf(X.S).avoid.length > 0;
const skipped = day => (rs().skip?.day === day ? rs().skip.steps : []);
const unskip = (part, step) => { const s = rs().skip; if (s) s.steps = s.steps.filter(x => x !== `${part}|${step}`); };
const clashes = () => { const a = answers(); return A.checkClashes(rs().products.map(forCheck), { pregnant: !!a.preg && a.preg !== 'no', rx: a.rx || [], minor: BP.isMinor(X.S) }); };
function renderMine() {
  const ps = rs().products, res = clashes();
  const when = { am: 'Morning', pm: 'Evening', both: 'Morning and evening' };
  $('#srMine').innerHTML = `<div class="card-head"><b>Products you already use</b><span class="muted small">checked for clashes</span></div>
    ${ps.map(p => `<div class="ev-card" data-prod="${esc(p.id)}"><b class="small">${esc(p.name)}</b><span class="muted small">${when[p.when]}${A.activesOf(p).length ? ` · ${esc(A.activesOf(p).map(x => label(x.id)).join(', '))}` : ' · no key actives found'}</span><button type="button" class="linkbtn del small" data-srdel="${esc(p.id)}">Remove</button></div>`).join('') || '<p class="muted small" style="margin:0">Add what you use: the app reads the key ingredients and checks they work together.</p>'}
    <div class="stack" id="srClash" style="gap:4px">${ps.length ? (res.length ? res.map(c => `<div class="ev-card sr-clash lv-${c.level}" data-clash="${c.id}"><b class="small">${c.level === 'stop' ? 'Stop' : c.level === 'change' ? 'Change' : 'Fine'}: ${esc(c.names.join(' + '))}</b><p class="small" style="margin:0">${esc(c.text)}</p></div>`).join('') : '<p class="small" style="margin:0" id="srNoClash">No clashes found between these.</p>') : ''}</div>
    <button type="button" class="ghost full" data-sr="find">Find a product</button><button type="button" class="ghost full" data-sr="byhand">Add my own</button>`;
}
const LABELS = { tretinoin: 'tretinoin', adapalene: 'adapalene', tazarotene: 'prescription retinoid', retinal: 'retinal', retinol: 'retinol', aha: 'AHA acid', bha: 'salicylic acid', bpo: 'benzoyl peroxide', vitc: 'vitamin C', niacinamide: 'niacinamide', azelaic: 'azelaic acid', hydroquinone: 'hydroquinone', ceramides: 'ceramides', ha: 'hyaluronic acid', spf: 'sunscreen' };
const label = id => LABELS[id] || id;

/* ---------- Patterns ---------- */
async function renderPatterns() {
  const el = $('#srPatterns'), feel = skinLog().feel || {}, keys = Object.keys(feel);
  let res = null;
  if (keys.length >= R.PATTERN_MIN.days) {
    const all = [...new Set(keys.flatMap(k => [k, R.dayKey(new Date(`${k}T12:00:00`).getTime() - DAY)]))];
    let life = {}; try { life = PT.lifestyleDays(X.S, X.N, all); } catch { life = {}; }
    let tags = null; try { tags = await X.cycleTags?.(keys) ?? null; } catch { tags = null; }
    res = R.feelPatterns(feel, life, tags);
  }
  el.innerHTML = `<div class="card-head"><b>Your patterns</b><span class="muted small">your own records</span></div>
    ${res ? `${res.lines.map(l => `<p class="small" style="margin:0" data-pf="${l.factor}">${esc(l.text)}</p>`).join('')}<details><summary class="linkbtn small">More</summary><p class="muted small" style="margin:4px 0 0">${esc(res.basis)}</p></details>`
      : `<p class="muted small" style="margin:0">Rate your skin each day on the Skin page. After ${R.PATTERN_MIN.days} days over 2 weeks, your days show here next to your sleep, water, food${X.cycleTags ? ' and cycle' : ''}. You have ${keys.length}.</p>`}`;
}

/* ---------- Events ---------- */
function save() {
  const d = X.draftR || answers(), miss = R.missing(d);
  if (miss.length) return X.toast(`Answer: ${R.QUESTIONS.find(q => q.id === miss[0]).q}`);
  rs().answers = { type: d.type, sensitive: d.sensitive, concerns: d.concerns, preg: d.preg, rx: d.rx, at: Date.now() };
  if (X.S.profile) setBreastfeeding(X.S.profile, 'skin', skinSays(rs().answers)); // holds the calorie cut in Food (js/lifestage.js)
  if (X.S.profile) setLifeStage(X.S.profile, 'skin', skinStage(rs().answers)); // pregnancy too, the same on every screen
  BP.chooseSkinType(X.S, d.type, d.sensitive === 'yes'); // one skin type across the app
  X.draftR = null; X.editR = false; X.persist(); X.toast('Your routine is ready'); const drawn = renderSkinRoutine(); window.scrollTo(0, 0); return drawn; // the new routine is at the top, the button was at the bottom
}
function onClick(e) {
  const t = e.target.closest('[data-sr],[data-srq],[data-srdel],[data-srundo],[data-srseen],[data-srreviewed],[data-srofferyes],[data-srofferno],[data-srprod],[data-srshelf],[data-sring]'); if (!t) return;
  if (onCardClick(e)) return renderSkinRoutine();
  const act = t.dataset.sr;
  if (t.dataset.srq) {
    const [q, v] = t.dataset.srq.split('|'), Q = R.QUESTIONS.find(x => x.id === q), d = (X.draftR ||= { ...answers() });
    d[q] = Q.type === 'many' ? R.toggleMany(d[q], v) : v;
    if (q === 'type' && X.askR?.length === 1 && !R.missing(d).length) return save(); // the only thing left to say: one tap
    return renderQs();
  }
  if (t.dataset.srprod) { const [part, short] = t.dataset.srprod.split('|'), st = R.stepsFor(build(), new Date(`${$('#srPlan').dataset.day}T12:00:00`).getTime())[part].find(x => x.short === short); return st && SP.openStep(st, part, $('#srPlan').dataset.day, R.actionFor(st)); }
  if (t.dataset.srshelf) return SP.openProduct(t.dataset.srshelf);
  if (t.dataset.sring) { const id = t.dataset.sring; X.srIng = X.srIng === id ? null : id; renderToday(); return $(`#srPlan [data-part]:not([hidden]) [data-sring="${id}"]`)?.focus(); }
  if (act === 'part') { X.srPart = { day: $('#srPlan').dataset.day, part: t.dataset.part }; X.srIng = null; renderToday(); return $(`#srPlan .seg [data-part=${t.dataset.part}]`)?.focus(); }
  if (act === 'byhand') return SP.openAdd();
  if (act === 'shelf') return SP.openShelf();
  if (act === 'find') return SP.openFind();
  if (act === 'all') return tickAll(t.dataset.part);
  if (act === 'edit') { X.editR = true; X.askR = null; X.draftR = { ...answers() }; return renderSkinRoutine(); }
  if (act === 'save') return save();
  if (t.dataset.srdel) { const r = rs(); r.products = r.products.filter(p => p.id !== t.dataset.srdel); X.persist(); if (!$('#srPlan').hidden) renderToday(); return renderMine(); }
}
