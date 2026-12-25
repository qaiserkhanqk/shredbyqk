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
// Never offered here, on purpose: cycle, pregnancy, blood results, Longevity, genes, skin. Each stays inside its own
// screen under its own consent. If one of them needs activity held back, it does so through the general safety gate.
export const NEVER_JOINED = Object.freeze(['cycle', 'bloods', 'longevity', 'genes', 'skin', 'senses', 'supplements']);
export const PLAN_CONSENT_TEXT = 'Let your Twin join things up when it plans your day: for example, offer a shorter session after a short night. You choose what it may use. It is worked out on this phone. It never changes your plan without showing you first, and you can turn it off at any time. Safety advice does not depend on this choice.';
const IDS = CATEGORIES.map(c => c.id);

export const planConsent = S => { const c = S?.twin?.plan; return c && c.v === PLAN_CONSENT_VERSION && Number.isFinite(c.at) && !c.withdrawnAt ? c : null; };
/** What the decision is given: { version, on, cats }. version changes whenever the choice changes. */
export function permission(S) {
  const c = planConsent(S), rev = +S?.twin?.plan?.rev || 0;
  const cats = {}; if (c) for (const id of IDS) if (c.cats?.[id] === true) cats[id] = true;
  // Running rides with training; hydration with food (one category on the screen, two departments in the code).
  if (cats.training) cats.running = true; if (cats.food) cats.hydration = true;
  return Object.freeze({ version: rev, on: !!c && Object.keys(cats).length > 0, cats: Object.freeze(cats) });
}
/** Give or change the choice. cats: ids to allow (anything else, and anything unknown, is off). */
export function grant(S, cats = [], now) {
  const t = (S.twin ||= {}), prev = t.plan || {}, on = {};
  for (const id of cats) if (IDS.includes(id)) on[id] = true;
  t.plan = { v: PLAN_CONSENT_VERSION, at: now, cats: on, rev: (+prev.rev || 0) + 1 };
  return permission(S);
}
/** Take it back. Derived state made under it is cleared; the member's own records are untouched. */
export function withdraw(S, now) {
  const t = (S.twin ||= {}), prev = t.plan || {};
  t.plan = { v: PLAN_CONSENT_VERSION, at: prev.at ?? null, cats: {}, rev: (+prev.rev || 0) + 1, withdrawnAt: now };
  clearDerived(S);
  return permission(S);
}
/** Remove what was worked out from joined-up inputs: today's tasks and any waiting preview. Never a diary entry. */
export function clearDerived(S) {
  const d = S?.decision; if (!d) return false;
  let changed = false;
  if (d.tasks) { delete d.tasks; changed = true; }
  if (d.pending && d.pending.joined === true) { d.pending = null; changed = true; }
  return changed;
}
/** Has the member been asked at all? (Declined and never-asked are different: declined is not asked again.) */
export const planAsked = S => !!S?.twin?.plan;
