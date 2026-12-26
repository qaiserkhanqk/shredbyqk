// Coach dashboard extras: broadcast a notification to everyone (or a group), and the leaderboard with monthly prizes.
import { listen, listening, stopListening, canListen } from './listen.js';
import { hindiToRoman } from './translit.js';
import { AUDIENCES, AWAY, awayText, audienceOf, outreachHeld, BROADCAST_TEMPLATES, BROADCAST_MAX, fill } from './dash.js';
import { monthTotals, displayName, boardRows } from './leaderboard.js';
import { phaseOf, proposeAwards, scoreText, act as awardAct, awardKey, MIN_DAYS_JOINED, MIN_ACTIVE_WEEKS } from './awards.js';
import { legacyMonthOf, startOf, compWeekKey, DEFAULT_TZ } from './periods.js';
import { keyOf, mondayOf } from './evidence.js';
import { cleanProfile } from './clean.js';
import { accuracy, needsTuning } from './accuracy.js';
import { WRONG as RULE_NAMES } from './exercises.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const D = 864e5;
let X; // { state, cloud, toast }
let board = { range: 'month', scores: [], rewards: [] };
let unticked = new Set(); // clients the coach unticked from the current list
let drafted = []; // [{ id, label }] members the MVP draft names; checked again just before sending (send)
const medal = r => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`);

export function initCoachExtra(x) {
  X = x;
  $('#bcAud').innerHTML = AUDIENCES.map(a => `<option value="${a.id}">${esc(a.label)}</option>`).join('');
  $('#bcAway').innerHTML = AWAY.map(([d, l]) => `<option value="${d}" ${d === 7 ? 'selected' : ''}>${esc(l)} or more</option>`).join('');
  ['#bcAud', '#bcAway'].forEach(id => $(id).addEventListener('change', () => { unticked = new Set(); preview(); }));
  $('#bcWho').addEventListener('change', e => {
    const b = e.target.closest('[data-bcwho]'); if (!b) return;
    if (b.dataset.bcwho === '*') { unticked = b.checked ? new Set() : new Set(listed().map(c => c.id)); } else (b.checked ? unticked.delete(b.dataset.bcwho) : unticked.add(b.dataset.bcwho));
    preview();
  });
  $('#bcTpl').innerHTML = BROADCAST_TEMPLATES.map((t, i) => `<button type="button" class="chip" data-bctpl="${i}">${esc(t.title)}</button>`).join('');
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-bctpl]');
    if (t) { const tp = BROADCAST_TEMPLATES[+t.dataset.bctpl]; $('#bcTitle').value = tp.title; $('#bcBody').value = tp.body; preview(); }
    if (e.target.closest('#cbMvp')) {
      const m = board.mvp; if (!m) return;
      const names = m.who.map(w => w.label), n = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
      $('#bcTitle').value = 'Weekly MVP 🏆'; $('#bcBody').value = names.length > 3 ? `${names.length} people share this week's top score of ${m.score} points! Can you take it next week, {name}?` : names.length > 1 ? `This week's MVPs are ${n} with ${m.score} points each! Can you take it next week, {name}?` : `This week's MVP is ${n} with ${m.score} points! Can you take it next week, {name}?`;
      drafted = names.length > 3 ? [] : m.who;
      $('#bcAud').value = 'all'; $('#bcAud').dispatchEvent(new Event('change')); $('#cdBroadcast').scrollIntoView({ behavior: 'smooth' }); X.toast('MVP shout-out ready. It only names members who chose to be shown by name. Check it and press Send.');
    }
    const r = e.target.closest('[data-cbrange]');
    if (r) { board.range = r.dataset.cbrange; renderBoard(); }
    const w = e.target.closest('[data-award]');
    if (w) award(w.dataset.award, +w.dataset.place, w.dataset.do || 'confirm');
  });
  ['#bcTitle', '#bcBody'].forEach(id => $(id).addEventListener('input', preview));
  // Voice notes (speak → text → check → send): the mic buttons beside the broadcast box and the client message box.
  document.addEventListener('click', e => { const b = e.target.closest('[data-dictate]'); if (b) dictate(b); });
  $('#bcSend').onclick = send;
  $('#cbSavePrizes').onclick = savePrizes;
}

