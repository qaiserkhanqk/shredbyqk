// Injury & Recovery brief, helper "safety" (25 Dec 2026): the three rehab forms that used to arrive pre-filled.
//
// Before: "Stop: something feels wrong", the weekly check-in and "Finish the programme" each drew every warning-sign
// row with "No" already chosen, the weekly activity sliders started at 5, the overall rating at 50% and "about the
// same". One tap on the main button recorded answers nobody gave. The stop form also made the person tap Done before
// anything was recorded as stopped.
//
// Now: nothing is chosen for the person. Every row is Yes / No / Not sure. An emergency "Yes" shows the emergency
// advice at once, with the rest of the form blank. Stop is recorded the moment the form opens and is never a finished
// programme. A rating nobody gave is saved as "not rated", never as a number.
//
// The rules themselves stay in js/rehab.js and js/ir-safety.js; this file is only the screens. js/app.js passes what it
// already has (initSafetyForms), the way js/decision-ui.js is wired.

import { triage, sessionStopQuestions, pauseForFlag, dischargeQuestions, dischargeResult, DISCHARGE_ITEMS, FLARE_ADVICE, GENERAL_FLAGS, ANTICOAG, psfsScore } from './rehab.js';
import { recordWarning, syncJointUrgent } from './rehab-flow.js';
import { answerOf, countsAsYes, missingKeys, routeNow, COMPLETE_TEXT } from './ir-safety.js';
import { saneQuestion, GROC, GROC_QUESTION } from './assess.js';

let X = null;
/** ctx: { S, $, esc, openSheet, closeSheet, plan, condOf, note, persist, renderRehab, renderToday, toast, say, showStop, holds, milestone } */
export function initSafetyForms(ctx) { X = ctx; }

export const YNU_WORDS = Object.freeze({ yes: 'Yes', no: 'No', unsure: 'Not sure' });
/** Rows with nothing chosen. keyOf(f, i) is the answer key. */
export const ynuRows = (qs, keyOf = (_, i) => i) => qs.map((f, i) => `<div class="flag-q ynu" data-i="${X.esc(String(keyOf(f, i)))}"><span>${X.esc(f.q)}</span><span class="yn" role="group" aria-label="${X.esc(f.q)}">${['yes', 'no', 'unsure'].map(v => `<button type="button" class="${v}" data-a="${v}" aria-pressed="false">${YNU_WORDS[v]}</button>`).join('')}</span></div>`).join('');
/** Wire a list of rows. ans is filled as { key: 'yes'|'no'|'unsure' }. onPick(key, value) after each tap. */
export function bindYnu(sel, ans, onPick) {
  X.$(sel).onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const row = b.closest('.flag-q'); ans[row.dataset.i] = b.dataset.a;
    row.querySelectorAll('[data-a]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    onPick?.(row.dataset.i, b.dataset.a);
  };
}
/** A 0–10 (or 0–100) slider with no value until it is moved. Read with sliderValue(): null when untouched. */
export const unsetSlider = (id, label, { max = 10, step = 1, unit = '' } = {}) => `<label class="field slider">${label} <span class="val" id="${id}v">–</span><input type="range" min="0" max="${max}" step="${step}" value="${Math.round(max / 2)}" id="${id}" data-unset="1" data-unit="${unit}" aria-valuetext="Not rated yet"></label>`;
export function bindUnsetSliders(ids) {
  ids.forEach(id => { const el = X.$('#' + id); if (!el) return;
    const set = () => { delete el.dataset.unset; el.removeAttribute('aria-valuetext'); X.$('#' + id + 'v').textContent = el.value + (el.dataset.unit || ''); };
    el.oninput = set; el.onchange = set; el.onpointerdown = set; el.onkeydown = set; });
}
export const sliderValue = id => { const el = X.$('#' + id); return !el || el.dataset.unset ? null : +el.value; };

const stopNow = (p, level, hits, where) => {
  pauseForFlag(p, level, hits, where); recordWarning(X.S.rehab, level, hits, { where }); syncJointUrgent(X.S, Date.now());
  X.persist(); X.renderRehab(); try { X.renderToday(); } catch { /* not drawn yet */ }
  return X.showStop(level, hits);
};
const answerLine = ans => { const v = Object.values(ans), n = k => v.filter(a => a === k).length; return `${n('yes')} yes, ${n('no')} no, ${n('unsure')} not sure`; };

