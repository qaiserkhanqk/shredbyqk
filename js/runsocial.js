// Social for runs: activity feed, kudos and comments, clubs, challenges, blocking and reporting, and the safety beacon
// (timed, revocable live location to chosen contacts). Everything that involves other people needs QK's server and a
// switch (S.prefs.runCloud); both are off by default, so the app works as a personal feed until then.
// Server side: supabase/migrations/20261210_hybrid_runs.sql (tables and row-level security).
// Pure where it can be; unit tested (tests/runtrack.test.mjs).
import { cloudOn } from './cloud-config.js';
import { canShareLocation } from './runprivacy.js';

export const CLUBS = Object.freeze([
  { id: 'qk-hybrid', name: 'QK Hybrid Club', sub: 'Running and lifting with QK\'s clients' },
  { id: 'qk-run', name: 'QK Run Club', sub: 'Easy runs, long runs, race days' },
]);
/** Social features run only with the server set up AND the person's own switch on. */
export const socialOn = S => cloudOn() && S?.prefs?.runCloud === true;
const SOC = S => (S.runSocial ||= { kudos: {}, comments: {}, clubs: [], blocked: [], reports: [], beacon: null, following: [] });

/** The feed: your runs (and, with the server on, people you follow and your club). Blocked people never appear. */
export function feed(S, others = []) {
  const s = SOC(S), mine = (S.runs || []).map(r => ({ ...r, who: 'You', mine: true }));
  const theirs = others.filter(o => !s.blocked.includes(o.user));
  return [...mine, ...theirs].sort((a, b) => b.at - a.at).map(r => ({ ...r, kudos: (s.kudos[r.id] || []).length, comments: s.comments[r.id] || [] }));
}
export function giveKudos(S, runId, from = 'me') { const s = SOC(S), k = (s.kudos[runId] ||= []); if (!k.includes(from)) k.push(from); return k.length; }
export function addComment(S, runId, text, from = 'me') {
  const t = String(text || '').trim().slice(0, 500); if (!t) return null;
  const c = { from, text: t, at: Date.now() }; (SOC(S).comments[runId] ||= []).push(c); return c;
}
export function block(S, user) { const s = SOC(S); if (!s.blocked.includes(user)) s.blocked.push(user); s.following = s.following.filter(u => u !== user); }
export function report(S, { user, runId, reason }) { const r = { user, runId, reason: String(reason || '').slice(0, 300), at: Date.now() }; SOC(S).reports.push(r); return r; }
export function joinClub(S, id) { const s = SOC(S); if (CLUBS.some(c => c.id === id) && !s.clubs.includes(id)) s.clubs.push(id); return s.clubs; }
export function leaveClub(S, id) { const s = SOC(S); s.clubs = s.clubs.filter(c => c !== id); return s.clubs; }

/* ---------- Safety beacon ---------- */
export const BEACON = Object.freeze({ MAX_CONTACTS: 3, MAX_MINUTES: 240 });
/** Start a beacon: up to 3 contacts, a time limit, a random token. Adults only (location). */
export function startBeacon(S, { contacts = [], minutes = 90, now = Date.now(), rng = Math.random } = {}) {
  if (!canShareLocation(S.profile)) return { error: 'Location sharing is for over-18s.' };
  const list = contacts.map(c => String(c).trim()).filter(Boolean).slice(0, BEACON.MAX_CONTACTS); if (!list.length) return { error: 'Add at least one contact.' };
  const token = Array.from({ length: 24 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(rng() * 32)]).join('');
  const b = { token, contacts: list, startedAt: now, expiresAt: now + Math.min(BEACON.MAX_MINUTES, Math.max(10, minutes)) * 60e3, revoked: false };
  SOC(S).beacon = b; return b;
}
export const beaconLive = (S, now = Date.now()) => { const b = SOC(S).beacon; return !!(b && !b.revoked && now < b.expiresAt); };
export function stopBeacon(S) { const b = SOC(S).beacon; if (b) b.revoked = true; return b; }
