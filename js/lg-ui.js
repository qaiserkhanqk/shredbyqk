// QK Longevity screens (21 Dec 2026, QK Longevity master brief §2): the four results on Longevity / My Health, one next
// action, and a detail for each one tap away. Shown only with LG_FLAGS.overview (js/lg-flags.js); off, nothing here
// runs. Numbers come from js/lg-model.js only. Private: nothing here is sent, synced, shared or logged.
import * as L from './lg-core.js';
import { lgModel, heartInputs, syncBpUrgent, confirmDraw, ageHint, addToDraw, metTreat } from './lg-model.js';
import * as H from './lg-history.js'; // 26 Dec 2026: one dated history per assessment
import * as FQ from './fit-ui-parts.js';
import { pregnantNow, birthNow } from './lifestage.js';
import { simple, stepThrough } from './steps.js'; // 1 Jan 2027: one question at a time
import * as PHYS from './lg-phys-ui.js'; // 26 Dec 2026: the short guided physical check
import { physOn } from './lg-physical.js';
import { activityGate } from './activity-gate.js';
import { monthReview, savePlan } from './lg-month.js';
import { organsHTML } from './organ-list-ui.js'; // 27 Dec 2026: saved blood results by organ, as text
import { providerAge } from './organ-ages.js';
import { organAgesHTML } from './organ-ages-ui.js'; // 31 Dec 2026: ages on that screen (switch organAges)
import * as SIX from './lg-six-ui.js'; // 27 Dec 2026: the six-month plan
import { newestWaist, daysAgo } from './whtr.js'; // 24 Dec 2026: a waist already measured elsewhere is offered here, never the other way round
import { emergencyCalls, tel } from './helpnow.js'; // 26 Dec 2026: the bundled emergency numbers, as links that call
import * as SP from './specialist.js';
import { readLgFlags } from './lg-flags.js';
import { launchFlag } from './launch-flags.js'; // lgEarlier, bioChange (Longevity roadmap, 25 Dec 2026; both off by default)
import { marker } from './bloods.js';
import { WHY_DIFFER } from './sleep-insight.js'; // 23 Dec 2026: one line on why Recovery and today's offer can differ
import { labAsk, DERIVED_NOTE } from './bio-ask.js'; // 23 Dec 2026: what to ask the lab for
import { REGIONS, KG, GRIP_HOW, GRIP_LIMITS, GRIP_SOURCE, region } from './grip-norms.js'; // 23 Dec 2026: grip beside the PURE study ranges
import { saveBloods } from './blood-guard.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = iso => { if (!iso) return ''; const d = new Date(`${iso}T12:00:00Z`); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
const TITLE = { phys: 'Your physical check', bio: 'Biological Age', fit: 'Fitness Age', met: 'Metabolic Health', rec: 'Recovery Health' };
let view = 'overview', demoSpecialist = [], fitEdit = null, fitAsk = null; // fitEdit: the record being corrected
// Actions that open an existing screen (the app's own [data-go] handler navigates); the rest open a detail here.
const SCREEN_OF = { 'add-blood-report': 'bloods', 'add-marker': 'bloods', 'review-results': 'bloods', 'review-blood': 'bloods', urgent: 'bloods', 'check-in': 'today', 'plan-tonight': 'today' };

export const lgOn = (storage, search) => readLgFlags(storage, search).overview === true;

/** A small completion ring (completeness only, never "good health"). */
function ring(have, need, label) {
  const p = need ? Math.max(0, Math.min(1, have / need)) : 0, C = 2 * Math.PI * 15;
  return `<svg class="lg4-ring" viewBox="0 0 36 36" role="img" aria-label="${esc(label)}"><circle cx="18" cy="18" r="15" class="lg4-ring-bg"/><circle cx="18" cy="18" r="15" class="lg4-ring-fg" stroke-dasharray="${(C * p).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 18 18)"/></svg>`;
}
function tileBio(m) {
  const b = m.bio;
  if (b.status === 'hidden') return null;
  if (b.status === 'ready') return { big: `${b.detail.rounded}`, unit: 'years', sub: 'Blood-based estimate', line: `Age on ${fmtDate(b.sampleDate)}: ${b.detail.ageAtDraw}. Based on 9 blood markers.` };
  if (b.status === 'urgent-hold') return { big: '—', sub: 'Withheld', line: 'A result needs attention first. See your blood results.' };
  if (b.status === 'partial') return { big: `${b.coverage.have} of 9`, sub: 'markers confirmed', line: `Missing: ${L.BIO_LABEL[b.coverage.missing[0]]}${b.coverage.missing.length > 1 ? ` and ${b.coverage.missing.length - 1} more` : ''}.`, ring: [b.coverage.have, 9] };
  if (b.status === 'needs-confirmation' && b.reason === 'sample-context') return { big: '—', sub: 'Not shown for this sample', line: 'It was taken when unwell or after hard training.' };
  if (b.status === 'needs-confirmation') return { big: '—', sub: 'Needs review', line: b.reason === 'draw-unconfirmed' ? 'Confirm these results are from one blood draw.' : b.reason === 'age-at-draw' ? 'Confirm your age on the sample date.' : 'One result needs checking against your report.' };
  if (b.status === 'conflict') return { big: '—', sub: 'Two different values', line: 'The same test has two values for one draw. Review them.' };
  if (b.status === 'ineligible') return { big: '—', sub: 'Not available', line: 'This estimate is for ages 20 to 84 at the sample date.' };
  const hist = m.bioHistory.length ? `Last estimate ${m.bioHistory.at(-1).rounded} on ${fmtDate(m.bioHistory.at(-1).date)} (historical).` : 'Add a blood report to see this.';
  return { big: '—', sub: 'No blood results yet', line: hist };
}
function tileFit(m) {
  const f = m.fit; if (f.status === 'hidden') return null;
  if (f.status === 'ready') { const band = f.detail.band; return { big: band ? (band.kind === 'band' ? band.bands[0] : band.kind === 'between' ? band.bands.join(' / ') : band.kind === 'above-highest' ? 'Fitter than 20–29' : 'Below 70+') : '—', unit: band?.kind === 'band' || band?.kind === 'between' ? 'age group' : '', sub: `Estimate, ${fmtDate(f.sampleDate)}`, line: band ? band.label + '.' : 'Age comparison not available over 90.' }; }
  if (f.status === 'partial') return { big: `${f.coverage.have} of 5`, sub: 'answers', line: 'A few questions to estimate it.', ring: [f.coverage.have, 5] };
  if (f.status === 'needs-confirmation') return { big: '—', sub: 'Needs a seated resting pulse', line: 'Sit quietly for 5 minutes, then count your pulse.' };
  if (f.status === 'ineligible') return { big: '—', sub: 'Not available', line: f.reason === 'pregnancy' ? 'Not used during pregnancy.' : 'For adults 20 and over.' };
  if (f.status === 'previous') return { big: '—', sub: 'Previous estimate saved', line: `From ${fmtDate(f.sampleDate)}. Confirm your activity to update it.` };
  if (f.status === 'conflict') return { big: '—', sub: 'Two different results', line: `Both from ${fmtDate(f.sampleDate)}. Choose the right one.` };
  return { big: '—', sub: 'Not estimated yet', line: 'A tape measure, your pulse and one question.' };
}
function tileMet(m) {
  const r = m.met; if (r.status === 'hidden') return null;
  if (r.status === 'ineligible') return { big: '—', sub: 'Not used now', line: r.reason === 'pregnancy' ? 'Not used during pregnancy. Your results stay in Blood results.' : 'For adults.' };
  if (r.status === 'no-data') return { big: '—', sub: 'Five metabolic checks', line: 'Add your results.' };
  if (r.status === 'needs-confirmation') return { big: '—', sub: 'One question left', line: 'Your blood results are here.' };
  // Brief §5 wording: complete → "k of 5 flagged"; incomplete → "n of 5 checked · k flagged". Each said once.
  const full = r.detail.n === 5;
  return { big: full ? `${r.detail.k} of 5` : `${r.detail.n} of 5`, unit: full ? 'flagged' : 'checked', sub: full ? 'All five checked' : `${r.detail.k} flagged so far`,
    line: r.detail.review ? 'Worth going through with a clinician.' : !full ? `Next: ${L.MET_LABEL[r.coverage.missing[0]]}.` : r.detail.k ? 'Open to see which.' : 'None flagged.', strip: true };
}
function tileRec(m) {
  const r = m.rec; if (r.status === 'hidden') return null;
  if (r.status === 'ready') return { big: `${r.value}`, unit: '/100', sub: r.detail.band, line: m.recVs ? `${m.recVs.label}.` : r.detail.label, ring: [r.value, 100], ringLabel: `Recovery Health ${r.value} out of 100` };
  return { big: `${r.coverage.have} of 3`, sub: 'check-ins', line: 'Three full morning check-ins in 7 days give a weekly result.', ring: [r.coverage.have, 3] };
}
function strip(m) {
  const c = m.met.detail?.criteria; if (!c) return '';
  const word = { flagged: 'flagged', clear: 'clear' }, mm = m.mm || {}, labs = m.metLabs || {};
  // 28 Dec 2026: what is saved is always shown, with its date, so nobody is asked for a result the app already has.
  const have = k => (labs[k] ? `${labs[k].value} ${labs[k].unit}, ${fmtDate(labs[k].date)}` : k === 'waist' && mm.waistCm != null ? `${mm.waistCm} cm${mm.waistDate ? `, ${fmtDate(mm.waistDate)}` : ''}` : k === 'bp' && mm.bp?.sys ? `${mm.bp.sys}/${mm.bp.dia ?? '?'}${mm.bp.date ? `, ${fmtDate(mm.bp.date)}` : ''}` : '');
  const why = k => (m.metFar?.[k] ? 'more than 30 days from your blood test' : c[k].by === 'after-birth' ? 'not judged after a birth' : c[k].by === 'treatment-unknown' ? 'waiting for your answer' : c[k].by === 'reference-unknown' ? 'choose a waist reference' : have(k) ? 'needs its date and where it was measured' : 'add');
  // 1 Jan 2027 (QK: "make metabolic health easy"): a missing row is the button that fills it.
  if (simple()) return `<ul class="lg4-strip lg4-rows" aria-label="Five metabolic checks">${L.MET_CRITERIA.map(k => { const done = word[c[k].status], own = k === 'waist' || k === 'bp';
    return `<li data-s="${c[k].status}"><span class="lg4-dot" aria-hidden="true">${c[k].status === 'flagged' ? '!' : c[k].status === 'clear' ? '✓' : ''}</span><span>${esc(L.MET_LABEL[k])}${have(k) ? `<br><span class="small muted">${esc(have(k))}</span>` : ''}${!done && have(k) ? `<br><span class="small">${esc(why(k))}</span>` : ''}</span><button type="button" class="linkbtn" ${own ? `data-lg4add="${k}"` : 'data-go="bloods"'} aria-label="${esc(`${done || have(k) ? 'Change' : 'Add'} ${L.MET_LABEL[k]}`)}">${done ? word[c[k].status] : have(k) ? 'Change' : 'Add'}</button></li>`; }).join('')}</ul>`;
  return `<ul class="lg4-strip" aria-label="Five metabolic checks">${L.MET_CRITERIA.map(k => `<li data-s="${c[k].status}"><span class="lg4-dot" aria-hidden="true">${c[k].status === 'flagged' ? '!' : c[k].status === 'clear' ? '✓' : '?'}</span><span>${esc(L.MET_LABEL[k])}: ${word[c[k].status] || why(k)}${have(k) ? `<br><span class="small muted">${esc(have(k))}</span>` : ''}</span></li>`).join('')}</ul>`;
}
/** One result as a ring (QK, 26 Dec 2026). The ring fills with what is measured, never with "good health"; the five
 *  metabolic checks are five parts, a flagged one in the warning colour. The full sentence stays in the button's name. */
