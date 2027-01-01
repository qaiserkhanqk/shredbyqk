// Fitness Age screen: waist, resting pulse and one question; the nearest age group. 26 Dec 2026 (Longevity brief): the
// question, the rule, the result and the list of checks are the ones Longevity uses (js/fit-ui-parts.js, js/lg-core.js,
// js/lg-history.js). A check typed here is kept in S.fitage, as before; one typed on Longevity stays private.
import * as FA from './fitnessage.js';
import * as H from './lg-history.js';
import * as FQ from './fit-ui-parts.js';
import { pregnantNow, birthNow } from './lifestage.js';
import { measureCamera } from './vitals.js';
import { activityGate } from './activity-gate.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 864e5, WEEK = 7 * DAY;
let ctx; // { S, persist, toast, say, onChange, gate? } gate: today's activity decision with the day plan's own hold in it
let editing = null, asking = null; // the check being corrected, and the one waiting for a second tap to delete
const P = 'fa';

/** Training days per week for the last 4 full weeks (only weeks since they started). */
export function weeksFromLog(sessions = [], now = Date.now()) {
  if (!sessions.length) return [];
  const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // this Monday
  const first = Math.min(...sessions.map(s => s.at)), out = [];
  for (let k = 4; k >= 1; k--) {
    const a = d.getTime() - k * WEEK, b = a + WEEK;
    if (b <= first) continue;
    out.push(new Set(sessions.filter(s => s.at >= a && s.at < b).map(s => new Date(s.at).toDateString())).size);
  }
  return out;
}

// Resting heart rate provenance (20 Dec 2026, pre-launch brief §3). Every reading keeps its true source: 'camera'
// (fingertip on the camera), 'taps' (tap-along pulse), 'manual' (typed into the box), or what an import recorded.
// A reading with no source stays 'unknown': nothing here invents one.
// The rule written in SCIENCE.md "Fitness Age" step 1: "Resting HR is the lowest camera reading in the last 30 days,
// or a fresh one." Only camera readings pre-fill the box; a tap reading is still kept (Body check shows it), and the
// client can type any value. The 30–130 range is the one fitnessage.js missing() already accepts.
export const RHR_DAYS = 30, RHR_MIN = 30, RHR_MAX = 130;
const SOURCES = new Set(['camera', 'taps', 'manual', 'wearable', 'health']);
export const sourceOf = v => (SOURCES.has(v?.source) ? v.source : 'unknown');
const okBpm = b => Number.isFinite(b) && b >= RHR_MIN && b <= RHR_MAX;

/** The reading that pre-fills the box: the lowest valid camera heart rate from the last 30 days (resting is the lowest
 *  you sit at). Future-dated, undated, out-of-range, deleted and non-camera readings are skipped. Ties go to the newest.
 *  Returns { bpm, at, source, latestAt } (latestAt: the newest eligible camera reading) or null. */
export function restingPick(vitals = [], now = Date.now()) {
  let best = null, latestAt = -Infinity;
  for (const v of Array.isArray(vitals) ? vitals : []) {
    if (!v || v.deleted || (v.kind !== 'hr' && v.kind !== 'hrv') || sourceOf(v) !== 'camera') continue;
    const bpm = Math.round(+v.bpm), at = +v.at;
    if (!okBpm(bpm) || !Number.isFinite(at) || at > now || now - at >= RHR_DAYS * DAY) continue;
    latestAt = Math.max(latestAt, at);
    if (!best || bpm < best.bpm || (bpm === best.bpm && at > best.at)) best = { bpm, at, source: 'camera' };
  }
  return best && { ...best, latestAt };
}
/** Back-compatible number form of restingPick. */
export function restingFromVitals(vitals = [], now = Date.now()) { return restingPick(vitals, now)?.bpm ?? null; }

/** What the box starts with: a manual correction the client saved with their latest estimate stays until a newer
 *  camera reading arrives; otherwise the camera rule above; otherwise the heart rate of the latest estimate. */
