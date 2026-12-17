// Leaderboard screen: this week's (or month's) board, your score and how to earn more, prizes, nickname.
// Scoring: leaderboard.js. Ranking happens on the server (supabase/schema.sql leaderboard()), names only.
import { weekScore, weekKey, MAX, displayName } from './leaderboard.js';
import { track as trackUse } from './usage.js';
import { boardPeriod, boardPrivacy, saveStanding, usable, gapText, requestGuard } from './boardstate.js';
import { setConsent, compWeekKey } from './comprules.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ctx; // { S, persist, toast, cloud: () => Cloud|null, sync: () => Promise }
let range = 'month'; // the prize board; points never drop to zero on a Monday
const guard = requestGuard(); // a late reply for the other tab never overwrites this one (brief §3)
const uidOf = () => ctx.cloud()?.uid || null;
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
  const choose = (join, hidden) => { const p = ctx.S.profile; p.boardHidden = hidden; p.boardJoin = join; p.boardJoinAt = Date.now(); p.boardJoinVia = 'choice'; setConsent(p, !join ? 'private' : hidden ? 'anonymous' : 'named'); };
  $('#bHide').onchange = e => { const j = boardPrivacy(ctx.S).joined; choose(j, e.target.checked); ctx.persist(); ctx.sync?.(); renderBoard(); };
  // Join / leave (brief §3: opt-in, private by default for new members, leave any time).
  $('#bJoin').onchange = e => { try { trackUse(ctx.S, e.target.checked ? 'board_join' : 'board_leave'); } catch {} choose(e.target.checked, !!ctx.S.profile.boardHidden); if (!e.target.checked) { (ctx.S.board ||= {}).week = null; ctx.S.board.month = null; } ctx.persist(); ctx.sync?.(); renderBoard(); };
  $('#bHideRank').onchange = e => { (ctx.S.prefs ||= {}).hideRank = e.target.checked; ctx.persist(); renderBoard(); };
}

/** The small card on Progress: this week's points, and a rank only when it belongs to this week and this account. */
export function renderBoardCard() {
  if (!ctx) return;
  const S = ctx.S, me = weekScore(S), priv = boardPrivacy(S), wk = boardPeriod('week'), r = S.board?.week;
  $('#boardCardScore').textContent = me.score;
  $('#boardCardRank').textContent = !connected() ? 'Join to see your rank' : !priv.joined ? 'Private · points only'
    : priv.hideRank ? 'Rank hidden' : usable(r, { period: wk.id, uid: uidOf() }) ? `${medal(r.rank)} of ${r.players} this week · as of ${hhmm(r.at)}` : 'Your rank updates when you sync';
}
const connected = () => !!(ctx.cloud() && ctx.S.cloud?.coach);