function face(key, t, r) {
  const big = String(t.big);
  if (r.status === 'ready' && key !== 'met') return { mid: big, sub: key === 'bio' ? 'years' : key === 'fit' ? t.unit : r.detail.band, fill: key === 'rec' ? r.value / 100 : 1 };
  if (key === 'met' && r.status !== 'needs-confirmation' && Number.isFinite(r.detail?.n)) { const c = r.detail.criteria || {}; return { mid: r.detail.k ? big && `${r.detail.k}` : `${r.detail.n}/5`, sub: r.detail.k ? 'flagged' : r.detail.n === 5 ? 'all clear' : 'checked', parts: L.MET_CRITERIA.map(k => c[k]?.status || 'unknown') }; }
  if (t.ring) return { mid: `${t.ring[0]}/${t.ring[1]}`, sub: t.sub.replace(' confirmed', ''), fill: t.ring[0] / t.ring[1] };
  if (r.status === 'urgent-hold') return { mid: '!', sub: 'See your result', fill: 0 };
  if (r.status === 'ineligible') return { mid: '–', sub: 'Not available', fill: 0 };
  if (r.status === 'no-data') return { mid: '+', sub: 'Add', fill: 0 };
  return { mid: '?', sub: 'Needs a check', fill: 0 };
}
/** 26 Dec 2026 (audit T01): "call an ambulance" has to call. One link per number, from the numbers the help screen uses. */
export function callsHTML(S) {
  const { calls, note } = emergencyCalls(S);
  return `<div class="help-calls">${calls.map(c => `<a class="${c.first ? 'cta' : 'ghost'} help-call" href="${tel(c.n)}"><span>${esc(c.label)}</span> <span class="num">${esc(c.n)}</span></a>`).join('')}</div>${note ? `<span class="muted small">${esc(note)}</span>` : ''}`;
}
/** Blood pressure safety (js/lg-core.js bpSafety): its own alert, apart from the metabolic count (25 Dec 2026). */
export function bpAlertHTML(m, S = null) {
  const b = m?.bp; if (!b || b.tier === 'none') return '';
  if (b.tier === 'clinician' || b.tier === 'unreadable') return `<div class="alert assess" id="lg4Bp" data-bp="${b.tier}"><b>Blood pressure</b>${b.held ? `<span class="small"><b>${esc(b.held)}</b></span>` : ''}<span class="small">${esc(b.text)}</span></div>`;
  return `<div class="alert urgent" role="alert" id="lg4Bp" data-bp="${b.tier}"><b>${b.tier === 'emergency' ? 'Blood pressure: emergency' : 'Blood pressure: very high reading'}</b><span class="small">${esc(b.text)}</span>
    ${b.tier === 'emergency' ? callsHTML(S) : ''}${b.ask ? `<span class="small"><b>Do you have any of these right now: ${esc(L.BP_SYMPTOMS)}?</b></span><span class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta" data-lg4bpsym="yes">Yes</button><button type="button" class="ghost" data-lg4bpsym="no">No</button></span>` : b.tier === 'severe' || !b.paused ? '<button type="button" class="cta" data-lg4bpsym="yes" id="lg4BpNow">I have symptoms now</button>' : ''}</div>`; // 26 Dec 2026: symptoms can start after a "No", on an old reading, or after a clearance
}
/** The page's own part while no result is open: only the blood pressure alert, when there is one. The four rings are on
 *  Home with every other score (QK, 26 Dec 2026: "all scores on the home page, Longevity is the assessments"). */
