// "I only have N minutes today": the one sheet Home, Training, Talk to Muhammad and voice all open (QK master brief,
// 23 Dec 2026, section 06, first journey). The rules live in js/decision.js; this file only draws and hands taps over.
//
//   initDecision(ctx)   ctx from js/app.js: { S, persist, toast, openSheet, closeSheet, refresh, facts(), preview(mins), go(id) }
//   current()           today's one decision (decide + remember); every screen reads this, none recomputes it
//   openTimeToday(n)    the preview: now against the shorter version, what stays, which day; Use it / Change minutes /
//                       Keep my plan / Why. With no number it asks for one.
//   undoTime()          back to the full session (Home's "Today was changed · Undo" calls it)
//   paintHome()         one line under Home's next action when today was made shorter
//   talkAnswer()        the three answers Talk to Muhammad gives from the record
// Everything is re-checked at the tap (js/decision.js applyTime), so a hold that arrives while the sheet is open
// closes it and nothing starts.
import * as D from './decision.js';
import { weekIf } from './twin-whatif.js';

let X = null, open = null; // open: { proposal, minutes }
// 27 Dec 2026: a preview lives here, not in the member's saved data, until "Use" is tapped (js/decision.js ctx.hold).
const hold = { pending: null };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CHIPS = [20, 25, 30, 40];

export function initDecision(ctx) {
  X = ctx;
  globalThis.__qkTimeToday = n => openTimeToday(n);
  globalThis.__qkDecision = () => current();
  // A hold, another account or a plan edit that lands while the app was in the background drops a stale preview.
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) recheck(); }); } catch { /* no document in tests */ }
}
const facts = () => { try { return X.facts(); } catch (e) { console.warn('decision facts', e); return null; } };

export function current() {
  if (!X) return null;
  const f = facts(); if (!f) return null;
  const d = D.decide(X.S, f);
  if (D.remember(X.S, d)) { try { X.persist(); } catch { /* storage full: the record is still shown */ } }
  return d;
}
/** Drop an open preview that no longer fits. Returns the reason, or null. */
export function recheck() {
  if (!X) return null;
  const f = facts(); if (!f) return null;
  // 23 Dec 2026 (Codex regression brief, Phase 3): the coach lock and today's exercises are part of the check too.
  const why = D.invalidate(X.S, { now: f.now, day: f.day, account: f.member, planRev: f.planRev, gate: f.gate, session: f.session, items: f.items || [], locked: !!f.brain?.locked, permission: f.permission, hold });
  if (why && open) { open = null; X.closeSheet(); X.toast(why === 'restricted' ? 'Training is off today, so the shorter session was not used.' : stale(why)); X.refresh?.(); }
  return why;
}
// One short line for an offer that can no longer be used (23 Dec 2026, Codex Phase 3). Nothing else is changed.
const stale = why => ({
  'coach-lock': 'Your coach has set today\'s session, so it was not changed.',
  'no-session': 'Today\'s session is no longer planned, so nothing was changed.',
  replaced: 'Today\'s session has changed, so that offer no longer fits. Nothing was changed.',
  started: 'A workout is in progress; it was not changed.', done: 'Today\'s session is already done, so nothing was changed.',
}[why] ?? 'That offer is out of date. Open it again.');

const refusal = r => ({
  restricted: r.text || 'Training is off today.', 'no-session': 'There is no session planned today.', done: 'Today\'s session is already done. Nice work.',
  started: 'A workout is in progress. Use "Short on time?" inside it.', 'coach-lock': 'Your coach set this session. Ask them to change it.',
  fits: r.text, 'too-short': r.text, 'no-minutes': '',
}[r.reason] ?? 'Nothing changed.');

