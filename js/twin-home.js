// "Why today?": the Twin's own account of today's one decision, opened from Home (Digital Twin brief, 25 Dec 2026,
// section 06). It draws js/decision.js forWhy and nothing else: no screen here works out an answer of its own.
//
//   initTwinHome(ctx)   ctx from js/app.js: { S(), persist, toast, openSheet, closeSheet, refresh, go(id), see(sel),
//                       decision() → today's decision, mayDo(action), openTime(), changes() → today's change log }
//   whyHTML(w, o)       the sheet as text (pure, tested in tests/twin-home.test.mjs)
//   openWhy()           open it. Every button asks the decision again at the tap.
//
// What it shows, in this order: what matters today and the one next action; the reason; what changed today; today's
// plan by department (done, waiting, offered, held back); what each department last said, with honest "no recent
// information"; what would change the answer; and the member's joined-up planning choice.
// What it never shows: a score, a body-part risk colour, a blood value, a cycle date or another member's anything.
import * as D from './decision.js';
import * as TWC from './twin-consent.js';
import { freshRows, AREAS } from './twin-fresh.js';
import { accountOf } from './barrier.js';
import { DEPT_NAME, makeDispatcher } from './twin-coord.js';

// Opening a task goes through the dispatcher (js/twin-coord.js): only an operation registered here can run, its
// argument is checked, a task from an older decision or another member is dropped, and the decision is asked again
// before and after. Every operation here only opens the owning screen; the department itself records what was done.
const opened = r => ({ validate: a => (a && typeof a.task === 'string' && a.task.length > 0) || 'task', run: () => r });
let DISPATCH = null;
const dispatcher = () => DISPATCH || (DISPATCH = makeDispatcher(Object.entries(ROUTES).reduce((reg, [op, r]) => { for (const dept of r.depts) (reg[dept] ||= {})[op] = opened(r); return reg; }, {}), { maxRetries: 0, timeoutMs: 2000 }));
/** Open one task's own screen. Returns { ok, reason? }. Exported for tests. */
export async function openTask(t, ctx) {
  const r = ROUTES[t?.op]; if (!r) return { ok: false, reason: 'unknown-op' };
  const cur = () => { const d = ctx.decision(); return d ? { subject: d.member, decisionRev: d.revision, permissionVersion: d.permission?.version ?? 0, permitted: a => ctx.mayDo(a).ok } : null; };
  // A tap is not a state change, so the key carries the second: a double tap is one opening, a later tap opens again.
  const res = await dispatcher().dispatch({ ...t, action: r.action, args: { task: t.id }, idem: `${t.idem}#${Math.floor((ctx.now?.() ?? Date.now()) / 1000)}` }, { current: cur });
  return res.ok ? { ok: true, route: res.value, duplicate: !!res.duplicate } : res;
}

