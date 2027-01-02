// Community on the member's phone (Implementation Brief 03 §03, §05–08). Loaded only when a community switch is on
// (js/community/flags.js; js/app.js imports this file on demand), so with the switches off none of this exists.
//
// Where it appears, and nowhere else:
//   • one compact "Community" card inside Me, whether or not the leaderboard is shown, before the first workout too;
//   • "Test this plan", a quiet link inside the existing plan details ("Training days") in Me (A2);
//   • "How did this change work?", one item inside the existing weekly review (A3).
// No tab, no pop-up, no card on Home, no notification, no question that is not asked for. Nothing is fetched until the
// member opens Me or the Community sheet, so Home never waits for it.
//
// Three different voices are kept apart on every screen:
//   "QK coach response"  reviewed words a verified QK publisher published to the club;
//   "Talk to Muhammad"   the app's assistant (unchanged, js/chatui.js);
//   "Message my coach"   the member's private messages with their own human coach (unchanged).
// An option worked out by the app is never described as reviewed by a person.
import * as F from './flags.js';
import * as C from './club.js';
import * as ACC from './club-accept.js';
import * as CH from './challenge.js';
import * as CR from './change-review.js';
import * as PT from './plan-test.js';
import * as BRK from '../barrier.js';
import * as OPP from '../opportunity.js';
import * as FU from './friends-ui.js';
import { label as actLabel } from '../outside.js';
import { makeApi, cloudTransport, bound } from './api.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
let X = null, api = null, run = null;   // X: what js/app.js hands over; api: the server calls; run: drops answers that arrive for someone else
let home = null, view = { name: 'home' }, seq = 0, busy = false;
let lastUid = null;                    // whose club is on screen: anything fetched for someone else is dropped
const viewed = new Set();               // responses already counted as opened in this session

const on = n => !X?.leaving && F.clubFlag(n); // leaving: every switch is off and this person once used friends; only Leave, Export and Delete are offered
const uid = () => (X.cloud?.signedIn ? X.cloud.uid : null);
const facts = () => { try { return X.facts(); } catch { return null; } };
const day = iso => { const d = new Date(iso); return Number.isFinite(+d) ? d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : ''; };
const SAY = { off: 'Community is switched off for now. Everything else works as before.', signin: 'Sign in to use Community. Everything else works without it.', adult: 'Community is open to adults whose age has been checked. Everything else in the app is yours as before.',
  rate: 'That is a lot of tries. Please wait a while and try again.', invalid: 'That code did not work. Codes are used once and last three days. Ask for a new one.', full: 'That group is full. A group holds five people.',
  'not-member': 'You are not in that club any more.', 'not-live': 'That response is no longer available.', closed: 'That question has closed.', text: 'Use plain words only: no links.', photo: 'That photo could not be sent. Try another one.', words: 'Please use kinder words.', suspended: 'Sharing with friends is stopped for your account after a report. You can still leave, export and delete.', 'not-lead': 'Only the person who runs the group can do that.', day: 'That day cannot be counted.',
  paused: 'Your challenge is paused. Resume it to count a day.', 'not-joined': 'Join the challenge first.', unknown: 'That did not work. Nothing was changed.' };
const say = e => (e?.stale ? '' : e?.offline ? 'Could not reach the club. Nothing was changed. Your own plan and "Short on time?" work without a connection.' : SAY[e?.code] || SAY.unknown);

/* ---------- start ---------- */
export function initClub(ctx) {
  X = ctx;
  api = X.cloud ? makeApi(cloudTransport(X.cloud)) : null;
  run = bound(() => ({ uid: uid(), token: seq }));
  mount();
  if (on('clubFriends') && api && uid()) FU.send(X, api, run); // only when this member has said yes to somebody
  document.getElementById('meBtn')?.addEventListener('click', () => setTimeout(mount, 0));
  window.addEventListener('storage', e => { if (e.key === F.CLUB_KEY) mount(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && uid() !== lastUid) drop(); }); // another account signed in while the app was in the background
  globalThis.__qkClub = { open: () => openClub(), state: () => ({ view: view.name, clubs: home?.clubs?.length ?? null }) }; // for the tests
}
/** Forget everything fetched for the account that was signed in (sign-out, another account, a permission change). */
function drop() { lastUid = uid(); home = null; seq++; viewed.clear(); FU.clear(); view = { name: 'home' }; paintCard(); }