export function overviewHTML(m, { S = null } = {}) { return `<section class="lg4" id="lgFour" aria-label="Safety">${bpAlertHTML(m, S)}</section>`; }
/** The four private results for Home's rings: drawn on this screen only, never copied into the shared scores. A hidden
 *  result gives no ring. Something urgent: the Biological Age ring says to see the result, never an age. */
export function homeRings(S, now = Date.now()) {
  const m = lgModel(S, { now, tz: S?.profile?.tz || deviceTz() }), sup = !!m.next.suppressReassurance;
  const bio = sup && m.bio.status === 'ready' ? { big: '—', sub: 'Withheld', line: 'Something needs attention first.' } : tileBio(m);
  return [['fit', tileFit(m)], ['bio', bio], ['met', tileMet(m)], ['rec', tileRec(m)]].filter(([, t]) => t).map(([key, t]) => {
    const f = t.sub === 'Withheld' ? { mid: '!', fill: 0 } : face(key, t, m[key]);
    const word = ringWord(key, m[key], f);
    return { key, word, name: TITLE[key].replace(' Health', ''), mid: /^0\/|^\?$/.test(String(f.mid)) ? '+' : f.mid /* nothing measured yet: never a zero */, fill: f.fill ?? 0, parts: f.parts || null, label: `${TITLE[key]}: ${t.big}${t.unit ? ' ' + t.unit : ''}. ${t.sub}. ${t.line}${word ? ` ${word}.` : ''}` };
  });
}
/** Results the member has hidden, to bring back (at the end of All checks). */
export function hiddenHTML(S) {
  const h = S?.lg?.hidden || {}, m = lgModel(S, { now: Date.now(), tz: S?.profile?.tz || deviceTz() });
  return ['fit', 'bio', 'met', 'rec'].filter(k => h[k] || m[k]?.status === 'hidden').map(k => `<button type="button" class="linkbtn" data-lg4show="${k}">Show ${TITLE[k]}</button>`).join('');
}
export function showResult(S, k) { const h = ((S.lg ||= {}).hidden ||= {}); if (k === 'fit') H.setFitHidden(S, false); delete h[k]; delete h[{ met: 'metab', rec: 'recov' }[k]]; }
function nextWhy(m) {
  const n = m.next;
  if (n.suppressReassurance) return n.why;
  if (n.id === 'clinician-review') return `${m.met.detail.k} of the five metabolic checks are flagged. A clinician can go through them with you.`;
  if (n.id === 'add-marker') return `Your blood report is missing ${L.BIO_LABEL[n.marker]}.`;
  if (n.id === 'review-results') return 'Some blood results need a quick check against your report.';
  if (n.id === 'confirm-age') return 'We need your age on the day of the blood test.';
  if (n.id === 'add-blood-report') return 'Biological Age needs one blood report with 9 markers.';
  if (n.id === 'check-fitness') return 'Five quick answers estimate your aerobic fitness.';
  if (n.id === 'check-in') return 'A morning check-in takes four taps.';
  if (n.id === 'add-input' || n.id === 'add-results') return 'Metabolic Health needs a few measurements.';
  return 'Keep your weekly check-ins going.';
}

/* --------------------------------------------------------------- monthly summary --------------------------------------------------------------- */
// Brief §9 monthly report rules: what was measured, what changed, what is missing. No ranking, no streaks, no blame;
// a week without three full check-ins says so instead of showing a number. Recomputed from the same model, never stored.
/** The private month (js/lg-month.js). 26 Dec 2026: was four overlapping weeks in a list, which could count a day twice. */
export function monthHTML(S, m, { now, tz, lead = null }) {
  const r = monthReview(S, { now, tz, m, lead }), when = x => (x.from?.length ? ` <span class="muted">${esc(x.from.map(fmtDate).join(' and '))}.</span>` : ''), src = x => (x.source ? ` <span class="muted">${esc(x.source)}.</span>` : '');
  return `<details class="fold" id="lgMonth"><summary>Your month</summary>
    ${r.win ? `<p class="small" id="lgMonthWin" style="margin:0"><b>What improved.</b> ${esc(r.win.text)}</p>` : ''}
    ${r.watch ? `<p class="small" id="lgMonthWatch" style="margin:0"><b>To keep an eye on.</b> ${esc(r.watch.text)}</p>` : ''}
    ${!r.win && !r.watch ? '<p class="small" id="lgMonthNone" style="margin:0">Nothing can be compared yet. Below is what you have measured.</p>' : ''}
    <p class="small" id="lgMonthNext" style="margin:0"><b>${r.own ? 'Your next step.' : 'One next step.'}</b> ${esc(r.next)} <button type="button" class="linkbtn" data-lgmonth="edit">Change</button></p>
    <div id="lgMonthEdit" hidden><label class="field">Your own next step this month<input id="lgMonthText" maxlength="120" value="${r.own ? esc(r.next) : ''}"></label><div class="btn-row"><button type="button" class="ghost" data-lgmonth="save">Save</button>${r.own ? '<button type="button" class="linkbtn" data-lgmonth="clear">Use the suggestion</button>' : ''}</div></div>
    <p class="small" id="lgMonthDate" style="margin:0"><b>Look again:</b> ${esc(fmtDate(r.nextDate))}.</p>
    ${r.facts.length || r.missing.length ? `<details class="fold" id="lgMonthMore"><summary class="small">Everything measured, with dates</summary><ul class="small lg4-hist">${r.facts.map(f => `<li>${esc(f.text)}${when(f)}${src(f)}</li>`).join('')}${r.missing.map(f => `<li>${esc(f.text)}</li>`).join('')}</ul></details>` : ''}
    <p class="small muted" style="margin:0">Private to you. It does not rank you against anyone.</p></details>`;
}

/* ------------------------------------------------------------------ details ------------------------------------------------------------------ */
function back() { return `<button type="button" class="back" data-lg4back="1">‹ ${homeward ? 'Home' : 'Back'}</button>`; }
function hideBtn(key) { return `<button type="button" class="linkbtn" data-lg4hide="${key}">Hide ${TITLE[key]}</button>`; }
// The phone's own time zone decides which day a result belongs to (23 Dec 2026: the fallback used to be Karachi for
// everyone, an hour out for members in the UAE). Karachi stays only as the last resort.
const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Karachi'; } catch { return 'Asia/Karachi'; } };
// Biological Age limits, shown with every estimate (23 Dec 2026, audit 04 finding 7; wording from research R2).
export const BIO_LIMITS = 'An estimate from your blood results, based on US research. Anaemia, an infection or a hard training week can throw it off.';
// The short form, inside the Biological Age view only (QK, 26 Dec 2026). Not where an urgent result holds the estimate, where
// the estimate is not offered, or where the sample is already set aside for this reason.
export const BIO_CAVEAT = 'Illness or a hard training week can throw this off.';
const bioCaveat = b => (['hidden', 'urgent-hold', 'ineligible'].includes(b.status) || b.reason === 'sample-context' ? '' : `<p class="muted small" id="lg4BioCaveat" style="margin:0">${BIO_CAVEAT}</p>`);
/** How much of a result has been measured, in a word: these rings fill with what is measured, never with good health
 *  (QK, 26 Dec 2026). Recovery is a score, so it has no word. Nothing measured, or withheld: no word. */
