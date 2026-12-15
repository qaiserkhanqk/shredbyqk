// Leaderboard state rules (brief §3, 15 Dec 2026): which period a board reply belongs to, what the phone may keep
// and show, privacy defaults, and the gap line. Pure; tests/boardstate.test.mjs. Screen: js/board-ui.js.
import { weekOf, legacyMonthOf, monthOf, DEFAULT_TZ } from './periods.js';

/** The period a board tab shows now. The current season ranks months by the Thursday rule (server leaderboard()). */
export function boardPeriod(range, now = Date.now(), { tz = DEFAULT_TZ, season = 'legacy' } = {}) {
  if (range === 'week') return weekOf(now, tz);
  return season === 'calendar' ? monthOf(now, tz) : legacyMonthOf(now, tz);
}

/**
 * Privacy (brief §3): joining is a choice. Members who were already on the board before 15 Dec 2026 stay on it
 * (nothing changes for them without asking); everyone else starts private. Fills S.profile.boardJoin once.
 * Returns { joined, anonymous, hideRank }.
 */
export function boardPrivacy(S) {
  const p = (S.profile ||= {});
  if (p.boardJoin == null) {
    const wasOn = !!(S.board?.week?.rank || S.board?.month?.rank || Object.keys(S.cloud?.sentScores || {}).length);
    p.boardJoin = wasOn; p.boardJoinVia = wasOn ? 'existing' : 'default-private';
  }
  return { joined: !!p.boardJoin, anonymous: !!p.boardHidden, hideRank: !!S.prefs?.hideRank };
}

/** Keep one board reply for its period and account only. mine: the server row with me = true (or null). */
export function saveStanding(S, range, mine, { period, uid, now = Date.now(), gap = '' } = {}) {
  S.board ||= {};
  S.board[range] = mine && Number.isFinite(+mine.rank) && +mine.rank > 0
    ? { period, uid: uid || null, rank: +mine.rank, players: +mine.players || null, score: Number.isFinite(+mine.score) ? +mine.score : null, gap, at: now }
    : { period, uid: uid || null, rank: null, players: null, score: null, gap: '', at: now };
  return S.board[range];
}

/** A saved standing is usable only for the same period and the same account. */
export function usable(b, { period, uid } = {}) {
  return !!b && !!b.rank && b.period === period && (!uid || !b.uid || b.uid === uid);
}

/**
 * The gap line: facts only, no promises ("one training day gets you there" was a promise the scoring can't keep:
 * others train too). Null when it can't be worked out honestly (no row for me, scores not numbers, tied).
 */
export function gapText(rows = [], { unit = 'points' } = {}) {
  const num = r => r && Number.isFinite(+r.score) && Number.isFinite(+r.rank);
  const me = rows.find(r => r.me); if (!num(me)) return null;
  if (+me.rank === 1) return "You're #1 right now.";
  const above = rows.filter(r => num(r) && +r.rank < +me.rank).sort((a, b) => b.rank - a.rank)[0];
  if (!above) return null;
  const gap = Math.round((+above.score - +me.score) * 10) / 10;
  if (!(gap > 0)) return null; // tied on points: same place, no gap to show
  const third = rows.filter(r => num(r) && +r.rank <= 3).sort((a, b) => b.rank - a.rank)[0];
  const cut = +me.rank > 3 && third ? ` Top 3 starts at ${+third.score} ${unit}.` : '';
  return `${gap} ${unit} behind #${above.rank}.${cut}`;
}

/** Ignore late replies: each request takes a ticket; only the newest ticket for the current tab may render. */
export function requestGuard() {
  let n = 0;
  return { take: key => ({ id: ++n, key }), current: (t, key) => t.id === n && t.key === key };
}