function mount() {
  if (!X) return;
  if (uid() !== lastUid) { lastUid = uid(); home = null; seq++; viewed.clear(); FU.clear(); }
  const net = on('clubResponses') || on('clubChallenge') || on('comebackClub') || on('clubGoals') || on('localUpdates') || on('clubFriends') || (X.leaving && !!C.peek(X.S).friends);
  let card = $('#clubCard');
  if (!net) { card?.remove(); } else if (!card && $('#progress')) {
    card = document.createElement('div'); card.className = 'card stack'; card.id = 'clubCard';
    const after = $('#scenCard'); after ? after.after(card) : $('#progress').append(card);
    card.addEventListener('click', e => { if (e.target.closest('[data-club=open]')) openClub(); });
  }
  paintCard();
  mountPlanTest(); mountReview();
}
function paintCard() {
  const card = $('#clubCard'); if (!card) return;
  const r = home && featured(home), line = !uid() ? 'Join a QK club with a code from your coach. Sign in first; everything else works without it.'
    : !home ? 'Your club, your coach\'s response for the week, and people to start with.' : !home.clubs.length ? 'You are not in a club. The app works the same on your own.' : r ? `From your coach: ${r.title}` : 'Nothing new from your coach this week.';
  card.innerHTML = `<div class="card-head"><div><span class="eyebrow">Community</span><h2 class="display h2">Your club</h2></div></div><p class="muted small" style="margin:0">${esc(line)}</p><button type="button" class="ghost" data-club="open">Open Community</button>`;
}
const hosted = h => (h?.clubs || []).filter(c => c.club.kind === 'hosted'), groups = h => (h?.clubs || []).filter(c => c.club.kind === 'group');
const featured = h => hosted(h).flatMap(c => c.responses || []).filter(r => r.kind !== 'challenge')[0] || null;
const challengeOf = h => hosted(h).flatMap(c => (c.responses || []).filter(r => r.kind === 'challenge').map(r => ({ r, club: c })))[0] || null;
const find = id => (home?.clubs || []).flatMap(c => (c.responses || []).map(r => ({ r, club: c }))).find(x => x.r.id === id) || null;

/* ---------- the sheet ---------- */
async function load() {
  if (uid() !== lastUid) { lastUid = uid(); home = null; viewed.clear(); FU.clear(); }
  if (!api || !uid()) { home = null; return; }
  const mine = ++seq;
  try { const h = await run(api.home()); if (mine === seq) home = h; } catch (e) { if (!e?.stale) { home = home || null; view.err = say(e); } }
  const g = groups(home)[0];
  if (on('clubFriends') && g) { try { await FU.load(X, api, run, g.club.id); } catch { /* the group still shows, and says its friends could not load */ } }
  try { await ACC.settle(accX()); } catch { /* a use still to settle waits for the next open */ }
  paintCard();
}
const accX = () => ({ S: () => X.S, facts, api, persist: () => X.persist() });
export async function openClub(to = 'home') {
  view = { name: to }; draw('<h2 class="display h2">Community</h2><p class="muted small" role="status">Loading…</p>');
  await load(); if (view.name === to) draw();
}
function draw(html) {
  X.openSheet(`<div id="clubSheet" class="stack">${html ?? render()}</div>`);
  const body = document.getElementById('rsheetBody'); if (body) body.onclick = click;
  if (on('clubFriends')) FU.wire(friendsX());
}
const back = (label = 'Community') => `<button type="button" class="linkbtn" data-club="go:home">‹ ${label}</button>`;
function render() {
  const err = view.err ? `<p class="err small" role="alert">${esc(view.err)}</p>` : ''; view.err = '';
  if (!uid()) return `<h2 class="display h2">Community</h2><p class="muted small">${esc(SAY.signin)}</p><button type="button" class="ghost" data-club="personal">Short on time? Use my own option</button>`;
  if (view.name === 'option') return err + optionHTML();
  if (view.name === 'challenge') return err + challengeHTML();
  if (view.name === 'group') return err + groupHTML();
  if (view.name === 'share') return err + backGroup() + FU.shareHTML();
  if (view.name === 'report') return err + backGroup() + FU.reportHTML();
  if (view.name === 'moment') return err + backGroup() + FU.newHTML(X);
  if (view.name === 'more') return err + moreHTML();
  return err + homeHTML();
}
const backGroup = () => '<button type="button" class="linkbtn" data-club="go:group">‹ Friends</button>';
const friendsX = () => ({ X, api, run, view: view.name, club: groups(home)[0]?.club.id, draw: () => draw(), error: m => { view.err = m; draw(); },
  go: (name, redraw = true) => { view = { name }; if (redraw) draw(); }, call });
