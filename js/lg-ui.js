// QK Longevity screens (21 Dec 2026, QK Longevity master brief §2): the four results on Longevity / My Health, one next
// action, and a detail for each one tap away. Shown only with LG_FLAGS.overview (js/lg-flags.js); off, nothing here
// runs. Numbers come from js/lg-model.js only. Private: nothing here is sent, synced, shared or logged.
import * as L from './lg-core.js';
import { lgModel, syncBpUrgent } from './lg-model.js';
import { newestWaist } from './whtr.js'; // 24 Dec 2026: a waist already measured elsewhere is offered here, never the other way round
import * as SP from './specialist.js';
import { readLgFlags } from './lg-flags.js';
import { launchFlag } from './launch-flags.js'; // lgEarlier, bioChange (Longevity roadmap, 25 Dec 2026; both off by default)
import { visibleTests } from './fitnessage.js'; // the Fitness estimate screen's own saved measurements, offered here (never the other way round)
import { marker } from './bloods.js';
import { WHY_DIFFER } from './sleep-insight.js'; // 23 Dec 2026: one line on why Recovery and today's offer can differ
import { labAsk, DERIVED_NOTE } from './bio-ask.js'; // 23 Dec 2026: what to ask the lab for
import { REGIONS, KG, GRIP_HOW, GRIP_LIMITS, GRIP_SOURCE, region } from './grip-norms.js'; // 23 Dec 2026: grip beside the PURE study ranges

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = iso => { if (!iso) return ''; const d = new Date(`${iso}T12:00:00Z`); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
const TITLE = { bio: 'Biological Age', fit: 'Fitness Age', met: 'Metabolic Health', rec: 'Recovery Health' };
let view = 'overview', demoSpecialist = [];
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
  if (f.status === 'ready') { const band = f.detail.band; return { big: band ? (band.kind === 'band' ? band.bands[0] : band.kind === 'between' ? band.bands.join(' / ') : band.kind === 'above-highest' ? 'Above 20–29' : 'Below 70+') : '—', unit: band?.kind === 'band' || band?.kind === 'between' ? 'age group' : '', sub: 'Aerobic fitness estimate', line: band ? band.label + '.' : 'Age comparison not available over 90.' }; }
  if (f.status === 'partial') return { big: `${f.coverage.have} of 5`, sub: 'answers', line: 'A few questions to estimate it.', ring: [f.coverage.have, 5] };
  if (f.status === 'needs-confirmation') return { big: '—', sub: 'Needs a seated resting pulse', line: 'Sit quietly for 5 minutes, then count your pulse.' };
  if (f.status === 'ineligible') return { big: '—', sub: 'Not available', line: f.reason === 'pregnancy' ? 'Not used during pregnancy.' : 'For adults 20 and over.' };
  return { big: '—', sub: 'Not estimated yet', line: 'Answer 5 short questions.' };
}
function tileMet(m) {
  const r = m.met; if (r.status === 'hidden') return null;
  if (r.status === 'ineligible') return { big: '—', sub: 'Not used now', line: r.reason === 'pregnancy' ? 'Not used during pregnancy. Your results stay in Blood results.' : 'For adults.' };
  if (r.status === 'no-data') return { big: '—', sub: 'Five metabolic checks', line: 'Add your results.' };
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
  const word = { flagged: 'flagged', clear: 'clear', unknown: 'not checked' };
  return `<ul class="lg4-strip" aria-label="Five metabolic checks">${L.MET_CRITERIA.map(k => `<li data-s="${c[k].status}"><span class="lg4-dot" aria-hidden="true">${c[k].status === 'flagged' ? '!' : c[k].status === 'clear' ? '✓' : '?'}</span><span>${esc(L.MET_LABEL[k])}: ${word[c[k].status]}</span></li>`).join('')}</ul>`;
}
function tileHTML(key, t, prominent) {
  if (!t) return '';
  const label = `${TITLE[key]}: ${t.big}${t.unit ? ' ' + t.unit : ''}. ${t.sub}. ${t.line}`;
  return `<button type="button" class="lg4-tile${prominent ? ' lg4-big' : ''}" data-lg4="${key}" aria-label="${esc(label)}">
    <span class="lg4-h">${TITLE[key]}</span>
    <span class="lg4-val">${t.ring ? ring(t.ring[0], t.ring[1], t.ringLabel || `${t.ring[0]} of ${t.ring[1]}`) : ''}<b>${esc(t.big)}</b>${t.unit ? `<small>${esc(t.unit)}</small>` : ''}</span>
    <span class="lg4-sub">${esc(t.sub)}</span><span class="lg4-line">${esc(t.line)}</span></button>`;
}

