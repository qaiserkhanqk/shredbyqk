// What the Twin may remember about one person (25 Dec 2026, Implementation Brief 01 section 4).
// Dated, bounded facts about routines, preferences, nutrition, recovery and performance. Each fact says where it came
// from, how sure it is, how many times it was seen, when it lapses, and can be corrected or deleted by the member.
//   stated    the member said it. Kept as said until they change it or it lapses.
//   inferred  a pattern in their own logs. Needs several different days, is never certain, lapses sooner, and can
//             never become a permanent like or dislike: one skipped breakfast is an offer, not "dislikes breakfast".
// A missing log is NOT an observation: silence never proves someone did not do something.
// Lives in S.twinMemory on the phone only. Sensitive topics are only read back inside their own permitted scope
// (js/twin-consent.js). Pure apart from writing S.twinMemory. Thresholds are judgement [J] unless a source is given.
import { permission, NEVER_JOINED } from './twin-consent.js';
import { localDay } from './local-day.js';

export const MEMORY_VERSION = 1;
export const TOPICS = Object.freeze(['routine', 'preference', 'nutrition', 'recovery', 'performance']);
export const MAX_FACTS = 200;                 // [J] a bound, so the store cannot grow without limit
export const STATED_DAYS = 365;               // [J] a stated fact is asked again after a year
export const INFERRED_DAYS = 60;              // [J] a pattern lapses unless it keeps being seen
export const PATTERN_MIN_DAYS = 3;            // [J] different days before a pattern is a fact at all
export const PATTERN_WINDOW_DAYS = 21;        // [J] …within three weeks
export const INFERRED_MAX_CONFIDENCE = 0.7;   // [J] a pattern is never certain
const DAY = 864e5, KEY = /^[a-z][a-z0-9-]{1,40}$/, DAYKEY = /^\d{4}-\d{2}-\d{2}$/;
const store = S => (S.twinMemory && S.twinMemory.v === MEMORY_VERSION ? S.twinMemory : (S.twinMemory = { v: MEMORY_VERSION, facts: [], seen: {}, forgotten: {} }));
const clean = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 120) : typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'boolean' ? v : null);
const live = (f, now) => !f.deletedAt && f.expiresAt > now;

/**
 * The member told us something. → { ok, fact } | { ok:false, reason }.
 * fact: { topic, key, value, scope? } (scope: a permission category when the fact is sensitive, e.g. 'sleep', 'food', 'mind').
 */
export function remember(S, fact = {}, now = Date.now()) {
  if (!TOPICS.includes(fact.topic)) return { ok: false, reason: 'unknown topic' };
  if (!KEY.test(fact.key || '')) return { ok: false, reason: 'no key' };
  const value = clean(fact.value); if (value === null || value === '') return { ok: false, reason: 'no value' };
  if (fact.scope && NEVER_JOINED.includes(fact.scope)) return { ok: false, reason: 'this topic is never joined up' };
  const M = store(S), old = M.facts.find(f => f.key === fact.key && !f.deletedAt);
  const rec = { id: old?.id || `f:${fact.key}:${now}`, topic: fact.topic, key: fact.key, value, source: 'stated', confidence: 1, evidence: (old?.source === 'stated' ? old.evidence : 0) + 1,
    firstAt: old?.source === 'stated' ? old.firstAt : now, lastAt: now, expiresAt: now + STATED_DAYS * DAY, ...(fact.scope ? { scope: fact.scope } : {}) };
  M.facts = [...M.facts.filter(f => f !== old), rec]; delete M.forgotten[fact.key];
  bound(M, now); return { ok: true, fact: rec };
}
/**
 * Something was seen in the member's own record on a day. source must be 'log' or 'measured'; 'missing-log' is refused.
 * → { ok, offer, fact|null }: offer is true from the first sighting (the app may ASK), fact only once it is a pattern.
 */
