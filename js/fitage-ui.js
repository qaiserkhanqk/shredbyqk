// Fitness Age screen: three inputs (waist, resting heart rate, activity), one big number, what would make you younger.
// Maths and sources: fitnessage.js and SCIENCE.md "Fitness Age".
import * as FA from './fitnessage.js';
import { fitnessAgeRange } from './longevity.js';
import { measureCamera } from './vitals.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 864e5, WEEK = 7 * DAY;
let ctx; // { S, persist, toast, say, onChange }
let activeOverride = null; // no answer until this assessment is confirmed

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

function inputs() {
  const { S } = ctx, p = S.profile || {};
  // A waist under 50 is inches (QK typed 34 into the cm box): convert it, and say so.
  let waist = parseFloat($('#faWaist').value) || null;
  if (waist >= 20 && waist < 50) { const cm = Math.round(waist * 2.54); ctx.toast?.(`Read ${waist} as inches: ${cm} cm.`); $('#faWaist').value = cm; waist = cm; }
  const rhr = parseFloat($('#faRhr').value) || null;
  const active = activeOverride;
  return { sex: p.sex, age: p.age ? +p.age : null, waistCm: waist, rhr, active };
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
    fillRhr({ bpm, at: reading.at, source: reading.source }); drawActivity();
  };
  $('#faRhr').addEventListener('input', () => { rhrTyped = true; rhrNow = { bpm: parseFloat($('#faRhr').value) || null, at: null, source: 'manual' }; });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-faact]'); if (!b) return;
    activeOverride = b.dataset.faact === 'yes'; drawActivity();
  });
  $('#faHide').onchange = () => {
    (ctx.S.prefs ||= {}).hideFitnessAge = $('#faHide').checked;
    ctx.persist(); renderFitAge(); ctx.onChange?.();
  };
  $('#faGo').onclick = calculate;
  $('#faExtraSave').onclick = saveExtra;
}

function drawActivity() {
  const i = inputs();
  document.querySelectorAll('[data-faact]').forEach(b => {
    const selected = i.active === (b.dataset.faact === 'yes');
    b.classList.toggle('on',selected); b.setAttribute('aria-pressed',String(selected));
  });
  $('#faGo').disabled = i.active === null || !!ctx.S.prefs?.hideFitnessAge;
  $('#faActNote').textContent = i.active === null ? 'Choose an answer for this estimate. A workout log alone cannot confirm it.' : 'Your answer applies to this estimate only.';
}