/** Blood pressure safety (js/lg-core.js bpSafety): its own alert, apart from the metabolic count (25 Dec 2026). */
export function bpAlertHTML(m) {
  const b = m?.bp; if (!b || b.tier === 'none') return '';
  if (b.tier === 'clinician' || b.tier === 'unreadable') return `<div class="alert assess" id="lg4Bp" data-bp="${b.tier}"><b>Blood pressure</b><span class="small">${esc(b.text)}</span></div>`;
  return `<div class="alert urgent" role="alert" id="lg4Bp" data-bp="${b.tier}"><b>${b.tier === 'emergency' ? 'Blood pressure: emergency' : 'Blood pressure: very high reading'}</b><span class="small">${esc(b.text)}</span>
    ${b.ask ? `<span class="small"><b>Do you have any of these right now: ${esc(L.BP_SYMPTOMS)}?</b></span><span class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta" data-lg4bpsym="yes">Yes</button><button type="button" class="ghost" data-lg4bpsym="no">No</button></span>` : ''}</div>`;
}
export function overviewHTML(m, month = '') {
  const sup = !!m.next.suppressReassurance;
  const tb = tileBio(m), tf = tileFit(m), tm = tileMet(m), tr = tileRec(m);
  // An urgent pathway suppresses reassuring age messaging: the Biological Age tile then only says it is withheld.
  const bioT = sup && m.bio.status === 'ready' ? { big: '—', sub: 'Withheld', line: 'Something needs attention first.' } : tb;
  const hiddenKeys = Object.entries({ bio: m.bio, fit: m.fit, met: m.met, rec: m.rec }).filter(([, r]) => r.status === 'hidden').map(([k]) => k);
  return `<section class="card lg4" id="lgFour" aria-labelledby="lgFourH">
    <span class="eyebrow" id="lgFourH">Your four results</span>
    ${bpAlertHTML(m)}
    <div class="lg4-ages">${tileHTML('fit', tf, true)}${tileHTML('bio', bioT, true)}</div>
    <div class="lg4-pair">${tileHTML('met', tm, false)}${tileHTML('rec', tr, false)}</div>
    ${m.next.id !== 'none' ? `<div class="lg4-next" id="lgFourNext"><p class="small" style="margin:0">${esc(nextWhy(m))}</p><button type="button" class="ghost" ${m.next.source === 'bp' ? 'data-lg4act="bp"' : SCREEN_OF[m.next.id] ? `data-go="${SCREEN_OF[m.next.id]}"` : `data-lg4act="${esc(m.next.id)}"`}>${esc(m.next.label)}</button></div>` : ''}
    ${month}${hiddenKeys.length ? `<details class="fold lg4-hidden"><summary class="small">Hidden results (${hiddenKeys.length})</summary>${hiddenKeys.map(k => `<button type="button" class="linkbtn" data-lg4show="${k}">Show ${TITLE[k]} again</button>`).join('')}</details>` : ''}
    <p class="muted small" style="margin:0">Private to you. Estimates from your own records, not a diagnosis.</p></section>`;
}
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
export function monthHTML(S, m, { now, tz }) {
  const weeks = [0, 7, 14, 21].map(off => { const t = L.localDate(now - off * 864e5, tz); return { t, r: L.recoveryHealth(S.readiness || [], { today: t, tz, isEstimate: e => !!e?.est || e?.source === 'one-tap' }) }; });
  const monthAgo = L.localDate(now - 30 * 864e5, tz), bioMonth = m.bioHistory.filter(p => p.date >= monthAgo);
  const fitDate = S.lg?.fit?.date, metDate = S.lg?.metab?.bp?.date || S.lg?.metab?.waistDate;
  return `<details class="fold" id="lgMonth"><summary>Your month</summary>
    <ul class="small lg4-hist">${weeks.map(w => `<li>Week to ${esc(fmtDate(w.t))}: ${w.r.status === 'ready' ? `Recovery Health ${w.r.value} (${esc(w.r.detail.band.toLowerCase())})` : 'not enough full check-ins for a number'}</li>`).join('')}</ul>
    <p class="small" style="margin:0">${bioMonth.length ? `Blood-based estimate this month: ${bioMonth.map(p => `${p.rounded} on ${esc(fmtDate(p.date))}`).join(', ')}.` : 'No new blood report this month.'}
      ${fitDate ? ` Fitness answers last updated ${esc(fmtDate(fitDate))}.` : ' Fitness Age not estimated yet.'}${metDate ? ` Metabolic measurements dated ${esc(fmtDate(metDate))}.` : ''}</p>
    <p class="small muted" style="margin:0">A summary of your own records. It does not rank you against anyone.</p></details>`;
}

