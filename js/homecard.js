// Home's always-visible score card, as data (brief §2). Pure: js/scoreview.js draws it, tests/homecard.test.mjs
// checks it. Never needs the network: everything comes from the phone's own records and the last saved standings.
//
// Order on screen: personal score ring (time window, coverage, last update) · today's wins · one standings row
// (this week's points and rank, this month's rank, each labelled) · the one next action from the Today engine.
// Missing data shows a dash and a specific first step, never a zero; an observed zero shows 0.
import { occurred, keyOf, normKey, noonOf } from './evidence.js';
import { weekOf, legacyMonthOf, monthOf } from './periods.js';

const AREAS = ['nutrition', 'workout', 'recovery', 'activity'];
// [J] a saved rank older than this is shown with its time ("as of 09:10"), never as if it were live.
export const STALE_MS = 6 * 3600e3;

/** The newest valid time among the records behind the score (what "Updated" means). */
export function lastUpdate(S = {}, now = Date.now()) {
  const ts = [];
  for (const s of S.sessions || []) if (s && !s.demo && occurred(s.at, now) === 'ok') ts.push(s.at);
  for (const e of S.food?.log || []) if (e && occurred(e.at, now) === 'ok') ts.push(e.at);
  for (const r of S.readiness || []) if (r && occurred(r.at, now) === 'ok') ts.push(r.at);
  for (const c of S.calm || []) if (c && occurred(c.at, now) === 'ok') ts.push(c.at);
  for (const k of Object.keys(S.food?.steps || {})) { const n = normKey(k); if (n && n <= keyOf(now)) ts.push(Math.min(now, noonOf(n))); }
  return ts.length ? Math.max(...ts) : null;
}
/** Entries a few minutes ahead of the phone's clock (another device, or a watch): waiting, not counted yet. */
export const pendingCount = (S = {}, now = Date.now()) => [...(S.sessions || []), ...(S.food?.log || []), ...(S.readiness || [])].filter(x => x && occurred(x.at, now) === 'pending').length;

const ago = (t, now) => {
  if (t == null) return null;
  const m = Math.round((now - t) / 6e4);
  if (m < 2) return 'just now'; if (m < 60) return `${m} min ago`;
  if (keyOf(t) === keyOf(now)) return new Date(t).toTimeString().slice(0, 5);
  const h = Math.round(m / 60); return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};

/** One saved standing for the current period, or why there isn't one. b: { period, rank, players, at }. */
export function standing(b, periodId, now = Date.now()) {
  if (!b || !b.rank || b.period !== periodId) return { rank: null, players: null, stale: false, why: b && b.period !== periodId ? 'new-period' : 'none' };
  return { rank: b.rank, players: b.players || null, stale: now - (b.at || 0) > STALE_MS, at: b.at || null, asOf: ago(b.at, now) };
}

/**
 * ctx = { S, scores (allScores), wins (dayWins today), winsLine, week (weekScore this week), next ({eyebrow,line}),
 *         now, connected (joined a coach community), season: 'legacy' | 'calendar', tz }
 */
export function homeSummary(ctx = {}) {
  const { S = {}, scores = {}, week = null, next = null, now = Date.now(), connected = false, season = 'legacy', tz } = ctx;
  const h = scores.health || {}, have = AREAS.filter(k => scores[k]?.score != null);
  const prefs = S.prefs || {}, todayAsked = (S.readiness || []).some(r => r && occurred(r.at, now) === 'ok' && keyOf(r.at) === keyOf(now));
  const ring = h.score != null
    ? { state: 'score', score: h.score, band: h.band?.id || 'none', title: 'Your progress · 7 days', coverage: `${have.length} of ${AREAS.length} areas` }
    : { state: 'starting', score: null, band: 'none', title: 'Building your baseline', coverage: `${have.length} of ${AREAS.length} areas`,
      start: !todayAsked ? 'Answer “How do you feel today?” below' : !(S.food?.log || []).length ? 'Log one meal today' : 'Log a meal or a workout: two areas give you a score' };
  ring.updated = ago(lastUpdate(S, now), now);
  ring.pending = pendingCount(S, now);

  // Standings: points are always the phone's own (private mode stays useful); ranks only from a saved board reply
  // for THIS period, labelled with their time when older than a few hours.
  const wk = weekOf(now, tz), mo = season === 'calendar' ? monthOf(now, tz) : legacyMonthOf(now, tz);
  const standings = prefs.hideCompetition ? { hidden: true } : {
    private: !connected || !['anonymous', 'named'].includes(S.profile?.compConsent) || !!prefs.hideRank, // brief §3: private by default, rank can be hidden
    week: { points: week?.score ?? null, ...standing(S.board?.week, wk.id, now), period: wk.id, label: 'This week' },
    month: { ...standing(S.board?.month, mo.id, now), period: mo.id, label: 'This month' },
  };
  const wins = ctx.winsLine || { count: 0, line: '', top: [] };
  // One acknowledgement computed from records (js/acts.js walkLine), folded into the card: never a new row of tiles.
  const ack = ctx.walk?.text ? { text: ctx.walk.text, action: ctx.walk.action || null, key: ctx.walk.key, why: ctx.walk.why || null } : null;
  return { ring, wins, ack, standings, next: next ? { eyebrow: next.eyebrow, line: next.line } : null, open: !!prefs.scoreOpen };
}

/** The standings row as words (used by the card and by VoiceOver labels). */
export function standingsText(st) {
  if (!st || st.hidden) return null;
  const w = st.week, m = st.month;
  const wk = `This week ${w.points ?? '–'} pts${!st.private && w.rank ? ` · #${w.rank}${w.players ? ` of ${w.players}` : ''}` : ''}`;
  const mo = st.private ? 'Private · points only' : m.rank ? `This month #${m.rank}` : 'This month: rank after your next sync';
  return { week: wk + (!st.private && w.rank && w.stale ? ` (as of ${w.asOf})` : ''), month: mo + (!st.private && m.rank && m.stale ? ` (as of ${m.asOf})` : '') };
}