export const RING_WORDS = Object.freeze({ done: 'Done', part: 'Part done' });
export function ringWord(key, r, f) {
  if (key === 'rec' || !r) return '';
  const got = key === 'met' ? (f.parts ? (r.detail?.n || 0) / 5 : 0) : f.fill || 0;
  return got >= 1 ? RING_WORDS.done : got > 0 ? RING_WORDS.part : '';
}
export const BIO_PANEL_NOTE = 'It needs CRP and lymphocyte %. Many local panels leave these out: ask your lab to add both to the same draw.';
// What to ask the lab for, in the lab's own words, for whatever is missing (js/bio-ask.js).
function askHTML(missing) {
  const a = labAsk(missing, id => L.BIO_LABEL[id]); if (!a.tests.length) return '';
  return `<div class="lg4-ask" id="lg4BioAsk"><b>Ask your lab for</b><ol class="small">${a.tests.map(t => `<li>${esc(t.ask)}${t.note ? `<br><span class="muted">${esc(t.note)}</span>` : ''}</li>`).join('')}</ol>
    <p class="small" style="margin:0">${a.rules.map(esc).join(' ')}</p><button type="button" class="ghost" data-lg4copy="${esc(a.text)}">Copy this list</button></div>`;
}
/** What is still missing, by name, with one box to type the first of them. 28 Dec 2026 (QK: "I tap on something, then
 *  another thing opens"): it used to send the member to the long results page to look for a form. */
function missingHTML(cov) {
  const names = cov.missing.map(id => L.BIO_LABEL[id]), id = cov.missing[0], units = marker(id)?.units || [];
  return `<div class="row" style="align-items:center;gap:12px">${ring(cov.have, 9, `${cov.have} of 9 results`)}<div><b>${cov.have} of 9 results</b><br><span class="small" id="lg4BioMissing">Missing: ${esc(names.join(', '))}</span></div></div>
    <div class="grid2"><label class="field">${esc(names[0])} on the same report<input id="lg4Miss" type="text" inputmode="decimal" autocomplete="off"></label><label class="field">Unit<select id="lg4MissU">${units.length > 1 ? '<option value="">Choose</option>' : ''}${units.map(u => `<option value="${esc(u)}">${esc(u)}</option>`).join('')}</select></label></div>
    <p class="small" id="lg4MissErr" role="alert" style="margin:0"></p><button type="button" class="cta" data-lg4miss="${esc(id)}">Save ${esc(names[0])}</button>
    <button type="button" class="linkbtn" data-lg4copy="${esc(labAsk(cov.missing, x => L.BIO_LABEL[x]).text)}">Not on my report: copy what to ask the lab</button>`;
}
/** One question instead of four lists (28 Dec 2026). Shown only while a saved result waits for it. */
function metMedicineHTML(m) {
  const c = m.met.detail?.criteria || {}; if (!Object.values(c).some(x => x.by === 'treatment-unknown')) return '';
  return `<div id="lg4Med"><p style="margin:0 0 8px"><b>Do you take medicine for cholesterol, blood pressure or blood sugar?</b></p><div class="btn-row"><button type="button" class="cta" data-lg4med="no">No, none</button><button type="button" class="ghost" data-lg4med="yes">Yes</button></div></div>`;
}
function bioDetail(m, S) {
  const b = m.bio, col = m.bioCol, cov = b.coverage || { have: 0, need: 9, missing: L.BIO_MARKERS };
  let body = '';
  if (b.status === 'urgent-hold') body = `<div class="alert urgent"><b>A blood result needs attention first</b><span class="small">Open your blood results to see what to do. The estimate is not shown while this is open.</span></div><button type="button" class="cta" data-go="bloods">Open blood results</button>`;
  else if (b.status === 'ready') {
    const a = b.detail.ageAtDraw, v = b.detail.rounded;
    body = `<div class="lg4-cmp" role="img" aria-label="Age on the sample date ${a}. Blood-based estimate ${v}.">
      <div><span class="small muted">Age on ${esc(fmtDate(b.sampleDate))}</span><b>${a}</b></div><div class="lg4-line" aria-hidden="true"></div><div><span class="small muted">Blood-based estimate</span><b>${v}</b></div></div>
`;
  } else if (b.status === 'needs-confirmation' && b.reason === 'sample-context') {
    body = `<p id="lg4BioSample">${esc(b.detail.why)}</p><button type="button" class="cta" data-go="bloods">Open blood results</button>`;
  } else if (b.status === 'needs-confirmation' && b.reason === 'draw-unconfirmed' && col) {
    // 28 Dec 2026: one step. What is missing is said first, so nobody answers a question and is then turned away.
    const miss = cov.missing || [];
    body = `${miss.length ? missingHTML(cov) : ''}
      <label class="field">Your age on ${esc(fmtDate(col.date))}<input id="lg4Age" type="number" inputmode="numeric" min="1" max="120" step="1" value="${ageHint(S, col) ?? ''}"></label>
      <p class="small" id="lg4AgeErr" role="alert" style="margin:0"></p>
      <button type="button" class="${miss.length ? 'ghost' : 'cta'}" data-lg4confirm="${esc(col.date)}">Yes, all from one blood test</button><button type="button" class="linkbtn" data-go="bloods">Check my results</button>`;
  } else if (b.status === 'needs-confirmation' && b.reason === 'age-at-draw' && col) {
    body = `<label class="field">Your age on ${esc(fmtDate(col.date))}<input id="lg4Age" type="number" inputmode="numeric" min="1" max="120" step="1" value="${ageHint(S, col) ?? ''}"></label><button type="button" class="cta" data-lg4age="${esc(col.drawId)}">Save age</button>`;
  } else if (b.status === 'partial') {
    body = missingHTML(cov);
  } else if (b.status === 'no-data') body = `<button type="button" class="cta" data-go="bloods">Add blood report</button>`;
  else body = `<p>${esc(b.status === 'conflict' ? 'The same test has two different values for one draw. Open your results and keep the right one.' : b.status === 'ineligible' ? 'This estimate is offered for ages 20 to 84 at the sample date.' : 'One result needs checking against your report before an estimate can be shown.')}</p><button type="button" class="cta" data-go="bloods">Review results</button>`;
  const changed = b.status === 'ready' && launchFlag('bioChange') ? bioChangeHTML(m.bioChange) : '';
  const hist = m.bioHistory.length ? `<h3 class="lg-sub">Earlier estimates</h3><ul class="lg4-hist">${m.bioHistory.map(p => `<li>${esc(fmtDate(p.date))}: ${p.rounded} (age ${p.ageAtDraw})${b.status !== 'ready' || p.date !== b.sampleDate ? ' · historical' : ''}</li>`).join('')}</ul>` : '';
  const used = col ? `<ul class="small lg4-inputs">${L.BIO_MARKERS.map(id => { const e = col.entries[id]; return `<li>${esc(L.BIO_LABEL[id])}: ${e ? `${esc(e.value ?? e.si)} ${esc(e.unit || marker(id)?.units[0] || '')}` : 'missing'}</li>`; }).join('')}</ul>${Object.keys(col.derived || {}).map(k => `<p class="small muted" data-lg4derived="${k}">${esc(DERIVED_NOTE[k])}</p>`).join('')}` : '';
  const spec = readLgFlags().specialist ? specialistHTML() : '';
  return `${back()}<h2 class="display h2">Biological Age</h2>${body}${bioCaveat(b)}
    ${changed}${hist}${hideBtn('bio')}`;
}
/** "What changed since your last estimate" (js/lg-core.js bioChange; switch bioChange). Names and directions only: the
 *  two estimates are the ones already listed under "Earlier estimates"; no other number is shown. */
