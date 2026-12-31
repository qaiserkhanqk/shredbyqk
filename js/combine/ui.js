// Athlete Combine screen: sport and position (from athletes.js) → tests → profile and #1 limiter →
// one-phone movement checks → the athlete programme, with the limiter and fixes at the top of each day.
// Camera capture stays in app.js (startLive / finishTest); this module renders and stores results.
import { testOpen } from '../ux-fold.js';
import * as athletes from '../athletes.js';
import { QUALITIES, TESTS, testsFor, profile, valueOf, bandName, programFocus, SELF_Q, SELF_A } from './combine.js';
import { analyseHops, analyseFlyingSprint, analyseShuttle, analyseNordic, peakPowerSayers } from './tests.js';
import { SCREENS, ANALYSE, screensFor, topFixes } from './screens.js';
import { bodyReport, bodyDraft, bodyKeyNumbers, bodyReportHTML, gymLab, crossCheck, CAPACITIES } from './bodyreport.js';
import { analyseJumps } from '../jump.js';
import { addJump, mergeJumps } from '../jumps.js';
import { testAverage } from '../jump-avg.js';
import { LAB_KINDS, kindById, importLab, manualLab, unitFor } from './plates.js';
import { HOW_IT_WORKS, filmTips, jumpCheck, nextStep, applyOffer, removeExtra } from './flow.js';
import { isStudio } from '../studio-shell.js';
import { groupTrials, confidenceWord, logTrial } from '../trials.js';
import { historyExtra, ANGLE_LINE } from '../perflab-history.js'; // 22 Dec 2026 (five-star, Performance Lab): both legs and the camera's limits kept with each history row
import { mountPerfHistory, entryHTML as resultsEntryHTML, historyReportHTML } from '../perflab-history-ui.js'; // "My results": history, personal bests, export
import { teaching } from '../ownerpreview.js';
import { DJ_NAME, DJ_VIEWS, DJ_TEXT, DJ_HOW, DJ_INTRO, MEASURES, viewOfMode, dropJumpGate, gateRefusal, analyseDropJump, analyseSquat, addEntry, summary } from './dropjump.js';

let H; // host from app.js: { $, esc, S, persist, say, toast, startTest(mode, source, file, opts), openProgram(id), lib }
const TEST_MODES = ['cmj', 'hops', 'slHop', 'fly10', 's505', 'nordic'];
const DJ_MODES = Object.values(DJ_VIEWS).map(v => v.mode); // the optional single-leg landing screen (dropjump.js)
export const COMBINE_MODES = [...TEST_MODES.map(m => 'c_' + m), ...Object.keys(SCREENS).map(id => 'c_chk_' + id), ...DJ_MODES];
export const isCombineMode = m => COMBINE_MODES.includes(m);
const legName = s => (s === 'R' ? 'right' : s === 'L' ? 'left' : '');
export const combineModeName = (m, opts = {}) => DJ_MODES.includes(m) ? `${DJ_NAME} · ${DJ_VIEWS[viewOfMode(m)].name.toLowerCase()}${legName(opts.side) ? ' · ' + legName(opts.side) : ''}` : m.startsWith('c_chk_') ? SCREENS[m.slice(6)].name : TESTS[m.slice(2)].name + (m === 'c_slHop' ? (opts.side === 'R' ? ' · right' : ' · left') : '');
export const combineMinFps = m => DJ_MODES.includes(m) ? DJ_VIEWS[viewOfMode(m)].minFps : m.startsWith('c_chk_') ? SCREENS[m.slice(6)].minFps : m === 'c_nordic' ? 25 : 50;
/** Which way the athlete faces the phone for a test (null = either), how long it records, and what the voice says first. */
export const combineView = m => m === 'c_slHop' ? null : m === 'c_dj_front' || m === 'c_dj_sls' ? 'front' : m.startsWith('c_chk_') ? (SCREENS[m.slice(6)]?.view || 'side') : 'side';
export const combineSecs = m => DJ_MODES.includes(m) ? DJ_VIEWS[viewOfMode(m)].secs : m === 'c_cmj' || m === 'c_slHop' || m === 'c_nordic' ? 15 : 12;
export const combineIntro = (m, opts = {}) => DJ_INTRO[m]?.(opts?.side) || null;
// Sprints, deliveries and punches cross the frame, so a partly visible body is expected there.
/** Share of a check's frame rate below which its faults aren't flagged (our judgement: 3/4 keeps 60 fps uploads for the
 *  checks that ask 60, and refuses phone-speed 30 fps video). */
export const FPS_SHARE = 0.75;
/** The reason a movement check refuses a video filmed too slowly for it, or null when the frame rate will do. */
export function checkFpsRefusal(id, fps) {
  const need = SCREENS[id]?.minFps;
  if (!need || !fps || fps >= need * FPS_SHARE) return null;
  return `This video is ${Math.round(fps)} frames a second. ${SCREENS[id].name} needs slow motion (${need} or more) to see the movement properly. Film it with Record in the Shred app, which switches to slow motion by itself, or upload a slow-motion video.`;
}
export const combineMoving = m => ['c_fly10', 'c_s505', 'c_chk_bowlSide', 'c_chk_sprint', 'c_chk_punch', 'c_chk_lunge', 'c_chk_kick', 'c_chk_mmaKick', 'c_chk_splitStep'].includes(m);
/** Cone taps a test needs on the video before timing starts. */
export const gatesFor = m => m === 'c_fly10' ? ['Tap the FIRST cone', 'Now tap the SECOND cone (10 m further)'] : m === 'c_s505' ? ['Tap the 5-metre cone line'] : [];

const C = () => H.S.combine;
/** One line on the test screens: which camera and mode give a precise timing (iPhone 12: back camera 60 fps or 240 fps
 *  slo-mo; front camera 30 fps, or 120 fps slo-mo). */
export const CAMERA_TIP = 'In the iPhone app, Record films in slow-motion by itself and uploads keep their real speed. In a browser: the back camera at 60 fps, or slow-motion; the front camera (30 fps) works but is less precise.';
// Lab import in progress: the kind picked, and a file waiting for "which athlete is you?".
const lab = { kind: 'cmj', text: null, names: [], device: '' };
const e = s => H?.esc ? H.esc(s ?? '') : String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export function initCombine(host) {
  H = host;
  // Sex from her own sign-up answer, never a silent "Male" (flow review 2026-12-06 #7); age and weight from the profile.
  const pr = H.S.profile || {}, sexGuess = pr.gender === 'woman' || pr.sex === 'female' ? 'f' : pr.gender === 'man' ? 'm' : null;
  H.S.combine ||= { sport: H.S.athlete?.sport || null, role: H.S.athlete?.role || null, sex: sexGuess, age: +pr.age || '', massKg: +pr.weightKg || '', ready: false, results: {}, history: {}, checks: {} };
  if (!H.S.combine.ready) { const c0 = H.S.combine; if (c0.age === '' && +pr.age) c0.age = +pr.age; if (c0.massKg === '' && +pr.weightKg) c0.massKg = +pr.weightKg; }
  H.S.combine.checks ||= {};
  const root = H.$('#combineRoot');
  root.addEventListener('click', onClick);
  mountPerfHistory(H, { redraw: () => renderCombine(), print: printReport });
  H.$('#combineResult')?.addEventListener('click', onClick); // the result card's "Add to my programme" and re-test buttons
  root.addEventListener('change', ev => {
    const lf = ev.target.closest('[data-clabfile]');
    if (lf) { const f = lf.files[0]; lf.value = ''; if (f) f.text().then(t => { lab.text = t; labImport(null); }, () => renderCombine('Couldn\'t read that file.')); return; }
    // The slow-motion choice is kept: the screen is redrawn after every result, which used to put it back to
    // "normal speed" without a word, so the next slow-mo upload was read at the wrong speed (QK, 2026-12-09).
    if (ev.target.id === 'combSlow') { C().slow = +ev.target.value || 1; H.persist(); return; }
    const i = ev.target.closest('[data-cup]'); if (!i) return;
    const f = i.files[0]; i.value = ''; if (f) H.startTest(i.dataset.cup, 'file', f, { side: i.dataset.side });
  });
}

