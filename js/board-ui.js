// Leaderboard screen: this week's (or month's) board, your score and how to earn more, prizes, nickname.
// Scoring: leaderboard.js. Ranking happens on the server (supabase/schema.sql leaderboard()), names only.
import { weekScore, weekKey, MAX, displayName } from './leaderboard.js';
import { track as trackUse } from './usage.js';
import { boardPeriod, boardPrivacy, saveStanding, usable, gapText, requestGuard, clearStanding } from './boardstate.js';
import { setConsent, compWeekKey, consentVersion, removalState } from './comprules.js';
import { compWeekKeyFor, communityZone } from './periods.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ctx; // { S, persist, toast, cloud: () => Cloud|null, sync: () => Promise }
let range = 'month'; // the prize board; points never drop to zero on a Monday
const guard = requestGuard(); // a late reply for the other tab never overwrites this one (brief §3)
const uidOf = () => ctx.cloud()?.uid || null;
// 17 Dec 2026 (brief §1B, privacy and asynchronous state): every board request carries what it was asked under, and is
// re-checked after each await, before saving, before rendering and in the catch path. screen bumps each time the board
// screen is opened or left, so a reply that arrives after the person has gone elsewhere is dropped.
let screen = 0;
const snap = tab => { const S = ctx.S, priv = boardPrivacy(S); return { uid: uidOf(), coach: S.cloud?.coach || null, period: boardPeriod(tab, Date.now(), { tz: communityZone(ctx.S) }).id, tab, consent: consentVersion(S.profile), screen, joined: priv.joined && connected() }; };
const live = t => guard.current(t, range, snap(range));
/** Hide and empty the prize panel (never leave last month's prizes in the page). */
const noPrizes = () => { const el = $('#bPrizes'); if (el) { el.hidden = true; el.innerHTML = ''; } };
/** Drop any request in flight and every saved rank, player count, gap and prize. reason: leave | private | logout |
 *  account | coach. The person's own points stay (they are the phone's, not the board's). */
