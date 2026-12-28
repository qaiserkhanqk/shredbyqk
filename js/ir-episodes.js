// Injury & Recovery brief §05 C (QK, 25 Dec 2026), care helper: the shared episode record.
// Pure: no DOM, no storage, no network. Tests: tests/ir-episodes.test.mjs.
//
// One member can have more than one injury open. The rest of the app still reads ONE plan at S.rehab.active, and that
// does not change: the PRIMARY episode's plan is S.rehab.active itself (the same object, not a copy). Other open
// episodes sit in S.rehab.episodes.others. So every existing screen, test and report keeps working, and the adapter is
// simply "active is the primary".
//
//   S.rehab.active                 the primary episode's plan (unchanged shape, plus episodeId)
//   S.rehab.history                ended plans (unchanged, plus episodeId). Legacy plans and the old 'oa' id stay readable.
//   S.rehab.episodes = { v, primary, others: [plan], backup: { v, at, active, ids } | null }
//
// Migration is versioned and idempotent, keeps a backup of what it touched, and can be rolled back (rollback()).
// It adds ids; it removes and rewrites nothing.
//
// Decisions for more than one injury: an exercise is offered only if NO open episode prohibits it (permissions are
// intersected, prohibitions are combined). An exercise that loads the hands in support is rejected while a wrist or
// hand episode blocks support. If nothing is left, the answer is a review step, not a substitute exercise.
import { COND, isSurgeonLed } from './rehab.js';
import { LIB } from './library.js';

export const EPISODE_V = 2;
const clone = x => (x == null ? x : JSON.parse(JSON.stringify(x)));
const meta = S => ((S.rehab ||= {}).episodes ||= { v: 0, primary: null, others: [], backup: null });
/** Deterministic, so running the migration twice gives the same id. */
export const episodeIdOf = plan => `ep_${plan?.startedAt ?? 0}_${plan?.cond ?? 'unknown'}`;

export function migrate(S, { now = Date.now() } = {}) {
  const r = (S.rehab ||= {});
  if (r.episodes?.v >= EPISODE_V) return { changed: false, v: r.episodes.v };
  const backup = { v: r.episodes?.v || 1, at: now, active: clone(r.active ?? null), ids: (r.history || []).map(p => p?.episodeId ?? null), hadMeta: !!r.episodes };
  const m = meta(S);
  if (r.active && !r.active.episodeId) r.active.episodeId = episodeIdOf(r.active);
  for (const p of r.history || []) if (p && !p.episodeId) p.episodeId = episodeIdOf(p);
  for (const p of m.others) if (p && !p.episodeId) p.episodeId = episodeIdOf(p);
  m.primary = r.active?.episodeId ?? null; m.backup = backup; m.v = EPISODE_V;
  return { changed: true, v: EPISODE_V };
}
/** Undo migrate(): the active plan as it was, history ids as they were, the episode record removed. Only possible
 *  while no second episode has been added since (others would otherwise be lost): then it refuses. */
export function rollback(S) {
  const r = S.rehab, m = r?.episodes;
  if (!m?.backup) return { ok: false, why: 'no-backup' };
  if (m.others.length) return { ok: false, why: 'other-episodes-open' };
  // Work done since the migration is kept: only the fields the migration added are taken back off.
  if (r.active) delete r.active.episodeId;
  (r.history || []).forEach((p, i) => { if (!p) return; const was = m.backup.ids[i]; if (was == null) delete p.episodeId; else p.episodeId = was; });
  const snapshot = m.backup.active;
  if (m.backup.hadMeta) { m.v = m.backup.v; m.backup = null; } else delete r.episodes;
  return { ok: true, snapshot };
}
/** Drop the backup once it is no longer wanted (it holds a copy of health data). */
export function dropBackup(S) { if (S.rehab?.episodes) S.rehab.episodes.backup = null; }

