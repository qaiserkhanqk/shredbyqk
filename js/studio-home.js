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
import { dayTotals } from './nutrition.js';
import { dayFigures, foodLeftToday, suppGate } from './food.js';
import { videoFor, VIDEO_CREDIT } from './exvideos.js';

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
  const seen = [...new Set(cells.map(c => c.state))], t = cells.find(c => c.selected) || cells.find(c => c.today);
  return `<div class="st-week" role="group" aria-label="This week, Monday to Sunday">${cells.map(c => `<button type="button" class="st-day" data-st-day="${c.key}" data-state="${c.state}" aria-pressed="${c.selected}"${c.today ? ' aria-current="date"' : ''} aria-label="${esc(c.label)}">
    <span aria-hidden="true">${c.weekday}</span><b aria-hidden="true">${c.day}</b><i aria-hidden="true"></i></button>`).join('')}</div>
    <p class="st-legend" aria-hidden="true">${t ? `<b>${t.today ? 'Today' : esc(t.long)}: ${esc(t.word)}</b> · ` : ''}${seen.map(x => `<span class="st-key" data-state="${x}"><i></i>${esc(M.DAY_WORDS[x])}</span>`).join(' ')}</p>`;
}

/* ---------- Home (§04) ---------- */
function home() {
  const el = block('today', '#faithCard'); if (!el) return;
  const s = S(), t = today();
  if (selFor !== t) { sel = null; selFor = t; } // a new day (or a time-zone change) starts on today
  const cells = weekCells(sel || t), pick = cells.find(c => c.selected) || cells.find(c => c.today);
  const now = new Date(), part = now.getHours() < 12 ? 'Morning' : now.getHours() < 18 ? 'Afternoon' : 'Evening';
  const prayer = $('#prayerLine'), prayerText = shown(prayer) ? prayer.textContent : '';
  const act = primary(s), com = commitmentsNow(s), noCal = NOCAL.on(s);
  const fig = safe(() => dayFigures(t), null), left = safe(() => foodLeftToday(), null);
  const day = safe(() => dayTotals(s.food?.log || [], Date.now()), null), meals = day?.items?.length || 0;
  const steps = M.stepsLine(fig?.steps ?? null, fig?.stepGoal), budget = M.budgetLine({ left: left?.left, target: left?.target, meals, eaten: day ? Math.round(day.kcal) : null, noCal });
  const sleep = M.sleepLine(safe(() => DIN.sleepRecent(s, { days: 2 }).rows, []));
  const fa = safe(() => M.fitAgeLine(liveFitAge(visibleTests(s, Date.now()), s.sessions || [], Date.now())), null);
  const win = winNow(s);
  const R = 26, C = 2 * Math.PI * R;
  el.innerHTML = `
    <header class="st-home-hero"><span class="st-eyebrow">${esc(now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
      <h1 class="st-title">${esc(part)}${s.profile?.name ? `, ${esc(s.profile.name)}` : ''}.</h1>${prayerText ? `<p class="st-sub">${esc(prayerText)}</p>` : ''}</header>
    ${stripHtml(cells)}
    ${pick && !pick.today ? dayView(pick) : ''}
    <div class="st-card st-primary" data-tier="${act.tier}">
      <span class="st-eyebrow">${esc(act.eyebrow)}</span><p class="st-primary-line">${esc(act.title)}</p>
      ${act.label ? `<button type="button" class="st-cta" data-st-act="${act.act}">${esc(act.label)}</button>` : ''}
      ${shown($('#tcChange')) || ($('#tcChange') && act.tier === 'next' && $('#tcChange').textContent) ? `<button type="button" class="st-ghost st-quiet" data-st-change>${esc($('#tcChange').textContent || 'Something changed?')}</button>` : ''}
    </div>
    ${win ? `<p class="st-win${win.celebrate ? ' st-win-new' : ''}" role="status"><span aria-hidden="true">${win.celebrate ? '✦' : '✓'}</span> ${esc(win.title)}</p>` : ''}
    <div class="st-today-row">
      <button type="button" class="st-ring" data-st-ring aria-expanded="${listOpen}" aria-controls="stChecklist" aria-label="Today's commitments: ${esc(com.text)}. Open the checklist.">
        <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" class="st-ring-bg"/><circle cx="32" cy="32" r="${R}" class="st-ring-fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - com.frac)).toFixed(1)}" transform="rotate(-90 32 32)"/></svg>
        <span class="st-ring-n">${com.total ? `${com.done}/${com.total}` : '–'}</span></button>
      <dl class="st-metrics">
        <div><dt>Steps</dt><dd${steps.gap ? ' class="st-gap"' : ''}>${esc(steps.text)}</dd></div>
        <div><dt>${noCal ? 'Meals' : 'Meal budget'}</dt><dd${budget.gap ? ' class="st-gap"' : ''}>${esc(budget.text)}</dd></div>
        <div><dt>Last sleep</dt><dd${sleep.gap ? ' class="st-gap"' : ''}>${esc(sleep.text)}</dd></div>
        ${fa ? `<div><dt>Fitness Age</dt><dd>${esc(fa.text)}</dd></div>` : ''}
      </dl>
    </div>
    <div class="st-card st-checklist" id="stChecklist"${listOpen ? '' : ' hidden'}>
      <span class="st-eyebrow">Today's commitments · ${esc(com.text)}</span>
      ${com.items.length ? `<ul class="st-list">${com.items.map(x => `<li><button type="button" class="st-row" data-st-go="${x.go}"><span class="st-tick" aria-hidden="true">${x.done ? '✓' : '○'}</span><span>${esc(x.label)}</span><span class="sr">${x.done ? 'done' : 'not done yet'}</span></button></li>`).join('')}</ul>` : '<p class="st-note">Nothing agreed for today. Extras you do still count, and nothing unplanned counts against you.</p>'}
      ${shown($('#homeReceipt [data-rc="undo"]')) ? '<button type="button" class="st-ghost" data-st-undo>Undo the last thing logged</button>' : ''}
      <p class="st-note">Only what you planned for today is counted. Undo a logged set or meal from where you logged it, and this updates.</p>
    </div>`;
  el.onclick = e => {
    const d = e.target.closest('[data-st-day]'); if (d) { sel = d.dataset.stDay === t ? null : d.dataset.stDay; home(); el.querySelector(`[data-st-day="${d.dataset.stDay}"]`)?.focus(); return; }
    if (e.target.closest('[data-st-today]')) { sel = null; home(); el.querySelector('[aria-current="date"]')?.focus(); return; }
    if (e.target.closest('[data-st-train]')) { const k = sel; A.tab('train'); A.openTrainDay(k); return; }
    const a = e.target.closest('[data-st-act]'); if (a) return doAct(a.dataset.stAct);
    if (e.target.closest('[data-st-change]')) return $('#tcChange')?.click();
    if (e.target.closest('[data-st-ring]')) { listOpen = !listOpen; home(); el.querySelector('[data-st-ring]')?.focus(); return; }
    if (e.target.closest('[data-st-undo]')) return $('#homeReceipt [data-rc="undo"]')?.click();
    const g = e.target.closest('[data-st-go]'); if (g) A.tab(g.dataset.stGo);
  };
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
  const rehab = s.rehab?.active ? { done: (s.checkins || []).some(x => x?.at && keyOf(x.at) === t) } : null;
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
function food() {
  const el = block('food'); if (!el) return;
  const s = S(), noCal = NOCAL.on(s), tot = safe(() => dayTotals(s.food?.log || [], Date.now()), null), left = safe(() => foodLeftToday(), null);
  const t0 = new Date().setHours(0, 0, 0, 0), askMeal = [...(s.food?.log || [])].filter(e => e?.id && e.at >= t0 && e.at < t0 + 864e5).sort((a, b) => b.at - a.at)[0] || null;
  const head = M.foodHeadline({ totals: tot ? { ...tot, items: tot.items.length } : null, left: left?.left, target: left?.target, noCal });
  const macros = noCal || !tot?.items?.length ? [] : M.macroRows(tot), water = $('#waterNow')?.textContent?.trim() || '';
  const last = lastMeal(s), g = safe(() => suppGate(), null);
  el.innerHTML = `
    <figure class="st-plate">${last ? `<img src="${esc(last.src)}" alt="Your last confirmed meal: ${esc(last.name)}" width="96" height="96" loading="lazy">` : `<svg viewBox="0 0 96 96" role="img" aria-label="A plate (no meal photo to show)"><circle cx="48" cy="48" r="44" class="st-plate-rim"/><circle cx="48" cy="48" r="30" class="st-plate-in"/></svg>`}
      <figcaption class="st-note">${last ? `Your last confirmed meal · ${esc(last.name)}` : 'No meal photo to show. Meal photos are read, then not kept.'}</figcaption></figure>
    <div class="st-headline"><span class="st-value">${esc(Number(head.value).toLocaleString('en-GB'))}</span><span class="st-unit">${esc(head.unit)}</span></div>
    ${macros.length ? `<dl class="st-macros">${macros.map(m => `<div><dt>${m.label}</dt><dd>${m.g == null ? '–' : m.g + ' g'}</dd></div>`).join('')}${water ? `<div><dt>Water</dt><dd>${esc(water)}</dd></div>` : ''}</dl>` : water ? `<dl class="st-macros"><div><dt>Water</dt><dd>${esc(water)}</dd></div></dl>` : ''}
    <button type="button" class="st-cta" data-st-log aria-expanded="false" aria-controls="stLogSheet">Log a meal</button>
    <div class="st-card st-logsheet" id="stLogSheet" hidden>
      <span class="st-eyebrow">Recent and favourites first</span>
      <div class="st-shortcuts" role="group" aria-label="Other ways to log">
        <button type="button" class="st-chip" data-st-proxy="#foodPhotoBtn">Photo</button><button type="button" class="st-chip" data-st-proxy="#foodSearch">Search</button>
        <button type="button" class="st-chip" data-st-proxy="#foodScan">Barcode</button><button type="button" class="st-chip" data-st-proxy="#foodVoice">Voice</button>
        <button type="button" class="st-chip" data-st-proxy="#foodManual">By hand</button><button type="button" class="st-chip" data-st-proxy='[data-plus="recipes"]'>My recipes</button></div>
      <p class="st-note">A photo is only an estimate: you check it before anything is saved.</p></div>
    <p class="st-note st-supp">${esc(g?.sentence || '')} <button type="button" class="st-ghost st-quiet" data-st-supp>Supplements</button></p>
    <p class="st-note">${tot?.items?.length ? `${tot.items.length} item${tot.items.length === 1 ? '' : 's'} in today's diary, below.` : 'Nothing logged yet today.'}${tot?.unknown ? ` ${tot.unknown} without calorie data (not counted).` : ''}</p>
    ${askMeal ? `<button type="button" class="st-ghost st-quiet st-ask" data-askqk="meal:${esc(askMeal.id)}">Ask Muhammad about ${esc(askMeal.name)}</button>` : ''}`; // 20 Dec 2026 (area gaps): reference only (js/askqk.js)
  el.onclick = e => {
    if (e.target.closest('[data-st-log]')) { const sh = $('#stLogSheet'), b = e.target.closest('[data-st-log]'); sh.hidden = !sh.hidden; b.setAttribute('aria-expanded', String(!sh.hidden));
      if (!sh.hidden) { openRecent(); } return; }
    const p = e.target.closest('[data-st-proxy]'); if (p) { const t = document.querySelector(p.dataset.stProxy); if (!t) return; if (t.matches('input')) { t.scrollIntoView({ block: 'center' }); t.focus(); } else t.click(); return; }
    if (e.target.closest('[data-st-supp]')) { $('#foodSupp')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); $('#foodSupp button, #foodSupp a')?.focus({ preventScroll: true }); }
  };
  // 22 Dec 2026 (design pass 2): the one-tap usual meals (classic #foodQuick, drawn by js/food.js) sit straight under this
  // block, so the usual breakfast is two taps with no scrolling. The card itself is moved, not copied: same control, same rule.
  const quick = $('#foodQuick'); if (quick && el.nextElementSibling !== quick) el.after(quick);
}
/** Recent and favourite foods: the classic add panel (js/food.js renderAdd) opens on focus of the search field. */
function openRecent() { const q = $('#foodSearch'); if (!q) return; q.focus({ preventScroll: true }); q.dispatchEvent(new Event('focus')); $('#foodAdd')?.scrollIntoView({ block: 'nearest' }); }
/** The last meal the person confirmed from their own photo, only where they keep photos on the phone. Never a stock image. */
function lastMeal(s) {
  const e = [...(s.food?.log || [])].reverse().find(x => x?.photo && !x.stage && x.photoUrl); // kept photos only
  return e ? { src: e.photoUrl, name: e.name || 'meal' } : null;
}

/* ---------- Train (§06) ---------- */
function train() {
  const el = block('train'); if (!el) return;
  const s = S(), cells = weekCells(null), card = trainCardNow(), n = card.kind === 'sets' ? nextSet(s) : null, u = A.unit(); // 26 Dec 2026 (audit U03): one decision for the whole card
  el.innerHTML = `${stripHtml(cells)}
    ${card.kind !== 'sets' ? (saidBelow(card) ? '' : restCard(card)) : n?.complete ? '<div class="st-card"><span class="st-eyebrow">Today</span><p class="st-primary-line">Every planned set is logged.</p></div>' : n ? setCard(n, u, 'train') : '<div class="st-card"><span class="st-eyebrow">Today</span><p class="st-primary-line">No sets planned for today.</p></div>'}`;
  el.onclick = e => {
    const d = e.target.closest('[data-st-day]'); if (d) return A.openTrainDay(d.dataset.stDay);
    const go = e.target.closest('[data-st-trainact], [data-st-logset], [data-st-busy], [data-st-hurt]');
    if (go && !go.matches('[data-st-hurt]')) { // asked again at the tap: a hold that arrived since the card was drawn redraws it and starts nothing
      const now = trainCardNow();
      if (!M.sameTrainCard(card, now)) { A.toast('Today has changed. Have a look at the card first.'); return train(); }
    }
    if (go?.dataset.stTrainact) return go.dataset.stTrainact === 'calm' ? A.calm() : A.startTraining();
    setClicks(e, n, 'train');
  };
  // 22 Dec 2026 (design pass 2): on a rehab day the "rehab first" card (classic #nextCard) is shown above the week strip and
  // the gym card, and the gym card says where it comes in the day. Order and wording only: the gym card stays as tappable as before.
  const nc = $('#nextCard'), rehabFirst = !!nc && !nc.hidden && /^rehab/.test(nc.dataset.kind || '');
  if (nc && rehabFirst) { if (!nc._stHome) nc._stHome = nc.nextElementSibling; if (el.previousElementSibling !== nc) el.before(nc); const eb = el.querySelector('.st-set .st-eyebrow'); if (eb) eb.textContent = 'Gym workout · after your rehab'; }
  else if (nc?._stHome && nc.nextElementSibling === el) { nc._stHome.before(nc); nc._stHome = null; }
}
function workout() {
  const el = block('workout'); if (!el) return;
  const row = document.querySelector('#wlList .wl-row.wl-next'), u = A.unit();
  if (!row) { el.innerHTML = '<div class="st-card"><span class="st-eyebrow">Workout</span><p class="st-primary-line">No set waiting. Finish the workout when you are ready.</p></div>'; el.onclick = null; return; }
  const k = row.dataset.wlk, kg = parseFloat(row.querySelector('[data-wlf="kg"]')?.value), reps = parseInt(row.querySelector('[data-wlf="reps"]')?.value, 10);
  const s = S(), n = nextSet(s, k) || {};
  const cur = { ...n, id: k, name: A.LIB[k]?.name || k, set: +row.dataset.wln || n.set, kg: kg > 0 ? A.fromUnit(kg) : null, reps: reps > 0 ? reps : n.reps, live: true };
  el.innerHTML = setCard(cur, u, 'workout');
  el.onclick = e => setClicks(e, cur, 'workout', row);
}
const trainCardNow = () => M.trainCard(safe(() => A.trainFacts(), null) || {});
// The classic card under the strip is drawn from the same step. When it already says rest or held, it is the one card.
const saidBelow = c => { const nc = $('#nextCard'); return !!nc && !nc.hidden && nc.dataset.kind === { rest: 'restTrain', held: 'hold' }[c.kind]; };
function restCard(c) {
  return `<div class="st-card st-restcard" data-st-card="${c.kind}"><span class="st-eyebrow">${esc(c.eyebrow)}</span><h2 class="st-set-name">${esc(c.title)}</h2>${c.sub ? `<p class="st-note">${esc(c.sub)}</p>` : ''}
    ${c.label ? `<button type="button" class="st-cta" style="width:100%;margin-top:12px" data-st-trainact="${c.act}">${esc(c.label)}</button>` : ''}${c.alt ? `<div class="st-btns"><button type="button" class="st-ghost" data-st-trainact="${c.alt.act}">${esc(c.alt.label)}</button></div>` : ''}</div>`;
}
function setCard(n, u, where) {
  const vid = safe(() => videoFor(n.id), null), w = kg => (kg == null ? '–' : esc(A.fmtW(kg)));
  return `<div class="st-card st-set">
    <span class="st-eyebrow">${where === 'train' ? 'First exercise to do' : 'Current set'}</span>
    <h2 class="st-set-name">${esc(n.name)}</h2>
    <p class="st-note">Set ${n.set}${n.sets ? ` of ${n.sets}` : ''}</p>
    <dl class="st-setfacts"><div><dt>Last time</dt><dd>${n.last ? `${w(n.last.kg)}${n.last.reps ? ` × ${n.last.reps}` : ''}` : '<span class="st-gap">No earlier set</span>'}</dd></div>
      <div><dt>${where === 'workout' ? 'This set' : 'Proposed'}</dt><dd>${n.weighted ? w(n.kg) : 'Body weight'}</dd></div>
      <div><dt>Reps</dt><dd>${n.reps ?? '–'}</dd></div><div><dt>Rest</dt><dd>${n.rest ? `${n.rest} s` : '–'}</dd></div></dl>
    ${n.why ? `<p class="st-note">${esc(n.why)}</p>` : ''}
    <div class="st-unitsw" role="group" aria-label="Weight unit">${['kg', 'lb'].map(x => `<button type="button" class="st-chip" data-st-unit="${x}" aria-pressed="${u === x}">${x}</button>`).join('')}</div>
    <button type="button" class="st-cta st-logset" data-st-logset>${where === 'train' ? 'Start and log sets' : 'Log set'}</button>
    <div class="st-btns"><button type="button" class="st-ghost" data-st-busy>Equipment unavailable</button><button type="button" class="st-ghost" data-st-hurt>This hurts</button></div>
    ${vid ? `<div class="st-clip" data-st-clipbox>${clipFor === n.id ? `<video src="${esc(vid)}" controls playsinline muted preload="none" aria-label="${esc(n.name)} technique clip"></video>` : `<button type="button" class="st-ghost st-quiet" data-st-clip>Watch the technique clip</button>`}
      <p class="st-note"><a href="${VIDEO_CREDIT.url}" target="_blank" rel="noopener">${VIDEO_CREDIT.text}</a></p></div>` : ''}
    ${n.last?.at != null ? `<button type="button" class="st-ghost st-quiet st-ask" data-askqk="exercise:${esc(String(n.last.at))}|${esc(n.id)}">Ask Muhammad about last time</button>` : ''}
    <p class="st-note">Rest timing is a guide. Take the time you need.</p></div>`;
}
function setClicks(e, n, where, row) {
  if (!n) return;
  const un = e.target.closest('[data-st-unit]'); if (un) { A.setUnit(un.dataset.stUnit); return where === 'train' ? train() : workout(); }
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
  if (id === 'progress') {
    el.innerHTML = `<p class="st-sub">Your records, settings and data controls.</p><div class="st-shortcuts">${['#backupCard|Back up', '#sourcesCard|Data sources', '#wipeCard|Delete data'].map(x => { const [to, l] = x.split('|'); return `<button type="button" class="st-chip" data-st-meto="${to}">${l}</button>`; }).join('')}<button type="button" class="st-chip" data-st-goto="report">Weekly report</button></div>`;
  } else if (id === 'report') {
    const mon = M.weekStrip({ today: today() })[0].key, prev = OPP.keyAdd(mon, -7), sm = safe(() => OPP.summary(s, prev, OPP.keyAdd(prev, 6), Date.now()), null);
    el.innerHTML = `<p class="st-sub">Period: ${esc(new Date(prev + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))} to ${esc(new Date(OPP.keyAdd(prev, 6) + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}.</p>
      ${sm && sm.due ? `<p class="st-note">Planned training days due: ${sm.due}. Done: ${sm.completed + sm.partial}. Not logged: ${sm.unknown}. Missed: ${sm.missed}. Rest or held: ${sm.rest + sm.held}.</p>` : '<p class="st-note">No planned training days were due in this period.</p>'}
      <p class="st-note">Days with no record are shown as gaps, never as zero.</p>`;
  } else if (id === 'board') {
    el.innerHTML = `<p class="st-sub">Points for showing up for your own plan. Not a measure of health.</p><p class="st-note">${$('#bJoin')?.checked ? 'You are on the board.' : 'You are not on the board. Nothing is shared.'} <button type="button" class="st-ghost st-quiet" data-st-privacy>Privacy</button></p>`;
  } else if (id === 'hybrid') {
    el.innerHTML = '<p class="st-sub">Runs and lifts in one week. A moved run never doubles up with a strength session.</p>';
  }
  el.onclick = e => {
    const m = e.target.closest('[data-st-meto]'); if (m) return document.querySelector(`[data-meto="${m.dataset.stMeto}"]`)?.click();
    const g = e.target.closest('[data-st-goto]'); if (g) return A.tab(g.dataset.stGoto);
    if (e.target.closest('[data-st-privacy]')) { const d = $('#board details'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); $('#bJoin')?.focus({ preventScroll: true }); } }
  };
}

function safe(f, d) { try { return f(); } catch (e) { console.warn('studio', e); return d; } }
export const _test = { keyOf, esc };