/* ---------- Stop: something feels wrong ---------- */
export function openSessionStop() {
  const p = X.plan(), c = X.condOf(p), qs = sessionStopQuestions(c), ans = {};
  // Stopping needs no answers: it is on the record before a single question is read. It is a stop, never a finish.
  const stop = { at: Date.now(), answered: 0, asked: qs.length, signs: null };
  (p.stops ||= []).push(stop);
  X.note(p, 'Session stopped by the user.');
  X.persist(); X.renderRehab();
  X.openSheet(`<div><span class="eyebrow">Session stopped</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">You have stopped. Rest now.</h2>
    <p class="small" id="stopSaved" style="margin:6px 0 0">Your session is stopped and saved. You don't have to answer anything.</p>
    <p class="muted small" style="margin:6px 0 0">If you can, tell us what is happening now. It helps the app say what to do next.</p></div>
    <div id="stopList">${ynuRows(qs)}</div><button class="cta" type="button" id="stopSave">Done</button>
    <button class="ghost full" type="button" id="stopSkip">Close without answering</button>`);
  const record = () => { stop.answered = Object.keys(ans).length; stop.signs = qs.filter((_, i) => countsAsYes(ans[i])).length; };
  bindYnu('#stopList', ans, () => {
    record(); X.persist();
    const now = routeNow(qs, ans, { levels: ['emergency'] }); // an emergency sign is acted on at the tap
    if (now) stopNow(p, now.level, now.hits, 'Session stopped');
  });
  X.$('#stopSkip').onclick = () => { X.closeSheet(); X.toast('Session stopped. Rest today. If anything worries you, see a doctor.'); };
  X.$('#stopSave').onclick = () => {
    record();
    const level = triage(qs.map((f, i) => ({ ...f, yes: countsAsYes(ans[i]) })));
    if (level) return stopNow(p, level, qs.filter((f, i) => countsAsYes(ans[i]) && f.level === level), 'Session stopped');
    const blank = missingKeys(qs.map((_, i) => i), ans).length;
    X.note(p, blank ? `Session stop questions: ${blank} of ${qs.length} not answered; no warning sign among the answers given.` : 'Session stop questions: all answered, no warning signs reported.');
    X.persist(); X.closeSheet(); X.renderRehab();
    X.toast('Session stopped. Rest today, and check in so the app can lower the load.');
  };
}

/* ---------- Weekly check-in ---------- */
export function openReassess() {
  const p = X.plan(), c = X.condOf(p), acts = p.acts.length ? p.acts : ['Your main activity'];
  const flags = [...c.flags, ...GENERAL_FLAGS, ANTICOAG].filter(f => !f.unchecked), ans = {};
  X.openSheet(`<div><span class="eyebrow">Weekly check-in</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">How are things now?</h2>
    <p class="muted small" style="margin:6px 0 0">Since your last check, has any of this started?</p></div>
    <div id="flagList">${ynuRows(flags)}</div>
    <span class="eyebrow">Rate your activities</span><p class="muted small" style="margin:0">0 = can't do it, 10 = as well as before. Move each slider to rate it.</p>
    ${acts.map((a, i) => unsetSlider('rr' + i, X.esc(a))).join('')}<button class="cta" type="button" id="saveRr">Save check-in</button><p class="note" id="rrMsg" role="status"></p>`);
  bindUnsetSliders(acts.map((_, i) => 'rr' + i));
  const act = (level, hits) => { p.lastReassessAt = Date.now(); return stopNow(p, level, hits, 'Weekly check-in'); };
  bindYnu('#flagList', ans, () => { const now = routeNow(flags, ans, { levels: ['emergency'] }); if (now) act(now.level, now.hits); });
  X.$('#saveRr').onclick = () => {
    // A sign already answered yes (or not sure) is acted on even with other rows blank.
    const level = triage(flags.map((f, i) => ({ yes: countsAsYes(ans[i]), level: f.level })));
    if (level) return act(level, flags.filter((f, i) => countsAsYes(ans[i]) && f.level === level));
    if (missingKeys(flags.map((_, i) => i), ans).length) { X.$('#rrMsg').textContent = COMPLETE_TEXT.missing; return; }
    const r = acts.map((_, i) => sliderValue('rr' + i));
    p.lastReassessAt = Date.now();
    if (r.every(v => v != null)) { p.psfs.push({ at: Date.now(), score: psfsScore(r), ratings: r }); X.note(p, `Weekly check-in: no warning signs; daily activities ${psfsScore(r)}/10.`); }
    else X.note(p, `Weekly check-in: no warning signs; activities not rated (${r.filter(v => v == null).length} of ${r.length} left blank).`);
    X.persist(); X.renderRehab(); openRating();
  };
}

/* ---------- Overall rating (after the weekly check-in, and "Re-rate") ---------- */
export function openRating() {
  const p = X.plan(), c = X.condOf(p), week = Date.now() - p.startedAt > 6 * 864e5;
  X.openSheet(`<div><span class="eyebrow">How it is overall</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Rate it today</h2></div>
    ${unsetSlider('sane', X.esc(saneQuestion(c.area)), { max: 100, step: 5, unit: '%' })}
    ${week ? `<label class="field">${X.esc(GROC_QUESTION)}<select id="groc"><option value="" selected>Choose one</option>${GROC.map(([v, l]) => `<option value="${v}">${X.esc(l)}</option>`).join('')}</select></label>` : ''}
    <button class="cta" type="button" id="rateSave">Save</button><button class="ghost full" type="button" id="rateSkip">Skip for now</button><p class="note" id="rateMsg" role="status"></p>`);
  bindUnsetSliders(['sane']);
  X.$('#rateSkip').onclick = () => { X.note(p, 'Overall rating: not given this time.'); X.persist(); X.closeSheet(); X.renderRehab(); };
  X.$('#rateSave').onclick = () => {
    const now = Date.now(), v = sliderValue('sane'), g = X.$('#groc') ? X.$('#groc').value : null;
    if (v == null || g === '') { X.$('#rateMsg').textContent = 'Move the slider and choose an answer, or tap "Skip for now".'; return; }
    (p.sane ||= []).push({ at: now, value: v });
    if (g != null) (p.groc ||= []).push({ at: now, value: +g });
    X.note(p, `Overall rating: ${v}% of normal${g != null ? `; compared with the start: ${(GROC.find(([k]) => k === +g) || [, ''])[1].toLowerCase()}` : ''}.`);
    X.persist(); X.closeSheet(); X.renderRehab();
  };
}

