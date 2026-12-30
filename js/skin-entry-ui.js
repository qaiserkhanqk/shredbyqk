// The Skin and hair entry screen (#skinhair, reached from Longevity; no tab). Master brief 23 Dec 2026, section 08 B.
// Model: js/skin-entry.js. Visit summary: js/visit-summary.js. Care guides: js/hygiene-guide.js. When to see someone:
// js/skin-escalation.js. Browser test: tests/skin-entry-ui.cjs.
// Everything drawn here stays on the phone. No photo is taken on this screen: the four choices open the screens that
// already do those jobs. Which guide or view was opened is kept in memory only and is gone when the screen closes.
import * as E from './skin-entry.js';
import * as V from './visit-summary.js';
import * as G from './hygiene-guide.js';
import * as X from './skin-escalation.js';
import { urduOn } from './urdu-pause.js';

let ctx = null, bound = false;
// The guide language: the one she picked on this screen this visit, else the app's own language choice. Kept in
// memory only, and dropped when the screen is set up for another person (23 Dec 2026, journey 11).
let keptLang = null;
let urdu = false; // the Urdu switch, read once at set-up, so reading a guide never touches device storage
let ui = fresh();
function fresh() { return { view: 'home', area: 'skin', picked: [], answers: {}, note: '', err: '', saved: null, picks: {}, images: {}, summary: null, lang: keptLang || (ctx?.S?.food?.lang === 'ur' ? 'ur' : 'en'), topic: null, compare: null }; }
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const st = () => (ctx.S.skinHair ||= {});
const back = '<button type="button" class="ghost" data-sh="home">Back</button>';

export function initSkinEntry(c) {
  ctx = c; keptLang = null; ui = fresh(); urdu = urduOn();
  const root = $('#shRoot'); if (!root || bound) return;
  bound = true;
  root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('input', onInput);
}
/** Drawn each time the screen opens: always starts on the four choices. */
export function renderSkinEntry() { ui = fresh(); draw(); }

function draw() {
  const root = $('#shRoot'); if (!root || !ctx) return;
  root.innerHTML = ({ home, log, saved, compare, summary, guides, help }[ui.view] || home)();
}

/* ---------- Home: four choices, and the path without a photo ---------- */
function home() {
  const reps = E.reportsOf(ctx.S);
  return `<p class="muted small" style="margin:0" id="shPrivate">${esc(E.PRIVATE_LINE)}</p>
    <div class="stack" id="shChoices">${E.CHOICES.map(c => `<button type="button" class="tile" data-shchoice="${c.id}"><span><b>${esc(c.label)}</b><span>${esc(c.sub)}</span></span></button>`).join('')}</div>
    <div class="card stack" id="shManualCard"><b>No photo needed</b><p class="small" style="margin:0">Tell the app what you notice. Pick a concern first.</p>
      <button type="button" class="cta" data-sh="log" id="shManual">${esc(E.MANUAL_LABEL)}</button></div>
    ${reps.length ? `<div class="card stack" id="shReports"><div class="card-head"><b>Your notes</b><span class="muted small">${reps.length} on this phone</span></div>
      ${reps.slice(0, 5).map(r => `<p class="small" style="margin:0" data-shrep="${esc(r.id)}"><b>${day(r.at)}</b> ${esc(E.savedView(r).saved.replace(/^Saved on this phone: /, ''))}${r.note ? ` ${esc(r.note)}` : ''} <button type="button" class="linkbtn small del" data-shdel="${esc(r.id)}" aria-label="Delete the note from ${day(r.at)}">Delete</button></p>`).join('')}
      ${reps.length > 5 ? `<p class="muted small" style="margin:0">${reps.length - 5} older notes are in your visit summary list.</p>` : ''}
      <button type="button" class="linkbtn del" data-sh="wipe" id="shWipe">Delete all my notes here</button></div>` : ''}
    <div class="card stack" id="shMore"><button type="button" class="ghost" data-sh="summary" id="shSummaryBtn">Visit summary</button>
      <button type="button" class="ghost" data-sh="help" id="shHelpBtn">When to get help</button>
      <button type="button" class="ghost" data-sh="guides" id="shGuidesBtn">${esc(G.SCREEN_TITLE)}</button></div>
    <details class="fold" id="shCamera"><summary>What the camera can and cannot assess</summary>
      <p class="small" style="margin:0"><b>It can</b></p><ul class="sk-list">${E.CAMERA.can.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
      <p class="small" style="margin:0"><b>It cannot</b></p><ul class="sk-list">${E.CAMERA.cannot.map(x => `<li class="small">${esc(x)}</li>`).join('')}</ul>
      <p class="small" style="margin:0">${esc(E.FALLBACK.full)}</p></details>`;
}