function responseHTML(r) {
  const t = C.TEMPLATES[r.template], o = C.usable(r) ? C.option(X.S, facts(), r) : { kind: 'words' };
  if (!viewed.has(r.id)) { viewed.add(r.id); api.measure(r.id, 'viewed').catch(() => {}); } // stored only for members who chose to be counted
  const elsewhere = !!r.used && !C.peek(X.S).ops[r.id]; // the server says this member used it, and not on this phone
  const btn = elsewhere ? '<p class="muted small" style="margin:0">You have already used this on another device.</p>' : o.kind === 'used' ? `<p class="muted small" style="margin:0">${esc(o.text)}</p>` : t?.button && o.kind !== 'words' ? `<button type="button" class="cta" data-club="see:${esc(r.id)}">${esc(t.button)}</button>` : o.update ? '<p class="muted small" style="margin:0">Update the app to use this one.</p>' : '';
  return `<div class="card stack" data-response="${esc(r.id)}"><span class="eyebrow">QK coach response · ${esc(r.author)}, ${esc(r.author_role)}</span><b>${esc(r.title)}</b><p class="small" style="margin:0">${esc(r.body)}</p>
    <p class="muted small" style="margin:0">Published ${esc(day(r.publish_at))}${r.expires_at ? ` · until ${esc(day(r.expires_at))}` : ''}${r.version > 1 ? ` · corrected (version ${r.version})` : ''}</p>${btn}</div>`;
}
function homeHTML() {
  const h = home, head = '<h2 class="display h2">Community</h2>';
  if (!h) return `${head}<p class="muted small">Could not load your club just now. Your plan and everything else work as before.</p><button type="button" class="ghost" data-club="reload">Try again</button>`;
  const club = hosted(h)[0], r = featured(h), ch = on('clubChallenge') ? challengeOf(h) : null, g = groups(h)[0];
  let out = head;
  if (!h.clubs.length) out += `<p class="small">You are not in a club. Nothing here is needed to use the app.</p>${h.adult ? joinHTML() : `<p class="muted small">${esc(SAY.adult)}</p>`}`;
  if (club) {
    out += `<p class="muted small" style="margin:0">${esc(club.club.name)}</p>`;
    out += on('clubResponses') ? (r ? responseHTML(r) : '<p class="small">Nothing from your coach this week. On a busy day, "Short on time?" on Training gives you your own shorter session.</p><button type="button" class="ghost" data-club="personal">Short on time?</button>') : '';
    if (on('clubResponses') && club.poll) out += pollHTML(club.poll);
    if (ch) { const p = CH.progress(ch.r, ch.r.joined); out += `<div class="card stack"><span class="eyebrow">Challenge</span><b>${esc(ch.r.title)}</b><p class="muted small" style="margin:0">${esc(p?.line || '')}</p><button type="button" class="ghost" data-club="go:challenge">${ch.r.joined ? 'My days' : 'See my commitment'}</button></div>`; }
  }
  const wins = (g || club)?.wins || [];
  if (on('clubChallenge') && wins[0]) out += `<p class="small" style="margin:0">${esc(wins[0].name)} showed up ${wins[0].day === OPP.todayKey() ? 'today' : esc(day(wins[0].day))}.</p>`;
  if (h.clubs.length || h.adult) out += `<div class="btn-row" style="flex-wrap:wrap">${(on('clubChallenge') || on('clubFriends')) && h.adult ? '<button type="button" class="ghost" data-club="go:group">Train with friends</button>' : ''}<button type="button" class="ghost" data-club="go:more">More</button></div>`;
  return out;
}
const joinHTML = () => `<label class="field">Code from your coach or a friend<input id="clubCode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" inputmode="text"></label><button type="button" class="cta" data-club="join">Join</button>
  <p class="muted small" style="margin:0">Joining shows you your coach's responses. It does not share your plan, your records or your place on the leaderboard with anyone.</p>`;
function pollHTML(p) {
  return `<div class="card stack"><span class="eyebrow">This week's question · optional</span><b>${esc(C.QUESTIONS[p.question] || '')}</b>
    <div class="ob-pick" role="group" aria-label="Your answer">${C.POLL_CHOICES.map(c => `<button type="button" data-club="vote:${p.id}:${c.id}" aria-pressed="${p.my_choice === c.id}"${p.my_choice === c.id ? ' class="on"' : ''}>${esc(c.label)}</button>`).join('')}</div>
    <p class="muted small" style="margin:0">Your answer is private and never changes your plan. Your coach sees totals only, after ${esc(day(p.closes_at))}, and only if enough people answer.${p.my_choice ? ' <button type="button" class="linkbtn" data-club="vote:' + p.id + ':">Take my answer back</button>' : ''}</p></div>`;
}