export function renderFitAge() {
  if (!ctx) return;
  const { S } = ctx, p = S.profile || {}, last = FA.visibleTests(S).at(-1);
  $('#faHide').checked=!!S.prefs?.hideFitnessAge;
  $('#faGo').closest('.card').hidden=$('#faHide').checked;
  activeOverride = null;
  if (!$('#faWaist').value) $('#faWaist').value = last?.waist || S.profile.waistCm || '';
  if (!rhrTyped) fillRhr(rhrPrefill(S, Date.now()));
  $('#faNeed').hidden = !!(p.age && p.sex);
  $('#faPushWrap').hidden = p.sex === 'female';
  drawActivity();
  const live = FA.liveFitAge(FA.visibleTests(S), S.sessions || []);
  if (live) {
    const date = new Date(live.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    show(live, null, 'Last estimate · ' + date + (live.needsUpdate ? '. Review your measurements and confirm activity to update it.' : ''));
  } else { $('#faResult').hidden = true; $('#faResult').textContent=''; }
  renderHistory();
}

function calculate() {
  if(ctx.S.prefs?.hideFitnessAge) return;
  const i = inputs(), miss = FA.missing(i);
  if (i.active === null) miss.push('activity');
  if (miss.length) {
    const words = { sex: 'your sex', age: 'your age (Me → Profile)', waist: 'your waist in cm', rhr: 'your resting heart rate', activity: 'whether you are active' };
    ctx.toast(`Add ${miss.map(m => words[m]).join(', ')} first.`); return;
  }
  const r = FA.fitnessAge(i), prev = FA.visibleTests(ctx.S).at(-1);
  // The heart rate saved is exactly the one in the box (and in the sum), with where it came from.
  const src = rhrTyped || !rhrNow || Math.round(rhrNow.bpm) !== Math.round(i.rhr) ? 'manual' : sourceOf(rhrNow);
  const test = { at: Date.now(), activityConfirmed:true, ...r, age: i.age, sex: i.sex, waist: i.waistCm, rhr: i.rhr, rhrSource: src, rhrAt: src === 'manual' ? null : rhrNow?.at ?? null, active: i.active };
  ctx.S.fitage.push(test); ctx.S.profile.waistCm = i.waistCm; ctx.persist();
  rhrNow = { bpm: i.rhr, at: src === 'manual' ? test.at : test.rhrAt, source: src }; rhrTyped = false;
  show(test, prev, 'Estimate · ' + new Date(test.at).toLocaleDateString()); renderHistory(); activeOverride=null; drawActivity(); ctx.onChange?.();
  ctx.toast('Estimate saved.');
}

function show(t, prev, note = '') {
  const box = $('#faResult'); box.hidden = false;
  const change=prev ? t.fitnessAge-prev.fitnessAge : null;
  // 23 Dec 2026 (audit 04 finding 8): one method. The headline is the nearest age group, as on Longevity; the whole-year
  // figure follows as "as one number", with its range.
  const band = FA.bandOf(t), pb = prev ? FA.bandOf(prev) : null;
  box.innerHTML = `<span class="eyebrow">${esc(note)}</span><div class="fa-big"><span class="num" id="faBand">${esc(FA.bandShort(band) || '')}</span><b>Fitness age group</b></div>
    <p class="small" style="margin:0" id="faBandLine">${esc(band?.label || '')}${Number.isFinite(+t.vo2) ? `, from an estimated fitness of ${(+t.vo2).toFixed(1)} mL/kg/min` : ''}.</p>
    <p class="muted small" id="faOne">As one number: about <span id="faYears">${t.fitnessAge}</span>.</p>${(r => r ? `<p class="muted small">${esc(r.text)}</p>` : '')(fitnessAgeRange({ vo2: t.vo2, sex: t.sex }))}
    <p class="muted small">Activity answer · ${t.active === true?'Yes':t.active === false?'No':'Unavailable'}${t.activityConfirmed?'':' (older record, confirmation unknown)'}</p>
    ${change==null?'':`<p class="small" id="faChange">Since your last estimate: ${pb && band && pb.bands[0] !== band.bands[0] ? `group ${esc(FA.bandShort(pb))} to ${esc(FA.bandShort(band))}` : 'same group'}. A year or two either way is noise.</p>`}
    <p class="muted small">Changing the activity answer can shift the estimate sharply, even when your other measurements stay the same.</p>`;
}

function renderHistory() {
  const T = FA.visibleTests(ctx.S), el = $('#faHistory'); el.textContent='';
  el.hidden = T.length < 2; if (T.length < 2) return;
  const W = 300, H = 70, ages = T.map(t => t.fitnessAge), lo = Math.min(...ages) - 2, hi = Math.max(...ages) + 2;
  const x = i => 10 + i * (W - 20) / (T.length - 1), y = a => 8 + (a - lo) / (hi - lo) * (H - 16);
  el.innerHTML = `<span class="eyebrow">Your estimate over time, as one number</span><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Fitness age trend"><polyline fill="none" stroke="var(--z2)" stroke-width="2.5" points="${T.map((t, i) => `${x(i)},${y(t.fitnessAge)}`).join(' ')}"/>${T.map((t, i) => `<circle cx="${x(i)}" cy="${y(t.fitnessAge)}" r="3.5" fill="var(--z2)"/>`).join('')}</svg>
    <p class="muted small" style="margin:0">${T.map(t => `${new Date(t.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: ${t.fitnessAge}`).join(' · ')}</p>`;
}

function saveExtra() {
  const n = $('#faPush').value === '' ? null : +$('#faPush').value, s = $('#faSit').value === '' ? null : +$('#faSit').value;
  const rhr = parseFloat($('#faRhr').value) || null;
  const notes = [FA.rhrNote(rhr), ctx.S.profile.sex !== 'female' ? FA.pushupNote(n) : null, FA.sitRiseNote(s)].filter(Boolean);
  if (!notes.length) { ctx.toast('Add a push-up count or a sit-and-rise score.'); return; }
  const T = ctx.S.fitage, last = T[T.length - 1];
  if (last && Date.now() - last.at < 7 * DAY) Object.assign(last, { pushups: n ?? last.pushups, sitRise: s ?? last.sitRise });
  ctx.persist();
  $('#faExtraOut').innerHTML = notes.map(n => `<p class="fa-note ${n.level}" style="margin:0">${esc(n.text)}</p>`).join('');
}
