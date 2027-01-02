// The daily brain on screen (logic: js/brain-today.js, js/brain-report.js).
//   Home (#bodyLoadHome) the daily Body stress card (js/bodyload-ui.js), drawn from the same decision.
//   Home (#brainHome)  at most 3 cards: support, "Today's plan was adjusted" (each change with its reason and Undo),
//                      the heads-up card, then small tips (habits with Done / Not today). Plus the monthly report card.
//   Explain sheet      every signal used, its value against the person's normal, which rule won and why, what was
//                      ignored (switched off, out of date) and "Your results beat your DNA" when that happens.
//   What the brain uses  switch any source off; "Anything we should know?" (medicines and conditions).
//   Monthly report     summary, then one collapsed card per feature (tap to open); share as an image or save as PDF.
// Everything runs on the phone. No AI or third-party calls (so under-18s get exactly the same, on-device only).
import { todayHooks, actsOnPlan } from './brain-hooks.js'; // a plan change is told apart from a tip (23 Dec 2026)
import * as BT from './brain-today.js';
import * as OWN from './owner.js';
import * as BS from './brain-signals.js';
import * as BR from './brain-report.js';
import { storyHTML, handleWinsEvent } from './winstory-ui.js';
import { crisisLine } from './safety.js';
import { careDue } from './mood.js';
import { dayKey } from './load.js';
import * as PMA from './personal-model-app.js';
import * as BO from './brain-outcomes.js';
import * as BLU from './bodyload-ui.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let host = null, last = null, lastAt = 0, busy = null, again = null, inputs = {}, lastSafety = '';
/**
 * Everything a tier-1 safety rule reads from the saved state (15 Dec 2026 audit of v257: telling the app about a
 * pregnancy only saved the setting, so a decision made minutes earlier, possibly a harder session, stayed on screen for
 * up to 10 minutes). Any change here recomputes today at once, whichever screen made it: life stage, health flags and
 * medicines, illness and doctor notes, blood results, rehab.
 */
// 23 Dec 2026 (merge of the audit fixes): today's check-in is part of the key. The session now reads the same check-in
// as the Home card, so a corrected answer ("Great" after a poor morning) must recompute today at once; before this the
// earlier decision stayed for up to 10 minutes and Training refused to open while Home said "Train as planned".
const checkKey = s => { const d = dayKey(Date.now()); return (s?.readiness || []).filter(x => dayKey(x.at) === d).map(x => [x.at, x.feel, x.sleepH, x.sleepQ, x.fatigue, x.stress, x.soreness, x.mood]); };
export function safetyKey(s) {
  const p = s?.profile || {}, b = s?.longevity?.bloods || [];
  try { return JSON.stringify([p.pregnant, p.lifeStageFrom, p.breastfeeding, p.health, p.healthFlags, p.meds, s?.illness, s?.illDay, s?.doctorNote, b.map(x => [x?.resultId, x?.at, x?.si, !!x?.deletedAt, !!x?.superseded, x?.confirmed !== false]), s?.bloodPlan?.resolved, s?.bloodPlan?.urgentGate?.keys /* a doctor has seen it: decide again (28 Dec 2026) */, !!s?.rehab?.active, s?.rehab?.restrictions, checkKey(s)]); } catch { return String(Math.random()); }
}
const S = () => host.S();
const fmtV = s => (typeof s.value === 'boolean' ? 'yes' : `${s.value}${s.unit && !/^of /.test(s.unit) ? (s.unit.startsWith('/') || s.unit === '%' || s.unit === '×' ? '' : ' ') + s.unit : s.unit ? ' ' + s.unit : ''}`);