/* ---------- Log without a photo: concern first ---------- */
function log() {
  const asks = E.followUpsFor(ui.picked);
  const chip = (attr, id, label, on) => `<button type="button" class="mchip${on ? ' on' : ''}" aria-pressed="${on}" ${attr}="${esc(id)}">${esc(label)}</button>`;
  return `<div class="card stack" id="shLog"><b>What do you want to note?</b>
      <div class="chips-wrap" role="group" aria-label="Area">${E.AREAS.map(a => chip('data-sharea', a.id, a.label, ui.area === a.id)).join('')}</div>
      <div class="chips-wrap" role="group" aria-label="Concerns" id="shConcerns">${E.CONCERNS[ui.area].map(c => chip('data-shconcern', c.id, c.label, ui.picked.includes(c.id))).join('')}</div>
      ${ui.picked.length ? `<p class="muted small" style="margin:0" id="shPicked">Chosen: ${esc(ui.picked.map(id => E.concernOf(id).label).join(', '))}</p>` : ''}
      ${asks.map(f => `<div class="hr-q" data-shask="${f.id}"><span class="small"><b>${esc(f.q)}</b></span><div class="chips-wrap">${chip(`data-shyes="${f.id}" data-v`, 'yes', 'Yes', ui.answers[f.id] === true)}${chip(`data-shyes="${f.id}" data-v`, 'no', 'No', ui.answers[f.id] === false)}</div></div>`).join('')}
      ${ui.picked.length ? `<label class="field">A note, if you want<textarea id="shNote" rows="2" maxlength="${E.LIMITS.note}">${esc(ui.note)}</textarea></label>` : ''}
      <p class="small" role="alert" style="margin:0" id="shErr">${esc(ui.err)}</p>
      <div class="btn-row"><button type="button" class="cta" data-sh="save" id="shSave">Save on this phone</button><button type="button" class="ghost" data-sh="home">Cancel</button></div></div>`;
}
function saved() {
  const v = ui.saved; if (!v) return home();
  return `<div class="card stack" id="shSaved" role="status"><b id="shSavedLine">${esc(v.saved)}</b>
      ${v.note ? `<p class="small" style="margin:0">${esc(v.note)}</p>` : ''}
      <p class="small" style="margin:0" id="shLimit">${esc(v.limit)}</p>
      ${v.tellCycle === 'offer' ? `<div class="card stack" id="shTellCycle"><b>${esc(E.CYCLE_TELL.title)}</b><p class="small" style="margin:0">${esc(E.CYCLE_TELL.body)}</p>
        <div class="btn-row"><button type="button" class="ghost" data-sh="tellcycle" id="shTellYes">${esc(E.CYCLE_TELL.yes)}</button><button type="button" class="ghost" data-sh="tellcycle-no">${esc(E.CYCLE_TELL.no)}</button></div></div>` : ''}
      ${v.next.go ? `<div class="btn-row"><button type="button" class="cta" data-shgo="${esc(v.next.go)}" id="shNext">${esc(v.next.label)}</button><button type="button" class="ghost" data-sh="home">Done</button></div>`
        : `<p class="small" style="margin:0" id="shNext"><b>${esc(v.next.label)}.</b> ${esc(v.next.text || '')}</p><div class="btn-row"><button type="button" class="cta" data-sh="home">Done</button></div>`}</div>`;
}

/* ---------- Compare progress: opens the screen that holds two photos of one view ---------- */
function compare() {
  const ts = ui.compare || [];
  return `<div class="card stack" id="shCompare"><b>Compare progress</b>
      ${ts.length ? `<p class="small" style="margin:0">Which photos?</p>${ts.map(t => `<button type="button" class="tile" data-shgo="${esc(t.go)}"><span><b>${esc(t.label)}</b></span></button>`).join('')}`
        : `<p class="small" style="margin:0" id="shCompareNeed">${esc(E.COMPARE_NEED)}</p><div class="btn-row"><button type="button" class="cta" data-shgo="skincheck">Check my skin</button><button type="button" class="ghost" data-shgo="hair">Check my hair</button></div>`}
      ${back}</div>`;
}