/** Programme focus for app.js (athletes.buildProgram), from the current combine and movement checks. */
// The programme only changes when the athlete says yes (comparison doc 2026-12-06 fix #15: before, a new test result
// silently rewrote their sessions). The first read keeps whatever focus the programme already had.
const focusNow = c => programFocus(c, topFixes(gymLab(labFor(c), c)));
const focusSig = f => JSON.stringify(f ? [f.limiter?.name || '', (f.fixes || []).map(x => x.title)] : null);
let focusBusy = false;
export function currentFocus() {
  const c = H?.S.combine; if (!c?.ready) return null;
  // Working out the first focus asks "is this an athlete?", which reads the active programme, which asks for the
  // focus again: an endless loop (found by tests/optimise-ui.cjs, 2026-12-12). The inner ask gets "none yet".
  if (!('focusApplied' in c)) { if (focusBusy) return null; focusBusy = true; try { c.focusApplied = focusNow(c); } finally { focusBusy = false; } H.persist(); }
  return c.focusApplied;
}
/** A changed focus waiting for the athlete's answer, or null. */
export function pendingFocus() {
  const c = H?.S.combine; if (!c?.ready) return null;
  const applied = currentFocus(), f = focusNow(c), sig = focusSig(f);
  return sig !== focusSig(applied) && sig !== c.focusDeclined ? f : null;
}
function focusHTML() {
  const f = pendingFocus(); if (!f) return '';
  const what = [f.limiter?.name, ...(f.fixes || []).map(x => x.title)].filter(Boolean);
  return `<div class="card stack" id="combFocusAsk"><span class="eyebrow">Your tests changed</span>
    <b>Update your programme?</b><p class="muted small" style="margin:0">${what.length ? `Work for ${e(what.slice(0, 3).join(', ').toLowerCase())} would open each session.` : 'Nothing extra needs to open your sessions now.'} Your current programme stays as it is unless you say yes.</p>
    <div class="btn-row"><button class="cta" type="button" data-cact="focusYes">Update my programme</button><button class="ghost" type="button" data-cact="focusNo">Keep it as it is</button></div></div>`;
}
const labFor = c => ({ ...Object.fromEntries(screensFor(c.sport, c.role).filter(id => c.checks?.[id]).map(id => [id, c.checks[id]])),
  ...(djGate(c).ok && c.dropJump?.faults?.length ? { dropJump: { faults: c.dropJump.faults } } : {}) });

/** Sign-up already gave sport, position, sex, age and weight: fill the gaps from it and skip the set-up form, straight
 *  to the tests; "Edit" on the dashboard still changes them (optimise pass 2026-12-10). Returns true if it did. */
export function autoReady(c, S) {
  if (!c || c.ready || c.editing) return false;
  const pr = S?.profile || {}, a = S?.athlete || {};
  if (!c.sport && a.sport) c.sport = a.sport;
  if (!c.role && a.role && c.sport === a.sport) c.role = a.role;
  if (!c.sex) c.sex = pr.gender === 'woman' || pr.sex === 'female' ? 'f' : pr.gender === 'man' || pr.sex === 'male' && pr.gender ? 'm' : null;
  if (!(+c.age > 0) && +pr.age) c.age = +pr.age;
  if (!(+c.massKg > 0) && +pr.weightKg) c.massKg = +pr.weightKg;
  const ok = !!athletes.roleOf(c.sport, c.role) && !!c.sex && +c.age >= 8 && +c.age <= 80 && +c.massKg > 0;
  if (ok) c.ready = true;
  return ok;
}
export function renderCombine(msg = '') {
  try { if (H.S.combine && mergeJumps(H.S)) H.persist(); } catch {}
  const c = C();
  if (autoReady(c, H.S)) H.persist();
  const djOpen = H.$('#djFold')?.open; // the optional landing screen stays open across a redraw
  H.$('#combineRoot').innerHTML = (msg ? `<div class="card"><p style="margin:0">${e(msg)}</p></div>` : '') + (isStudio() && c.ready && !c.editing ? studioCaptureHTML() : '') + howHTML() + (!c.ready || c.editing ? setupHTML(c) : dashHTML(c));
  if (djOpen) H.$('#djFold')?.setAttribute('open', '');
}

/* ---------- how it works, and what happens after a test (js/combine/flow.js, docs/combine-flow.md) ---------- */
const howHTML = () => `<details class="card" id="combHow"${testOpen() ? ' open' : ''}><summary><b>How this works</b></summary><ol class="steps" style="margin:10px 0 0">${HOW_IT_WORKS.map(x => `<li>${e(x)}</li>`).join('')}</ol></details>`;
let offerNow = null, jumpWaiting = null; // the offer on screen, and a jump held back by the plausibility check
const JUMP_TESTS = ['cmj', 'slHop', 'hops'];
const tipsHTML = (test, side) => `<ul class="issues notes">${filmTips(test, side).map(x => `<li>${e(x)}</li>`).join('')}</ul>`;
/** Result → what it means → what can be added to the programme, with the exercises and what will change. */
function nextHTML(testId) {
  const c = C(), n = nextStep(c, testId, H.lib, currentFocus()); if (!n) return '';
  offerNow = n.offer && ['limiter', 'extra'].includes(n.offer.kind) ? n.offer : null;
  const o = n.offer, sp = athletes.sportById(c.sport), phase = H.S.athlete?.sport === c.sport && H.S.athlete?.role === c.role ? H.S.athlete.phase : 'pre';
  const open = `<button class="ghost" type="button" data-cprog="ath-${c.sport}-${c.role}-${phase}">Open my programme</button>`;
  const act = !o ? '' : o.kind === 'have' ? `<p class="small" style="margin:0"><b>Already in your programme:</b> ${e(o.exNames.join(', '))}.</p><div class="btn-row">${open}</div>`
    : o.kind === 'none' ? `<p class="small" style="margin:0">A strong result: nothing to add for it. Keep doing what you're doing.</p>`
    : `<p class="small" style="margin:0"><b>Add to my programme?</b> ${e(o.exNames.join(', '))}.</p><p class="muted small" style="margin:0">${e(o.change)}</p>
      <div class="btn-row"><button class="cta" type="button" data-cact="addWork">Add to my programme</button><button class="ghost" type="button" data-cact="skipWork">Not now</button></div>`;
  return `<div class="card stack" id="combNext"><span class="eyebrow">What it means</span><p class="small" style="margin:0">${e(n.meaning)}</p>
    ${n.limiterLine ? `<p class="muted small" style="margin:0">${e(n.limiterLine)} These are patterns from one test on one day, not a diagnosis.</p>` : ''}${act}</div>`;
}
function confirmHTML(o) {
  const c = C(), sp = athletes.sportById(c.sport);
  return `<div class="card stack" id="combConfirm"><span class="eyebrow">Please confirm</span><b>Add ${e(o.exNames.join(' and '))} to your ${e(sp?.name || '')} programme?</b>
    <p class="muted small" style="margin:0">${e(o.change)}</p>
    <div class="btn-row"><button class="cta" type="button" data-cact="addWorkYes">Yes, add them</button><button class="ghost" type="button" data-cact="skipWork">Cancel</button></div></div>`;
}
const showResult = html => { const box = H.$('#combineResult'); if (!box) return; box.hidden = false; box.innerHTML = html; box.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); };

/* ---------- setup ---------- */
function setupHTML(c) {
  const sp = athletes.sportById(c.sport);
  const opt = (k, v, label, on) => `<button type="button" class="mchip ${on ? 'on' : ''}" data-cset="${k}" data-v="${e(v)}" aria-pressed="${on}">${e(label)}</button>`;
  return `<div class="card stack"><p style="margin:0"><b>Quick check: 3 tests and 3 questions, about 5 minutes.</b> Just your phone.</p></div>
    <span class="eyebrow">Your sport</span>
    <div class="chips-scroll" role="group" aria-label="Sport">${athletes.SPORTS.map(s => opt('sport', s.id, `${s.icon} ${s.name}`, c.sport === s.id)).join('')}</div>
    ${sp ? `<span class="eyebrow">Your position or style</span>
      <div class="role-list">${sp.roles.map(r => `<button type="button" class="${c.role === r.id ? 'on' : ''}" data-cset="role" data-v="${r.id}" aria-pressed="${c.role === r.id}"><b>${e(r.name)}</b><span>${e(r.desc)}</span></button>`).join('')}</div>` : ''}
    ${c.role ? `<div class="card stack">
      <div class="field"><span>Sex (sets the guide bands)</span><div class="mode-switch" role="group" aria-label="Sex">${[['m', 'Male'], ['f', 'Female']].map(([v, t]) => `<button type="button" data-cset="sex" data-v="${v}" class="${c.sex === v ? 'on' : ''}" aria-pressed="${c.sex === v}">${t}</button>`).join('')}</div></div>
      <label class="field">Age<input id="cAge" type="number" inputmode="numeric" min="8" max="80" value="${e(c.age)}" placeholder="e.g. 22"></label>
      <label class="field">Body weight (kg, for power in watts)<input id="cMass" type="number" inputmode="decimal" value="${e(c.massKg)}" placeholder="e.g. 75"></label>
      <button class="cta" type="button" data-cact="save">Start the quick check</button></div>` : ''}`;
}