/* ---------- "See my option": a private preview, never an edit ---------- */
function optionHTML() {
  const x = find(view.id); if (!x) return `${back()}<p class="small">${esc(SAY['not-live'])}</p>`;
  const r = x.r, f = facts(), o = C.usable(r) ? C.option(X.S, f, r, view.minutes ?? null) : { kind: 'words' };
  const list = (title, xs) => (xs?.length ? `<div><span class="eyebrow">${title}</span><ul class="small" style="margin:4px 0 0;padding-inline-start:18px">${xs.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : '');
  const routes = (o.routes || []).map(t => `<button type="button" class="ghost" data-club="route:${t.go}">${esc(t.label)}</button>`).join('');
  const keep = '<button type="button" class="ghost" data-club="keep">Keep my plan</button>';
  let body;
  if (o.kind === 'preview') {
    const chips = o.what === 'time' ? `<div class="btn-row" style="flex-wrap:wrap" role="group" aria-label="I have about"><span class="muted small">I have about</span><button type="button" class="ghost" data-club="mins:10">under ${o.choices?.[0] ?? 20}</button>${(o.choices || []).map(n => `<button type="button" class="ghost${n === o.minutes ? ' on' : ''}" aria-pressed="${n === o.minutes}" data-club="mins:${n}">${n} min</button>`).join('')}</div>` : '';
    body = `${list('What changes', o.changes)}${list('What stays', o.stays)}<p class="muted small" style="margin:0">${esc(day(Date.now()))} only. ${esc(o.why || '')}${o.note ? ' ' + esc(o.note) : ''} Worked out by the app from your own plan. Only you see this.</p>${chips}
      <button type="button" class="cta" data-club="accept"${busy ? ' disabled' : ''}>Use this today</button>${keep}`;
  } else if (o.kind === 'routes') body = `<p class="small">${esc(o.text)}</p>${routes}${keep}`;
  else if (o.kind === 'move-or-rest') body = `<p class="small">${esc(o.text)}</p>${list('What stays', o.stays)}${routes}<div class="btn-row" style="flex-wrap:wrap" role="group" aria-label="I have about">${(o.choices || []).map(n => `<button type="button" class="ghost" data-club="mins:${n}">${n} min</button>`).join('')}</div>${keep}`;
  else if (o.kind === 'coach') body = `<p class="small">${esc(o.text)}</p>${routes}${keep}`;
  else body = `<p class="small">${esc(o.text || 'There is nothing to do for this one.')}</p>${list('What stays', o.stays)}<button type="button" class="ghost" data-club="go:home">Done</button>`;
  return `${back()}<span class="eyebrow">My option · private</span><h2 class="display h2">${esc(r.title)}</h2>${body}`;
}
async function accept() {
  const x = find(view.id); if (!x || busy) return;
  busy = true; draw();
  const r = await ACC.accept(accX(), x.r, { minutes: view.minutes ?? null }).catch(() => ({ ok: false, reason: 'unknown' }));
  busy = false; X.persist(); X.refresh?.();
  if (r.ok) { X.closeSheet(); X.toast(r.already ? 'Already used. Nothing more was changed.' : 'Done for today. Your usual plan stays as it is. Undo is on Home.'); load(); return; }
  view.err = r.reason === 'offline' ? say({ offline: true }) : r.reason === 'used' ? 'You have already used this on another device. Nothing was changed here.' : r.reason === 'stale' || r.reason === 'account' ? 'Something changed since you opened this, so nothing was applied. Have another look.' : r.option?.text || SAY[r.reason] || SAY.unknown;
  if (view.name === 'option') draw();
}

/* ---------- the challenge ---------- */
function challengeHTML() {
  const x = challengeOf(home); if (!x) return `${back()}<p class="small">There is no challenge running.</p>`;
  const r = x.r, j = r.joined, c = CH.commitment(X.S, facts()), today = OPP.todayKey(), p = CH.progress(r, j);
  const lines = c.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join(''), stays = `<p class="muted small" style="margin:0">What stays: ${esc(c.stays.join('; '))}.</p>`;
  if (!j) return `${back()}<span class="eyebrow">Challenge · ${esc(day(r.starts_on))} to ${esc(day(r.ends_on))}</span><h2 class="display h2">${esc(r.title)}</h2><p class="small">${esc(r.body)}</p>${lines}${stays}
    ${(c.routes || []).map(t => `<button type="button" class="ghost" data-club="route:${t.go}">${esc(t.label)}</button>`).join('')}
    <button type="button" class="cta" data-club="chjoin">Join privately</button><p class="muted small" style="margin:0">Private: nobody sees that you joined or which days you count. You can leave quietly at any time.</p><button type="button" class="ghost" data-club="go:home">Not now</button>`;
  const d = CH.dayClaim(X.S, today, { startsOn: r.starts_on, endsOn: r.ends_on, joinedOn: j.joined_on }), has = (j.days || []).some(k => k.day === today);
  const act = j.paused ? '<button type="button" class="cta" data-club="chset:resume">Resume</button>' : has ? '<p class="small" style="margin:0">Today is counted. <button type="button" class="linkbtn" data-club="unclaim">That was a mistake</button></p>'
    : d.ok && d.basis === 'local-check' ? '<button type="button" class="cta" data-club="claim:local-check">Count today</button>' : d.ok ? '<button type="button" class="ghost" data-club="claim:self-report-rest">I followed my rest plan</button><p class="muted small" style="margin:0">Kept as your own report.</p>'
      : d.neutral ? '<p class="small" style="margin:0">Nothing is asked of you today.</p>' : `<p class="muted small" style="margin:0">${esc(CH.WHY_NOT[d.reason] || '')}</p>`;
  return `${back()}<span class="eyebrow">Challenge</span><h2 class="display h2">${esc(r.title)}</h2><p class="small" style="margin:0"><b>${esc(p.line)}</b></p>${lines}${act}
    <details><summary class="small">Pause or leave</summary><div class="stack" style="margin-top:8px">${j.paused ? '' : '<button type="button" class="ghost" data-club="chset:pause">Pause</button>'}<button type="button" class="ghost" data-club="chset:leave">Leave quietly</button><button type="button" class="ghost" data-club="chset:forget">Leave and remove my days</button></div></details>`;
}

/* ---------- friends: company, never coaching ---------- */
function groupHTML() {
  const g = groups(home)[0], today = OPP.todayKey();
  if (!g) return `${back()}<h2 class="display h2">Train with friends</h2><p class="small">A private group of two to five adults you invite yourself. ${on('clubFriends') ? 'You choose what each person sees. Everything starts off.' : 'It is for starting together, a shared "showed up today" and a cheer. No advice, no messages, no totals.'}</p>
    <label class="field">Group name<input id="clubGroupName" maxlength="40" autocomplete="off"></label><button type="button" class="cta" data-club="gcreate">Make a group</button><p class="muted small" style="margin:0">Or join a friend's group with their code:</p>${joinHTML()}`;
  const others = g.people.filter(p => !p.me), me = g.member, name = me.show_name || '';
  const can = CH.dayClaim(X.S, today, {}), wp = view.win ? CH.winPreview(g, view.win) : null;
  const starts = (g.starts || []).map(s => `<div class="lr-row"><span class="small" style="flex:1">${s.mine ? 'You asked' : 'Asked you'}: ${esc(CH.startLabel(s.at_utc))} · ${s.state === 'accepted' ? 'accepted' : 'sent'}</span>${s.mine ? `<button type="button" class="linkbtn" data-club="sans:${s.id}:cancel">Cancel</button>` : s.state === 'sent' ? `<button type="button" class="ghost" data-club="sans:${s.id}:accept">Accept</button><button type="button" class="linkbtn" data-club="sans:${s.id}:decline">No thanks</button>` : ''}</div>`).join('');
  const wins = (g.wins || []).map(w => `<div class="lr-row"><span class="small" style="flex:1">${esc(w.name)} showed up ${w.day === today ? 'today' : esc(day(w.day))}${w.cheers ? ` · ${w.cheers} cheer${w.cheers === 1 ? '' : 's'}` : ''}</span>${w.mine ? `<button type="button" class="linkbtn" data-club="wrm:${w.id}">Remove</button>` : `<button type="button" class="ghost" aria-pressed="${w.cheered}" data-club="cheer:${w.id}:${w.cheered ? 1 : 0}">${w.cheered ? 'Cheered' : 'Cheer'}</button><button type="button" class="linkbtn" data-club="report:${g.club.id}:win:${w.id}">Report</button>`}</div>`).join('');
  return `${back()}<span class="eyebrow">Private group · ${g.people.length} of 5</span><h2 class="display h2">${esc(g.club.name)}</h2>
    ${on('clubFriends') ? FU.groupTop(X, actLabel) : ''}
    ${others.length && !on('clubChallenge') ? '' : others.length ? `<div class="stack" style="gap:6px">${others.map(p => `<div class="lr-row"><span class="small" style="flex:1">${esc(p.name)}</span><button type="button" class="ghost" data-club="start:${g.club.id}:${p.id}:0">Start now</button><button type="button" class="ghost" data-club="start:${g.club.id}:${p.id}:30">In 30 min</button><button type="button" class="linkbtn" data-club="block:${p.id}">Block</button></div>`).join('')}</div>
      <p class="muted small" style="margin:0">"Start together" sends one time and nothing else. It starts nothing on either phone. You can always start alone.</p>` : '<p class="small">Nobody else is here yet.</p>'}
    ${starts}${view.code ? `<p class="small" role="status">Code: <b style="letter-spacing:.08em">${esc(view.code)}</b>. Used once, lasts three days. Give it to one adult you know.</p>` : g.people.length < 5 ? `<button type="button" class="ghost" data-club="invite:${g.club.id}">Invite one person</button>` : ''}
    ${wp ? `<div class="card stack"><span class="eyebrow">Before you share</span><b>${esc(wp.text)}</b>${wp.lines.map(l => `<p class="muted small" style="margin:0">${esc(l)}</p>`).join('')}<button type="button" class="cta" data-club="winsend:${g.club.id}">Share</button><button type="button" class="ghost" data-club="wincancel">Do not share</button></div>`
      : on('clubChallenge') && can.ok && can.basis === 'local-check' && !(g.wins || []).some(w => w.mine && w.day === today) ? `<label class="field">Name to show<input id="clubWinName" maxlength="24" value="${esc(name)}" autocomplete="off"></label><button type="button" class="ghost" data-club="winpreview">Share "I showed up today"…</button>` : ''}
    ${wins}<details><summary class="small">Mute or leave</summary><div class="stack" style="margin-top:8px"><button type="button" class="ghost" data-club="mute:${g.club.id}:${me.muted ? 0 : 1}">${me.muted ? 'Unmute this group' : 'Mute this group'}</button><button type="button" class="ghost" data-club="leave:${g.club.id}">Leave this group</button></div></details>`;
}
function moreHTML() {
  const cs = home?.clubs || [], club = hosted(home)[0], rest = club ? (club.responses || []).filter(r => r.kind !== 'challenge').slice(1) : [];
  return `${back()}<h2 class="display h2">More</h2>${rest.map(responseHTML).join('')}
    ${club ? `<label class="check small"><input type="checkbox" data-clubperm="measure:${club.club.id}" ${club.member.measure_ok ? 'checked' : ''}> Count my taps in my coach's totals</label><p class="muted small" style="margin:0">Off unless you turn it on. On: whether you opened, used, started and finished a response is added to a total your coach sees only for 10 people or more. Never your name, plan or reasons. Turning it off removes what was counted and not yet released.</p>
      <label class="check small"><input type="checkbox" data-clubperm="mute:${club.club.id}" ${club.member.muted ? 'checked' : ''}> Mute shared wins from this club</label>` : ''}
    ${cs.length ? '' : (home?.adult ? joinHTML() : '')}
    <details${X.leaving ? ' open' : ''}><summary class="small">Leave, export or delete</summary><div class="stack" style="margin-top:8px">${cs.map(c => `<button type="button" class="ghost" data-club="leave:${c.club.id}">Leave ${esc(c.club.name)}</button>`).join('')}
      <button type="button" class="ghost" data-club="export">Export my community data</button><button type="button" class="ghost" data-club="delete">Delete my community data</button>
      <p class="muted small" style="margin:0">Leaving and deleting always work, even when Community is switched off. Deleting removes your answers, counted days, shared wins, shared numbers, photos, comments and memberships from the server. Totals already released to a coach do not change. Your training records are not touched.</p></div></details>`;
}

/* ---------- taps ---------- */
async function call(p, okMsg, then) { try { const v = await run(p); if (okMsg) X.toast(okMsg); then?.(); await load(); draw(); return v; } catch (e) { if (!e?.stale) { view.err = say(e); draw(); } return null; } }
async function click(e) {
  const perm = e.target.closest('[data-clubperm]');
  if (perm) { const [k, id] = perm.dataset.clubperm.split(':'); return void call(api.perms(id, k === 'measure' ? { measure: perm.checked } : { mute: perm.checked })); }
  const b = e.target.closest('[data-club]'); if (!b) return;
  const [act, a, b2, c] = b.dataset.club.split(':');
  if (on('clubFriends') && FU.tap(friendsX(), act, a, b2)) return;
  if (act === 'go') { view = { name: a }; return draw(); }
  if (act === 'reload') return void openClub();
  if (act === 'see') { view = { name: 'option', id: a, minutes: null }; return draw(); }
  if (act === 'mins') { view.minutes = +a; return draw(); }
  if (act === 'keep') { view = { name: 'home' }; draw(); return X.toast('Kept as planned.'); } // nothing reserved, nothing written
  if (act === 'accept') return void accept();
  if (act === 'personal') { X.closeSheet(); return X.openTimeToday?.(); }
  if (act === 'route') { X.closeSheet(); if (a === 'changed') return X.openChanged?.(); if (a === 'todayChange') return X.todayChange?.(); if (a === 'coach') return X.coach?.(); if (a === 'meal') return X.go('food'); return X.go(a); }
  if (act === 'join') { const code = (document.getElementById('clubCode')?.value || '').trim(); if (!code) return; return void call(api.join(code), 'You have joined.'); }
  if (act === 'vote') return void call(api.vote(a, b2 || null), b2 ? 'Saved. Your answer is private.' : 'Your answer was taken back.');
  if (act === 'chjoin') { const x = challengeOf(home); return void call(api.challengeJoin(x.r.id, true), 'You have joined, privately.'); }
  if (act === 'chset') { const x = challengeOf(home); if (a === 'forget' && !confirm('Leave and remove the days you counted?')) return; return void call(api.challengeSet(x.r.id, a)); }
  if (act === 'claim') { const x = challengeOf(home), d = CH.dayClaim(X.S, OPP.todayKey(), { startsOn: x.r.starts_on, endsOn: x.r.ends_on, joinedOn: x.r.joined?.joined_on }); if (!d.ok || d.basis !== a) return draw(); return void call(api.claim(x.r.id, OPP.todayKey(), a), 'Today is counted.'); }
  if (act === 'unclaim') { const x = challengeOf(home); return void call(api.claimRevoke(x.r.id, OPP.todayKey()), 'Taken back.'); }
  if (act === 'gcreate') { const n = (document.getElementById('clubGroupName')?.value || '').trim(); if (!n) return; return void call(api.groupCreate(n), 'Group made.'); }
  if (act === 'invite') { try { view.code = await run(api.invite(a)); } catch (er) { view.err = say(er); } return draw(); }
  if (act === 'start') return void call(api.start(a, b2, new Date(Date.now() + (+c || 0) * 6e4 + 6e4).toISOString()), 'Sent. You can start alone whenever you like.');
  if (act === 'sans') return void call(api.startAnswer(a, b2), b2 === 'accept' ? 'Accepted. Start when you are ready; nothing starts by itself.' : '');
  if (act === 'winpreview') { view.win = (document.getElementById('clubWinName')?.value || '').trim() || 'Teammate'; return draw(); }
  if (act === 'wincancel') { view.win = null; return draw(); }
  if (act === 'winsend') { const n = view.win; view.win = null; return void call(api.winShare(a, OPP.todayKey(), n), 'Shared with your group.'); }
  if (act === 'wrm') return void call(api.winRemove(a), 'Removed.');
  if (act === 'cheer') return void call(api.cheer(a, b2 === '1'));
  if (act === 'report') return void call(api.report(a, b2, c, 'unkind'), 'Reported. A moderator will look at that item only.');
  if (act === 'block') { if (!confirm('Block this person? You will not see each other here.')) return; return void call(api.block(a, true), 'Blocked.'); }
  if (act === 'mute') return void call(api.perms(a, { mute: b2 === '1' }));
  if (act === 'leave') { if (!confirm('Leave? What you shared there is removed.')) return; view = { name: 'home' }; return void call(api.leave(a), 'You have left.'); }
  if (act === 'export') { try { const d = await run(api.exportMine()); if (on('clubFriends') || C.peek(X.S).friends) d.friends = await run(api.exportFriends()); const u = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' })); const l = document.createElement('a'); l.href = u; l.download = 'my-community-data.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1e4); } catch (er) { view.err = say(er); draw(); } return; }
  if (act === 'delete') { if (!confirm('Delete your community data from the server? This cannot be undone. Your training records stay.')) return; view = { name: 'home' }; if (X.S.club) { delete X.S.club.ops; delete X.S.club.sharing; delete X.S.club.friends; X.persist(); } FU.clear(); return void call(api.deleteMine(), 'Your community data was deleted.'); }
}

