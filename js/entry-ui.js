// Entry links and the two starts on screen (owner's brief §3, 17 Dec 2026). Rules live in js/entry-links.js (the link
// contract) and js/acquisition.js (the permitted events); this file only draws and routes. docs/launch/link-contract.md.
//
// • The first screen offers two starts, "Try something now" (the existing strength, quiet break and easy movement
//   choices, plus logging one meal) and "Build my plan" (the existing sign-up, with its owner-scoped resume). Sign in
//   stays where it was.
// • A campaign link (?go=…&c=…) shows a preview of the real destination first. Nothing changes until "Continue";
//   "Not now" leaves the phone exactly as it was. A returning client keeps their plan unless they choose otherwise.
// • After a real workout, an optional "Invite someone" fold sits at the bottom of the done screen: editable words, the
//   link preview, then the phone's own share sheet (or Copy). Cancel records nothing. It never appears during distress,
//   a safety hold or a session with pain flagged, and nothing is ever rewarded for sharing.
import * as EL from './entry-links.js';
import { urduOn } from './urdu-pause.js';
import * as ACQ from './acquisition.js';
import * as FA from './firstaction.js';
import { rehabRecordAt } from './evidence.js';
import { careDue, todayEntry } from './mood.js';
import { isCrisis, isDistress } from './muhammad-safety.js';
import { soundsAtRisk } from './danger-score.js';
import { urgentToday } from './urgent-note.js';
import { launchFlag } from './launch-flags.js';
// 18 Dec 2026 (R2): the entryLinks launch switch (docs/launch/flags.md). Off: links open the app normally, no
// invitation, no acquisition events. The two starts on the first screen stay. Default on = behaviour before the switch.
const linksOn = () => launchFlag('entryLinks');

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
let ctx = null, scanT = 0;
const visitStart = Date.now(); // this app visit (a guest's remembered link can join their account only in the same visit)
// ctx = { S, persist, toast, joined, hasPlan, owner, signedIn, billing, hold, startCalm, openSetup, closeWelcome, tab,
//         quickStarted(kind) (js/usage.js quickStart: the shared lifecycle start) }

const role = () => ACQ.roleOf({ signedIn: !!ctx.signedIn?.(), billing: ctx.billing?.() });
const lang = () => { const S = ctx.S(); return S.food?.lang === 'ur' ? 'ur' : 'en'; };
// 18 Dec 2026 (V300 audit, Phase 3): only a configured public https address (js/entry-links.js publicBase); null = no
// invitation. The app's own address is no longer used: on the phone it is capacitor:// or localhost.
export const base = () => EL.publicBase(EL.ENTRY.publicBase);
/** Choosing a route is a start (V300 audit, Phase 3): every quick start goes through the shared lifecycle record
 *  (first_start, quick_start), whether or not campaign links are switched on. Doing it is the activation; opening a
 *  screen is neither. */
const started = route => { const k = FA.ROUTE_QUICK[route]; if (k) { try { ctx.quickStarted?.(k); } catch {} } };