function askHTML(note = '') {
  return `<h2 class="display h2">Short on time today?</h2>${note ? `<p class="small" role="status" style="margin:0">${esc(note)}</p>` : ''}
    <p class="muted small" style="margin:0">How many minutes do you have? You will see the shorter session before anything changes.</p>
    <div class="ob-pick" role="group" aria-label="Minutes today">${CHIPS.map(m => `<button type="button" data-dt="mins:${m}"><b>${m} minutes</b></button>`).join('')}</div>
    <div class="btn-row"><button type="button" class="ghost" data-dt="keep">Keep my plan</button></div>`;
}
function previewHTML(p, pv, whyOpen) {
  // 27 Dec 2026: the week as a sum of minutes, finished sessions left out. No line when any length is not known.
  const wk = pv?.week?.length ? weekIf(pv.week.map(r => (r.day === p.day ? { ...r, minutes: p.from.minutes } : r)), { day: p.day, minutes: pv?.minutes || p.to.minutes }) : null;
  const week = wk?.ok && wk.same.length ? `<p class="small" id="dtWeek" style="margin:0"><b>Still to do this week:</b> ${wk.after} min, was ${wk.planned}. Only today changes.</p>` : '';
  const list = pv?.items?.length ? `<p class="small" style="margin:0">${pv.items.map(i => `${esc(i.name)} ${i.sets}×`).join(', ')}</p>` : '';
  const cut = pv?.cut?.length ? `<p class="muted small" style="margin:0">Left out today: ${pv.cut.map(esc).join(', ')}.</p>` : '';
  // 23 Dec 2026 (found by tests/decision-time.cjs): the fitter never goes below two main lifts at two sets with their
  // warm-up sets (js/warmup.js fitTo), so a heavy day can come out a little over the minutes asked. The sheet used to
  // print "With 20 minutes: about 21 min". It now says plainly that this is the shortest version and how far over it is.
  const got = pv?.minutes || p.to.minutes, over = got > p.to.minutes;
  const line = over
    ? `<p class="small" style="margin:0" id="dtOver"><b>Shortest version of today:</b> about ${got} min${pv?.items?.length ? ` · ${pv.items.length} exercises` : ''}. That is ${got - p.to.minutes} min over your ${p.to.minutes}. It keeps the two main lifts and their warm-up sets.</p>`
    : `<p class="small" style="margin:0"><b>With ${p.to.minutes} minutes:</b> about ${got} min${pv?.items?.length ? ` · ${pv.items.length} exercises` : ''}</p>`;
  return `<h2 class="display h2">${p.to.minutes} minutes today</h2>
    <p class="small" style="margin:0"><b>Now:</b> about ${p.from.minutes} min${pv?.fullCount ? ` · ${pv.fullCount} exercises` : ''}</p>
    ${line}${list}${cut}${week}
    <p class="muted small" style="margin:0">Today only. Your programme, your other days and your logged sets stay as they are. You can undo this.</p>
    <div class="btn-row"><button type="button" class="cta" data-dt="accept">${over ? 'Use the shortest version' : `Use ${p.to.minutes} minutes`}</button><button type="button" class="ghost" data-dt="keep">Keep my plan</button></div>
    <div class="btn-row"><button type="button" class="linkbtn" data-dt="adjust">Change minutes</button><button type="button" class="linkbtn" data-dt="why" aria-expanded="${whyOpen ? 'true' : 'false'}">Why?</button></div>
    ${whyOpen ? '<p class="small" id="dtWhy" style="margin:0">A short session you finish does more than a long one you skip. Main lifts stay because they carry most of the result; extras go first. A shorter day still counts as following your plan, and it is recorded as the shorter session it was.</p>' : ''}`;
}

