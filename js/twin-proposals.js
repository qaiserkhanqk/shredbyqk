// Typed proposals for the Twin coordinator (25 Dec 2026, Implementation Brief 01 section 4).
// An extension of js/twin-coord.js, not a second engine: a department (or a multi-day plan such as js/trip.js) hands in
// PROPOSALS, each saying who it is from, what it rests on, which dates and fields it touches, why, how sure it is, when
// it lapses and whether the member allowed that kind of joining-up. resolve() then decides, always in this order:
//   1 hard safety   2 clinician   3 coach   4 the member's own explicit choice   5 a supported recent observation
//   6 a softer preference
// A lower rank can never overrule a higher one. Anything written by a language model enters at rank 6 at most, so it
// can never overrule a restriction. Pure: no storage, no clock of its own, no network. Brief 02 can hand in proposals too.
import { DEPARTMENTS } from './twin-coord.js';

export const PROPOSAL_VERSION = 1;
export const BASIS = Object.freeze(['hard-safety', 'clinician', 'coach', 'client-choice', 'observation', 'preference']);
export const KINDS = Object.freeze(['reduce', 'swap', 'add', 'pause', 'note']);
export const UNCERTAINTY = Object.freeze(['low', 'medium', 'high']);
export const CONSENT = Object.freeze(['own', 'granted', 'missing', 'withdrawn']);
export const SOURCES = Object.freeze(['stated', 'measured', 'inferred', 'model']);
const KEY = /^\d{4}-\d{2}-\d{2}$/, rankOf = b => BASIS.indexOf(b);
const txt = (v, n) => (typeof v === 'string' && v.trim() && v.length <= n ? v.trim() : null);

/** Check one proposal. → { ok:true, proposal } (frozen, normalised) or { ok:false, reason }. */
export function proposal(p, { subject = null, now = Date.now() } = {}) {
  const no = reason => ({ ok: false, reason, id: p?.id ?? null });
  if (!p || typeof p !== 'object') return no('not a proposal');
  if (!txt(p.id, 80)) return no('no id');
  if (!DEPARTMENTS.includes(p.dept)) return no('unknown department');
  if (!KINDS.includes(p.kind)) return no('unknown kind');
  if (!BASIS.includes(p.basis)) return no('unknown basis');
  if (subject != null && p.subject !== subject) return no('another member');
  if (!Number.isFinite(p.at) || p.at > now + 60e3) return no('dated in the future');
  if (!Number.isFinite(p.expiresAt) || p.expiresAt <= now) return no('expired');
  if (!KEY.test(p.effective?.from || '') || !KEY.test(p.effective?.to || '') || p.effective.to < p.effective.from) return no('no effective dates');
  if (!Array.isArray(p.fields) || !p.fields.length || !p.fields.every(f => txt(f, 40))) return no('no affected fields');
  if (!txt(p.reason, 200)) return no('no reason');
  if (!txt(p.issue, 60)) return no('no issue');
  if (!UNCERTAINTY.includes(p.uncertainty)) return no('no uncertainty');
  if (!CONSENT.includes(p.consent)) return no('no consent state');
  const ev = Array.isArray(p.evidence) ? p.evidence.filter(e => e && txt(e.what, 120) && SOURCES.includes(e.source)).map(e => ({ what: e.what.trim(), source: e.source, at: Number.isFinite(e.at) ? e.at : null, count: Number.isInteger(e.count) && e.count > 0 ? e.count : 1 })) : [];
  if (!ev.length) return no('no evidence');
  // A model's words are never a restriction or an observation: they rank as a preference, whatever they claim.
  // 27 Dec 2026: 'some', was 'every'. One measured fact beside a model's words no longer lifts the whole suggestion.
  const basis = ev.some(e => e.source === 'model') && rankOf(p.basis) < rankOf('preference') ? 'preference' : p.basis;
  // Something inferred is never certain.
  const uncertainty = (ev.some(e => e.source === 'model') || ev.every(e => e.source === 'inferred')) && p.uncertainty === 'low' ? 'medium' : p.uncertainty;
  return { ok: true, proposal: Object.freeze({ v: PROPOSAL_VERSION, id: p.id.trim(), dept: p.dept, kind: p.kind, basis, issue: p.issue.trim(), subject: p.subject ?? null, at: p.at, expiresAt: p.expiresAt,
    effective: Object.freeze({ from: p.effective.from, to: p.effective.to }), fields: Object.freeze([...new Set(p.fields.map(f => f.trim()))]), reason: p.reason.trim(), uncertainty, consent: p.consent,
    evidence: Object.freeze(ev.map(Object.freeze)), conflicts: Object.freeze([]), ...(p.change !== undefined ? { change: p.change } : {}) }) };
}
const overlap = (a, b) => a.from <= b.to && b.from <= a.to;
const touches = (r, p) => (!r.dept || r.dept === p.dept) && (!r.days || overlap(r.days, p.effective)) && (r.blocks || []).some(b => b === '*' || b === p.kind || p.fields.includes(b));