/** Called once at start-up, after the sign-up and quick start are wired. */
export function init(c) {
  ctx = c;
  wireStarts();
  // A link: ?go=…&c=…, or the local preview route #link-preview?go=…&c=… (shows the card, records nothing).
  const hash = location.hash || '';
  const isPreview = hash.startsWith('#link-preview');
  const src = isPreview ? hash.replace(/^#link-preview\??/, '') : location.search;
  const entry = EL.parseEntry(src, { now: Date.now(), campaigns: c.campaigns || EL.CAMPAIGNS });
  if (entry.present) {
    // The address bar is cleaned straight away, so a reload, a bookmark or a screenshot never carries the code again.
    try { history.replaceState(history.state, '', location.pathname + (isPreview ? '' : location.hash)); } catch {}
    if (linksOn()) showPreview(entry, { preview: isPreview }); // switched off: the app just opens, nothing recorded
  }
  // First success after arriving: checked from what the phone already holds, on taps and when the app returns.
  const later = () => { clearTimeout(scanT); scanT = setTimeout(scan, 800); };
  document.addEventListener('click', later, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') later(); });
  scan();
}

function scan() {
  if (!linksOn()) return;
  try {
    const S = ctx.S(); if (S.acq && ACQ.hideAccountIds(S)) ctx.persist();
    if (!S.acq?.arrived) return;
    // 18 Dec 2026 (V300 audit, Phase 3): the one shared selector (js/firstaction.js), so an aborted set, an unfinished
    // break, a deleted record or demo data can never be an acquisition success, and the action is the same one the
    // lifecycle's first_action and the cohort report read.
    let changed = ACQ.correctSuccess(S, a => rehabRecordAt(S, a.at) === 'not-a-session'); // a pain note once counted as a session
    const act = FA.firstEligibleAction(S, { since: S.acq.arrived });
    const owner = ctx.owner?.() || null;
    if (act && ACQ.success(S, act, { owner, role: role(), visitStart })) {
      // The funnel's last step: 'unknown' while the app has no billing record (today), 'confirmed' once one exists.
      ACQ.record(S, 'payment', { value: ACQ.paymentStatus(ctx.billing?.()), channel: ACQ.sourceFor(S, owner, Date.now(), { visitStart })?.channel || null, role: role() });
      S.acq.paid = ACQ.paymentStatus(ctx.billing?.()) === 'confirmed'; changed = true;
    }
    if (S.acq.done && Object.keys(S.acq.done).length && !S.acq.paid && ACQ.paymentStatus(ctx.billing?.()) === 'confirmed') {
      ACQ.record(S, 'payment', { value: 'confirmed', channel: ACQ.sourceFor(S, owner, Date.now(), { visitStart })?.channel || null, role: 'payer' });
      S.acq.paid = true; changed = true;
    }
    if (changed) ctx.persist();
  } catch (e) { console.warn('acq scan', e); }
}

/* ---------- The two starts ---------- */
function wireStarts() {
  const S = () => ctx.S();
  // 19 Dec 2026 (follow-up brief, Phase 6): one route event per decision (js/acquisition.js startDecision), so tapping
  // the same start again, Back and again, or after a reload the same day, is not a second choice.
  const note = r => {
    started(r); if (!linksOn()) { ctx.persist(); return; }
    try {
      const now = Date.now(), owner = ctx.owner?.() || null;
      ACQ.begin(S(), now, { owner });
      if (ACQ.decide(S(), ACQ.startDecision(S(), r, { owner, now }), { now })) ACQ.record(S(), 'route', { value: r, role: role(), now });
      ctx.persist();
    } catch {}
  };
  $('#obExplore')?.addEventListener('click', () => note('try'));
  $('#obMake')?.addEventListener('click', () => note('plan'));
  const meal = $('#qkStartMeal');
  if (meal) meal.onclick = () => { note('meal'); openMeal({ noted: true }); };
}

/** One meal, no diet: a guest is let in the same way "Skip" lets them in, then Food opens on the photo button. */
function openMeal({ noted = false } = {}) {
  const S = ctx.S();
  if (!noted) started('meal');
  if (!ctx.joined()) { S.profile ||= {}; S.profile.signedUp = true; S.profile.quickStart ||= Date.now(); S.profile.startedAt ||= Date.now(); ctx.persist(); }
  ctx.closeWelcome(); ctx.tab('food');
  setTimeout(() => { const b = $('#foodPhotoBtn'); b?.classList.add('pulse-once'); b?.focus?.(); }, 300);
}

function showQuick(intent) {
  $('#welcome').hidden = false; $('#obStart') && ($('#obStart').hidden = true); $('#qkStart') && ($('#qkStart').hidden = false);
  if (!intent) { $('#qkStart')?.scrollIntoView?.({ block: 'start' }); return; }
  $(`#qkStart [data-qs-intent="${intent}"]`)?.click();
  if (intent === 'strength') $('#qkStart [data-qs-min="10"]')?.click(); // the shortest choice; Change on Home adjusts it
}

/* ---------- The preview card ---------- */
function sheet(html) {
  let w = $('#entrySheet');
  if (!w) { w = document.createElement('div'); w.id = 'entrySheet'; w.className = 'sheet-wrap'; w.style.zIndex = '60'; document.body.appendChild(w); }
  w.innerHTML = `<div class="sheet entry-sheet" role="dialog" aria-modal="true" aria-labelledby="entryTitle">${html}</div>`;
  w.hidden = false; document.body.classList.add('no-scroll');
  return w;
}
function closeSheet() { const w = $('#entrySheet'); if (w) { w.hidden = true; w.innerHTML = ''; } document.body.classList.remove('no-scroll'); }

export function showPreview(entry, { preview = false } = {}) {
  if (!urduOn()) entry = { ...entry, lang: 'en' }; // an old Urdu link opens in English while Urdu is paused
  const S = ctx.S(), joined = ctx.joined(), hasPlan = !!ctx.hasPlan(), offline = navigator.onLine === false;
  const v = EL.preview(entry, { joined, hasPlan, offline }), w = EL.words(entry.lang);
  const r = role(), creditable = !preview && entry.status === 'ok' && !!entry.channel;
  if (!preview) { try { ACQ.arrive(S, entry, { role: r, owner: ctx.owner?.() || null }); ctx.persist(); } catch {} }
  const dir = entry.lang === 'ur' ? ' dir="rtl" lang="ur"' : '';
  const buttons = !v.dest ? `<button type="button" class="cta" data-entry="close">${esc(w.go)}</button>`
    : v.ask === 'replace' ? `<button type="button" class="cta" data-entry="keep">${esc(w.keep)}</button><button type="button" class="ghost" data-entry="rebuild">${esc(w.rebuild)}</button>`
    : `<button type="button" class="cta" data-entry="go">${esc(w.go)}</button><button type="button" class="linkbtn" data-entry="close">${esc(w.notNow)}</button>`;
  const wrap = sheet(`<div class="stack"${dir}>
    ${preview ? '<p class="small muted" data-entry-preview>Preview only: nothing is recorded or changed.</p>' : ''}
    ${v.source ? `<p class="small muted" style="margin:0">${esc(v.source)}</p>` : ''}
    <p class="small muted" style="margin:0">${esc(w.opens)}</p>
    <h2 class="display h2" id="entryTitle" style="margin:0">${esc(v.title)}</h2>
    <p style="margin:0">${esc(v.body)}</p>
    ${v.notes.map(n => `<p class="note small" style="margin:0">${esc(n)}</p>`).join('')}
    ${creditable ? `<label class="check small"><input type="checkbox" id="entryRemember"> ${esc(w.remember)}</label>` : ''}
    <div class="stack" id="entryActs">${buttons}</div>
  </div>`);
  let landed = false;
  wrap.onclick = e => {
    const b = e.target.closest('[data-entry]'); if (!b) { if (e.target === wrap) closeSheet(); return; }
    const act = b.dataset.entry;
    if (act === 'close' || act === 'keep') return closeSheet(); // nothing changes on this phone
    // 19 Dec 2026 (follow-up brief, Phase 6): the development preview (#link-preview) is read-only all the way through.
    // Its buttons used to route for real, so "Continue" there began a sign-up (and its draft) or let a guest in and
    // recorded a start. Now any button on a preview card just closes it.
    if (preview) { closeSheet(); ctx.toast?.('Preview only: nothing was started or recorded.'); return; }
    const owner = ctx.owner?.() || null;
    if (!landed) { // once per card, on the first step past the preview (the safety answer is not a new landing)
      landed = true;
      try {
        // …and once per decision (js/acquisition.js linkDecision): a returning referral, a reopened link or a retry is
        // not a second landing, route or consent. On a repeat, a ticked box may still turn remembering on; an unticked
        // one never forgets an earlier yes (only "forget which link brought me" does that).
        // The route is also this person's start for the day (startDecision), so going Back and tapping the same start
        // on the first screen is not a second choice either.
        const now = Date.now(), ticked = !!$('#entryRemember')?.checked;
        const fresh = ACQ.decide(S, ACQ.linkDecision(S, entry, v.dest, { now }), { now });
        const newRoute = ACQ.ROUTES.includes(v.dest) && ACQ.decide(S, ACQ.startDecision(S, v.dest, { owner, now }), { now });
        if (fresh) {
          if (creditable) ACQ.consent(S, entry, ticked, { owner, role: r, now });
          ACQ.record(S, 'landing', { channel: entry.channel, role: r, now });
          if (newRoute) ACQ.record(S, 'route', { value: v.dest, channel: entry.channel, role: r, now });
        } else if (creditable && ticked && !ACQ.sourceFor(S, owner, now, { visitStart })) S.acq.src = { channel: entry.channel, at: now, owner: ACQ.ownerTag(S, owner) };
        ctx.persist();
      } catch (err) { console.warn('acq', err); }
    }
    if (act === 'rebuild') { closeSheet(); return ctx.openSetup(); }
    if (act === 'safe') return route(v.dest, { safe: true });
    if (act === 'unsafe') return holdCard(w);
    if (act === 'calm') { closeSheet(); started('calm'); return ctx.startCalm(); }
    if (act === 'go') return route(v.dest, { w });
  };
}

function holdCard(w) {
  const acts = $('#entryActs'); if (!acts) return;
  acts.innerHTML = `<p class="note" role="status">${esc(w.safetyHold)}</p><button type="button" class="ghost" data-entry="calm">${esc(w.calm[0])}</button><button type="button" class="linkbtn" data-entry="close">${esc(w.notNow)}</button>`;
}

function route(dest, { safe = false, w = EL.words('en') } = {}) {
  const joined = ctx.joined();
  // Essential safety only where it is needed: before a strength or movement start for someone not signed up.
  if (!safe && !joined && EL.needsSafety(dest)) {
    const acts = $('#entryActs');
    if (acts) { acts.innerHTML = `<p id="entrySafetyQ"><b>${esc(w.safetyQ)}</b></p><button type="button" class="cta" data-entry="safe">${esc(w.safetyNo)}</button><button type="button" class="ghost" data-entry="unsafe">${esc(w.safetyYes)}</button>`; return; }
  }
  closeSheet();
  if (dest === 'calm') { started('calm'); return ctx.startCalm(); }
  if (dest === 'meal') return openMeal();
  // 19 Dec 2026 (follow-up brief, Phase 6): the root of the double plan route. This used to click "Build my plan", whose
  // first-screen listener recorded the route a second time. The sign-up is now opened directly (ctx.beginSignUp, the
  // same function the button runs); the route was already recorded once, above.
  if (dest === 'plan') { if (joined) return ctx.openSetup(); $('#welcome').hidden = false; return ctx.beginSignUp ? ctx.beginSignUp() : $('#obMake')?.click(); }
  if (!joined) return showQuick(dest === 'try' ? null : dest);
  // Signed up already: open the matching place without touching the plan.
  // 19 Dec 2026 (journey brief check 10): on a held day (an open rehab warning sign, a paused programme, a health hold)
  // a strength link opens Home, where the hold and its reason are shown, not the workout.
  ctx.closeWelcome(); ctx.tab(dest === 'strength' && !ctx.hold?.() ? 'train' : 'today');
}

/* ---------- Optional invitation after a real success ---------- */
function distressNow(S, now = Date.now()) {
  try {
    if (careDue(S, now)) return true;
    const t = todayEntry(S.moodLog, now);
    if (t && (t.mood <= 1 || (t.note && (isCrisis(t.note) || isDistress(t.note) || soundsAtRisk(t.note))))) return true;
    if (urgentToday(S, now)) return true; // any note today that sounded unsafe: workout, weekly, worry, journal, food box (M1)
  } catch {}
  return false;
}
const adverseToday = (S, now = Date.now()) => (S.jointFlags || []).some(x => new Date(x.at).toDateString() === new Date(now).toDateString());

/** Called by the app after the workout-done screen opens. f = { demo, adverse } */
export function offerAfterDone(f = {}) {
  if (!ctx || !linksOn()) return false;
  const S = ctx.S(), now = Date.now();
  const ok = EL.shareAllowed({ success: true, demo: !!f.demo, hold: !!ctx.hold?.(), distress: distressNow(S, now), adverse: !!f.adverse || adverseToday(S, now), lastOffered: S.acqShareAt || 0, now });
  const host = $('#doneBody'); if (!ok || !host) return false;
  // 18 Dec 2026 (V300 audit, Phase 3): the link is built BEFORE the day's offer is used up. No public https address
  // configured (or an invalid one): no invitation, and nothing is recorded, so a later valid set-up still offers it.
  const b = base(); if (!b) return false;
  let link; try { link = EL.buildLink({ base: b, dest: 'try', code: EL.inviteCode(now), lang: lang() === 'en' ? null : lang() }); } catch { return false; }
  S.acqShareAt = now; ctx.persist();
  const w = EL.words(lang());
  const v = EL.preview({ dest: 'try', lang: lang(), status: 'ok', channel: 'invite' });
  const d = document.createElement('details'); d.className = 'fold invite-fold'; d.id = 'inviteFold';
  d.innerHTML = `<summary class="small">${esc(w.shareTitle)} <span class="muted">Optional</span></summary>
    <p class="muted small" style="margin:6px 0">${esc(w.shareNote)}</p>
    <label class="field"><span class="small">Your words</span><textarea id="inviteWords" rows="2" maxlength="200">${esc(w.shareDefault)}</textarea></label>
    <div class="note small" id="invitePreview"><b>${esc(w.previewLabel)}</b> <span id="invitePreviewText"></span><br><span class="muted">${esc(w.opens)} ${esc(v.title)}. ${esc(v.body)}</span></div>
    <div class="btn-row"><button type="button" class="ghost" id="inviteShare">${esc(w.shareBtn)}</button><button type="button" class="linkbtn" id="inviteCopy">${esc(w.copyBtn)}</button></div>`;
  host.appendChild(d);
  const txt = () => EL.inviteText($('#inviteWords')?.value, link);
  const draw = () => { const p = $('#invitePreviewText'); if (p) p.textContent = txt(); };
  draw(); $('#inviteWords').addEventListener('input', draw);
  // Pain flagged on this done screen: the invitation goes away (an unresolved adverse session).
  host.addEventListener('click', e => { if (e.target.closest('[data-jf].on, [data-jf][aria-pressed="true"]')) d.remove(); });
  $('#inviteShare').onclick = () => shareText(txt());
  $('#inviteCopy').onclick = () => copyText(txt());
  return true;
}

/** The phone's own share sheet: Capacitor Share in the native app, navigator.share on the web, else Copy.
 *  Cancel (or any failure) says nothing and records nothing: no credit, no "sent". */
export async function shareText(text) {
  try {
    const cap = globalThis.Capacitor?.Plugins?.Share;
    if (cap?.share) { await cap.share({ text }); return 'shared'; }
    if (navigator.share) { await navigator.share({ text }); return 'shared'; }
  } catch { return 'cancelled'; }
  return copyText(text);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); ctx?.toast?.(EL.words(lang()).copied); return 'copied'; } catch { return 'cancelled'; }
}
