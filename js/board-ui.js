// Leaderboard screen: this week's (or month's) board, your score and how to earn more, prizes, nickname.
// Scoring: leaderboard.js. Ranking happens on the server (supabase/schema.sql leaderboard()), names only.
import { weekScore, weekKey, MAX, displayName } from './leaderboard.js';
import { track as trackUse } from './usage.js';
import { boardPeriod, boardPrivacy, saveStanding, usable, gapText, requestGuard, clearStanding } from './boardstate.js';
import { setConsent, compWeekKey, consentVersion, removalState } from './comprules.js';
import { compWeekKeyFor, communityZone } from './periods.js';
import * as AB from './appboard.js';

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
  ctx.S.appRank = null; homeGot = null; ready = null;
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
    if (e.target.closest('[data-ab], [data-abref], [data-bscope]')) return void appTap(e);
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

/* ---------- The whole app's board (js/appboard.js, 1 Jan 2027) ---------- */
// Everyone's board is the one the app shows. The coach's own group, with its monthly prizes, stays as a second choice for
// members who have a coach. Older browser tests keep the coach's board first (html[data-homesimple] is off for them).
let scope = 'all', ready = null, working = false; // ready: null unknown, false the server has no app board yet
const signed = () => (ctx.cloud()?.signedIn ? ctx.cloud().uid : null);
const appOn = () => document.documentElement?.dataset?.homesimple === '1';
let homeGot = null, homeBusy = false;
export const homeRows = () => { const u = ctx && signed(); return u && AB.joined(ctx.S, u) && homeGot?.key === `${u}|${AB.periodId('week')}` ? homeGot.rows : null; };
/** This week's place for Home, asked for quietly at most once in 30 minutes [J]; only for a member who joined. */
export async function refreshHome({ force = false } = {}) {
  const S = ctx?.S, uid = ctx && signed(); if (!uid || !AB.joined(S, uid) || S.prefs?.hideCompetition || homeBusy || navigator.onLine === false) return false;
  const key = `${uid}|${AB.periodId('week')}`; if (!force && homeGot?.key === key && Date.now() - homeGot.at < AB.REFRESH_MS) return false;
  homeBusy = true; homeGot = { key, at: Date.now(), rows: homeGot?.key === key ? homeGot.rows : null }; // a failed try waits its turn too
  try {
    const rows = await ctx.cloud().appBoard(AB.periodId('week'));
    if (ctx.S !== S || signed() !== uid || !AB.joined(S, uid) || key !== `${uid}|${AB.periodId('week')}`) return false;
    ready = true; homeGot = { key, at: Date.now(), rows }; AB.keepRank(S, rows, { uid }); ctx.persist(); return true;
  } catch (e) { if (e.status === 404) ready = false; return false; } finally { homeBusy = false; }
}
export const appStanding = points => AB.standing(ctx.S, { uid: signed(), points });
/** Send a waiting choice and the points (js/app.js syncNow, with or without a coach). cloud is pinned to the account. */
export async function syncApp(cloud) {
  const S = ctx?.S; if (!S || !AB.choice(S, cloud.uid)) return;
  const was = JSON.stringify(S.profile.appBoard), r = await AB.syncBoard(cloud, S);
  if (ctx.S !== S) return;
  if (r === 'off') ready = false; else if (r === 'name') ctx.toast('That name is not allowed. Pick another.'); else if (r === 'changed') ctx.toast('You left the board on another phone. Join again if you want to.');
  if (was !== JSON.stringify(S.profile.appBoard)) ctx.persist();
  if (!r && AB.joined(S, cloud.uid)) await refreshHome();
}
export function openJoin() { scope = 'all'; const el = $('#abJoin'); el?.scrollIntoView({ block: 'center' }); el?.querySelector('input, button')?.focus({ preventScroll: true }); }
function joinHtml(S, uid) {
  const c = AB.choice(S, uid), adult = AB.isAdult(S.profile), on = AB.joined(S, uid);
  if (ready === false) return '<p class="small" style="margin:0"><b>The board opens soon.</b> Your points already count for you.</p>';
  if (!uid) return `<div class="stack" id="abJoin"><p class="small" style="margin:0">Sign in once with your email. Then see everyone and join.</p>
      <label class="field">Your email<input id="abEmail" type="email" autocomplete="email" placeholder="you@example.com"></label><button type="button" class="cta" data-ab="send">Email me a code</button>
      <div class="stack" id="abCodeBox"${$('#clStep2')?.hidden === false ? '' : ' hidden'}><label class="field">6-digit code<input id="abCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label><button type="button" class="cta" data-ab="verify">Confirm</button></div></div>`;
  if (on) return `<div class="ab-me" id="abJoin"><span class="small">You show as <b>${esc(c.state === 'named' ? c.name : 'Anonymous')}</b></span><button type="button" class="linkbtn small" data-ab="leave">Leave</button></div>`;
  return `<div class="stack" id="abJoin">${adult ? `<label class="field">Your board name<input id="abName" maxlength="20" autocomplete="off" value="${esc(AB.suggestName(S.profile))}"></label>` : ''}
      <button type="button" class="cta" data-ab="${adult ? 'named' : 'anonymous'}">Join the leaderboard</button>${adult ? '<button type="button" class="linkbtn small" data-ab="anonymous">Join as Anonymous</button>' : ''}
      <p class="muted small" style="margin:0">Everyone in the app sees ${adult ? 'this name' : '“Anonymous”'}, your rank and your points. Nothing else.</p></div>`;
}
async function renderApp(r0) {
  const S = ctx.S, uid = signed(), list = $('#bList'), box = $('#bApp'); noPrizes();
  $('#bPeriod').textContent = r0 === 'week' ? `This week · from ${weekLabel()}` : `${monthLabel({ id: AB.periodId('month') })} · average points a week`;
  box.innerHTML = joinHtml(S, uid);
  const ticket = guard.take(r0, snap(r0)), live0 = () => live(ticket) && scope === 'all';
  if (!uid) { list.innerHTML = ''; return; }
  const shown = homeRows(); list.innerHTML = r0 === 'week' && shown ? appRows(shown) : '<p class="muted small" style="margin:0">Loading…</p>';
  try {
    const rows = await ctx.cloud().appBoard(AB.periodId(r0), { signal: ticket.signal }); if (!live0()) return;
    if (ready !== true) { ready = true; box.innerHTML = joinHtml(S, uid); }
    if (r0 === 'week') { homeGot = { key: `${uid}|${AB.periodId('week')}`, at: Date.now(), rows }; AB.keepRank(S, rows, { uid }); ctx.persist(); }
    list.innerHTML = appRows(rows, r0);
  } catch (e) {
    if (!live0() || e?.name === 'AbortError') return;
    if (e.status === 404) { ready = false; list.innerHTML = ''; box.innerHTML = joinHtml(S, uid); } else list.innerHTML = '<p class="muted small" style="margin:0">The board did not load. Try again in a moment.</p>';
  }
}
function appRows(rows, r0 = 'week') {
  if (!rows.length) return '<p class="muted small" style="margin:0">Nobody is on the board yet. Be the first.</p>';
  const gap = gapText(rows, { unit: r0 === 'month' ? 'points a week' : 'points' });
  return `${gap ? `<p class="b-gap-line">${esc(gap)}</p>` : ''}${rows.map((r, i) => `${i && r.rank > rows[i - 1].rank && i >= 50 && rows[i - 1].rank <= 50 ? '<div class="b-gap">…</div>' : ''}<div class="b-row ${r.me ? 'me' : ''}"><span class="b-rank">${medal(+r.rank)}</span>${!r.me && r.name !== 'Anonymous' && r.ref ? `<button type="button" class="b-name ab-who" data-abref="${esc(r.ref)}">${esc(r.name)}</button>` : `<span class="b-name">${esc(r.name)}${r.me ? ' (you)' : ''}</span>`}<b>${+r.score}</b></div>`).join('')}
    <p class="muted small" style="margin:6px 0 0">${+rows[0].players} ${+rows[0].players === 1 ? 'person' : 'people'} on the board</p>`;
}
async function appTap(e) {
  const sc = e.target.closest('[data-bscope]'); if (sc) { scope = sc.dataset.bscope; return renderBoard(); }
  const who = e.target.closest('[data-abref]');
  if (who) { if (!confirm(`Report the name “${who.textContent}”?`)) return; try { await ctx.cloud().appBoardReport(who.dataset.abref); ctx.toast('Thank you. We will look at it.'); } catch { ctx.toast('That did not go through. Try again.'); } return; }
  const b = e.target.closest('[data-ab]'); if (!b || working) return; const act = b.dataset.ab, S = ctx.S;
  // The sign-in is the app's one sign-in (Me, Your coach): its own checks on whose records this phone holds all run.
  if (act === 'send') { const v = $('#abEmail').value.trim(); if (!v) return $('#abEmail').focus(); $('#clEmail').value = v; $('#clSend').click(); const t0 = Date.now(), tick = () => { if ($('#clStep2')?.hidden === false) { const x = $('#abCodeBox'); if (x) { x.hidden = false; $('#abCode').focus(); } } else if (Date.now() - t0 < 15000) setTimeout(tick, 250); }; return tick(); }
  if (act === 'verify') { $('#clCode').value = $('#abCode').value.trim(); return $('#clVerify').click(); } // js/app.js redraws this page when the sign-in is done
  if (act === 'leave' && !confirm('Leave the leaderboard?')) return;
  const name = act === 'named' ? $('#abName').value : ''; if (act === 'named') { const p = AB.nameProblem(name); if (p) { ctx.toast(p); return $('#abName').focus(); } }
  AB.choose(S, act === 'leave' ? 'private' : act, { name, uid: signed() }); if (act === 'leave') homeGot = null; ctx.persist(); working = true;
  try { await ctx.syncApp?.(); } finally { working = false; } renderBoard();
}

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
  const list = $('#bList'), all = appOn() && scope === 'all', box = $('#bApp');
  if (box && appOn()) { const sc = $('#bScope'); sc.hidden = !connected(); sc.querySelectorAll('[data-bscope]').forEach(b => b.classList.toggle('on', b.dataset.bscope === scope)); box.hidden = !all; document.querySelector('#board details').hidden = all; const mo = document.querySelector('[data-brange=month]'); mo.textContent = all ? 'This month' : 'This month · prizes'; }
  if (all) return renderApp(r0);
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
