// Shares from Instagram, as the phone keeps them (QK brief 02 sections 2, 4 and 7, 25 Dec 2026). Pure.
//
// The server holds only the source and the facts read from it. Everything personal is decided here, on the phone:
// what each share becomes for THIS person (js/recipe-outcome.js), whether it is a favourite, what they said about it.
// None of that is sent back. Stored under S.food.ig so it travels, exports and deletes with the rest of Food.
//
//   S.food.ig = { v, account, consent (js/owner.js record), link: { state, hint, code?, expiresAt?, at },
//                 syncAt, shares: { [sid]: { sid, src, at, ver, fp, state, reason, x, title, via, updatedAt,
//                                            o (outcome), oFp, fav, pin, never, skipWeek, fb: [{ t, at }] } } }
//
// Two rules that the tests hold:
//   • A late import never changes an approved week or an open preview. This file never touches S.food.week or
//     S.food.weekDraft; a new share is offered for the NEXT plan.
//   • A share belongs to the account that received it. Another account on this phone sees none of them.
import { consentOf, consentSet, accountKey } from './owner.js';
import { resolve, OUTCOME_VERSION } from './recipe-outcome.js';
import { productOf, recipeTotals } from './recipe-ref.js';

export const IG_STORE_VERSION = 1;
export const IG_CONSENT_TEXT = 'Connect your Instagram to QK so recipes you send to QK\'s inbox appear here. QK receives only what you send in that chat: the post\'s link and its caption. QK never asks for your Instagram password and cannot see your saved posts, your other messages or your followers. Your allergies, targets and plan stay on this phone and are never sent with a recipe. You can disconnect and delete what was imported at any time.';
export const FEEDBACK = Object.freeze(['made-it', 'could-not-cook', 'not-this-week', 'never']);
const fresh = () => ({ v: IG_STORE_VERSION, account: null, consent: null, link: { state: 'none' }, syncAt: 0, shares: {} });
/** The stored block (made if absent). */
export const igOf = S => { const f = (S.food ||= {}); if (!f.ig || f.ig.v !== IG_STORE_VERSION) f.ig = fresh(); return f.ig; };
export const igPeek = S => (S?.food?.ig?.v === IG_STORE_VERSION ? S.food.ig : null);
const fpOf = c => JSON.stringify([OUTCOME_VERSION, c.rules?.diet, [...(c.rules?.avoid || [])].sort(), [...(c.rules?.noTags || [])].sort(), !!c.rules?.showNonHalal, [...(c.dislikes || [])].sort(), c.answers?.where]);

/* ---------- Consent and the link ---------- */
export const consentState = (S, uid) => consentOf(igPeek(S)?.consent, uid);           // 'yes' | 'no' | 'unconfirmed'
export function setConsent(S, uid, yes, now) { const g = igOf(S); g.consent = consentSet(g.consent, uid, yes, now); if (yes) g.account = accountKey(uid); return consentState(S, uid); }
/** Is this account the one the shares on this phone belong to? */
export const mine = (S, uid) => { const g = igPeek(S); return !!g && !!uid && g.account === accountKey(uid) && consentState(S, uid) === 'yes'; };
/** Record what the server says about the link ({ state, hint, expiresAt }) or a code just issued. */
export function setLink(S, uid, link, now) {
  if (!mine(S, uid)) return false;
  const g = igOf(S), ok = ['none', 'code', 'pending', 'connected', 'collision'].includes(link?.state) ? link.state : 'none';
  g.link = { state: ok, hint: typeof link.hint === 'string' ? link.hint.slice(0, 8) : null, code: ok === 'code' && typeof link.code === 'string' ? link.code.slice(0, 16) : null, expiresAt: Number.isFinite(link.expiresAt) ? link.expiresAt : null, at: now };
  return true;
}
/** A code on screen is only good until it expires. */
export const liveCode = (S, now) => { const l = igPeek(S)?.link; return l?.state === 'code' && l.code && l.expiresAt > now ? l : null; };

