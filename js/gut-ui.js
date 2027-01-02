// Gut screen (Longevity > Gut): Check (warning signs, then how you felt after meals) → Your result → Your plan.
// Logic and rules in js/gut.js; shown only while GUT_FLAGS.digestionView is on (pending clinical review of wording).
import * as G from './gut.js';
import { bestWorst } from './gut-days.js';
import { planHTML, resultHTML, checkHTML, holdActivity, activityOK } from './longevity-plan.js';

import { simple } from './steps.js'; // 1 Jan 2027: one question at a time
import { localDay } from './local-day.js';

let X = null, step = null, draft = { comfort: null, bloating: null, stool: null };
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } };

export function initGut(x) {
  X = x;
  $('#gut').addEventListener('click', onClick);
  $('#gut').addEventListener('change', onChange);
}
const chips = (key, labels) => `<div class="chips-wrap" role="group" aria-label="${esc(key)}">${labels.map((l, i) => `<button type="button" class="mchip${draft[key] === i ? ' on' : ''}" aria-pressed="${draft[key] === i}" data-gutset="${key}" data-v="${i}">${esc(l)}</button>`).join('')}</div>`;

// Best days beside worst days (27 Dec 2026, js/gut-days.js): counts from the member's own notes and diary, behind one row.
function daysHTML(S) {
  const d = bestWorst(S, { tz: tz() }); if (!d) return '';
  const open = !!$('#gutDays')?.open;
  const part = (title, xs) => (xs.length ? `<tr><th scope="colgroup" colspan="3" style="text-align:start;padding-top:12px">${title}</th></tr>${xs.map(x => `<tr><th scope="row" style="text-align:start;font-weight:400">${esc(x.label)}</th><td>${x.best} of ${d.best}</td><td>${x.worst} of ${d.worst}</td></tr>`).join('')}` : '');
  const rows = part('Logged more often on best days', d.onBest) + part('Logged more often on worst days', d.onWorst);
  return `<details class="card" id="gutDays"${open ? ' open' : ''}><summary style="min-height:44px;display:flex;align-items:center">Best days and worst days</summary><div class="stack" style="margin-top:8px">
    ${rows ? `<table class="bx-table"><thead><tr><td></td><th scope="col">Best days</th><th scope="col">Worst days</th></tr></thead><tbody>${rows}</tbody></table>` : `<p class="small" style="margin:0">${d.best} best and ${d.worst} worst days. Nothing was logged much more often on one than the other.</p>`}
    <p class="muted small" style="margin:0">Counts from your own notes, not proof. Before cutting a food out, talk to a doctor or dietitian.</p></div></details>`;
}
/** Three taps, then it is saved. Skip leaves that one out. */
const ASKS = [['comfort', 'How did your stomach feel after meals today?', G.COMFORT.map((l, i) => [i, l])], ['bloating', 'Any bloating?', G.BLOATING.map((l, i) => [i, l])], ['stool', 'Toilet today?', Object.entries(G.STOOL)]];
function askHTML(S) {
  const today = (S.gut?.log || []).some(e => localDay(e.at) === localDay(Date.now()));
  if (step === null && today) return '<div class="lp-check" id="gutCheckIn"><b>✓ Done for today</b><button type="button" class="linkbtn" data-gutagain>Add another</button></div>';
  const i = step || 0, [key, q, opts] = ASKS[i];
  return `<div class="lp-check" id="gutCheckIn"><span class="step-bar" role="img" aria-label="${i + 1} of 3"><i style="width:${Math.round(i / 3 * 100)}%"></i></span><b class="lp-check-title">${esc(q)}</b><div class="stack bc-opts" role="group" aria-label="${esc(q)}">${opts.map(([v, l]) => `<button type="button" class="ghost" data-gutone="${key}" data-v="${v}">${esc(l)}</button>`).join('')}</div><button type="button" class="linkbtn" data-gutskip>Skip</button></div>`;
}
function saveDraft() {
  if (draft.comfort == null && draft.bloating == null && draft.stool == null) return X.toast('Pick at least one answer first.');
  try { G.logComfort(X.S, { ...draft }); } catch (err) { return X.toast(err.message); }
  draft = { comfort: null, bloating: null, stool: null }; step = null; X.toast(X.persist() === false ? 'It could not be saved on this phone.' : 'Saved. Thank you.'); return renderGut();
}
export function renderGut() {
  const on = G.GUT_FLAGS.digestionView;
  $('#gutOff').hidden = on; $('#gutMain').hidden = !on;
  if (!on) { $('#gutOff').innerHTML = `<p class="small" style="margin:0">The gut check is switched off until a clinician has reviewed its wording (${esc(G.REVIEW_STATUS)}).</p>`; return; }
  const S = X.S, warnAns = Object.fromEntries((S.gut?.warn || []).map(id => [id, true])), warn = G.warningCheck(warnAns);
  $('#gutCheck').innerHTML = checkHTML({ id: 'gut', eyebrow: 'Gut check · 30 seconds', title: 'How did you feel after meals today?', line: 'A private note. No streaks, nothing to complete. After about 5 days your pattern shows.', button: 'Save today\'s note', attr: 'data-gutsave' }).replace('<button', `<div class="stack" style="gap:6px">
      <span class="small"><b>Comfort</b></span>${chips('comfort', G.COMFORT)}
      <span class="small"><b>Bloating</b></span>${chips('bloating', G.BLOATING)}
      <span class="small"><b>Toilet today</b></span><div class="chips-wrap">${Object.entries(G.STOOL).map(([k, l]) => `<button type="button" class="mchip${draft.stool === k ? ' on' : ''}" aria-pressed="${draft.stool === k}" data-gutset="stool" data-v="${k}">${esc(l)}</button>`).join('')}</div></div><button`)
    + `<details class="small" id="gutWarnBox"${warn.stop ? ' open' : ''}><summary class="linkbtn small">Any of these lately?</summary><div class="stack" style="gap:4px;margin-top:6px">${G.WARNING_SIGNS.map(w => `<label class="check"><input type="checkbox" data-gutwarn="${w.id}" ${warnAns[w.id] ? 'checked' : ''}> ${esc(w.q)}</label>`).join('')}</div></details>`;
  if (simple()) $('#gutCheckIn').outerHTML = askHTML(S);
  const obs = G.observation(S, { tz: tz() }), gate = (() => { try { return X.gate?.() ?? null; } catch { return null; } })(), pick0 = G.oneChange(S, obs, { warn, tz: tz() }),
    pick = pick0?.change?.id === 'walk-after' && !activityOK(gate) ? { ...pick0, change: null } : pick0; // 26 Dec 2026 (audit A06): no walk is suggested without a yes from today's safety decision
  const tiles = obs.recorded ? [
    { id: 'days', label: 'Days noted, last 2 weeks', value: obs.recorded, unit: `of ${obs.days}` },
    { id: 'uncomf', label: 'Uncomfortable after meals', value: obs.counts.uncomfortable, unit: 'times' },
    { id: 'bloat', label: 'Moderate or worse bloating', value: obs.counts.bloated, unit: 'times' },
  ] : [];
  $('#gutTop').innerHTML = (warn.stop ? `<div class="card lp-doctor" role="alert" id="gutWarn"><b>${esc(warn.advice)}</b></div>` : '')
    + resultHTML(tiles, { id: 'gut', title: 'Your gut, last 2 weeks', note: obs.note || (obs.ready || simple() ? '' : `Notes on ${obs.recorded} of ${G.CLEARER_RECORD} days so far. There is no rush.`) })
    + (warn.stop ? '' : daysHTML(S));
  $('#gutResultPlan').innerHTML = planHTML(holdActivity(G.gutPlan(S, obs, pick, { warn }), gate), { id: 'gut', title: 'Your gut plan', fold: true, lead: pick?.change ? 'Your one change leads; the rest are low-risk basics.' : 'Low-risk basics. A personal change appears once your notes show a pattern.' });
}
function onClick(e) {
  const s = e.target.closest('[data-gutset]');
  if (s) { const k = s.dataset.gutset, v = k === 'stool' ? s.dataset.v : +s.dataset.v; draft[k] = draft[k] === v ? null : v; return renderGut(); }
  if (e.target.closest('[data-gutsave]')) return saveDraft();
  if (e.target.closest('[data-gutagain]')) { step = 0; return renderGut(); }
  const one = e.target.closest('[data-gutone]'); if (one || e.target.closest('[data-gutskip]')) {
    const i = step || 0; draft[ASKS[i][0]] = !one ? null : one.dataset.gutone === 'stool' ? one.dataset.v : +one.dataset.v;
    if (i < 2) { step = i + 1; return renderGut(); }
    if (Object.values(draft).every(v => v == null)) { step = 0; X.toast('Nothing to save.'); return renderGut(); }
    return saveDraft();
  }
  const go = e.target.closest('[data-gutgo]'); if (go) return X.go?.(go.dataset.gutgo);
}
function onChange(e) {
  const w = e.target.closest('[data-gutwarn]'); if (!w) return;
  const g = (X.S.gut ||= { v: G.GUT_VERSION, log: [], warn: [] }), set = new Set(g.warn || []);
  if (w.checked) set.add(w.dataset.gutwarn); else set.delete(w.dataset.gutwarn);
  g.warn = [...set]; X.persist(); renderGut();
}