export function observe(S, obs = {}, now = Date.now()) {
  if (obs.source === 'missing-log' || obs.source === 'silence') return { ok: false, reason: 'a missing log is not evidence', offer: false, fact: null };
  if (!['log', 'measured'].includes(obs.source)) return { ok: false, reason: 'unknown source', offer: false, fact: null };
  if (!TOPICS.includes(obs.topic) || !KEY.test(obs.key || '') || !DAYKEY.test(obs.day || '')) return { ok: false, reason: 'not an observation', offer: false, fact: null };
  if (obs.scope && NEVER_JOINED.includes(obs.scope)) return { ok: false, reason: 'this topic is never joined up', offer: false, fact: null };
  const M = store(S);
  if (M.forgotten[obs.key] && now - M.forgotten[obs.key] < INFERRED_DAYS * DAY) return { ok: true, offer: false, fact: null, why: 'the member asked to forget this' };
  const cut = localDay(now - PATTERN_WINDOW_DAYS * DAY); // the phone's own day, like obs.day (26 Dec 2026)
  const days = [...new Set([...(M.seen[obs.key] || []), obs.day])].filter(d => d >= cut).sort(); M.seen[obs.key] = days.slice(-PATTERN_WINDOW_DAYS);
  const stated = M.facts.find(f => f.key === obs.key && f.source === 'stated' && live(f, now));
  if (stated) return { ok: true, offer: false, fact: stated, why: 'the member already said' }; // what they said stands
  if (days.length < PATTERN_MIN_DAYS) return { ok: true, offer: true, fact: null, days: days.length };
  const old = M.facts.find(f => f.key === obs.key && !f.deletedAt);
  const rec = { id: old?.id || `f:${obs.key}:${now}`, topic: obs.topic, key: obs.key, value: 'sometimes', source: 'inferred', confidence: Math.min(INFERRED_MAX_CONFIDENCE, +(0.3 + 0.1 * days.length).toFixed(2)), evidence: days.length,
    firstAt: old?.firstAt || now, lastAt: now, expiresAt: now + INFERRED_DAYS * DAY, ...(obs.scope ? { scope: obs.scope } : {}) };
  M.facts = [...M.facts.filter(f => f !== old), rec]; bound(M, now);
  return { ok: true, offer: true, fact: rec, days: days.length };
}
/** The member corrects a fact: it becomes what they said (stated), whatever it was. */
export function correct(S, id, value, now = Date.now()) {
  const M = store(S), f = M.facts.find(x => x.id === id && !x.deletedAt); if (!f) return { ok: false, reason: 'not found' };
  return remember(S, { topic: f.topic, key: f.key, value, scope: f.scope }, now);
}
/** The member deletes a fact. It is removed, and the same pattern is not re-learned for a while. */
export function forget(S, id, now = Date.now()) {
  const M = store(S), f = M.facts.find(x => x.id === id); if (!f) return { ok: false, reason: 'not found' };
  M.facts = M.facts.filter(x => x !== f); delete M.seen[f.key]; M.forgotten[f.key] = now; return { ok: true };
}
export function forgetAll(S) { S.twinMemory = { v: MEMORY_VERSION, facts: [], seen: {}, forgotten: {} }; return { ok: true }; }
/** What may be used now: not lapsed, not deleted, and a scoped fact only when the member allowed that category. */
export function recall(S, { now = Date.now(), topic = null } = {}) {
  const M = store(S), cats = permission(S)?.cats || {};
  return M.facts.filter(f => live(f, now) && (!topic || f.topic === topic) && (!f.scope || cats[f.scope] === true)).map(f => ({ ...f }));
}
/** Everything held, for the member's own "what do you remember about me" list (scoped facts included: it is theirs). */
export const listAll = (S, now = Date.now()) => store(S).facts.filter(f => live(f, now)).map(f => ({ ...f, how: f.source === 'stated' ? 'You told me' : `Seen on ${f.evidence} days` }));
function bound(M, now) {
  M.facts = M.facts.filter(f => live(f, now));
  if (M.facts.length > MAX_FACTS) M.facts = M.facts.sort((a, b) => (a.source === b.source ? b.lastAt - a.lastAt : a.source === 'stated' ? -1 : 1)).slice(0, MAX_FACTS); // stated facts are kept first
  for (const k of Object.keys(M.forgotten)) if (now - M.forgotten[k] > INFERRED_DAYS * DAY) delete M.forgotten[k];
}
