// QK Studio pages for health · brain · rehab (20 Dec 2026, QK Wellness Lab brief §07 Injury rehab, §08 Brain, §09 My
// Health / blood reports, §10 surface table, appendix checks). Loaded only behind the Studio gate (js/studio-shell.js
// isStudio()), by one line in js/app.js tab(). Each route gets one Studio panel, inserted under its heading; the
// classic screen stays below it, unchanged, and every action reuses the classic controls, router and records.
//
// Honesty rules kept here: every number comes from a saved record, or the slot says it is empty; nothing is graded,
// combined or turned into a "younger" age; illustrations are labelled; a clinician's value is never mixed with an
// estimate; nothing on these panels can move a rehab phase or change a plan. Pure readers: js/studio-health-data.js.
import { visibleTests, privateCheckOnly } from './fitnessage.js';
import { bloodRecords } from './health-record.js';
import { alertsHTML } from './bloodalerts-ui.js';
import { bloodsMinor, MINOR_SHORT } from './bloods-age.js'; // under-18s: no body map or range reading (25 Dec 2026); the safety banner stays
import * as D from './studio-health-data.js';
import * as G from './studio-gaps-data.js';
import { mountPlayer, kneeAdapter, heartAdapter, neuronAdapter } from './studio-4d.js';
import { COND, regionOf } from './rehab.js';
import { localDay } from './daily-inputs.js';
import { todayEntry } from './mood.js';

export const ROUTES = Object.freeze(['longevity', 'health', 'bloods', 'brain', 'braincheck', 'rehab', 'calm', 'cycle', 'fitage', 'vitals', 'bodycomp', 'gut', 'skin', 'skinroutine', 'skincheck', 'hair', 'scalp', 'senses', 'hearing', 'family']);
const IMG = { leg: 'img/studio/rehab-leg.webp', brain: 'img/studio/brain-top.webp', body: 'img/studio/health-body.webp', heart: 'img/studio/heart-still.webp' };
const CREDIT = 'Model: BodyParts3D, © DBCLS, CC BY 4.0';
const QUALITY_FLOOR = 40; // the app's own floor for a usable recording (js/app.js test runner, floorQ for non-jump tests)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtDay = k => { if (!k) return ''; const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
const fmtAt = at => (Number.isFinite(at) ? fmtDay(localDay(at)) : '');
const ago = (at, now) => { if (!Number.isFinite(at)) return ''; const d = Math.floor((now - at) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };

let current = null, lastCtx = null; const players = [];
const ui = { rehabForm: null, brainDay: null, brainWeek: false, bloodRegion: null, bloodDay: null, share: false };
/** Stop and remove every 4D view (route change, re-render, page hidden for good). */
export function disposeAll() {
  while (players.length) { try { players.pop().dispose(); } catch {} }
  // Any 4D view still in a Studio panel is stopped too, so none outlives its route.
  globalThis.document?.querySelectorAll('.st-health .st4d').forEach(f => { try { f._st4d?.dispose(); } catch {} f.remove(); });
}
export const playersOpen = () => players.length;

/** Called by tab() for every route while the Studio gate is open. */
export function studioHealth(id, ctx) {
  globalThis.__stHealthLog?.push(id); // tests only: which routes reached this module
  if (id !== current) { disposeAll(); current = id; ui.rehabForm = null; ui.brainWeek = false; ui.brainDay = null; ui.bloodRegion = null; ui.share = false; }
  if (!ROUTES.includes(id)) return;
  const doc = ctx.doc || globalThis.document, sec = doc.getElementById(id === 'health' ? 'longevity' : id); if (!sec) return;
  lastCtx = { ...ctx, doc };
  for (const [lid, href] of [['stHealthCss', 'css/studio-health.css'], ['stGapsCss', 'css/studio-gaps.css']]) if (!doc.getElementById(lid)) { const l = doc.createElement('link'); l.id = lid; l.rel = 'stylesheet'; l.href = href; doc.head.append(l); } // Studio only
  let box = sec.querySelector(':scope > [data-st-health]');
  if (!box) {
    box = doc.createElement('div'); box.className = 'st-health'; box.dataset.stHealth = id;
    const head = sec.querySelector(':scope > .page-head, :scope > .scene-hero');
    if (head) head.after(box); else sec.prepend(box);
    // However the screen is left (tab, Back, a link, a lock), its 4D views stop as soon as it is no longer shown.
    if (globalThis.MutationObserver) new MutationObserver(() => { if (!sec.classList.contains('on')) clearPlayers(box, true); }).observe(sec, { attributes: true, attributeFilter: ['class'] });
  }
  (PAGES[id === 'health' ? 'longevity' : id] || PAGES.summary)(box, { ...ctx, doc, now: ctx.now ?? Date.now(), id }, () => studioHealth(id, ctx));
}

/** Called by js/app.js routeLoad once a lazy classic screen has drawn: the card's shortcut is checked again, so it
 *  shows when its classic control now exists (and stays hidden when that control is hidden or gated). */
export function routeDrawn(id) {
  if (id !== current || !lastCtx) return;
  const box = lastCtx.doc.querySelector(`[data-st-health="${id}"]`);
  if (box?.querySelector('[data-st=gap-hero], [data-st=summary]')) wire(box, lastCtx);
}

// Wire the panel's buttons: data-stgo → router; data-stfocus → scroll the classic control into view and focus it.
function wire(box, ctx) {
  // A shortcut to a classic control that is hidden or gated right now is hidden too: the panel never reveals it.
  box.querySelectorAll('[data-stfocus]').forEach(b => { const t = ctx.doc.querySelector(b.dataset.stfocus); b.hidden = !t || t.closest('[hidden]') != null; });
  box.querySelectorAll('[data-stgo]').forEach(b => { b.onclick = () => ctx.tab(b.dataset.stgo); });
  box.querySelectorAll('[data-stfocus]').forEach(b => { b.onclick = () => { const t = ctx.doc.querySelector(b.dataset.stfocus); if (!t) return; if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); (t.matches('button, a, input, select, textarea, summary, [tabindex]') ? t : t.querySelector('button, a, input, select, summary, [tabindex]'))?.focus?.({ preventScroll: true }); if (b.dataset.stclick) ctx.doc.querySelector(b.dataset.stclick)?.click(); }; });
}
const addPlayer = (host, opts) => { const p = mountPlayer(host, opts); players.push(p); return p; };
// A panel is about to be redrawn: stop the 4D views inside it first (none is left running off-screen).
const clearPlayers = (box, sweep) => {
  for (let i = players.length - 1; i >= 0; i--) if (!players[i].element.isConnected || box.contains(players[i].element)) { try { players[i].dispose(); } catch {} players.splice(i, 1); }
  if (!sweep) return;
  box.querySelectorAll('.st4d').forEach(f => { try { f._st4d?.dispose(); } catch {} f.remove(); });
  box.querySelectorAll('[data-st$="-host"]').forEach(h => { h.hidden = true; });
  box.querySelectorAll('[data-st$="-motion"], [data-st=neuron]').forEach(b => b.setAttribute('aria-expanded', 'false'));
};