/** host: { S(), persist(), toast(), go(tab), openSheet(html), cycleOn(), rehabArea(), tempC(), onChange() } */
export function initBrainToday(h) {
  host = h;
  BLU.init();
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  if (/[?&]report=1/.test(location.search)) setTimeout(() => openReport(), 600);
}
// The coach's locks, overrides and report line: Supabase when signed in, else the demo dashboard on this device.
async function coachRow() {
  try { const c = host.cloud?.(); if (c?.signedIn && c.coachBrain) return (await OWN.during(c, x => x.coachBrain())) ?? null; } catch { /* offline */ } // after an account change: nothing (js/owner.js)
  try { const r = JSON.parse(localStorage.getItem('qk_coach_brain') || 'null')?.['this-phone']; return r ? { locks: r.locks, report_line: r.report_line, at: r.at } : null; } catch { return null; }
}
/** Today's decision, recomputed at most every 10 minutes (or when asked). */
let coachAt = 0, coachFor = ''; // the coach's row is asked for at most every 10 minutes when a save sets off the refresh (quick)
export async function refresh({ force = false, quick = false } = {}) {
  if (!host) return null;
  if (busy) return force ? (again ||= busy.catch(() => {}).then(() => { again = null; return refresh({ force: true, quick }); })) : busy; // 29 Dec 2026: a change made while a decision is being worked out gets its own one
  if (!force && last && Date.now() - lastAt < 10 * 60e3 && last.day === dayKey(Date.now()) && safetyKey(S()) === lastSafety) return last;
  busy = (async () => {
    const s = S(), cycleOn = !!host.cycleOn?.();
    const who = (() => { try { const c = host.cloud?.(); return c?.signedIn ? String(c.user?.id || c.uid || 'in') : ''; } catch { return ''; } })();
    if (!quick || who !== coachFor || Date.now() - coachAt > 10 * 60e3) { try { const row = await coachRow(); coachAt = Date.now(); coachFor = who; if (row) BT.applyCoach(s, row); } catch { /* keep the last one */ } }
    inputs = { bloods: await BS.readBloods(s), cycle: cycleOn ? await BS.readCycle(s) : null, dna: await BS.readDna(s), rehabArea: host.rehabArea?.() || null, tempC: host.tempC?.() };
    const before = JSON.stringify(BT.planAdjust(last));
    last = BT.decideToday(s, inputs); lastAt = Date.now(); lastSafety = safetyKey(s);
    BT.applyToday(s, last);
    try { PMA.update(s, last); } catch (e) { console.warn('personal model', e); } // shadow learning; never changes the plan
    host.persist();
    render();
    if (JSON.stringify(BT.planAdjust(last)) !== before) host.onChange?.();
    return last;
  })().finally(() => { busy = null; });
  return busy;
}
/** True when today's decision was made before a safety fact or today's check-in changed (js/app.js openOverview waits for a fresh one). */
export const stale = () => !!last && (last.day !== dayKey(Date.now()) || safetyKey(S()) !== lastSafety);
/** For js/app.js todayAdjust(): the brain's change in the combine() shape, or null. */
export const planAdjust = () => BT.planAdjust(last);
/** Today's decision as last worked out (for Muhammad's on-phone context, js/coach-context.js). Read-only. */
export const current = () => last;
/** Today's advice as flags each screen can read (js/brain-hooks.js): hooks().training.noHardIntervals, hooks().food.eatEnough, hooks().sleep.bedEarlier… */
export const hooks = () => todayHooks(last);
export const decision = () => last;
/** Called from renderToday(): draw what we have, refresh in the background when stale. */
export function update() { render(); if (!last || Date.now() - lastAt > 10 * 60e3 || last.day !== dayKey(Date.now())) refresh().catch(e => console.warn('day brain', e)); }