let X = null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Where a task's own department opens. Only these routes exist; anything else has no button.
export const ROUTES = Object.freeze({ 'open-training': { go: 'train', action: 'start-workout', depts: ['training'] }, 'open-run': { go: 'train', action: 'start-workout', depts: ['training', 'running'] }, 'open-rehab': { go: 'rehab', action: 'rehab', depts: ['rehab', 'training'] }, 'open-checkin': { see: '#readyCard', action: 'check-in', depts: ['checkin'] }, 'open-food': { go: 'food', action: 'log-food', depts: ['food'] } });
const STATE_WORD = Object.freeze({ proposed: 'To do', 'awaiting-input': 'Waiting for you', accepted: 'Chosen', active: 'In progress', completed: 'Done', declined: 'Not today', deferred: 'Later', blocked: 'Held back today', cancelled: 'Cancelled', expired: 'Ended', superseded: 'Replaced' });
const when = (at, now) => { if (!Number.isFinite(at)) return ''; const m = Math.round((now - at) / 60e3); return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

export function whyHTML(w, { now = Date.now(), permission = null, asked = false, changes = [], editing = false, waiting = false, fresh = [], privatePages = [] } = {}) {
  if (!w) return '<h2 class="display h2">Why today?</h2><p class="small" style="margin:0">Today\'s plan could not be read. Close and reopen the app.</p>';
  const head = w.restricted ? 'Training is off today' : (w.next?.label || 'Today');
  const tasks = w.tasks.filter(t => !['superseded', 'cancelled'].includes(t.state));
  const taskRow = t => {
    const open = ['proposed', 'awaiting-input', 'deferred'].includes(t.state), r = ROUTES[t.op];
    return `<li data-task-state="${esc(t.state)}"><span><b>${esc(DEPT_NAME[t.dept] || t.dept)}</b> · <span class="muted">${esc(STATE_WORD[t.state] || t.state)}</span><br><span class="small">${esc(t.reason)}</span></span>
      ${open ? `<span class="btn-row" style="margin:0">${r ? `<button type="button" class="ghost" data-tw="do:${esc(t.id)}">Open</button>` : ''}<button type="button" class="linkbtn" data-tw="no:${esc(t.id)}" aria-label="Not today: ${esc(t.reason)}">Not today</button></span>` : t.state === 'declined' ? `<button type="button" class="linkbtn" data-tw="back:${esc(t.id)}">Put it back</button>` : ''}</li>`;
  };
  const deps = w.departments.map(d => `<li><b>${esc(d.name)}</b>${d.updatedAt ? ` <span class="muted small">· ${esc(when(d.updatedAt, now))}</span>` : ''}<br><span class="small">${esc([...d.facts, ...d.offered, ...d.waiting, ...d.missing].join(' · ') || d.line)}</span>${d.facts.length || d.offered.length || d.waiting.length ? `<br><span class="muted small">${esc(d.line)}</span>` : ''}</li>`).join('');
  const ch = changes.length ? `<h3 class="eyebrow" style="margin:0">What changed today</h3><ul class="small" style="margin:0;padding-left:18px">${changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : '';
  // 27 Dec 2026 (six-month Twin brief, section 1): dates and sources of what the Twin may use. No total, nothing owed.
  const dayText = d => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const upToDate = fresh.length ? `<details id="twFresh"><summary class="small"><b>What's up to date?</b></summary><ul class="small" style="list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px">${fresh.map(r => `<li data-fresh="${r.id}" data-state="${r.state}"><b>${esc(r.name)}</b> <span class="muted">${r.state === 'none' ? 'Nothing yet' : `<span>${r.state === 'today' ? 'Today' : esc(dayText(r.day))}</span>${r.state === 'old' ? ' · <span>Out of date</span>' : ''} · <span>${esc(r.source)}</span>`}</span>${r.add ? ` <button type="button" class="linkbtn" data-tw="add:${r.id}">${esc(r.add.label)}</button>` : ''}</li>`).join('')}</ul></details>` : '';
  const cats = TWC.CATEGORIES.map(c => `<label class="small" style="display:flex;gap:8px;align-items:flex-start;min-height:44px"><input type="checkbox" data-tw-cat="${c.id}" ${permission?.cats?.[c.id] ? 'checked' : ''}><span><b>${esc(c.label)}</b><br><span class="muted">${esc(c.uses)}</span></span></label>`).join('');
  const results = TWC.RESULT_CATEGORIES.filter(c => privatePages.includes(c.dept) || permission?.results?.[c.dept]), sends = Object.keys(permission?.results || {}).length > 0;
  const consent = editing
    ? `<p class="small" style="margin:0">${esc(TWC.PLAN_CONSENT_TEXT)}</p><div class="stack" role="group" aria-label="What your Twin may use">${cats}</div>
       ${results.length ? `<p class="small" style="margin:0" id="twResults">${esc(TWC.RESULT_TEXT)}</p><div class="stack" role="group" aria-label="Private pages: one word only">${results.map(c => `<label class="small" style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" data-tw-cat="${c.id}" ${permission?.results?.[c.dept] ? 'checked' : ''}><b>${esc(c.label)}</b></label>`).join('')}</div>` : ''}
       <p class="muted small" style="margin:0">Details from blood results, Longevity, genes and skin are never used here. They stay on their own screens.</p>
       <p class="muted small" style="margin:0">Cycle has its own switch, on the Cycle page.</p>
       <div class="btn-row"><button type="button" class="cta" data-tw="consent-save">Save my choice</button><button type="button" class="ghost" data-tw="consent-off">Use none</button></div>`
    : `<p class="small" style="margin:0">${permission?.on ? `Joined-up planning is on: ${esc(TWC.CATEGORIES.filter(c => permission.cats[c.id]).map(c => c.label).join(', '))}.` : waiting ? 'Joined-up planning is off now. This phone has not been able to store that yet, so the app keeps trying.' : asked ? 'Joined-up planning is off. Your plan, logging and help work as before.' : 'Your Twin can join things up when it plans your day, if you allow it.'}${sends ? ' Private pages send one word only.' : ''}</p>
       <div class="btn-row"><button type="button" class="linkbtn" data-tw="consent-edit">${permission?.on || sends ? 'Change or turn off' : 'Choose what it may use'}</button></div>`;
  return `<div id="twWhy" class="stack"><h2 class="display h2">Why today?</h2>
    <p style="margin:0"><b id="twHead">${esc(head)}</b></p>
    <p class="small" style="margin:0" id="twReason">${esc(w.reason || 'It is the next step in your plan.')}</p>
    ${w.limits.length ? `<p class="muted small" style="margin:0" id="twLimits">What is not known: ${w.limits.map(esc).join(' ')}</p>` : ''}
    <div class="btn-row">${w.restricted ? '<button type="button" class="cta" data-tw="go:train">See why training is off</button><button type="button" class="ghost" data-tw="help">Help now</button>' : '<button type="button" class="ghost" data-tw="time">I have less time today</button><button type="button" class="ghost" data-tw="done">I already did this</button>'}</div>
    ${ch}
    ${tasks.length ? `<h3 class="eyebrow" style="margin:0">Today's plan</h3><ul class="tw-tasks" style="list-style:none;margin:0;padding:0;display:grid;gap:10px">${tasks.map(taskRow).join('')}</ul>` : '<p class="muted small" style="margin:0">Nothing else is planned today.</p>'}
    ${deps ? `<details><summary class="small"><b>What each part of the app said</b></summary><ul class="small" style="margin:8px 0 0;padding-left:18px;display:grid;gap:8px">${deps}</ul></details>` : ''}
    ${upToDate}
    ${w.changes.length ? `<details><summary class="small"><b>What would change this</b></summary><ul class="small" style="margin:8px 0 0;padding-left:18px">${w.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
    <h3 class="eyebrow" style="margin:0">Joined-up planning</h3>${consent}
    <p class="muted small" style="margin:0">This is your plan for today, not a medical assessment.</p></div>`;
}

export function initTwinHome(ctx) {
  X = ctx; try { retryChoice(); globalThis.document?.addEventListener?.('visibilitychange', () => { if (!document.hidden) retryChoice(); }); } catch (e) { console.warn(e); }
  globalThis.__qkWhyToday = () => openWhy();
  try { const b = document.getElementById('tcWhyToday'); if (b) b.onclick = () => openWhy(); } catch { /* no document in tests */ }
}
// 26 Dec 2026 (launch audit T16): a withdrawal this phone could not store. Kept apart from the record because it is the
// record that could not be written: which categories stay allowed, when, and for which account. No health data.
const OFF_KEY = 'shred_twin_off_v1';
const note = { read: () => { try { return JSON.parse(localStorage.getItem(OFF_KEY) || 'null'); } catch { return null; } }, write: x => { try { localStorage.setItem(OFF_KEY, JSON.stringify(x)); return true; } catch { return false; } }, clear: () => { try { localStorage.removeItem(OFF_KEY); } catch { /* no storage */ } } };
const choiceCtx = () => ({ getS: () => X.S(), save: () => X.persist(), note, member: accountOf });
let unstored = false; // a withdrawal in force that is not stored yet
function retryChoice() {
  if (!note.read()) return;
  const r = TWC.retryOff(Date.now(), choiceCtx()); unstored = r === 'waiting';
}
// 26 Dec 2026 (launch audit T15): "I already did this" opens the place where the step on the screen is logged. Opening
// a screen records nothing. Where each step of js/todaycard.js GO is logged:
const LOG_AT = Object.freeze({
  train: ['go', 'Log it in Train and your plan updates.'], rehab: ['go', 'Log it in Rehab and your plan updates.'], food: ['go', 'Log it in Nutrition and your plan updates.'],
  readyCard: ['see', 'Answer it here and your plan updates.'], homeWeigh: ['see', 'Enter your weight here and your plan updates.'],
  calm: ['go', 'Opened Calm. Nothing was logged by this tap.'], progress: ['go', 'This is your week as it is logged.'],
});
const stepKey = d => (d && !d.restricted && d.primary ? `${d.day}|${d.primary.act}|${d.primary.go || ''}|${d.primary.label || ''}` : '');
let stepShown = '';
const view = (editing = false) => {
  const d = X.decision(), w = D.forWhy(d), S = X.S(); stepShown = stepKey(d);
  // forWhy leaves the operation out of each task on purpose; the route is looked up from the decision itself.
  if (w && d) w.tasks = w.tasks.map(t => ({ ...t, op: d.tasks.find(x => x.id === t.id)?.op || null }));
  return whyHTML(w, { now: Date.now(), permission: TWC.permission(S), asked: TWC.planAsked(S), changes: X.changes?.() || [], editing, waiting: unstored, fresh: freshRows(S, { now: Date.now(), permission: TWC.permission(S) }), privatePages: X.privatePages?.() || [] });
};
/** Home's one-time question (js/laterq.js 'twin'): her yes allows every shared area; private pages keep their own switches. Returns true when stored. */
export function joinUp() {
  const r = TWC.choose(TWC.CATEGORIES.map(c => c.id), Date.now(), choiceCtx()); unstored = !r.stored && r.off; X.refresh?.(); X.forget?.();
  X.toast(r.stored ? 'On. You can change it under Why today?' : 'Not turned on: this phone could not store your choice. Free some space and try again.'); return !!r.stored;
}
/** The same choice, area by area. */
export function chooseJoined() { if (!X) return false; draw(view(true)); return true; }
export function openWhy() {
  if (!X) return false;
  draw(view()); return true;
}
function draw(html) { X.openSheet(html); const body = document.getElementById('rsheetBody'); if (body) body.onclick = onClick; }
function onClick(e) {
  const b = e.target.closest('[data-tw]'); if (!b) return;
  const i = b.dataset.tw.indexOf(':'), act = i < 0 ? b.dataset.tw : b.dataset.tw.slice(0, i), arg = i < 0 ? '' : b.dataset.tw.slice(i + 1), S = X.S();
  if (act === 'go') { X.closeSheet(); return X.go(arg); }
  if (act === 'help') { X.closeSheet(); return X.help?.(); }
  if (act === 'time') { X.closeSheet(); return X.openTime?.(); }
  if (act === 'done') {
    const d = X.decision(), was = stepShown, key = stepKey(d);
    if (!key) return draw(view());
    if (key !== was) { draw(view()); return X.toast(['Your next step has changed.', d.primary.label, 'Tap again if that is the one you did.'].filter(Boolean).join(' ')); }
    const [how, say] = LOG_AT[d.primary.go] || LOG_AT.train; X.closeSheet(); X.toast(say);
    return how === 'see' ? X.see?.(`#${d.primary.go}`) : X.go(LOG_AT[d.primary.go] ? d.primary.go : 'train');
  }
  if (act === 'add') { const a = AREAS.find(x => x.id === arg)?.add; if (!a) return; X.closeSheet(); return a.go ? X.go(a.go) : X.see?.(a.see); }
  if (act === 'consent-edit') return draw(view(true));
  if (act === 'consent-save' || act === 'consent-off') {
    const picked = act === 'consent-off' ? [] : [...document.querySelectorAll('#rsheetBody [data-tw-cat]:checked')].map(x => x.dataset.twCat);
    const r = TWC.choose(picked, Date.now(), choiceCtx()); unstored = !r.stored && r.off; X.refresh?.(); X.forget?.(); // what was worked out under the old choice goes at once
    X.toast(r.stored ? (r.missing.length ? 'Your choice changed in another window. Check it below.' : picked.length ? 'Saved. Your Twin uses only what you chose.' : 'Joined-up planning is off. Nothing else changed.')
      : r.off ? ['What you took away is off now.', r.missing.length ? 'Nothing new was turned on.' : '', 'This phone could not store the change, so the app keeps trying.', r.noted ? '' : 'Free some space, then check this choice when you next open the app.'].filter(Boolean).join(' ')
        : picked.length ? 'Not turned on: this phone could not store your choice. Free some space and try again.' : 'Joined-up planning is off. This phone could not store that answer, so you may be asked again.');
    return draw(view());
  }
  const d = X.decision(), t = d?.tasks.find(x => x.id === arg); if (!t) return draw(view()); // the task is gone: draw today as it is now
  if (act === 'do') {
    const r = ROUTES[t.op]; if (!r) return;
    const may = X.mayDo(r.action); // asked again at the tap: a restriction that arrived since the sheet opened still stops it
    if (!may.ok) { X.toast(may.text || 'That is held back today. Open Home to see why.'); return draw(view()); }
    return void openTask(t, X).then(res => {
      if (res.ok) { if (res.duplicate) return; X.closeSheet(); return res.route.go ? X.go(res.route.go) : X.see?.(res.route.see); }
      if (res.reason === 'blocked') X.toast(X.mayDo(r.action).text || 'That is held back today. Open Home to see why.');
      draw(view()); // stale, closed or refused: show today as it is now, change nothing
    });
  }
  if (act === 'no' || act === 'back') {
    const r = D.answerTask(S, d, t.id, act === 'no' ? 'declined' : (t.op === 'open-checkin' ? 'awaiting-input' : 'proposed'), { now: Date.now() });
    if (r.ok) { X.persist(); X.refresh?.(); }
    return draw(view());
  }
}
