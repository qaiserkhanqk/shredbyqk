// The member's separate choice for joined-up planning (Digital Twin brief, 25 Dec 2026, section 05). Pure.
//
// The existing "Review my body" consent (js/twin/twin-ui.js, S.twin.consent, version 1) promised a read-only, local
// review that does not change the plan. That promise stands for everyone who gave it: this file never reads it as a
// yes to anything else, and never upgrades it.
//
// This is a second, optional, versioned choice: may the Twin use what one department knows when it plans the day with
// another (for example last night's sleep when it offers today's session)? It is given per category, and taken back
// per category or all at once. It covers planning on this phone only. It is not consent to research, to coach
// sharing, to export, to an outside AI service or to the community: those keep their own choices.
//
// Safety does not depend on this choice. Restrictions reach the decision through js/activity-gate.js, which each
// department feeds under its own existing permission, with a general line that names no condition. Declining here
// removes the optional joined-up effects and nothing else: the basic plan, logging and help carry on.
//
// Stored: S.twin.plan = { v, at, cats: { sleep: true, ... }, rev, withdrawnAt? }. `rev` rises on every change, so a
// decision or a task made under an older choice is stale (js/twin-coord.js dispatcher, js/decision.js inputs).
export const PLAN_CONSENT_VERSION = 1;
/** The categories a member can allow, with the plain words shown beside each. [J] wording. */
export const CATEGORIES = Object.freeze([
  { id: 'sleep', label: 'Sleep', uses: 'last night\'s sleep and your usual sleep' },
  { id: 'checkin', label: 'Morning check-in', uses: 'how you said you feel today' },
  { id: 'training', label: 'Training and running', uses: 'your sessions, runs and effort' },
  { id: 'rehab', label: 'Rehab', uses: 'that a rehab plan is running and its sessions' },
  { id: 'food', label: 'Food and water', uses: 'what you logged today' },
  { id: 'mind', label: 'Mind', uses: 'mood ratings you gave' },
  { id: 'schedule', label: 'Your time', uses: 'the minutes you say you have' },
]);
// 29 Dec 2026 (QK: "Yes, result only"): a private page may send the Twin its RESULT, one word such as "ease", when the
// member ticks it. The ids start with "r:" and are kept out of `cats`, so no detail, date, value or reason can be handed
// over under them (js/twin-coord.js collect still refuses these departments). A choice made before today holds none of
// these ids, so it never counts as a yes to them. Pregnancy is not sent, not even as a word (js/dept-verdicts.js).
export const RESULT_CATEGORIES = Object.freeze([
  { id: 'r:cycle', dept: 'cycle', label: 'Cycle' }, { id: 'r:bloods', dept: 'bloods', label: 'Blood results' },
  { id: 'r:longevity', dept: 'longevity', label: 'Longevity' }, { id: 'r:genes', dept: 'genes', label: 'Genes' }, { id: 'r:skin', dept: 'skin', label: 'Skin and hair' },
]);
export const RESULT_TEXT = 'Tick a private page to let it send one word, such as "ease today". Your plan and safety rules work the same either way.';
// Cycle has its own named yes on its own page (js/cycle/model.js linkUse, 29 Dec 2026), so it is not in this list.
// Their details are never offered here, on purpose: cycle, pregnancy, blood results, Longevity, genes, skin. Each stays inside its own
// screen under its own consent. If one of them needs activity held back, it does so through the general safety gate.
export const NEVER_JOINED = Object.freeze(['cycle', 'bloods', 'longevity', 'genes', 'skin', 'senses', 'supplements']);
export const PLAN_CONSENT_TEXT = 'Let your Twin join things up when it plans your day: for example, offer a shorter session after a short night. You choose what it may use. It is worked out on this phone. It never changes your plan without showing you first, and you can turn it off at any time. Safety advice does not depend on this choice.';
const IDS = [...CATEGORIES, ...RESULT_CATEGORIES].map(c => c.id);

export const planConsent = S => { const c = S?.twin?.plan; return c && c.v === PLAN_CONSENT_VERSION && Number.isFinite(c.at) && !c.withdrawnAt ? c : null; };
/** What the decision is given: { version, on, cats, results }. `results`: private departments that may send one word. version changes whenever the choice changes. */
export function permission(S) {
  const c = planConsent(S), rev = +S?.twin?.plan?.rev || 0;
  const cats = {}, results = {}; if (c) { for (const { id } of CATEGORIES) if (c.cats?.[id] === true) cats[id] = true; for (const { id, dept } of RESULT_CATEGORIES) if (c.cats?.[id] === true) results[dept] = true; }
  // Running rides with training; hydration with food (one category on the screen, two departments in the code).
  if (cats.training) cats.running = true; if (cats.food) cats.hydration = true;
  return Object.freeze({ version: rev, on: !!c && Object.keys(cats).length > 0, cats: Object.freeze(cats), results: Object.freeze(results) });
}
/** Give or change the choice. cats: ids to allow (anything else, and anything unknown, is off). */
export function grant(S, cats = [], now) {
  const t = (S.twin ||= {}), prev = t.plan || {}, on = {};
  for (const id of cats) if (IDS.includes(id)) on[id] = true;
  const fewer = !prev.withdrawnAt && Object.keys(prev.cats || {}).some(id => prev.cats[id] === true && !on[id]);
  t.plan = { v: PLAN_CONSENT_VERSION, at: now, cats: on, rev: (+prev.rev || 0) + 1 };
  if (fewer) clearDerived(S); // one category taken back is a withdrawal too
  return permission(S);
}
/** Take it back. Derived state made under it is cleared; the member's own records are untouched. */
export function withdraw(S, now) {
  const t = (S.twin ||= {}), prev = t.plan || {};
  t.plan = { v: PLAN_CONSENT_VERSION, at: prev.at ?? null, cats: {}, rev: (+prev.rev || 0) + 1, withdrawnAt: now };
  clearDerived(S);
  return permission(S);
}
/** Remove what was worked out from joined-up inputs: today's tasks and any waiting preview. Never a diary entry.
 *  26 Dec 2026 (launch audit T18): an ordinary answer stays. "Not today" or "Later" on a department's own task used no
 *  joined-up permission, so taking the permission back does not undo it. Only the answer is kept, not the words. */