/**
 * Decide between proposals. restrictions: [{ basis: 'hard-safety'|'clinician'|'coach', why, blocks: ['*'|kind|field], dept?, days?: {from,to} }].
 * → { accepted, withheld: [{ id, dept, why }], priority, reason }. Never throws; a bad proposal is withheld with its reason.
 */
export function resolve(list = [], { restrictions = [], subject = null, now = Date.now() } = {}) {
  const withheld = [], ok = [];
  for (const raw of list) { const r = proposal(raw, { subject, now }); if (r.ok) ok.push(r.proposal); else withheld.push({ id: r.id, dept: raw?.dept ?? null, why: r.reason }); }
  let live = [];
  for (const p of ok) {
    if (p.consent === 'missing' || p.consent === 'withdrawn') { withheld.push({ id: p.id, dept: p.dept, why: p.consent === 'withdrawn' ? 'permission was withdrawn' : 'no permission for this' }); continue; }
    // Restrictions first: safety, then a clinician, then the coach. A proposal of the same or a lower rank cannot pass one.
    const stop = restrictions.filter(r => ['hard-safety', 'clinician', 'coach'].includes(r.basis) && touches(r, p)).sort((a, b) => rankOf(a.basis) - rankOf(b.basis))[0];
    if (stop && rankOf(p.basis) >= rankOf(stop.basis)) { withheld.push({ id: p.id, dept: p.dept, why: stop.why || `held by ${stop.basis}`, by: stop.basis }); continue; }
    live.push(p);
  }
  // Best first: rank, then the surer one, then the earlier one (stable, so the same inputs give the same answer).
  const U = u => UNCERTAINTY.indexOf(u);
  live.sort((a, b) => rankOf(a.basis) - rankOf(b.basis) || U(a.uncertainty) - U(b.uncertainty) || a.at - b.at || (a.id < b.id ? -1 : 1));
  const accepted = [];
  for (const p of live) {
    // The same field on the same dates in the same department can change only one way.
    const clash = accepted.find(a => a.dept === p.dept && overlap(a.effective, p.effective) && a.fields.some(f => p.fields.includes(f)));
    if (clash) { withheld.push({ id: p.id, dept: p.dept, why: `conflicts with ${clash.id}`, conflict: clash.id }); continue; }
    // One reduction per issue, across every department: tiredness must not shorten training AND cut food AND cut steps.
    const twice = p.kind === 'reduce' ? accepted.find(a => a.kind === 'reduce' && a.issue === p.issue && overlap(a.effective, p.effective)) : null;
    if (twice) { withheld.push({ id: p.id, dept: p.dept, why: `already eased for "${p.issue}" by ${twice.dept}`, conflict: twice.id }); continue; }
    accepted.push(p);
  }
  const top = accepted[0] || null;
  return { accepted, withheld, priority: top ? top.id : null, reason: top ? top.reason : null };
}
