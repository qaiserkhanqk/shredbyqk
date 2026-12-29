// The one save step for blood results (28 Dec 2026).
// Rule: an urgent saved result is never replaced, hidden or undone unless it was named on screen and tapped.
// Every route that changes S.longevity.bloods runs inside saveBloods(): upload, paste, typing, editing, removing, putting
// back, Undo, settling a conflict, sign-up, sample dates and deleting a sample (tests/blood-guard.test.mjs checks that none
// is left out). It does not look at HOW results were matched: it compares the results before and after. When an urgent one
// is gone, or no longer counts as urgent, and was not named, everything is put back as it was and she is asked, by name.
// 30 Dec 2026: the same for an urgent value that is read but not saved yet (S.longevity.importDraft): it stays, with its
// warning, until it is saved or she is shown it by name and drops it. Every change to that report runs in here too.
// What it leaves alone: which results are urgent (js/bloods.js assess) and how a later normal result of the same day
// affects an earlier urgent one (the clinicians' ruling in safetyAlerts).
import * as B from './bloods.js';
import { safetyAlertsFor } from './bloodsplan.js';
import { pendingEntries, setAside } from './bloodimport.js';

const KEYS = ['longevity', 'bloodPlan', 'lg'], copy = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const standsOut = k => k === 'urgent' || k === 'verify';
const rowsOf = S => (Array.isArray(S?.longevity?.bloods) ? S.longevity.bloods : []).filter(e => e && B.isLive(e));
const kindsOf = (S, now) => new Map(safetyAlertsFor(S, now).map(a => [a.entry.resultId, a.kind]));
/** Every urgent result saved now, with how it is shown. */
function urgentNow(S, now) {
  const sex = S.profile?.sex, ctx = B.resultContext(S), kinds = kindsOf(S, now);
  return rowsOf(S).filter(e => !e.demo && B.validEntry(e) && B.assess(e, sex, ctx).level === 'urgent').map(e => ({ e: copy(e), kind: kinds.get(e.resultId) }));
}
/** Which of them no longer stand. Two saved results with the same number are two results: each needs its own, still urgent. */
// all: everything is replaced at once (a backup, joined entries): the same number on another day is another result, and one
// that would only be history is named too.
function gone(before, S, now, all = false) {
  const sex = S.profile?.sex, ctx = B.resultContext(S), free = new Set(rowsOf(S).filter(e => B.validEntry(e) && B.assess(e, sex, ctx).level === 'urgent')), kinds = kindsOf(S, now);
  const same = (x, e) => x.id === e.id && B.sameNumber(x, e), sameDay = (x, e) => B.sampleDay(x) === B.sampleDay(e), left = [], out = [];
  const take = (b, find) => {
    const t = [...free].find(x => same(x, b.e) && find(x)); if (!t) return false; free.delete(t);
    const k = kinds.get(t.resultId), moved = t.at !== b.e.at || (t.drawTime || '') !== (b.e.drawTime || '');
    // Two values now: only "check this value", and the hold goes. Or its own day or time changed and it no longer warns.
    if ((b.kind === 'urgent' && k === 'verify') || ((moved || all) && standsOut(b.kind) && !standsOut(k))) out.push(b.e);
    return true;
  };
  for (const b of before) if (!take(b, x => x.resultId === b.e.resultId)) left.push(b);
  for (const b of left) if (!take(b, x => sameDay(x, b.e)) && (all || !take(b, () => true))) out.push(b.e);
  return out;
}
/** Put `to` back to what `was` held, keeping the object itself (screens hold on to it). */
function restore(to, was) { for (const k of Object.keys(to)) delete to[k]; Object.assign(to, was); }

/**
 * Run one change to the blood results. named: the ids of the results the tapped button named on screen.
 * also: other objects the change writes to (the report being checked).
 * @returns {{ ok: true, value } | { ok: false, lost: object[] }} not ok: nothing was changed.
 */