export function rhrPrefill(S, now = Date.now()) {
  const cam = restingPick(S?.vitals, now), last = FA.visibleTests(S, now).at(-1);
  const lastOk = last && okBpm(+last.rhr);
  if (lastOk && last.rhrSource === 'manual' && (!cam || last.at > cam.latestAt)) return { bpm: +last.rhr, at: last.at, source: 'manual' };
  if (cam) return { bpm: cam.bpm, at: cam.at, source: 'camera' };
  return lastOk ? { bpm: +last.rhr, at: last.at, source: SOURCES.has(last.rhrSource) ? last.rhrSource : 'unknown' } : null;
}
// What is in the box now and where it came from. rhrTyped: the client has typed since the box was last filled, so no
// render may replace it (a late render used to overwrite the box unconditionally).
let rhrNow = null, rhrTyped = false;
function fillRhr(pick) { $('#faRhr').value = pick ? String(pick.bpm) : ''; rhrNow = pick; rhrTyped = false; }

const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
function inputs(rec) {
  const { S } = ctx, p = S.profile || {};
  // A waist under 50 is inches (QK typed 34 into the cm box): convert it, and say so.
  let waist = num($('#faWaist').value);
  if (waist >= 20 && waist < 50) { const cm = Math.round(waist * 2.54); ctx.toast?.(`Read ${waist} as inches: ${cm} cm.`); $('#faWaist').value = cm; waist = cm; }
  return { sex: rec?.inputs.sex || p.sex, age: rec ? rec.inputs.age : p.age ? +p.age : null, waistCm: waist, rhr: num($('#faRhr').value), rhrProtocol: 'seated-rest', activity: FQ.readQuestion($('#faAct'), P) };
}

export function initFitAge(c) {
  ctx = c; ctx.S.fitage ||= [];
  ctx.S.vitals ||= [];
  // A fresh reading is saved with the source it really came from: the measure screen offers tap-along when the
  // camera finds no pulse, and that returns source 'taps' (it used to be saved here as 'camera').
  $('#faRhrBtn').onclick = async () => {
    const r = await measureCamera({ mode: 'hr', title: 'Resting heart rate: sit still for a minute first' });
    const bpm = Math.round(+r?.bpm);
    if (!okBpm(bpm)) return;
    const reading = { at: Date.now(), kind: 'hr', bpm: r.bpm, source: r.source === 'taps' ? 'taps' : 'camera' };
    ctx.S.vitals.push(reading); ctx.persist();
    fillRhr({ bpm, at: reading.at, source: reading.source }); say('');
  };
  $('#faRhr').addEventListener('input', () => { rhrTyped = true; rhrNow = { bpm: parseFloat($('#faRhr').value) || null, at: null, source: 'manual' }; });
  $('#faAct').onchange = () => { FQ.questionChanged($('#faAct'), P); say(''); };
  $('#faHide').onchange = () => { H.setFitHidden(ctx.S, $('#faHide').checked); ctx.persist(); renderFitAge(); ctx.onChange?.(); };
  $('#faHistory').onclick = e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.fitedit) { editing = d.fitedit; asking = null; startEdit(); }
    else if (d.fitdel) { asking = d.fitdel; drawHistory(); $('[data-fitdel2]')?.focus(); }
    else if (d.fitkeep) { asking = null; drawHistory(); }
    else if (d.fitdel2) { H.deleteFit(ctx.S, d.fitdel2); editing = asking = null; ctx.persist(); renderFitAge(); ctx.onChange?.(); ctx.toast('Check deleted.'); }
  };
  $('#faResult').addEventListener('click', e => { // the next step's button, when its place is on this page
    const at = e.target.closest('[data-fitstep]')?.dataset.fitstep; if (!at) return;
    if (at === 'rhr') return void $('#faRhrBtn').click();
    const el = at === 'waist' ? $('#faWaist') : $('#faAct input'); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true });
  });
  $('#faCancel').onclick = () => { editing = null; $('#faWaist').value = ''; rhrTyped = false; renderFitAge(); };
  $('#faGo').onclick = calculate;
  $('#faExtraSave').onclick = saveExtra;
}

const say = m => { $('#faErr').textContent = m; };
const now = () => H.currentFit(ctx.S);
function drawQuestion(a) { $('#faAct').innerHTML = FQ.questionHTML(P, a); }
function drawHistory(c = now()) { const el = $('#faHistory'); el.innerHTML = FQ.checksHTML(c, { asking }); el.hidden = !el.innerHTML; }
/** Today's activity decision, or null (read as a hold) when it cannot be worked out. */
const gateToday = () => { try { return ctx.gate ? ctx.gate() : activityGate(ctx.S); } catch { return null; } };
function drawResult(c = now()) { const el = $('#faResult'); el.innerHTML = FQ.resultHTML(c, FQ.fitStep(ctx.S, c, gateToday())); el.hidden = !el.innerHTML; }
function startEdit() {
  const r = now().history.find(x => x.id === editing); if (!r) { editing = null; return renderFitAge(); }
  $('#faWaist').value = r.inputs.waistCm ?? ''; $('#faRhr').value = r.inputs.rhr ?? ''; rhrTyped = true; drawQuestion(r.inputs.activity); say('');
  $('#faEditing').textContent = `Correcting your check from ${FQ.fmtDay(r.day)}. The date stays the same.`; $('#faEditing').hidden = false; $('#faCancel').hidden = false; $('#faGo').textContent = 'Save the correction';
  $('#faEditing').scrollIntoView({ block: 'center' });
}