/* ---------- Visit summary: the member ticks every item; nothing is sent ---------- */
function items() { return V.timeline(V.gather(E.summarySources(ctx.S), st())); }
function summary() {
  const all = items(), on = V.linkOn(st()), s = V.build(all, ui.picks, { images: ui.images, at: Date.now() });
  const state = ui.summary?.state === 'exported' ? 'exported' : 'draft';
  const row = i => `<label class="check small" data-shitem="${esc(i.key)}"><input type="checkbox" data-shpick="${esc(i.key)}" ${ui.picks[i.key] ? 'checked' : ''}> ${esc(i.date)}: ${esc(i.text)}</label>
      ${i.type === 'capture' && i.hasImage && ui.picks[i.key] ? `<label class="check small" style="margin-left:24px"><input type="checkbox" data-shimg="${esc(i.id)}" ${ui.images[i.id] ? 'checked' : ''}> I will attach this picture myself</label>` : ''}`;
  return `<div class="card stack" id="shSummary"><b>Visit summary</b>
      <p class="small" style="margin:0" id="shSumLabel"><b>${esc(V.LABEL)}</b></p>
      <p class="small" style="margin:0">Tick what you want to show a doctor. Leave out anything you like.</p>
      <label class="check small" id="shLinkRow"><input type="checkbox" id="shLink" ${on ? 'checked' : ''}> ${esc(V.LINK_ASK)}</label>
      <p class="muted small" style="margin:0">${esc(V.LINK_DETAIL)}</p>
      ${all.length ? V.SECTIONS.map(sec => { const xs = all.filter(i => i.type === sec.id); return xs.length ? `<div class="stack" style="gap:4px" data-shsec="${sec.id}"><span class="eyebrow">${esc(sec.title)}</span>${xs.map(row).join('')}</div>` : ''; }).join('') : '<p class="muted small" style="margin:0" id="shSumNone">Nothing to list yet. Your notes and photos will show here.</p>'}
      <details class="fold" id="shPreviewFold" ${s.count ? 'open' : ''}><summary>Preview</summary><pre class="small" id="shPreview" style="white-space:pre-wrap;margin:0">${esc(s.text)}</pre></details>
      <p class="small" style="margin:0" id="shSumState" data-state="${state}">${esc(V.STATE_WORDS[state])}</p>
      <p class="muted small" style="margin:0">${esc(V.WHO_SEES)} ${esc(V.AFTER_SHARE)}</p>
      <div class="btn-row"><button type="button" class="cta" data-sh="copy" id="shCopy" ${s.count ? '' : 'disabled'}>Copy the summary</button>${back}</div></div>`;
}

/* ---------- When to get help ---------- */
function help() {
  return `<div class="card stack" id="shHelp"><b>When to get help</b>
      <ul class="sk-list">${X.list().map(l => `<li class="small" data-shesc="${l.id}">${esc(l.label)}</li>`).join('')}</ul>
      <p class="small" style="margin:0" id="shHelpLine">${esc(X.GENERAL_LINE)}</p>
      <p class="muted small" style="margin:0">${esc(X.PENDING_LINE)}</p>${back}</div>`;
}

/* ---------- Care guides: titles, and reviewed wording once it exists ---------- */
function guides() {
  const ur = ui.lang === 'ur';
  return `<div class="card stack" id="shGuides"><b${ur ? ' lang="ur" dir="rtl"' : ''}>${esc(ur ? G.SCREEN_TITLE_UR : G.SCREEN_TITLE)}</b>
      ${urdu ? `<div class="chips-wrap" role="group" aria-label="Language"><button type="button" class="mchip${ur ? '' : ' on'}" aria-pressed="${!ur}" data-shlang="en">English</button><button type="button" class="mchip${ur ? ' on' : ''}" aria-pressed="${ur}" data-shlang="ur" lang="ur">اردو</button></div>` : ''}
      <div class="stack" style="gap:6px" id="shTopics">${G.menu({ lang: ui.lang }).map(t => `<button type="button" class="ghost" data-shtopic="${t.id}" aria-pressed="${ui.topic === t.id}"${ur ? ' lang="ur" dir="rtl"' : ''}>${esc(t.title)}</button>`).join('')}</div>
      ${back}</div>
    ${ui.topic ? `<div id="shTopic">${G.render(ui.topic, { lang: ui.lang })}</div>` : ''}`;
}

