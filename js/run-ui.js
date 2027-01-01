// Running sheet (lazy-loaded from js/app.js): paces, plan picker (incl. marathon levels, Hyrox-style, sprint), the week
// laid out on days, gait add-ons ("Add to my plan"), the 4-week re-check, the drills library and the sprint form check.
// Plan maths lives in js/running.js, drills in js/rundrills.js, gait → plan in js/gaitplan.js, sprint analysis in js/sprint.js.
import { runOffer, applyOffer, banRuns, choiceToday, choose, easyRuns } from './run-offer.js'; // build 2, 23 Dec 2026: a concrete changed run to accept or decline
import { runStop, runBan, easyOnly, allOutStop } from './run-guard.js'; // 26 Dec 2026 (audit M01, M02)
import { realignItems, realignNow, inviteHeld, dayMode, moveFits } from './run-realign.js'; // 27 Dec 2026: after missed runs or feeling unwell
import { realignHtml, realignTap, tripForm } from './run-realign-ui.js';
import { racePaused, raceBlocked, raceWords, isRaceRun } from './race-gate.js'; // 29 Dec 2026 (QK): no new race or sprint plan in pregnancy
import * as RV from './run-view.js'; // 29 Dec 2026: the plan as bars, today's run, the steps as blocks, times as ranges
import * as runMod from './running.js';
import { halfFirst, HALF_FIRST_WHY, marathonLevel, ADVANCED_LOW } from './run-adapter.js';
import { jointLoadHigh } from './whtr.js';
import { offerHtml as waistOffer } from './whtr-ui.js';
import { DRILLS, STRENGTH, BY_ID } from './rundrills.js'; // evidence levels stay in the data and docs/running.md; the app does not show them (QK 2026-12-10)
import * as GP from './gaitplan.js';
import { analyseSprint, FILMING, simulateSprinter } from './sprint.js';

let A = null; // app hooks
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const RUN = () => (A.S.run ||= { test: null, plan: null, done: {}, log: [] });
const $ = s => document.querySelector(s);
const jointLoad = () => jointLoadHigh(A.S); // 23 Dec 2026: waist to height first, weight-for-height only as a fallback (js/whtr.js)
const runLongest30 = () => Math.max(0, ...RUN().log.filter(x => Date.now() - x.at < 30 * 864e5).map(x => x.km));
const runWeekly = () => Math.round(RUN().log.filter(x => Date.now() - x.at < 28 * 864e5).reduce((a, x) => a + x.km, 0) / 4 * 10) / 10;
const parseClock = v => { const m = String(v || '').trim().match(/^(\d{1,3})[:.](\d{1,2})$/); return m && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; }; // 26 Dec 2026 (audit M03): 25:90 is a typing slip, not 26:30
const lastRunGait = () => (A.S.gaits || []).filter(g => g.mode === 'run').at(-1) || null;
/** Every running page, in one box, so js/run-ur.js knows where running's own Urdu words apply. */
const sheet = html => A.openSheet(`<div id="runPage" style="display:contents">${html}</div>`);
let view = { week: null, pending: null, moving: null };

export function initRunUi(hooks) {
  A = hooks;
  document.addEventListener('click', onClick);
  // One HYROX door (27 Dec 2026): picking it here opens the same set-up as sign-up. A plan already running is not touched.
  document.addEventListener('change', e => { if (e.target.id === 'runPlanId' && e.target.value === 'hyrox' && A.S.run?.plan?.id !== 'hyrox' && A.hyrox) { e.stopImmediatePropagation(); A.hyrox(); } }, true);
  // While they type, not only when the box is left: leaving it by pressing Start drew the picture, moved the button and lost the press (1 Jan 2027).
  document.addEventListener('input', e => { if (e.target.tagName === 'INPUT' && e.target.closest?.('#runPicker')) drawPreview(); });
  document.addEventListener('change', e => { if (e.target.id === 'sprintFile') { const f = e.target.files[0]; e.target.value = ''; if (f) { A.closeSheet(); A.startLive({ mode: 'sprint', source: 'file', file: f }); } } if (e.target.id === 'runPlanId') renderRun(readForm()); else if (e.target.closest?.('#runPicker')) drawPreview(); });
}