/* ------------------------------------------------------------------ details ------------------------------------------------------------------ */
function back() { return `<button type="button" class="back" data-lg4back="1">‹ Your four results</button>`; }
function hideBtn(key) { return `<button type="button" class="linkbtn" data-lg4hide="${key}">Hide ${TITLE[key]}</button>`; }
// The phone's own time zone decides which day a result belongs to (23 Dec 2026: the fallback used to be Karachi for
// everyone, an hour out for members in the UAE). Karachi stays only as the last resort.
const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Karachi'; } catch { return 'Asia/Karachi'; } };
// Biological Age limits, shown with every estimate (23 Dec 2026, audit 04 finding 7; wording from research R2).
export const BIO_LIMITS = 'An estimate from your blood results, based on US research. Anaemia, an infection or a hard training week can throw it off.';
export const BIO_PANEL_NOTE = 'It needs CRP and lymphocyte %. Many local panels leave these out: ask your lab to add both to the same draw.';
// What to ask the lab for, in the lab's own words, for whatever is missing (js/bio-ask.js).
function askHTML(missing) {
  const a = labAsk(missing, id => L.BIO_LABEL[id]); if (!a.tests.length) return '';
  return `<div class="lg4-ask" id="lg4BioAsk"><b>Ask your lab for</b><ol class="small">${a.tests.map(t => `<li>${esc(t.ask)}${t.note ? `<br><span class="muted">${esc(t.note)}</span>` : ''}</li>`).join('')}</ol>
    <p class="small" style="margin:0">${a.rules.map(esc).join(' ')}</p><button type="button" class="ghost" data-lg4copy="${esc(a.text)}">Copy this list</button></div>`;
}
function bioDetail(m, S) {
  const b = m.bio, col = m.bioCol, cov = b.coverage || { have: 0, need: 9, missing: L.BIO_MARKERS };
  let body = '';
  if (b.status === 'urgent-hold') body = `<div class="alert urgent"><b>A blood result needs attention first</b><span class="small">Open your blood results to see what to do. The estimate is not shown while this is open.</span></div><button type="button" class="cta" data-go="bloods">Open blood results</button>`;
  else if (b.status === 'ready') {
    const a = b.detail.ageAtDraw, v = b.detail.rounded;
    body = `<div class="lg4-cmp" role="img" aria-label="Age on the sample date ${a}. Blood-based estimate ${v}.">
      <div><span class="small muted">Age on ${esc(fmtDate(b.sampleDate))}</span><b>${a}</b></div><div class="lg4-line" aria-hidden="true"></div><div><span class="small muted">Blood-based estimate</span><b>${v}</b></div></div>
      <p class="small" id="lg4BioLimits">${esc(BIO_LIMITS)}</p>
      <p class="small muted">${esc(b.explain)} From 9 blood markers on ${esc(fmtDate(b.sampleDate))}. A gap of a few years either way is not a change in your body.</p>`;
  } else if (b.status === 'needs-confirmation' && b.reason === 'sample-context') {
    body = `<p id="lg4BioSample">${esc(b.detail.why)}</p><p class="small muted">You told us this in Blood results. Change the answer there if it is wrong.</p><button type="button" class="cta" data-go="bloods">Open blood results</button>`;
  } else if (b.status === 'needs-confirmation' && b.reason === 'draw-unconfirmed' && col) {
    body = `<p>We found ${cov.have} of the 9 markers on ${esc(fmtDate(col.date))}. Are they all from <b>one</b> blood draw on that day?</p>
      <label class="field">Your age on ${esc(fmtDate(col.date))}<input id="lg4Age" type="number" inputmode="numeric" min="1" max="120" step="1"></label>
      <div class="btn-row"><button type="button" class="cta" data-lg4confirm="${esc(col.date)}">Yes, one blood draw</button><button type="button" class="ghost" data-go="bloods">Check my results</button></div>
      <p class="small muted">Results from different days or different reports are never combined.</p>`;
  } else if (b.status === 'needs-confirmation' && b.reason === 'age-at-draw' && col) {
    body = `<label class="field">Your age on ${esc(fmtDate(col.date))}<input id="lg4Age" type="number" inputmode="numeric" min="1" max="120" step="1"></label><button type="button" class="cta" data-lg4age="${esc(col.drawId)}">Save age</button>`;
  } else if (b.status === 'partial') {
    body = `<div class="row" style="align-items:center;gap:12px">${ring(cov.have, 9, `${cov.have} of 9 markers confirmed`)}<b>${cov.have} of 9 confirmed</b></div>
      <p id="lg4BioMissing">Your report has no ${cov.missing.map(id => esc(L.BIO_LABEL[id])).join(', ')}.</p>${askHTML(cov.missing)}<button type="button" class="cta" data-go="bloods">Add ${esc(L.BIO_LABEL[cov.missing[0]])}</button>`;
  } else if (b.status === 'no-data') body = `<p>Biological Age uses 9 markers from one blood report. Everything else in Longevity works without it.</p>${askHTML(L.BIO_MARKERS)}<button type="button" class="ghost" data-go="bloods">Add blood report</button>`;
  else body = `<p>${esc(b.status === 'conflict' ? 'The same test has two different values for one draw. Open your results and keep the right one.' : b.status === 'ineligible' ? 'This estimate is offered for ages 20 to 84 at the sample date.' : 'One result needs checking against your report before an estimate can be shown.')}</p><button type="button" class="cta" data-go="bloods">Review results</button>`;
  const changed = b.status === 'ready' && launchFlag('bioChange') ? bioChangeHTML(m.bioChange) : '';
  const hist = m.bioHistory.length ? `<h3 class="lg-sub">Earlier estimates</h3><ul class="lg4-hist">${m.bioHistory.map(p => `<li>${esc(fmtDate(p.date))}: ${p.rounded} (age ${p.ageAtDraw})${b.status !== 'ready' || p.date !== b.sampleDate ? ' · historical' : ''}</li>`).join('')}</ul>` : '';
  const used = col ? `<ul class="small lg4-inputs">${L.BIO_MARKERS.map(id => { const e = col.entries[id]; return `<li>${esc(L.BIO_LABEL[id])}: ${e ? `${esc(e.value ?? e.si)} ${esc(e.unit || marker(id)?.units[0] || '')}` : 'missing'}</li>`; }).join('')}</ul>${Object.keys(col.derived || {}).map(k => `<p class="small muted" data-lg4derived="${k}">${esc(DERIVED_NOTE[k])}</p>`).join('')}` : '';
  const spec = readLgFlags().specialist ? specialistHTML() : '';
  return `${back()}<h2 class="display h2">Biological Age</h2>${body}
    <details class="fold"><summary>How it works</summary><p class="small">It gives the age at which US adults in the study had a similar estimated risk. It is not your personal chance of anything, an organ age or a lifespan. It has not been checked in Pakistan or the UAE.</p>
      <p class="small muted">Method: clinical PhenoAge (Levine 2018, PMID 29676998; Liu 2018, PMID 30596641, corrected 2019; ${esc(L.BIO_METHOD)}-${esc(L.BIO_VERSION)}). No blood-based age has been shown to guide care for one person (PMIDs 37657418, 38355974).</p>${used}</details>
    ${changed}${hist}${spec}${hideBtn('bio')}`;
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
  return `<section class="lg4-grip" id="lg4Grip"><h3 class="lg-sub">Grip strength</h3>
    ${has ? `<p id="lg4GripLine" data-where="${esc(g.where || '')}">${esc(g.line)}</p>${g.change ? `<p class="small muted" id="lg4GripChange">${esc(g.change.line)}</p>` : ''}` : '<p class="small">A stronger grip goes with better health in later life. A gym or physio often has the device.</p>'}
    <details class="fold"${has ? '' : ' open'}><summary>${has ? 'Add a new result' : 'Add your grip'}</summary>${form}</details>
    <details class="fold"><summary>Why?</summary><p class="small">Across 17 countries, each 5 kg lower grip went with a higher risk of early death (Leong 2015, PMID 25982160). Grip is a sign of whole-body strength. Training your whole body is what changes it.</p>
      <p class="small">${esc(GRIP_LIMITS)}</p><p class="small muted">Ranges: ${esc(GRIP_SOURCE)} Ages 35 to 70 only.</p></details></section>`;
}
/** A waist from the member's own waist log, offered as the starting value of an EMPTY Longevity waist box. Saved only when
 *  she saves the form. One direction: what is typed on this private screen never goes back to the shared log. */