export function commitBloods(S, change, { named = [], also = [], now = Date.now() } = {}) {
  B.ensureResultIds(S.longevity?.bloods);
  const known = new Set(named), before = urgentNow(S, now), wait = waitingUrgent(S, undefined, now), was = KEYS.map(k => copy(S[k])), more = also.map(copy), had = new Set(rowsOf(S).map(e => e.resultId));
  const back = () => { KEYS.forEach((k, i) => { if (was[i] === undefined) delete S[k]; else if (S[k] && typeof S[k] === 'object') restore(S[k], was[i]); else S[k] = was[i]; }); also.forEach((o, i) => restore(o, more[i])); };
  let value; try { value = change(named); } catch (e) { back(); throw e; }
  const lost = [...gone(before, S, now), ...waitGone(wait, S, now, had)].filter(e => !known.has(markOf(e)));
  if (!lost.length) return { ok: true, value };
  back(); return { ok: false, lost };
}
/** Urgent results of a report that still waits for her answer: not saved yet, but her screen warns about them. */
export function waitingUrgent(S, draft = S.longevity?.importDraft, now = Date.now()) {
  if (!Array.isArray(draft?.collections)) return [];
  const sex = S.profile?.sex, ctx = B.resultContext(S);
  return pendingEntries(draft, now, { profileName: S.profile?.name || '' }).filter(e => B.assess(e, sex, ctx).level === 'urgent');
}
/** How a result is named in `named`: a saved one by its id, a waiting one by its row in the report. */
export const markOf = e => (e.rid ? `w:${e.rid}` : e.resultId);
/** Which waiting ones are neither waiting any more nor saved. A page she said is another person's is not hers to lose. */
// The same number of another day is another result. Only a value with no day yet may match one saved now on any day, and each
// saved one stands for one of those.
function waitGone(before, S, now, had) {
  if (!before.length) return [];
  const sex = S.profile?.sex, ctx = B.resultContext(S), d = S.longevity?.importDraft, number = (x, e) => x.id === e.id && B.sameNumber(x, e), same = (x, e) => number(x, e) && ((x.rid && x.rid === e.rid) || (!!e.drawDate && B.sampleDay(x) === e.drawDate));
  const still = [...waitingUrgent(S, d, now), ...rowsOf(S).filter(e => B.validEntry(e) && B.assess(e, sex, ctx).level === 'urgent')];
  const aside = new Set(d ? setAside(d, S.profile?.name || '').flatMap(x => d.collections[x.ci].rows.map(r => r.rid)) : []);
  const fresh = still.filter(x => !x.rid && !had.has(x.resultId));
  return before.filter(e => { if (aside.has(e.rid) || still.some(x => same(x, e))) return false; const i = e.drawDate ? -1 : fresh.findIndex(x => number(x, e)); if (i >= 0) fresh.splice(i, 1); return i < 0; });
}
/** The urgent results that would go, or stop counting as urgent, if `next` took the place of what is on this phone. */
export function urgentLost(S, next, now = Date.now()) {
  const before = urgentNow(S, now), d = S.longevity?.importDraft, wait = d ? waitingUrgent(S, d, now) : [];
  const xs = next?.longevity?.bloods, bloods = Array.isArray(xs) ? xs.filter(e => e && typeof e === 'object').map(e => ({ ...e })) : []; B.ensureResultIds(bloods); // an old file has no ids
  return [...gone(before, { ...next, profile: { ...S.profile, ...next?.profile }, longevity: { ...next?.longevity, bloods } }, now, true), ...unnamed(wait.length ? waitingUrgent({ ...next, profile: { ...S.profile, ...next?.profile } }, next?.longevity?.importDraft, now) : [], wait)];
}
const nameOf = e => `${e.resultId || ''}|${e.id}|${e.q || ''}${e.value}|${e.unit}|${B.sampleDay(e)}`;
/** Are there urgent results in `now` that were not in the list she saw? */
export const unnamed = (shown, now) => { const seen = new Set(shown.map(nameOf)); return now.filter(e => !seen.has(nameOf(e))); };
/** Ask by name about what find() lists, for a change that replaces everything at once. It is read again after "Go on": what
 *  came in meanwhile (another window, a report) is asked about too. yes() must work from what is there then. */