/* ---------- A2 · "Test this plan" inside the existing plan details ---------- */
function mountPlanTest() {
  const host = $('#planCard'), have = $('#clubPlanTest');
  if (!on('planTest')) return void have?.remove();
  if (have || !host) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn'; b.id = 'clubPlanTest'; b.textContent = 'Test this plan against my recent weeks';
  (host.querySelector('.plan-line')?.parentElement || host).append(b);
  b.addEventListener('click', () => { view = { name: 'plantest' }; drawPlanTest(); });
}
function planTestResult() {
  const S = X.S, now = Date.now(), f = facts(), locked = !!f?.brain?.locked;
  const first = PT.run(S, { now, moves: [], locked }), from = first.a?.mainDay;
  let moves = [];
  if (from != null) { const p = BRK.proposal(S, 'move', { scope: 'forward', now, day: from }); if (p.kind === 'change') moves = [{ from, to: p.to }]; } // only a move the existing plan editor allows
  return moves.length ? PT.run(S, { now, moves, locked }) : first;
}
function drawPlanTest() {
  const S = X.S, r = planTestResult(), w = S.club?.windows || {}, act = r.a ? PT.actual(S, PT.recentWeeks(Date.now()).slice(-(r.weeks || 1)), Date.now()) : null;
  const opt = (v, t) => `<option value="${v}">${t}</option>`, days = NAMES.map((n, i) => opt(i, n)).join('');
  const row = (kind, x, i) => `<div class="lr-row"><span class="small" style="flex:1">${esc(NAMES[x.wd])} ${esc(x.from)} to ${esc(x.to)}${x.label ? ' · ' + esc(x.label) : ''} <span class="muted">(said today)</span></span><button type="button" class="linkbtn" data-pt="rm:${kind}:${i}">Remove</button></div>`;
  X.openSheet(`<div id="clubSheet" class="stack"><span class="eyebrow">Private · nothing changes</span><h2 class="display h2">Would this plan have fitted?</h2>
    ${r.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}${act && r.mode === 'history' ? `<p class="muted small" style="margin:0">${esc(act.line)}</p>` : ''}
    ${r.canApply ? `<button type="button" class="cta" data-pt="review">Review moving ${esc(NAMES[r.alt.from])} to ${esc(NAMES[r.alt.to])}</button><p class="muted small" style="margin:0">Opens the usual before-and-after on Training. Nothing changes until you accept there.</p>` : r.locked && r.alt ? '<p class="small" style="margin:0">Your coach set this plan, so it can only be changed with them.</p><button type="button" class="ghost" data-pt="coach">Ask my coach to look at it</button>' : ''}
    <details><summary class="small">What was checked</summary><p class="muted small" style="margin:6px 0 0">Checked: ${esc(r.checked.join('; ') || 'nothing yet')}.</p><p class="muted small" style="margin:0">Not checked: ${esc(r.notChecked.join('; '))}.</p>
      <p class="muted small" style="margin:0">A session with no record is "no information", never "no time". This looks at time only. It says nothing about results.</p></details>
    <details ${(w.free || []).length || (w.busy || []).length ? 'open' : ''}><summary class="small">Times I am free or protect</summary><div class="stack" style="margin-top:8px">${(w.free || []).map((x, i) => row('free', x, i)).join('')}${(w.busy || []).map((x, i) => row('busy', x, i)).join('')}
      <div class="btn-row" style="flex-wrap:wrap"><select id="ptKind" aria-label="Kind">${opt('free', 'Usually free')}${opt('Work', 'Protected: work')}${opt('Family', 'Protected: family')}${opt('Dinner', 'Protected: dinner')}${opt('Sleep', 'Protected: sleep')}</select><select id="ptDay" aria-label="Day">${days}</select>
        <input id="ptFrom" type="time" value="18:00" aria-label="From"><input id="ptTo" type="time" value="20:00" aria-label="To"><button type="button" class="ghost" data-pt="add">Add</button></div>
      <p class="muted small" style="margin:0">Kept on this phone only. Your calendar and location are never read.</p></div></details>
    <button type="button" class="ghost" data-pt="close">Close</button></div>`);
  document.getElementById('rsheetBody').onclick = e => {
    const b = e.target.closest('[data-pt]'); if (!b) return; const [a, k, i] = b.dataset.pt.split(':');
    if (a === 'close') return X.closeSheet();
    if (a === 'coach') { X.closeSheet(); return X.coach?.(); }
    if (a === 'review') { const p = BRK.proposal(S, 'move', { scope: 'forward', now: Date.now(), day: r.alt.from }); if (p.kind !== 'change') return X.toast('That move is no longer available.'); BRK.review(S, p, Date.now()); X.persist(); X.closeSheet(); return X.forward?.(); }
    const c = C.state(S); c.windows ||= {}; // an explicit choice by the member: the only write this sheet makes
    if (a === 'add') { const kind = $('#ptKind').value, x = { wd: +$('#ptDay').value, from: $('#ptFrom').value, to: $('#ptTo').value }; if (!x.from || !x.to) return; if (kind === 'free') (c.windows.free ||= []).push(x); else (c.windows.busy ||= []).push({ ...x, label: kind.toLowerCase() }); }
    if (a === 'rm') c.windows[k]?.splice(+i, 1);
    X.persist(); drawPlanTest();
  };
}