/* ---------- Broadcast ---------- */
// Everyone matching the chosen group (with how long they've been away); targets() = the ones still ticked.
function listed() {
  const { state } = X, P = state.raw?.profiles || [], clients = P.map(p => ({ id: p.id, name: p.name, sex: p.sex || null, area: p.area || null }));
  const day = d => (d ? Date.parse(d) : 0);
  // Last training: sets from the last 70 days, else the profile's last_train (covers people away for months).
  const lastTrain = new Map(P.map(p => [p.id, day(p.last_train)]).filter(([, t]) => t));
  for (const s of state.raw?.sets || []) lastTrain.set(s.client_id, Math.max(lastTrain.get(s.client_id) || 0, s.at));
  // 19 Dec 2026 (Phase 7): "Hasn't opened the app" means app opens, not background syncs (clientCard lastOpened), and
  // clients on a chosen pause, finished by choice or with an open support request get no inactivity broadcast.
  const lastOpen = new Map(state.cards.filter(c => c.lastOpened).map(c => [c.id, c.lastOpened]));
  const top = new Set(weekRows().slice(0, 10).map(r => r.client_id)), held = outreachHeld(state.cards);
  return audienceOf(clients, $('#bcAud').value, { lastTrain, lastOpen, top, away: +$('#bcAway').value, held });
}
const ago = d => { const t = awayText(d); return t === 'never' || t === 'today' ? t : `${t} ago`; };
const targets = () => listed().filter(c => !unticked.has(c.id));
function drawWho(list) {
  const aud = $('#bcAud').value, away = aud === 'notrain' || aud === 'noopen';
  $('#bcAwayWrap').hidden = !away;
  $('#bcWho').innerHTML = list.length ? `<label class="check bc-all"><input type="checkbox" data-bcwho="*" ${unticked.size ? '' : 'checked'}> <b>Select all (${list.length})</b></label>
    <div class="bc-who">${list.map(c => `<label class="check"><input type="checkbox" data-bcwho="${esc(c.id)}" ${unticked.has(c.id) ? '' : 'checked'}> <span>${esc(c.name || 'Client')}</span><span class="muted small">trained ${ago(c.trainDays)} · opened ${ago(c.openDays)}</span></label>`).join('')}</div>`
    : `<p class="muted small" style="margin:0">${away ? 'Nobody has been away that long. 🎉' : 'Nobody in this group right now.'}</p>`;
}
function preview() {
  const all = listed(), t = all.filter(c => !unticked.has(c.id)), body = $('#bcBody').value.trim(), title = $('#bcTitle').value.trim();
  drawWho(all);
  $('#bcCount').textContent = `${t.length} of ${all.length} selected`;
  $('#bcPreview').innerHTML = body ? `<div class="bc-notif"><b>${esc(title || 'QK')}</b><span>${esc(fill(body, t[0]?.name || 'Ali'))}</span></div>` : '';
  $('#bcLeft').textContent = `${BROADCAST_MAX - body.length}`;
}
async function send() {
  const t = targets(), title = $('#bcTitle').value.trim().slice(0, 60), body = $('#bcBody').value.trim().slice(0, BROADCAST_MAX);
  if (!body) return X.toast('Write a message first.');
  if (!t.length) return X.toast('Nobody in that group right now.');
  if (!confirm(`Send "${title || 'QK'}" to ${t.length} client${t.length === 1 ? '' : 's'}?`)) return;
  const names = new Map(t.map(c => [c.id, c.name]));
  // Audit J05 (26 Dec 2026): someone named in the draft may have gone private, anonymous or changed their board name since.
  const named = drafted.filter(w => `${title} ${body}`.includes(w.label));
  if (named.length) {
    const still = await stillShown(named).catch(() => null);
    if (still === null) return X.toast('Not sent: we couldn\'t check that everyone named in it still wants to be shown. Try again in a moment.');
    if (!still) {
      $('#bcBody').value = ''; $('#bcTitle').value = ''; drafted = []; preview();
      await loadBoard().catch(() => {});
      return X.toast('Not sent: someone named in it no longer wants to be shown by that name. The message has been cleared.');
    }
  }
  try {
    if (!X.state.demo) await X.cloud.broadcast(t.map(c => c.id), title || 'QK', id => fill(body, names.get(id)));
    X.toast(X.state.demo ? `Demo: would send to ${t.length}.` : `Sent to ${t.length}. Their app shows it at its next sync; phones with notifications allowed get it within the hour.`);
    $('#bcBody').value = ''; $('#bcTitle').value = ''; unticked = new Set(); preview();
  } catch (e) { X.toast(`Not sent: ${e.message}`); }
}