export const BIO_CHANGE_NOTE = 'This shows which results moved the formula, not why a result changed. Two blood tests differ a little for ordinary reasons, so a small move is not a change in your body.';
export function bioChangeHTML(ch) {
  if (!ch) return '';
  const names = xs => xs.map(x => esc(x.label)).join(', ');
  const est = ch.estimate.from === ch.estimate.to ? `stayed at ${ch.estimate.to}` : `went from ${ch.estimate.from} to ${ch.estimate.to}`;
  return `<section class="lg4-change" id="lg4BioChange"><h3 class="lg-sub">What changed since your last estimate</h3>
    <p class="small" id="lg4BioChangeLine">Between ${esc(fmtDate(ch.from))} and ${esc(fmtDate(ch.to))} the estimate ${est}.</p>
    <ul class="small lg4-hist">
      ${ch.up.length ? `<li data-lg4ch="up"><b>Pushed it up</b> (biggest first): ${names(ch.up)}.</li>` : ''}
      ${ch.down.length ? `<li data-lg4ch="down"><b>Pushed it down</b> (biggest first): ${names(ch.down)}.</li>` : ''}
      ${ch.same.length ? `<li data-lg4ch="same"><b>No change</b>: ${names(ch.same)}.</li>` : ''}
      ${ch.ageYears > 0 ? `<li data-lg4ch="age">You were ${ch.ageYears} year${ch.ageYears === 1 ? '' : 's'} older at the second sample. In this method each year of age adds to the estimate on its own.</li>` : ''}
    </ul>
    <p class="small muted" id="lg4BioChangeNote">${esc(BIO_CHANGE_NOTE)}</p></section>`;
}
function specialistHTML() {
  // 22 Dec 2026 (one-phone brief §7; rules in js/specialist.js): optional and private, real imports off while safeguards
  // are missing, synthetic examples only, raw genetic files refused, no variants, zero weight in every result.
  const st = SP.importState(), rows = [...SP.SYNTHETIC, ...demoSpecialist].map(SP.describe).filter(Boolean);
  return `<details class="fold" id="lg4Spec"><summary>DNA and specialist reports</summary>
    <p class="small">A genetic test reads the DNA letters. An epigenetic test reads chemical marks that change how cells use them. A normal blood test or a DNA file cannot give an epigenetic age. None of these change the four results here.</p>
    <p class="small" id="lg4SpOptional">Optional. Nothing in the app needs one of these tests.</p>
    <p class="small muted" id="lg4SpState">${esc(st.text)} Entries you type here are a demonstration on this phone only and are not saved.</p>
    ${st.enabled ? '' : `<details class="fold"><summary>What has to be in place first</summary><ul class="small" id="lg4SpMissing">${st.missing.map(m => `<li>${esc(m)}</li>`).join('')}</ul></details>`}
    <button type="button" class="ghost" id="lg4SpImport" ${st.enabled ? '' : 'disabled aria-disabled="true"'}>Add a real report${st.enabled ? '' : ' (not available yet)'}</button>
    <p class="small muted">Raw genetic data files are never read or kept by the app.</p>
    <div class="grid2"><label class="field">Kind<select id="lg4SpKind"><option value="epigenetic">Epigenetic age</option><option value="dunedinpace">DunedinPACE</option><option value="telomere">Telomere length</option><option value="genetic">Genetic test</option></select></label>
      <label class="field">Method or clock<input id="lg4SpMethod" placeholder="e.g. GrimAge v2"></label>
      <label class="field">Result<input id="lg4SpVal" inputmode="decimal"></label><label class="field">Unit<input id="lg4SpUnit" placeholder="years, rate, kb"></label></div>
    <button type="button" class="ghost" data-lg4spec="add">Add (demo)</button>
    <ul class="small" id="lg4SpList">${rows.map(r => `<li>${esc(r.name)}${r.method ? ' · ' + esc(r.method) : ''} · ${esc(r.value)} ${esc(r.unit)}${r.synthetic ? ' · <b>made-up example</b>' : ' · demo, not saved'}<br><span class="muted">${esc(r.note)}</span></li>`).join('')}</ul></details>`;
}
// Grip strength beside the PURE study ranges (js/grip-norms.js, PMID 27104109). A comparison to read, never a score.
function gripHTML(m) {
  const g = m.grip || { status: 'no-value' }, has = g.status !== 'no-value' && g.status !== 'invalid';
  const form = `<div class="grid2"><label class="field">Grip (kg)<input id="lg4GripKg" type="number" inputmode="decimal" min="${KG.min}" max="${KG.max}" step="0.5" value="${has ? g.kg : ''}"></label>
      <label class="field">Compare with<select id="lg4GripRegion"><option value="">Choose a study group</option>${REGIONS.map(r => `<option value="${r.id}"${g.region === r.id ? ' selected' : ''}>${esc(r.label)}${r.where ? ` (${esc(r.where)})` : ''}</option>`).join('')}</select></label></div>
    <p class="small muted" style="margin:0">${esc(GRIP_HOW)}</p><p class="small" id="lg4GripErr" role="alert" style="margin:0"></p><button type="button" class="ghost" data-lg4grip="save">Save grip</button>`;
  return `<section class="lg4-grip" id="lg4Grip">${has ? `<p id="lg4GripLine" data-where="${esc(g.where || '')}">${esc(g.line)}</p>` : ''}<details class="fold"><summary>Grip strength</summary>${form}</details></section>`;
}
/** A waist from the member's own waist log, offered as the starting value of an EMPTY Longevity waist box. Saved only when
 *  she saves the form. One direction: what is typed on this private screen never goes back to the shared log. */
export function waistOffer(S, now = Date.now(), maxDays = 30) {
  // 31 Dec 2026: a waist saved on one Longevity form is offered on the other too (enter once). Both forms are private, so
  // nothing leaves Longevity; the newest dated one wins.
  const own = [...(S?.lg?.fitLog || []).filter(x => !x.deleted && !x.removed).map(x => ({ cm: x.inputs?.waistCm, day: x.day })), { cm: S?.lg?.metab?.waistCm, day: S?.lg?.metab?.waistDate }]
    .filter(x => x.cm >= 50 && x.cm <= 200 && x.day).map(x => ({ cm: x.cm, at: new Date(`${x.day}T12:00`).getTime() })).filter(x => daysAgo(x.at, now) >= 0);
  const w = [newestWaist(S, now), ...own].filter(Boolean).sort((a, b) => b.at - a.at)[0]; if (!w || daysAgo(w.at, now) > maxDays) return null; // [J] 30 days: the same window Metabolic Health allows around a blood draw
  const d = new Date(w.at), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { cm: w.cm, date };
}
/** "Earlier results of the five checks" (switch lgEarlier). Newest first; no comparison. The counts are worked out from the
 *  one dated history (js/lg-history.js metEarlier); fitness and blood pressure have their own lists on these screens. */