/* ---------- Reading ---------- */
const sideOf = p => (p?.injured === 'L' || p?.injured === 'R' ? p.injured : null);
const row = (p, primary, state) => ({ id: p.episodeId || episodeIdOf(p), cond: p.cond, name: COND[p.cond]?.name ?? null, area: COND[p.cond]?.area ?? null, side: sideOf(p), primary, state, known: !!COND[p.cond], plan: p });
/** Open episodes, primary first. Works before migration too (ids are derived, nothing is written). */
export function openEpisodes(S = {}) {
  const r = S.rehab || {}, out = [];
  if (r.active) out.push(row(r.active, true, r.active.paused ? 'paused' : 'active'));
  for (const p of r.episodes?.others || []) if (p) out.push(row(p, false, p.paused ? 'paused' : 'active'));
  return out;
}
export const pastEpisodes = (S = {}) => (S.rehab?.history || []).filter(Boolean).map(p => row(p, false, 'ended'));
export const primaryEpisode = S => openEpisodes(S)[0] || null;

/* ---------- Writing ---------- */
/** Open another episode. With none open it becomes the primary (S.rehab.active); otherwise it joins the others. */
export function addEpisode(S, plan, { now = Date.now() } = {}) {
  migrate(S, { now });
  const r = S.rehab, m = r.episodes;
  plan.episodeId ||= episodeIdOf(plan);
  if (openEpisodes(S).some(e => e.id === plan.episodeId)) return { ok: false, why: 'already-open' };
  if (!r.active) { r.active = plan; m.primary = plan.episodeId; return { ok: true, primary: true }; }
  m.others.push(plan);
  return { ok: true, primary: false };
}
/** Choose which open episode the screen opens on. The old API follows: S.rehab.active becomes that plan. */
export function setPrimary(S, id) {
  const r = S.rehab, m = r?.episodes; if (!m) return { ok: false, why: 'not-migrated' };
  if (r.active?.episodeId === id) return { ok: true, changed: false };
  const i = m.others.findIndex(p => p?.episodeId === id); if (i < 0) return { ok: false, why: 'unknown-episode' };
  const next = m.others[i];
  if (r.active) m.others[i] = r.active; else m.others.splice(i, 1);
  r.active = next; m.primary = id;
  return { ok: true, changed: true };
}
/** When the primary ends (S.rehab.active is cleared by the existing code), the next open episode takes its place. */
export function promoteNext(S) {
  const r = S.rehab, m = r?.episodes; if (!m || r.active || !m.others.length) return { ok: false };
  r.active = m.others.shift(); m.primary = r.active.episodeId || (r.active.episodeId = episodeIdOf(r.active));
  return { ok: true, primary: m.primary };
}

/* ---------- Events ---------- */
export const SOURCES = Object.freeze(['member', 'camera', 'sensor', 'clinician-mode', 'import', 'app', 'legacy']);
/** Stamp one event with who, which episode, which side, where it came from and when. */
export function tagEvent(plan, ev = {}, { member = null, source = 'member', now = Date.now() } = {}) {
  return { ...ev, at: Number.isFinite(ev.at) ? ev.at : now, member, episode: plan?.episodeId || episodeIdOf(plan), side: ev.side ?? sideOf(plan), source: SOURCES.includes(source) ? source : 'legacy' };
}
const srcOf = (kind, e) => (e.source && SOURCES.includes(e.source) ? e.source : e.by ? 'clinician-mode' : kind === 'test' ? (e.method === 'camera' || e.method == null ? 'camera' : e.method === 'clinician' ? 'clinician-mode' : e.method === 'sensor' || e.method === 'phone' ? 'sensor' : 'member') : kind === 'note' ? (e.kind === 'safety' ? 'app' : 'legacy') : 'member');
/**
 * Every recorded event of every episode (open and ended) as one tagged list, oldest first. A derived view: the plans
 * are not rewritten, so records made before this file existed are read with source worked out from what they hold.
 */
export function events(S = {}, { member = null } = {}) {
  const out = [];
  for (const e of [...openEpisodes(S), ...pastEpisodes(S)]) {
    const p = e.plan, push = (kind, x) => { if (x && Number.isFinite(x.at)) out.push({ ...tagEvent(p, x, { member, source: srcOf(kind, x) }), kind, ...(x.kind ? { was: x.kind } : {}) }); };
    (p.checkins || []).forEach(x => push('checkin', x)); (p.tests || []).forEach(x => push('test', x)); (p.kneeTests || []).forEach(x => push('kneeTest', x));
    (p.psfs || []).forEach(x => push('function', x)); (p.strength || []).forEach(x => push('strength', x)); (p.notes || []).forEach(x => push('note', x));
    (p.care?.missed || []).forEach(x => push('missed', x)); (p.care?.rheum || []).forEach(x => push('rheum', x)); (p.care?.sessions || []).forEach(x => push('session', x));
  }
  return out.sort((a, b) => a.at - b.at);
}

