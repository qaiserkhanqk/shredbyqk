// "From Instagram" and "Plan my week" inside Nutrition (QK brief 02 sections 2, 6 and 7, 25 Dec 2026).
// This file only draws and wires. The rules live in js/ig-store.js (shares), js/recipe-outcome.js (what a share
// becomes), js/weekplan.js (the week and its one resolver) and on the server (supabase/functions/_shared/igshare.js).
// Everything opens in the Food sheet, so the Nutrition page gains one short card and nothing else. Both switches are
// off by default (js/ig-flags.js, WEEK_FLAGS in js/weekplan.js): with them off this file draws nothing and fetches nothing.
import { igFlag, IG_CONFIG, transferOffered } from './ig-flags.js';
import * as IG from './ig-store.js';
import * as W from './weekplan.js';
import { sayAmount } from './dietplan.js';
import { LABEL, gapWords } from './recipe-outcome.js';
import { dayKey } from './foodplus.js';

let A;            // from js/food.js: { S, F, esc, fmt, r0, tr, toast, toastAct, persist, renderFood, openSheet, closeSheet, noCal, cond, basePlan, registerShared, signedIn }
let st = null;    // the open sheet: { kind: 'home'|'week'|'shop', busy, msg, ... }
let cap = null;   // what the server says is available (asked once per session)
export function initIg(api) { A = api; }
export const isOpen = () => !!st;
export function close() { st = null; }
const body = () => document.getElementById('foodSheetBody');
const uid = () => IG_CONFIG.getUid?.() ?? null;
const igOn = () => igFlag('fromInstagram') && !!IG_CONFIG.endpoint;
const weekOnNow = () => W.weekOn();
const today = () => dayKey(Date.now());
const isLocal = () => /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\//.test(IG_CONFIG.endpoint || '');
const TEST_BANNER = '<p class="ig-test small" role="note"><b>Local test data.</b> This phone is not connected to Instagram. The shares below were made up on this computer.</p>';
const TEST_BANNER_WEEK = '<p class="ig-test small" role="note"><b>Local test data.</b> This phone is not connected to Instagram. Any "from your share" meal here comes from a share made up on this computer.</p>';
const dateWords = k => new Date(k + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const kcalP = t => (A.noCal() ? `P ${A.r0(t.protein)} g` : `${A.fmt(t.kcal)} kcal · P ${A.r0(t.protein)} g`);
const back = '<button type="button" class="sheet-back" data-igback>&#8249; Back</button>';

/* ---------- The server, asked on behalf of the account that is signed in now ---------- */
async function call(path, payload = {}) {
  const who = uid(), token = IG_CONFIG.getToken?.();
  if (!igOn() || !who || !token) return { error: 'signed-out' };
  try {
    const r = await fetch(`${IG_CONFIG.endpoint.replace(/\/$/, '')}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(payload), ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(IG_CONFIG.timeoutMs) } : {}) });
    const j = await r.json().catch(() => null);
    if (uid() !== who) return { error: 'account-changed' };          // an answer belongs to the account that asked
    return r.ok && j ? j : { error: j?.error || 'unavailable' };
  } catch { return { error: 'offline' }; }
}
/** Fetch what is new and decide each share for this person. Quiet: failures change nothing. Returns the merge result. */
export async function refresh({ quiet = true } = {}) {
  const who = uid(); if (!igOn() || !IG.mine(A.S, who) || IG.igPeek(A.S)?.link?.state !== 'connected') return null;
  const got = await call('list', { since: IG.igPeek(A.S).syncAt || 0 }); if (got.error) { if (!quiet) A.toast('Could not check for new shares. Try again shortly.'); return null; }
  const r = IG.applySync(A.S, got, { uid: who, c: W.constraints(A.S, { cond: A.cond() }), now: Date.now() });
  if (r.ok && (r.added || r.changed || r.removed)) { A.registerShared(); A.persist(); }
  if (r.ok && r.newReady.length && !quiet) A.toast(`${r.newReady.length} new ${r.newReady.length > 1 ? 'recipes are' : 'recipe is'} ready for your next plan.`);
  return r;
}

/* ---------- The one card on the Nutrition page ---------- */
export function renderCard() {
  const box = document.getElementById('foodIg'); if (!box) return;
  const showIg = igOn(), showWeek = weekOnNow();
  box.hidden = !(showIg || showWeek); if (box.hidden) { box.innerHTML = ''; return; }
  const who = uid(), g = IG.igPeek(A.S), n = IG.counts(A.S, who), connected = IG.mine(A.S, who) && g?.link?.state === 'connected';
  const wk = A.F().week, live = wk && !wk.supersededAt && wk.keys?.includes(today()) && !A.F().plan?.byCoach, draft = A.F().weekDraft;
  const igLine = !showIg ? '' : `<div class="ig-row"><div class="ig-what"><b>${A.tr('From Instagram')}</b><span class="small muted">${connected ? `${n.ready} ready to plan · ${n.versions} QK version${n.versions === 1 ? '' : 's'} · ${n.ideas + n.blocked} other${n.waiting ? ` · ${n.waiting} being read` : ''}` : 'Send a recipe post to QK and it appears here.'}</span></div><button type="button" class="ghost" data-ig="home">${connected ? 'Open' : 'Connect'}</button></div>`;
  const weekLine = !showWeek ? '' : `<div class="ig-row"><div class="ig-what"><b>${A.tr('My week of meals')}</b><span class="small muted">${A.F().plan?.byCoach ? 'Your coach set your plan, so it stays as it is.' : live ? `${dateWords(wk.start)} to ${dateWords(wk.keys[6])} · in use` : draft ? 'A preview is waiting for you.' : 'Seven days planned around your targets and the foods you like.'}</span></div>${A.F().plan?.byCoach ? '' : `<button type="button" class="${live ? 'ghost' : 'cta'}" data-ig="week">${live ? 'See my week' : draft ? 'Open preview' : 'Plan my week'}</button>`}</div>`;
  box.innerHTML = `${isLocal() && showIg ? TEST_BANNER : ''}${igLine}${weekLine}`;
}
export function onCardClick(e) { const b = e.target.closest('[data-ig]'); if (!b) return false; open(b.dataset.ig); return true; }
export function open(kind, o = {}) { st = { kind, ...o }; A.openSheet(); draw(); if (kind === 'home') afterOpenHome(); }
function draw() { const b = body(); if (!b || !st) return; b.innerHTML = back + ({ home, week, shop }[st.kind] || (() => ''))(); }

/* ---------- Connect, then the list ---------- */
async function afterOpenHome() {
  const who = uid(); if (!igOn() || !who || IG.consentState(A.S, who) !== 'yes') return;
  if (!cap) { const c = await call('capability', { market: IG_CONFIG.market?.() || '' }); if (!c.error) cap = c; }
  const s = await call('pair/status'); if (!s.error && s.state !== 'code') { IG.setLink(A.S, who, s, Date.now()); A.persist(); }
  await refresh(); if (st?.kind === 'home') draw(); renderCard();
}
function home() {
  const who = uid();
  if (!igOn()) return '<p class="muted small">This is not switched on yet.</p>';
  const test = isLocal() ? TEST_BANNER : '';
  if (!who) return `${test}<div><span class="eyebrow">From Instagram</span><h2 class="display h2" style="margin-top:6px">Sign in first</h2><p class="muted small">Recipes you send belong to your QK account, so sign in to QK and come back here.</p></div>`;
  const cs = IG.consentState(A.S, who), g = IG.igPeek(A.S), link = g?.link || { state: 'none' };
  if (cs !== 'yes' || (g && g.account && !IG.mine(A.S, who))) return `${test}<div><span class="eyebrow">From Instagram</span><h2 class="display h2" style="margin-top:6px">Send recipes to QK</h2>
    <p class="small">${A.esc(IG.IG_CONSENT_TEXT)}</p>
    <p class="small muted">QK works out the food numbers itself. It never takes a post's own calorie claim, and it never calls a recipe halal or allergy-safe from how it looks.</p></div>
    <div class="row" style="gap:8px"><button type="button" class="cta" data-igact="consent-yes">Connect my Instagram</button><button type="button" class="linkbtn" data-igact="consent-no">Not now</button></div>`;
  if (link.state !== 'connected') {
    const code = IG.liveCode(A.S, Date.now());
    const inbox = st.inbox ? `<b>@${A.esc(st.inbox)}</b>` : 'QK\'s Instagram account';
    if (link.state === 'pending') return `${test}<div><span class="eyebrow">One check</span><h2 class="display h2" style="margin-top:6px">Is this your Instagram?</h2><p class="small">A code from this phone was sent from an Instagram account whose id ends in <b>${A.esc(link.hint || '…')}</b>. Only say yes if you sent it yourself, just now.</p></div>
      <div class="row" style="gap:8px"><button type="button" class="cta" data-igact="pair-yes">Yes, that was me</button><button type="button" class="ghost" data-igact="pair-no">No, not me</button></div>`;
    if (link.state === 'collision') return `${test}<div><span class="eyebrow">From Instagram</span><h2 class="display h2" style="margin-top:6px">That Instagram is already connected</h2><p class="small">It is linked to another QK account. Disconnect it there first, then get a new code here.</p></div><button type="button" class="cta" data-igact="code">Get a new code</button>`;
    return `${test}<div><span class="eyebrow">Connect</span><h2 class="display h2" style="margin-top:6px">Send this code to QK on Instagram</h2></div>
      ${code ? `<div class="ig-code" aria-label="Your code"><b class="data">${A.esc(code.code)}</b><span class="small muted">Good for ${Math.max(1, Math.round((code.expiresAt - Date.now()) / 60000))} more minutes. It works once.</span></div>
        <ol class="small ig-steps"><li>Open Instagram and start a message to ${inbox}.</li><li>Send the code above, on its own.</li><li>Come back here and tap the button.</li></ol>
        <div class="row" style="gap:8px"><button type="button" class="cta" data-igact="sent">I have sent it</button><button type="button" class="linkbtn" data-igact="code">New code</button></div>`
      : `<p class="small">QK gives you a short code. You send it from your own Instagram, so QK knows which messages are yours. You never type your Instagram password into QK.</p><button type="button" class="cta" data-igact="code">Get my code</button>`}
      ${st.msg ? `<p class="small" role="status">${A.esc(st.msg)}</p>` : ''}`;
  }
  const gr = IG.groups(A.S, who), any = gr.ready.length + gr.versions.length + gr.ideas.length + gr.blocked.length + gr.waiting.length;
  const row = s => {
    const per = IG.perServing(s), name = A.esc(String(s.o?.ref?.name || s.title || (s.x?.dish ? s.x.dish.replace(/_/g, ' ') : 'A post you sent')).replace(/^\p{Ll}/u, ch => ch.toUpperCase())), k = s.o?.k;
    const why = k === 'A' ? `One serving of ${s.o.ref.yield}: ${kcalP(per)}${s.o.claimDiffers ? '. The post gives different numbers; QK uses its own.' : ''}`
      : k === 'B' ? 'The post gives no amounts, so this is QK\'s own measured recipe for the same dish.'
      : k === 'D' ? ({ 'not-halal-as-written': 'As written it has an ingredient that is not halal.', 'conflicts-with-your-rules': 'It has a food you told QK to keep out.', 'has-a-food-you-do-not-eat': 'It has a food you said you do not eat.', 'unresolved-ingredient': 'One ingredient could not be checked against your food rules.' }[s.o.reason] || 'It does not fit your food rules.') + (s.o.alt ? ' QK has its own version you can use instead.' : '')
      : (gapWords(s.o?.gaps || []).join(' ') || ({ unavailable: 'Instagram did not pass on the caption for this post.', 'not-food': 'This does not look like a recipe.' }[s.o?.reason] || 'The post does not give enough to measure it.'));
    const can = k === 'A' || k === 'B';
    return `<div class="ig-share${s.never ? ' off' : ''}" data-sid="${A.esc(s.sid)}"><div class="ig-what"><b>${name}</b><span class="small muted">${A.esc(why)}</span>${s.never ? '<span class="small muted">You asked not to see this in plans.</span>' : ''}</div>
      <div class="ig-acts">${can ? `<button type="button" class="chip${s.fav ? ' on' : ''}" data-igshare="fav" aria-pressed="${!!s.fav}">${s.fav ? '★ Favourite' : '☆ Favourite'}</button><button type="button" class="chip${s.pin ? ' on' : ''}" data-igshare="pin" aria-pressed="${!!s.pin}">${s.pin ? 'In my next plan' : 'Use in my next plan'}</button>` : ''}
      <button type="button" class="chip" data-igshare="more" aria-expanded="${st.more === s.sid}">More</button></div>
      ${st.more === s.sid ? `<div class="ig-more">${can ? `<button type="button" class="linkbtn" data-igshare="made-it">I made it</button><button type="button" class="linkbtn" data-igshare="could-not-cook">Could not cook it</button><button type="button" class="linkbtn" data-igshare="not-this-week">Not this week</button>${s.never ? '<button type="button" class="linkbtn" data-igshare="allow">Suggest it again</button>' : '<button type="button" class="linkbtn" data-igshare="never">Never suggest</button>'}` : ''}${s.src?.link ? `<a class="linkbtn" href="${A.esc(s.src.link)}" target="_blank" rel="noopener noreferrer">Open the post</a>` : ''}<button type="button" class="linkbtn" data-igshare="remove">Remove</button></div>` : ''}</div>`;
  };
  const sec = (title, list, note = '') => (list.length ? `<div class="stack-s"><span class="eyebrow">${title} · ${list.length}</span>${note ? `<span class="small muted">${note}</span>` : ''}${list.map(row).join('')}</div>` : '');
  return `${test}<div><span class="eyebrow">From Instagram</span><h2 class="display h2" style="margin-top:6px">Recipes you sent</h2>
    <p class="small muted" style="margin:4px 0 0">Connected to the Instagram account ending ${A.esc(link.hint || '…')}. Send a recipe post to QK in a message and it appears here.</p></div>
    ${any ? '' : '<p class="small">Nothing yet. In Instagram, tap the paper plane under a recipe post and send it to QK.</p>'}
    ${sec(LABEL.A, gr.ready, 'Measured from what the post says, with QK\'s own food numbers.')}${sec(LABEL.B, gr.versions)}${sec('Being read', gr.waiting)}${sec(LABEL.C, gr.ideas, 'Kept as ideas. They are not used in a plan.')}${sec(LABEL.D, gr.blocked)}
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-igact="refresh">Check for new shares</button>${weekOnNow() && !A.F().plan?.byCoach ? '<button type="button" class="cta" data-ig="week">Plan my week</button>' : ''}</div>
    ${transferOffered(cap) ? '<p class="small muted">Older saves: Instagram can send QK a copy of your saved posts if you ask it to. <button type="button" class="linkbtn" data-igact="transfer">How it works</button></p>' : ''}
    <details class="ig-leave"><summary class="small">Disconnect</summary><p class="small muted">QK stops taking messages from this Instagram account straight away.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-igact="disconnect">Disconnect, keep my recipes</button><button type="button" class="ghost" data-igact="disconnect-delete">Disconnect and delete what was imported</button></div></details>
    ${st.msg ? `<p class="small" role="status">${A.esc(st.msg)}</p>` : ''}`;
}
async function onHomeAct(act) {
  const who = uid(), now = Date.now(); st.msg = '';
  if (act === 'consent-no') { IG.setConsent(A.S, who, false, now); A.persist(); A.closeSheet(); renderCard(); return; }
  if (act === 'consent-yes') { IG.setConsent(A.S, who, true, now); A.persist(); draw(); return afterOpenHome(); }
  if (act === 'code') { const r = await call('pair/start'); if (r.error || !r.ok) st.msg = r.why === 'rate' ? 'That is a lot of codes. Try again in an hour.' : 'Could not get a code just now. Try again shortly.'; else { IG.setLink(A.S, who, { state: 'code', code: r.code, expiresAt: r.expiresAt }, now); st.inbox = r.inbox || null; A.persist(); } return draw(); }
  if (act === 'sent') { const s = await call('pair/status'); if (s.error) st.msg = 'Could not check just now. Try again shortly.'; else if (s.state === 'code' || s.state === 'none') st.msg = 'Nothing has arrived yet. Messages can take a minute. Check the code was sent on its own.'; else { IG.setLink(A.S, who, s, now); A.persist(); } return draw(); }
  if (act === 'pair-yes' || act === 'pair-no') { const r = await call('pair/confirm', { yes: act === 'pair-yes' }); if (r.error || !r.ok) st.msg = r.why === 'collision' ? 'That Instagram is already connected to another QK account.' : 'Could not finish just now. Try again shortly.'; IG.setLink(A.S, who, { state: r.ok ? r.state : 'none', hint: IG.igPeek(A.S)?.link?.hint }, now); A.persist(); draw(); renderCard(); if (r.ok && r.state === 'connected') await refresh({ quiet: false }); return draw(); }
  if (act === 'refresh') { const r = await refresh({ quiet: false }); if (r && !r.added && !r.changed && !r.removed) st.msg = 'Nothing new.'; draw(); return renderCard(); }
  if (act === 'transfer') { st.msg = 'In Instagram: Settings, Accounts Centre, Your information and permissions, Export your information, then choose QK and "Saved". Instagram asks you to confirm. QK only keeps posts that are recipes.'; return draw(); }
  if (act === 'disconnect' || act === 'disconnect-delete') {
    const del = act === 'disconnect-delete';
    if (del && typeof confirm === 'function' && !confirm('Delete every recipe imported from Instagram, here and on QK\'s server? Meals already in an approved week stay in that week. This cannot be undone.')) return;
    const r = await call('disconnect', { deleteShares: del });
    if (r.error) { st.msg = 'Could not reach QK to disconnect. You are still connected. Try again shortly.'; return draw(); }
    IG.disconnect(A.S, { deleteShares: del }); A.persist(); A.toast(del ? 'Disconnected. Imported recipes deleted.' : 'Disconnected. Your recipes are kept.'); draw(); return renderCard();
  }
}
async function onShareAct(sid, act) {
  const now = Date.now();
  if (act === 'more') st.more = st.more === sid ? null : sid;
  else if (act === 'fav') IG.setFav(A.S, sid, !IG.igPeek(A.S).shares[sid]?.fav);
  else if (act === 'pin') IG.setPin(A.S, sid, !IG.igPeek(A.S).shares[sid]?.pin);
  else if (act === 'allow') IG.undoNever(A.S, sid);
  else if (act === 'remove') { const r = await call('remove', { sid }); if (r.error) { st.msg = 'Could not remove it just now. Try again shortly.'; return draw(); } IG.removeShare(A.S, sid); }
  else if (IG.FEEDBACK.includes(act)) { IG.feedback(A.S, sid, act, { now, weekStart: st.weekStart || nextStart() }); A.toast({ 'made-it': 'Noted. It will come up more often.', 'could-not-cook': 'Noted. It will come up less often.', 'not-this-week': 'Left out of this week\'s plan.', never: 'It will not be suggested again.' }[act]); st.more = null; }
  A.persist(); draw(); renderCard();
}

/* ---------- Plan my week ---------- */
const nextStart = () => { const wk = A.F().week, t = today(); return wk && !wk.supersededAt && wk.keys?.includes(t) ? W.addDays(wk.keys[6], 1) : t; };
const planOpts = () => ({ now: Date.now(), cond: A.cond(), basePlan: A.basePlan, pool: igOn() ? IG.pool(A.S, uid()) : [] });
const WHY = { coach: 'Your coach set your plan, so the app does not plan over it.', targets: 'Set your targets on this page first, then the app can plan your week.', held: 'Your protein target is on hold just now, so the app is not setting meal amounts. Your food rules still apply.' };
function makeDraft(o = {}) {
  const r = W.planWeek(A.S, { ...planOpts(), start: o.start || today(), cooksFor: o.cooksFor || A.F().weekDraft?.cooksFor || 1, seed: o.seed || 0, keep: o.keep });
  if (r.ok) { A.F().weekDraft = r.draft; A.persist(); } else st.why = r.why;
  return r;
}
function week() {
  const f = A.F(), t = today();
  if (f.plan?.byCoach) return `<p class="small">${WHY.coach}</p>`;
  const live = f.week && !f.week.supersededAt && f.week.keys?.includes(t) ? f.week : null;
  if (!st.view) st.view = f.weekDraft ? 'draft' : live ? 'live' : 'draft';
  if (st.view === 'draft' && !f.weekDraft) { const r = makeDraft({ start: st.start || (live ? W.addDays(live.keys[6], 1) : t) }); if (!r.ok) return `<div><span class="eyebrow">My week of meals</span><h2 class="display h2" style="margin-top:6px">Not yet</h2><p class="small">${WHY[r.why] || 'The app could not plan a week just now.'}</p></div>`; }
  const w = st.view === 'live' ? live : f.weekDraft, isDraft = st.view !== 'live';
  if (!w) return '<p class="small muted">No week yet.</p>';
  if (isDraft) { const chk = W.draftCheck(A.S, w, { now: Date.now(), cond: A.cond() }); if (!chk.ok && chk.why !== 'coach') { const r = W.rebuild(A.S, w, planOpts()); if (r.ok) { f.weekDraft = r.draft; A.persist(); st.msg = r.diff.length ? `Your targets or food rules changed, so ${r.diff.length} meal${r.diff.length > 1 ? 's were' : ' was'} planned again.` : ''; return week(); } } }
  const tag = m => (m.out ? 'Meal out' : m.held === 'eaten' ? 'Already eaten' : m.from?.leftover ? 'Leftovers' : m.from?.k === 'A' ? 'From your share' : m.from?.k === 'B' ? 'QK version' : '');
  const dayHTML = k => {
    const d = w.days[k]; if (d.status !== 'ok') return `<div class="wk-day"><div class="wk-head"><b>${dateWords(k)}</b></div><p class="small muted">${d.status === 'held' ? WHY.held : WHY.targets}</p></div>`;
    const fit = { 'short-kcal': 'A little under your energy target.', 'short-protein': 'A little under your protein target.', over: 'A little over your energy target.' }[d.fit] || '';
    return `<div class="wk-day${k === t ? ' today' : ''}"><div class="wk-head"><b>${dateWords(k)}${k === t ? ' · today' : ''}</b><span class="small muted">${d.trainDay ? 'Training day' : 'Rest day'} · ${kcalP(d.plan.day)}</span></div>
      ${d.plan.meals.map(m => { const o = m.options[0], tg = tag(m), locked = !!d.locked[m.name], open = st.swap === `${k}|${m.name}`;
        return `<div class="wk-meal"><div class="ig-what"><span class="eyebrow">${A.esc(A.tr(m.name))}${tg ? ` · ${tg}` : ''}</span><b>${A.esc(o?.title || (m.out ? 'Meal out' : 'Nothing planned'))}</b>${o ? `<span class="small muted">${o.items.map(i => A.esc(sayAmount(String(i.amountLabel || '').replace(/\s*\([^)]*\)/g, ''), i.name))).join(' · ')}</span><span class="data small">${kcalP(o.total)}</span>` : ''}</div>
          ${isDraft && o && !m.out && m.held !== 'eaten' ? `<div class="ig-acts"><button type="button" class="chip" data-wk="swap" data-k="${k}" data-m="${A.esc(m.name)}" aria-expanded="${open}">Swap</button><button type="button" class="chip${locked ? ' on' : ''}" data-wk="lock" data-k="${k}" data-m="${A.esc(m.name)}" aria-pressed="${locked}">${locked ? 'Kept' : 'Keep'}</button></div>` : ''}
          ${open ? `<div class="swap-list">${(st.swaps || []).length ? st.swaps.map((c, i) => `<button type="button" class="swap-opt" data-wk="pick" data-i="${i}"><b>${A.esc(c.title)}</b><span class="muted small">${kcalP(c.total)}${c.from?.k === 'A' ? ' · from your share' : c.from?.k === 'B' ? ' · QK version' : ''}${c.close ? '' : ' · a different size'}</span></button>`).join('') : '<p class="muted small" style="margin:0">No other meal fits here within your food rules.</p>'}</div>` : ''}</div>`; }).join('')}
      ${fit ? `<p class="small muted" style="margin:0">${fit}</p>` : ''}</div>`;
  };
  const noShare = (w.notes || []).some(n => n.why === 'no-usable-share');
  const leftOut = (w.notes || []).filter(n => n.why === 'share-did-not-fit').length;
  return `${isLocal() && igOn() ? TEST_BANNER_WEEK : ''}<div><span class="eyebrow">${isDraft ? 'Preview' : 'In use'}</span><h2 class="display h2" style="margin-top:6px">${dateWords(w.start)} to ${dateWords(w.keys[6])}</h2>
    <p class="small muted" style="margin:4px 0 0">${isDraft ? 'Nothing changes until you tap Use this week.' : 'This is the week you approved.'}${noShare && igOn() ? ' No sent recipe could be used, so these are QK\'s own meals.' : ''}${leftOut && igOn() ? ` ${leftOut === 1 ? 'One recipe you sent was' : `${leftOut} recipes you sent were`} left out this week: with ${leftOut === 1 ? 'it' : 'them'} a day would fall short of your protein or energy target.` : ''}${w.meetsTargets ? '' : ' Some days are a little off target; each says which.'}</p></div>
    ${st.msg ? `<p class="small" role="status">${A.esc(st.msg)}</p>` : ''}
    ${w.keys.map(dayHTML).join('')}
    ${isDraft ? `<label class="field small">Cooking for <select id="wkCooks">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}"${n === w.cooksFor ? ' selected' : ''}>${n} ${n === 1 ? 'person' : 'people'}</option>`).join('')}</select><span class="muted">The shopping list is multiplied. Your own portions stay yours.</span></label>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta" data-wk="approve">Use this week</button><button type="button" class="ghost" data-wk="again">Plan again</button><button type="button" class="ghost" data-wk="shop">Shopping list</button><button type="button" class="linkbtn" data-wk="keep">Keep my current plan</button></div>`
      : `<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta" data-wk="shop">Shopping list</button><button type="button" class="ghost" data-wk="next">Plan the week after</button><button type="button" class="linkbtn" data-wk="stop">Stop using this week</button></div>`}`;
}
function onWeekAct(b) {
  const f = A.F(), act = b.dataset.wk, k = b.dataset.k, m = b.dataset.m, w = st.view === 'live' ? f.week : f.weekDraft; st.msg = '';
  if (act === 'shop') return open('shop', { from: st.view });
  if (act === 'next') { st.view = 'draft'; st.start = W.addDays(f.week.keys[6], 1); f.weekDraft = null; return draw(); }
  if (act === 'stop') { if (W.undoApprove(A.S)) { A.persist(); A.renderFood(); A.toast('Back to your usual plan. Your food diary is unchanged.'); } st.view = null; return A.closeSheet(); }
  if (!w) return;
  if (act === 'keep') { f.weekDraft = null; A.persist(); A.closeSheet(); return renderCard(); }
  if (act === 'lock') { W.setLock(w, k, m, !w.days[k].locked[m]); A.persist(); return draw(); }
  if (act === 'swap') { const key = `${k}|${m}`; if (st.swap === key) st.swap = null; else { st.swap = key; st.swaps = W.swapsFor(A.S, w, k, m, { pool: planOpts().pool, cond: A.cond() }); } return draw(); }
  if (act === 'pick') { const [kk, mm] = st.swap.split('|'), to = st.swaps[+b.dataset.i]; const was = w.days[kk].locked[mm]; if (was) delete w.days[kk].locked[mm]; const r = W.placeOption(A.S, w, kk, mm, to, { cond: A.cond() }); if (was) w.days[kk].locked[mm] = true; st.msg = r.ok ? '' : 'That meal no longer fits your food rules.'; st.swap = null; A.persist(); return draw(); }
  if (act === 'again') { const r = W.regenerate(A.S, w, planOpts()); if (r.ok) { f.weekDraft = r.draft; A.persist(); } return draw(); }
  if (act === 'approve') {
    const r = W.approve(A.S, w, { now: Date.now(), cond: A.cond() });
    if (!r.ok) { st.msg = r.why === 'coach' ? WHY.coach : 'Something changed since this preview was made. It has been planned again: have a look before you approve it.'; const nb = W.rebuild(A.S, w, planOpts()); if (nb.ok) f.weekDraft = nb.draft; A.persist(); return draw(); }
    A.registerShared(); A.persist(); A.renderFood(); st.view = 'live'; A.closeSheet();
    if (!r.already) (A.toastAct || A.toast)('Your week is set. Today\'s meals are in Nutrition.', 'Undo', () => { W.undoApprove(A.S); A.persist(); A.renderFood(); A.toast('Back to how it was.'); });
  }
}
export function onChange(e) { if (st?.kind === 'week' && e.target.id === 'wkCooks') { const f = A.F(), w = f.weekDraft; if (!w) return; const r = W.planWeek(A.S, { ...planOpts(), start: w.start, seed: w.seed, cooksFor: +e.target.value, keep: w }); if (r.ok) { f.weekDraft = r.draft; A.persist(); } draw(); } }

/* ---------- The shopping list for the week ---------- */
const shopWeek = () => (st.from === 'live' ? A.F().week : A.F().weekDraft) || A.F().week;
function shop() {
  const w = shopWeek(); if (!w) return '<p class="muted small">Plan your week first.</p>';
  const from = st.rest ? today() : null, list = W.weekGrocery(w, { from }), got = st.got ||= {};
  return `${isLocal() && igOn() ? TEST_BANNER_WEEK : ''}<div><span class="eyebrow">For ${dateWords(w.start)} to ${dateWords(w.keys[6])}</span><h2 class="display h2" style="margin-top:6px">Shopping list</h2>
    <p class="muted small" style="margin:4px 0 0">Raw amounts for the meals in your week${w.cooksFor > 1 ? `, for ${w.cooksFor} people` : ''}. A pot cooked once and eaten twice is bought once. Spices and salt are not listed.</p></div>
    ${w.keys.includes(today()) && w.start < today() ? `<label class="check small"><input type="checkbox" id="shopRest" ${st.rest ? 'checked' : ''}> <span>Only from today</span></label>` : ''}
    ${list.map(b => `<div class="stack-s"><span class="eyebrow">${A.esc(b.aisle)}</span>${b.items.map(i => `<label class="check grocery-item ${got[i.id] ? 'got' : ''}"><input type="checkbox" data-shopgot="${A.esc(i.id)}" ${got[i.id] ? 'checked' : ''}> <span>${A.esc(i.name)}</span><span class="data r">${A.esc(i.text)}</span></label>`).join('')}</div>`).join('')}
    <button type="button" class="cta" data-shop="share">${typeof navigator !== 'undefined' && navigator.share ? 'Share the list' : 'Copy the list'}</button>`;
}
async function shareShop() {
  const text = W.weekGroceryText(shopWeek(), { from: st.rest ? today() : null });
  try { if (navigator.share) await navigator.share({ title: 'Shopping list', text }); else { await navigator.clipboard.writeText(text); A.toast('Copied. Paste it into WhatsApp or your notes.'); } }
  catch (e) { if (e?.name !== 'AbortError') A.toast('Could not share. Long-press to copy instead.'); }
}

/* ---------- Clicks in the sheet ---------- */
export function onClick(e) {
  if (!st) return;
  if (e.target.closest('[data-igback]')) { if (st.kind === 'shop') return open('week', { view: st.from === 'live' ? 'live' : 'draft' }); return A.closeSheet(); }
  const go = e.target.closest('[data-ig]'); if (go) return open(go.dataset.ig);
  const act = e.target.closest('[data-igact]'); if (act) return void onHomeAct(act.dataset.igact);
  const sh = e.target.closest('[data-igshare]'); if (sh) return void onShareAct(sh.closest('[data-sid]').dataset.sid, sh.dataset.igshare);
  const wk = e.target.closest('[data-wk]'); if (wk) return onWeekAct(wk);
  if (e.target.closest('[data-shop=share]')) return void shareShop();
  if (e.target.id === 'shopRest') { st.rest = e.target.checked; return draw(); }
  const g = e.target.closest('[data-shopgot]'); if (g) { st.got[g.dataset.shopgot] = g.checked; g.closest('.grocery-item')?.classList.toggle('got', g.checked); }
}