/* ======================= Rehab (§07) ======================= */
// 26 Dec 2026 (audit U06): straight to today's Start when the plan below offers one as its main step. On a hold, a stop
// or a question that comes first, it goes to the top of the plan instead, so the notice there is read before anything.
export function rehabTarget(doc) {
  const plan = doc.querySelector('#rehabActive'), start = plan?.querySelector('#rsStart');
  const free = start && !start.disabled && !start.dataset.demoted && start.classList.contains('cta') && !plan.dataset.hold;
  return { plan, start: free ? start : null };
}
function rehabJump(box, ctx) {
  const { plan, start } = rehabTarget(ctx.doc); if (!plan) return;
  plan.querySelector('[data-st=rehab-top]')?.remove();
  const back = ctx.doc.createElement('button'); back.type = 'button'; back.className = 'linkbtn'; back.dataset.st = 'rehab-top'; back.style.minHeight = '44px'; back.textContent = 'Back to the top';
  back.onclick = () => { ctx.doc.defaultView?.scrollTo(0, 0); box.querySelector('[data-st=rehab-jump]')?.focus({ preventScroll: true }); };
  if (start) { (start.closest('.card') || start.parentElement).append(back); start.scrollIntoView({ block: 'center' }); start.focus({ preventScroll: true }); return; }
  if (plan.firstElementChild) plan.firstElementChild.after(back); else plan.append(back); // the notice itself stays first
  plan.scrollIntoView({ block: 'start' }); back.focus({ preventScroll: true });
}
function rehabPage(box, ctx, again) {
  clearPlayers(box);
  const p = ctx.S.rehab?.active, cond = p && COND[p.cond];
  if (!p || !cond) {
    box.innerHTML = `<div class="st-card st-empty" data-st="rehab-empty"><p class="st-note">No rehab plan yet. A plan starts with a few safety questions; nothing is set up until you choose.</p>
      <button type="button" class="st-cta" data-stfocus="#rehabStart">Start a rehab programme</button></div>`;
    return wire(box, ctx);
  }
  // 21 Dec 2026 (QK 4.7 brief B1-5): controls, readings and history belong to this plan's region only. Before, a
  // shoulder plan showed "Knee motion", a "Knee flexion" tile and single-leg squat recordings, and a symptom form left
  // open on the knee plan reopened on the shoulder plan with the knee's spot (and its edit index) still set.
  const R = regionOf(cond), planKey = `${p.cond}:${p.startedAt}`;
  if (ui.rehabForm && ui.rehabForm.plan !== planKey) ui.rehabForm = null;
  const w = D.rehabWhere(p, cond, ctx.now), pr = D.rehabProgress(p, cond), spots = D.symptomSpots(cond), knee = R.knee ? D.kneeReading(p) : null;
  const sy = p.symptoms || [], last = sy[sy.length - 1] || null, lastCk = [...(p.checkins || [])].sort((a, b) => b.at - a.at)[0] || null;
  const pain = last && (!lastCk || last.at >= lastCk.at) ? { v: last.pain, at: last.at, src: 'Symptom log' } : lastCk && Number.isFinite(lastCk.during) ? { v: lastCk.during, at: lastCk.at, src: 'Session check-in' } : null;
  const leg = R.leg;
  const mirror = p.injured === 'L' ? ' st-mirror' : '';
  const pins = leg && spots[0]?.x != null ? spots.map(s => `<button type="button" class="st-pin" style="left:${s.x}%;top:${s.y}%" data-spot="${s.id}" aria-label="Log a symptom: ${esc(s.label)}"><span></span></button>`).join('') : '';
  box.innerHTML = `
  <button type="button" class="st-ghost st-jump" data-st="rehab-jump">Go to today's rehab plan</button>
  <div class="st-rehab-hero${leg ? '' : ' st-noimg'}" data-st="rehab-hero">
    ${leg ? `<div class="st-leg"><img class="st-hero-img${mirror}" src="${IMG.leg}" alt="" decoding="async"><span class="st-tag">Illustration, not your leg</span>${pins}</div>` : ''}
    <div class="st-hero-copy">
      <h2 class="st-title" data-st="rehab-title">${esc(w.title)}</h2>
      <p class="st-sub">${w.week ? `Week ${w.week} · ` : ''}${w.phases ? `Phase ${w.phase} of ${w.phases}: ${esc(w.phaseName)}` : ''}</p>
      ${pr.pct != null ? `<p class="st-eyebrow">Plan completed</p><p class="st-value" data-st="plan-pct">${pr.pct}<span class="st-unit">%</span></p>
        <div class="st-bar" role="img" aria-label="${pr.pct}% of the planned sessions done"><i style="width:${pr.pct}%"></i></div>` : ''}
      ${R.knee ? '<button type="button" class="st-ghost" data-st="knee-motion" aria-expanded="false">Knee motion</button>' : ''}
    </div>
  </div>
  ${R.knee ? '<div data-st="knee-host" hidden></div>' : ''}
  <button type="button" class="st-row st-log" data-st="log-symptom"><span><b>Log symptoms</b><br><span class="st-note">${esc(w.title)} · ${last ? 'last ' + esc(ago(last.at, ctx.now)) : 'none logged yet'}</span></span><span aria-hidden="true">↗</span></button>
  <div data-st="symptom-form" hidden></div>
  <div class="st-grid st-tiles">
    <div class="st-card"><p class="st-eyebrow">Reported pain</p>${pain ? `<p class="st-value">${pain.v}<span class="st-unit">/10</span></p><p class="st-note">${esc(pain.src)} · ${esc(fmtAt(pain.at))}</p>` : '<p class="st-note">Not logged yet</p>'}</div>
    ${R.knee ? `<div class="st-card" data-st="knee-tile"><p class="st-eyebrow">Knee flexion</p>${knee ? `<p class="st-value">${knee.value}<span class="st-unit">°</span></p><p class="st-note" data-st="knee-source">${esc(knee.source)} · ${esc(fmtAt(knee.at))}</p>` : '<p class="st-note">Not measured. No angle is shown without a measurement.</p>'}</div>` : ''}
    <div class="st-card"><p class="st-eyebrow">Soreness</p>${last ? `<p class="st-value">${last.soreness}<span class="st-unit">/10</span></p><p class="st-note">Symptom log · ${esc(fmtAt(last.at))}</p>` : '<p class="st-note">Not logged yet</p>'}</div>
    <div class="st-card" data-st="sessions"><p class="st-eyebrow">Sessions done</p><p class="st-value">${pr.done}${pr.total ? `<span class="st-unit">/${pr.total}</span>` : ''}</p>
      <p class="st-note">${pr.total ? `${pr.done} of ${pr.total} planned at ${pr.perWeek} a week. Counts check-in days only, not healing.` : 'Your plan has no fixed length, so only the count is shown.'}</p></div>
  </div>
  <section class="st-card" data-st="my-movement"><h3 class="st-h3">My movement</h3>${movementHTML(p, R)}</section>
  ${sy.length ? `<section class="st-card" data-st="symptom-list"><h3 class="st-h3">Your symptom notes</h3><ul class="st-list">${sy.slice(-5).map((s, k) => { const i = sy.length - Math.min(5, sy.length) + k; return `<li><span>${esc(D.rehabWhere({ injured: s.side }, cond).side || '')} · ${esc(s.label)} · pain ${s.pain}/10 · soreness ${s.soreness}/10 · ${esc(s.context)} · ${esc(fmtAt(s.at))}${s.edited ? ' · corrected' : ''}</span><button type="button" class="st-chip" data-fix="${i}">Correct</button></li>`; }).reverse().join('')}</ul></section>` : ''}
  <p class="st-note">This page shows your plan; it cannot move you to the next phase. Phase changes happen on the plan below, by its own rules.</p>`;
  wire(box, ctx);
  const $ = s => box.querySelector(s);
  $('[data-st=log-symptom]').onclick = () => openForm({});
  $('[data-st=rehab-jump]').onclick = () => rehabJump(box, ctx);
  box.querySelectorAll('[data-spot]').forEach(b => { b.onclick = () => openForm({ spot: b.dataset.spot }); });
  box.querySelectorAll('[data-fix]').forEach(b => { b.onclick = () => { const i = +b.dataset.fix, s = sy[i]; openForm({ ...s, fix: i }); }; });
  box.querySelectorAll('[data-retake]').forEach(b => { b.onclick = () => { ctx.tab('gait'); ctx.doc.querySelector('[data-test=sls]')?.click(); }; });
  if (R.knee) $('[data-st=knee-motion]').onclick = e => {
    const host = $('[data-st=knee-host]'), open = host.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(open)); host.hidden = !open;
    if (!open) { const pl = players.find(x => x.element.dataset.st4d === 'knee'); if (pl) { pl.dispose(); players.splice(players.indexOf(pl), 1); } return; }
    host.innerHTML = '<h3 class="st-h3">Knee motion</h3><p class="st-note">An illustration of a knee bending and straightening. It is not your knee and not a measurement; your own recordings are under My movement.</p>';
    addPlayer(host, { subject: 'knee', label: `Illustrative ${w.side ? w.side.toLowerCase() + ' ' : ''}knee bending from nearly straight to about 76° and back. Drag to turn it.`,
      text: 'A leg seen from the side. The knee starts nearly straight (about 12°), bends to about 76° and straightens again, once every 2.4 seconds. The hamstring muscles at the back of the thigh are lit. This is an illustration, not your knee.',
      still: { src: IMG.leg, alt: 'Illustration of the back of a thigh with the hamstring muscles lit. Not your leg.' },
      caption: t => `Knee bend shown: about ${Math.round(D.illustrativeBend(t))}° (illustrative)`, credit: CREDIT, home: { yaw: -90, pitch: 4, zoom: 1 }, aspect: 1.05,
      adapter: kneeAdapter({ side: p.injured === 'L' ? 'L' : 'R', bend: D.illustrativeBend }) });
  };
  if (ui.rehabForm) openForm(ui.rehabForm);

  function openForm(pre) {
    ui.rehabForm = { ...pre, plan: planKey }; const f = $('[data-st=symptom-form]'); f.hidden = false;
    const v = { side: pre.side || (p.injured === 'L' || p.injured === 'R' ? p.injured : null), spot: pre.spot ?? null, pain: pre.pain ?? null, soreness: pre.soreness ?? null, context: pre.context ?? null, time: pre.time ?? null };
    const chips = (name, opts, sel) => opts.map(o => `<button type="button" class="st-chip" data-f="${name}" data-v="${esc(o.v)}" aria-pressed="${String(String(sel) === String(o.v))}">${esc(o.l)}</button>`).join('');
    const nums = Array.from({ length: 11 }, (_, i) => ({ v: i, l: String(i) }));
    const draw = (review = false) => {
      const ok = D.symptomEntry(v, cond, ctx.now);
      f.innerHTML = `<div class="st-card st-form" role="group" aria-label="Log a symptom">
        <p class="st-note">A note of what you feel, not a medical finding. It does not change your plan.</p>
        ${review && ok.ok ? `<p data-st="review"><b>Check before saving:</b> ${esc(v.side === 'L' ? 'Left' : 'Right')} · ${esc(D.symptomSpots(cond).find(s => s.id === v.spot)?.label)} · pain ${v.pain}/10 · soreness ${v.soreness}/10 · ${esc(v.context)} · ${esc(v.time)}</p>
          ${v.pain > (p.painLimit ?? cond.painLimit ?? 3) ? `<p class="st-warn" role="alert">This is above your plan's pain limit of ${p.painLimit ?? cond.painLimit}/10. Ease off today and use today's check-in on the plan below, which decides what changes. If the pain is severe, came on suddenly, or you can't put weight on the leg, get help now.</p><button type="button" class="st-ghost" data-stgo="help">Help now</button>` : ''}
          <div class="st-actions"><button type="button" class="st-cta" data-act="save">Save</button><button type="button" class="st-ghost" data-act="change">Change</button></div>` : `
        <fieldset><legend>Side</legend>${chips('side', [{ v: 'L', l: 'Left' }, { v: 'R', l: 'Right' }], v.side)}</fieldset>
        <fieldset><legend>Where</legend>${chips('spot', D.symptomSpots(cond).map(s => ({ v: s.id, l: s.label })), v.spot)}</fieldset>
        <fieldset><legend>Pain now (0 none – 10 worst)</legend>${chips('pain', nums, v.pain)}</fieldset>
        <fieldset><legend>Soreness (0 – 10)</legend>${chips('soreness', nums, v.soreness)}</fieldset>
        <fieldset><legend>When do you feel it?</legend>${chips('context', D.SYMPTOM_CONTEXT.map(x => ({ v: x, l: x })), v.context)}</fieldset>
        <fieldset><legend>Time</legend>${chips('time', D.SYMPTOM_TIME.map(x => ({ v: x, l: x })), v.time)}</fieldset>
        ${ok.ok ? '' : `<p class="st-note" data-st="missing">${esc(ok.why)}</p>`}
        <div class="st-actions"><button type="button" class="st-cta" data-act="review"${ok.ok ? '' : ' disabled'}>Review</button><button type="button" class="st-ghost" data-act="cancel">Cancel</button></div>`}
      </div>`;
      wire(f, ctx);
      f.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { const k = b.dataset.f, x = b.dataset.v; v[k] = ['pain', 'soreness'].includes(k) ? +x : x; draw(); f.querySelector(`[data-f="${k}"][data-v="${CSS.escape(x)}"]`)?.focus(); }; });
      f.querySelector('[data-act=review]') && (f.querySelector('[data-act=review]').onclick = () => draw(true));
      f.querySelector('[data-act=change]') && (f.querySelector('[data-act=change]').onclick = () => draw(false));
      f.querySelector('[data-act=cancel]') && (f.querySelector('[data-act=cancel]').onclick = () => { ui.rehabForm = null; f.hidden = true; f.innerHTML = ''; });
      f.querySelector('[data-act=save]') && (f.querySelector('[data-act=save]').onclick = () => {
        const label = D.symptomSpots(cond).find(s => s.id === v.spot)?.label;
        if (pre.fix != null) { const r = D.correctSymptom(p.symptoms, pre.fix, { ...v, spotLabel: label }, cond, ctx.now); if (!r.ok) return; p.symptoms = r.list; }
        else { const r = D.symptomEntry({ ...v, spotLabel: label }, cond, ctx.now); if (!r.ok) return; (p.symptoms ||= []).push(r.entry); }
        ctx.persist(); ui.rehabForm = null; ctx.toast?.('Saved to your symptom notes.'); again();
      });
    };
    draw(); f.scrollIntoView?.({ block: 'nearest' });
  }
}
function movementHTML(p, R) {
  if (!R.leg) return `<p class="st-note">Movement recordings on this page are single-leg squat tests, which are for leg plans. Your ${esc(R.area.toLowerCase())} checks are in your plan below.</p>`;
  const kt = [...(p.kneeTests || [])].sort((a, b) => b.at - a.at).slice(0, 3);
  const rows = kt.map(t => {
    const poor = Number.isFinite(t.quality) && t.quality < QUALITY_FLOOR, none = t.L == null && t.R == null;
    return `<li><span>Single-leg squat · ${esc(fmtAt(t.at))} · ${poor || none ? 'No angle: the recording was not clear enough' : `knee drift L ${t.L ?? '–'}° · R ${t.R ?? '–'}° (phone estimate)`}</span>${poor || none ? '<button type="button" class="st-chip" data-retake>Retake</button>' : ''}</li>`;
  });
  return `${rows.length ? `<ul class="st-list">${rows.join('')}</ul>` : '<p class="st-note">No recordings yet. Your tests from the Tests tab appear here with their date.</p>'}
    <p class="st-note">Video replay with a synced angle is not available on this phone yet: recordings keep only their result, so no angle is drawn over a video.</p>`;
}