/* ---------- One combined daily plan ---------- */
// Tags for what an exercise asks of a body part that is NOT the one being rehabilitated. Kept as an explicit list of
// library ids plus the push-up pattern, checked by tests against the catalogue so a new hands-on-floor exercise cannot
// slip through unnoticed (tests/ir-episodes.test.mjs lists every catalogue exercise whose name suggests hand support).
export const HAND_SUPPORT = Object.freeze(['catCamel', 'birdDog', 'sidePlankKnee', 'sidePlank', 'pronePressUp', 'pushUp', 'inclinePushUp', 'wallPushUp', 'wallPushWristExt', 'quadrupedRock', 'sidePlankAbd', 'copenhagenShort', 'copenhagen', 'burpee', 'plank', 'bearCrawl', 'mountainClimber']);
export const loadsHands = id => HAND_SUPPORT.includes(id) || LIB[id]?.pattern === 'pushUp' || LIB[id]?.pattern === 'plank';
/** What an open episode forbids for the OTHER episodes' exercises. Cautious and small on purpose. */
export function prohibitions(ep) {
  const out = new Set(), p = ep.plan;
  if (!ep.known) out.add('all'); // a programme this version does not know: nothing is offered alongside it either
  if (ep.area === 'Wrist & hand') out.add('hand-support'); // [J] a wrist or hand episode blocks weight through the hands for other programmes
  if (p.care?.blocks) for (const b of p.care.blocks) out.add(b);
  return out;
}
/**
 * listFor(plan) → [[id, dose]] is the caller's own list for one plan (js/app.js builds it with the range and scan
 * filters). holdFor(plan) → true when that episode must not be exercised today (paused, urgent warning).
 * → { items: [{ id, dose, episode, side }], rejected: [{ id, episode, why, by }], held: [episodeId], review }
 * review is true when at least one episode is open and not held, and nothing at all may be offered.
 */
/** A surgeon-led plan with no recorded restrictions: its orders are missing, so it waits for a clinician. */
export const ordersMissing = plan => !!COND[plan?.cond] && isSurgeonLed(COND[plan.cond], plan) && !plan.restrictions;
export function combinedPlan(S = {}, { listFor = () => [], holdFor = p => !!p.paused } = {}) {
  const eps = openEpisodes(S), items = [], rejected = [], held = [], waiting = [], seen = new Set();
  const bans = eps.map(e => ({ id: e.id, set: prohibitions(e) }));
  for (const e of eps) {
    if (holdFor(e.plan)) { held.push(e.id); continue; }
    // After surgery the surgeon's orders come first: an episode whose orders are not recorded offers no session.
    if (ordersMissing(e.plan)) { held.push(e.id); waiting.push(e.id); continue; }
    for (const [id, dose] of listFor(e.plan) || []) {
      const by = bans.find(b => b.id !== e.id && (b.set.has('all') || (b.set.has('hand-support') && loadsHands(id)) || b.set.has('ex:' + id)));
      if (by) { rejected.push({ id, episode: e.id, why: by.set.has('all') ? 'unknown-programme-open' : loadsHands(id) && by.set.has('hand-support') ? 'hand-support-blocked' : 'prohibited', by: by.id }); continue; }
      if (seen.has(id)) continue; // the same exercise from two programmes is done once; the first (primary) dose stands
      seen.add(id); items.push({ id, dose, episode: e.id, side: e.side });
    }
  }
  const live = eps.length - held.length;
  // Any open episode that is held for an urgent reason holds the whole day: the caller passes that through holdFor
  // and decides the wording; here an all-held day simply offers nothing and asks for no review of its own.
  return { items, rejected, held, ordersMissing: waiting, review: (live > 0 && items.length === 0) || waiting.length > 0 };
}