/* ---------- Finish the programme ---------- */
export function openDischarge() {
  let p = X.plan();
  const c = X.condOf(p), qs = dischargeQuestions(c), fa = {}, ia = {};
  X.openSheet(`<div><span class="eyebrow">Finishing the programme</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">Ready to finish?</h2>
    <p class="muted small" style="margin:6px 0 0">Has any of this started? Answer each one.</p></div>
    <div id="disFlags">${ynuRows(qs)}</div>
    <span class="eyebrow">About now</span><div id="disItems">${ynuRows(DISCHARGE_ITEMS, f => f.id)}</div>
    <button class="cta" type="button" id="disSave">Finish</button><p class="note" id="disMsg" role="status"></p>`);
  const stop = r => stopNow(p, r.level, r.hits, 'Discharge check');
  bindYnu('#disFlags', fa, () => { const now = routeNow(qs, fa, { levels: ['emergency'] }); if (now) stop(now); });
  bindYnu('#disItems', ia);
  X.$('#disSave').onclick = () => {
    // Worked out again here, from the plan as it is now and the holds as they are now, not from when the button was drawn.
    const cur = X.plan();
    if (!cur || cur.cond !== p.cond || cur.startedAt !== p.startedAt) { X.closeSheet(); return X.renderRehab(); } // the programme was ended or replaced while the form was open
    p = cur; // the saved plan may have been reloaded as a new object; judge and write to the current one
    const r = dischargeResult(c, p, fa, ia, Date.now(), { holds: X.holds() });
    if (r.status === 'stop') return stop(r);
    if (r.status === 'incomplete') { X.$('#disMsg').textContent = COMPLETE_TEXT.missing; return; }
    if (r.status === 'notYet') {
      X.note(p, `Discharge check: not yet (${r.items.map(i => `${i.id}: ${answerOf(ia[i.id]) === 'unsure' ? 'not sure' : 'yes'}`).join(', ')}).`); X.persist();
      X.openSheet(`<div class="alert assess" id="disNotYet"><b>Not quite yet</b>${r.items.map(i => `<span class="small">• ${X.esc(i.advice)}</span>`).join('')}${(r.reasons || []).map(x => `<span class="small">${X.esc(x.text)}</span>`).join('')}</div>
        <p class="muted small" style="margin:0">${X.esc(FLARE_ADVICE)}</p><button class="ghost full" type="button" id="disOk">OK</button>`);
      X.$('#disOk').onclick = () => { X.closeSheet(); X.renderRehab(); };
      return;
    }
    if (r.status !== 'discharged') {
      X.note(p, `Discharge check: not finished (${r.reasons.map(x => x.id).join(', ')}).`); X.persist();
      X.openSheet(`<div class="alert assess" id="disBlocked"><b>The programme stays open</b>${r.reasons.map(x => `<span class="small">• ${X.esc(x.text)}</span>`).join('')}${(r.unmet || []).slice(0, 4).map(u => `<span class="small muted">${X.esc(u)}</span>`).join('')}</div>
        <button class="ghost full" type="button" id="disOk">OK</button>`);
      X.$('#disOk').onclick = () => { X.closeSheet(); X.renderRehab(); };
      return;
    }
    const sm = r.summary;
    X.note(p, `Discharged: all checks met, no warning signs (${answerLine(fa)}).${sm.psfs != null ? ` Daily activities ${sm.psfs}/10.` : ''}${sm.sane != null ? ` Overall ${sm.sane}% of normal.` : ''}`);
    X.S.rehab.history.push({ ...p, discharge: sm, endedAt: sm.at }); X.S.rehab.active = null;
    try { X.milestone(X.S, 'goal_complete'); } catch { /* outcome log is best-effort */ }
    X.persist();
    X.openSheet(`<div class="alert assess" id="disDone"><b>Programme complete</b><span class="small">Keep the strength work going 2× a week.</span><span class="small">${X.esc(FLARE_ADVICE)}</span></div><button class="ghost full" type="button" id="disOk">OK</button>`);
    X.$('#disOk').onclick = () => { X.closeSheet(); X.renderRehab(); X.renderToday(); };
  };
}