export function waistOffer(S, now = Date.now(), maxDays = 30) {
  const w = newestWaist(S, now); if (!w || now - w.at > maxDays * 864e5) return null; // [J] 30 days: the same window Metabolic Health allows around a blood draw
  const d = new Date(w.at), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { cm: w.cm, date };
}
/** Age, waist and resting pulse from the member's latest estimate on the Fitness estimate screen (S.fitage), offered as
 *  the starting values here. One direction, like waistOffer: nothing typed on this private screen goes back, and
 *  nothing is saved until she taps Save. [J] 30 days, the same window as waistOffer. Five-star roadmap gap 7. */
export function fitOffer(S, now = Date.now(), maxDays = 30) {
  let t = null; try { t = visibleTests(S, now).at(-1) || null; } catch { t = null; }
  if (!t || now - t.at > maxDays * 864e5) return null;
  const d = new Date(t.at), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const num = (v, lo, hi) => (typeof v === 'number' && v >= lo && v <= hi ? v : null);
  const out = { age: Number.isInteger(t.age) ? t.age : null, waistCm: num(+t.waist, 50, 200), rhr: num(+t.rhr, 30, 130), date }; // the ranges js/lg-core.js fitnessAge accepts
  return out.age == null && out.waistCm == null && out.rhr == null ? null : out;
}
const fitNote = (o, used) => (o && used ? `<p class="small muted" data-lgfitfrom>Filled in from your Fitness estimate of ${esc(fmtDate(o.date))}. Change anything that is wrong; nothing is saved until you save.</p>` : '');
const fitUse = o => `<p class="small" data-lgfitnewer>You measured again on ${esc(fmtDate(o.date))} on the Fitness estimate screen. <button type="button" class="linkbtn" data-lg4fituse="1" data-age="${o.age ?? ''}" data-waist="${o.waistCm ?? ''}" data-rhr="${o.rhr ?? ''}">Use those measurements here</button> Nothing is saved until you save.</p>`;
/** "Earlier results" (switch lgEarlier). Each line repeats what was saved on that day; newest first; no comparison. */
const SETTING_WORD = { clinic: 'clinic', 'home-protocol': 'home cuff' };
export function earlierHTML(kind, rows = [], labels = {}, version = kind === 'fit' ? L.FIT_VERSION : kind === 'met' ? L.MET_VERSION : null) {
  const xs = (Array.isArray(rows) ? rows : []).filter(r => r && r.date).slice().reverse(); if (!xs.length) return '';
  const line = r => kind === 'fit' ? `${r.band ? esc(r.band) : 'No age group shown'} · estimated fitness ${esc(r.ecrf)} mL/kg/min${r.waistCm != null ? ` · waist ${esc(r.waistCm)} cm` : ''}${r.rhr != null ? ` · resting pulse ${esc(r.rhr)}` : ''}`
    : kind === 'bp' ? `${esc(r.sys)}/${esc(r.dia)} mmHg${r.setting ? ` · ${SETTING_WORD[r.setting]}` : ''}${r.dated ? '' : ' · saved that day, no date given for the reading'}`
    : `${r.n} of 5 checked · ${r.k} flagged${r.flagged?.length ? ` (${r.flagged.map(k => esc(labels[k] || k)).join(', ')})` : ''}`;
  const title = kind === 'fit' ? 'Earlier results' : kind === 'bp' ? 'Earlier blood pressure readings' : 'Earlier results of the five checks';
  // A row kept under an earlier version of the method is still the member's record, and is marked so it is not read
  // as comparable with today's.
  const old = r => (version && r.version && r.version !== version ? ' · worked out with an earlier method' : '');
  return `<details class="fold" id="lg4Earlier_${kind}"><summary>${title} (${xs.length})</summary><ul class="small lg4-hist">${xs.map(r => `<li data-lg4earlier="${esc(r.date)}">${esc(fmtDate(r.date))}: ${line(r)}${old(r)}</li>`).join('')}</ul>
    <p class="small muted" style="margin:0">Your own saved results, kept on this phone. The list compares nothing and is not a trend.</p></details>`;
}
const waistNote = o => (o ? `<p class="small muted" data-lgwaistfrom>Waist filled in from your measurement on ${esc(fmtDate(o.date))}. Change it if it is wrong; nothing is saved until you save.</p>` : '');
function fitDetail(m, S) {
  const f = m.fit, i0 = S.lg?.fit || {}, wo = i0.waistCm == null ? waistOffer(S) : null;
  // One Fitness Age record (gap 7): an empty form starts from the Fitness estimate screen's latest measurements; a saved
  // form that is older than them offers them with one tap. Either way nothing is stored until Save.
  const fo = fitOffer(S), empty = i0.age == null && i0.waistCm == null && i0.rhr == null, pre = empty && fo ? fo : null;
  const newer = !empty && fo && (!i0.date || fo.date > i0.date) && (fo.age !== i0.age || fo.waistCm !== i0.waistCm || fo.rhr !== i0.rhr) ? fo : null;
  const i = { ...i0, ...(wo ? { waistCm: wo.cm } : {}), ...(pre ? { age: pre.age ?? i0.age, rhr: pre.rhr ?? i0.rhr, ...(wo ? {} : { waistCm: pre.waistCm ?? i0.waistCm }) } : {}) }, a = i.activity || {};
  const res = f.status === 'ready' ? `<p><b>${esc(f.detail.band ? f.detail.band.label : 'Age comparison not available')}</b></p>
      <p class="small muted">Estimated aerobic fitness ${f.detail.ecrf.toFixed(1)} mL/kg/min on ${esc(fmtDate(f.sampleDate))}, age ${f.detail.age}. ${f.detail.outsideOutcomeAges ? 'The study linking this estimate to health was in adults 30 to 74.' : ''}</p>` : '';
  const num = (id, label, v, extra = '') => `<label class="field">${label}<input id="${id}" type="number" inputmode="decimal" value="${v ?? ''}" ${extra}></label>`;
  return `${back()}<h2 class="display h2">Fitness Age</h2>${res}
    <p class="small">Five answers estimate your aerobic fitness and compare it with healthy adults' averages by age group. No hard exercise test needed.</p>
    <div class="grid2">${num('lg4FAge', 'Your age today', i.age, 'min="20" max="110" step="1"')}${num('lg4FWaist', 'Waist (cm), tape at the navel', i.waistCm)}${num('lg4FRhr', 'Resting pulse, sitting 5 min', i.rhr)}</div>${waistNote(wo)}${fitNote(pre, pre && (pre.age != null || pre.rhr != null || (!wo && pre.waistCm != null)))}${newer ? fitUse(newer) : ''}
    <fieldset class="lg4-fs"><legend class="small">In a usual week over the past year</legend><div class="grid2">
      ${num('lg4FMd', 'Days with 30+ min moderate activity', a.modDays, 'min="0" max="7"')}${num('lg4FMm', 'Minutes on those days', a.modMinPerDay)}
      ${num('lg4FVd', 'Days with 20+ min hard activity', a.vigDays, 'min="0" max="7"')}${num('lg4FVm', 'Minutes on those days', a.vigMinPerDay)}</div></fieldset>
    <button type="button" class="cta" data-lg4fit="save">Save and estimate</button>
    ${launchFlag('lgEarlier') ? earlierHTML('fit', S.lg?.fitHistory) : ''}
    ${gripHTML(m)}
    <details class="fold"><summary>How it works</summary><p class="small">Your answers give an estimated fitness. It is compared with healthy Norwegian adults of your sex, and the nearest age group is shown. It is not a medical test and does not clear you for exercise.</p><p class="small muted">Equation: Nauman 2017, Mayo Clinic Proceedings (PMID 27866655), adults 30 to 74. Group averages: Loe 2013, PLoS One (PMID 23691196). Showing the nearest group is our own convention.</p></details>${hideBtn('fit')}`;
}
function metDetail(m, S) {
  const r = m.met, mm0 = S.lg?.metab || {}, wo = mm0.waistCm == null ? waistOffer(S) : null, mm = wo ? { ...mm0, waistCm: wo.cm, waistDate: wo.date } : mm0, t = mm.treat || {}, refStart = L.waistRefStart(S.lg?.metab, S.profile);
  const tq = (k, label) => `<label class="field">${label}<select id="lg4T_${k}"><option value=""${t[k] == null ? ' selected' : ''}>Not sure</option><option value="yes"${t[k] === true ? ' selected' : ''}>Yes</option><option value="no"${t[k] === false ? ' selected' : ''}>No</option></select></label>`;
  return `${back()}<h2 class="display h2">Metabolic Health</h2>
    ${bpAlertHTML(m)}
    ${r.status === 'ineligible' ? `<p>${r.reason === 'pregnancy' ? 'The five checks are not used during pregnancy. Your results stay in Blood results.' : 'The five checks are for adults.'}</p>` : `<p><b>${esc(r.detail?.label || 'Add your results')}</b></p>${strip(m)}`}
    ${r.detail?.review ? '<p>Three or more checks are flagged. That is worth going through with a clinician.</p>' : ''}
    ${r.detail?.criteria?.bp?.by === 'treatment' ? '<p class="small">Taking medicine for blood pressure counts in this method, even when your reading is in range.</p>' : ''}
    <p class="small">Fasting triglycerides, HDL and glucose come from your newest confirmed blood draw. Waist and blood pressure should be within 30 days of it.</p>
    <div class="grid2"><label class="field">Waist reference<select id="lg4Region"><option value="">Not sure</option><option value="south-asian"${(mm.region || refStart) === 'south-asian' ? ' selected' : ''}>South Asian</option><option value="middle-east"${mm.region === 'middle-east' ? ' selected' : ''}>Middle Eastern</option></select>${refStart ? '<span class="muted small" id="lg4RegionNote">Started on South Asian because you chose Pakistan at sign-up. Change it if another fits you better. It counts once you save.</span>' : ''}</label>
      <label class="field">Waist (cm)<input id="lg4MWaist" type="number" inputmode="decimal" value="${mm.waistCm ?? ''}"></label><label class="field">Waist date<input id="lg4MWaistD" type="date" value="${mm.waistDate || ''}"></label>
      <label class="field">Blood pressure top<input id="lg4Sys" type="number" value="${mm.bp?.sys ?? ''}"></label><label class="field">Bottom<input id="lg4Dia" type="number" value="${mm.bp?.dia ?? ''}"></label>
      <label class="field">Where measured<select id="lg4BpSet"><option value="">Choose</option><option value="clinic"${mm.bp?.setting === 'clinic' ? ' selected' : ''}>Clinic or clinician</option><option value="home-protocol"${mm.bp?.setting === 'home-protocol' ? ' selected' : ''}>Home, upper-arm cuff, seated, averaged</option></select></label>
      <label class="field">BP date<input id="lg4BpD" type="date" value="${mm.bp?.date || ''}"></label></div>${waistNote(wo)}
    <fieldset class="lg4-fs"><legend class="small">Do you take medicine specifically for…</legend><div class="grid2">${tq('tg', 'High triglycerides')}${tq('hdl', 'Low HDL')}${tq('bp', 'High blood pressure')}${tq('glucose', 'High blood sugar')}</div></fieldset>
    <button type="button" class="cta" data-lg4met="save">Save</button>
    ${launchFlag('lgEarlier') ? earlierHTML('bp', S.lg?.bpHistory) + earlierHTML('met', S.lg?.metHistory, L.MET_LABEL) : ''}
    <details class="fold"><summary>How it works</summary><p class="small">The five checks of the 2009 harmonised statement (Alberti et al.). Each is flagged, clear or not checked. A missing check is never counted as clear. It is a screen for a clinician to review, not a diagnosis or a percentage.</p></details>${hideBtn('met')}`;
}
function recDetail(m) {
  const r = m.rec, c = r.detail?.components;
  return `${back()}<h2 class="display h2">Recovery Health</h2>
    ${r.status === 'ready' ? `<p><b>${r.value} out of 100</b> · ${esc(r.detail.band)} · ${esc(r.detail.label)}</p>
      <ul class="small">${[['sleepQ', 'Sleep quality'], ['fatigue', 'Energy'], ['stress', 'Stress'], ['soreness', 'Soreness']].map(([k, n]) => `<li>${n}: ${Math.round(c[k])} of 100</li>`).join('')}</ul>`
      : `<p>${r.coverage.have} of 3 full check-ins this week. Three give a weekly result.</p>`}
    ${r.status === 'ready' && m.recVs ? `<p class="small" id="lg4RecVs">${esc(m.recVs.label)}${m.recVs.usual != null ? ` (usual about ${m.recVs.usual})` : ''}.</p>` : ''}
    ${m.recSleep != null ? `<p class="small" id="lg4RecSleep">Sleep: about ${esc(m.recSleep.toFixed(1))} h a night this week. Shown on its own, not taken off the score.</p>` : ''}
    <p class="small">From your full morning check-ins only (sleep, energy, stress, soreness). A one-tap "how do you feel" still helps today's plan but does not count here. A good week never overrides how you feel today.</p>
    <p class="small" id="lg4RecWhy">${esc(WHY_DIFFER)}</p>
    <button type="button" class="cta" data-go="today">Do today's check-in</button>
    <details class="fold"><summary>How it works</summary><p class="small">Each answer is 25%. A day is the average of four; the week is the average of your full days in the last 7, rounded once. These weights and bands are QK's coaching choices, not a medical test.</p></details>${hideBtn('rec')}`;
}