/* ---------- Events ---------- */
function onClick(e) {
  const t = e.target, S = ctx.S;
  const ch = t.closest('[data-shchoice]');
  if (ch) {
    const c = E.CHOICES.find(x => x.id === ch.dataset.shchoice); if (!c) return;
    if (c.go) return ctx.go?.(c.go);
    const ts = E.compareTargets(S); if (ts.length === 1) return ctx.go?.(ts[0].go);
    ui.view = 'compare'; ui.compare = ts; return draw();
  }
  const go = t.closest('[data-shgo]'); if (go) return ctx.go?.(go.dataset.shgo);
  const ar = t.closest('[data-sharea]'); if (ar) { keepNote(); ui.area = ar.dataset.sharea; return draw(); }
  const co = t.closest('[data-shconcern]');
  if (co) { keepNote(); const id = co.dataset.shconcern; ui.picked = ui.picked.includes(id) ? ui.picked.filter(x => x !== id) : ui.picked.length < E.LIMITS.concerns ? [...ui.picked, id] : ui.picked; ui.err = ''; return draw(); }
  const yn = t.closest('[data-shyes]'); if (yn) { keepNote(); ui.answers[yn.dataset.shyes] = yn.dataset.v === 'yes'; return draw(); }
  const del = t.closest('[data-shdel]'); if (del) { E.removeReport(S, del.dataset.shdel); ctx.persist?.(); ctx.toast?.('Deleted.'); return draw(); }
  const lang = t.closest('[data-shlang]'); if (lang) { ui.lang = keptLang = lang.dataset.shlang === 'ur' ? 'ur' : 'en'; return draw(); }
  const tp = t.closest('[data-shtopic]'); if (tp) { ui.topic = tp.dataset.shtopic; return draw(); }
  const a = t.closest('[data-sh]')?.dataset.sh; if (!a) return;
  if (a === 'home') { ui = fresh(); return draw(); }
  if (a === 'log' || a === 'help' || a === 'guides') { ui.view = a; return draw(); }
  if (a === 'summary') { ui.view = 'summary'; ui.picks = {}; ui.images = {}; ui.summary = null; return draw(); }
  if (a === 'wipe') { if (typeof confirm === 'function' && !confirm('Delete all your notes on this screen? Photos and scans are not touched.')) return; E.removeAllReports(S); ctx.persist?.(); ctx.toast?.('Deleted.'); return draw(); }
  if (a === 'save') {
    keepNote();
    const r = E.addReport(S, { concerns: ui.picked, note: ui.note, answers: ui.answers, at: Date.now() });
    if (!r.ok) { ui.err = r.error; return draw(); }
    // QK 23 Dec 2026: "Irregular periods" reported here is offered to the cycle diary (never copied without her tap).
    const tell = E.tellsCycle(r.report?.concerns) && ctx.cycleOn?.() && typeof ctx.tellCycle === 'function';
    ctx.persist?.(); ui = { ...fresh(), view: 'saved', saved: { ...r.view, tellCycle: tell ? 'offer' : null } }; return draw();
  }
  if (a === 'tellcycle-no') { if (ui.saved) ui.saved.tellCycle = null; return draw(); }
  if (a === 'tellcycle') { ctx.tellCycle?.({ ...E.CYCLE_TELL.setup }); ctx.toast?.(E.CYCLE_TELL.done); return ctx.go?.('cycle'); }
  if (a === 'copy') {
    const s = V.build(items(), ui.picks, { images: ui.images, at: Date.now() }); if (!s.count) return;
    try { navigator.clipboard?.writeText(s.text)?.catch(() => {}); } catch { /* the preview stays on screen to copy by hand */ } // 23 Dec 2026: a refused copy was an unhandled page error (found by tests/skin-entry-ui.cjs)
    ui.summary = V.markExported(s, Date.now());
    const x = st(); (x.exports ||= []).push(V.exportNote(ui.summary)); while (x.exports.length > 20) x.exports.shift();
    ctx.persist?.(); ctx.toast?.('Copied on this phone. Nothing was sent.'); return draw();
  }
}
function onChange(e) {
  const t = e.target;
  if (t.id === 'shLink') { ctx.S.skinHair = V.setLink(st(), t.checked, Date.now()); if (!t.checked) for (const k of Object.keys(ui.picks)) if (!items().some(i => i.key === k)) delete ui.picks[k]; ui.summary = null; ctx.persist?.(); return draw(); }
  if (t.dataset.shpick) { ui.picks[t.dataset.shpick] = t.checked; if (!t.checked) delete ui.picks[t.dataset.shpick]; ui.summary = null; return draw(); }
  if (t.dataset.shimg) { ui.images[t.dataset.shimg] = t.checked; ui.summary = null; return draw(); }
}
function onInput(e) { if (e.target.id === 'shNote') ui.note = e.target.value; }
function keepNote() { const n = $('#shNote'); if (n) ui.note = n.value; }
