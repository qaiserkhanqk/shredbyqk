// The sign-up draft (QK complete brief, 13 Dec 2026, section 2: "Personalisation, saving and recovery").
// Sign-up screens edit this draft only. Nothing reaches the live profile, plan or food targets until "Use my plan"
// commits it once (commit()). Pure functions: no DOM, no storage; js/app.js keeps the draft on the phone.
//
// What it guarantees:
//  - owner-scoped and versioned: another account (or an older draft format) never resumes it;
//  - unknown, declined, deferred and explicit "none" stay different (skipping is never an answer);
//  - changing the main goal clears only the answers that belonged to the old route;
//  - commit is idempotent: a double tap, a restart or a retried save gives one plan, never two.
// Reproductive or cycle answers are never stored here (they go to the encrypted Cycle store after consent).

export const DRAFT_VERSION = 1;

// The five routes at stage 3, mapped onto the identifiers the app already uses (S.profile.area / focus / goal).
export const ROUTES = Object.freeze([
  { id: 'physical', area: 'physical', focus: 'train', label: 'Physical health', sub: 'Fat loss, muscle or strength' },
  { id: 'sport', area: 'performance', focus: 'athlete', label: 'Sports performance', sub: 'Your sport, role and season' },
  { id: 'hybrid', area: 'physical', focus: 'train', goal: 'hybrid', label: 'Gym + running', sub: 'Lift and run' },
  { id: 'rehab', area: 'rehab', focus: 'recover', label: 'Injury rehab', sub: 'Pain or injury: safety first' },
  { id: 'wellbeing', area: 'mental', focus: 'calm', label: 'General wellbeing', sub: 'Mind, sleep or everyday wellbeing' },
]);
export const route = id => ROUTES.find(r => r.id === id) || null;

// The short sign-up's first question (QK approved the flow, 27 Dec 2026; js/signup-flow.js says what each leads to).
export const MAIN = Object.freeze([
  { id: 'lose', label: 'Lose fat' }, { id: 'muscle', label: 'Build muscle' }, { id: 'strength', label: 'Get stronger' },
  { id: 'sport', label: 'Sport or race' }, { id: 'well', label: 'Feel better' },
]);
export const MORE = Object.freeze([{ id: 'recomp', label: 'Body recomposition' }, { id: 'rehab', label: 'Injury rehab only' }]);

// Stage 4 choices.
export const WORK = Object.freeze([['seated', 'Seated'], ['mixed', 'Mixed'], ['feet', 'On my feet'], ['physical', 'Physical work']]);
/** "How long have you been training?" on the short sign-up's Your week page (QK, 1 Jan 2027). Same ids as EXPERIENCE. */
export const LEN_PICK = Object.freeze([['starting', 'New'], ['returning', 'Coming back'], ['regular', 'Regular'], ['advanced', 'Advanced']]);
export const EXPERIENCE = Object.freeze([['starting', 'Starting'], ['returning', 'Returning'], ['regular', 'Regular'], ['advanced', 'Advanced']]);

// Which stage-5 answers belong to which route. Anything else (about you, lifestyle, food, health, safety) is shared.
const ROUTE_KEYS = Object.freeze({
  physical: ['goal', 'setting', 'equipment', 'days', 'minutes', 'alsoSport'],
  sport: ['sport', 'role', 'level', 'season', 'practiceDays', 'matchDays', 'sessions', 'days'],
  hybrid: ['runGoal', 'activeDays', 'split', 'runDays', 'longRunDay', 'doubles', 'locks', 'setting', 'equipment', 'minutes'],
  rehab: ['injuryArea', 'limits'],
  wellbeing: ['priority', 'time'],
});

/** A fresh draft for this owner (local account or device id). */
export function blankDraft(owner, now = Date.now()) {
  return { v: DRAFT_VERSION, owner: owner || null, rev: 0, createdAt: now, updatedAt: now, stage: 'welcome',
    route: null, about: {}, lifestyle: {}, plan: {}, food: { allergies: { state: 'unknown', items: [] } }, health: {}, accepted: null };
}