/* ---------- A3 · one item inside the existing weekly review ---------- */
let watching = null;
function mountReview() {
  if (!on('changeReview')) { $('#clubReview')?.remove(); watching?.disconnect(); watching = null; return; }
  const card = $('#learnCard'); if (!card) return;
  if (!watching) { watching = new MutationObserver(() => { if (!$('#clubReview')) paintReview(); }); watching.observe(card, { childList: true, subtree: true }); }
  paintReview();
}
function paintReview() {
  const at = $('#weekReview'); if (!at || $('#clubReview')) return;
  const S = X.S, r = CR.due(S); if (!r) return;
  const res = CR.result(S, r), box = document.createElement('div'); box.id = 'clubReview'; box.className = 'stack'; box.style.gap = '6px';
  const offers = { another: '<button type="button" class="ghost" data-cr="another">Try another time</button>', coach: '<button type="button" class="ghost" data-cr="coach">Ask my coach</button>' };
  box.innerHTML = `<span class="eyebrow">How did this change work?</span>${res.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}
    ${res.state === 'early' || res.state === 'gone' ? '' : `<div class="btn-row" style="flex-wrap:wrap" role="group" aria-label="How was it?">${CR.ANSWERS.map(a => `<button type="button" class="ghost" data-cr="ans:${a.id}">${esc(a.label)}</button>`).join('')}</div>${(res.offers || []).map(o => offers[o] || '').join('')}`}`;
  at.after(box);
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-cr]'); if (!b) return; const [a, v] = b.dataset.cr.split(':');
    if (a === 'another') return X.openChanged?.();
    if (a === 'coach') return X.coach?.();
    const send = CR.answer(S, r, v); X.persist(); box.remove(); X.toast('Thanks. Kept on this phone.');
    if (send && api && uid()) api.measure(send.response, 'feedback', send.value).catch(() => {}); // counted only if the member chose to be counted
  });
}