/* ---------- dashboard ---------- */
function dashHTML(c) {
  const p = profile(c), sp = athletes.sportById(c.sport), r = athletes.roleOf(c.sport, c.role);
  const focus = currentFocus(), phase = H.S.athlete?.sport === c.sport && H.S.athlete?.role === c.role ? H.S.athlete.phase : 'pre';
  return `<div class="card stack">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><span class="eyebrow">${sp.icon} ${e(sp.name)}</span><h2 class="display h2" style="margin:4px 0 0">${e(r.name)}</h2></div>
      <button class="ghost" type="button" data-cact="edit">Edit</button></div>
      <div class="bar" aria-label="Combine progress"><i style="width:${Math.round(p.done / p.total * 100)}%"></i></div>
      <span class="muted small">${p.done} of ${p.total} tests done${p.done < p.total ? '. Your profile gets more complete with every test.' : '. Retest in 4–6 weeks.'}</span></div>
    ${focusHTML()}
    ${limiterHTML(p, r)}
    ${p.done || p.labDone ? profileHTML(p) : ''}
    ${resultsEntryHTML(c)}
    <p class="muted small" style="margin:0">${e(CAMERA_TIP)}</p>
    <label class="field slow-pick">Uploading a slow-motion video? <select id="combSlow" aria-label="Upload speed">
      ${[['1', 'It plays at normal speed'], ['4', 'It plays slowed down (120 fps slow-mo)'], ['8', 'It plays slowed down (240 fps slow-mo)']].map(([v, l]) => `<option value="${v}"${String(c.slow || 1) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <span class="eyebrow">${p.mode === 'quick' ? 'Your 3 tests' : 'The tests'}</span>
    <div class="stack">${p.tests.map(id => testCard(id, c)).join('')}</div>
    ${p.selfQs.length ? `<div class="card stack"><span class="eyebrow">3 quick questions</span><p class="muted small" style="margin:0">For what needs a track or cones to test. Your answers count half as much as a test, and say "self-rated".</p>
      ${p.selfQs.map(q => `<div class="fq"><span class="small"><b>${e(SELF_Q[q])}</b></span><div class="chips-wrap">${SELF_A.map(([label], i) => `<button type="button" class="mchip ${c.self?.[q] === i ? 'on' : ''}" data-cself="${q}" data-v="${i}" aria-pressed="${c.self?.[q] === i}">${e(label)}</button>`).join('')}</div></div>`).join('')}</div>` : ''}
    <button class="linkbtn" type="button" data-cact="mode">${p.mode === 'quick' ? `Want the complete picture? Do the full combine (${testsFor(c.sport).length} tests, needs cones and space)` : 'Back to the quick check (3 tests)'}</button>
    ${labHTML(c)}
    ${checksHTML(c)}
    ${dropJumpHTML(c)}
    <div class="card stack"><b>Your programme</b>
      <p class="muted small" style="margin:0">${focus ? `Your ${e(sp.name)} programme now opens every session with ${[focus.limiter && `work for your #1 limiter (${e(focus.limiter.name.toLowerCase())})`, focus.fixes.length && `movement work for ${e(focus.fixes.map(f => f.title.toLowerCase()).join(' and '))}`].filter(Boolean).join(', then ')}.` : 'Do a few tests and your programme will be rebuilt around what you need most.'}</p>
      ${(focus?.extra || []).map(x => `<div class="btn-row"><span class="small">Added by you: ${e(x.ex.map(id => H.lib[id]?.name || id).join(', '))} (${e(x.name.toLowerCase())})</span><button class="linkbtn" type="button" data-cact="rmWork" data-q="${e(x.quality)}">Remove</button></div>`).join('')}
      <button class="cta" type="button" data-cprog="ath-${c.sport}-${c.role}-${phase}">Open my programme</button>
      <button class="ghost" type="button" data-cact="share">Share my profile with QK</button>
      ${p.done ? '<button class="ghost" type="button" data-cact="report">Print or save my report (PDF)</button><button class="ghost" type="button" data-cact="bodySend">Save my whole-body report for my coach</button>' : ''}</div>
    <p class="muted small" style="margin:0">Guide bands are provisional ranges from published team-sport testing, not a population norm, and are under review by QK. Camera readings are not yet checked against lab equipment. This is a performance screen. It doesn't diagnose injuries or medical conditions.</p>`;
}

function limiterHTML(p, r) {
  if (p.youth) return `<div class="card stack"><b>Under 18: your own progress counts</b><p class="muted small" style="margin:0">Results aren't scored against adult bands. Every retest is compared with your last one, and your programme stays technique-first.</p></div>`;
  if (!p.limiter) return p.done ? '' : `<div class="card stack"><b>Do your first test</b><p class="muted small" style="margin:0">Start with the jump: it takes 30 seconds.</p></div>`;
  const q = QUALITIES[p.limiter.quality], scored = p.qualities.filter(x => x.score != null).length; // 30 Dec 2026 (user test): one or two tests cannot name the limiter of the whole profile
  return `<div class="one-thing"><span class="eyebrow" style="color:var(--warn)">${scored < p.qualities.length ? `Lowest of ${scored} tested so far` : 'Your #1 limiter'}</span><p><b>${e(q.name)}</b>: ${e(bandName(p.limiter.score).toLowerCase())} for a ${e(r.name.toLowerCase())}.</p>
    <p class="why">${e(q.why)}${p.limiter.self ? ' This comes from your own rating: the full combine can confirm it.' : ''}${focusSig(C().focusApplied) === focusSig(focusNow(C())) ? ' Its work opens every session of your programme.' : ' <button class="linkbtn" type="button" data-cact="focusYes">Add its work to my programme</button>'}${p.next.length ? ` Next: ${p.next.map(n => e(QUALITIES[n.quality].short)).join(', ')}.` : ''}</p></div>`;
}

function profileHTML(p) {
  const rows = p.qualities.filter(q => q.value != null).sort((a, b) => b.weight - a.weight);
  return `<div class="card stack"><span class="eyebrow">Your profile · weighted for your position</span>
    ${rows.map(q => `<div><div style="display:flex;justify-content:space-between;gap:8px"><span>${e(QUALITIES[q.quality].short)}${q.weight >= 3 ? ' <span class="pill cam">key</span>' : ''}</span><span class="small">${q.self ? `${e(q.value)} (self-rated)` : fmt(q.test, q.value)} · ${q.score == null ? 'tracked' : bandName(q.score)}</span></div>
      ${q.score == null ? '' : `<div class="bar" style="margin-top:6px"><i style="width:${q.score}%"></i></div>`}</div>`).join('')}
    ${p.strengths.length ? `<span class="muted small">Strengths: ${p.strengths.map(q => e(QUALITIES[q.quality].short)).join(', ')}.</span>` : ''}</div>`;
}

function fmt(id, v) {
  if (v == null) return '–';
  const t = TESTS[id], n = Number.isInteger(v) ? v : v.toFixed(id === 'hops' ? 2 : 1);
  return t.unit === 'RSI' ? `${n} RSI` : `${n} ${t.unit}`;
}

function testCard(id, c) {
  const t = TESTS[id], res = c.results[id], v = valueOf(id, res), hist = c.history[id] || [];
  const prev = hist.length > 1 ? hist[hist.length - 2].v : null, delta = typeof v === 'number' && typeof prev === 'number' ? v - prev : null;
  const better = delta != null && (t.higher ? delta > 0 : delta < 0);
  const extra = id === 'cmj' && v && c.massKg ? `About ${peakPowerSayers(v, +c.massKg)} W estimated peak power (formula, not measured).` : id === 'slHop' && res ? `Left ${res.L ?? '–'} cm, right ${res.R ?? '–'} cm.` : '';
  const up = (side = '') => `<label class="ghost">Upload${side ? ' ' + (side === 'L' ? 'left' : 'right') : ' a video'}<input type="file" accept="video/*" data-cup="c_${id}" ${side ? `data-side="${side}"` : ''} hidden></label>`;
  const rec = (side = '') => `<button class="ghost" type="button" data-crec="c_${id}" ${side ? `data-side="${side}"` : ''}>Record${side ? ' ' + (side === 'L' ? 'left' : 'right') : ''}</button>`;
  if (t.kind === 'lab') return labCard(id, c, res, v, hist);
  const btns = t.kind === 'manual' ? `<div class="btn-row"><input type="number" inputmode="decimal" id="cman_${id}" placeholder="${e(t.unit)}" aria-label="${e(t.name)} in ${e(t.unit)}"><button class="ghost" type="button" data-cman="${id}">Save</button></div>`
    : t.sides ? `<div class="btn-row">${rec('L')}${rec('R')}</div><div class="btn-row">${up('L')}${up('R')}</div>`
    : `<div class="btn-row">${t.upload ? '' : rec()}${up()}</div>${t.upload ? '<p class="muted small" style="margin:0">Upload only: the runner is too far from the phone to start and stop it yourself.</p>' : ''}`;
  const odd = id === 'cmj' && typeof v === 'number' && res?.source !== 'lab' ? jumpCheck('cmj', v, { age: c.age }) : null;
  const tips = JUMP_TESTS.includes(id) ? `<details><summary class="small" style="cursor:pointer">Filming tips</summary>${tipsHTML(id)}</details>` : '';
  return `<details class="card"><summary style="display:flex;justify-content:space-between;gap:10px;cursor:pointer;list-style:none">
      <span><b>${e(t.name)}</b><br><span class="muted small">${e(QUALITIES[t.quality].short)} · ${res?.source === 'lab' ? `lab: ${e(res.device || 'equipment')}` : t.kind === 'camera' ? 'camera' : 'enter result'}</span></span>
      <span style="text-align:right">${v == null ? '<span class="pill voice">To do</span>' : fmt(id, v)}${delta ? `<br><span class="small ${better ? 'ok' : 'hot'}">${delta > 0 ? '+' : ''}${+delta.toFixed(2)} vs last</span>` : ''}</span></summary>
    <div class="stack" style="margin-top:10px">${extra ? `<span class="muted small">${e(extra)}</span>` : ''}
      ${odd ? `<p class="small hot" style="margin:0">This saved result looks too low to be a real jump: the camera probably missed a take-off or landing. Please re-test.</p>` : ''}
      <ol class="steps">${t.how.map(x => `<li>${e(x)}</li>`).join('')}</ol>${tips}${btns}</div></details>`;
}

/* ---------- lab equipment ---------- */
function labCard(id, c, res, v, hist) {
  const t = TESTS[id], prev = hist.length > 1 ? hist[hist.length - 2].v : null, delta = typeof v === 'number' && typeof prev === 'number' ? v - prev : null;
  const noBands = !t.bands ? 'Recorded and tracked. Not scored: the app has no reference ranges for this yet.'
    : !t.bands[c.sex === 'f' ? 'f' : 'm'] ? 'Recorded and tracked. Not scored: no reference ranges for women yet.' : '';
  return `<div class="card stack"><div style="display:flex;justify-content:space-between;gap:10px">
      <span><b>${e(t.name)}</b><br><span class="muted small">${e(QUALITIES[t.quality].short)} · lab: ${e(res?.device || 'equipment')}${res?.testDate ? ` · ${e(res.testDate)}` : ''}</span></span>
      <span style="text-align:right">${fmt(id, v)}${delta ? `<br><span class="small">${delta > 0 ? '+' : ''}${+delta.toFixed(1)} vs last</span>` : ''}</span></div>
    ${res?.L != null ? `<span class="muted small">Left ${e(res.L)} ${e(t.unit)}, right ${e(res.R)} ${e(t.unit)}.</span>` : ''}
    ${noBands ? `<span class="muted small">${e(noBands)}</span>` : ''}
    ${id === 'nordicF' ? '<span class="muted small">Strength ranges are from elite adult male football squads, a rough guide for other sports and levels. This is a strength score, not an injury-risk test.</span>' : ''}</div>`;
}
function labHTML(c) {
  const k = kindById(lab.kind), u = unitFor(lab.kind);
  const inputs = k.sides
    ? `<div class="btn-row"><input type="number" inputmode="decimal" id="clabL" placeholder="Left (${e(u)})" aria-label="Left, ${e(u)}"><input type="number" inputmode="decimal" id="clabR" placeholder="Right (${e(u)})" aria-label="Right, ${e(u)}"></div>`
    : `<div class="btn-row"><input type="number" inputmode="decimal" id="clabV" placeholder="${e(u)}" aria-label="${e(k.label)} in ${e(u)}"></div>`;
  return `<details class="card" id="labFold"${lab.names.length ? ' open' : ''}><summary style="cursor:pointer"><b>Results from lab equipment</b><br><span class="muted small">Force plates, NordBord or ForceFrame at your club or testing centre</span></summary>
    <div class="stack" style="margin-top:10px">
      <p class="muted small" style="margin:0">Bring in a result your club or testing centre measured. It's added to your profile and marked "lab". Import the CSV export from the device software, or type the numbers from a printout.</p>
      <span class="eyebrow">What is the result?</span>
      <div class="chips-wrap" role="group" aria-label="What is the result?">${LAB_KINDS.map(x => `<button type="button" class="mchip ${x.id === lab.kind ? 'on' : ''}" data-clabkind="${x.id}" aria-pressed="${x.id === lab.kind}">${e(x.label)}</button>`).join('')}</div>
      <label class="field">Device (optional)<input id="clabDev" type="text" value="${e(lab.device)}" placeholder="${e(k.device)}" maxlength="40"></label>
      ${lab.names.length ? `<span class="eyebrow">Which athlete is you?</span><div class="chips-wrap" role="group" aria-label="Which athlete is you?">${lab.names.map(n => `<button type="button" class="mchip" data-clabname="${e(n)}">${e(n)}</button>`).join('')}</div>` : ''}
      <label class="ghost">Import a CSV file<input type="file" accept=".csv,text/csv,text/plain" data-clabfile hidden></label>
      <span class="muted small">Or type it in:</span>
      ${inputs}
      <button class="ghost" type="button" data-cact="labsave">Save result</button>
      <p class="muted small" style="margin:0">The app tries to read the CSV exports from these devices, but it hasn't been tested with real export files yet. Check the numbers it shows against your printout. If a file isn't read, type the numbers in.</p>
      <p class="muted small" style="margin:0">NordBord, ForceFrame and ForceDecks are trademarks of VALD. Shred is not affiliated with or endorsed by VALD or Hawkin Dynamics.</p>
    </div></details>`;
}
function labStore(r) {
  if (!r.ok) { if (r.needName) { lab.names = r.names; return renderCombine(r.issues[0]); } return renderCombine(r.issues[0]); }
  const c = C(); c.results[r.test] = { ...r.res, at: Date.now() };
  const labAt = Date.now(); (c.history[r.test] ||= []).push({ at: labAt, v: valueOf(r.test, r.res), lab: true, ...historyExtra(r.res) });
  if (r.test === 'cmj') { c.results.cmj.at = labAt; addJump(H.S, { at: labAt, cm: valueOf('cmj', r.res), source: 'lab' }); }
  lab.text = null; lab.names = []; H.persist(); H.refreshProgram?.();
  const rr = r.res, unit = TESTS[r.test].unit;
  H.toast(`Saved: ${TESTS[r.test].name}, ${fmt(r.test, valueOf(r.test, rr))}${rr.L != null ? ` (left ${rr.L} ${unit === '% gap' ? 'cm' : unit}, right ${rr.R} ${unit === '% gap' ? 'cm' : unit})` : ''}${rr.testDate ? `, tested ${rr.testDate}` : ''}. Check it matches your printout.`);
  return renderCombine();
}
function labImport(name) {
  lab.device = H.$('#clabDev')?.value.trim() || lab.device;
  if (!lab.text) return renderCombine('Choose the file again.');
  return labStore(importLab(lab.kind, lab.text, { name, device: lab.device }));
}

function checksHTML(c) {
  const ids = screensFor(c.sport, c.role); if (!ids.length) return '';
  return `<span class="eyebrow">Movement checks · one phone</span>
    <div class="card"><p class="muted small" style="margin:0">Film the movement your sport depends on. It is a window into your body, not a technique lesson: each flag points to a physical quality (for example leg braking strength or trunk side strength), and the app checks it against your own test results. A flag your tests back up becomes gym work; a flag your tests don't back up goes to your coach as technique. These angles are not yet checked against lab equipment. Anything flagged gets matching training in your programme. For a two-camera 3D analysis, use the Biomechanics Lab in Tools.</p></div>
    <div class="stack">${ids.map(id => checkCard(id, c.checks[id])).join('')}</div>`;
}
/** What the athlete's own tests say about a movement flag (bodyreport.js crossCheck): body, technique, or not yet known. */
function verdictLine(f) {
  const cap = CAPACITIES[f.capacity || ''], x = cap ? crossCheck(f, C()) : null;
  if (!x) return '';
  const txt = x.verdict === 'confirmed' ? `Your tests back this up: ${cap.name.toLowerCase()} is a body weakness to train. ${x.reason}`
    : x.verdict === 'technique' ? `Your tests say the strength is there (${cap.name.toLowerCase()}), so this is technique for your coach. These exercises stay out of your programme. ${x.reason}`
    : `Body or technique? ${x.reason}`;
  return `<p class="small body-verdict ${x.verdict}"><b>${x.verdict === 'confirmed' ? 'Body' : x.verdict === 'technique' ? 'Technique' : 'To confirm'}:</b> ${e(txt)}</p>`;
}
function checkCard(id, r) {
  const sc = SCREENS[id], badge = b => `<span class="pill ${b === 'study' ? 'cam' : 'voice'}">${b === 'study' ? 'study line' : 'coaching guide'}</span>`, faults = r?.faults || [];
  const name = x => H.lib[x]?.name || x;
  return `<details class="card"><summary style="display:flex;justify-content:space-between;gap:10px;cursor:pointer;list-style:none">
      <span><b>${e(sc.name)}</b><br><span class="muted small">${sc.view === 'front' ? 'facing the phone' : 'side-on'} · slow-motion</span></span>
      <span>${!r ? '<span class="pill voice">To do</span>' : faults.length ? `<span class="pill" style="color:var(--warn)">${faults.length} to work on</span>` : '<span class="pill cam">Nothing flagged</span>'}</span></summary>
    <div class="stack" style="margin-top:10px">
      ${r ? `<div class="kv">${r.metrics.map(m => `<span>${e(m.label)} ${badge(m.basis)}<br><span class="muted small">${e(m.target)}</span></span><span>${e(m.value)}${e(m.unit ? ' ' + m.unit : '')}</span>`).join('')}</div>
        ${r.metrics.some(m => /°/.test(`${m.unit || ''}${m.value}`)) ? `<p class="muted small" data-angle-line="1" style="margin:0">${e(ANGLE_LINE)}</p>` : ''}
        ${faults.map(f => `<div class="finding"><b>${e(f.title)}</b> ${badge(f.basis)}<p>${e(f.why)}</p><p class="muted small">Your value: ${e(f.value)} ${e(f.unit)}${f.threshold ? ` · flag line: ${e(f.threshold)}` : ''}</p>${verdictLine(f)}
          <p class="small"><b>Strengthen:</b> ${e(f.muscles.join(', '))}</p><div class="fixes">${f.ex.map(([x, d]) => `<span>${e(name(x))} · ${e(d)}</span>`).join('')}</div><p class="small"><b>Cue:</b> ${e(f.cue)}</p></div>`).join('')}
        ${r.notes.map(n => `<p class="muted small" style="margin:0">${e(n)}</p>`).join('')}` : ''}
      <ol class="steps">${sc.how.map(x => `<li>${e(x)}</li>`).join('')}</ol>
      <div class="btn-row"><label class="ghost">Upload a slow-mo video<input type="file" accept="video/*" data-cup="c_chk_${id}" hidden></label><button class="ghost" type="button" data-crec="c_chk_${id}">Record</button></div>
    </div></details>`;
}

/* ---------- optional: single-leg landing screen (dropjump.js; docs/acl-screening-kair-2026-12-11.md) ---------- */
// Under-18s: the parent's or guardian's agreement is the Performance Lab's own record (js/perflab.js), read and written
// through its functions, so one agreement covers both. perflab.js is loaded only when an under-18 opens the Combine.
let PF = null, pfAsked = false;
const isAth = () => (H.isAthlete ? !!H.isAthlete() : false);
function pfMe() {
  if (!PF) return { db: null, me: null };
  const p = H.S.profile || {}, db = PF.loadDb() || PF.demoDb(p);
  let me = PF.athleteOf(db, PF.LOCAL_ME)[0];
  if (!me) { me = { id: 'ath-me', clubId: PF.DEMO_CLUB, userId: PF.LOCAL_ME, name: p.name || 'You (this phone)', age: p.age ?? null, ageSetAt: p.ageSetAt ?? null }; db.athletes.push(me); }
  return { db, me };
}
function djGate(c) {
  const minor = +c.age > 0 && +c.age < 18;
  if (minor && !PF && !pfAsked && isAth()) { pfAsked = true; import('../perflab.js').then(m => { PF = m; renderCombine(); }, () => {}); }
  return dropJumpGate({ athlete: isAth(), sport: c.sport, age: c.age, parentConsentAt: minor ? pfMe().me?.parentConsentAt || null : null });
}
function dropJumpHTML(c) {
  const gate = djGate(c); if (!gate.show) return '';
  const d = c.dropJump || { entries: [] }, sum = summary(d.entries), noted = sum.lines.filter(l => l.noted).length, name = x => H.lib[x]?.name || x;
  const head = `<summary style="display:flex;justify-content:space-between;gap:10px;cursor:pointer;list-style:none">
      <span><b>${e(DJ_NAME)}</b><br><span class="muted small">${e(DJ_TEXT.sub)}</span></span>
      <span>${!sum.done.length ? '<span class="pill voice">Optional</span>' : `<span class="pill cam">${noted ? `${noted} noted` : 'Filmed'}</span>`}</span></summary>`;
  const p = t => `<p class="muted small" style="margin:0">${e(t)}</p>`;
  let body;
  if (gate.need === 'age') body = p(DJ_TEXT.age);
  else if (gate.need === 'parent') body = `<p class="small" style="margin:0">${e(DJ_TEXT.parent)}</p>
      <label class="field">Parent or guardian’s name<input id="djParent" maxlength="80" autocomplete="off"></label>
      <label class="check"><input type="checkbox" id="djParentOk"> I am this athlete’s parent or guardian and I agree.</label>
      <div class="btn-row"><button type="button" class="cta" data-cact="djParentGo">Record agreement</button></div>`;
  else {
    const val = (v, s, k) => (sum.latest[v]?.[s] ? `${e(sum.latest[v][s].m[k])}°` : '–');
    const table = sum.done.map(v => `<span class="eyebrow">${e(DJ_VIEWS[v].name)}</span><div class="kv">${Object.keys((sum.latest[v].L || sum.latest[v].R).m).map(k => `<span>${e(MEASURES[k].label)}</span><span>left ${val(v, 'L', k)} · right ${val(v, 'R', k)}</span>`).join('')}</div>`).join('');
    const rec = (v, s = '') => `<button class="ghost" type="button" data-crec="${DJ_VIEWS[v].mode}"${s ? ` data-side="${s}"` : ''}>Record${s ? ' ' + legName(s) : ''}</button>`;
    const up = (v, s = '') => `<label class="ghost">Upload${s ? ' ' + legName(s) : ' a video'}<input type="file" accept="video/*" data-cup="${DJ_VIEWS[v].mode}"${s ? ` data-side="${s}"` : ''} hidden></label>`;
    const film = v => `<span class="eyebrow">${e(DJ_VIEWS[v].name)}</span><ol class="steps">${DJ_HOW[v].map(x => `<li>${e(x)}</li>`).join('')}</ol>
      ${DJ_VIEWS[v].sides ? `<div class="btn-row">${rec(v, 'L')}${rec(v, 'R')}</div><div class="btn-row">${up(v, 'L')}${up(v, 'R')}</div>` : `<div class="btn-row">${rec(v)}${up(v)}</div>`}`;
    body = `${sum.done.length ? `<div class="stack" id="djSeen"><span class="eyebrow">What the camera saw</span>
        ${sum.lines.length ? sum.lines.map(l => `<p class="small" style="margin:0">${e(l.text)}</p>`).join('') : p(DJ_TEXT.none)}
        ${sum.same.map(p).join('')}${sum.hints.map(p).join('')}${table}${table ? `<p class="muted small" data-angle-line="1" style="margin:0">${e(ANGLE_LINE)}</p>` : ''}
        ${sum.faults.length ? `${p(DJ_TEXT.fixes)}${sum.faults.map(f => `<div class="finding"><b>${e(f.title)}</b><div class="fixes">${f.ex.map(([x, dose]) => `<span>${e(name(x))} · ${e(dose)}</span>`).join('')}</div><p class="small"><b>Cue:</b> ${e(f.cue)}</p></div>`).join('')}` : ''}</div>` : ''}
      ${p(DJ_TEXT.ready)}${film('front')}${film('side')}${film('sls')}${p(DJ_TEXT.camera)}${p(DJ_TEXT.limits)}
      ${gate.minor ? p(`${DJ_TEXT.parentDone}${pfMe().me?.parentConsentBy ? ` (${pfMe().me.parentConsentBy})` : ''}.`) : ''}`;
  }
  return `<span class="eyebrow">${e(DJ_TEXT.eyebrow)}</span>
    <details class="card" id="djFold">${head}<div class="stack" style="margin-top:10px">${p(DJ_TEXT.intro)}${p(DJ_TEXT.skip)}${body}</div></details>`;
}
function djParentAgree() {
  if (!PF) return H.toast('One moment, then try again.');
  const name = H.$('#djParent')?.value || '';
  if (!H.$('#djParentOk')?.checked) return H.toast('A parent or guardian needs to tick the box.');
  try { const { db, me } = pfMe(), got = PF.recordParentConsent(me, name); PF.saveDb({ ...db, athletes: db.athletes.map(a => (a.id === me.id ? got : a)) }); }
  catch (err) { return H.toast(err.message); }
  renderCombine(); H.$('#djFold')?.setAttribute('open', '');
}
/** Read a finished recording of the optional screen, add it to the athlete's own history and say what was seen. */
function finishDropJump(mode, frames, opts, fail) {
  const c = C(), gate = djGate(c), view = viewOfMode(mode);
  if (!gate.ok) return fail(gateRefusal(gate));
  const r = view === 'sls' ? analyseSquat(frames) : analyseDropJump(frames, { view, side: opts.side || null });
  if (!r.ok) return fail(r.issues[0]);
  const at = Date.now(), d = teaching() ? { entries: [] } /* marking videos: the last clip may be someone else's */ : (c.dropJump ||= { entries: [] }), got = view === 'sls' ? r.legs : [r];
  for (const g of got) d.entries = addEntry(d.entries, g, at);
  const sum = summary(d.entries); d.faults = sum.faults;
  H.persist(); renderCombine(); H.$('#djFold')?.setAttribute('open', '');
  const mine = sum.lines.filter(l => l.view === view), notes = [...(r.notes || []), ...got.flatMap(g => g.notes || [])];
  const said = mine.length ? mine.map(l => l.text) : [sum.hints.find(h => h.startsWith(DJ_VIEWS[view].name)) || DJ_TEXT.none];
  return { ok: true, say: `${DJ_VIEWS[view].name} done. ${said[0]}`,
    html: `<div class="card stack" id="djResult"><span class="eyebrow">${e(combineModeName(mode, opts))}</span>${said.map(t => `<p class="small" style="margin:0">${e(t)}</p>`).join('')}
      ${notes.map(n => `<p class="muted small" style="margin:0">${e(n)}</p>`).join('')}<span class="muted small">${e(DJ_TEXT.camera)}</span></div>${focusHTML()}` };
}

/* ---------- events ---------- */
function readInputs() {
  const c = C(), a = H.$('#cAge'), m = H.$('#cMass');
  if (a) c.age = a.value ? +a.value : '';
  if (m) c.massKg = m.value ? +m.value : '';
}
function onClick(ev) {
  const lk = ev.target.closest('[data-clabkind]');
  if (lk) { lab.device = H.$('#clabDev')?.value.trim() || ''; lab.kind = lk.dataset.clabkind; lab.text = null; lab.names = []; renderCombine(); H.$('#labFold')?.setAttribute('open', ''); return; }
  const ln = ev.target.closest('[data-clabname]'); if (ln) return labImport(ln.dataset.clabname);
  const sq = ev.target.closest('[data-cself]');
  if (sq) { const c0 = C(); (c0.self ||= {})[sq.dataset.cself] = +sq.dataset.v; H.persist(); H.refreshProgram?.(); return renderCombine(); }
  const c = C(), t = ev.target.closest('[data-cset],[data-cact],[data-crec],[data-cman],[data-cprog]'); if (!t) return;
  // 23 Dec 2026: an all-out test respects the same guards as the gym session (js/train-guard.js maxTestAllowed):
  // a paused rehab programme, pregnancy, a blood-pressure or heart condition with no clearance, low bone density, 65+.
  if (t.dataset.crec || t.dataset.cman) { let g = null; try { g = H.maxTest?.(); } catch { g = null; } if (g && !g.ok) return renderCombine(g.why); }
  if (t.dataset.cset) {
    readInputs(); const k = t.dataset.cset; c[k] = t.dataset.v;
    if (k === 'sport') c.role = null;
    H.persist(); return renderCombine();
  }
  if (t.dataset.cact === 'save') {
    readInputs();
    if (!c.sex) return renderCombine('Choose male or female: it sets the guide bands.');
    if (!(c.age >= 8 && c.age <= 80)) return renderCombine('Enter your age. Under-18s get a technique-first plan with no adult bands.');
    c.ready = true; c.editing = false; H.persist();
    if (H.setAthlete?.(c.sport, c.role)) H.toast?.(`Your training programme is now ${athletes.sportById(c.sport)?.name}: ${athletes.roleOf(c.sport, c.role)?.name}.`);
    return renderCombine();
  }
  if (t.dataset.cact === 'edit') { c.editing = true; return renderCombine(); }
  if (t.dataset.cact === 'mode') { c.mode = profile(c).mode === 'quick' ? 'full' : 'quick'; H.persist(); return renderCombine(); }
  if (t.dataset.cact === 'share') return share();
  if (t.dataset.cact === 'djParentGo') return djParentAgree();
  if (t.dataset.cact === 'report') return printReport();
  if (t.dataset.cact === 'bodySend') return sendBodyReport();
  if (t.dataset.cact === 'focusYes') { const ex = c.focusApplied?.extra; c.focusApplied = focusNow(c) || (ex ? { limiter: null, fixes: [] } : null); if (ex && c.focusApplied) c.focusApplied.extra = ex; delete c.focusDeclined; H.persist(); H.toast('Programme updated. Your next session starts with this work.'); return renderCombine(); }
  if (t.dataset.cact === 'focusNo') { c.focusDeclined = focusSig(focusNow(c)); H.persist(); H.toast('Kept as it is. Add the new work from this page any time.'); return renderCombine(); }
  if (t.dataset.cact === 'labsave') {
    const k = kindById(lab.kind), dev = H.$('#clabDev')?.value.trim() || '';
    return labStore(manualLab(lab.kind, k.sides ? { L: H.$('#clabL')?.value, R: H.$('#clabR')?.value } : { value: H.$('#clabV')?.value }, dev));
  }
  if (t.dataset.cact === 'addWork' && offerNow) return showResult(confirmHTML(offerNow));
  if (t.dataset.cact === 'addWorkYes' && offerNow) {
    c.focusApplied = applyOffer(currentFocus(), offerNow, focusNow(c)); if (offerNow.kind === 'limiter') delete c.focusDeclined;
    const o = offerNow; offerNow = null; H.persist(); H.refreshProgram?.();
    showResult(`<div class="card stack"><span class="eyebrow">Programme updated</span><b>Added: ${e(o.exNames.join(', '))}</b><p class="muted small" style="margin:0">${e(o.change)}</p></div>`);
    H.say?.(`Done. ${o.exNames.join(' and ')} added to your programme.`, { id: 'comb_add_' + Date.now(), priority: 'high' });
    return renderCombine();
  }
  if (t.dataset.cact === 'skipWork') { offerNow = null; const b = H.$('#combineResult'); if (b) { b.hidden = true; b.innerHTML = ''; } H.toast('Kept as it is. You can add it from this page any time.'); return; }
  if (t.dataset.cact === 'rmWork') { c.focusApplied = removeExtra(currentFocus(), t.dataset.q); H.persist(); H.refreshProgram?.(); H.toast('Removed from your programme.'); return renderCombine(); }
  if (t.dataset.cact === 'practice') { practiceOn = !practiceOn; return renderCombine(); } // Studio: the next tests are practice
  if (t.dataset.cact === 'saveAnyway' && jumpWaiting) { const j = jumpWaiting; jumpWaiting = null; const out = saveJump(j.test, j.v, j.side, j.r, true, j.q); showResult(out.html); H.say?.(out.say, { id: 'comb_done_' + Date.now(), priority: 'high' }); return; }
  if (t.dataset.cact === 'recGo') return H.startTest(t.dataset.mode, 'camera', null, { side: t.dataset.side || undefined });
  if (t.dataset.cprog) return H.openProgram(t.dataset.cprog);
  if (t.dataset.crec) {
    // Jump tests: the filming tips first (distance, phone height, side-on, which leg), then record.
    const id = t.dataset.crec.slice(2), side = t.dataset.side || '';
    if (JUMP_TESTS.includes(id)) return showResult(`<div class="card stack" id="combTips"><span class="eyebrow">Before you record · ${e(TESTS[id].name)}${side ? ` · ${side === 'L' ? 'left' : 'right'} leg` : ''}</span>${tipsHTML(id, side || null)}
      <div class="btn-row"><button class="cta" type="button" data-cact="recGo" data-mode="${e(t.dataset.crec)}" data-side="${e(side)}">I'm set: start recording</button></div></div>`);
    return H.startTest(t.dataset.crec, 'camera', null, { side: t.dataset.side });
  }
  if (t.dataset.cman) {
    const v = parseFloat(H.$('#cman_' + t.dataset.cman).value);
    if (!(v >= 0)) return H.toast('Enter a number first.');
    store(t.dataset.cman, { value: v }); H.toast('Saved.'); renderCombine();
    return showResult(nextHTML(t.dataset.cman)); // typed-in results get the same "what it means / add to my programme" step
  }
}
/**
 * Single-leg jump: pair a new left or right result with the other leg only if both were recorded on the same day
 * (strength changes between days, so a gap across days isn't a fair comparison). Old results with no date don't pair.
 * @returns { L?, R?, atL?, atR?, paired, needs? }  needs = the leg still to record.
 */
const dayOf = ts => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
export function slHopPair(prev, side, value, at = Date.now()) {
  const other = side === 'L' ? 'R' : 'L', oAt = prev?.['at' + other];
  const res = { [side]: value, ['at' + side]: at };
  if (prev?.[other] > 0 && oAt && dayOf(oAt) === dayOf(at)) Object.assign(res, { [other]: prev[other], ['at' + other]: oAt });
  const paired = res.L > 0 && res.R > 0;
  return paired ? { ...res, paired } : { ...res, paired, needs: other };
}

function store(testId, res, meta = null, avg = null) {
  const c = C(), at = Date.now();
  c.results[testId] = testId === 'cmj' ? { ...res, at } : res;
  (c.history[testId] ||= []).push({ at, v: valueOf(testId, res), ...historyExtra(res, meta) });
  // A Combine jump is a jump: it goes in the one jump list too, so Home's jump readiness sees it (js/jumps.js).
  // build 2, 23 Dec 2026: the jump list tracks the average of the test's jumps too (js/jump-avg.js). The Combine's own score stays the best jump.
  if (testId === 'cmj') addJump(H.S, { at, cm: valueOf('cmj', res), source: 'combine', ...(avg ? { avgCm: avg.avgCm, n: avg.n } : {}) });
  H.persist();
}

/** Store a jump (CMJ or one leg of the single-leg jump) and build its result card. */
function saveJump(test, v, side, r, forced = false, q = null) {
  const c = C(); let line;
  if (test === 'slHop') {
    const other = side === 'L' ? 'R' : 'L', nm = x => (x === 'L' ? 'left' : 'right');
    const hadOther = c.results.slHop?.[other] > 0;
    const { paired, needs, ...res } = slHopPair(c.results.slHop, side, v);
    if (paired) store('slHop', res); else { c.results.slHop = res; H.persist(); }
    line = `${side === 'L' ? 'Left' : 'Right'} leg: ${Math.round(v)} centimetres.${paired ? ` The gap between legs is ${valueOf('slHop', res)} percent.`
      : hadOther ? ` Your ${nm(needs)} leg was done on another day. Do your ${nm(needs)} leg today too, so the two can be compared.` : ` Now the ${nm(needs)} leg.`}`;
  } else { store('cmj', { value: v }, { p: r?.precisionCm, fps: r?.fps }, testAverage(r?.jumps)); line = `Best jump ${Math.round(v)} centimetres.`; }
  const head = `${v.toFixed(1)} cm · ${r.lowPrecision ? 'lower precision: ' : ''}about ±${r.precisionCm} cm at ${r.fps} fps (±${r.frameMs} ms a frame)`;
  return resultCard(test, head, line, r, q, forced ? ['Saved at your request, although it read lower than an adult jump usually does.'] : []);
}
function resultCard(test, head, line, r, q, extra = []) {
  renderCombine();
  // Problems first, then notes (frame rate and precision, a corrected slow-motion clock); duplicates about fps dropped.
  const notes = [...(r.notes || []), ...(q?.notes || [])].filter((n, i, a) => a.indexOf(n) === i && !(/this test prefers/.test(n) && a.some(m => /^Filmed at/.test(m))));
  const warn = [...extra, ...(r.issues || []), ...(q?.issues || []), ...notes].slice(0, 4);
  // A two-leg test isn't scored until both legs are in: the next step waits for the second leg.
  const next = test === 'slHop' && !(C().results.slHop?.L > 0 && C().results.slHop?.R > 0) ? '' : nextHTML(test);
  return { ok: true, say: line, html: `<div class="card stack"><span class="eyebrow">${e(TESTS[test].name)}</span><b>${e(head)}</b><span class="muted small">Not yet checked against lab equipment.</span>${warn.length ? `<ul class="issues">${warn.map(w => `<li>${e(w)}</li>`).join('')}</ul>` : ''}</div>${next}` };
}

/* ---------- QK Studio capture card (20 Dec 2026, brief §06 Performance Lab) ----------
   Shown only in the Studio look. The camera steps in order (set up, countdown, record, playback, confidence, retake
   reason), a "practice" switch, and the trial log kept in three groups that never mix: practice, failed (with the
   reason) and accepted. Only accepted trials are results; a practice attempt is shown and thrown away. */
let practiceOn = false;
export const practiceMode = () => practiceOn;
export const setPractice = on => { practiceOn = !!on; }; // tests and the Studio chip
export const heldNow = () => !!jumpWaiting;
export const dropHeld = () => { jumpWaiting = null; };
const CAPTURE_STEPS = [
  ['Set up', 'Phone still, at hip height, 3–4 m away. Your whole body in the frame, good light.'],
  ['Countdown', '3, 2, 1 on screen and out loud, so you can get into position.'],
  ['Record', 'The camera tracks your joints while you move. Tap Stop, or it ends by itself.'],
  ['Playback', 'Your clip plays back with the tracked points, so you can see what the camera saw.'],
  ['Confidence', 'How clear the view was: good, fair or poor. A poor view gives no result.'],
  ['Retake', 'If a result is withheld, the reason is shown with one fix to try.'],
];
function studioCaptureHTML() {
  const g = groupTrials(H.S), when = at => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const name = id => TESTS[id]?.name || SCREENS[id]?.name || id;
  const row = t => `<li><b>${e(name(t.test))}</b> <span class="muted">${e(when(t.at))}${Number.isFinite(t.confidence) ? ` · ${e(confidenceWord(t.confidence))}` : ''}</span>${t.reason ? `<span class="st-trial-why">${e(t.reason)}</span>` : ''}</li>`;
  const grp = (id, title, empty, list) => `<section class="st-trials-g" id="${id}" aria-labelledby="${id}H"><h3 class="st-ask-h" id="${id}H">${e(title)} <span class="muted">(${list.length})</span></h3>${list.length ? `<ul class="st-ask-list">${list.slice(0, 5).map(row).join('')}</ul>` : `<p class="st-note">${e(empty)}</p>`}</section>`;
  return `<div class="card stack st-capture" id="stCapture">
    <span class="st-eyebrow">Before you film</span>
    <ol class="st-steps">${CAPTURE_STEPS.map(([h, t], i) => `<li><span class="st-step-n" aria-hidden="true">${i + 1}</span><span><b>${e(h)}</b><span>${e(t)}</span></span></li>`).join('')}</ol>
    <button type="button" class="st-chip${practiceOn ? ' on' : ''}" data-cact="practice" aria-pressed="${practiceOn}" id="stPractice">${practiceOn ? 'Practice on: nothing is saved' : 'Practise first (nothing saved)'}</button>
    <p class="st-note">Unsupported measures stay off: the app shows only what one phone camera can read. Camera readings are not yet checked against lab equipment.</p>
  </div>
  <div class="card stack st-trials" id="stTrials"><span class="st-eyebrow">Your attempts</span>
    ${grp('stTrAccepted', 'Accepted results', 'No accepted result yet.', g.accepted)}
    ${grp('stTrFailed', 'Not read (with the reason)', 'None.', [...g.failed, ...g.held])}
    ${grp('stTrPractice', 'Practice (not saved)', 'None.', g.practice)}
  </div>`;
}
export function logCombineRefusal(mode, say, score) {
  const test = mode.startsWith('c_chk_') ? mode.slice(6) : mode.startsWith('c_') ? mode.slice(2) : mode;
  logTrial(H.S, { test, status: practiceOn && isStudio() ? 'practice' : 'failed', reason: say, confidence: score, at: Date.now() }); H.persist(); renderCombine();
}
/** Run one finished combine attempt as practice or for real, and log it. app.js calls this instead of finishCombine. */
export function finishCombineTrial(mode, frames, q, opts = {}, runner = finishCombine) {
  const test = mode.startsWith('c_chk_') ? mode.slice(6) : mode.startsWith('c_') ? mode.slice(2) : mode;
  // 31 Dec 2026: a test started without the set-up check (q.uncapped, js/cam-setup.js) is shown and, like practice, never kept:
  // it can't replace an earlier result or fault, and can't set a limiter or add training.
  const practice = practiceOn && isStudio(), guide = !!q?.uncapped, unsaved = practice || guide;
  // Practice: the result is worked out exactly as usual, then everything it stored is put back as it was.
  const before = guide || practice ? JSON.stringify({ combine: H.S.combine ?? null, jumps: H.S.jumps ?? null }) : null;
  const out = runner(mode, frames, q, opts);
  if (unsaved) {
    const b = JSON.parse(before); if (b.combine == null) delete H.S.combine; else H.S.combine = b.combine; if (b.jumps == null) delete H.S.jumps; else H.S.jumps = b.jumps;
    jumpWaiting = null;
    if (out) { out.html = `<div class="card"><span class="st-tag">${guide ? 'Guide only' : 'Practice'} · not saved</span></div>${out.html}`; out.say = `${guide ? 'Guide only' : 'Practice'}: ${out.say || ''}`; }
  }
  const held = !unsaved && !out?.ok && !!jumpWaiting;
  logTrial(H.S, { test, status: unsaved ? 'practice' : out?.ok ? 'accepted' : held ? 'held' : 'failed', reason: out?.ok ? '' : out?.say || '', confidence: q?.score, at: Date.now() });
  H.persist(); renderCombine();
  return out;
}

/** Analyse a finished combine recording, store it, and return { ok, say, html } for app.js to show. */
export function finishCombine(mode, frames, q, opts = {}) {
  const c = C(), fail = msg => ({ ok: false, say: msg, html: `<div class="card"><b>No result yet</b><p class="muted small" style="margin:6px 0 0">${e(msg)}</p></div>` });
  if (DJ_MODES.includes(mode)) return finishDropJump(mode, frames, opts, fail);
  if (mode.startsWith('c_chk_')) {
    const id = mode.slice(6), res = ANALYSE[id](frames, { heightCm: H.S.profile?.heightCm, sex: c.sex, arm: opts.arm });
    if (!res.ok) return fail(res.issues[0]);
    // These checks time and angle a fast movement at its peak: well below the frame rate the check needs, the peak falls
    // between frames and the faults are guesses (a 30 fps clip of a national badminton champion flagged 4 faults,
    // 15 Dec 2026). Refuse instead of flagging. The iPhone app films in slow motion by itself, so this is for uploads.
    const slow = checkFpsRefusal(id, res.fps);
    if (slow) return fail(slow);
    c.checks[id] = { at: Date.now(), fps: res.fps, metrics: res.metrics, notes: res.notes,
      faults: res.faults.map(({ id: fid, title, basis, severity, why, muscles, ex, cue, value, unit, threshold }) => ({ id: fid, title, basis, severity, why, muscles, ex, cue, value, unit, threshold })) };
    H.persist(); renderCombine();
    const n = res.faults.length;
    return { ok: true, say: n ? `${SCREENS[id].name} done. ${n} thing${n > 1 ? 's' : ''} to work on. The main one: ${res.faults[0].title}. You can add the matching training to your programme below.` : `${SCREENS[id].name} done. Nothing flagged in what the camera could see.`,
      html: `<div class="card stack"><span class="eyebrow">${e(SCREENS[id].name)}</span><b>${n ? `${n} to work on: ${e(res.faults.map(f => f.title).join(', '))}` : 'Nothing flagged'}</b><span class="muted small">Details are under Movement checks below. Not yet checked against lab equipment.</span></div>${focusHTML()}` };
  }
  const test = mode.slice(2);
  let r, line, html;
  if (test === 'cmj' || test === 'slHop') {
    // Single-leg: measured on whichever foot is lowest; the result goes to the leg the athlete chose.
    // A live camera's clock is real time, so the slow-motion clock check is for uploaded files only: on a live jump a
    // poorly fitted foot path could "correct" the clock by 2× and report a quarter of the height.
    const asked = opts.side === 'L' || opts.side === 'R' ? opts.side : null;
    r = analyseJumps(frames, { ...(test === 'slHop' ? { singleLeg: true, side: asked } : {}), heightM: opts.heightM || null, clockChecked: !!opts.source && opts.source !== 'file' });
    if (!r.ok) return fail(r.issues[0] || 'No jump detected. Keep your feet in view.');
    const v = r.best.heightCm, side = test === 'slHop' ? asked || r.side : null;
    const odd = jumpCheck(test, v, { age: c.age });
    if (odd) {
      jumpWaiting = { test, v, side, r, q };
      return { ok: false, say: odd, html: `<div class="card stack"><span class="eyebrow">${e(TESTS[test].name)} · not saved</span><b>${v.toFixed(1)} cm: please re-test</b><p class="muted small" style="margin:0">${e(odd)}</p>${tipsHTML(test, side)}
        <div class="btn-row"><button class="cta" type="button" data-crec="c_${test}"${side ? ` data-side="${side}"` : ''}>Re-test</button><button class="ghost" type="button" data-cact="saveAnyway">It was a real jump: save it</button></div></div>` };
    }
    return saveJump(test, v, side, r, false, q);
  } else if (test === 'hops') {
    r = analyseHops(frames); if (!r.ok) return fail(r.issues[0]);
    store('hops', { value: r.rsi }, { fps: r.fps }); line = `Reactive strength index ${r.rsi}. Ground contact ${r.contactMs} milliseconds.`;
    html = `RSI ${r.rsi} · contact ${r.contactMs} ms · hop ${r.heightCm} cm · ${r.hops.length} hops at ${r.fps} fps`;
  } else if (test === 'fly10') {
    r = analyseFlyingSprint(frames, { gateA: opts.gates?.[0], gateB: opts.gates?.[1], distanceM: 10 }); if (!r.ok) return fail(r.issues[0]);
    store('fly10', { value: r.kmh }, { p: r.precisionKmh, fps: r.fps }); line = `Top speed ${r.kmh} kilometres an hour.`;
    html = `${r.kmh} km/h (${r.mps} m/s) · 10 m in ${r.timeS} s · reading steady to about ${r.precisionKmh} km/h at ${r.fps} fps`;
  } else if (test === 's505') {
    r = analyseShuttle(frames, { gate: opts.gates?.[0] }); if (!r.ok) return fail(r.issues[0]);
    store('s505', { value: r.timeS }, { p: r.precisionS, fps: r.fps }); line = `5-0-5 time ${r.timeS} seconds.`;
    html = `${r.timeS} s · reading steady to about ${r.precisionS} s at ${r.fps} fps`;
  } else if (test === 'nordic') {
    r = analyseNordic(frames); if (!r.ok) return fail(r.issues[0]);
    store('nordic', { value: r.breakDeg }, { fps: r.fps }); line = r.reachedFloor ? 'You controlled the lower all the way to the floor.' : `You lost control at ${r.breakDeg} degrees.`;
    html = `Break point ${r.breakDeg}° from upright · controlled for ${r.lowerS} s<br><span class="muted small" data-angle-line="1">${e(ANGLE_LINE)}</span>`;
  }
  return resultCard(test, html, line, r, q);
}

/** The combine report for a coach or a printout: every test with its history, the profile, the #1 limiter, movement
 *  checks and what the programme does about them. Printed through #reportPrint (the same print path as the rehab report). */
export function reportHTML(c = C(), now = Date.now()) {
  const p = profile(c), sp = athletes.sportById(c.sport), r = athletes.roleOf(c.sport, c.role), focus = H ? currentFocus() : null, who = H?.S?.profile?.name || "";
  const d = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const rows = p.tests.map(id => {
    const t = TESTS[id], hist = (c.history[id] || []).filter(h => typeof h.v === 'number'), v = valueOf(id, c.results[id]), q = p.qualities.find(x => x.test === id);
    const first = hist[0], last = hist[hist.length - 1];
    return `<tr><td>${e(t.name)}</td><td>${fmt(id, v)}</td><td>${q?.score != null ? e(bandName(q.score)) : '–'}</td><td>${hist.length > 1 ? `${fmt(id, first.v)} (${d(first.at)}) → ${fmt(id, last.v)} (${d(last.at)})` : last ? d(last.at) : 'not tested'}</td></tr>`;
  }).join('');
  const checks = screensFor(c.sport, c.role).filter(id => c.checks[id]).map(id => {
    const ch = c.checks[id], f = ch.faults || [];
    return `<li><b>${e(SCREENS[id].name)}</b>: ${f.length ? f.map(x => `${e(x.title)} (${e(x.value)} ${e(x.unit)})`).join('; ') : 'nothing flagged'}</li>`;
  }).join('');
  const dj = H && djGate(c).ok ? summary(c.dropJump?.entries || []).lines : [];
  return `<div class="report"><h3>Athlete Combine report</h3>
    <p class="muted">${e(who)}${who ? ' · ' : ''}${e(sp.name)}: ${e(r.name)} · ${d(now)}${c.age ? ` · age ${e(c.age)}` : ''}${c.massKg ? ` · ${e(c.massKg)} kg` : ''}</p>
    <h4>Tests</h4><table class="rp"><thead><tr><th>Test</th><th>Latest</th><th>Guide band</th><th>History</th></tr></thead><tbody>${rows}</tbody></table>
    ${p.youth ? '<p>Under 18: results are compared with the athlete\'s own last test, not adult bands.</p>' : p.limiter ? `<h4>#1 limiter</h4><p>${e(QUALITIES[p.limiter.quality].name)}: ${e(bandName(p.limiter.score).toLowerCase())} for a ${e(r.name.toLowerCase())}${p.limiter.self ? ' (self-rated)' : ''}.</p>` : ''}
    ${p.strengths.length ? `<p>Strengths: ${p.strengths.map(q => e(QUALITIES[q.quality].short)).join(', ')}.</p>` : ''}
    ${historyReportHTML(c, now)}
    ${checks ? `<h4>Movement checks</h4><ul>${checks}</ul>` : ''}
    ${p.done ? `<h4>Whole-body report (for coach review)</h4>${bodyReportHTML(bodyReport(c, { now }), e, x => H?.lib?.[x]?.name || x)}` : ''}
    ${dj.length ? `<h4>${e(DJ_NAME)} (optional)</h4><ul>${dj.map(l => `<li>${e(l.text)}</li>`).join('')}</ul><p class="muted">Compared only with the athlete's own earlier screens and their other leg.</p>` : ''}
    <h4>Programme</h4><p>${focus ? `Each session opens with ${[focus.limiter && `work for the #1 limiter (${e(focus.limiter.name.toLowerCase())})`, focus.fixes?.length && `movement work for ${e(focus.fixes.map(x => x.title.toLowerCase()).join(' and '))}`].filter(Boolean).join(', then ')}.` : 'The sport programme runs without combine changes.'}</p>
    <p class="muted">Guide bands are provisional ranges from published team-sport testing, not a population norm. Camera readings are estimates and have not been checked against lab equipment. A performance screen, not a medical assessment.</p></div>`;
}

/** Whole-body report → the coach's review queue (Performance Lab, preset 'body'). The athlete sees nothing from it
 *  until the coach approves. perflab.js is loaded on first use. Local device database for now (same as the Lab). */
async function sendBodyReport() {
  const c = C();
  try {
    PF = PF || await import('../perflab.js');
    const { db, me } = pfMe();
    const r = bodyReport(c);
    const out = PF.addBodyReport(db, { athleteId: me.id, by: PF.LOCAL_ME, report: r, draft: bodyDraft(r, { lib: H.lib }), keyNumbers: bodyKeyNumbers(c) });
    PF.saveDb(out.db);
    // 23 Dec 2026 (audit 02): this saves to this phone's own Lab list; nothing leaves the phone, so it never says "sent".
    H.toast?.(PF.LOCAL_LINE);
  } catch (err) { H.toast?.(err?.message || 'Couldn\'t send it. Try again.'); }
}

function printReport() {
  const box = H.$('#reportPrint'); if (!box) return H.toast?.('Printing isn\'t available here.');
  box.innerHTML = reportHTML();
  document.body.classList.add('printing-report'); window.print(); setTimeout(() => document.body.classList.remove('printing-report'), 1000);
}

function share() {
  const c = C(), p = profile(c), sp = athletes.sportById(c.sport), r = athletes.roleOf(c.sport, c.role);
  const text = [`Athlete Combine · ${sp.name} · ${r.name}`, ...p.qualities.filter(q => q.value != null).map(q => `${TESTS[q.test].name}: ${fmt(q.test, q.value)}${q.score != null ? ` (${bandName(q.score)})` : ''}`),
    p.limiter ? `#1 limiter: ${QUALITIES[p.limiter.quality].name}` : 'No limiter yet'].join('\n');
  if (navigator.share) navigator.share({ title: 'My Athlete Combine', text }).catch(() => {});
  else navigator.clipboard?.writeText(text).then(() => H.toast('Copied. Paste it in a message to QK.'), () => H.toast('Couldn\'t copy.'));
}