/** The stored draft, only if it is this owner's and in this format; otherwise null (start again, nothing leaks). */
export function loadDraft(raw, owner) {
  let d = raw;
  if (typeof raw === 'string') { try { d = JSON.parse(raw); } catch { return null; } }
  if (!d || typeof d !== 'object' || d.v !== DRAFT_VERSION) return null;
  if (!owner || d.owner !== owner) return null;
  return d;
}

const bump = (d, now) => ({ ...d, rev: (d.rev || 0) + 1, updatedAt: now });

/**
 * Record one answer. section: 'about' | 'lifestyle' | 'plan' | 'food' | 'health'. value null = cleared.
 * Each answer keeps its source and time, so a later screen can tell a typed answer from an import.
 */
export function setAnswer(d, section, key, value, { source = 'typed', now = Date.now() } = {}) {
  if (!['about', 'lifestyle', 'plan', 'food', 'health'].includes(section)) throw new Error('unknown section ' + section);
  const sec = { ...(d[section] || {}) };
  if (value === null || value === undefined) delete sec[key];
  else sec[key] = { value, source, at: now };
  return bump({ ...d, [section]: sec }, now);
}
/** The plain value of an answer, or undefined. */
export const answer = (d, section, key) => d?.[section]?.[key]?.value;

/** A topic the person chose not to answer now ('declined') or later ('deferred'): kept apart from unknown. */
export function markTopic(d, section, key, state, { now = Date.now() } = {}) {
  if (!['declined', 'deferred'].includes(state)) throw new Error('state must be declined or deferred');
  const sec = { ...(d[section] || {}) }; sec[key] = { state, at: now };
  return bump({ ...d, [section]: sec }, now);
}
export const topicState = (d, section, key) => {
  const a = d?.[section]?.[key];
  return !a ? 'unknown' : a.state || 'answered';
};

/**
 * Choose (or change) the main route. Answers that belonged to the old route are cleared; everything shared stays.
 * Choosing the same route again changes nothing.
 */
export function chooseRoute(d, id, { now = Date.now() } = {}) {
  if (!route(id)) throw new Error('unknown route ' + id);
  if (d.route === id) return d;
  const keep = new Set(ROUTE_KEYS[id]), plan = {};
  for (const [k, v] of Object.entries(d.plan || {})) if (keep.has(k)) plan[k] = v; // e.g. setting/equipment/minutes physical → hybrid
  return bump({ ...d, route: id, plan }, now);
}

/* ---------- Food allergies: none, known and unknown are different ---------- */
export const ALLERGENS = Object.freeze([['dairy', 'Milk / dairy'], ['gluten', 'Gluten / wheat'], ['nuts', 'Nuts'], ['peanut', 'Peanuts'], ['egg', 'Egg'], ['fish', 'Fish'], ['shellfish', 'Shellfish'], ['sesame', 'Sesame'], ['soy', 'Soy']]);
export function setAllergies(d, state, items = [], { now = Date.now() } = {}) {
  if (!['none', 'known', 'unknown'].includes(state)) throw new Error('allergy state');
  const clean = state === 'known' ? [...new Set(items.filter(x => ALLERGENS.some(([k]) => k === x)))] : [];
  if (state === 'known' && !clean.length) throw new Error('known allergies need at least one item');
  return bump({ ...d, food: { ...(d.food || {}), allergies: { state, items: clean, at: now } } }, now);
}
/**
 * Can this meal be shown? 'excluded' when it contains a known allergen (removed before ranking); 'ok' only when the
 * person said "none" or every allergen is known and absent; 'unknown' otherwise. Never says safe on missing information.
 * meal.contains: allergen keys the recipe is known to contain; meal.labelled: true when that list is complete.
 */
export function mealAllergyCheck(meal, allergies = { state: 'unknown', items: [] }) {
  const has = new Set(meal?.contains || []);
  if (allergies.state === 'known' && allergies.items.some(a => has.has(a))) return 'excluded';
  if (allergies.state === 'none') return 'ok';
  if (allergies.state === 'known' && meal?.labelled) return 'ok';
  return 'unknown';
}