/* ---------- Home ---------- */
// The shadow outcome loop's one honest line (14 Dec 2026 5/5 work, brain): how earlier lighter days went, from her own logs,
// only on a lighter day and only with 4 or more lighter days whose outcome is known. Never a claim about health.
const outcomeLine = d => { try { return BO.lighterLine(S().dayBrain?.outcomes?.log, d.changes, d.day); } catch { return null; } };
const OFFER_LABEL = { keep: 'Keep plan', easier: 'Review an easier option', skip: 'Skip' };
const habitBtns = c => (c.habit ? `<div class="btn-row"><button type="button" class="ghost" data-bx="habit:${c.habit}:0">Not today</button><button type="button" class="cta" data-bx="habit:${c.habit}:1">Done</button></div>` : '');
function cardHTML(c, d) {
  // 23 Dec 2026: Mind's care card and this card now fire on the same rule. When Home is already showing the care card
  // (#moodHome, js/moodui.js renderMoodHome: the same message with a crisis line and the same two buttons), this one is
  // left out so she reads it once. It comes back the moment she closes that card, for as long as the rule holds.
  if (c.kind === 'support' && document.getElementById('moodHome') && (() => { try { return !!careDue(S(), Date.now()); } catch { return false; } })()) return '';
  if (c.kind === 'support') return `<div class="card stack bx-card" data-bxcard="support"><span class="eyebrow">Checking in</span><p style="margin:0">${esc(c.text)}</p><p class="muted small" style="margin:0">${esc(crisisLine('en'))}</p><div class="btn-row"><button type="button" class="ghost" data-mood="help">Find a helpline</button><button type="button" class="cta" data-mood="qk">Message QK</button></div></div>`;
  if (c.kind === 'plan') {
    const items = d.changes.map(x => `<li class="${x.undone ? 'muted' : ''}"><b>${esc(x.text)}</b>${x.why ? `<br><span class="muted small">${esc(x.why)}</span>` : ''}${x.undone ? ' <span class="muted small">(undone)</span>' : x.offer ? ` <button type="button" class="linkish small" data-bx="offerundo:${esc(x.offer)}">Undo</button>` : x.rule === 'coach.override' || x.tier <= 1 ? '' : ` <button type="button" class="linkish small" data-bx="undo:${x.setting}">Undo</button>`}</li>`), rows = items.join('');
    // 23 Dec 2026 (audit §7): "Aim for bed 30 minutes earlier" is advice, not a change to the plan. When nothing today
    // moves weight or sets, the card says so instead of "Today's plan was adjusted".
    const tipsOnly = d.changes.length > 0 && !d.locked && d.changes.every(x => !actsOnPlan(x.setting, x.value));
    return `<div class="card stack bx-card" id="bxPlan" data-bxcard="plan"><span class="eyebrow">Today</span><b id="bxPlanTitle">${d.locked && !d.changes.length ? 'Your coach set today\'s plan' : tipsOnly ? 'Worth doing today' : 'Today\'s plan was adjusted'}</b>${tipsOnly ? '<p class="muted small" style="margin:0" id="bxTipsNote">Your workout is as planned. These are suggestions, not changes.</p>' : ''}${items.length > 3 ? `<ul class="bx-list">${items.slice(0, 3).join('')}</ul><details class="more-list"><summary>Show all ${items.length}</summary><ul class="bx-list">${items.slice(3).join('')}</ul></details>` : rows ? `<ul class="bx-list">${rows}</ul>` : ''}${c.note ? `<p class="small" style="margin:0" data-bxcoachnote>${esc(c.note)}</p>` : ''}${d.doctor ? `<p class="muted small" style="margin:0">${esc(d.doctor)}</p>` : ''}${outcomeLine(d) ? `<p class="muted small" style="margin:0" data-bxoutcome>${esc(outcomeLine(d))}.</p>` : ''}<div class="btn-row"><button type="button" class="ghost" data-bx="explain" id="bxWhy">Why?</button></div></div>`;
  }
  const eyebrow = { forecast: 'Heads up', doctor: 'Worth a check', mind: 'Mind', habit: 'Small habit', pattern: 'Pattern noticed', skin: 'Skin', test: 'Next test', tip: 'Tip' }[c.kind] || 'Tip';
  // A private offer (13 Dec 2026, recovery.md R1): nothing changes until she taps. Easier is for today only, with an Undo.
  const offer = Array.isArray(c.offer) ? `<div class="btn-row" role="group" aria-label="Today's session">${c.offer.map(o => `<button type="button" class="${o === 'easier' ? 'cta' : 'ghost'}" data-bx="offer:${esc(c.id)}:${o}">${OFFER_LABEL[o] || esc(o)}</button>`).join('')}</div>` : '';
  const go = c.go ? `<div class="btn-row"><button type="button" class="ghost" data-bx="go:${c.go}">Open</button></div>` : '';
  return `<div class="card stack bx-card" data-bxcard="${esc(c.id)}" data-bxkind="${esc(c.kind)}"><span class="eyebrow">${eyebrow}</span><p style="margin:0">${esc(c.text)}</p>${habitBtns(c)}${offer}${go}${c.kind === 'forecast' ? '<div class="btn-row"><button type="button" class="ghost" data-bx="explain">Why?</button></div>' : ''}</div>`;
}
export function render() {
  const el = $('#brainHome'); if (!el || !host) return;
  const d = last, s = S(), out = [];
  try { BLU.render(d?.bodyLoad || null); } catch (e) { console.warn('body stress', e); } // its own card, above the brain's cards
  if (d) {
    const k = d.day, done = s.dayBrain?.habits?.[k] || {}, dismissed = s.dayBrain?.dismissed?.[k] || {};
    for (const c of d.cards) if (!(c.habit && done[c.habit] != null) && !dismissed[c.id]) out.push(cardHTML(c, d));
  }
  const mk = dayKey(Date.now()).slice(0, 7);
  if (BR.isReportDay(s) || s.dayBrain?.reportOpen === mk) out.push(`<div class="card stack bx-card" data-bxcard="report"><span class="eyebrow">Monthly report</span><b>Your month is ready</b><span class="muted small">What went well, and one or two things to try next.</span><div class="btn-row"><button type="button" class="cta" data-bx="report" id="bxReportBtn">See my month</button></div></div>`);
  el.innerHTML = out.join(''); el.hidden = !out.length;
}