/* ======================= Brain (§08) ======================= */
const BRAIN_PINS = [{ id: 'front', label: 'Frontal lobe', x: 80, y: 36 }, { id: 'temporal', label: 'Temporal lobe', x: 60, y: 60 }, { id: 'cereb', label: 'Cerebellum', x: 24, y: 70 }];
// The page is drawn for one day. At midnight, and when the app is opened again on another day, it is drawn afresh.
let dayTimer = null, dayDraw = null;
function watchDay(box, day, again) {
  clearTimeout(dayTimer);
  const next = new Date(); next.setHours(24, 0, 0, 250);
  dayDraw = () => { if (!box.isConnected || current !== 'brain' || !box.parentElement?.classList.contains('on') || localDay(Date.now()) === day) return; ui.brainDay = null; again(); };
  dayTimer = setTimeout(() => dayDraw?.(), next - Date.now());
}
globalThis.document?.addEventListener?.('visibilitychange', () => { if (!document.hidden) dayDraw?.(); });
function brainPage(box, ctx, again) {
  clearPlayers(box);
  const S = ctx.S, today = localDay(ctx.now), week = D.brainWeek(S, { now: ctx.now }), t = week[6];
  const sel = ui.brainDay && week.find(d => d.day === ui.brainDay) ? week.find(d => d.day === ui.brainDay) : t;
  const past = sel.day !== today, lastSleep = D.sleepTile(week, { now: ctx.now, day: past ? sel.day : null });
  watchDay(box, today, again);
  const mood = todayEntry(S.moodLog, ctx.now), who = ctx.live?.();
  box.innerHTML = `
  <div class="st-brain-hero" data-st="brain-hero"><img class="st-hero-img" src="${IMG.brain}" alt="Side view illustration of a human brain. Not your brain and not a scan." decoding="async"><span class="st-tag">Illustration, not a scan</span>
    ${BRAIN_PINS.map(b => `<span class="st-pin st-pin-label" style="left:${b.x}%;top:${b.y}%"><span></span><em>${b.label}</em></span>`).join('')}</div>
  <div class="st-focus" data-st="focus">
    <p class="st-eyebrow">${sel.day === today ? "Today's focus" : `Focus on ${esc(fmtDay(sel.day))}`}</p>
    ${sel.focus != null ? `<p class="st-value st-big">${sel.focus}<span class="st-unit">/10</span></p><p class="st-note" data-st="focus-said">You rated focus ${sel.focus}</p>` : `<p class="st-note" data-st="focus-said">${sel.day === today ? 'Not rated today' : 'Not rated that day'}</p>`}
    <button type="button" class="st-linkish" data-st="view-week" aria-expanded="${ui.brainWeek}">Self-rated · ${ui.brainWeek ? 'Hide week' : 'View week'}</button>
    ${sel.day !== today ? '<button type="button" class="st-ghost" data-st="back-today">Back to today</button>' : ''}
  </div>
  <div data-st="week" ${ui.brainWeek ? '' : 'hidden'}>${weekHTML(week, sel.day)}</div>
  ${sel.day === today ? `<div class="st-card" data-st="rate"><p class="st-eyebrow">Rate today's focus</p><div class="st-chips">${Array.from({ length: 11 }, (_, i) => `<button type="button" class="st-chip" data-focus="${i}" aria-pressed="${t.focus === i}">${i}</button>`).join('')}</div><p class="st-note">Your own rating. It never changes the drawing above and is never turned into a score.</p></div>` : ''}
  <div class="st-grid st-tiles">
    <div class="st-card" data-st="sleep"><p class="st-eyebrow" data-st="sleep-title">${lastSleep ? lastSleep.title : 'Sleep'}</p>${lastSleep ? `<p class="st-value">${esc(D.hm(lastSleep.h))}</p><p class="st-note" data-st="sleep-src" data-src="${lastSleep.src}">${esc(lastSleep.by)} · woke ${esc(fmtDay(lastSleep.day))}${lastSleep.ago > 0 ? ` (${lastSleep.ago === 1 ? 'yesterday' : `${lastSleep.ago} days ago`})` : ''}</p>${lastSleep.also ? `<p class="st-note">${esc(lastSleep.also)}</p>` : ''}${lastSleep.ago > 0 && !past ? '<p class="st-note">No night saved since then.</p>' : ''}` : `<p class="st-note">${past ? 'No sleep saved for that night' : 'No sleep saved this week'}</p>`}</div>
    <div class="st-card" data-st="energy"><p class="st-eyebrow">Mental energy</p>${sel.energyWord ? `<p class="st-value">${esc(sel.energyWord)}</p><p class="st-note">You rated (Low, Steady or High)</p>` : '<p class="st-note">Not rated</p>'}</div>
  </div>
  <button type="button" class="st-row st-log" data-stfocus="#moodMind"><span><b>Daily check-in</b><br><span class="st-note">${mood ? 'Done today: change it below' : 'Mood and energy, under 15 seconds'}</span></span><span aria-hidden="true">↗</span></button>
  ${mood?.day ? `<button type="button" class="st-ghost st-quiet st-ask" data-askqk="checkin:${esc(mood.day)}">Ask Muhammad about today's check-in</button>` : ''}
  <button type="button" class="st-ghost" data-st="neuron" aria-expanded="false">How nerve cells signal</button>
  <div data-st="neuron-host" hidden></div>
  <p class="st-help"><button type="button" class="st-cta st-urgent" data-stgo="help">Help now</button><span class="st-note">Phone numbers and steps, no AI needed.</span></p>`;
  wire(box, ctx);
  const $ = s => box.querySelector(s);
  $('[data-st=view-week]').onclick = () => { ui.brainWeek = !ui.brainWeek; again(); };
  $('[data-st=back-today]') && ($('[data-st=back-today]').onclick = () => { ui.brainDay = null; again(); box.querySelector('[data-st=focus] button')?.focus(); });
  box.querySelectorAll('[data-day]').forEach(b => { b.onclick = () => { ui.brainDay = b.dataset.day; again(); }; });
  box.querySelectorAll('[data-focus]').forEach(b => { b.onclick = () => {
    if (ctx.live && ctx.live() !== who) return; // another account is signed in now: this page is not theirs
    const bc = (S.brainCheck ||= {}); bc.focus = D.setFocus(bc.focus || [], +b.dataset.focus, Date.now()); // the time of the tap, not of opening the page
    if (ctx.persist() === false) ctx.toast?.('That could not be saved on this phone.'); again(); box.querySelector(`[data-focus="${b.dataset.focus}"]`)?.focus(); }; });
  $('[data-st=neuron]').onclick = e => {
    const host = $('[data-st=neuron-host]'), open = host.hidden; e.currentTarget.setAttribute('aria-expanded', String(open)); host.hidden = !open;
    if (!open) { const pl = players.find(x => x.element.dataset.st4d === 'neuron'); if (pl) { pl.dispose(); players.splice(players.indexOf(pl), 1); } return; }
    host.innerHTML = '<p class="st-note">An illustration of a nerve cell passing signals along its branches. It is not a picture of you. Your ratings, sleep and stress have no effect on it.</p>';
    addPlayer(host, { subject: 'neuron', label: 'Illustrative nerve cell with signals travelling along its branches. Drag to turn it.', periodMs: 6000, aspect: 1.2,
      text: 'A nerve cell in the centre, with branches spreading out. Small points of light travel along the branches, standing for signals passing from cell to cell. Other cells sit blurred in the background. Illustrative only.',
      still: { src: IMG.brain, alt: 'Illustration of a brain. The nerve cell view could not be drawn.' }, caption: () => 'Signals shown are illustrative', home: { yaw: 0, pitch: 0, zoom: 1 },
      adapter: neuronAdapter({ periodMs: 6000 }) });
  };
}
function weekHTML(week, selDay) {
  const W = 300, H = 90, x = i => 14 + i * (W - 28) / 6, y = v => H - 12 - v * (H - 24) / 10;
  let path = '', open = false;
  week.forEach((d, i) => { if (d.focus == null) { open = false; return; } path += `${open ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.focus).toFixed(1)} `; open = true; });
  const dots = week.map((d, i) => (d.focus == null ? '' : `<circle cx="${x(i)}" cy="${y(d.focus)}" r="3.5"/>`)).join('');
  const day = k => new Date(k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' });
  return `<div class="st-card"><p class="st-eyebrow">Focus, last 7 days (you rated, 0–10)</p>
    <svg class="st-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Focus over seven days. Days without a rating are left empty."><path d="${path}" fill="none"/>${dots}</svg>
    <div class="st-week" role="list">${week.map(d => `<button type="button" role="listitem" class="st-day" data-day="${d.day}" data-state="${d.focus == null ? 'missing' : 'done'}" aria-pressed="${d.day === selDay}" aria-label="${esc(fmtDay(d.day))}: focus ${d.focus ?? 'not rated'}, energy ${d.energyWord ?? 'not rated'}, sleep ${d.sleepH != null ? D.hm(d.sleepH) : 'not saved'}"><span>${esc(day(d.day))}</span><b>${d.focus ?? '–'}</b></button>`).join('')}</div>
    <table class="st-table"><caption class="sr">Your last seven days</caption><thead><tr><th scope="col">Day</th><th scope="col">Focus /10</th><th scope="col">Energy</th><th scope="col">Sleep</th></tr></thead>
    <tbody>${week.map(d => `<tr><th scope="row">${esc(fmtDay(d.day))}</th><td>${d.focus ?? '–'}</td><td>${esc(d.energyWord ?? '–')}</td><td>${esc(d.sleepH != null ? D.hm(d.sleepH) : '–')}</td></tr>`).join('')}</tbody></table>
    <p class="st-note">Each column keeps its own unit and source. A day with no entry stays empty; nothing is combined into one grade.</p></div>`;
}

/* ======================= Bloods (§09) ======================= */
function bloodsPage(box, ctx) {
  clearPlayers(box);
  // Under 18 (js/bloods-age.js): the safety banner with its values, one line, and nothing else. No body map, no "above
  // or below the range", no share view, no way to add. The notice and the saved numbers are on the page below.
  if (bloodsMinor(ctx.S.profile)) { box.innerHTML = `${alertsHTML(ctx.S, { now: ctx.now, where: 'studio', values: true })}<div class="st-card" data-st="bloods-minor"><p class="st-note">${esc(MINOR_SHORT)}</p></div>`; return wire(box, ctx); }
  const S = ctx.S, body = D.bloodBody(S.longevity?.bloods || [], { now: ctx.now, sex: S.profile?.sex });
  if (!body.total) {
    box.innerHTML = `${alertsHTML(S, { now: ctx.now, where: 'studio', values: false })}<div class="st-card st-empty" data-st="bloods-empty"><p class="st-note">No blood results saved yet. Add a lab report or type the results in; nothing is read until you confirm each one.</p>
      <button type="button" class="st-cta" data-stfocus="#lgBloods">Add blood results</button></div>
      ${body.unreadable.length ? unreadableHTML(body.unreadable) : ''}`;
    return wire(box, ctx);
  }
  const reg = ui.bloodRegion && (ui.bloodRegion === 'lungs' ? { id: 'lungs' } : body.regions.find(r => r.id === ui.bloodRegion));
  box.innerHTML = `${alertsHTML(S, { now: ctx.now, where: 'studio', values: !ui.share })}
  <div class="st-body" data-st="body"><div class="st-body-in"><img class="st-hero-img" src="${IMG.body}" alt="" decoding="async"><span class="st-tag">Illustrative anatomy</span>
    ${calloutsHTML(body.callouts)}</div></div>
  <div class="st-actions"><button type="button" class="st-ghost" data-st="share" aria-pressed="${ui.share}">${ui.share ? 'Show my values' : 'Share view (no values)'}</button><button type="button" class="st-ghost" data-stfocus="#lgBloods">Add or edit results</button></div>
  <div class="st-areas" data-st="areas" role="group" aria-label="Areas with saved results">${body.regions.map(r => `<button type="button" class="st-chip" data-region="${r.id}" aria-pressed="${ui.bloodRegion === r.id}">${esc(r.short || r.label)} <span class="st-note">${r.count}</span></button>`).join('')}</div>
  <div data-st="region">${reg ? regionHTML(reg, ctx) : '<p class="st-note">Tap an area to see the saved results behind it, or use the full list below.</p>'}</div>
  <section class="st-card" data-st="all-results"><h3 class="st-h3">All saved results</h3>${ui.share ? D.shareHTML(S, { now: ctx.now }) : body.regions.map(r => `<h4 class="st-h4">${esc(r.label)}</h4><ul class="st-list">${D.regionAt(r, '9999-12-31').map(rowHTML).join('')}</ul>`).join('')}
    ${!ui.share && body.unreadable.length ? unreadableHTML(body.unreadable) : ''}
    <p class="st-note">${body.lungsAssessed ? '' : 'Lung function not assessed: no lung test is saved. '}Results describe the test, not how an organ works.</p></section>
  ${ui.share ? '' : vo2HTML(S)}`;
  wire(box, ctx);
  box.querySelectorAll('[data-region]').forEach(b => { b.onclick = () => { ui.bloodRegion = ui.bloodRegion === b.dataset.region ? null : b.dataset.region; ui.bloodDay = null; bloodsPage(box, ctx); box.querySelector('[data-st=region]')?.scrollIntoView?.({ block: 'nearest' }); }; });
  box.querySelector('[data-st=share]').onclick = () => { ui.share = !ui.share; bloodsPage(box, ctx); };
  const sc = box.querySelector('[data-st=scrub]');
  if (sc) sc.oninput = () => { ui.bloodDay = reg.days[+sc.value]; const list = box.querySelector('[data-st=region-rows]'); list.innerHTML = ui.share ? '' : D.regionAt(reg, ui.bloodDay).map(rowHTML).join(''); box.querySelector('[data-st=scrub-day]').textContent = fmtDay(ui.bloodDay); };
  const hb = box.querySelector('[data-st=heart-motion]');
  if (hb) hb.onclick = () => {
    const host = box.querySelector('[data-st=heart-host]'), open = host.hidden; hb.setAttribute('aria-expanded', String(open)); host.hidden = !open;
    if (!open) { const pl = players.find(x => x.element.dataset.st4d === 'heart'); if (pl) { pl.dispose(); players.splice(players.indexOf(pl), 1); } return; }
    host.innerHTML = '';
    addPlayer(host, { subject: 'heart', label: 'Illustrative heart beating: the upper chambers squeeze, then the lower chambers. Drag to turn it.', periodMs: 1000, aspect: 1,
      text: 'A heart seen from the front. In each cycle the two upper chambers (atria) squeeze first, then the two larger lower chambers (ventricles) squeeze and twist slightly, then everything relaxes. This is one illustrative beat, not your heart and not your pulse.',
      still: { src: IMG.heart, alt: 'Illustration of a human heart. Not your heart.' }, caption: t => (t < 0.22 ? 'Upper chambers squeeze' : t < 0.55 ? 'Lower chambers squeeze' : 'Relaxing and filling') + ' (illustrative)',
      credit: CREDIT, home: { yaw: 20, pitch: 7, zoom: 1 }, adapter: heartAdapter() });
  };
}
// Callouts sit in two columns at the edges with a thin line to their point, so labels never cover each other.
function calloutsHTML(cs) {
  const side = { L: [], R: [] }; cs.forEach(c => side[c.x < 50 ? 'L' : 'R'].push(c));
  const placed = [];
  for (const k of ['L', 'R']) { let y = 6; side[k].sort((a, b) => a.y - b.y).forEach(c => { y = Math.max(y, c.y - 6); placed.push({ ...c, side: k, ly: y }); y += 16; }); }
  const lines = placed.map(c => `<line x1="${c.side === 'L' ? 30 : 70}" y1="${c.ly + 3}" x2="${c.x}" y2="${c.y}"/><circle cx="${c.x}" cy="${c.y}" r="0.9"/>`).join('');
  return `<svg class="st-leads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>` + placed.map(c => `<button type="button" class="st-callout st-${c.side}${c.notAssessed ? ' st-muted' : ''}" style="top:${c.ly}%" data-region="${c.id}" aria-pressed="${ui.bloodRegion === c.id}"><span class="st-dot"></span><b>${esc(c.label)}</b><em>${esc(c.words)}</em></button>`).join('');
}
const qv = r => `${r.q ? esc(r.q) + ' ' : ''}${r.value ?? '–'} ${esc(r.unit)}`;
const rowHTML = r => `<li class="st-result"><span><b>${esc(r.name)}</b> <span data-st="value">${qv(r)}</span></span>
  <span class="st-note">Reference: ${esc(r.ref)}${r.where && r.where !== 'within' ? ` · ${r.where === 'above' ? 'above' : 'below'} your lab's range` : ''} · ${esc(fmtDay(r.date))}${r.stale ? ' · older than a year' : ''}</span>
  <span class="st-note">${esc(r.confirmed)} · ${esc(r.clinician)} · ${esc(r.source)}</span>
  ${r.id && r.at != null ? `<button type="button" class="st-ghost st-quiet st-ask" data-askqk="result:${esc(r.resultId || `${r.id}@${r.at}`)}">Ask Muhammad about this result</button>` : ''}</li>`; // 20 Dec 2026 (area gaps): reference only (js/askqk.js); QK asks permission first
const unreadableHTML = rows => `<h4 class="st-h4">Needs checking</h4><ul class="st-list" data-st="unreadable">${rows.map(r => `<li><b>${esc(r.name)}</b><span class="st-note">${esc(r.why)}</span></li>`).join('')}</ul>`;
function regionHTML(reg, ctx) {
  if (reg.id === 'lungs') return `<div class="st-card" data-st="lungs"><h3 class="st-h3">Lungs</h3><p>Lung function not assessed.</p><p class="st-note">No lung test (such as spirometry) is saved. Blood results do not measure the lungs.</p></div>`;
  const i = Math.max(0, ui.bloodDay ? reg.days.indexOf(ui.bloodDay) : reg.days.length - 1), day = reg.days[i];
  return `<div class="st-card" data-st="region-card"><h3 class="st-h3">${esc(reg.label)}</h3><p class="st-note">${esc(reg.about)}</p>
    ${reg.days.length > 1 ? `<label class="st-scrub"><span>Results as of <b data-st="scrub-day">${esc(fmtDay(day))}</b></span><input type="range" data-st="scrub" min="0" max="${reg.days.length - 1}" step="1" value="${i}" aria-label="Report date"></label>` : `<p class="st-note">Results from ${esc(fmtDay(day))}</p>`}
    <ul class="st-list" data-st="region-rows">${ui.share ? '' : D.regionAt(reg, day).map(rowHTML).join('')}</ul>
    ${historyHTML(reg, ctx)}
    ${reg.id === 'heart' ? '<button type="button" class="st-ghost" data-st="heart-motion" aria-expanded="false">See an illustrative heartbeat</button><div data-st="heart-host" hidden></div>' : ''}</div>`;
}
// History behind an area (22 Dec 2026, one-phone brief §5): each test's dated values with where each came from, the
// plain direction of the last change, and what was logged in the four weeks before the latest sample. Side by side
// only: no cause is claimed, no organ is rated, nothing is forecast. In Share view: dates and names, no values.
const DIR_WORD = { up: 'higher than the time before', down: 'lower than the time before', 'no change': 'the same as the time before', 'not comparable': 'not comparable with the time before (different unit, or printed as "<" or ">")' };
function historyHTML(reg, ctx) {
  const hist = D.regionHistory(reg, bloodRecords(ctx.S)); if (!hist.length) return '';
  const pt = r => `<li><span><b>${esc(fmtDay(r.date))}</b>${ui.share ? '' : ` <span data-st="value">${r.q ? esc(r.q) + ' ' : ''}${r.value} ${esc(r.units.shown)}</span>`}</span><span class="st-note">${esc(r.source.text)} · ${esc(r.verification.text)}${r.corrections.length ? ` · corrected ${r.corrections.length} time${r.corrections.length === 1 ? '' : 's'}` : ''}</span>${!ui.share && r.source.printed ? `<span class="st-note" data-st="printed">Printed on your report${r.source.page != null ? `, page ${r.source.page}` : ''}: <span class="bi-snip">${esc(r.source.printed)}</span>${r.source.column ? ` (${esc(r.source.column)} column)` : ''}</span>` : ''}</li>`;
  const act = D.activityBefore(ctx.S, reg.days[reg.days.length - 1]);
  const actLine = !act ? '' : act.any ? `In the four weeks before your latest sample (${esc(fmtDay(act.from))} to ${esc(fmtDay(act.to))}) you logged workouts on ${act.workouts} day${act.workouts === 1 ? '' : 's'}${act.cardio ? `, ${act.cardio} with cardio` : ''}${act.minutes != null ? `, ${act.minutes} minutes timed` : ''}, and ${act.checkins} full check-in${act.checkins === 1 ? '' : 's'}.` : `Nothing was logged in the app in the four weeks before your latest sample (${esc(fmtDay(act.from))} to ${esc(fmtDay(act.to))}). That means not recorded here, not that you did nothing.`;
  return `<div data-st="region-history"><h4 class="st-h4">History</h4>
    ${hist.map(h => `<div class="st-hist" data-hist="${esc(h.id)}"><p><b>${esc(h.name)}</b> <span class="st-note">${h.points.length} result${h.points.length === 1 ? '' : 's'}${h.direction && !ui.share ? ` · latest is ${esc(DIR_WORD[h.direction])}` : h.points.length === 1 ? ' · one result so far, so no direction yet' : ''}</span></p><ol class="st-list st-points">${h.points.slice().reverse().map(pt).join('')}</ol></div>`).join('')}
    <h4 class="st-h4">Logged around that time</h4><p class="st-note" data-st="region-activity">${actLine}</p>
    <p class="st-note" data-st="region-caution">Shown side by side so you and your doctor can look at them together. The app does not say that one caused the other, and it does not rate or predict how an organ is doing.</p></div>`;
}
function vo2HTML(S) {
  const v = D.vo2Sources(S); if (!v.watch && !v.clinic) return '';
  const one = (x, w) => (x ? `<li><b>${esc(x.source)}</b> <span>${Math.round(x.v * 10) / 10} mL/kg/min</span><span class="st-note">${esc(fmtAt(x.at))}</span></li>` : `<li><b>${w}</b><span class="st-note">None saved</span></li>`);
  return `<section class="st-card" data-st="vo2"><h3 class="st-h3">Aerobic fitness (VO₂ max)</h3><ul class="st-list">${one(v.watch, 'Watch estimate')}${one(v.clinic, 'Clinic test')}</ul><p class="st-note">A watch estimate and a clinic test are separate observations and are never combined.</p></section>`;
}

/* ======================= My Health (§09 "My check-up" first) ======================= */
function longevityPage(box, ctx) {
  const S = ctx.S, now = ctx.now, bl = D.bloodBody(S.longevity?.bloods || [], { now, sex: S.profile?.sex });
  const lastBlood = bl.regions.flatMap(r => r.rows).sort((a, b) => b.at - a.at)[0];
  const vit = [...(S.vitals || [])].filter(v => Number.isFinite(v?.at)).sort((a, b) => b.at - a.at)[0];
  const fa = visibleTests(S, now).at(-1), faText = S.prefs?.hideFitnessAge ? 'Hidden' : fa ? `Last check ${esc(fmtAt(fa.at))}` : privateCheckOnly(S, now) ? 'Kept private in Longevity' : 'No check yet';
  const row = (go, name, val, src) => `<button type="button" class="st-row" data-stgo="${go}"><span><b>${name}</b><br><span class="st-note">${val}</span></span><span class="st-src">${src}</span></button>`;
  box.innerHTML = `${alertsHTML(S, { now, where: 'studio', values: false })}<section class="st-card st-checkup" data-st="checkup"><p class="st-eyebrow">My check-up</p>
    ${row('bloods', 'Blood results', lastBlood ? `Last report ${esc(fmtDay(lastBlood.date))} · ${bl.total} result${bl.total === 1 ? '' : 's'}` : 'None saved', 'Lab or clinic')}
    ${row('vitals', 'Body check', vit ? `Last checked ${esc(ago(vit.at, now))}. Not live.` : 'Not checked yet', vit?.kind === 'pvt' ? 'Screen taps' : 'Phone camera')}
    ${row('fitage', 'Aerobic fitness', faText, 'Your test')}
    ${row('family', 'Family history', 'Open to see or change', 'You told us')}
    <p class="st-note">Dated records only. Each says where it came from; a missing one stays missing.</p></section>`;
  wire(box, ctx);
  // "My check-up" first: above the Studio links the shell adds after the heading.
  const links = ctx.doc.getElementById('stHealthLinks'); if (links && box.previousElementSibling === links) links.before(box);
}

/* ======================= The other screens: one summary card over the classic page ======================= */
// 20 Dec 2026 (area gaps): thirteen of these screens now have a Studio card of their own (hero, one action, empty state,
// the §10 boundary) from js/studio-gaps-data.js. Brain check keeps its summary line.
const SUMMARY = {
  braincheck: S => ({ lines: [lastOf((S.brainCheck?.mood || []).map(m => m.at), 'Last mood questions'), lastOf((S.brainCheck?.speed || []).map(m => m.at), 'Last speed task')], note: 'A task you leave part-way is not saved and stays unfinished. Results describe this check only; they are not a medical finding.', act: ['Start a check', '#bcCheck'] }),
};
function lastOf(ats, label) { const a = ats.filter(Number.isFinite); return a.length ? `${label}: ${fmtAt(Math.max(...a))}` : `${label}: none yet`; }
const PAGES = {
  rehab: rehabPage, brain: brainPage, bloods: bloodsPage, longevity: longevityPage,
  summary(box, ctx) {
    const c = G.routeCard(ctx.id, ctx.S, ctx.now);
    if (c) {
      const act = c.act ? `<button type="button" class="st-cta" data-st="gap-act" data-stfocus="${esc(c.act.sel)}"${c.act.click ? ` data-stclick="${esc(c.act.click === true ? c.act.sel : c.act.click)}"` : ''}>${esc(c.act.label)}</button>` : '';
      box.innerHTML = `<section class="st-card st-summary st-gap" data-st="gap-hero" data-empty="${c.empty ? 'true' : 'false'}"${c.unmatched ? ' data-unmatched="true"' : ''}>
        <p class="st-eyebrow">${esc(c.eyebrow)}</p><h2 class="st-gap-title" data-st="gap-title">${esc(c.title)}</h2>
        ${c.lines.map(l => `<p class="st-sub">${esc(l)}</p>`).join('')}${c.warn ? `<p class="st-warn" data-st="gap-warn">${esc(c.warn)}</p>` : ''}${act}<p class="st-note" data-st="gap-note">${esc(c.note)}</p></section>`;
      wire(box, ctx); return;
    }
    const f = SUMMARY[ctx.id]; if (!f) { box.innerHTML = ''; return; }
    const s = f(ctx.S, ctx.now), sel = s.act && (s.act[1].split(',').map(x => x.trim()).find(x => ctx.doc.querySelector(x)) || s.act[1].split(',')[0]);
    box.innerHTML = `<div class="st-card st-summary" data-st="summary">${s.lines.filter(Boolean).map(l => `<p class="st-sub">${l}</p>`).join('')}
      ${s.act ? `<button type="button" class="st-cta" data-stfocus="${esc(sel)}">${esc(s.act[0])}</button>` : ''}<p class="st-note">${esc(s.note)}</p></div>`;
    wire(box, ctx);
  },
};
