// One leaderboard for everyone in the app (QK, 1 Jan 2027: "it's for everyone. Everyone who joins the app can access that
// leaderboard and can participate in it"). A coach is not needed: an email sign-in is, so points belong to one person.
// Looking is open to anyone signed in; being ranked is the member's own yes, asked here afresh (a yes to a coach's board was
// for that group only). Server: supabase/migrations/20270101_app_board.sql. Only the board name, the points and the weekly
// score leave the phone for this; a member without a coach sends nothing else. Checked by tests/appboard.test.mjs.
import { weekOf, legacyMonthOf } from './periods.js';
import { gapText } from './boardstate.js';
import { planUploads, markSent } from './scoresync.js';

export const STALE_MS = 6 * 3600e3, REFRESH_MS = 30 * 60e3; // [J]
/** Names are for adults only: an unknown age is not an adult's answer, so it shows as Anonymous. */
export const isAdult = (p = {}) => (+p.age > 0 ? +p.age >= 18 : p.ageBand === '18+') && p.ageBand !== 'under18';
export const periodId = (range, now = Date.now()) => (range === 'week' ? weekOf(now) : legacyMonthOf(now)).id; // one clock for the whole app: Dubai's
/** What the phone can check before asking the server (app_board_name_ok holds the full rule). */
export function nameProblem(n) {
  const s = String(n || '').trim().replace(/\s+/g, ' ');
  if (s.length < 2 || s.length > 20) return 'Use 2 to 20 letters.';
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]*$/u.test(s) && !/\d{5,}/.test(s) && !/www|http|\.(com|net|org|ae|pk|io)\b/i.test(s) && !/^(admin|administrator|support|official|moderator|coach|shred|anonymous|member)$/i.test(s) ? '' : 'Pick another name: letters and numbers only.';
}
export const suggestName = (p = {}) => { const s = (p.nickname || (p.name || '').trim().split(/\s+/)[0] || '').trim().slice(0, 20); return nameProblem(s) ? '' : s; };

/** The member's choice on this phone, for this account. A choice made by another account here is never used. */
export function choice(S, uid = null) { const c = S.profile?.appBoard; return !c || (c.uid && uid && c.uid !== uid) ? null : c; }
export const joined = (S, uid = null) => ['named', 'anonymous'].includes(choice(S, uid)?.state);
/** Record a tap. Leaving holds on the phone at once; the server hears it on the next try (sent: false until it answers). */
export function choose(S, state, { name = '', uid = null, now = Date.now() } = {}) {
  const st = state === 'named' && !isAdult(S.profile) ? 'anonymous' : state;
  (S.profile ||= {}).appBoard = { state: st, name: st === 'named' ? String(name).trim().replace(/\s+/g, ' ') : '', at: now, uid, sent: false };
  if (st === 'private') S.appRank = null;
  return S.profile.appBoard;
}
/**
 * Tell the server the choice, and send this member's points when there is no coach sync to do it. cloud is pinned to the
 * account. Returns '' (nothing to do or done) or a reason: 'off' (the server has no board yet), 'name', 'changed' (a later
 * choice from another phone won, so this phone is private and can ask again).
 */
export async function syncBoard(cloud, S, { now = Date.now() } = {}) {
  const c = choice(S, cloud.uid); if (!c) return '';
  if (!c.uid) c.uid = cloud.uid;
  const sent = { ...c };
  if (!c.sent) {
    let r; try { r = await cloud.appBoardChoose({ state: c.state, name: c.name, at: c.at, adult: isAdult(S.profile) }); } catch (e) { if (e.status === 404) return 'off'; throw e; }
    const cur = S.profile.appBoard; if (!cur || cur.at !== sent.at || cur.state !== sent.state) return ''; // tapped again meanwhile: that one goes next
    if (r === 'joined' || r === 'left') { cur.sent = true; if ((r === 'left') !== (cur.state === 'private')) { cur.state = r === 'left' ? 'private' : 'anonymous'; } }
    else { S.profile.appBoard = { state: 'private', name: '', at: c.at, uid: cloud.uid, sent: true }; S.appRank = null; return r === 'name' ? 'name' : 'changed'; }
  }
  if (!joined(S, cloud.uid) || S.cloud?.coach) return ''; // with a coach, js/sync.js already sends the weekly points
  S.cloud ||= {};
  const plan = planUploads(S, { now, uid: cloud.uid, sent: S.cloud.sentScores || {} });
  if (plan.rows.length) { await cloud.upsert('scores', plan.rows.map(({ parts, ...r }) => r), 'client_id,week'); S.cloud.sentScores = markSent(S.cloud.sentScores, plan.rows.map(({ parts, ...r }) => r)); }
  return '';
}
/** Keep this week's place for Home. rows: the board's reply. */
export function keepRank(S, rows, { uid, now = Date.now() } = {}) {
  const me = (rows || []).find(r => r.me);
  S.appRank = me && joined(S, uid) ? { uid, period: periodId('week', now), rank: +me.rank, players: +me.players || null, gap: gapText(rows, { unit: 'points' }) || '', at: now } : null;
}
/** Home's facts, in the shape js/homeboard.js draws. state: 'signin' | 'private' | 'joined'. Never a rank without a saved one. */
export function standing(S, { uid = null, points = null, now = Date.now() } = {}) {
  if (S.prefs?.hideCompetition) return { hidden: true };
  const on = joined(S, uid), b = S.appRank, ok = !!uid && on && b && b.uid === uid && b.period === periodId('week', now) && b.rank > 0;
  return { state: !uid && !on ? 'signin' : on ? 'joined' : 'private', week: { points, rank: ok ? b.rank : null, players: ok ? b.players : null, gap: ok ? b.gap : '', stale: ok && now - b.at > STALE_MS, asOf: ok ? new Date(b.at).toTimeString().slice(0, 5) : null } };
}