/* ---------- The running sheet ---------- */
function readForm() {
  const v = id => $(id)?.value;
  return { id: v('#runPlanId'), days: +v('#runPlanDays') || null, level: v('#runLevel'), division: v('#runDivision'), sport: v('#runSport'), longest: v('#runLongest'), weekly: v('#runWeekly') };
}
/** The sheet's first card while running is held: why, and the paces she already has (a record, not a target). */
function heldHTML(stop, P) {
  const R = RUN(), last = (R.log || []).slice(-3).reverse();
  return `<div class="card stack" id="runHeld"><b>No run or running test today</b><p class="small" style="margin:0">${esc(stop)}</p>
    ${P ? `<p class="muted small" style="margin:0">Your saved paces are kept (fitness number ${esc(R.test.vdot)}).</p>` : ''}
    ${last.length ? `<p class="small" style="margin:0">Your last runs: ${last.map(x => `${esc(new Date(x.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))} ${esc(x.km)} km`).join(' · ')}</p>` : ''}</div>`;
}
/** Asked again at the tap: a hold that arrived after the sheet was drawn still stops a test, a new plan or filming. */
const ALL_OUT_IDS = new Set(['runTestSave', 'runMasSave', 'sprintCheck', 'sprintRecord']); // these ask for an all-out effort
const HELD_IDS = new Set(['runTestSave', 'runMasSave', 'runPaceYes', 'runPlanStart', 'runSkipFilm', 'runFilmFirst', 'runFilmAgain', 'runAddConfirm', 'runBuildPending', 'runDrills', 'sprintCheck', 'sprintRecord', 'runGo']);
function heldTap(id) {
  if (!HELD_IDS.has(id)) return false;
  const stop = ALL_OUT_IDS.has(id) ? allOutStop(guardNow()) : runStop(guardNow()); if (!stop) return false;
  A.toast(stop); renderRun(); return true;
}
/** Draw again where the member is on the page, not from the top. */
function redraw() { const box = $('#rsheet'), body = $('#rsheetBody'), at = [box?.scrollTop, body?.scrollTop]; renderRun(); if (box && at[0] != null) box.scrollTop = at[0]; if (body && at[1] != null) body.scrollTop = at[1]; }
export function renderRun(form = null) {
  const S = A.S, R = RUN(), P = R.test ? runMod.paces(R.test.vdot) : null;
  const slow = runMod.slowerTrack({ injuredLastYear: !!R.injured, jointLoad: jointLoad(), age: +S.profile?.age || null, novice: !R.test && !R.log.length });
  const pred = R.test ? runMod.predict(R.test.distM, R.test.secs, { weeklyKm: runWeekly() || null }) : null;
  const TESTS = [[2000, '2 km as fast as you can'], [2400, '2.4 km as fast as you can'], [5000, 'A 5 km run or race'], [0, 'How far you get in 12 minutes']];
  const cond = A.isAthlete() && S.athlete?.sport ? runMod.conditioning(S.athlete.sport, S.athlete.phase || 'pre', { mas: R.mas || null }) : null;
  const stop = runStop(guardNow()); // 26 Dec 2026 (audit M02): no test, pace button, new plan or filming while running is held; the plan and history stay
  const calm = !stop && allOutStop(guardNow()); // running stays easy for now: no all-out test, sprint or hard conditioning is asked for anywhere on this page
  const pacesBody = stop ? '' : `${P ? `<div class="stack" style="gap:6px">${Object.entries(P).filter(([k]) => !calm || k === 'easy').map(([k, b]) => `<div class="lf-row"><span><b>${esc(b.name)}</b><br><span class="muted small">${esc(b.short)}</span></span><span class="data run-num">${k === 'easy' ? esc(b.limit.replace(/^n/, 'N')).replace('than ', 'than <br>') : esc(b.text)}</span></div>`).join('')}</div>
        ${calm ? '' : `<div class="stack" id="runTimes" style="gap:6px"><b class="small">Estimated finish times</b>${RV.finishTimes(pred, R.test.distM).map(t => `<div class="lf-row"><span>${t.name}</span><span class="data run-num">${t.text}</span></div>`).join('')}
        <p class="muted small" style="margin:0">Estimates, not a promise. The marathon is a best case.</p></div>`}` : calm ? '' : '<p class="muted small" style="margin:0">Warm up for 10 minutes, then run it all-out on a flat route. Your time sets every pace in your plan.</p>'}
      ${calm ? `<p class="small" id="runCalm" style="margin:0">${esc(calm)}</p>` : `<div class="grid2"><label class="field">Test<select id="runTestKind">${TESTS.map(([d, l]) => `<option value="${d}" ${R.test?.kind === d ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="field" id="runTimeWrap">Time (min:sec)<input id="runTestTime" type="text" inputmode="numeric" placeholder="25:00" value="${R.test && R.test.kind ? runMod.fmtTime(R.test.secs) : ''}"></label><label class="field" id="runDistWrap" hidden>Distance (metres)<input id="runTestDist" type="number" inputmode="numeric" placeholder="2400"></label></div>
      <button type="button" class="${P || R.plan ? 'ghost' : 'cta'}" id="runTestSave">${P ? 'Update from a new test' : 'Set my paces'}</button>`}`;
  // With a plan the week comes first and the paces fold away; without one, the test is the first step.
  const paces = stop ? '' : R.plan ? `<details class="card run-fold" id="runPaces"><summary><b>${P || calm ? 'My paces' : 'Set my paces with one test run'}</b></summary><div class="stack">${pacesBody}</div></details>`
    : `<div class="card stack"><b>${P || calm ? 'Your paces' : 'Step 1: one test run'}</b>${pacesBody}</div>`;
  sheet(`<h2 class="display h2" id="rsheetTitle">Running</h2>
    ${stop ? heldHTML(stop, P) : `${R.plan ? '' : recheckHTML()}${paceCardHTML()}${R.plan ? '' : paces}`}
    ${R.plan ? `${planHTML(stop)}${paces}${stop ? '' : recheckHTML()}` : stop ? '' : view.pending && !raceBlocked(S, 'run', view.pending.id) ? gaitFirstHTML() : pickerHTML(form, slow)}
    ${cond && !stop && !calm ? `<div class="card stack"><b>Conditioning for ${esc(A.sportName(S.athlete.sport) || 'your sport')}</b><p class="small" style="margin:0">${esc(cond.test)}</p>
      <div class="row" style="gap:8px"><label class="field" style="flex:1">2 km time (min:sec)<input id="runMasTime" type="text" inputmode="numeric" placeholder="8:30"></label><button type="button" class="ghost" id="runMasSave">Save</button></div>
      ${cond.sessions.map(s2 => `<div class="run-sess"><b>${esc(s2.name)}</b><span class="small">${esc(s2.dose)}</span><span class="muted small">${esc(s2.why)}</span></div>`).join('')}<p class="muted small" style="margin:0">${cond.perWeek} sessions a week. ${esc(cond.note)}</p></div>` : ''}
    ${stop ? '' : `<div class="btn-row"><button type="button" class="ghost" id="runDrills">Drills and strength</button>${calm ? '' : '<button type="button" class="ghost" id="sprintCheck">Sprint form check</button>'}</div>
    <button type="button" class="ghost full" data-go="gait" id="runGaitGo">Film my running for a technique check</button>`}`);
  drawPreview();
  if (stop) return;
  const kind = $('#runTestKind'); if (!kind) return; const sync = () => { const c = +kind.value === 0; $('#runDistWrap').hidden = !c; $('#runTimeWrap').hidden = c; }; kind.onchange = sync; sync();
}

/* "Update your paces?" from logged runs (js/running.js paceOffer): offered, never applied by itself, with Undo after an
   update (14 Dec 2026 5/5 work (training)). */
function paceCardHTML() {
  const R = RUN(), o = runMod.paceOffer(A.S);
  if (o) return `<div class="card stack" id="runPaceOffer"><b>${esc(o.title)}</b><p class="small" style="margin:0">${esc(o.text)}</p>
    <div class="btn-row"><button type="button" class="ghost" id="runPaceNo">Not now</button><button type="button" class="cta" id="runPaceYes">Update</button></div></div>`;
  if (R.test?.source === 'run' && R.test.prev && Date.now() - R.test.at < 21 * 864e5)
    return `<div class="card stack" id="runPaceUndoCard"><p class="small" style="margin:0">Paces updated from your run on ${esc(new Date(R.test.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))} (fitness number ${esc(R.test.vdot)}, was ${esc(R.test.prev.vdot)}).</p><button type="button" class="linkbtn" id="runPaceUndo">Undo</button></div>`;
  return '';
}
/** One line on the week: planned runs longer than the runs logged lately allow (js/running.js logCheck). */
/** Gym + running load this week (js/trainload.js): a suggestion to hold back, with its caveat. Never changes the plan. */
function loadOfferHTML(wk) { return wk?.load?.note ? `<p class="small" id="runLoadNote" style="margin:0">${esc(wk.load.note)} <span class="muted">${esc(wk.load.caveat)}</span></p>` : ''; }
function logCheckHTML(wk) { return wk?.check?.note ? `<p class="small" id="runLogCheck" style="margin:0"><b>${esc(wk.check.note)}</b></p>` : ''; }

function pickerHTML(f, slow) {
  const calmOnly = racePaused(A.S), id = calmOnly && isRaceRun(f?.id || 'k5') ? 'general' : f?.id || 'k5', T = runMod.TEMPLATES[id], L = id === 'marathon' ? runMod.MARATHON_LEVELS[f?.level || 'intermediate'] : null, days = L ? L.days : T.days;
  const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
  return `<div class="card stack" id="runPicker"><b>Step 2: pick a plan</b>
    ${calmOnly ? `<p class="small" id="runRaceWait" role="status" style="margin:0">${esc(raceWords(A.S))}</p>` : ''}
    ${f?.halfFirst ? `<p class="small" id="runHalfFirst" role="status" style="margin:0"><b>Half marathon first.</b> ${esc(HALF_FIRST_WHY)}</p>` : ''}
    ${f?.levelLow ? `<p class="small" id="runLevelLow" role="status" style="margin:0">${esc(ADVANCED_LOW)}</p>` : ''}
    <label class="field">Goal<select id="runPlanId">${Object.entries(runMod.TEMPLATES).filter(([k]) => !calmOnly || !isRaceRun(k)).map(([k, t]) => opt(k, t.name, k === id)).join('')}</select></label>
    ${id !== 'marathon' && RV.startLine(id, T) ? `<p class="muted small" id="runStartLine" style="margin:0">${esc(RV.startLine(id, T))}</p>` : ''}
    ${id === 'marathon' ? `<label class="field">What can you do now?<select id="runLevel">${Object.entries(runMod.MARATHON_LEVELS).map(([k, l]) => opt(k, l.entry, k === (f?.level || 'intermediate'))).join('')}</select></label>` : ''}
    ${id === 'hyrox' ? `<label class="field">Division<select id="runDivision">${Object.entries(runMod.HYROX_DIVISIONS).map(([k, d]) => opt(k, d.name, k === f?.division)).join('')}</select></label>` : ''}
    ${id === 'sprint' ? `<label class="field">Sport<select id="runSport">${Object.entries(runMod.SPRINT_SPORTS).map(([k, s]) => opt(k, s.name, k === (f?.sport || A.S.athlete?.sport))).join('')}</select></label>` : ''}
    <div class="grid2"><label class="field">${id === 'sprint' ? 'Speed days a week' : 'Days a week'}<select id="runPlanDays">${[...days].sort().map(d => opt(d, d, d === (f?.days || days[0]))).join('')}</select></label>
    ${id === 'sprint' ? '' : `<label class="field">Longest run in the last month (km)<input id="runLongest" type="number" inputmode="decimal" step="0.5" value="${esc(f?.longest ?? (runLongest30() || ''))}" placeholder="0 if none"></label>`}</div>
    ${id === 'sprint' ? '' : `<label class="field">Usual km a week<input id="runWeekly" type="number" inputmode="decimal" value="${esc(f?.weekly ?? (runWeekly() || ''))}" placeholder="0 if none"></label>`}
    <label class="field" style="flex-direction:row;align-items:center;gap:8px"><input id="runInjured" type="checkbox" style="width:22px;min-height:22px;flex:none;margin:0" ${RUN().injured ? 'checked' : ''}> I had a running injury in the last 12 months</label>
    ${slow.on ? `<p class="small" style="margin:0">You'll get the gentler version (longer, smaller steps) because ${esc(slow.why.join(' and '))}.</p>${waistOffer(A.S)}` : ''}
    <div class="stack" id="runPreview"></div>
    <button type="button" class="cta" id="runPlanStart">Start this plan</button></div>`;
}

/** Offered once when a plan starts: film a 1-minute check first, then build the plan from it. Skippable. */
function gaitFirstHTML() {
  const sprint = view.pending.id === 'sprint';
  return `<div class="card stack" id="runGaitFirst"><span class="eyebrow">Before we build it · 1 minute</span><b>${sprint ? 'Film one sprint first?' : 'Film your running first?'}</b>
    <p class="small" style="margin:0">${sprint ? 'A side-on video of one sprint shows how you accelerate and move at speed. Anything that stands out gets matching drills added to your plan, and you choose which.' : 'A 1-minute side-on video shows patterns like step rate and where your foot lands. Anything that stands out gets matching drills and strength work added to your plan, and you choose which.'}</p>
    <button type="button" class="cta" id="runFilmFirst">${sprint ? 'Film a sprint first' : 'Film my running first'}</button>
    <button type="button" class="ghost" id="runSkipFilm">Skip and build my plan</button></div>`;
}

/* Today's run, read against the same things the gym plan reads (js/run-guard.js, 23 Dec 2026): a paused rehab
   programme, a sore leg, the check-in, Ramadan and the heat. One short card; nothing in the plan is rewritten. */
const offerDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** What the safety decision says now. A hook that is missing or fails is "not known" (null), never "clear". */
const guardNow = () => { try { return A.runGuard?.() || { gate: null }; } catch (e) { console.warn('run guard', e); return { gate: null }; } };
/** Today's run after the change: { items, state, offer } (js/run-offer.js). A check that cannot be read holds the run. */
function todayOffer(S) {
  const items = (() => { try { return realignItems(runMod.runningDay(S, Date.now()), S, offerDay(), offerDay()); } catch { return []; } })();
  const o = runOffer(guardNow(), items); return applyOffer(items, o, o ? choiceToday(S, offerDay(), o.reason) : null);
}
function todayGuardHTML(S, t = todayOffer(S)) {
  const o = t.offer; if (!o) return '';
  const tone = o.hold ? 'stop' : o.reason === 'swap' ? 'swap' : 'offer';
  const pair = p => `<div class="run-offer-pair"><span class="small muted">Planned</span><span class="small">${esc(p.before.title)}${p.before.size ? ` · ${esc(p.before.size)}` : ''}</span><span class="small muted">${t.state === 'ask' ? 'Offered' : t.state === 'kept' ? 'Not used' : 'Today'}</span><span class="small"><b>${esc(p.after.title)}</b></span></div><span class="small">${esc(p.after.detail)}</span>`;
  const buttons = t.state === 'ask' ? `<div class="btn-row"><button type="button" class="ghost" data-runoffer="keep">${esc(o.keep)}</button><button type="button" class="cta" data-runoffer="accept">${esc(o.accept)}</button></div>`
    : t.state === 'accepted' || t.state === 'kept' ? `<button type="button" class="linkbtn" data-runoffer="undo">${t.state === 'accepted' ? 'Undo: back to my plan' : 'Show the offer again'}</button>` : '';
  // Already eased, and nothing to answer: the card's title says the run, so one line says why (29 Dec 2026, looked at on the phone).
  if (t.state === 'auto' && (o.reason === 'guard' || o.reason === 'lighter')) return `<div id="runGuard" class="stack" style="gap:4px" data-tone="${tone}" data-state="auto" data-reason="${esc(o.reason)}">${[o.why, ...o.notes].map(l => `<span class="small">${esc(l)}</span>`).join('')}</div>`;
  return `<div class="run-sess" id="runGuard" data-tone="${tone}" data-state="${t.state}" data-reason="${esc(o.reason)}"><b class="small">${esc(t.state === 'kept' ? 'Keeping your plan today' : t.state === 'accepted' ? 'Changed for today, as you chose' : o.head)}</b><span class="small">${esc(o.why)}</span>
    ${t.state === 'kept' ? '' : o.pairs.map(pair).join('')}${buttons}${o.notes.map(l => `<span class="small muted">${esc(l)}</span>`).join('')}</div>`;
}
/** What to show after missed runs or feeling unwell (js/run-realign.js): one card on this week, or the quiet link. */
let askUnwell = false;
function realignCard(S, R) {
  const today = offerDay(), now = Date.now(); let planned = [];
  try { for (const [day, items] of Object.entries(runMod.runningDays(S, now - 14 * 864e5, now))) for (const x of items) if (x.kind === 'run') planned.push({ day, done: !!x.done }); } catch (e) { console.warn('run days', e); planned = []; }
  const d = new Date(+R.plan?.startedAt || now), start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return realignHtml(S, realignNow(S, today, { planned, planStart: start, ask: askUnwell, held: inviteHeld(S, guardNow()) }), 'run');
}
/** What the member's answers, limits and today's change make of a plan week, on every day. One place, so the bars, today,
 *  the next runs and the week can never disagree. c: { guards, banned, offer } read once for the whole sheet. */
function shownWeek(S, n, c) {
  const wk = runMod.runningWeek(S, n), today = offerDay(); if (!wk) return null;
  let changed = false; // the member's own answer first; it only takes away
  for (const d of wk.days) { if (!dayMode(S, d.key, today)) continue; changed = true; d.items = realignItems(d.items, S, d.key, today).map(it => (it.realign === 'rest' ? { ...it, wasRun: true, ban: true } : it)); }
  if (changed) { wk.km = Math.round(wk.days.reduce((a, d) => a + d.items.reduce((b, x) => b + (x.kind === 'run' ? x.km || 0 : 0), 0), 0) * 10) / 10; wk.check = runMod.logCheck(S, wk); wk.load = null; }
  if (c.banned) { for (const d of wk.days) d.items = banRuns(d.items, c.guards).map(it => (it.changed ? { ...it, wasRun: true, ban: true } : it)); wk.km = 0; wk.check = wk.load = null; return wk; }
  for (const d of wk.days) if (d.key > today) d.items = easyRuns(d.items, c.guards); // a condition that keeps running easy covers the whole plan; today's card says why
  // Today's run as it now stands: changed at once (a hold, a swap, a condition), or after her own "accept".
  const by = new Map(c.offer.items.filter(x => x.changed).map(x => [x.key, x])), d = wk.days.find(x => x.key === today); if (!d) return wk;
  if (c.offer.offer?.hold) d.items = d.items.map(it => (it.kind === 'run' ? { ...it, held: true, detail: 'Not today. See the note above.', target: null, warmup: null, blocks: null, gap: '' } : it));
  else if (by.size) d.items = d.items.map(it => (by.has(it.key) ? { ...it, ...by.get(it.key), target: null, warmup: null, done: it.done, wasRun: true } : it));
  return wk;
}
const dot = x => `<i class="run-dot" data-rk="${RV.kindOf(x)}" aria-hidden="true"></i>`;
/** A run's steps as coloured blocks. Each block says its own name, so the colour is never the only sign. */
function blocksHTML(x) {
  const st = RV.stepsOf(x); if (!st.length) return '';
  const one = b => `<span class="run-blk" data-rk="${b.k}"><b>${RV.STEP[b.k]}</b> ${esc(b.text)}</span>`;
  return `<ol class="run-steps" aria-label="Steps">${st.map(b => `<li>${b.parts ? `<span class="run-rep">${esc(b.n)} ×</span><span class="run-set">${b.parts.map(one).join('')}</span>` : one(b)}</li>`).join('')}</ol>`;
}
const paceLine = x => (x.target?.pace && !x.changed ? `<span class="small run-pace">${esc(x.target.pace.replace(/^n/, 'N'))}</span>` : '');

const keyHTML = B => `<div class="run-key small muted">${B.kinds.map(([k, l]) => `<span><i class="run-dot" data-rk="${k}" aria-hidden="true"></i>${l}</span>`).join('')}${B.weeks.some(w => w.easier) ? '<span><i class="run-dot easier" aria-hidden="true"></i>Easier week</span>' : ''}</div>`;
const barHTML = w => `<span class="run-col"><span class="run-bar" style="height:${w.total ? Math.max(6, w.pct) : 0}%">${[...w.parts].reverse().map(p => `<i data-rk="${p.k}" style="flex-grow:${p.v}"></i>`).join('')}</span></span>`;
/** What Start will build, from the answers on the page. Start and the picture both use this, so they cannot differ. */
function planOf(f, injured) {
  const slow = runMod.slowerTrack({ injuredLastYear: injured, jointLoad: jointLoad(), age: +A.S.profile?.age || null, novice: !RUN().test && !RUN().log.length });
  return { id: f.id, days: f.days, level: f.id === 'marathon' ? f.level : undefined, division: f.id === 'hyrox' ? f.division : undefined, sport: f.id === 'sprint' ? f.sport : undefined,
    longestKm: +f.longest || 0, weeklyKm: +f.weekly || 0, slower: slow.on };
}
/** A plan as bars to look at, not to tap. cur: this week's number is bold. Used here and on the running and gym week. */
export function planPictureHtml(B, cur = null) {
  const n = B.weeks.length, top = Math.max(...B.weeks.map(w => w.total)); if (!(top > 0)) return '';
  return `<b class="small">Your ${n} weeks</b><div class="run-plan${n > 14 ? ' many' : ''}" role="img" aria-label="${n} weeks. Longest week ${top} ${B.unit}.">${B.weeks.map(w => `<span class="run-wk${w.easier ? ' easier' : ''}${w.n === cur ? ' on' : ''}" style="cursor:default">${barHTML(w)}<span class="run-n">${w.n === cur ? `<b>${w.n}</b>` : w.n}</span></span>`).join('')}</div>${keyHTML(B)}`;
}
/** The plan as a picture before it is started (31 Dec 2026). Nothing when Start would offer another plan first. */
function drawPreview() {
  const box = $('#runPreview'); if (!box) return; box.innerHTML = '';
  try {
    const f = readForm(), km = { weeklyKm: +f.weekly || 0, longest30Km: +f.longest || 0, days: f.days };
    if (raceBlocked(A.S, 'run', f.id) || halfFirst(f.id, km) || (f.id === 'marathon' && marathonLevel(f.level, km) !== f.level)) return;
    const B = RV.previewBars(A.S, planOf(f, !!$('#runInjured')?.checked), Date.now(), { planFor: runMod.planFor, weekOf: runMod.runningWeek }); if (!B) return;
    box.innerHTML = planPictureHtml(B);
  } catch (e) { console.warn('run preview', e); }
}
/** The whole plan as one picture: a bar a week, tapped to open it. */
function barsHTML(weeks, shown, cur) {
  const B = RV.planBars(weeks); if (!B.weeks.some(w => w.total)) return '';
  return `<div class="run-plan${B.weeks.length > 14 ? ' many' : ''}" id="runPlanBars" role="group" aria-label="Your plan, week by week">${B.weeks.map(w => `<button type="button" class="run-wk${w.n === shown ? ' on' : ''}${w.easier ? ' easier' : ''}" data-runweek="${w.n}"${w.n === shown ? ' aria-current="true"' : ''} aria-label="Week ${w.n}${w.n === cur ? ', this week' : ''}: ${w.total ? `${w.total} ${B.unit}` : 'no runs'}${w.easier ? ', easier week' : ''}">
      ${barHTML(w)}<span class="run-n">${w.n === cur ? `<b>${w.n}</b>` : w.n}</span></button>`).join('')}</div>${keyHTML(B)}`;
}
/** Can the phone record this run? Station work and sprints are ticked off instead. */
const canRecord = x => x.kind === 'run' && (x.km > 0 || x.type === 'runwalk' || x.mins > 0) && !['stations', 'simulation', 'compromised', 'acceleration', 'maxVelocity', 'speedEndurance', 'footwork', 'tempo'].includes(x.type);
const recordedToday = S => (S.sessions || []).some(x => x.runId && !x.runKey && !x.deleted && x.at >= new Date().setHours(0, 0, 0, 0));
const doneBtn = (it, cls) => `<button type="button" class="${cls}" data-rundone="${it.key}" data-km="${it.km || ''}" aria-label="Mark done: ${esc(it.title)}">Done</button>`;
/** Today: one run, its steps and one button. A change or a hold for today is said here, open. */
function todayHTML(S, day, c, state, stop) {
  const guard = todayGuardHTML(S, c.offer);
  const head = t => `<span class="eyebrow">Today</span>${t}`;
  if (stop && !day?.items.some(x => x.done && (x.kind === 'run' || x.wasRun))) return ''; // the card at the top of the page already says there is no run and why
  if (state === 'after') return `<div class="card stack" id="runToday">${head('<b class="run-title">Plan finished</b>')}${guard}</div>`;
  const it = day?.items.find(x => x.kind === 'run' || x.wasRun);
  if (!it || (it.kind === 'rest' && !it.done)) return `<div class="card stack" id="runToday">${head('<b class="run-title">No run today</b>')}${guard}</div>`;
  const waits = stop || c.offer.state === 'ask' || it.held; // on hold (said at the top), her answer first, or no run at all: no button to start
  const act = it.done ? '<span class="run-ok" role="status">Done ✓</span>' : waits ? '' : canRecord(it) && !recordedToday(S) ? '<button type="button" class="cta full" id="runGo">Start run</button>' : doneBtn(it, 'cta full');
  return `<div class="card stack" id="runToday" data-rk="${RV.kindOf(it)}">${head(`<b class="run-title">${dot(it)}${esc(it.title)}</b>`)}${guard}${it.done || stop || it.held || it.changed ? '' : `${paceLine(it)}${blocksHTML(it)}`}${act}</div>`;
}
function nextHTML(weeks) {
  const next = RV.nextRuns(weeks.flatMap(w => w.days), offerDay()); if (!next.length) return '';
  return `<div class="card" id="runNext"><span class="eyebrow">Next</span>${next.map(({ day, x }) => `<button type="button" class="run-row" data-runweek="${x.key.split('-')[0]}" data-runsee="${x.key}"><span class="muted small">${WD[day.weekday]} ${new Date(day.at).getDate()}</span><span>${dot(x)}${esc(x.title)}</span><span class="chev" aria-hidden="true">›</span></button>`).join('')}</div>`;
}
/** Where a run can move to: only the days that keep every rule (js/running.js moveOptions). */
function movesFor(S, key) {
  const today = offerDay(), from = runMod.runningWeek(S, +String(key).split('-')[0])?.days.find(d => d.items.some(x => x.key === key))?.key;
  return from ? runMod.moveOptions(S, key).filter(o => !o.why && moveFits(S, from, o.key, today)) : [];
}
function moveHTML(S, it) {
  const to = movesFor(S, it.key);
  return `<div class="stack run-move" role="group" aria-label="Move ${esc(it.title)}" style="gap:8px">${to.length ? `<div class="run-days">${to.map(o => `<button type="button" class="mchip" data-runto="${o.key}" data-key="${it.key}">${WD[o.weekday]} ${new Date(o.at).getDate()}</button>`).join('')}</div>` : '<span class="small">No other day this week keeps your easy days between hard runs.</span>'}<button type="button" class="linkbtn" data-runmove="">Cancel</button></div>`;
}
/** The plan's notes: anything about pain, heat, rest days or a short start stays open; the rest folds away. */
const SAFETY_NOTE = /\bpain\b|heat|safer|short for|never two days|48 hours|kept under|keeps your running under/i;
function notesHTML(notes) {
  const li = l => `<ul class="small lf-todo">${l.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`, open = notes.filter(n => SAFETY_NOTE.test(n)), rest = notes.filter(n => !SAFETY_NOTE.test(n));
  return `${open.length ? li(open) : ''}${rest.length ? `<details class="run-fold"><summary class="small"><b>About this plan</b></summary>${li(rest)}</details>` : ''}`;
}
function planHTML(stop = '') {
  const S = A.S, R = RUN(), pl = runMod.planFor(S); if (!pl) return '';
  const guards = guardNow().guards, c = { guards, banned: !!runBan(guards), offer: todayOffer(S) }; // a "no running" limit covers every week shown, not only today
  const cur = runMod.weekNumber(R, pl), state = RV.planState(R.plan.startedAt, pl.weeks.length, Date.now());
  const weeks = pl.weeks.map((_, i) => shownWeek(S, i + 1, c)), wk = weeks[Math.min(weeks.length, Math.max(1, view.week || cur)) - 1], add = R.addons || [], today = offerDay();
  const mayMove = (d, it) => !stop && !c.banned && it.kind === 'run' && !it.done && !it.changed && !it.held && d.key >= today;
  const run = (d, it) => {
    const more = [it.detail && !it.changed && !it.realign && !it.held ? `<p class="small">${esc(it.detail)}</p>` : '', it.target && !it.changed ? `<p class="muted small">Target: ${esc([it.target.pace, it.target.effort, it.target.hr].filter(Boolean).join(' · '))}</p>` : '', it.warmup ? `<ol class="small lf-todo">${it.warmup.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''].join('');
    return `<div class="run-sess ${it.done ? 'done' : ''}" data-key="${it.key}"${it.changed ? ' data-changed="1"' : ''}><div class="row"><b>${dot(it)}${esc(it.title)}${it.changed && it.changed !== 'guard' && !it.ban ? ' <span class="pill" style="white-space:nowrap">today only</span>' : ''}</b>${it.ban && it.kind === 'rest' && !it.done ? '' : it.done ? `<button type="button" class="linkbtn" data-rundone="${it.key}" data-km="${it.km || ''}" aria-label="Mark not done: ${esc(it.title)}">Done ✓</button>` : d.key > today ? '' : doneBtn(it, 'ghost')}</div>
        ${(it.changed && it.changed !== 'guard') || it.realign || it.held ? `<span class="small">${esc(it.detail)}</span>` : ''}${it.held ? '' : blocksHTML(it)}${it.gap && !it.changed ? `<span class="small" data-rungap="1">${esc(it.gap)}</span>` : ''}
        ${view.moving === it.key && mayMove(d, it) ? moveHTML(S, it) : ''}
        ${more || mayMove(d, it) ? `<div class="run-foot">${more ? `<details><summary class="small">${it.warmup ? `Warm-up (${it.warmup.mins} min) and pace` : 'Pace'}</summary>${more}</details>` : '<span></span>'}${mayMove(d, it) && view.moving !== it.key ? `<button type="button" class="linkbtn" data-runmove="${it.key}" aria-label="Move ${esc(it.title)} to another day">Move</button>` : ''}</div>` : ''}</div>`;
  };
  const day = d => d.items.length ? `<div class="run-day${d.key === today ? ' today' : ''}"><span class="eyebrow">${WD[d.weekday]} ${new Date(d.at).getDate()}${d.key === today ? ' · today' : ''}</span>${d.items.map(it => it.kind === 'run' || it.wasRun ? run(d, it)
    : `<div class="run-sess ${it.done ? 'done' : ''}"><div class="row"><b>${esc(it.title)}</b>${d.key > today && !it.done ? '' : `<button type="button" class="${it.done ? 'linkbtn' : 'ghost'}" data-rundone="${it.key}" data-km="0" aria-label="${it.done ? 'Mark not done' : 'Mark done'}: runner strength">${it.done ? 'Done ✓' : 'Done'}</button>`}</div>
        <details><summary class="small">Exercises</summary><ul class="small lf-todo">${it.items.map(x => `<li>${esc(x.name)}: ${esc(x.dose)}${x.added ? ' <span class="pill">from your check</span>' : ''}</li>`).join('')}</ul></details></div>`).join('')}</div>` : '';
  const race = R.test && RV.finishTimes(runMod.predict(R.test.distM, R.test.secs, { weeklyKm: runWeekly() || null }), R.test.distM).find(t => t.id === pl.template);
  return `${state === 'before' ? '' : todayHTML(S, state === 'on' ? weeks[cur - 1].days.find(d => d.key === today) : null, c, state, stop)}
    ${stop || c.banned ? '' : nextHTML(weeks)}
    <div class="card stack" id="runPlanCard"><b>${esc(wk.name)}</b>
    ${c.banned ? `<p class="small" id="runBanned" style="margin:0"><b>No running for now.</b> ${esc(runBan(guards).line)}</p>` : ''}
    ${race && !stop && !allOutStop(guardNow()) ? `<p class="small" id="runEstimate" style="margin:0">Estimated ${esc(race.name.toLowerCase())} time today: <b style="white-space:nowrap">${race.text}</b></p>` : ''}
    ${barsHTML(weeks, wk.week, state === 'on' ? cur : 0)}
    <div class="row run-nav"><button type="button" class="linkbtn" data-runweek="${wk.week - 1}" ${wk.week <= 1 ? 'disabled' : ''} aria-label="Previous week">‹</button>
      <p class="small" style="margin:0">Week ${wk.week} of ${wk.of}${wk.week === cur && state === 'on' ? ' (this week)' : ''}${wk.kind !== 'build' ? ` · ${wk.kind}` : ''}${wk.km ? ` · <b style="white-space:nowrap">about ${wk.km} km</b>` : ''}</p>
      <button type="button" class="linkbtn" data-runweek="${wk.week + 1}" ${wk.week >= wk.of ? 'disabled' : ''} aria-label="Next week">›</button></div>
    ${state === 'after' ? '' : realignCard(S, R)}
    ${logCheckHTML(wk)}
    ${loadOfferHTML(wk)}
    <div class="stack" style="gap:8px">${wk.days.map(day).join('')}</div>
    ${add.length ? `<div class="stack" id="runAddons"><b class="small">Added from your checks</b>${add.map(a => `<div class="run-sess"><span class="small">${esc(a.because)}</span><span class="muted small">${esc(addonText(a))}</span><button type="button" class="linkbtn" data-runremove="${esc(a.id)}">Remove</button></div>`).join('')}</div>` : ''}
    ${notesHTML(pl.notes)}${R.plan?.id === 'hyrox' && A.rehearsal ? '<button type="button" class="ghost full" id="runRehearsal">Race rehearsal</button>' : ''}<button type="button" class="linkbtn" id="runPlanStop">Stop this plan</button></div>`;
}

/* ---------- 4-week re-check ---------- */
function recheckHTML() {
  const R = RUN(), due = GP.recheckDue(R, A.S.gaits || []);
  if (!due) return '';
  return `<div class="card stack" id="runRecheck"><span class="eyebrow">Re-check</span><b>${due.ready ? 'Time to film your running again' : `Re-check in ${due.daysLeft} day${due.daysLeft === 1 ? '' : 's'}`}</b>
    <p class="small" style="margin:0">After about 4 weeks of the added drills, film the same way (same place, same pace) and you'll see your numbers side by side.</p>
    ${due.ready ? '<button type="button" class="cta" id="runFilmAgain">Film my running</button>' : ''}</div>`;
}
function compareHTML(r) {
  const R = RUN(), add = (R.addons || []).filter(a => a.source !== 'sprint'); if (!add.length) return '';
  const from = Math.min(...add.map(a => a.gaitAt || a.at)), before = (A.S.gaits || []).find(g => g.mode === 'run' && Math.abs(g.at - from) < 6e4 && g.snap) || (A.S.gaits || []).filter(g => g.mode === 'run' && g.snap && g.at <= from + 6e4).at(-1);
  if (!before || Date.now() - before.at < 14 * 864e5) return '';
  const c = GP.compare(before.snap, GP.snapshot(r)); if (!c.rows.length) return '';
  return `<div class="card stack" id="runCompare"><span class="eyebrow">Before and after</span><b>Since ${new Date(before.at).toLocaleDateString()}</b>
    <table class="small"><thead><tr><th scope="col">Pattern</th><th scope="col">Before</th><th scope="col">Now</th><th scope="col"></th></tr></thead><tbody>${c.rows.map(x => `<tr><td>${esc(x.label)}</td><td>about ${x.before}${x.unit === '°' ? '°' : ''}</td><td>about ${x.after}${x.unit === '°' ? '°' : ''}</td><td>${esc(x.word)}</td></tr>`).join('')}</tbody></table>
    <p class="muted small" style="margin:0">${esc(c.note)}</p></div>`;
}

/* ---------- After a gait check: offer the add-ons ---------- */
export function afterGait(r, demo, box) {
  if (r?.mode !== 'run' || !box) return;
  const R = RUN();
  if (!demo) { const g = (A.S.gaits || []).at(-1); if (g && g.mode === 'run') { g.snap = GP.snapshot(r); A.persist(); } }
  const adds = GP.addonsFor(r, 'gait');
  box.insertAdjacentHTML('beforeend', compareHTML(r) + addonsCard(adds, R, demo));
  lastAdds = adds;
}
let lastAdds = [];
const addonText = a => { const l = GP.addonLines(a); return [...l.drills, ...l.strength].map(x => `${x.name}: ${x.dose}`).join(' · '); };
function addonsCard(adds, R, demo) {
  const wait = view.pending || R.pendingPlan, pending = R.plan || raceBlocked(A.S, 'run', wait?.id) ? null : wait;
  if (!adds.length) return pending ? `<div class="card stack" id="runAddCard"><b>Nothing to add from this check</b><p class="small" style="margin:0">Your plan uses the standard warm-up drills.</p><button type="button" class="cta" id="runBuildPending">Build my plan</button></div>` : '';
  return `<div class="card stack" id="runAddCard"><span class="eyebrow">For your plan</span><b>Drills and strength that match this check</b>
    ${adds.map(a => `<label class="field" style="flex-direction:row;align-items:flex-start;gap:8px"><input type="checkbox" data-runadd="${esc(a.id)}" checked><span><span class="small">${esc(a.because)}</span><br><span class="muted small">${esc(addonText(a))}</span></span></label>`).join('')}
    <p class="muted small" style="margin:0">These are patterns from one phone video. The drills are coaching practice; they may help with the pattern, and they are not a treatment.</p>
    ${demo ? '<p class="muted small" style="margin:0">Demo: nothing is saved.</p>' : `<button type="button" class="cta" id="runAddConfirm">${pending ? 'Add these and build my plan' : R.plan ? 'Add to my plan' : 'Save for my next plan'}</button>`}
    ${pending ? '<button type="button" class="ghost" id="runBuildPending">Build my plan without them</button>' : ''}</div>`;
}

/* ---------- Sprint form check ---------- */
function sprintSheet() {
  sheet(`<h2 class="display h2" id="rsheetTitle">Sprint form check</h2>
    <p class="small" style="margin:0">Film one sprint side-on. The app measures ground contact, flight, step length and rate, your body angle in the first steps and at speed, how high the front knee comes through, and where your foot lands.</p>
    <div class="card stack"><b>How to film it</b><ol class="small lf-todo">${FILMING.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>
    <label class="field">What are you filming?<select id="sprintPhase"><option value="auto">Let the app decide</option><option value="accel">My start (first 10 m)</option><option value="maxv">Top speed (flying)</option></select></label>
    <button type="button" class="cta" id="sprintRecord">Record with the camera</button>
    <div class="grid2"><label class="field slow-pick">Slow-motion video?<select id="sprintSlow"><option value="1">No, normal speed</option><option value="4">Yes, 120 fps</option><option value="8">Yes, 240 fps</option></select></label>
    <label class="field">Upload a video<input id="sprintFile" type="file" accept="video/*"></label></div>
    ${A.DEMO ? '<button type="button" class="ghost" id="sprintDemo">Watch a demo</button>' : ''}
    <button type="button" class="linkbtn" id="runBack">Back to running</button>`);
}
let sprintPhase = 'auto';
export function afterSprint(frames, q, { demo = false, box } = {}) {
  // The demo animation loops across the screen; analyse a clean synthetic run at 120 fps instead.
  if (demo) frames = Array.from({ length: 144 }, (_, i) => ({ t: i * 1000 / 120, px: simulateSprinter(i / 120, sprintPhase === 'accel' ? { lean: 35, thighPeak: 55 } : {}) }));
  const r = analyseSprint(frames, { phase: sprintPhase, heightM: (+A.S.profile?.heightCm || 0) / 100 || null });
  if (!r.ok) { box.innerHTML = `<div id="sprintPage" class="card"><b>No result yet</b><p class="muted small" style="margin:6px 0 0">${esc(r.reason)}</p></div>`; return r; }
  if (!demo) { (A.S.sprints ||= []).push({ at: Date.now(), phase: r.phase, fps: r.fps, metrics: r.metrics, findings: r.findings.filter(f => !f.ok).map(f => f.title), quality: q?.score ?? null }); A.persist(); }
  box.innerHTML = sprintHTML(r, demo);
  return r;
}
export function sprintHTML(r, demo = false) {
  const m = r.metrics, P = r.precision, rows = [
    ['Ground contact', m.contactMs != null ? `about ${m.contactMs} ms${P.contactOk ? '' : ' (rough guide)'}` : '—'], ['Flight', m.flightMs != null ? `about ${m.flightMs} ms${P.contactOk ? '' : ' (rough guide)'}` : '—'],
    ['Step rate', m.stepRate ? `about ${m.stepRate} steps a second` : '—'], ['Step length', m.stepLenM ? `about ${m.stepLenM} m` : m.stepLenLeg ? `about ${m.stepLenLeg} leg lengths` : '—'],
    ...(m.speed ? [['Speed in the zone', `about ${m.speed} m/s`]] : []), ['Trunk angle, first steps', `about ${m.trunkEarly}° forward`], ['Trunk angle, later steps', `about ${m.trunkLate}° forward`],
    ['Front thigh at toe-off', `about ${m.thighAtToeOff}° in front of vertical`], ['Knee fold in swing', `about ${m.heelFold}°`], ['Foot landing', m.footAhead > 0.05 ? `about ${Math.round(m.footAhead * 100)}% of a leg length ahead of the hips` : 'close to under the hips']];
  const adds = GP.addonsFor(r, 'sprint'); lastAdds = adds;
  return `<div id="sprintPage" style="display:contents"><div class="card stack" id="sprintResult"><span class="eyebrow">${r.phase === 'accel' ? 'Acceleration' : 'Top speed'} · ${r.steps.length} steps seen${demo ? ' · demo' : ''}</span><b>Your sprint</b>
    <div class="stack" style="gap:4px">${rows.map(([k, v]) => `<div class="lf-row"><span>${esc(k)}</span><span class="data">${esc(v)}</span></div>`).join('')}</div>
    <p class="muted small" style="margin:0">${esc(P.text)}</p></div>
    ${r.findings.map(f => `<div class="card stack"><b>${esc(f.title)}</b><p class="small" style="margin:0">${esc(f.why)}</p>${f.fix?.length ? `<p class="small" style="margin:0"><b>Try:</b> ${esc(f.fix.join(', '))}</p>` : ''}</div>`).join('')}
    ${addonsCard(adds, RUN(), demo)}</div>`;
}

/* ---------- Drills library ---------- */
function drillsSheet() {
  const card = d => `<details class="card"><summary><b>${esc(d.name)}</b></summary>
    <p class="small">${esc(d.purpose)}</p>${d.how ? `<ol class="small lf-todo">${d.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol>` : ''}<p class="small"><b>Dose:</b> ${esc(d.dose)}</p><p class="muted small" style="margin:0">${esc(d.why)}</p></details>`;
  sheet(`<h2 class="display h2" id="rsheetTitle">Drills and strength for runners</h2>
    <p class="muted small" style="margin:0">Drills rehearse movement; they are coaching practice more than proven fixes. Strength work does more of the heavy lifting for runners.</p>
    <h3 class="small eyebrow">Drills</h3>${DRILLS.map(card).join('')}
    <h3 class="small eyebrow">Strength</h3>${STRENGTH.map(card).join('')}
    <button type="button" class="linkbtn" id="runBack">Back to running</button>`);
}

/* ---------- A plan run marked done (journey brief, additional path, 19 Dec 2026) ----------
 * Reproduced on 22d27c26: Done → Undo → Done left TWO run sessions in S.sessions (Undo removed only the run log), and
 * the distance was always the prescription. Now each completion is one event with a durable id that links the plan
 * revision (the plan's id and start), the plan session key, the run log row and the S.sessions entry. Undo removes
 * exactly those (js/setsync.js then sends the deletion); Done again makes a new event. The distance is what the person
 * says they ran, or the prescription they confirmed (kmSource 'actual' | 'prescribed'). Pure apart from S.run and
 * S.sessions; no DOM. Tested by tests/journey-training.test.mjs. */
export function runDone(S, key, { km = 0, prescribedKm = 0, source = 'prescribed', now = Date.now(), linkRunId = null } = {}) {
  const R = (S.run ||= { test: null, plan: null, done: {}, log: [] }); R.done ||= {}; R.log ||= [];
  if (R.done[key]) return null; // already done: one confirmed run per plan session
  const eventId = `run-${key}-${now.toString(36)}`, planRev = R.plan ? { planId: R.plan.id || null, planStartedAt: R.plan.startedAt || null } : {};
  // A run already recorded with GPS (or imported): the plan session points at it; no second run is added.
  const rec = linkRunId ? (S.sessions || []).find(s => s.runId === linkRunId && !s.runKey) : null;
  if (rec) {
    rec.runKey = key; Object.assign(rec, planRev, prescribedKm > 0 ? { prescribedKm } : {});
    R.done[key] = { at: now, eventId: rec.workoutId, runId: linkRunId, linked: true, ...planRev };
    R.log.push({ at: rec.at, km: +rec.km || 0, key, eventId: rec.workoutId }); R.log = R.log.slice(-400);
    return R.done[key];
  }
  R.done[key] = { at: now, eventId, ...planRev };
  if (km > 0) {
    R.log.push({ at: now, km, key, eventId }); R.log = R.log.slice(-400);
    (S.sessions ||= []).push({ at: now, ex: 'run', name: 'Run', reps: 0, secs: 0, good: 0, guided: true, kind: 'run', km,
      workoutId: eventId, setId: eventId, runKey: key, kmSource: source === 'actual' ? 'actual' : 'prescribed', ...(prescribedKm > 0 ? { prescribedKm } : {}), ...planRev });
  }
  return R.done[key];
}
/** Delete a recorded run and everything it added (29 Dec 2026: only the run itself went, so its training still counted): its
 *  session, its load, and the tick on a plan session linked to it. A session from before runs carried an id is matched by
 *  the run's exact time. Other runs, lifting and ticks made by hand stay. */
export function runDelete(S, id) {
  const r = id != null && (S.runs || []).find(x => x.id === id); if (!r) return false;
  for (const [key, d] of Object.entries(S.run?.done || {})) if (d && typeof d === 'object' && d.linked && d.runId === id) runUndo(S, key);
  if (S.run?.log) S.run.log = S.run.log.filter(l => l?.eventId !== id); // linked in a plan that has been replaced since
  S.runs = S.runs.filter(x => x !== r);
  S.sessions = (S.sessions || []).filter(s => !(s.runId === id || (s.runId == null && s.ex === 'run' && s.kind === 'run' && !s.runKey && s.at === r.at)));
  const i = (S.loads || []).findIndex(l => l?.kind === 'run' && l.at === r.at); if (i >= 0) S.loads.splice(i, 1);
  return true;
}
/** Undo a plan run: removes its done mark, its log row and its session entry. An entry from before 19 Dec 2026 (no
 *  event id) is matched by its plan key in the log and the closest run session within a minute of it. */
export function runUndo(S, key) {
  const R = S.run; const d = R?.done?.[key]; if (!d) return false;
  const eventId = typeof d === 'object' ? d.eventId : null, at = typeof d === 'object' ? d.at : +d;
  // 26 Dec 2026 (audit M07): only the row THIS completion made. The same slot key ("1-0") exists in every plan, so matching
  // by key alone also removed runs from earlier plans. By event id; a linked run also by its own time. An entry from
  // before event ids: the nearest row for the slot, and none when two are equally near (a run is never guessed away).
  const rec = typeof d === 'object' && d.linked ? (S.sessions || []).find(s => s.runId === d.runId && s.runKey === key) : null;
  const logs = (() => {
    const own = (R.log || []).filter(x => x.key === key);
    if (eventId) return own.filter(x => x.eventId === eventId).slice(-1);
    if (rec) return own.filter(x => x.at === rec.at).slice(-1);
    const old = own.filter(x => !x.eventId && x.at >= (+R.plan?.startedAt || 0)); if (!(at > 1e9)) return old.length === 1 ? old : [];
    const gap = x => Math.abs(x.at - at), near = old.filter(x => gap(x) < 60e3).sort((a, b) => gap(a) - gap(b));
    return near.length && (near.length === 1 || gap(near[0]) < gap(near[1])) ? [near[0]] : [];
  })();
  R.log = (R.log || []).filter(x => !logs.includes(x));
  // A linked GPS run stays (the person really ran it); only its link to the plan session goes.
  if (typeof d === 'object' && d.linked) { for (const s of S.sessions || []) if (s.runId === d.runId && s.runKey === key) { delete s.runKey; delete s.prescribedKm; delete s.planId; delete s.planStartedAt; } }
  else if (eventId) S.sessions = (S.sessions || []).filter(s => s.workoutId !== eventId);
  else for (const l of logs) {
    const i = (S.sessions || []).reduce((best, s, j) => s.ex === 'run' && s.kind === 'run' && +s.km === +l.km && Math.abs(s.at - l.at) < 60e3 && (best < 0 || Math.abs(s.at - l.at) < Math.abs(S.sessions[best].at - l.at)) ? j : best, -1);
    if (i >= 0) S.sessions.splice(i, 1);
  }
  delete R.done[key];
  return true;
}
/** Ask what was run: the prescription is one tap; another distance can be typed. */
function runDoneSheet(key, km) {
  const S = A.S, today = new Date(); today.setHours(0, 0, 0, 0);
  const recorded = (S.sessions || []).filter(s => s.runId && !s.runKey && s.at >= today.getTime() && !s.deleted).slice(-2);
  sheet(`<h2 class="display h2" id="rsheetTitle">How far did you run?</h2>
    <p class="small" style="margin:0">Planned: ${esc(km)} km.</p>
    ${recorded.map(r => `<button type="button" class="cta" data-runlink="${esc(r.runId)}" data-key="${esc(key)}" data-km="${esc(km)}">Use the run I recorded: ${esc(r.km)} km</button>`).join('')}
    <button type="button" class="cta" id="runDoneAsPlanned" data-key="${esc(key)}" data-km="${esc(km)}">I ran ${esc(km)} km</button>
    <label class="small" for="runDoneKm">Or enter the distance you ran (km)</label>
    <input id="runDoneKm" type="number" inputmode="decimal" min="0.1" max="100" step="0.1" placeholder="${esc(km)}">
    <button type="button" class="ghost" id="runDoneSave" data-key="${esc(key)}" data-km="${esc(km)}">Save this distance</button>
    <button type="button" class="linkbtn" id="runBack">Back</button>`);
}

/* ---------- Clicks ---------- */
function startPlan(p, addIds = []) {
  const R = RUN();
  if (raceBlocked(A.S, 'run', p.id)) { delete R.pendingPlan; view.pending = null; A.persist(); A.toast(raceWords(A.S)); return false; }
  if (addIds.length && lastAdds.length) GP.applyAddons(R, lastAdds, addIds, { gaitAt: lastRunGait()?.at || Date.now() });
  R.plan = { ...p, startedAt: Date.now() }; R.done = {}; view = { week: null, pending: null, moving: null }; A.persist(); return true;
}
function onClick(e) {
  const S = A.S, R = RUN(), t = e.target, id = t.id;
  if (heldTap(id)) return;
  if (id === 'runTestSave') {
    const kind = +$('#runTestKind').value, secs = kind ? parseClock($('#runTestTime').value) : 720, distM = kind || +$('#runTestDist').value, v = secs && distM > 0 ? runMod.vdot(distM, secs) : null;
    if (!v || v < 15 || v > 90) return A.toast(kind ? 'Enter your time like 25:00.' : 'Enter how many metres you covered in 12 minutes.');
    R.test = { at: Date.now(), kind, distM, secs, vdot: v }; A.persist(); renderRun(); return A.toast('Paces set from your test.');
  }
  if (id === 'runPaceYes' || id === 'runPaceNo') {
    const o = runMod.paceOffer(S); if (!o) return renderRun();
    A.S.run = id === 'runPaceYes' ? runMod.acceptPaceOffer(R, o) : runMod.declinePaceOffer(R); A.persist(); renderRun();
    return A.toast(id === 'runPaceYes' ? 'Paces updated from your run. You can undo it.' : 'Paces kept. No new suggestion for 3 weeks.');
  }
  if (id === 'runPaceUndo' && R.test?.prev) { R.test = R.test.prev; A.persist(); renderRun(); return A.toast('Back to your earlier paces.'); }
  if (id === 'runPlanStart') {
    const f = readForm(); R.injured = $('#runInjured').checked;
    if (raceBlocked(S, 'run', f.id)) return renderRun({ ...f, id: 'general', days: null });
    if (halfFirst(f.id, { weeklyKm: +f.weekly || 0, longest30Km: +f.longest || 0, days: f.days })) return renderRun({ ...f, id: 'half', days: null, halfFirst: true }); // 29 Dec 2026: half first; they tap Start again
    if (f.id === 'marathon' && marathonLevel(f.level, { weeklyKm: +f.weekly || 0, days: f.days }) !== f.level) return renderRun({ ...f, level: 'intermediate', days: null, levelLow: true }); // offered, never started by itself
    const p = planOf(f, R.injured);
    // Offer the 1-minute check first unless there is a recent one (60 days) or the plan is a run-walk start.
    const recent = f.id === 'sprint' ? (S.sprints || []).some(x => Date.now() - x.at < 60 * 864e5) : (S.gaits || []).some(g => g.mode === 'run' && Date.now() - g.at < 60 * 864e5);
    if (!recent && f.id !== 'first5k') { view.pending = p; R.pendingPlan = p; A.persist(); return renderRun(); }
    startPlan(p); return renderRun();
  }
  if (id === 'runSkipFilm') { const p = view.pending || R.pendingPlan; delete R.pendingPlan; if (p) startPlan(p); return renderRun(); }
  if (id === 'runFilmFirst' || id === 'runFilmAgain') {
    if ((view.pending || R.pendingPlan)?.id === 'sprint' && id === 'runFilmFirst') return sprintSheet();
    A.closeSheet(); A.setGaitMode('run'); A.tab('gait'); return A.toast('Side-on, phone at hip height, run at an easy pace. Tap Record when ready.');
  }
  if (id === 'runAddConfirm' || id === 'runBuildPending') {
    const ids = id === 'runAddConfirm' ? [...document.querySelectorAll('[data-runadd]')].filter(x => x.checked).map(x => x.dataset.runadd) : [];
    const p = view.pending || R.pendingPlan;
    if (p) { delete R.pendingPlan; if (startPlan(p, ids)) A.toast(ids.length ? 'Plan built with your added drills.' : 'Plan built.'); return renderRun(); }
    if (ids.length) { GP.applyAddons(R, lastAdds, ids, { gaitAt: lastRunGait()?.at || Date.now() }); A.persist(); A.toast(R.plan ? 'Added to your plan. You can remove them in Running.' : 'Saved. They will be added when you start a plan.'); t.disabled = true; t.textContent = 'Added ✓'; }
    return;
  }
  const rm = t.closest?.('[data-runremove]'); if (rm) { GP.removeAddon(R, rm.dataset.runremove); A.persist(); A.toast('Removed from your plan.'); return renderRun(); }
  const wk = t.closest?.('[data-runweek]'); if (wk && !wk.disabled) { view.week = +wk.dataset.runweek; view.moving = null; redraw(); if (wk.dataset.runsee) document.querySelector(`#runPlanCard [data-key="${wk.dataset.runsee}"]`)?.scrollIntoView?.({ block: 'center' }); return; }
  if (id === 'runGo') { // read again at the tap: a check-in or a result may have changed today's run since this was drawn
    const o = todayOffer(S).offer, was = document.querySelector('#runGuard')?.dataset.reason || ''; if ((o?.reason || '') !== was) { redraw(); return A.toast('Today\'s run has changed. Have a look first.'); }
    A.closeSheet(); return A.recordRun(); }
  const mv = t.closest?.('[data-runmove]'); if (mv) { view.moving = mv.dataset.runmove || null; return redraw(); }
  const to = t.closest?.('[data-runto]');
  if (to) { // checked again at the tap: a hold, a limit or a rest may have come since
    view.moving = null; const day = to.dataset.runto, ok = !runStop(guardNow()) && movesFor(S, to.dataset.key).some(o => o.key === day) && runMod.moveRun(S, to.dataset.key, day);
    if (ok) { A.persist(); try { A.renderToday(); } catch {} } redraw(); return A.toast(ok ? `Moved to ${WD[new Date(`${day}T12:00`).getDay()]}.` : 'That day no longer fits. Nothing moved.');
  }
  if (id === 'runRehearsal') { A.closeSheet(); return A.rehearsal(); }
  if (id === 'runPlanStop') { R.plan = null; R.done = {}; view.week = null; A.persist(); return renderRun(); }
  if (id === 'runMasSave') { const secs = parseClock($('#runMasTime').value), m = runMod.masFrom2k(secs); if (!m || m < 2 || m > 7) return A.toast('Enter your 2 km time like 8:30.'); R.mas = m; A.persist(); return renderRun(); }
  if (id === 'runDrills') return drillsSheet();
  if (id === 'sprintCheck') return sprintSheet();
  if (id === 'runBack') return renderRun();
  if (id === 'sprintRecord' || id === 'sprintDemo') { sprintPhase = $('#sprintPhase')?.value || 'auto'; A.closeSheet(); return A.startLive({ mode: 'sprint', source: id === 'sprintDemo' ? 'demo' : 'camera' }); }
  if (t.id === 'sprintPhase') sprintPhase = t.value;
  const link = t.closest?.('[data-runlink]');
  if (link) { runDone(S, link.dataset.key, { linkRunId: link.dataset.runlink, prescribedKm: +link.dataset.km || 0 }); A.persist(); renderRun(); try { A.renderToday(); } catch {} return A.toast('Linked to the run you recorded.'); }
  if (id === 'runDoneAsPlanned' || id === 'runDoneSave') {
    const key = t.dataset.key, plan = +t.dataset.km || 0, typed = id === 'runDoneSave' ? +String($('#runDoneKm')?.value || '').replace(',', '.') : plan;
    if (!(typed > 0 && typed <= 100)) return A.toast('Enter the distance you ran in km, like 5.2.');
    runDone(S, key, { km: Math.round(typed * 100) / 100, prescribedKm: plan, source: id === 'runDoneSave' && typed !== plan ? 'actual' : 'prescribed' });
    A.persist(); renderRun(); try { A.renderToday(); } catch {}
    return A.toast(`Run saved: ${Math.round(typed * 100) / 100} km.`);
  }
  const rr = t.closest?.('[data-rr][data-rrat="run"]');
  if (rr) { // rest, ease back in or carry on; every answer can be undone (js/run-realign.js)
    const a = realignTap(S, rr.dataset.rr, offerDay(), rr.dataset.since || null, tripForm(rr)); if (!a) return;
    if (a.keep) return A.toast(a.say); // dates that make no sense: the card stays as typed
    askUnwell = a.ask || false;
    if (a.go) { A.closeSheet(); return A.tab(a.go); }
    if (a.saved) { A.persist(); try { A.renderToday(); } catch {} }
    if (a.stop) return A.stop(a.stop); // a warning sign: urgent help now; exercise is already on hold
    redraw(); return a.say ? A.toast(a.say) : undefined;
  }
  const ro = t.closest?.('[data-runoffer]');
  if (ro) { // her choice on today's offered run, for today only (js/run-offer.js)
    const o = todayOffer(S).offer; if (!o) return;
    choose(S, offerDay(), o.reason, ro.dataset.runoffer === 'undo' ? null : ro.dataset.runoffer);
    A.persist(); renderRun(); try { A.renderToday(); } catch {}
    return A.toast(ro.dataset.runoffer === 'accept' ? 'Changed for today. Your plan is the same from tomorrow.' : ro.dataset.runoffer === 'keep' ? 'Keeping your plan today.' : 'Back to the offer.');
  }
  const d = t.closest?.('[data-rundone]');
  if (d) {
    const key = d.dataset.rundone, km = +d.dataset.km || 0;
    if (R.done[key]) { runUndo(S, key); A.toast('Marked not done. The run is removed from your log.'); }
    else if (km > 0) return runDoneSheet(key, km); // a run: ask the distance (or confirm the plan) first
    else runDone(S, key, { km: 0 }); // runner strength: done, no distance
    A.persist(); renderRun(); try { A.renderToday(); } catch {}
  }
}

/** Demo frames for the sprint check (no camera): a sprinter crossing the frame. */
export class SprintDemo {
  constructor(w = 700, h = 520) { this.t0 = null; this.w = w; this.h = h; }
  frame(now) {
    if (this.t0 == null) this.t0 = now;
    const t = ((now - this.t0) / 1000) % 0.9; // re-enter from the left every 0.9 s
    this.px = simulateSprinter(t, { legPx: 120, stepPx: 210, h: this.h, w: this.w }).map(p => ({ ...p, x: p.x - 60 }));
    return this.px;
  }
  drawScene() {}
}