/* -------------------------------------------------------------------- render -------------------------------------------------------------------- */
export function renderLgFour(host, { S, save = () => {}, go = () => {}, now = Date.now(), tz } = {}) {
  if (!host) return;
  const m = lgModel(S, { now, tz: tz || S?.profile?.tz || deviceTz() });
  const html = view === 'bio' ? bioDetail(m, S) : view === 'fit' ? fitDetail(m, S) : view === 'met' ? metDetail(m, S) : view === 'rec' ? recDetail(m) : overviewHTML(m, monthHTML(S, m, { now, tz: tz || S?.profile?.tz || 'Asia/Karachi' }));
  host.innerHTML = view === 'overview' ? html : `<section class="card lg4 lg4-detail" id="lgFour" data-lg4view="${view}">${html}</section>`;
  const rerender = () => renderLgFour(host, { S, save, go, now, tz });
  const lg = () => (S.lg ||= {});
  const val = id => { const v = host.querySelector('#' + id)?.value; return v === '' || v == null ? null : +v; };
  host.onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.lg4) { view = t.dataset.lg4; rerender(); host.querySelector('h2')?.setAttribute('tabindex', '-1'); host.querySelector('h2')?.focus(); return; }
    if (t.dataset.lg4back) { const from = view; view = 'overview'; rerender(); host.querySelector(`[data-lg4="${from}"]`)?.focus(); return; }
    if (t.dataset.lg4hide) { (lg().hidden ||= {})[t.dataset.lg4hide] = true; save(); view = 'overview'; rerender(); return; }
    if (t.dataset.lg4show) { delete (lg().hidden ||= {})[t.dataset.lg4show]; save(); rerender(); return; }
    if (t.dataset.lg4act) { const id = t.dataset.lg4act; view = id === 'check-fitness' ? 'fit' : id === 'confirm-age' ? 'bio' : ['add-input', 'add-results', 'clinician-review', 'bp'].includes(id) ? 'met' : 'overview'; rerender(); return; }
    if (t.dataset.lg4confirm) {
      const date = t.dataset.lg4confirm, age = val('lg4Age'); if (!Number.isInteger(age)) { host.querySelector('#lg4Age')?.focus(); return; }
      const draw = `draw-${date}-${Math.random().toString(36).slice(2, 8)}`;
      for (const e of S.longevity?.bloods || []) if (!e.draw && L.localDate(e.at, tz || S?.profile?.tz || deviceTz()) === date) { e.draw = draw; e.drawConfirmed = true; }
      (lg().drawAge ||= {})[draw] = age; save(); rerender(); return;
    }
    if (t.dataset.lg4age) { const age = val('lg4Age'); if (!Number.isInteger(age)) return; (lg().drawAge ||= {})[t.dataset.lg4age] = age; save(); rerender(); return; }
    if (t.dataset.lg4fit) {
      const today = L.localDate(now, tz || deviceTz());
      lg().fit = { age: Number.isInteger(val('lg4FAge')) ? val('lg4FAge') : null, waistCm: val('lg4FWaist'), rhr: val('lg4FRhr'), rhrProtocol: 'seated-rest', date: today,
        activity: { modDays: val('lg4FMd'), modMinPerDay: val('lg4FMm'), vigDays: val('lg4FVd'), vigMinPerDay: val('lg4FVm') } };
      // Gap 2 (25 Dec 2026): a ready estimate is also kept as one dated row, so the next save no longer erases it.
      try { const row = L.fitRow(lgModel(S, { now, tz: tz || S?.profile?.tz || deviceTz() }).fit, lg().fit); if (row && !L.repeatsLast(lg().fitHistory, row, ['ecrf', 'band', 'age', 'waistCm', 'rhr'])) lg().fitHistory = L.keepDated(lg().fitHistory, row); } catch (e) { console.warn('fit history', e); }
      save(); rerender(); return;
    }
    if (t.dataset.lg4fituse) { // fills the boxes only; Save is still the member's own tap
      for (const [id, k] of [['lg4FAge', 'age'], ['lg4FWaist', 'waist'], ['lg4FRhr', 'rhr']]) { const el = host.querySelector('#' + id); if (el && t.dataset[k] !== '') el.value = t.dataset[k]; }
      t.closest('[data-lgfitnewer]')?.replaceChildren(document.createTextNode('Filled in. Check the numbers, then save.')); host.querySelector('#lg4FAge')?.focus(); return;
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
      lg().metab = { region: host.querySelector('#lg4Region')?.value || null, waistCm: val('lg4MWaist'), waistDate: host.querySelector('#lg4MWaistD')?.value || null,
        bp: { sys: val('lg4Sys'), dia: val('lg4Dia'), setting: host.querySelector('#lg4BpSet')?.value || null, date: host.querySelector('#lg4BpD')?.value || null },
        treat: { tg: tv('tg'), hdl: tv('hdl'), bp: tv('bp'), glucose: tv('glucose') } };
      try { syncBpUrgent(S, { now, tz: tz || S?.profile?.tz || deviceTz() }); } catch (e) { console.warn('bp urgent', e); } // a very high reading closes exercise promotion before the save
      // Gap 2 (25 Dec 2026): the reading and the five-check count are also kept as dated rows. After the safety sync, and
      // never instead of it: the list is a record, it decides nothing.
      try { const today = L.localDate(now, tz || S?.profile?.tz || deviceTz()), b = L.bpRow(lg().metab.bp, today); if (b && !(L.repeatsLast(lg().bpHistory, b, ['sys', 'dia', 'setting']) && !b.dated)) lg().bpHistory = L.keepDated(lg().bpHistory, b);
        const mr = L.metRow(lgModel(S, { now, tz: tz || S?.profile?.tz || deviceTz() }).met, today); if (mr && !L.repeatsLast(lg().metHistory, mr, ['k', 'n', 'flagged'])) lg().metHistory = L.keepDated(lg().metHistory, mr); } catch (e) { console.warn('met history', e); }
      save(); rerender(); return;
    }
    if (t.dataset.lg4bpsym) { const bp = lg().metab?.bp; if (bp) bp.symptoms = t.dataset.lg4bpsym === 'yes'; try { syncBpUrgent(S, { now, tz: tz || S?.profile?.tz || deviceTz() }); } catch (e) { console.warn('bp urgent', e); } save(); rerender(); return; }
    if (t.dataset.lg4spec) { demoSpecialist.push({ kind: host.querySelector('#lg4SpKind').value, method: host.querySelector('#lg4SpMethod').value.trim(), value: host.querySelector('#lg4SpVal').value, unit: host.querySelector('#lg4SpUnit').value }); rerender(); host.querySelector('#lg4Spec')?.setAttribute('open', ''); return; }
  };
}
export const _resetView = () => { view = 'overview'; demoSpecialist = []; };