export async function renderBoard() {
  if (!ctx) return;
  const S = ctx.S, me = weekScore(S), priv = boardPrivacy(S), r0 = range, period = boardPeriod(r0);
  try { trackUse(S, 'board_open'); } catch {}
  $$('[data-brange]').forEach(b => b.classList.toggle('on', b.dataset.brange === r0));
  $('#bNick').value = S.profile.nickname || ''; $('#bNick').placeholder = displayName({ name: S.profile.name });
  $('#bHide').checked = priv.anonymous; $('#bJoin').checked = priv.joined; $('#bHideRank').checked = priv.hideRank;
  $('#bMine').innerHTML = `<div class="fa-big"><span class="num">${me.score}</span><span><b>points this week</b><br><span class="muted small">out of 100 · week of ${esc(weekLabel())} · resets Monday</span></span></div>
    <div class="b-parts">${Object.entries(me.parts).map(([k, v]) => `<div><span>${LABEL[k]}</span><div class="bar"><i style="width:${Math.round(v / MAX[k] * 100)}%"></i></div><b>${v}/${MAX[k]}</b></div>`).join('')}</div>
    ${me.tips.length ? `<div class="stack" style="gap:4px"><span class="eyebrow">Earn more this week</span>${me.tips.map(t => `<div class="fa-lever"><span>${esc(t.text)}</span><b>+${t.pts}</b></div>`).join('')}</div>` : ''}`;
  $('#bPeriod').textContent = r0 === 'week' ? `This week · from ${weekLabel()}` : `${monthLabel(period)} · average points a week`;
  const list = $('#bList');
  if (!connected()) { list.innerHTML = '<p class="muted small" style="margin:0">Connect to your coach (Me → Profile → Your coach) to join the leaderboard. Your score is counted here already.</p>'; $('#bPrizes').hidden = true; return; }
  if (!priv.joined) { list.innerHTML = `<p class="muted small" style="margin:0">${priv.needsAsk ? 'You were on the board before we asked. We now keep everyone private until they choose. ' : ''}You are private: your points are counted for you only and nobody sees you. Turn on "Show me on the board" below to take part.</p>`; $('#bPrizes').hidden = true; renderBoardCard(); return; }
  const ticket = guard.take(r0);
  list.innerHTML = '<p class="muted small" style="margin:0">Loading…</p>';
  try {
    await ctx.sync?.();
    const cloud = ctx.cloud(), rows = cloud.boardFor ? await cloud.boardFor(period.id, compWeekKey(), r0 === 'month' ? 1 : 0) : await cloud.leaderboard(compWeekKey(), r0 === 'month' ? 1 : 0); // community week (Asia/Dubai), not the phone's
    if (!guard.current(ticket, range)) return; // the person switched tab or a newer request is on its way
    const mine = rows.find(r => r.me);
    const unit = r0 === 'month' ? 'points a week' : 'points';
    const gap = priv.hideRank ? null : gapText(rows, { unit });
    saveStanding(S, r0, mine, { period: period.id, uid: uidOf(), gap: gap || '' }); ctx.persist();
    const top = rows.filter(r => r.rank <= 50);
    const meLine = mine && !priv.hideRank ? ` · you're ${medal(mine.rank)}` : '';
    list.innerHTML = rows.length ? `${gap ? `<p class="b-gap-line">${esc(gap)}</p>` : ''}${top.map(r => row(r, r0 === 'week', priv.hideRank)).join('')}${mine && mine.rank > 50 && !priv.hideRank ? `<div class="b-gap">…</div>${row(mine, false)}` : ''}
      <p class="muted small" style="margin:6px 0 0">${rows[0].players} people on the board${meLine}${r0 === 'month' ? ' · average points a week, counted from your first week' : ' · the weekly board restarts Monday; your month keeps its points'} · updated ${hhmm(Date.now())}</p>` : `<p class="muted small" style="margin:0">No scores yet ${r0 === 'month' ? 'this month' : 'this week'}.</p>`;
    const pr = r0 === 'month' ? await cloud.prizes().catch(() => null) : null;
    if (!guard.current(ticket, range)) return;
    $('#bPrizes').hidden = !pr || !(pr['1'] || pr['2'] || pr['3']);
    if (pr) $('#bPrizes').innerHTML = `<span class="eyebrow">${esc(monthLabel(period))} prizes</span>${['1', '2', '3'].filter(k => pr[k]).map(k => `<div class="fa-lever"><span>${medal(+k)} ${esc(pr[k])}</span></div>`).join('')}<p class="muted small" style="margin:0">Top 3 on the monthly board, confirmed by your coach after the month ends.</p>`;
    renderBoardCard();
  } catch (e) {
    if (!guard.current(ticket, range)) return;
    const b = S.board?.[r0], keep = usable(b, { period: period.id, uid: uidOf() });
    list.innerHTML = `<p class="muted small" style="margin:0">Couldn't load the board just now.${keep && !priv.hideRank ? ` Your last rank: ${medal(b.rank)} of ${b.players}, as of ${hhmm(b.at)}.` : ''} Try again later.</p>`;
  }
}
const weekLabel = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
const monthLabel = p => new Date(`${String(p.id).replace(/^L?M/, '')}-15T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const row = (r, week, hideMine) => `<div class="b-row ${r.me ? 'me' : ''}"><span class="b-rank">${r.me && hideMine ? '·' : medal(r.rank)}</span><span class="b-name">${esc(r.name)}${r.me ? ' (you)' : ''}${week && r.rank === 1 ? ' <span class="b-mvp">MVP</span>' : ''}</span><b>${r.score}</b></div>`;
const $$ = s => [...document.querySelectorAll(s)];