/* ---------- Leaderboard and prizes ---------- */
/**
 * The name the whole community may see for this member, or null when they are private or anonymous (audit J05, 26 Dec
 * 2026). p: profile; row: their board_members row; rows: whether the server sent that list (an older server has none, and
 * the profile's own flags decide). Demo's invented clients carry no flag and stand for members of the sample board.
 */
export function publicLabel(p, { row = null, rows = false, demo = false } = {}) {
  if (!p || p.role === 'coach' || p.board_hidden) return null;
  if (!(p.board_opt_in === true || (demo && p.board_opt_in == null))) return null;
  if (rows && (!row || row.display !== 'named')) return null;
  return displayName(p);
}
const onBoard = list => (Array.isArray(list) ? new Map(list.map(j => [j.client_id, j])) : null);
const labelOf = (p, members) => publicLabel(p, { row: members?.get(p?.id), rows: !!members, demo: X.state.demo });
/** Read again from the server: does everyone named still choose to be shown, under the same name? */
async function stillShown(who) {
  let P = X.state.raw?.profiles || [], members = board.members;
  if (!X.state.demo) {
    [P, members] = await Promise.all([X.cloud.clients(), X.cloud.boardMembers ? X.cloud.boardMembers().then(onBoard, e => { if (e.status === 404) return null; throw e; }) : null]);
    P = P.map(cleanProfile); X.state.raw.profiles = P; board.members = members; // the screen follows what the server says now
  }
  return who.every(w => labelOf((P || []).find(p => p.id === w.id), members) === w.label);
}
export async function loadAccuracy() {
  const { state } = X, ids = (state.raw?.profiles || []).map(p => p.id);
  let labels = [];
  if (state.demo) { try { labels = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').labels || []; } catch {} }
  else labels = (await X.cloud.labels(ids, new Date(Date.now() - 90 * D).toISOString()).catch(() => [])).map(l => ({ ...l, at: Date.parse(l.at) }));
  const a = accuracy(labels), el = $('#accBody');
  if (!a) { el.innerHTML = '<p class="empty">No answers yet. After each camera set clients see "Was QK right?". Do a few sets yourself to start.</p>'; return; }
  const tune = needsTuning(a), name = id => RULE_NAMES?.[id] || id;
  el.innerHTML = `<div class="cd-stats">
      <div class="cd-stat good"><b>${a.countExact ?? '–'}%</b><span>rep counts exactly right</span></div>
      <div class="cd-stat"><b>${a.countWithin1 ?? '–'}%</b><span>within 1 rep</span></div>
      <div class="cd-stat ${a.cueRight >= 80 ? 'good' : 'warn'}"><b>${a.cueRight ?? '–'}%</b><span>cues confirmed</span></div>
      <div class="cd-stat"><b>${a.sets}</b><span>sets answered</span></div></div>
    ${tune.length ? `<p style="margin:6px 0 0"><b>Retune:</b> ${tune.map(c => `${esc(name(c.id))} (called wrong ${c.wrongPct}% of ${c.n})`).join(' · ')}</p>` : '<p class="muted small" style="margin:6px 0 0">No cue is being called wrong often (needs 5+ answers each).</p>'}
    ${a.byExercise.length ? `<p class="muted small" style="margin:4px 0 0">Counting by exercise: ${a.byExercise.slice(0, 6).map(e => `${esc(e.ex)} ${e.exactPct}% (${e.n})`).join(' · ')}</p>` : ''}
    ${a.unclearShare ? `<p class="muted small" style="margin:4px 0 0">${a.unclearShare}% of sets had reps QK couldn't see clearly (not judged). Better phone placement fixes these.</p>` : ''}`;
}
// Demo prizes, one list per board month (18 Dec 2026). The old single list counts as this month's only.
const demoPrizes = id => JSON.parse(localStorage.getItem(`qk_demo_prizes:${id}`) || (id === legacyMonthOf(Date.now()).id ? localStorage.getItem('qk_demo_prizes') : null) || 'null');
export async function loadBoard() {
  // 26 Dec 2026 (Codex brief 25 Dec, Phase 4C): the community's zone is read first, so the board month, the month being
  // awarded, its grace period and its prizes all come from one clock. Several paths used the default zone.
  const { state } = X, me = state.demo ? null : await X.cloud.me().catch(() => null);
  board.tz = me?.community_tz || undefined; // the community's zone (QK decision J, 20 Dec 2026); Asia/Dubai when unset
  const ids = (state.raw?.profiles || []).map(p => p.id), cur = legacyMonthOf(Date.now(), board.tz), t = awardTarget();
  if (state.demo) {
    // Sample scores from each sample client's week, so the panel can be tried.
    // Six weeks of sample scores (sample data, never real): enough for last month's awards preview to be tried.
    board.scores = state.cards.flatMap((c, i) => [0, 1, 2, 3, 4, 5].map(w => ({ client_id: c.id, week: compWeekKey(Date.now() - w * 7 * D),
      score: Math.max(0, Math.min(100, c.daysTrained * 14 + Math.round((c.form || 60) / 5) - w * (i % 3) - i)) })));
    board.rewards = JSON.parse(localStorage.getItem('qk_demo_rewards') || '[]');
    board.prizes = demoPrizes(cur.id); board.targetPrizes = demoPrizes(t.id);
  } else {
    const from = compWeekKey(Date.now() - 62 * D, board.tz);
    let joins;
    [board.scores, board.rewards, joins] = await Promise.all([X.cloud.scores(ids, from).catch(() => []), X.cloud.rewards(`${t.id.slice(2)}-01`).catch(() => []), X.cloud.boardMembers ? X.cloud.boardMembers().catch(() => null) : null]);
    board.joins = Array.isArray(joins) ? new Map(joins.filter(j => j?.joined_at).map(j => [j.client_id, keyOf(Date.parse(j.joined_at), board.tz || DEFAULT_TZ)])) : null;
    board.members = onBoard(joins);
    // Prizes belong to a board month (supabase/migrations/20261219_prize_offers.sql). An older server has one list, read
    // as this month's only: never assumed for the month being awarded.
    const [now, then] = await Promise.all([X.cloud.prizeOffers(`${cur.id.slice(2)}-01`).catch(() => null), X.cloud.prizeOffers(`${t.id.slice(2)}-01`).catch(() => null)]);
    board.prizes = now ?? (me?.prizes || null);
    board.targetPrizes = then;
  }
  board.month = cur.id;
  ['1', '2', '3'].forEach(k => ($(`#cbPrize${k}`).value = board.prizes?.[k] || ''));
  const sum = $('#cbPrize1')?.closest('details')?.querySelector('summary b'); if (sum) sum.textContent = `Prizes for ${cur.label}`;
  renderBoard();
}
// 19 Dec 2026 (follow-up Phase 8): the community week and board month (js/leaderboard.js boardRows), never this
// computer's own clock, so the coach's weekly board, MVP and "top ten" group match what members see.
const weekRows = () => boardRows(board.scores, 'week', { tz: board.tz });
// Audit J17 (26 Dec 2026): as on the server (board_ranked), a member's month counts from the week they joined the board.
const monthScores = () => (board.joins ? board.scores.filter(s => { const j = board.joins.get(s.client_id); return !j || String(s.week).slice(0, 10) >= mondayOf(j); }) : board.scores);
/** The share of planned training done over the month's weeks with points, or null when any of them did not send it. */
export function planShare(rows = []) {
  let done = 0, of = 0;
  for (const r of rows) { const d = r.parts?.planDone, o = r.parts?.planOf; if (!Number.isFinite(d) || !Number.isFinite(o) || d < 0 || o < 0) return null; done += Math.min(d, o); of += o; }
  return of > 0 ? done / of : null;
}
function renderBoard() {
  document.querySelectorAll('[data-cbrange]').forEach(b => b.classList.toggle('on', b.dataset.cbrange === board.range));
  const P = new Map((X.state.raw?.profiles || []).map(p => [p.id, p]));
  const rows = board.range === 'week' ? weekRows() : boardRows(monthScores(), 'month', { tz: board.tz });
  // The shout-out goes to everyone, so it is worked out only from members who chose to be shown by name (audit J05).
  const shown = board.range === 'week' ? rows.map(r => ({ id: r.client_id, score: r.score, label: labelOf(P.get(r.client_id), board.members) })).filter(r => r.label) : [];
  const top = shown.filter(r => r.score === shown[0].score);
  board.mvp = top.length ? { score: top[0].score, who: top.map(({ id, label }) => ({ id, label })) } : null;
  $('#cbMvp').hidden = !board.mvp;
  $('#cbList').innerHTML = rows.length ? rows.slice(0, 30).map(r => {
    const p = P.get(r.client_id) || {}, nick = displayName(p);
    const act = ''; // awards are confirmed in "Month-end awards" below, after the month and its grace period
    return `<div class="b-row"><span class="b-rank">${medal(r.rank)}</span><span class="b-name">${esc(p.name || 'Client')}${nick !== p.name ? ` <span class="muted small">as ${esc(nick)}</span>` : ''}</span><b>${r.score}</b>${act}</div>`;
  }).join('') : '<p class="empty">No scores yet. Clients\' apps send their score when they sync.</p>';
  renderAwards(P);
}

/* ---------- Month-end awards (brief §7): preview, then the coach confirms each place by hand ---------- */
// The board month being decided: the current one only once it has closed; otherwise the one before it.
function awardTarget(now = Date.now()) {
  const cur = legacyMonthOf(now, board.tz);
  return phaseOf(cur, now) === 'open' ? legacyMonthOf(startOf(cur.start, cur.tz) - 12 * 3600e3, board.tz) : cur;
}
const LIVE = ['confirmed', 'fulfilled'];
const stateOf = r => r.status || (r.given_at ? 'fulfilled' : 'confirmed'); // rows from before the awards migration
function renderAwards(P) {
  const el = $('#cbAwards'); if (!el) return;
  const now = Date.now(), t = awardTarget(now), phase = phaseOf(t, now), ym = t.id.slice(2);
  const scores = monthScores(), counted = id => [...new Map(scores.filter(s => s.client_id === id && t.weeks.includes(String(s.week).slice(0, 10)) && s.score > 0).map(s => [String(s.week).slice(0, 10), s])).values()];
  const weeksOf = id => counted(id).length, shareOf = id => planShare(counted(id));
  // Audit J19: the two tie-break figures go with each row; a share the phones did not send stays unknown.
  const rows = monthTotals(scores, ym, { asOf: t.weeks.at(-1) }).map(r => ({ ...r, weeks: weeksOf(r.client_id), planShare: shareOf(r.client_id) }));
  const first = id => board.scores.filter(s => s.client_id === id).map(s => String(s.week).slice(0, 10)).sort()[0] || null;
  // 18 Dec 2026: only an explicit yes counts as on the board (server consent, §1B). Demo mode's invented sample clients
  // carry no flag and stand for members of the sample board, so the panel can still be tried there.
  const members = Object.fromEntries(rows.map(r => { const p = P.get(r.client_id) || {}; return [r.client_id, { role: p.role, optedIn: p.board_opt_in === true || (X.state.demo && p.board_opt_in == null), joinedKey: board.joins?.get(r.client_id) || null, firstWeek: first(r.client_id), activeWeeks: weeksOf(r.client_id) }]; }));
  const live = board.rewards.filter(r => LIVE.includes(stateOf(r)));
  const { slots, skipped } = proposeAwards(rows, members, t, { settled: live });
  board.shownPeriod = t.id; // what the coach is looking at; award() refuses if the month has moved on since
  const nm = id => esc((P.get(id) || {}).name || 'Client');
  const phaseText = { open: 'still running', grace: 'closed · waiting 24 hours for late syncs', review: 'closed · ready for your review' }[phase] || phase;
  const canConfirm = phase === 'review';
  const line = s => {
    const done = live.find(r => r.place === s.place);
    if (done) return `<div class="b-row"><span class="b-rank">${medal(s.place)}</span><span class="b-name">${nm(done.client_id)}${done.prize ? ` · ${esc(done.prize)}` : ''}${done.terms_status === 'needs_clarification' ? ' · <span class="muted small">prize terms need confirming</span>' : ''}</span><span class="cb-won">${stateOf(done) === 'fulfilled' ? 'Given ✓' : 'Confirmed'}</span>${stateOf(done) === 'confirmed' ? `<button type="button" class="ghost small" data-award="${esc(done.client_id)}" data-place="${s.place}" data-do="fulfil">Mark given</button>` : ''}</div>`;
    if (s.state === 'proposed') return `<div class="b-row"><span class="b-rank">${medal(s.place)}</span><span class="b-name">${nm(s.client_id)}</span><b>${esc(scoreText(s))}</b>${canConfirm ? `<button type="button" class="ghost small" data-award="${esc(s.client_id)}" data-place="${s.place}">Confirm ${medal(s.place)}</button>` : ''}</div>`;
    if (s.state === 'tie') return `<div class="stack" style="gap:4px"><div class="b-row"><span class="b-rank">${medal(s.place)}</span><span class="b-name">Tie on ${s.score}: ${s.candidates.map(nm).join(', ')}</span></div>${canConfirm ? s.candidates.map(id => `<button type="button" class="ghost small" data-award="${esc(id)}" data-place="${s.place}">Give ${medal(s.place)} to ${nm(id)}</button>`).join('') : ''}<p class="muted small" style="margin:0">Weeks with points: ${s.candidates.map(id => `${nm(id)} ${weeksOf(id)}`).join(', ')}. Planned training done: ${s.candidates.map(id => `${nm(id)} ${shareOf(id) == null ? 'not known' : `${Math.round(shareOf(id) * 100)}%`}`).join(', ')}. ${s.unknown ? 'A figure is missing, so the app does not break the tie.' : 'They are level on all of these, so the app does not break the tie.'} Your published rules decide. The places below open once this one is settled.</p></div>`;
    return `<div class="b-row"><span class="b-rank">${medal(s.place)}</span><span class="b-name muted">${esc(s.why || 'Waiting')}</span></div>`;
  };
  el.innerHTML = `<span class="eyebrow">Month-end awards</span><p style="margin:0"><b>${esc(t.label)}</b> · ${esc(phaseText)}</p>
    ${slots.length ? slots.map(line).join('') : '<p class="muted small" style="margin:0">No eligible members for this month.</p>'}
    ${skipped.length ? `<details><summary class="small">${skipped.length} not eligible</summary>${skipped.map(k => `<p class="small muted" style="margin:2px 0">${nm(k.client_id)} (${k.score}): ${esc(k.why)}</p>`).join('')}</details>` : ''}
    <p class="muted small" style="margin:0">Nothing is given automatically. Eligible: on the board, joined ${MIN_DAYS_JOINED}+ days before the month ended, scored in ${MIN_ACTIVE_WEEKS}+ weeks. One person per place, at most three. ${canConfirm ? 'Each Confirm tells that member\'s app.' : 'Confirm opens after the month and 24 hours for late syncs.'}</p>`;
}

async function savePrizes() {
  const prizes = Object.fromEntries(['1', '2', '3'].map(k => [k, $(`#cbPrize${k}`).value.trim().slice(0, 80)]).filter(([, v]) => v));
  try {
    const id = board.month || legacyMonthOf(Date.now(), board.tz).id;
    if (X.state.demo) localStorage.setItem(`qk_demo_prizes:${id}`, JSON.stringify(prizes)); else await X.cloud.setPrizeOffers(`${id.slice(2)}-01`, prizes);
    board.prizes = prizes; X.toast('Prizes saved for this month. Clients see them on their leaderboard; earlier months keep theirs.');
  } catch (e) { X.toast(`Not saved: ${e.message}`); }
}
async function award(clientId, place, action = 'confirm') {
  // 18 Dec 2026 (V300 audit, Phase 2): the prize is the one offered for THAT month (board.targetPrizes), never this
  // month's list. The server takes it from its own record and ignores what is sent; nothing is sent when unknown.
  const now = Date.now(), t = awardTarget(now), month = `${t.id.slice(2)}-01`, prize = board.targetPrizes?.[String(place)] || null;
  // Checked again at the tap: a screen left open over a month's end must not confirm against another month.
  if (board.shownPeriod && board.shownPeriod !== t.id) { X.toast('The month has changed since this screen opened. Nothing was saved. Check the new list.'); return loadBoard(); }
  const mine = board.rewards.find(r => r.client_id === clientId);
  const current = action === 'confirm' ? { state: 'review', place, client_id: clientId } : { state: mine ? stateOf(mine) : 'none', place, client_id: clientId };
  const others = board.rewards.filter(r => r.client_id !== clientId).map(r => ({ state: stateOf(r), place: r.place, client_id: r.client_id }));
  const check = awardAct(current, action, { role: 'coach', now, phase: phaseOf(t, now), others });
  if (!check.ok) return X.toast(check.why);
  try {
    const key = awardKey(X.cloud?.uid || 'demo', t.id, place);
    let row;
    if (X.state.demo) row = { client_id: clientId, month, place, prize, status: check.award.state, given_at: action === 'fulfil' ? new Date(now).toISOString() : mine?.given_at || null };
    else if (X.cloud.awardSet) row = await X.cloud.awardSet({ p_client: clientId, p_month: month, p_place: place, p_action: action, p_prize: null, p_request_key: action === 'confirm' ? key : null });
    else row = (await X.cloud.setReward({ client_id: clientId, month, place, prize, ...(action === 'fulfil' ? { given_at: new Date(now).toISOString() } : {}) }), { client_id: clientId, month, place, prize, status: check.award.state });
    board.rewards = [...board.rewards.filter(r => r.client_id !== clientId), row];
    if (X.state.demo) localStorage.setItem('qk_demo_rewards', JSON.stringify(board.rewards));
    X.toast(action === 'fulfil' ? 'Marked as given.' : `Confirmed ${medal(place)}. Their app will celebrate${prize ? ` and show "${prize}"` : ''}.`); renderBoard();
  } catch (e) { X.toast(`Not saved: ${e.message}`); }
}

/* ---------- Voice notes: the coach speaks, the phone writes it into the box, the coach checks it and sends ---------- */
const DICT_LANGS = [['en-IN', 'English'], ['ur-PK', 'Urdu · اردو'], ['ar-AE', 'Arabic · العربية']];
export const dictateHTML = target => `<span class="dictate"><button type="button" class="ghost dictate-btn" data-dictate="${target}" aria-label="Speak your message">🎤 Speak</button><select class="dictate-lang" data-dictlang aria-label="Language you will speak">${DICT_LANGS.map(([v, l]) => `<option value="${v}" ${v === (localStorage.getItem('qk_dict_lang') || 'en-IN') ? 'selected' : ''}>${l}</option>`).join('')}</select></span>`;
// The iPhone's own recogniser in the app (js/listen.js); the old web one never started inside the app.
function dictate(btn) {
  const box = document.querySelector(btn.dataset.dictate);
  if (!box) return;
  if (!canListen()) return X.toast('Voice typing isn\'t available in this browser. Tap the 🎤 on your keyboard instead.');
  if (listening() && btn.classList.contains('listening')) { stopListening(); return; }
  const lang = btn.parentElement.querySelector('[data-dictlang]')?.value || 'en-IN'; try { localStorage.setItem('qk_dict_lang', lang); } catch {}
  const before = box.value.trim(), max = +box.getAttribute('maxlength') || 500;
  btn.classList.add('listening'); btn.textContent = '■ Stop';
  listen({
    lang, pauseMs: 3000,
    onText: text => { box.value = [before, hindiToRoman(text)].filter(Boolean).join(' ').slice(0, max); box.dispatchEvent(new Event('input', { bubbles: true })); },
    onError: code => X.toast(/not-allowed/.test(code) ? 'Allow the microphone to speak your message.' : 'Couldn\'t hear that. Try again, or type it.'),
    onEnd: () => { btn.classList.remove('listening'); btn.textContent = '🎤 Speak'; box.focus(); X.toast('Check the text, then send.'); },
  });
}