export function askAbout(find, yes, no = () => {}, shown = []) {
  const lost = unnamed(shown, find()); if (!lost.length) return yes();
  openAsk(lost, () => askAbout(find, yes, no, [...shown, ...lost]), no);
}
let waiting = null;
/** The open question, or null. A report that finishes reading does `while (asking()) await asking();` and goes on in the same step, so two of them take turns. */
export const asking = () => waiting;
function openAsk(lost, yes, no, html) { let free; waiting = new Promise(r => { free = r; }); const then = f => () => { waiting = null; free(); f(); }; ask(lost, then(yes), then(no), html); }
/**
 * The same, with the question. done(value) runs once it is saved; cancel(lost) when she keeps the result, or when the
 * results changed while the question was open (another window): her answer was about what was there before.
 * change(named) runs again after "Go on", on rows put back as copies: it must look its rows up by id each time.
 */
export function saveBloods(S, change, { named = [], also = [], done, cancel, now = Date.now() } = {}) {
  const r = commitBloods(S, change, { named, also, now });
  if (r.ok) { done?.(r.value); return true; }
  // Each question names results that were not named before, so it ends: at most once for every urgent result saved.
  // A report that finishes reading waits for the answer (asking): it must not take the place of the one being asked about.
  const sig = () => JSON.stringify([S.longevity?.bloods, S.longevity?.importDraft]), was = sig(), no = () => cancel?.(r.lost);
  openAsk(r.lost, () => (sig() === was ? saveBloods(S, change, { named: [...named, ...r.lost.map(markOf)], also, done, cancel }) : no()), no);
  return false;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const words = e => { const s = B.shown(e); return `${B.marker(e.id).name} ${e.q ? e.q + ' ' : ''}${s.value} ${s.unit}`; };
const day = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** One line per urgent result: test, number, day. */
export const namesHTML = lost => lost.map(e => `<span><b>${esc(words(e))}</b> <span class="muted small">${esc(day(new Date(`${B.sampleDay(e)}T12:00`).getTime()))}</span></span>`).join('');
export const askHTML = lost => `<div class="stack"><h2 class="display h2">${lost.length === 1 ? 'This changes an urgent result' : 'This changes urgent results'}</h2>${namesHTML(lost)}
  <button type="button" class="cta full" data-bgkeep>${lost.length === 1 ? 'Keep it' : 'Keep them'}</button><button type="button" class="ghost full" data-bgout>Go on</button></div>`;
/** The question before a new report takes the place of an unfinished one. Urgent values that wait in it are named. */
export const reportHTML = lost => `<div class="stack"><h2 class="display h2">Finish the report you started, or discard it?</h2>${namesHTML(lost)}
  <button type="button" class="cta full" data-bgkeep>Finish it</button><button type="button" class="ghost full" data-bgout>Discard it</button></div>`;
/** find(): the unfinished report now, or null. Read again after "Discard it": only the report she was asked about goes. */
export function askReport(S, find, yes, no, seen = '', named = []) {
  const d = find(), sig = d ? JSON.stringify(d) : ''; if (!d || sig === seen) return yes(named);
  const xs = waitingUrgent(S, d); openAsk(xs, () => askReport(S, find, yes, no, sig, xs.map(markOf)), no, reportHTML);
}
function askInDialog(lost, yes, no, html = askHTML) {
  const id = 'bloodAsk'; document.getElementById(id)?.remove();
  const dlg = document.createElement('dialog'); dlg.id = id; dlg.className = 'body-ask'; dlg.setAttribute('role', 'alertdialog'); dlg.setAttribute('aria-label', html === askHTML ? 'Urgent result' : 'Unfinished report'); dlg.innerHTML = html(lost); document.body.appendChild(dlg);
  let over = false; const end = f => { if (over) return; over = true; try { dlg.close(); } catch { /* not open */ } dlg.remove(); f(); };
  dlg.querySelector('[data-bgkeep]').onclick = () => end(no); dlg.querySelector('[data-bgout]').onclick = () => end(yes);
  dlg.addEventListener('cancel', e => { e.preventDefault(); end(no); }); // the back key keeps the result
  try { dlg.showModal(); } catch { dlg.setAttribute('open', ''); }
}
let ask = askInDialog;
/** Tests answer the question themselves. */
export const setAsk = f => { ask = f || askInDialog; };
/** The urgent results in one saved sample, for a question that is already on screen. */
export const urgentIn = (S, hit, now = Date.now()) => urgentNow(S, now).map(x => x.e).filter(hit);
