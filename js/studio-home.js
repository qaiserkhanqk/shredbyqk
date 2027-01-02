// QK Studio: Home, Nutrition, Train and their sub-screens (Workout, Hybrid, Progress, Report, Board), 20 Dec 2026,
// QK Wellness Lab brief §04-§06. Loaded with import() by js/app.js ONLY when the Studio gate is open; the classic app
// never requests this file or css/studio-home.css.
//
// How it works: one Studio block at the top of each screen, drawn from the person's stored records (decisions in
// js/studio-home-model.js). The classic screen stays underneath with its ids and handlers; every Studio button calls the
// classic one (the same router, consent, owner guard, safety flows, undo and duplicate guards), so there is no second
// engine. A data change repaints the block (app.js persist → studioRepaint), so a correction or a deletion recalculates
// every figure. No image, video or 3D loads here: the technique clip loads only when the person asks for it.
import * as M from './studio-home-model.js';
import * as OPP from './opportunity.js';
import * as DIN from './daily-inputs.js';
import * as NOCAL from './nocal.js';
import { visibleTests, liveFitAge } from './fitnessage.js';
import { dayWins, toCelebrate, remember } from './wins.js';
import { rehabOn, rehabClosed } from './evidence.js';
import { dayTotals } from './nutrition.js';
import { dayFigures, foodLeftToday, suppGate } from './food.js';
import { videoFor, VIDEO_CREDIT } from './exvideos.js';
import { boardCard } from './homeboard.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shown = el => !!el && !el.hidden && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none';
const keyOf = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
let A = null, sel = null, selFor = null, listOpen = false, clipFor = null, lastLog = 0;
// One tap, one set: the Studio button moves to the next set as soon as one is saved, so a second tap within this window
// is taken as the same tap, never a second set (appendix: a resubmitted set cannot count twice). 800 ms is [J].
const LOG_GUARD_MS = 800;

/** Draw the Studio block for one screen. Never throws: the classic screen below stays usable whatever happens. */
export function paint(id, api) {
  A = api;
  if (document.documentElement.getAttribute('data-qk-theme') !== 'studio') return;
  css();
  try { ({ today: home, food, train, workout, hybrid: sub, progress: sub, report: sub, board: sub })[id]?.(id); }
  catch (e) { console.warn('studio ' + id, e); }
}