const OWN_DEPTS = ['training', 'running', 'rehab', 'checkin']; // stores written before `own` was kept: these departments only ever sent their own facts
export function clearDerived(S) {
  const d = S?.decision; if (!d) return false;
  let changed = false;
  if (d.tasks) {
    const keep = Object.fromEntries(Object.entries(d.tasks).filter(([, t]) => ['declined', 'deferred'].includes(t?.state) && (t.own === true || (t.own === undefined && OWN_DEPTS.includes(t.dept))))
      .map(([id, t]) => [id, { state: t.state, at: t.at ?? null, by: t.by ?? null, evidence: null, idem: t.idem, dept: t.dept, reason: '', day: t.day, own: true }]));
    if (Object.keys(keep).length) d.tasks = keep; else delete d.tasks;
    changed = true;
  }
  if (d.pending && d.pending.joined === true) { d.pending = null; changed = true; }
  return changed;
}
/** Has the member been asked at all? (Declined and never-asked are different: declined is not asked again.) */
export const planAsked = S => !!S?.twin?.plan;

/* ---------- 26 Dec 2026 (launch audit T16): a choice counts once it is stored ----------
 * Giving permission: active only after the phone has stored it. A failed save leaves the choice as it was.
 * Taking it back: works at once, whatever the storage does. If it could not be stored, a small note (js/twin-home.js
 * keeps it apart from the record) says what is still allowed, so a restart cannot bring the old permission back. */
const active = S => { const c = planConsent(S); return c ? IDS.filter(id => c.cats?.[id] === true) : []; };
/** Narrow to `ids` now. Never widens. */
function narrow(S, ids, now) {
  const keep = active(S).filter(id => ids.includes(id)); if (keep.length === active(S).length) return false;
  if (keep.length) grant(S, keep, now); else withdraw(S, now); return true;
}
/**
 * o: { getS(), save() (false or a throw = not stored), note: { read(), write(x), clear() }, member(S) }.
 * Returns { stored, off (something was taken back), on (ids now active), missing (asked for, not active), noted }.
 */
export function choose(picked, now, { getS, save, note, member = () => 'local' }) {
  const S = getS(), want = IDS.filter(id => picked.includes(id)), had = active(S), who = member(S), before = S.twin?.plan ? JSON.parse(JSON.stringify(S.twin.plan)) : null;
  const store = () => { try { return save() !== false; } catch { return false; } };
  const apply = s => { if (want.length) grant(s, want, now); else if (planConsent(s)) withdraw(s, now); else grant(s, [], now); };
  apply(S); const mine = JSON.stringify(S.twin.plan);
  let stored = store(), T = getS();
  if (stored && active(T).some(id => !want.includes(id))) { narrow(T, want, now); stored = store(); T = getS(); } // another window's choice was merged in: hers, made now, stands
  const off = had.some(id => !want.includes(id)), done = noted => { const on = active(getS()); return { stored, off, on, missing: want.filter(id => !on.includes(id)), noted }; };
  if (stored) { note.clear(); return done(false); }
  if (member(T) !== who || JSON.stringify(T.twin?.plan) !== mine) return done(false); // another account's or window's state is here now: left alone
  const keep = had.filter(id => want.includes(id));
  if (before) T.twin.plan = before; else delete T.twin.plan;
  if (!off) return done(false);
  narrow(T, keep, now);
  return done(note.write({ at: now, member: who, cats: keep }) !== false);
}
/** At start, on return to the app, and after a failed save: put a withdrawal that was not stored back in force. */
export function retryOff(now, { getS, save, note, member = () => 'local' }) {
  const n = note.read(); if (!n || !Number.isFinite(n.at) || !Array.isArray(n.cats)) return null;
  const S = getS(); if (n.member !== member(S)) return null;
  if (planConsent(S) && S.twin.plan.at > n.at) { note.clear(); return 'newer'; } // she chose again since, and that was stored
  narrow(S, n.cats, n.at);
  try { if (save() === false) return 'waiting'; } catch { return 'waiting'; }
  note.clear(); return 'stored';
}