/* ---------- Taking what the server has ---------- */
const cleanShare = s => (s && typeof s.sid === 'string' && /^[\w-]{1,64}$/.test(s.sid) && Number.isFinite(s.ver) ? {
  sid: s.sid, src: { type: s.src?.type === 'ig_reel' ? 'ig_reel' : 'ig_post', link: typeof s.src?.link === 'string' && /^https:\/\/www\.instagram\.com\//.test(s.src.link) ? s.src.link.slice(0, 200) : null },
  at: +s.at || 0, ver: s.ver, fp: String(s.fp || '').slice(0, 80), state: String(s.state || ''), reason: s.reason ? String(s.reason).slice(0, 60) : null,
  x: s.x && typeof s.x === 'object' ? s.x : null, title: typeof s.title === 'string' ? s.title.slice(0, 120) : null, via: s.via === 'transfer' ? 'transfer' : 'dm', updatedAt: +s.updatedAt || 0,
} : null);
/**
 * Merge a /list answer. c: the member's constraints now (js/weekplan.js constraints(S)).
 * Returns { ok, added, changed, removed, newReady: [sid] } or { ok: false, why }.
 * The same share arriving twice changes nothing. A newer version replaces the older facts and is resolved again;
 * what the person said about it (favourite, "never") is kept. Removed or revoked shares leave the list.
 */
export function applySync(S, payload, { uid, c, now }) {
  if (!mine(S, uid)) return { ok: false, why: 'not-this-account' };
  if (!payload || !Array.isArray(payload.shares)) return { ok: false, why: 'bad-answer' };
  const g = igOf(S), fp = fpOf(c), out = { ok: true, added: 0, changed: 0, removed: 0, newReady: [] };
  for (const raw of payload.shares.slice(0, 2000)) {
    const s = cleanShare(raw); if (!s) continue;
    const had = g.shares[s.sid];
    if (s.state === 'removed' || s.state === 'revoked') { if (had) { delete g.shares[s.sid]; out.removed++; } continue; }
    if (had && had.ver === s.ver && had.fp === s.fp && had.state === s.state && had.updatedAt >= s.updatedAt) continue;   // nothing new
    const o = resolve(s, c), wasReady = had?.o && (had.o.k === 'A' || had.o.k === 'B');
    g.shares[s.sid] = { ...s, o, oFp: fp, fav: !!had?.fav, pin: !!had?.pin, never: !!had?.never, skipWeek: had?.skipWeek || null, fb: had?.fb || [] };
    if (had) out.changed++; else out.added++;
    if ((o.k === 'A' || o.k === 'B') && !wasReady) out.newReady.push(s.sid);
  }
  if (Number.isFinite(payload.at)) g.syncAt = Math.max(g.syncAt || 0, payload.at);
  return out;
}
/** The member's rules changed (an allergy added, halal setting, a food refused): every share is decided again.
 *  Returns how many changed outcome. */
export function resolveAgain(S, c) {
  const g = igPeek(S); if (!g) return 0;
  const fp = fpOf(c); let n = 0;
  for (const s of Object.values(g.shares)) { if (s.oFp === fp) continue; const o = resolve(s, c); if (o.k !== s.o?.k || o.reason !== s.o?.reason) n++; s.o = o; s.oFp = fp; }
  return n;
}

/* ---------- What the person says about a share ---------- */
export function setFav(S, sid, on) { const s = igPeek(S)?.shares[sid]; if (!s) return false; s.fav = !!on; return true; }
export function setPin(S, sid, on) { const s = igPeek(S)?.shares[sid]; if (!s || !(s.o?.k === 'A' || s.o?.k === 'B')) return false; s.pin = !!on; return true; }
/** kind: 'made-it' | 'could-not-cook' | 'not-this-week' | 'never'. weekStart: the week "not this week" refers to. */
export function feedback(S, sid, kind, { now, weekStart = null } = {}) {
  const s = igPeek(S)?.shares[sid]; if (!s || !FEEDBACK.includes(kind)) return false;
  s.fb = [...(s.fb || []), { t: kind, at: now }].slice(-20);
  if (kind === 'never') { s.never = true; s.pin = false; s.fav = false; }
  if (kind === 'not-this-week') s.skipWeek = weekStart;
  if (kind === 'could-not-cook') s.pin = false;
  return true;
}
export function undoNever(S, sid) { const s = igPeek(S)?.shares[sid]; if (!s) return false; s.never = false; return true; }
export function removeShare(S, sid) { const g = igPeek(S); if (!g?.shares[sid]) return false; delete g.shares[sid]; return true; }
/** Times they actually had it: "made it" said, or the recipe logged from the plan. */
export function cookedCount(S, s) {
  const said = (s.fb || []).filter(f => f.t === 'made-it').length, could = (s.fb || []).filter(f => f.t === 'could-not-cook').length;
  const code = s.o?.ref ? productOf(s.o.ref).code : null;
  const logged = code ? new Set((S.food?.log || []).filter(e => e.ref?.t === 'bc' && e.ref.id === code).map(e => new Date(e.at).toDateString())).size : 0;
  return Math.max(0, said + logged - could);
}

/* ---------- Reading ---------- */
/** For the list in Nutrition: ready (A), versions (B), ideas (C), blocked (D), waiting (still being read), newest first. */
export function groups(S, uid) {
  const out = { ready: [], versions: [], ideas: [], blocked: [], waiting: [] };
  if (!mine(S, uid)) return out;
  for (const s of Object.values(igPeek(S).shares).sort((a, b) => b.at - a.at || (a.sid < b.sid ? -1 : 1))) {
    if (['received', 'extracting', 'retrying'].includes(s.state)) out.waiting.push(s);
    else if (s.o?.k === 'A') out.ready.push(s); else if (s.o?.k === 'B') out.versions.push(s); else if (s.o?.k === 'D') out.blocked.push(s); else out.ideas.push(s);
  }
  return out;
}
/** The planner's pool (js/weekplan.js rankPool): eligible choices only, each share once. */
export function pool(S, uid) {
  if (!mine(S, uid)) return [];
  const g = groups(S, uid);
  return [...g.ready, ...g.versions].map(s => ({ sid: s.sid, k: s.o.k, ...(s.o.k === 'A' ? { ref: s.o.ref } : { foodId: s.o.foodId }), kind: s.o.kind, title: s.o.ref?.name || s.title || null, at: s.at, fav: s.fav, pin: s.pin, never: s.never, skipWeek: s.skipWeek, cooked: cookedCount(S, s), prepMinutes: s.o.prepMinutes ?? null }));
}
/** One line of numbers for a measured recipe, per serving. */
export const perServing = s => (s?.o?.k === 'A' && s.o.ref ? recipeTotals(s.o.ref).perServing : null);
/** Products for the measured recipes, to register with the food engine so "Ate it" logs them like any other food. */
export const products = (S, uid) => (mine(S, uid) ? groups(S, uid).ready.map(s => productOf(s.o.ref)) : []);
export const counts = (S, uid) => { const g = groups(S, uid); return { ready: g.ready.length, versions: g.versions.length, ideas: g.ideas.length, blocked: g.blocked.length, waiting: g.waiting.length }; };

/* ---------- Leaving ---------- */
/** Disconnect on this phone. deleteShares also forgets what was imported (recipes already in an approved week stay
 *  in that week: they are part of the plan the person approved, and carry their own numbers). */
export function disconnect(S, { deleteShares = false } = {}) {
  const g = igPeek(S); if (!g) return false;
  g.link = { state: 'none' }; g.syncAt = 0;
  if (deleteShares) g.shares = {};
  return true;
}
/** Everything held here about this feature, for the person's own export. */
export function exportData(S, uid) {
  const g = igPeek(S); if (!g || !mine(S, uid)) return null;
  return { v: IG_STORE_VERSION, link: { state: g.link?.state || 'none', hint: g.link?.hint || null }, shares: Object.values(g.shares).map(s => ({ sid: s.sid, source: s.src, receivedAt: s.at, version: s.ver, state: s.state, outcome: s.o?.k || null, reason: s.o?.reason || s.reason || null, facts: s.x, favourite: s.fav, pinned: s.pin, never: s.never, feedback: s.fb })) };
}