export function earlierHTML(rows = []) {
  const xs = (Array.isArray(rows) ? rows : []).filter(r => r && r.date).slice().reverse(); if (!xs.length) return '';
  const old = r => (r.version && r.version !== L.MET_VERSION ? ' · worked out with an earlier method' : '');
  return `<details class="fold" id="lg4Earlier_met"><summary>Earlier results of the five checks (${xs.length})</summary><ul class="small lg4-hist">${xs.map(r => `<li data-lg4earlier="${esc(r.date)}">${esc(fmtDate(r.date))}: ${esc(r.n)} of 5 checked · ${esc(r.k)} flagged${r.flagged?.length ? ` (${r.flagged.map(k => esc(L.MET_LABEL[k] || k)).join(', ')})` : ''}${old(r)}</li>`).join('')}</ul>
    <p class="small muted" style="margin:0">Your own saved results, kept on this phone. The list compares nothing and is not a trend.</p></details>`;
}
const waistNote = o => (o ? `<p class="small muted" data-lgwaistfrom>Waist filled in from your measurement on ${esc(fmtDate(o.date))}. Change it if it is wrong; nothing is saved until you save.</p>` : '');
/** Today's activity decision, or null (read as a hold) when it cannot be worked out. */
const gateToday = (S, gate) => { try { return gate ? gate() : activityGate(S); } catch { return null; } };
function fitDetail(m, S, gate) {
  const c = m.fitNow, rec = fitEdit ? c.history.find(r => r.id === fitEdit) : null, from = rec || c.record || c.previous, i0 = from?.inputs || {};
  const wo = i0.waistCm == null ? waistOffer(S) : null, i = { ...i0, waistCm: i0.waistCm ?? wo?.cm ?? null, age: i0.age ?? (Number.isInteger(+S.profile?.age) && S.profile?.age ? +S.profile.age : null) };
  const num = (id, label, v, extra = '') => `<label class="field">${label}<input id="${id}" type="number" inputmode="decimal" value="${v ?? ''}" ${extra}></label>`;
  const form = m.fit.status === 'ineligible' ? '' : !FQ.canSave() ? `<p class="small" id="lg4FitPaused">${esc(FQ.READ_ONLY)}</p>` : `${rec ? `<p class="small" id="lg4FitEditing"><b>Correcting your check from ${esc(fmtDate(rec.day))}.</b> The date stays the same.</p>` : from ? `<p class="small muted" data-fitfrom>Filled in from ${esc(fmtDate(from.day))}. Change anything that is different today.</p>` : simple() ? '' : '<p class="small">Your waist, your pulse and one question. No hard exercise test needed.</p>'}
    <div class="grid2">${num('lg4FAge', rec ? 'Your age then' : 'Your age today', i.age, 'min="20" max="110" step="1"')}${num('lg4FWaist', 'Waist (cm), tape at the navel', i.waistCm)}${num('lg4FRhr', 'Resting pulse, sitting 5 min', i.rhr)}</div>${waistNote(wo)}
    ${FQ.questionHTML('lg4F', i0.activity)}
    <p class="small" id="lg4FitErr" role="alert" style="margin:0"></p>
    <button type="button" class="cta" data-lg4fit="save">${rec ? 'Save the correction' : 'Save and estimate'}</button>${rec ? '<button type="button" class="linkbtn" data-fitkeep="1">Cancel</button>' : ''}`;
  // With a result showing, the form folds away: the check ends there unless the member wants another.
  const folded = form && m.fit.status === 'ready' && !rec && FQ.canSave() ? `<details class="fold" id="lg4FitAgain"><summary>Do a new check</summary>${form}</details>` : form;
  return `${back()}<h2 class="display h2">Fitness Age</h2><div id="lg4FitRes">${FQ.resultHTML(c, FQ.fitStep(S, c, gateToday(S, gate)))}</div>${folded}
    ${FQ.checksHTML(c, { asking: fitAsk })}
    ${gripHTML(m)}
    ${hideBtn('fit')}`;
}
const SETTING_WORD = { clinic: 'clinic', 'home-protocol': 'home cuff' };
/** Every blood pressure reading with its own date. Nothing is averaged. */
function bpListHTML(S) {
  const xs = H.bpHistory(S).filter(r => r.id).reverse(); if (!xs.length) return '';
  return `<details class="fold" id="lg4BpList"><summary>Your blood pressure readings (${xs.length})</summary><ul class="fq-list">${xs.map(r => `<li><span><b>${esc(r.sys ?? '?')}/${esc(r.dia ?? '?')}</b> mmHg<br><span class="small">${r.date ? esc(fmtDate(r.date)) : 'No date'}${SETTING_WORD[r.setting] ? ` · ${SETTING_WORD[r.setting]}` : ''}</span></span><button type="button" class="linkbtn" data-lg4bpdel="${esc(r.id)}" aria-label="Delete the reading ${esc(r.sys ?? '')} over ${esc(r.dia ?? '')}">Delete</button></li>`).join('')}</ul></details>`;
}
function metDetail(m, S) {
  const day0 = L.localDate(Date.now(), S?.profile?.tz || deviceTz()); // a new number starts as measured today; the date is one tap away (30 Dec 2026)
  const r = m.met, mm0 = m.mm || {}, wo = mm0.waistCm == null ? waistOffer(S) : null, mm = wo ? { ...mm0, waistCm: wo.cm, waistDate: wo.date } : mm0, t = mm.treat || {}, refStart = L.waistRefStart(H.regionAnswer(S), S.profile);
  const tq = (k, label) => `<label class="field">${label}<select id="lg4T_${k}"><option value=""${t[k] == null ? ' selected' : ''}>Not sure</option><option value="yes"${t[k] === true ? ' selected' : ''}>Yes</option><option value="no"${t[k] === false ? ' selected' : ''}>No</option></select></label>`;
  return `${back()}<h2 class="display h2">Metabolic Health</h2>
    ${bpAlertHTML(m, S)}
    ${r.status === 'ineligible' ? `<p>${r.reason === 'pregnancy' ? 'The five checks are not used during pregnancy. Your results stay in Blood results.' : 'The five checks are for adults.'}</p>` : `<p><b>${esc(r.detail?.label || (r.status === 'needs-confirmation' ? 'Your blood results are here' : 'Add your results'))}</b></p>${strip(m)}`}
    ${r.status === 'ineligible' ? '' : metMedicineHTML(m)}
    ${r.detail?.review ? '<p>Worth going through with a doctor.</p>' : ''}
    <details class="fold" id="lg4MetForm"${mm0.waistCm == null && !mm0.bp?.sys && !simple() ? ' open' : ''}><summary>My numbers</summary><div class="grid2">
      <label class="field">Waist reference<select id="lg4Region"><option value="">Not sure</option><option value="south-asian"${(mm.region || refStart) === 'south-asian' ? ' selected' : ''}>South Asian</option><option value="middle-east"${mm.region === 'middle-east' ? ' selected' : ''}>Middle Eastern</option></select></label>
      <label class="field">Waist (cm)<input id="lg4MWaist" type="number" inputmode="decimal" value="${mm.waistCm ?? ''}"></label><label class="field">Waist date<input id="lg4MWaistD" type="date" max="${day0}" value="${mm.waistDate || (mm.waistCm == null ? day0 : '')}"></label>
      <label class="field">Blood pressure top<input id="lg4Sys" type="number" value="${mm.bp?.sys ?? ''}"></label><label class="field">Bottom<input id="lg4Dia" type="number" value="${mm.bp?.dia ?? ''}"></label>
      <label class="field">Where measured<select id="lg4BpSet"><option value="">Choose</option><option value="clinic"${mm.bp?.setting === 'clinic' ? ' selected' : ''}>Clinic or clinician</option><option value="home-protocol"${mm.bp?.setting === 'home-protocol' ? ' selected' : ''}>Home, upper-arm cuff, seated, averaged</option></select></label>
      <label class="field">BP date<input id="lg4BpD" type="date" value="${mm.bp?.date || (mm.bp?.sys == null && mm.bp?.dia == null ? day0 : '')}"></label></div>${waistNote(wo)}
    <details class="fold" id="lg4MetMore"><summary>Medicine</summary>
    <fieldset class="lg4-fs"><legend class="small">Do you take medicine specifically for…</legend><div class="grid2">${tq('tg', 'High triglycerides')}${tq('hdl', 'Low HDL')}${tq('bp', 'High blood pressure')}${tq('glucose', 'High blood sugar')}</div></fieldset></details>
    <button type="button" class="cta" data-lg4met="save">Save</button></details>
    ${bpListHTML(S)}
    ${launchFlag('lgEarlier') ? earlierHTML(H.metEarlier(S, (X, o) => lgModel(X, o).met)) : ''}
    ${hideBtn('met')}`;
}
function recDetail(m) {
  const r = m.rec, c = r.detail?.components;
  return `${back()}<h2 class="display h2">Recovery Health</h2>
    ${r.status === 'ready' ? `<p><b>${r.value} out of 100</b> · ${esc(r.detail.band)}</p>
      <div class="lg4-bars">${[['sleepQ', 'Sleep quality'], ['fatigue', 'Energy'], ['stress', 'Low stress'], ['soreness', 'Low soreness']].map(([k, n]) => `<div class="lg-bar"><span class="lg-bar-top"><b>${n}</b><span class="num">${Math.round(c[k])}</span></span><span class="lg-bar-track" aria-hidden="true"><i style="width:${Math.round(c[k])}%"></i></span></div>`).join('')}</div>`
      : `<p>${r.coverage.have} of 3 check-ins this week.</p>`}
    <button type="button" class="cta" data-go="today">Do today's check-in</button>
    ${hideBtn('rec')}`;
}