export function resetBoard(reason = 'reset') {
  guard.cancel(reason);
  if (!ctx) return;
  clearStanding(ctx.S); noPrizes();
  const gap = document.querySelector('#bList .b-gap-line'); if (gap) gap.remove();
}
/** The board screen is no longer on show (route change): nothing still loading may render or save. */
export function leaveBoardScreen() { screen++; guard.cancel('route'); }
const hhmm = t => new Date(t).toTimeString().slice(0, 5);
const LABEL = { train: 'Training', food: 'Food plan', steps: 'Steps', fitness: 'Fitness Age', recovery: 'Recovery', sleep: 'Sleep', mind: 'Stress & mind' };
const medal = r => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`);

/** Open on a given tab (Home's score card: "This week" or "This month" opens that tab). */
export function setRange(r) { if (r === 'week' || r === 'month') range = r; }

export function initBoard(c) {
  ctx = c;
  document.addEventListener('click', e => {
    const r = e.target.closest('[data-brange]'); if (!r) return;
    range = r.dataset.brange; renderBoard();
  });
  $('#bNick').onchange = e => { ctx.S.profile.nickname = e.target.value.trim().slice(0, 24); ctx.persist(); ctx.sync?.(); renderBoard(); };
  // Each tap is an explicit consent choice (js/comprules.js setConsent): named, anonymous or private.
  // Any change of choice retires a request in flight (its consent version no longer matches); leaving also forgets the
  // saved rank, gap and prizes at once, offline too. The server removal is queued in sync.js (pushAll).
  const choose = (join, hidden) => { const p = ctx.S.profile; p.boardHidden = hidden; p.boardJoin = join; p.boardJoinAt = Date.now(); p.boardJoinVia = 'choice'; setConsent(p, !join ? 'private' : hidden ? 'anonymous' : 'named'); if (join) guard.cancel('choice'); else resetBoard('leave'); };
  $('#bHide').onchange = e => { const j = boardPrivacy(ctx.S).joined; choose(j, e.target.checked); ctx.persist(); ctx.sync?.(); renderBoard(); };
  // Join / leave (brief §3: opt-in, private by default for new members, leave any time).
  $('#bJoin').onchange = e => { try { trackUse(ctx.S, e.target.checked ? 'board_join' : 'board_leave'); } catch {} choose(e.target.checked, !!ctx.S.profile.boardHidden); ctx.persist(); ctx.sync?.(); renderBoard(); };
  $('#bHideRank').onchange = e => { (ctx.S.prefs ||= {}).hideRank = e.target.checked; ctx.persist(); renderBoard(); };
}

/** The small card on Progress: this week's points, and a rank only when it belongs to this week and this account. */
export function renderBoardCard() {
  if (!ctx) return;
  const S = ctx.S, me = weekScore(S), priv = boardPrivacy(S), wk = boardPeriod('week', Date.now(), { tz: communityZone(ctx.S) }), r = S.board?.week;
  $('#boardCardScore').textContent = me.score;
  $('#boardCardRank').textContent = !connected() ? 'Join to see your rank' : !priv.joined ? 'Private · points only'
    : priv.hideRank ? 'Rank hidden' : usable(r, { period: wk.id, uid: uidOf(), coach: S.cloud?.coach || null, joined: priv.joined }) ? `${medal(r.rank)} of ${r.players} this week · as of ${hhmm(r.at)}` : 'Your rank updates when you sync';
}
const connected = () => !!(ctx.cloud() && ctx.S.cloud?.coach);

export async function renderBoard() {
  if (!ctx) return;
  const S = ctx.S, me = weekScore(S), priv = boardPrivacy(S), r0 = range, period = boardPeriod(r0, Date.now(), { tz: communityZone(ctx.S) });
  // The ticket comes first, before any early return: an older reply can never land after this render.
  const ticket = guard.take(r0, snap(r0));
  try { trackUse(S, 'board_open'); } catch {}
  $$('[data-brange]').forEach(b => b.classList.toggle('on', b.dataset.brange === r0));
  $('#bNick').value = S.profile.nickname || ''; $('#bNick').placeholder = displayName({ name: S.profile.name });
  $('#bHide').checked = priv.anonymous; $('#bJoin').checked = priv.joined; $('#bHideRank').checked = priv.hideRank;
  $('#bMine').innerHTML = `<div class="fa-big"><span class="num">${me.score}</span><span><b>points this week</b><br><span class="muted small">out of 100 · week of ${esc(weekLabel())} · resets Monday</span></span></div>
    <div class="b-parts">${Object.entries(me.parts).map(([k, v]) => `<div><span>${LABEL[k]}</span><div class="bar"><i style="width:${Math.round(v / MAX[k] * 100)}%"></i></div><b>${v}/${MAX[k]}</b></div>`).join('')}</div>
    ${me.rule === 'v2' ? `<p class="muted small" style="margin:0">Training: ${esc(me.trainNote)}. Finished sessions count; work you saved is still in your log.</p>` : ''}
    ${me.restriction ? `<p class="muted small" data-restriction="${esc(me.restriction.reason)}">${esc(me.restriction.text)}</p>` : ''}
    ${me.tips.length ? `<div class="stack" style="gap:4px"><span class="eyebrow">Earn more this week</span>${me.tips.map(t => `<div class="fa-lever"><span>${esc(t.text)}</span><b>+${t.pts}</b></div>`).join('')}</div>` : ''}`;
  $('#bPeriod').textContent = r0 === 'week' ? `This week · from ${weekLabel()}` : `${monthLabel(period)} · average points a week`;
  const list = $('#bList');
  if (!connected()) { list.innerHTML = '<p class="muted small" style="margin:0">Connect to your coach (Me → Profile → Your coach) to join the leaderboard. Your score is counted here already.</p>'; noPrizes(); return; }
  if (!priv.joined) { list.innerHTML = `<p class="muted small" style="margin:0">${priv.needsAsk ? 'You were on the board before we asked. We now keep everyone private until they choose. ' : ''}You are private: your points are counted for you only and nobody sees you. Turn on "Show me on the board" below to take part.${S.profile?.compConsentVia === 'server' ? FROM_SERVER : ''}${REMOVAL[removalState(S.profile)] || ''}</p>`; noPrizes(); renderBoardCard(); return; }
  list.innerHTML = '<p class="muted small" style="margin:0">Loading…</p>'; noPrizes();
  try {
    await ctx.sync?.();
    if (!live(ticket)) return; // left, went private, signed out, switched tab, account, coach or period, or a newer request
    const cloud = ctx.cloud(), opts = { signal: ticket.signal };
    const rows = cloud.boardFor ? await cloud.boardFor(period.id, compWeekKeyFor(S), r0 === 'month' ? 1 : 0, opts) : await cloud.leaderboard(compWeekKeyFor(S), r0 === 'month' ? 1 : 0, opts); // the community's week (QK decision J, 20 Dec 2026), not the phone's
    if (!live(ticket) || !Array.isArray(rows)) return;
    const mine = rows.find(r => r.me);
    const unit = r0 === 'month' ? 'points a week' : 'points';
    const gap = priv.hideRank ? null : gapText(rows, { unit });
    saveStanding(S, r0, mine, { period: period.id, uid: ticket.ctx.uid, coach: ticket.ctx.coach, gap: gap || '' }); ctx.persist();
    const top = rows.filter(r => r.rank <= 50);
    const meLine = mine && !priv.hideRank ? ` · you're ${medal(mine.rank)}` : '';
    list.innerHTML = rows.length ? `${gap ? `<p class="b-gap-line">${esc(gap)}</p>` : ''}${top.map(r => row(r, r0 === 'week', priv.hideRank)).join('')}${mine && mine.rank > 50 && !priv.hideRank ? `<div class="b-gap">…</div>${row(mine, false)}` : ''}
      <p class="muted small" style="margin:6px 0 0">${rows[0].players} people on the board${meLine}${r0 === 'month' ? ' · average points a week, counted from your first week' : ' · the weekly board restarts Monday; your month keeps its points'} · updated ${hhmm(Date.now())}</p>` : `<p class="muted small" style="margin:0">No scores yet ${r0 === 'month' ? 'this month' : 'this week'}.</p>`;
    const pr = r0 === 'month' ? await cloud.prizes(opts).catch(() => null) : null;
    if (!live(ticket)) return;
    if (!pr || !(pr['1'] || pr['2'] || pr['3'])) noPrizes();
    else { $('#bPrizes').hidden = false; $('#bPrizes').innerHTML = `<span class="eyebrow">${esc(monthLabel(period))} prizes</span>${['1', '2', '3'].filter(k => pr[k]).map(k => `<div class="fa-lever"><span>${medal(+k)} ${esc(pr[k])}</span></div>`).join('')}<p class="muted small" style="margin:0">Top 3 on the monthly board, confirmed by your coach after the month ends.</p>`; }
    renderBoardCard();
  } catch (e) {
    if (!live(ticket) || e?.name === 'AbortError') return;
    const b = S.board?.[r0], keep = usable(b, { period: period.id, uid: ticket.ctx.uid, coach: ticket.ctx.coach, joined: boardPrivacy(S).joined });
    list.innerHTML = `<p class="muted small" style="margin:0">Couldn't load the board just now.${keep && !priv.hideRank ? ` Your last rank: ${medal(b.rank)} of ${b.players}, as of ${hhmm(b.at)}.` : ''} Try again later.</p>`;
  }
}
// 18 Dec 2026 (brief §1B): the coach's server held a later or stricter answer, so this phone went private too.
const FROM_SERVER = ' Your coach\'s server had you as private (a later choice on another phone, or a choice made before you joined this coach), so this phone is private too.';
// What the private line adds about the server's copy (comprules.js removalState): never claims more than is known.
const REMOVAL = {
  pending: ' You are off the board on this phone. We will tell your coach\'s server the next time the app syncs.',
  unsupported: ' You are off the board on this phone. Your coach\'s server is an older version that cannot confirm this, so your weekly points are not sent to it while you are private.',
  confirmed: ' Your coach\'s server has confirmed you are off the board.',
};
const weekLabel = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
const monthLabel = p => new Date(`${String(p.id).replace(/^L?M/, '')}-15T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const row = (r, week, hideMine) => `<div class="b-row ${r.me ? 'me' : ''}"><span class="b-rank">${r.me && hideMine ? '·' : medal(r.rank)}</span><span class="b-name">${esc(r.name)}${r.me ? ' (you)' : ''}${week && r.rank === 1 ? ' <span class="b-mvp">MVP</span>' : ''}</span><b>${r.score}</b></div>`;
const $$ = s => [...document.querySelectorAll(s)];