export function openTimeToday(minutes) {
  if (!X) return false;
  const f = facts(); if (!f) return false;
  const n = typeof minutes === 'string' ? D.parseMinutes(minutes) ?? +minutes : minutes;
  if (!(n > 0)) { // no number said: ask, unless nothing could be offered anyway
    const probe = D.timeProposal({ decision: {} }, D.MIN_MINUTES, { now: f.now, day: f.day, account: f.member, planRev: f.planRev, gate: f.gate, session: f.session, locked: f.brain?.locked, also: f.also });
    if (!probe.ok && probe.reason !== 'fits') { X.toast(refusal(probe)); if (probe.reason === 'restricted') X.go?.('train'); return false; }
    open = { proposal: null }; draw(askHTML()); return true;
  }
  const r = D.timeProposal(X.S, n, { now: f.now, day: f.day, account: f.member, planRev: f.planRev, gate: f.gate, session: f.session, locked: f.brain?.locked, items: f.items || [], also: f.also, permission: f.permission, hold });
  if (!r.ok) {
    if (r.reason === 'too-short' || r.reason === 'fits') { open = { proposal: null }; draw(askHTML(refusal(r))); return true; }
    X.toast(refusal(r)); if (r.reason === 'restricted') X.go?.('train'); return false;
  }
  open = { proposal: r.proposal, why: false, pv: X.preview?.(n) || null };
  draw(previewHTML(open.proposal, open.pv, false)); return true;
}
function draw(html) { X.openSheet(html); const body = document.getElementById('rsheetBody'); if (body) body.onclick = onClick; }

function onClick(e) {
  const b = e.target.closest('[data-dt]'); if (!b || !open) return;
  const [act, arg] = b.dataset.dt.split(':');
  if (act === 'mins') return void openTimeToday(+arg);
  if (act === 'adjust') { open = { proposal: null }; return draw(askHTML()); }
  if (act === 'why') { open.why = !open.why; return draw(previewHTML(open.proposal, open.pv, open.why)); }
  const f = facts(), p = open.proposal;
  if (act === 'keep' && !p) { open = null; X.closeSheet(); return X.toast('Kept as planned.'); }
  if (!f || !p) return;
  if (b.disabled) return; b.disabled = true; // a second tap does nothing; applyTime would refuse it anyway
  const r = D.applyTime(X.S, p, act === 'accept' ? 'accept' : 'keep', { now: Date.now(), day: f.day, account: f.member, planRev: f.planRev, gate: f.gate, session: f.session, items: f.items || [], locked: !!f.brain?.locked, permission: f.permission, hold });
  open = null; if (r.ok && r.change) X.persist(); X.closeSheet(); X.refresh?.();
  if (!r.ok) { X.toast(r.reason === 'restricted' ? 'Training is off today, so nothing was changed.' : stale(r.reason)); if (r.reason === 'restricted') X.go?.('train'); return; }
  X.toast(act === 'accept' ? `Today: about ${p.to.minutes} minutes. Your usual plan stays as it is.` : 'Kept as planned.');
}

export function undoTime() {
  if (!X) return false;
  const f = facts(); if (!f) return false;
  let r = D.undoTime(X.S, { now: Date.now(), day: f.day, session: f.session, loggedSince: f.loggedSince || 0 });
  if (!r.ok && r.reason === 'reconfirm') { if (!confirm('You have logged sets since the change. Undo anyway? Your logged sets stay.')) return false; r = D.undoTime(X.S, { now: Date.now(), day: f.day, session: f.session, loggedSince: f.loggedSince || 0, confirm: true }); }
  if (!r.ok) { if (r.reason === 'completed') X.toast('Today\'s session is done, so there is nothing to restore.'); return false; }
  X.persist(); X.refresh?.(); X.toast('Back to your usual session.'); return true;
}

/** One line on Home when today was made shorter (the Undo link beside it is Home's own "Today was changed · Undo"). */
export function paintHome() {
  const el = document.getElementById('tcTime'); if (!el) return;
  const h = D.forHome(current());
  el.hidden = !h?.line; el.textContent = h?.line || '';
}
/** The check an action runs again at the moment it happens (js/decision.js can), against today's decision as it is now. */
export const mayDo = action => { try { return D.can(current(), action); } catch { return { ok: false, reason: 'unknown' }; } };
export const talkAnswer = () => D.forTalk(current());
export const twinLine = () => D.forTwin(current());