function css() {
  if (document.getElementById('stHomeCss')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.id = 'stHomeCss'; l.href = 'css/studio-home.css'; document.head.appendChild(l);
}
/** The Studio block of a screen, created once, right under the daily name (Home) or the screen's heading. */
function block(id, after) {
  let el = document.getElementById(`st-${id}`); if (el) return el;
  const sec = document.getElementById(id); if (!sec) return null;
  el = document.createElement('section'); el.id = `st-${id}`; el.className = 'st-block st-page'; el.setAttribute('aria-label', 'Summary');
  const anchor = (after && sec.querySelector(after)) || sec.querySelector(':scope > .page-head') || sec.querySelector(':scope > .back');
  if (anchor) anchor.after(el); else sec.prepend(el);
  return el;
}
const S = () => A.S();
const today = () => keyOf(Date.now());

/* ---------- Week strip (Home and Train) ---------- */
function weekCells(selected) {
  const s = S(), t = today(), cells = M.weekStrip({ today: t, hasPlan: !!(s.plan?.days?.length || s.program), selected,
    rows: Object.fromEntries((() => { const mon = M.weekStrip({ today: t })[0].key; try { return OPP.range(s, mon, OPP.keyAdd(mon, 6), Date.now()).map(r => [r.key, r]); } catch { return []; } })()),
    trained: sessionsByDay(s) });
  return cells;
}
function sessionsByDay(s) {
  // Workouts (finished sessions) per day; sets alone count as one session that day. Demo data never counts.
  const out = {}, w = (s.workouts || []).filter(x => !x.demo && x.at);
  for (const x of w) { const k = keyOf(x.at); out[k] = (out[k] || 0) + 1; }
  for (const x of (s.sessions || []).filter(x => !x.demo && x.at)) { const k = keyOf(x.at); if (!out[k]) out[k] = 1; }
  return out;
}
function stripHtml(cells) {
  return `<div class="st-week" role="group" aria-label="This week, Monday to Sunday">${cells.map(c => `<button type="button" class="st-day" data-st-day="${c.key}" data-state="${c.state}" aria-pressed="${c.selected}"${c.today ? ' aria-current="date"' : ''} aria-label="${esc(c.label)}">
    <span aria-hidden="true">${c.weekday}</span><b aria-hidden="true">${c.day}</b><i aria-hidden="true"></i></button>`).join('')}</div>`;
}

/* ---------- Home (§04) ---------- */
// 1 Jan 2027 (QK): training lives in Training only, so Home shows no workout. What must come first still does: a hold, a
// session that was stopped, a pain question, rehab, a workout in progress and quick-start's own choice.
const simple = () => document.documentElement.dataset.homesimple === '1';
const mustShow = (act, kind) => act.tier !== 'next' && act.tier !== 'none' || ['hold', 'pain-check', 'continue'].includes(kind) || /^rehab/.test(kind) || act.eyebrow === 'Session stopped' || !!$('#qkToday') && !$('#qkToday').hidden;
function home() {
  const el = block('today', '#faithCard'); if (!el) return;
  const s = S(), now = new Date(), part = now.getHours() < 12 ? 'Morning' : now.getHours() < 18 ? 'Afternoon' : 'Evening';
  const prayer = $('#prayerLine'), prayerText = shown(prayer) ? prayer.textContent : '';
  const act = primary(s);
  const win = winNow(s), kind = A.step()?.kind || '', bare = simple() && !mustShow(act, kind), held = act.tier === 'safety' || kind === 'hold';
  const st = simple() && !held ? safe(() => A.standings(), null) : null; // no competition on a day that is held
  // 27 Dec 2026 (QK: "way too crowded"): how you feel is answered here, in one tap. A hold, a pain question, a workout in
  // progress or rehab comes first, and then the question waits in the check-in card below, as before.
  const ask = !bare && act.tier === 'next' && !['hold', 'pain-check', 'continue'].includes(kind) && !!safe(() => A.feelOpen(), false);
  const offer = $('#readyOffer'), offerOn = !bare && kind !== 'hold' && act.tier === 'next' && !!offer && !offer.hidden, isAsk = ask && $('#tcBtn') && !$('#tcBtn').hidden && $('#tcBtn').textContent.trim() === 'Answer';
  const page = $('#today'); page.toggleAttribute('data-feel-top', ask); page.toggleAttribute('data-offer-top', offerOn);
  // The eyebrow goes when the line or the button already says it.
  const said = `${act.title} ${act.label}`.toLowerCase(), brow = act.tier !== 'next' || !(said.includes(String(act.eyebrow).toLowerCase()) || kind !== 'hold' && /^(today|rest day|this morning)$/i.test(act.eyebrow)) ? act.eyebrow : '';
  const change = $('#tcChange'), changeOn = change && (shown(change) || (act.tier === 'next' && change.textContent));
  const twin = $('#twinHome'), kept = !!twin && el.contains(twin); if (kept) el.after(twin); // the twin stands under the name (js/app.js paintTwinHome); redrawing this block must not throw it away
  el.innerHTML = `
    <header class="st-home-hero"><span class="st-eyebrow">${esc(now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
      <h1 class="st-title">${esc(part)}${s.profile?.name ? `, ${esc(s.profile.name)}` : ''}.</h1>${prayerText ? `<p class="st-sub">${esc(prayerText)}</p>` : ''}</header>
    ${bare ? '' : `<div class="st-card st-primary" data-tier="${act.tier}">
      ${isAsk ? '' : `${brow ? `<span class="st-eyebrow">${esc(brow)}</span>` : ''}<p class="st-primary-line">${esc(act.title)}</p>
      ${act.label ? `<button type="button" class="st-cta" data-st-act="${act.act}">${esc(act.label)}</button>` : ''}`}
      ${ask ? `<div class="st-feel" role="group" aria-label="How do you feel today?"><span>How do you feel today?</span><div>${[['great', 'Great'], ['ok', 'OK'], ['rough', 'Rough']].map(([v, l]) => `<button type="button" class="st-ghost" data-st-feel="${v}">${l}</button>`).join('')}</div></div>` : ''}
      ${offerOn ? `<p class="st-sub">${esc($('#readyOfferText')?.textContent || '')}</p><button type="button" class="st-ghost" data-st-easier>${esc($('#readyEasier').hidden ? 'Undo' : $('#readyEasier').textContent)}</button>` : ''}
      ${changeOn ? `<button type="button" class="st-ghost st-quiet" data-st-change>${esc(change.textContent || 'Something changed?')}</button>` : ''}
    </div>`}
    ${win?.celebrate ? `<p class="st-win st-win-new" role="status"><span aria-hidden="true">✦</span> ${esc(win.title)}</p>` : ''}
    ${shown($('#homeReceipt [data-rc="undo"]')) ? '<button type="button" class="st-ghost st-quiet" data-st-undo>Undo the last thing logged</button>' : ''}`;
  if (kept || (twin && $('#today').dataset.restricted !== '1' && (innerHeight >= 700 || simple() && bare))) el.querySelector('.st-home-hero').after(twin); // a safety hold keeps the action first, and so do very short phones while there is an action
  drawBoard(twin, st);
  el.onclick = e => {
    const a = e.target.closest('[data-st-act]'); if (a) return doAct(a.dataset.stAct);
    const f = e.target.closest('[data-st-feel]'); if (f) return A.setFeel(f.dataset.stFeel);
    if (e.target.closest('[data-st-easier]')) return ($('#readyEasier').hidden ? $('#readyEasierUndo') : $('#readyEasier')).click();
    if (e.target.closest('[data-st-change]')) return $('#tcChange')?.click();
    if (e.target.closest('[data-st-undo]')) return $('#homeReceipt [data-rc="undo"]')?.click();
  };
}
/** The leaderboard, always right under the twin (QK, 1 Jan 2027: "digital twin is more personal, so this should be first"). Its own
 *  element, so wherever js/app.js paintTwinHome puts the twin, it follows. */
function drawBoard(twin, st) {
  if (!simple() || !twin) return;
  let hb = $('#homeBoard'); if (!hb) { hb = document.createElement('div'); hb.id = 'homeBoard'; hb.onclick = e => { const b = e.target.closest('[data-hb]'); if (b) A.openBoard(b.dataset.hb); }; }
  const html = st ? safe(() => boardCard(st, A.boardRows()), '') : '';
  if (hb._html !== html) { hb._html = html; hb.innerHTML = html; }
  hb.hidden = !html; if (twin.nextElementSibling !== hb) twin.after(hb);
}
function dayView(c) {
  const f = safe(() => dayFigures(c.key), null), cell = safe(() => A.stripCell(c.key), null);
  const bits = [cell?.split ? `${c.past ? 'Planned' : 'Session'}: ${cell.split}` : '', f?.steps != null ? `${Math.round(f.steps).toLocaleString('en-GB')} steps` : c.past ? 'No step data' : '',
    f?.kcal?.eaten != null && c.past ? `${Math.round(f.kcal.eaten).toLocaleString('en-GB')} kcal logged` : ''].filter(Boolean);
  return `<div class="st-card st-dayview" role="region" aria-label="${esc(c.long)} ${c.day}">
    <span class="st-eyebrow">${esc(c.long)} ${c.day}</span><p class="st-primary-line">${esc(c.word[0].toUpperCase() + c.word.slice(1))}${c.note ? ` · ${esc(c.note)}` : ''}</p>
    ${bits.length ? `<p class="st-note">${esc(bits.join(' · '))}</p>` : ''}
    <div class="st-btns"><button type="button" class="st-cta" data-st-today>Back to today</button><button type="button" class="st-ghost" data-st-train>Open in Train</button></div></div>`;
}
function primary(s) {
  const g = safe(() => A.gate(), null), step = A.step();
  const morning = (() => { const p = s.rehab?.active; return p?.checkins?.find?.(k => k.nextMorning == null && Date.now() - k.at > 8 * 3600e3 && Date.now() - k.at < 48 * 3600e3); })();
  const qk = $('#qkToday'), tc = $('#todayCard'), btn = classicButton();
  return M.primaryAction({ urgent: !!safe(() => A.urgent(), null), gate: g, inProgress: safe(() => A.wlOpen(), null),
    rehabDue: step?.kind === 'rehab',
    followUp: morning ? { title: 'Your rehab morning check-in is due: how does it feel today?', label: 'Open rehab', act: 'rehab' } : null,
    next: btn ? { eyebrow: shown(qk) ? $('.eyebrow', qk)?.textContent : $('#tcEyebrow')?.textContent, line: shown(qk) ? ($('b', qk)?.textContent || '') : (tc ? $('#tcLine')?.textContent : ''), label: btn.textContent.trim() } : null });
}
/** The classic Today card's one button (Start, Resume, Undo rest, Open Training...), whichever it armed. */
function classicButton() {
  const qk = $('#qkToday');
  if (qk && !qk.hidden) return qk.querySelector('button.cta, button');
  const tc = $('#todayCard'); if (!tc || tc.hidden) return null;
  return [$('#hwStart'), $('#tcBtn')].find(b => b && !b.hidden && b.textContent.trim()) || null;
}
function doAct(a) {
  if (a === 'help') return A.tab('help');
  if (a === 'health') return document.dispatchEvent(new CustomEvent('qk:health-profile'));
  if (a === 'rehab') return A.tab('rehab');
  if (a === 'resume') return A.resume();
  if (a === 'classic') return classicButton()?.click();
}
function commitmentsNow(s) {
  const t = today(), row = safe(() => OPP.range(s, t, t, Date.now())[0], null);
  const on = s.rehab?.active ? safe(() => rehabOn(s, t), null) : null, rehab = !s.rehab?.active || (on !== 'completed' && safe(() => rehabClosed(s, t), false)) ? null : { done: on === 'completed' }; // stopped and checked in: neither done nor still to do
  return M.commitments({ training: row ? { status: row.status, name: safe(() => A.todayName(), '') } : null, rehab });
}
function winNow(s) {
  const wins = safe(() => dayWins(s, { uid: s.ownerUid || 'local', exName: k => A.LIB[k]?.name || k }), []);
  const fresh = s.prefs?.celebrations === false || safe(() => A.urgent(), null) ? null : safe(() => toCelebrate(wins, s.winsSeen || []), null);
  const w = M.smallWin(wins, fresh);
  // Celebrated once: remembered as soon as it is on screen (the same list the classic card uses), so it never repeats.
  if (w?.celebrate && $('#today')?.classList.contains('on') && !document.hidden) { s.winsSeen = remember(s.winsSeen, [fresh.id], fresh.members || []); A.save(); }
  return w;
}

/* ---------- Nutrition (§05) ---------- */
// 26 Dec 2026 (QK: extremely simple): the page has one layout (day, log, food, trend), so Studio adds no block of its own.
// 22 Dec 2026 (design pass 2): the one-tap usual meals still sit straight under the logging card.
function food() { const bar = $('#foodAddBar'), quick = $('#foodQuick'); if (bar && quick && bar.nextElementSibling !== quick) bar.after(quick); }
/* ---------- Train (§06) ---------- */
// 27 Dec 2026 (QK: "way too crowded"): the week, then ONE card for today. The set card that sat here opened the same start
// sheet as the card below it (#nextCard), so it is gone: Start takes the same taps. Its two safety parts stay on this
// screen: why no weight goes up today, and "This hurts", in the pain line right under the card.
function train() {
  const el = block('train'); if (!el) return;
  const s = S(), card = trainCardNow(), n = card.kind === 'sets' ? nextSet(s) : null, nc = $('#nextCard');
  const done = n?.complete && (!nc || nc.hidden);
  el.innerHTML = `${stripHtml(weekCells(null))}
    ${card.kind !== 'sets' ? (saidBelow(card) ? '' : restCard(card)) : done ? '<p class="st-primary-line">Every planned set is logged.</p>' : ''}
    ${holdWhy(n) ? `<p class="st-note" data-st-hold>${holdLine(n)}</p>` : ''}`;
  drawChanged();
  el.onclick = e => {
    const d = e.target.closest('[data-st-day]'); if (d) return A.openTrainDay(d.dataset.stDay);
    const go = e.target.closest('[data-st-trainact]'); if (!go) return;
    const now = trainCardNow(); // asked again at the tap: a hold that arrived since the card was drawn redraws it and starts nothing
    if (!M.sameTrainCard(card, now)) { A.toast('Today has changed. Have a look at the card first.'); return train(); }
    return go.dataset.stTrainact === 'calm' ? A.calm() : go.dataset.stTrainact === 'bloods' ? A.go('bloods') : A.startTraining();
  };
  // 1 Jan 2027: before the workout has begun there is one button, "Something hurts?"; "This hurts" for the move comes back once it has.
  const begun = nc?.dataset.kind === 'continue', lead = $('#painLead'), hurts = !!n && !n.complete && !!n.id && (!simple() || begun), pb = $('#painLinkBtn');
  if (simple() && pb) pb.textContent = begun ? 'Pain or injury help' : 'Something hurts?';
  if (lead) { lead.innerHTML = hurts ? `<button type="button" class="linkbtn" data-st-hurt aria-label="This hurts: ${esc(n.name)}">This hurts</button>${simple() ? '' : ' ·'}` : simple() ? '' : 'Something hurts?'; lead.onclick = hurts ? e => { if (e.target.closest('[data-st-hurt]')) A.hurt(n.id); } : null; }
  // 22 Dec 2026 (design pass 2): on a rehab day the "rehab first" card (classic #nextCard) is shown above the week strip.
  const rehabFirst = !!nc && !nc.hidden && /^rehab/.test(nc.dataset.kind || '');
  if (nc && rehabFirst) { if (!nc._stHome) nc._stHome = nc.nextElementSibling; if (el.previousElementSibling !== nc) el.before(nc); }
  else if (nc?._stHome && nc.nextElementSibling === el) { nc._stHome.before(nc); nc._stHome = null; }
}
/** "Something changed?" (ill, short of time, no kit), its Undo, and Undo for a rest day she chose: on Home's workout card until 1 Jan 2027. */
function drawChanged() {
  if (!simple()) return;
  let el = $('#stChanged'); if (!el) { const nc = $('#nextCard'); if (!nc) return; el = document.createElement('div'); el.id = 'stChanged'; el.className = 'st-changed'; const row = document.createElement('div'); row.id = 'trainAsks'; row.append(el); nc.after(row); const pain = $('#painLink'); if (pain) row.append(pain); }
  const tc = $('#tcChange'), un = $('#tcBtn'), rest = !!un && !un.hidden && un.textContent.trim() === 'Undo', on = rest || !!tc && !tc.hidden;
  el.hidden = !on; el.innerHTML = on ? `<button type="button" class="linkbtn">${esc(rest ? 'Undo the rest day' : tc.textContent)}</button>` : '';
  el.onclick = e => { if (e.target.closest('button')) (rest ? un : tc).click(); };
}
const holdWhy = n => !!n && !n.complete && /^No increase/.test(n.why || '');
// The held weight itself is part of the line (27 Dec 2026): the set card that showed it is gone.
const holdLine = n => { const kg = n.last?.kg > 0 ? A.fmtW(n.last.kg) : ''; return esc(kg ? n.why.replace(/Same as last time\.$/, `Same as last time: ${kg}.`) : n.why); };
let barMore = false;
/** A timed move or the cardio as the next step (1 Jan 2027): the same bar, one tap. */
const timedStep = card => { const id = card.dataset.wlcoachcard || card.dataset.wlcardio, cardio = !!card.dataset.wlcardio, row = cardio ? null : (safe(() => A.dayItems(), null) || []).find(r => r[0] === id), day = new Date().setHours(0, 0, 0, 0);
  return { id, cardio, name: cardio ? 'Cardio' : A.LIB[id]?.name || id, set: cardio ? 1 : (S().sessions || []).filter(x => x.ex === id && !x.demo && x.at >= day).length + 1, line: cardio ? card.querySelector('.wl-exhead b')?.textContent.split(' · ')[1] || '' : row?.[2] || '' }; };
const timedBar = t => `<p class="st-setline"><b>${esc(t.name)}</b> <span>${t.cardio ? esc(t.line) : `Set ${t.set}${t.line ? ` · ${esc(String(t.line))}` : ''}`}</span></p>
    <div class="st-setbtns"><button type="button" class="st-cta st-logset" data-st-logset>${t.cardio ? 'Cardio done' : 'Log set'}</button>${t.cardio ? '' : `<button type="button" class="st-ghost" data-st-hurt>This hurts</button><button type="button" class="st-ghost st-dots" data-st-barmore aria-expanded="${barMore}" aria-label="More for this exercise">···</button>`}</div>
    ${barMore && !t.cardio ? '<div class="st-btns"><button type="button" class="st-ghost" data-st-timer>Start the timer</button></div>' : ''}`;
function timedClicks(e, t) {
  if (e.target.closest('[data-st-hurt]')) return A.hurt(t.id);
  if (!e.target.closest('[data-st-logset]') || Date.now() - lastLog < LOG_GUARD_MS) return;
  lastLog = Date.now(); A.logTimed(t.id);
}
/** The bar above the tabs while training: the set you are on, Log set and "This hurts", always in reach (27 Dec 2026). */
function workout() {
  let el = document.getElementById('st-workout');
  if (!el) { const list = $('#wlList'); if (!list) return; el = document.createElement('section'); el.id = 'st-workout'; el.className = 'st-block st-page st-setbar'; el.setAttribute('aria-label', 'This set'); ($('#wlFinish') || list).after(el); }
  const row = document.querySelector('#wlList .wl-row.wl-next'), u = A.unit();
  const card = row ? null : document.querySelector('#wlList .wl-nextcard');
  el.hidden = !row && !card; if (el.hidden) { el.innerHTML = ''; el.onclick = null; return; }
  if (card) { const t = timedStep(card); el.innerHTML = timedBar(t); el.onclick = e => { if (e.target.closest('[data-st-barmore]')) { barMore = !barMore; return workout(); } if (e.target.closest('[data-st-timer]')) return A.timer(t.id); timedClicks(e, t); }; return; }
  const k = row.dataset.wlk, kg = parseFloat(row.querySelector('[data-wlf="kg"]')?.value), reps = parseInt(row.querySelector('[data-wlf="reps"]')?.value, 10);
  const s = S(), n = nextSet(s, k) || {};
  const cur = { ...n, id: k, name: A.LIB[k]?.name || k, set: +row.dataset.wln || n.set, kg: kg > 0 ? A.fromUnit(kg) : null, reps: reps > 0 ? reps : n.reps, live: true };
  el.innerHTML = setBar(cur, u);
  el.onclick = e => { if (e.target.closest('[data-st-barmore]')) { barMore = !barMore; return workout(); } setClicks(e, cur, 'workout', row); };
  const list = $('#wlList'); if (list && !list._stLive) { list._stLive = 1; list.addEventListener('input', e => { if (e.target.closest('.wl-next')) workout(); }); } // a typed weight shows on the bar at once
}
const trainCardNow = () => M.trainCard(safe(() => A.trainFacts(), null) || {});
// The classic card under the strip is drawn from the same step. When it already says rest or held, it is the one card.
const saidBelow = c => { const nc = $('#nextCard'); return !!nc && !nc.hidden && nc.dataset.kind === { rest: 'restTrain', held: 'hold' }[c.kind]; };
function restCard(c) {
  return `<div class="st-card st-restcard" data-st-card="${c.kind}">${c.eyebrow === c.title ? '' : `<span class="st-eyebrow">${esc(c.eyebrow)}</span>`}<h2 class="st-set-name">${esc(c.title)}</h2>${c.sub ? `<p class="st-note">${esc(c.sub)}</p>` : ''}
    ${c.label ? `<button type="button" class="st-cta" style="width:100%;margin-top:12px" data-st-trainact="${c.act}">${esc(c.label)}</button>` : ''}${c.alt ? `<div class="st-btns"><button type="button" class="st-ghost" data-st-trainact="${c.alt.act}">${esc(c.alt.label)}</button></div>` : ''}</div>`;
}
function setBar(n) {
  const vid = safe(() => videoFor(n.id), null);
  return `<p class="st-setline"><b>${esc(n.name)}</b> <span>Set ${n.set} · ${n.kg != null ? `${esc(A.fmtW(n.kg))} × ` : ''}${n.reps ?? '–'}${n.kg != null ? '' : ' reps'}</span></p>
    ${holdWhy(n) ? `<p class="st-note" data-st-hold>${holdLine(n)}</p>` : ''}
    <div class="st-setbtns"><button type="button" class="st-cta st-logset" data-st-logset>Log set</button><button type="button" class="st-ghost" data-st-hurt>This hurts</button><button type="button" class="st-ghost st-dots" data-st-barmore aria-expanded="${barMore}" aria-label="More for this exercise">···</button></div>
    ${barMore ? `<div class="st-btns"><button type="button" class="st-ghost" data-st-busy>Equipment unavailable</button>${n.last?.at != null ? `<button type="button" class="st-ghost st-ask" data-askqk="exercise:${esc(String(n.last.at))}|${esc(n.id)}">Ask Muhammad</button>` : ''}</div>
    ${vid ? `<div class="st-clip" data-st-clipbox>${clipFor === n.id ? `<video src="${esc(vid)}" controls playsinline muted preload="none" aria-label="${esc(n.name)} technique clip"></video>` : '<button type="button" class="st-ghost" data-st-clip>Watch the clip</button>'}
      <p class="st-note"><a href="${VIDEO_CREDIT.url}" target="_blank" rel="noopener">${VIDEO_CREDIT.text}</a></p></div>` : ''}` : ''}`;
}
function setClicks(e, n, where, row) {
  if (!n) return;
  if (e.target.closest('[data-st-logset]')) {
    if (where === 'workout') { if (Date.now() - lastLog < LOG_GUARD_MS) return; lastLog = Date.now(); return row?.querySelector('[data-wltick]')?.click(); } // the classic tick: one tap, one set, Keep/Accept/Edit after set 1
    return A.startTraining(n.id);
  }
  if (e.target.closest('[data-st-busy]')) return A.busy(n.id);
  if (e.target.closest('[data-st-hurt]')) return A.hurt(n.id); // pauses here and opens the classic "This hurts" flow
  if (e.target.closest('[data-st-clip]')) { clipFor = n.id; (where === 'train' ? train : workout)(); return; }
}
function nextSet(s, only) {
  const items = safe(() => A.dayItems(), null) || [], t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const done = {}; for (const x of s.sessions || []) if (!x.demo && x.at >= t0.getTime() && x.type !== 'W') done[x.ex] = (done[x.ex] || 0) + 1;
  const rows = only ? items.filter(r => r[0] === only) : items;
  // 20 Dec 2026 (area gaps): every hold the classic next-load rule uses, with its own reason (a rehab hold is not pain).
  const g = safe(() => A.gate(), null), restricted = g?.restricted ? (g.reason === 'rehab' ? 'No increase today: your rehab plan comes first. Same as last time.' : 'No increase today: today is restricted for safety. Same as last time.') : null;
  return M.trainNext({ items: rows.map(r => [r[0], safe(() => A.plannedSets(r[0]), r[1]), r[2], r[3]]), done, plan: k => safe(() => A.wlPlan(k), null), name: k => A.LIB[k]?.name || k,
    last: k => { const l = [...(s.sessions || [])].reverse().find(x => x.ex === k && x.kg > 0 && !x.demo && x.type !== 'W' && x.at < t0.getTime()); return l ? { kg: l.kg, reps: l.reps, at: l.at } : null; },
    pain: k => restricted || safe(() => A.loadHold?.(k), null) || false });
}

/* ---------- Workout's siblings: Hybrid, Progress, Report, Board ---------- */
// The classic screens keep their content; Studio adds one plain summary line from the same records, so the screen's
// purpose, period and gaps are readable first. Report: period and coverage; Board: points only for showing up, with
// privacy one tap away; Progress: backup, privacy and deletion stay first.
function sub(id) {
  const el = block(id); if (!el) return;
  const s = S();
  if (id === 'progress') { el.hidden = true; el.innerHTML = ''; return; // 27 Dec 2026: its chips repeated the links at the top of Me
  } else if (id === 'report') {
    const mon = M.weekStrip({ today: today() })[0].key, prev = OPP.keyAdd(mon, -7), sm = safe(() => OPP.summary(s, prev, OPP.keyAdd(prev, 6), Date.now()), null);
    el.innerHTML = `${sm && sm.due ? `<p class="st-note">Planned training days due: ${sm.due}. Done: ${sm.completed + sm.partial}. Not logged: ${sm.unknown}. Missed: ${sm.missed}. Rest or held: ${sm.rest + sm.held}.</p>` : '<p class="st-note">No planned training days were due in this period.</p>'}
      <p class="st-note">Days with no record are shown as gaps, never as zero.</p>`;
  } else if (id === 'board') {
    if (simple()) { el.hidden = true; el.innerHTML = ''; return; } // the page's own card says who sees you (js/board-ui.js)
    el.innerHTML = `<p class="st-sub">Points for showing up for your own plan. Not a measure of health.</p><p class="st-note">${$('#bJoin')?.checked ? 'You are on the board.' : 'You are not on the board. Nothing is shared.'} <button type="button" class="st-ghost st-quiet" data-st-privacy>Privacy</button></p>`;
  } else if (id === 'hybrid') {
    el.hidden = true; el.innerHTML = ''; // 27 Dec 2026: the page's own week says it
  }
  el.onclick = e => {
    const g = e.target.closest('[data-st-goto]'); if (g) return A.tab(g.dataset.stGoto);
    if (e.target.closest('[data-st-privacy]')) { const d = $('#board details'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); $('#bJoin')?.focus({ preventScroll: true }); } }
  };
}

function safe(f, d) { try { return f(); } catch (e) { console.warn('studio', e); return d; } }
export const _test = { keyOf, esc };