/* ---------- Where the draft is ---------- */
const STAGES = ['welcome', 'about', 'goal', 'lifestyle', 'plan', 'food', 'health', 'review', 'home'];
export const STAGE_LIST = Object.freeze(STAGES);
/** The stages this route shows, for the progress line ("Step 3 of 7"). Rehab and wellbeing skip food. */
export function stagesFor(routeId) {
  const skipFood = routeId === 'rehab' || routeId === 'wellbeing';
  return STAGES.filter(s => s !== 'welcome' && s !== 'home' && !(skipFood && s === 'food'));
}
export function setStage(d, stage, { now = Date.now() } = {}) {
  if (!STAGES.includes(stage)) throw new Error('stage');
  return d.stage === stage ? d : { ...d, stage, updatedAt: now };
}

/** What the plan step still needs before a preview can be built (route-specific; minimal). */
export function missingForPreview(d) {
  const p = k => answer(d, 'plan', k), miss = [];
  switch (d.route) {
    case 'physical': if (!p('goal')) miss.push('goal'); break;
    case 'sport': if (!p('sport')) miss.push('sport'); break;
    case 'hybrid': if (!p('activeDays')) miss.push('activeDays'); break;
    case 'rehab': if (!p('injuryArea')) miss.push('injuryArea'); break;
    // 17 Dec 2026: the wellbeing priority is optional. The screen has always let people go on without one and the
    // review has its own first step for that case ("pick one small step in Mind"); requiring it here made every such
    // sign-up fail to commit and fall through to Home. The route itself is the required answer.
    case 'wellbeing': break;
    default: miss.push('route');
  }
  return miss;
}

/**
 * Accept the reviewed plan, once.
 * preview: what the review screen showed, with its draft rev (preview.rev).
 * Returns { ok:true, draft, accepted, already:false } the first time; the same accepted plan with already:true on a
 * repeat (double tap, restart, retried save); { ok:false, reason } when the preview is stale, the owner changed, or a
 * workout is live (an active workout is never overwritten).
 */
export function commit(d, preview, { owner, liveWorkout = false, now = Date.now() } = {}) {
  if (!d || !owner || d.owner !== owner) return { ok: false, reason: 'owner' }; // 17 Dec 2026: no owner is never a match
  if (d.accepted && d.accepted.rev === preview?.rev) return { ok: true, draft: d, accepted: d.accepted, already: true };
  // Edited after the preview was built, or the preview was made for another route (17 Dec 2026: route checked too).
  if (!preview || preview.rev !== d.rev || (preview.route !== undefined && preview.route !== d.route)) return { ok: false, reason: 'stale' };
  if (liveWorkout) return { ok: false, reason: 'live-workout' };
  const missing = missingForPreview(d);
  if (missing.length) return { ok: false, reason: 'incomplete', missing };
  const accepted = { rev: d.rev, at: now, route: d.route, summary: preview.summary || null, programId: preview.programId || null };
  return { ok: true, draft: { ...d, accepted, stage: 'home', updatedAt: now }, accepted, already: false };
}

/**
 * "Decide later" (17 Dec 2026): the draft is kept for this owner with the time it was put off. It is never accepted,
 * so nothing here can make a plan; a draft that was already accepted is returned unchanged.
 */
export function defer(d, { now = Date.now() } = {}) {
  if (!d || d.accepted) return d;
  return { ...d, deferred: now, screen: d.screen || 'ob3' };
}
/** Where an incomplete draft goes back to: the screen of its first missing answer (17 Dec 2026). */
export const MISSING_SCREEN = Object.freeze({ route: 'obRoute', goal: 'obGoal', sport: 'obSport', activeDays: 'obHybridQ', injuryArea: 'obInjury', priority: 'obWell' });
export function firstMissingScreen(d) {
  const m = missingForPreview(d)[0];
  return m ? MISSING_SCREEN[m] || 'obRoute' : null;
}
