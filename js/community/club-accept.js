// Accepting a club response, once (Implementation Brief 03 §04–05). Explicit taps only: nothing here runs by itself.
//
// Order, and why:
//   1. read today's facts again and work the option out again (a restriction, a lock, a started workout, another
//      account or another day since the preview means: stop, nothing written);
//   2. reserve the one use on the server with an opaque key this phone made. The server learns "this member used this
//      response", never what the change was. A second phone gets "used". The same phone asking again (a lost reply)
//      gets the same yes;
//   3. read the facts a THIRD time (the network call took time) and stop if anything moved;
//   4. apply through the existing path: js/decision.js timeProposal → applyTime, or js/barrier.js applyToday;
//   5. tell the server it is settled. If that reply is lost the change still stands and settle() finishes it later.
// Offline at step 2: nothing is applied, the member is pointed to their own "Short on time?" (which needs no network),
// and a later try needs a fresh tap.
import * as D from '../decision.js';
import * as BRK from '../barrier.js';
import * as C from './club.js';
import { note } from './change-review.js';

const newKey = () => { try { return globalThis.crypto.randomUUID().replace(/-/g, ''); } catch { return `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`; } };

/**
 * X: { S (getter or object), facts(), api, persist(), now?(), key?() }.  pick: { minutes? }.
 * Returns { ok:true, change?, already?, pendingCommit? } or { ok:false, reason, option?, personal? } with nothing changed.
 * reasons: 'not-live' | 'used' | 'offline' | 'account' | 'stale' | a club code | whatever option() gave (rest, restricted, …).
 */
export async function accept(X, response, pick = {}) {
  const getS = () => (typeof X.S === 'function' ? X.S() : X.S), now = () => (X.now ? X.now() : Date.now());
  let S = getS(); const rid = response?.id;
  if (!rid || !C.usable(response)) return { ok: false, reason: 'not-live' };
  const had = C.peek(S).ops[rid];
  if (had && (had.state === 'applied' || had.state === 'committed')) return { ok: true, already: true };
  if (had?.state === 'elsewhere') return { ok: false, reason: 'used' };
  // 1 · the option, worked out now
  let f = X.facts(), o = C.option(S, f, response, pick.minutes ?? null);
  if (o.kind !== 'preview') return { ok: false, reason: o.reason || o.kind, option: o };
  const account = f.member, day = f.day, minutes = o.minutes ?? null, what = o.what;
  // 2 · reserve the one use
  const st = C.state(S), op = st.ops[rid]?.op || (X.key ? X.key() : newKey());
  st.ops[rid] = { op, state: 'reserving', at: now(), account, v: response.version || 1 }; X.persist();
  let r;
  try { r = await X.api.reserve(rid, op); }
  catch (e) {
    S = getS();
    if (e?.offline) return { ok: false, reason: 'offline', personal: true }; // the key is kept: a later tap asks again with the same key
    if (C.peek(S).ops[rid]?.op === op) { delete S.club.ops[rid]; X.persist(); }
    return { ok: false, reason: e?.code || 'unknown' };
  }
  S = getS();
  if (X.facts()?.member !== account || C.peek(S).ops[rid]?.op !== op) return { ok: false, reason: 'account' }; // another person signed in while we waited
  if (!r?.ok) { C.state(S).ops[rid] = { ...S.club.ops[rid], state: 'elsewhere' }; X.persist(); return { ok: false, reason: 'used' }; }
  if (r.committed) { C.state(S).ops[rid] = { ...S.club.ops[rid], state: 'committed' }; X.persist(); return { ok: true, already: true }; }
  // 3 · everything again, at the moment of the write
  f = X.facts(); o = C.option(S, f, response, minutes);
  if (!f || f.day !== day || o.kind !== 'preview' || o.what !== what || (minutes != null && o.minutes !== minutes)) return { ok: false, reason: 'stale', option: o };
  // 4 · the existing path
  const t = now(); let change = null;
  if (what === 'time') {
    const ds = D.state(S), before = ds.pending || null, ctx = { ...C.ctxOf(f), now: t };
    const pr = D.timeProposal(S, minutes, ctx);
    if (!pr.ok) { ds.pending = before; return { ok: false, reason: 'stale' }; }
    const a = D.applyTime(S, pr.proposal, 'accept', ctx);
    if (!a.ok) { ds.pending = before; X.persist(); return { ok: false, reason: a.reason === 'restricted' ? 'restricted' : 'stale' }; }
    change = a.change;
  } else {
    const p = BRK.proposal(S, 'place', { scope: 'today', now: t });
    const a = p.kind === 'exception' ? BRK.applyToday(S, p, t) : { ok: false };
    if (!a.ok) return { ok: false, reason: 'stale' };
    change = { id: `kit:${day}:${t}`, at: t, day, op: 'kit', decision: 'accept' };
  }
  C.state(S).ops[rid] = { ...S.club.ops[rid], state: 'applied', day, what, changeId: change?.id || null, appliedAt: t };
  note(S, { changeId: change?.id || `club:${rid}`, source: 'coach-response', ref: rid, version: response.version || 1, scope: 'day', day, what, intent: what === 'time' ? 'fit today\'s session into the time you had' : 'train with the kit you had', at: t });
  C.prune(S, t); X.persist();
  // 5 · settle
  const done = await settleOne(X, rid);
  try { await X.api.measure(rid, 'accepted'); } catch { /* counted only for members who chose to be counted; a miss changes nothing */ }
  return { ok: true, change, pendingCommit: !done };
}
async function settleOne(X, rid) {
  const S = typeof X.S === 'function' ? X.S() : X.S, o = C.peek(S).ops[rid];
  if (!o || o.state !== 'applied') return o?.state === 'committed';
  try { const r = await X.api.commit(rid, o.op); if (r?.ok) { C.state(S).ops[rid] = { ...S.club.ops[rid], state: 'committed' }; X.persist(); return true; } } catch { /* later */ }
  return false;
}
/** Finish any use whose "settled" reply was lost. Called when Community opens. Applies nothing. */
export async function settle(X) {
  const S = typeof X.S === 'function' ? X.S() : X.S; let n = 0;
  for (const rid of Object.keys(C.peek(S).ops)) if (C.peek(S).ops[rid].state === 'applied' && C.peek(S).ops[rid].account === X.facts()?.member && await settleOne(X, rid)) n++;
  return n;
}
/** Decline: "Keep my plan". Nothing is reserved, nothing is written. */
export const keepPlan = () => ({ ok: true, kept: true });