/* ---------- Explain ---------- */
const REASON = { 'coach-lock': 'your coach locked today', stale: 'the data is too old to change the plan', 'no-increase': 'never pushed harder on a day a safety or recovery sign is showing', overruled: 'a higher-priority rule already set it', 'no-flip': 'the plan went the other way in the last 3 days, so it stays steady', cap: 'only 2 plan changes a day' };
export function explainHTML(d = last) {
  if (!d) return '<p class="muted">Nothing to explain yet.</p>';
  const s = S(), prefs = BS.prefsOf(s), sig = d.explain.signals.filter(x => x.key !== 'planned');
  const rows = sig.map(x => `<tr class="${x.used ? 'bx-used' : ''}"><td>${esc(x.label)}${x.private ? ' <span class="muted small">(private)</span>' : ''}</td><td><b>${esc(fmtV(x))}</b></td><td class="muted small">${x.normal != null ? `${x.target ? 'target' : 'your normal'} ${esc(Math.round(x.normal * 10) / 10)}` : ''}${x.stale ? ' · out of date' : ''}${x.weight != null ? ` · weight ${Math.round(x.weight * 100)}%` : ''}</td></tr>`).join('');
  const won = d.changes.map(c => `<li><b>${esc(c.text)}</b>: ${esc(c.why || 'your coach')} <span class="muted small">(rule ${esc(c.rule)})</span></li>`).join('');
  const lost = d.explain.rejected.filter(r => r.reason !== 'overruled' || r.setting).map(r => `<li class="muted small">${esc(BT.RULE[r.rule] ? r.rule : r.rule)}: not used, ${esc(REASON[r.reason] || r.reason)}</li>`).join('');
  const ign = d.explain.ignored.map(i => `<li class="muted small">${esc(i.why)}</li>`).join('');
  const od = prefs.outdoor?.[d.day];
  return `<div class="stack" id="bxExplain"><h3 style="margin:0">Why today looks like this</h3>
    ${won ? `<b>What changed</b><ul class="bx-list">${won}</ul>` : '<p class="muted" style="margin:0">No changes today: nothing in your data asked for one.</p>'}
    ${d.explain.dnaBeaten ? '<p style="margin:0"><b>Your results beat your DNA.</b> <span class="muted small">Your sleep is the same on late-coffee days, so the caffeine tip is off.</span></p>' : ''}
    ${sig.length ? `<b>What the app looked at</b><table class="bx-table"><tbody>${rows}</tbody></table>` : '<p class="muted small" style="margin:0">No signals yet. Log a check-in or connect Apple Health and the app starts learning your normal.</p>'}
    ${lost ? `<details><summary class="muted small">Rules that didn't change anything</summary><ul class="bx-list">${lost}</ul></details>` : ''}
    ${ign ? `<b>Not used today</b><ul class="bx-list">${ign}</ul>` : ''}
    <div class="mood-energy" role="group" aria-label="Training outdoors today"><span class="muted small">Training outdoors today?</span>${[['outdoor', 'Yes'], ['hot', 'Hot'], ['very-hot', 'Very hot']].map(([v, w]) => `<button type="button" class="mood-chip${od === v ? ' on' : ''}" data-bx="outdoor:${v}" aria-pressed="${od === v}">${w}</button>`).join('')}</div>
    ${host.weatherLine ? `<p class="muted small" style="margin:0" id="bxWeather">${esc(host.weatherLine(od))} <button type="button" class="linkbtn small" data-bx="weather">${host.weatherOn?.() ? 'Stop using the forecast' : 'Use the local forecast'}</button>${host.weatherOn?.() ? '' : ' <span id="bxWeatherNote">Turning it on sends your city\'s approximate location (to about 10 km) to Open-Meteo, a weather service. Like any website, it also sees your internet address. No name or health data is sent.</span>'}</p>` : ''}
    <p class="muted small" style="margin:0">These are patterns in your own numbers, not a diagnosis. Ask a doctor about anything that worries you.</p>
    <div class="btn-row"><button type="button" class="ghost" data-bx="prefs" id="bxPrefsBtn">What the brain uses</button></div></div>`;
}
export function openExplain() { host.openSheet(explainHTML()); }

/* ---------- What the brain uses ---------- */
export function prefsHTML() {
  const s = S(), p = BS.prefsOf(s), h = s.profile?.health || {};
  const src = Object.entries(BS.SOURCES).map(([k, v]) => k === 'dna'
    ? `<label class="row muted small" style="gap:8px"><input type="checkbox" disabled> ${esc(v.label)}</label>`
    : `<label class="row" style="gap:8px"><input type="checkbox" data-bxsrc="${k}"${p.off?.[k] ? '' : ' checked'}> ${esc(v.label)}</label>`).join('');
  const meds = Object.entries(BS.MEDS).map(([k, w]) => `<label class="row" style="gap:8px"><input type="checkbox" data-bxmed="${k}"${h[k] ? ' checked' : ''}> ${esc(w)}</label>`).join('');
  return `<div class="stack" id="bxPrefs"><h3 style="margin:0">What the brain uses</h3><p class="muted small" style="margin:0">Untick anything you don't want used for your daily plan. It stays on your phone either way.</p>${src}
    <h3 style="margin:8px 0 0">Anything we should know?</h3><p class="muted small" style="margin:0">Optional. Some medicines change heart rate, so the app stops using heart-rate signals and asks you to check training changes with your doctor.</p>${meds}</div>`;
}

/* ---------- Monthly report ---------- */
export function reportHTML(r) {
  // The month's story first (js/winstory.js): headline, up to three wins, one chart, one next focus. Its win lines are
  // not repeated below under "Small wins" (one achievement, counted once on screen).
  const story = storyHTML(r.story), told = new Set((r.story?.wins || []).map(w => `• ${w.text.replace(/\.$/, '')}`));
  if (story) r = { ...r, lines: r.lines.filter(l => !told.has(l)).filter((l, i, a) => !(l === 'Small wins' && !/^• /.test(a[i + 1] || ''))) };
  if (!r.lines.length && story) return `<div class="stack" id="bxReport">${story}</div>`;
  if (!r.lines.length) return '<div class="stack" id="bxReport"><h3 style="margin:0">Your month</h3><p class="muted">Not enough logged this month for a report yet. Keep going and it fills itself in.</p></div>';
  const sum = r.lines.map(l => (/^• /.test(l) ? `<li>${esc(l.slice(2))}</li>` : /^(What improved|Small wins|Work on next month|Coming up)$/.test(l) ? `<b>${esc(l)}</b>` : `<p style="margin:0">${esc(l)}</p>`)).join('').replace(/<\/b>((?:<li>.*?<\/li>)+)/g, '</b><ul class="bx-list">$1</ul>');
  const feats = r.features.map(f => `<details class="card bx-feat" data-bxfeat="${f.id}"><summary><b>${esc(f.title)}</b> <span class="muted small">${esc(f.headline.label)}: ${esc(f.headline.text)} ${esc(f.headline.arrow || '')}</span></summary>
    <table class="bx-table"><tbody>${f.metrics.map(m => `<tr><td>${esc(m.label)}</td><td><b>${esc(m.text)}</b></td><td class="muted small">${esc(m.arrow || '')} ${esc(m.change && m.change !== 'new' ? `${m.change} vs last month` : m.change === 'new' ? 'first month' : '')}</td></tr>`).join('')}</tbody></table></details>`).join('');
  return `<div class="stack" id="bxReport">${story}<h3 style="margin:0">${esc(story ? 'More from ' + r.title : r.title)}</h3>${sum}${feats ? `<b>By feature</b>${feats}` : ''}
    <div class="btn-row"><button type="button" class="ghost" data-bx="pdf">Save full report (private PDF)</button><button type="button" class="cta" data-bx="share" id="bxShare">Share a card…</button></div>
    <div id="bxSharePrev" hidden></div></div>`;
}
let report = null;
export async function openReport() {
  const s = S(); if (!last) await refresh();
  const ctx = { weightGoal: !!last?.ctx?.weightGoal, minor: !!last?.ctx?.minor };
  // "Cycle tracking" unticked in the brain's sources: no cycle card in the report either (ChatGPT review 02A).
  report = BR.buildReport(s, { bloods: inputs.bloods, cycle: s.dayBrainPrefs?.off?.cycle ? null : inputs.cycle, ctx });
  BR.saveReport(s, report); host.persist();
  // 25 Dec 2026 (Injury & Recovery brief 02): the private "Injury & Recovery" chapter, at full depth, below the report.
  // It is attached after the compact copy is saved and never enters `features` or `lines` (the parts a coach can get).
  let chapter = ''; try { chapter = host.rehabChapter?.(report) || ''; } catch (e) { console.warn('rehab chapter', e); }
  host.openSheet(reportHTML(report) + chapter);
}
/** The share image, drawn from exactly the lines the preview shows (no network). Default: the social card
 *  (BR.shareCard, training only), never the private full report (UX & retention brief, monthly report P0). */
let shareAreas = ['training'];
export function shareCanvas(r = report, lines = BR.shareCard(r, { areas: shareAreas }).lines) {
  const W = 1080, lh = 44, c = document.createElement('canvas');
  c.width = W; c.height = 120 + lines.length * lh;
  const g = c.getContext('2d'); g.fillStyle = '#0f1115'; g.fillRect(0, 0, W, c.height);
  lines.forEach((l, i) => { g.fillStyle = i === 0 ? '#ffffff' : /^•/.test(l) ? '#c9ccd3' : '#ffffff'; g.font = `${i === 0 ? 'bold 44px' : /^(What|Small|Work|Coming|This month)/.test(l) ? 'bold 34px' : '30px'} -apple-system, system-ui, sans-serif`; g.fillText(l.slice(0, 70), 60, 90 + i * lh); });
  return c;
}
/** Preview first: what will be shared, with the allowed areas this report has as tick-boxes (training ticked). */
function drawSharePreview() {
  const box = document.getElementById('bxSharePrev'); if (!box || !report) return;
  const card = BR.shareCard(report, { areas: shareAreas }), have = report.features.filter(f => BR.SHAREABLE.includes(f.id));
  box.hidden = false;
  box.innerHTML = `<div class="card stack" style="gap:6px"><b>What will be shared</b>
    <p class="muted small" style="margin:0">Only what you tick. Mind, sleep, cycle, bloods, rehab, skin, hair, weight, calories and coach notes are never on a shared card.</p>
    <div class="chips-scroll" role="group" aria-label="Areas to share">${have.map(f => `<label class="chip"><input type="checkbox" data-bxarea="${f.id}" ${shareAreas.includes(f.id) ? 'checked' : ''}> ${esc(f.title)}</label>`).join('')}</div>
    <div class="bx-share-preview" role="img" aria-label="${esc(card.alt)}">${card.lines.map((l, i) => `<p style="margin:0" class="${i ? 'small' : ''}">${esc(l)}</p>`).join('')}</div>
    <button type="button" class="cta" data-bx="sharego" ${card.areas.length ? '' : 'disabled'}>Share this card</button></div>`;
  box.onchange = e => { const a = e.target.dataset?.bxarea; if (!a) return; shareAreas = e.target.checked ? [...new Set([...shareAreas, a])] : shareAreas.filter(x => x !== a); drawSharePreview(); };
}
async function share() {
  if (!report) return;
  const card = BR.shareCard(report, { areas: shareAreas }); if (!card.areas.length) return;
  const c = shareCanvas(report, card.lines), blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = blob && typeof File !== 'undefined' ? new File([blob], `shred-${report.month}.png`, { type: 'image/png' }) : null;
  try { if (file && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: report.title }); } catch { return; }
  const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `shred-${report.month}.png`; a.click();
}

/* ---------- Events ---------- */
const wsCtx = () => ({ S, persist: () => host.persist(), rerender: () => {}, toast: m => host.toast(m), tz: undefined, uid: S()?.ownerUid || 'local' });
async function onClick(e) {
  if (host && e.target.closest?.('#bxReport [data-ws]') && handleWinsEvent(e, wsCtx())) return;
  const b = e.target.closest('[data-bx]'); if (!b || !host) return;
  const [act, a1, a2] = b.dataset.bx.split(':'), s = S(), k = last?.day;
  if (act === 'undo' && k) { BT.undo(s, k, a1); const c = last.changes.find(x => x.setting === a1); if (c) c.undone = true; host.persist(); host.toast('Undone. Today goes back to your plan for that.'); host.onChange?.(); }
  else if (act === 'offer' && k) {
    if (!BT.chooseOffer(s, k, a1, a2)) return;
    host.persist();
    host.toast(a2 === 'easier' ? 'Easier session set for today only. Tap Undo to go back to your plan.' : a2 === 'keep' ? 'Plan kept.' : 'Okay. Your plan stays as written.');
    await refresh({ force: true }); return; // refresh() redraws, and tells the host when the plan changed
  }
  else if (act === 'offerundo' && k) { BT.undoOffer(s, k, a1); host.persist(); host.toast('Undone. Today goes back to your plan.'); await refresh({ force: true }); return; }
  else if (act === 'explain') openExplain();
  else if (act === 'prefs') host.openSheet(prefsHTML());
  else if (act === 'report') { (s.dayBrain ||= {}).reportOpen = dayKey(Date.now()).slice(0, 7); await openReport(); }
  else if (act === 'share') drawSharePreview();
  else if (act === 'sharego') await share();
  else if (act === 'pdf') window.print();
  else if (act === 'go') host.go?.(a1);
  else if (act === 'habit' && k) { ((s.dayBrain ||= {}).habits ||= {})[k] = { ...(s.dayBrain.habits[k] || {}), [a1]: a2 === '1' }; host.persist(); host.toast(a2 === '1' ? 'Nice. Ticked for today.' : 'No problem.'); }
  else if (act === 'weather') { await host.toggleWeather?.(); await refresh({ force: true }); host.openSheet(explainHTML()); return; }
  else if (act === 'outdoor' && k) { const p = (s.dayBrainPrefs ||= {}); p.outdoor = { [k]: p.outdoor?.[k] === a1 ? undefined : a1 }; host.persist(); await refresh({ force: true }); host.openSheet(explainHTML()); return; }
  render();
}
async function onChange(e) {
  if (host && e.target.closest?.('#bxReport') && e.target.matches?.('[data-ws-goal]') && handleWinsEvent(e, wsCtx())) return;
  const t = e.target; if (!host || !t.matches?.('[data-bxsrc],[data-bxmed]')) return;
  const s = S();
  if (t.dataset.bxsrc) { const p = (s.dayBrainPrefs ||= {}); (p.off ||= {})[t.dataset.bxsrc] = !t.checked; if (t.checked) delete p.off[t.dataset.bxsrc]; }
  else { const h = ((s.profile ||= {}).health ||= {}); if (t.checked) h[t.dataset.bxmed] = true; else delete h[t.dataset.bxmed]; }
  host.persist(); await refresh({ force: true });
}