export function renderFitAge() {
  if (!ctx) return;
  const { S } = ctx, p = S.profile || {}, c = now(), off = c.result.status === 'hidden', out = c.result.status === 'ineligible';
  editing = null; asking = null;
  $('#faHide').checked = off; $('#faForm').hidden = off || out || !FQ.canSave();
  $('#faEditing').hidden = true; $('#faCancel').hidden = true; $('#faGo').textContent = 'Save my estimate'; say('');
  const from = (c.record || c.previous)?.inputs;
  if (!$('#faWaist').value) $('#faWaist').value = from?.waistCm || p.waistCm || '';
  if (!rhrTyped) { fillRhr(rhrPrefill(S, Date.now())); if (!$('#faRhr').value && from?.rhr) $('#faRhr').value = from.rhr; } // a pulse typed on the private screen is offered too
  $('#faNeed').hidden = !!(p.age && p.sex);
  $('#faPushWrap').hidden = p.sex === 'female';
  drawQuestion(from?.activity); // an answer to this same question is reused; an old Yes or No is not
  $('#faMethod').innerHTML = FQ.methodHTML(p.sex);
  drawResult(c); drawHistory(c);
  if (!FQ.canSave() && !off && !out) { $('#faResult').hidden = false; $('#faResult').insertAdjacentHTML('beforeend', `<p class="small" id="faPaused" style="margin:0">${FQ.READ_ONLY}</p>`); }
}

function calculate() {
  const c = now(); if (c.result.status === 'hidden' || !FQ.canSave()) return;
  const rec = editing ? c.history.find(r => r.id === editing) : null, i = inputs(rec), bad = FQ.problem(i, { pregnant: pregnantNow(ctx.S), postpartum: birthNow(ctx.S) });
  if (bad) { say(bad); return; }
  // The heart rate saved is exactly the one in the box (and in the sum), with where it came from.
  const src = rhrTyped || !rhrNow || Math.round(rhrNow.bpm) !== Math.round(i.rhr) ? 'manual' : sourceOf(rhrNow), at = { now: Date.now(), tz: H.tzOf(ctx.S) };
  const extra = rec && rec.inputs.rhr === i.rhr ? {} : { rhrSource: src, rhrAt: src === 'manual' ? null : rhrNow?.at ?? null };
  if (!H.saveCheck(ctx.S, c, i, rec, at, { shared: true, extra })) { say('This could not be saved. Please check your numbers.'); return; }
  if (!rec) { ctx.S.profile.waistCm = i.waistCm; rhrNow = { bpm: i.rhr, at: src === 'manual' ? at.now : rhrNow?.at ?? null, source: src }; }
  rhrTyped = false; ctx.persist(); renderFitAge(); $('#faResult').scrollIntoView({ block: 'nearest' }); ctx.onChange?.();
  ctx.toast(rec ? 'Correction saved.' : 'Estimate saved.');
}

function saveExtra() {
  const n = $('#faPush').value === '' ? null : +$('#faPush').value, s = $('#faSit').value === '' ? null : +$('#faSit').value;
  const rhr = parseFloat($('#faRhr').value) || null;
  const notes = [FA.rhrNote(rhr), ctx.S.profile.sex !== 'female' ? FA.pushupNote(n) : null, FA.sitRiseNote(s)].filter(Boolean);
  if (!notes.length) { ctx.toast('Add a push-up count or a sit-and-rise score.'); return; }
  const last = (ctx.S.fitage || []).filter(t => t && !t.deleted).at(-1);
  if (last && Date.now() - last.at < 7 * DAY) Object.assign(last, { pushups: n ?? last.pushups, sitRise: s ?? last.sitRise });
  ctx.persist();
  $('#faExtraOut').innerHTML = notes.map(n => `<p class="fa-note ${n.level}" style="margin:0">${esc(n.text)}</p>`).join('');
}