/* -------------------------------------------------------------------- render -------------------------------------------------------------------- */
/** Open one part from outside the panel (the page's one leading action, js/lg-lead.js). */
let fitSteps = null, homeward = false, fresh = false; // opened from a ring on Home: Back returns there
/** The Longevity tab itself was tapped: it always opens on its first page (30 Dec 2026: it reopened the last inner page).
 *  A result opened from Home closes, so the tab shows Longevity again (28 Dec 2026: it
 *  stayed on that result for good). The ring opens the tab by the same tap, so its own first arrival is let through. */
export function tabTapped() { if (fresh) { fresh = false; return; } if (view !== 'overview') { fitEdit = fitAsk = null; openView('overview'); } } // 30 Dec 2026: any open page closes, not only one from Home
export function openView(v, { home = false } = {}) { homeward = fresh = home; view = ['bio', 'fit', 'met', 'rec', 'phys', 'six', 'organs'].includes(v) && !(v === 'organs' && !readLgFlags().organList) ? v : 'overview'; if (view === 'phys') PHYS.reset(); SIX.reset(); }
/** The Organs and Six months tiles, each with its own switch. A saved plan keeps its tile when switched off, so it can be deleted. */
export function extraTiles(S, f = readLgFlags()) { return [...(f.organList ? [{ id: 'organs', label: 'Organs and your blood results', act: 'organs' }] : []), ...(f.sixMonths || S?.lg?.six ? [{ id: 'six', label: 'Your six months', act: 'six' }] : [])]; }
/** The Organs page. Ages only with their switch on and never for an under-18, who keeps the page as it was. */
function organsPage(S, tz) { const i = readLgFlags().organAges ? heartInputs(S, { now: Date.now(), tz: tz || S?.profile?.tz || deviceTz() }) : null; return i && !i.minor ? organAgesHTML(S, i, { open: 'heart', reports: (S?.lg?.organReports || []).map(r => providerAge(r, { allowed: SP.importState().enabled })).filter(Boolean) }) : organsHTML(S); }
export const viewOpen = () => view !== 'overview';
export function renderLgFour(host, { S, save = () => {}, go = () => {}, now = Date.now(), tz, lead = null, onDraw = () => {}, camera = null, gate = null } = {}) {
  if (!host) return;
  const m = lgModel(S, { now, tz: tz || S?.profile?.tz || deviceTz() });
  if (m[view]?.status === 'hidden') { view = 'overview'; fitEdit = fitAsk = null; } // hidden from its own screen while open here: the panel closes
  const html = view === 'bio' ? bioDetail(m, S) : view === 'fit' ? fitDetail(m, S, gate) : view === 'met' ? metDetail(m, S) : view === 'rec' ? recDetail(m) : view === 'phys' ? `<div id="lgPhys" class="stack">${PHYS.html(S, { now: Date.now() })}</div>` : view === 'organs' ? `<div id="lgOrgans" class="stack">${back()}${organsPage(S, tz)}</div>` : view === 'six' ? `<div id="lgSix" class="stack">${back()}${SIX.html(S, { now: Date.now(), tz: tz || S?.profile?.tz || deviceTz(), m })}</div>` : overviewHTML(m, { lead: lead?.(m), S });
  host.innerHTML = view === 'overview' ? html : `<section class="card lg4 lg4-detail" id="lgFour" data-lg4view="${view}">${html}</section>`;
  if (view === 'fit' && simple()) { // age (only when it is not known, or a check is being corrected), waist, pulse, then the usual week
    const f = q => host.querySelector(q)?.closest('.field'), age = host.querySelector('#lg4FAge'), known = age?.value && !fitEdit;
    if (known) f('#lg4FAge').classList.add('step-off');
    fitSteps = stepThrough([...(known ? [] : [{ els: [f('#lg4FAge')], about: /your age/i }]), { els: [f('#lg4FWaist'), host.querySelector('[data-lgwaistfrom]')], about: /waist/i }, { els: [f('#lg4FRhr')], about: /pulse/i }, { els: [host.querySelector('#lg4FQ')] }], { save: host.querySelector('[data-lg4fit]'), err: host.querySelector('#lg4FitErr') });
  } else fitSteps = null;
  const rerender = () => { renderLgFour(host, { S, save, go, now: Date.now(), tz, lead, onDraw, camera, gate }); onDraw(); };
  const lg = () => (S.lg ||= {}), at = { now: Date.now(), tz: tz || S?.profile?.tz || deviceTz() };
  const val = id => { const v = host.querySelector('#' + id)?.value; return v === '' || v == null ? null : +v; };
  host.onchange = e => { if (e.target.name === 'lg4FPick') FQ.questionChanged(host, 'lg4F'); if (view === 'phys') PHYS.change(host, e); };
  host.onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    if (view === 'phys' && PHYS.click(host, t, { S, save, rerender, camera })) return;
    if (t.dataset.lgsmoke) { if (t.dataset.lgsmoke === 'ask') delete lg().smokes; else lg().smokes = { v: t.dataset.lgsmoke === 'yes', at: Date.now() }; save(); rerender(); return; }
    if (t.dataset.organ3d) return void globalThis.__qkOrgan3d?.(t.dataset.organ3d);
    if (view === 'six' && SIX.click(host, t, { S, save, rerender, now: at.now, tz: at.tz })) return;
    if (t.dataset.lgmonth) { if (t.dataset.lgmonth === 'edit') { host.querySelector('#lgMonthEdit').hidden = false; host.querySelector('#lgMonthText').focus(); return; } savePlan(S, t.dataset.lgmonth === 'clear' ? '' : host.querySelector('#lgMonthText').value, at); save(); rerender(); const d = host.querySelector('#lgMonth'); if (d) d.open = true; return; }
    if (t.dataset.lg4) { view = t.dataset.lg4; if (view === 'phys') PHYS.reset(); rerender(); host.querySelector('h2')?.setAttribute('tabindex', '-1'); host.querySelector('h2')?.focus();
      if (t.dataset.lg4open) { const el = host.querySelector(t.dataset.lg4open); for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; el?.scrollIntoView({ block: 'center' }); } return; } // straight to the box that is missing
    if (t.dataset.lg4back) { fitEdit = fitAsk = null; const from = view; if (from === 'phys') PHYS.reset(); view = 'overview'; if (homeward) { homeward = false; rerender(); go('today'); return; } rerender(); document.querySelector(`#lgBio [data-lgact="${from}"]`)?.focus(); return; }
    if (t.dataset.lg4hide) { if (t.dataset.lg4hide === 'fit') H.setFitHidden(S, true); else (lg().hidden ||= {})[t.dataset.lg4hide] = true; save(); view = 'overview'; rerender(); return; }
    if (t.dataset.lg4act === 'bp') { view = 'overview'; rerender(); const a = host.querySelector('#lg4Bp'); a?.setAttribute('tabindex', '-1'); a?.focus(); return; } // the reading's own advice, never the form
    if (t.dataset.lg4act) { const id = t.dataset.lg4act; view = ['check-fitness', 'confirm-activity', 'resolve-fitness'].includes(id) ? 'fit' : id === 'confirm-age' ? 'bio' : ['add-input', 'add-results', 'clinician-review'].includes(id) ? 'met' : 'overview'; rerender(); return; }
    if (t.dataset.lg4confirm) {
      const age = val('lg4Age'); if (!Number.isInteger(age)) { const er = host.querySelector('#lg4AgeErr'); if (er) er.textContent = 'Type your age on that day.'; host.querySelector('#lg4Age')?.focus(); return; }
      saveBloods(S, () => confirmDraw(S, m.bioCol, age, { tz: at.tz }), { done: () => { save(); rerender(); } }); return;
    }
    if (t.dataset.lg4add) { const f = host.querySelector('#lg4MetForm'), el = host.querySelector(t.dataset.lg4add === 'bp' ? '#lg4Sys' : '#lg4MWaist'); if (f) f.open = true; el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); return; }
    if (t.dataset.lg4med === 'yes') { const f = host.querySelector('#lg4MetForm'); if (f) { f.open = true; const more = f.querySelector('#lg4MetMore'); if (more) more.open = true; f.querySelector('fieldset')?.scrollIntoView({ block: 'center' }); f.querySelector('#lg4T_tg')?.focus(); } return; }
    if (t.dataset.lg4med === 'no') { const c = H.currentMetab(S, at) || {}, T = c.treat || {}; H.saveMetab(S, { ...c, treat: Object.fromEntries(['tg', 'hdl', 'bp', 'glucose'].map(k => [k, T[k] ?? metTreat(S, T)[k] ?? false])) }, at); save(); rerender(); return; }
    if (t.dataset.lg4miss) {
      saveBloods(S, () => addToDraw(S, m.bioCol, t.dataset.lg4miss, host.querySelector('#lg4Miss')?.value ?? '', host.querySelector('#lg4MissU')?.value ?? ''), { done: r => {
      if (!r.ok) { host.querySelector('#lg4MissErr').textContent = r.error; host.querySelector('#lg4Miss')?.focus(); return; }
      save(); rerender(); } }); return;
    }
    if (t.dataset.lg4age) { const age = val('lg4Age'); if (!Number.isInteger(age)) return; (lg().drawAge ||= {})[t.dataset.lg4age] = age; save(); rerender(); return; }
    if (t.dataset.fitedit) { fitEdit = t.dataset.fitedit; fitAsk = null; rerender(); host.querySelector('#lg4FitEditing')?.scrollIntoView({ block: 'center' }); return; }
    if (t.dataset.fitdel) { fitAsk = t.dataset.fitdel; rerender(); host.querySelector('[data-fitdel2]')?.focus(); return; }
    if (t.dataset.fitstep) { // the next step's button: its box is in the form on this page
      const f = host.querySelector('#lg4FitAgain'); if (f) f.open = true; fitSteps?.to(host.querySelector({ waist: '#lg4FWaist', rhr: '#lg4FRhr' }[t.dataset.fitstep] || '#lg4FQ'));
      const el = host.querySelector({ waist: '#lg4FWaist', rhr: '#lg4FRhr' }[t.dataset.fitstep] || 'input[name="lg4FPick"]'); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); return; }
    if (t.dataset.fitkeep) { fitEdit = fitAsk = null; rerender(); return; }
    if (t.dataset.fitdel2) { H.deleteFit(S, t.dataset.fitdel2, at); fitEdit = fitAsk = null; save(); rerender(); return; }
    if (t.dataset.lg4fit) { if (!FQ.canSave()) return;
      const c = m.fitNow, rec = fitEdit ? c.history.find(r => r.id === fitEdit) : null;
      const i = { sex: rec?.inputs.sex || S.profile?.sex, age: val('lg4FAge'), waistCm: val('lg4FWaist'), rhr: val('lg4FRhr'), rhrProtocol: 'seated-rest', activity: FQ.readQuestion(host, 'lg4F') };
      const bad = FQ.problem(i, { pregnant: pregnantNow(S), postpartum: birthNow(S) }); if (bad) { host.querySelector('#lg4FitErr').textContent = bad; return; }
      H.saveCheck(S, c, i, rec, at); fitEdit = null; save(); rerender(); return;
    }
    if (t.dataset.lg4grip) {
      const kg = val('lg4GripKg'), reg = host.querySelector('#lg4GripRegion')?.value || null, err = host.querySelector('#lg4GripErr');
      if (kg == null || !(kg >= KG.min && kg <= KG.max)) { if (err) err.textContent = `Enter a grip between ${KG.min} and ${KG.max} kg.`; host.querySelector('#lg4GripKg')?.focus(); return; }
      const list = Array.isArray(lg().grip) ? lg().grip : (lg().grip = []), today = L.localDate(now, tz || deviceTz());
      const row = { kg: Math.round(kg * 10) / 10, region: region(reg) ? reg : null, date: today }, same = list.findIndex(x => x.date === today);
      if (same >= 0) list[same] = row; else list.push(row); if (list.length > 60) list.splice(0, list.length - 60);
      save(); rerender(); return;
    }
    if (t.dataset.lg4copy) { const txt = t.dataset.lg4copy; try { navigator.clipboard?.writeText(txt).then(() => { t.textContent = 'Copied'; }, () => {}); } catch {} return; }
    if (t.dataset.lg4met) {
      const tv = k => { const v = host.querySelector('#lg4T_' + k)?.value; return v === 'yes' ? true : v === 'no' ? false : undefined; };
      // A new number is measured today unless its date was changed too: 190/125 typed over an old reading kept the old date,
      // so the warning called it old and dropped "Do not exercise" (independent check, 30 Dec 2026).
      const changed = id => { const e = host.querySelector('#' + id); return !!e && e.defaultValue !== undefined && String(e.value) !== e.defaultValue; };
      const dateOf = (id, nums) => { const v = host.querySelector('#' + id)?.value || null; return nums.every(n => val(n) == null) ? null : nums.some(changed) && !changed(id) ? L.localDate(now, tz || S?.profile?.tz || deviceTz()) : v; };
      H.saveMetab(S, { region: host.querySelector('#lg4Region')?.value || null, waistCm: val('lg4MWaist'), waistDate: dateOf('lg4MWaistD', ['lg4MWaist']),
        bp: { sys: val('lg4Sys'), dia: val('lg4Dia'), setting: host.querySelector('#lg4BpSet')?.value || null, date: dateOf('lg4BpD', ['lg4Sys', 'lg4Dia']) },
        treat: { tg: tv('tg'), hdl: tv('hdl'), bp: tv('bp'), glucose: tv('glucose') } }, at);
      try { syncBpUrgent(S, { now, tz: tz || S?.profile?.tz || deviceTz() }); } catch (e) { console.warn('bp urgent', e); } // a very high reading closes exercise promotion before the save
      save(); rerender(); return;
    }
    if (t.dataset.lg4bpdel) { H.deleteMetab(S, t.dataset.lg4bpdel, at); try { syncBpUrgent(S, at); } catch (e) { console.warn('bp urgent', e); } save(); rerender(); return; }
    if (t.dataset.lg4bpsym) { H.setBpSymptoms(S, t.dataset.lg4bpsym === 'yes', at); try { syncBpUrgent(S, { now, tz: tz || S?.profile?.tz || deviceTz() }); } catch (e) { console.warn('bp urgent', e); } save(); rerender(); return; }
    if (t.dataset.lg4spec) { demoSpecialist.push({ kind: host.querySelector('#lg4SpKind').value, method: host.querySelector('#lg4SpMethod').value.trim(), value: host.querySelector('#lg4SpVal').value, unit: host.querySelector('#lg4SpUnit').value }); rerender(); host.querySelector('#lg4Spec')?.setAttribute('open', ''); return; }
  };
}
export const _resetView = () => { view = 'overview'; demoSpecialist = []; };
