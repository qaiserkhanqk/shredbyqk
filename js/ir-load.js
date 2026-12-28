// Injury & Recovery brief §03 detail 9 and §05 F (QK, 25 Dec 2026), care helper: sport and training done OUTSIDE the
// app, counted once with gym and rehab work. Pure: no DOM, no storage, no network. Tests: tests/ir-care.test.mjs.
//
// What this file is: fields and arithmetic. It adds up what the member reports.
// What it is not: a return-to-sport rule. It holds no workload ceiling, no spike rule and no bowling limit, because no
// clinician has signed values for this population (workloadFlag always returns { flag: null, why: 'no-signed-values' }).
// It never clears anyone for sport, and nothing here creates or changes an exercise or a dose.
// Concussion: any reported knock to the head with a concussion sign goes to the medical route. No same-day return.
// The athlete cannot clear themselves; only a verified professional's record can (js/ir-service.js).
const DAY = 864e5;
import { saysSession } from './record-void.js'; // a pain note is not a bout of work (27 Dec 2026)
export const SPORT_KINDS = Object.freeze(['nets', 'match', 'training', 'other']);
export const INTENSITY = Object.freeze(['easy', 'moderate', 'hard']);
export const CRICKET_ROLES = Object.freeze(['batter', 'pace-bowler', 'spin-bowler', 'all-rounder', 'wicketkeeper']);
export const RUN_UPS = Object.freeze(['short', 'full']);
export const DEDUPE_WINDOW_MIN = 45; // [J] an app-recorded session that starts within this many minutes of a reported one is the same work

const int = (v, lo, hi) => (Number.isFinite(+v) && v !== '' && v != null ? Math.max(lo, Math.min(hi, Math.round(+v))) : null);
const pick = (v, list) => (list.includes(v) ? v : null);
const store = S => ((S.rehab ||= {}).external ||= []);

/**
 * One reported bout. Unknown stays null; nothing is guessed. Cricket fields are kept only for cricket.
 * e: { sport, kind, minutes, intensity, at?, cricket?: { role, runUp, bowled, deliveries, spells, ballsPerSpell, restDays } }
 */
export function externalEntry(e = {}, { now = Date.now(), member = null, episode = null } = {}) {
  const sport = String(e.sport || '').replace(/\s+/g, ' ').trim().slice(0, 40).toLowerCase();
  if (!sport) return { ok: false, why: 'sport' };
  const minutes = int(e.minutes, 1, 600), kind = pick(e.kind, SPORT_KINDS), intensity = pick(e.intensity, INTENSITY);
  if (minutes == null && !(sport === 'cricket' && int(e.cricket?.deliveries, 1, 600) != null)) return { ok: false, why: 'minutes' };
  const at = Number.isFinite(e.at) && e.at <= now ? e.at : now;
  const row = { id: `x_${at}_${sport}`, at, member, episode, source: 'member-report', sport, kind, minutes, intensity };
  if (sport === 'cricket') {
    const c = e.cricket || {};
    row.cricket = { role: pick(c.role, CRICKET_ROLES), runUp: pick(c.runUp, RUN_UPS), bowled: c.bowled === true ? true : c.bowled === false ? false : null,
      deliveries: int(c.deliveries, 0, 600), spells: int(c.spells, 0, 30), ballsPerSpell: int(c.ballsPerSpell, 0, 120), restDays: int(c.restDays, 0, 60) };
  }
  return { ok: true, row };
}
/** Save a bout. The same id (same minute, same sport) replaces instead of adding, so a double tap counts once. */
export function addExternal(S, e, opts) {
  const r = externalEntry(e, opts); if (!r.ok) return r;
  const list = store(S), i = list.findIndex(x => x.id === r.row.id);
  if (i >= 0) list[i] = r.row; else list.push(r.row);
  return r;
}

/* ---------- One combined load, each piece of work counted once ---------- */
const dayOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/**
 * Every bout in [from, to): gym sets grouped into one session per day, rehab check-in days, and reported sport.
 * A reported bout that an app record already covers (same day, start within DEDUPE_WINDOW_MIN, or the entry is linked
 * to it) is dropped from the count and listed under `duplicates`, so nothing is counted twice.
 * → { bouts: [{ at, source, kind, minutes }], duplicates, byDay: { [dayStart]: n }, minutes, unknownMinutes }
 */
export function combinedLoad(S = {}, { from = 0, to = Date.now() } = {}) {
  const inWin = t => Number.isFinite(t) && t >= from && t < to, bouts = [], duplicates = [];
  const gymDays = new Map();
  for (const s of S.sessions || []) if (s && inWin(s.at) && !s.demo) { const d = dayOf(s.at), g = gymDays.get(d) || { first: s.at, last: s.at, rehab: true }; g.first = Math.min(g.first, s.at); g.last = Math.max(g.last, s.at); g.rehab = g.rehab && s.rehab === true; gymDays.set(d, g); }
  for (const [, g] of gymDays) bouts.push({ at: g.first, end: g.last, source: g.rehab ? 'rehab' : 'gym', kind: 'session', minutes: Math.max(1, Math.round((g.last - g.first) / 6e4)) || null });
  // Rehab check-in days with no recorded set that day (the session was done off-camera): one bout, minutes unknown.
  const plans = [S.rehab?.active, ...(S.rehab?.episodes?.others || []), ...(S.rehab?.history || [])].filter(Boolean);
  const seen = new Set([...gymDays.keys()]);
  for (const p of plans) for (const k of p.checkins || []) if (saysSession(k) && inWin(k.at)) { const d = dayOf(k.at); if (seen.has(d)) continue; seen.add(d); bouts.push({ at: k.at, end: k.at, source: 'rehab', kind: 'session', minutes: null }); }
  for (const x of S.rehab?.external || []) {
    if (!x || !inWin(x.at)) continue;
    const twin = bouts.find(b => b.source !== 'sport' && (x.linked === b.at || (dayOf(b.at) === dayOf(x.at) && x.at >= b.at - DEDUPE_WINDOW_MIN * 6e4 && x.at <= (b.end ?? b.at) + DEDUPE_WINDOW_MIN * 6e4)));
    const same = bouts.find(b => b.source === 'sport' && b.id === x.id);
    if (twin || same) { duplicates.push({ id: x.id, of: (twin || same).source }); continue; }
    bouts.push({ id: x.id, at: x.at, end: x.at + (x.minutes || 0) * 6e4, source: 'sport', kind: x.kind, sport: x.sport, minutes: x.minutes ?? null, intensity: x.intensity ?? null });
  }
  bouts.sort((a, b) => a.at - b.at);
  const byDay = {}; let minutes = 0, unknownMinutes = 0;
  for (const b of bouts) { byDay[dayOf(b.at)] = (byDay[dayOf(b.at)] || 0) + 1; if (b.minutes == null) unknownMinutes++; else minutes += b.minutes; }
  return { bouts, duplicates, byDay, minutes, unknownMinutes };
}

/* ---------- Cricket ---------- */
/** Bowling totals over the last `days` (default 7). Counts only; restDays is the latest reported value. */
export function cricketWorkload(S = {}, { now = Date.now(), days = 7 } = {}) {
  const rows = (S.rehab?.external || []).filter(x => x?.sport === 'cricket' && x.at > now - days * DAY && x.at <= now).sort((a, b) => a.at - b.at);
  const sum = k => rows.reduce((n, x) => n + (x.cricket?.[k] || 0), 0);
  const bowlDays = new Set(rows.filter(x => x.cricket?.bowled === true || (x.cricket?.deliveries || 0) > 0).map(x => dayOf(x.at)));
  const last = rows[rows.length - 1]?.cricket || {};
  return { days, sessions: rows.length, nets: rows.filter(x => x.kind === 'nets').length, matches: rows.filter(x => x.kind === 'match').length,
    deliveries: sum('deliveries'), spells: sum('spells'), longestSpell: Math.max(0, ...rows.map(x => x.cricket?.ballsPerSpell || 0)),
    bowlingDays: bowlDays.size, restDays: last.restDays ?? null, role: last.role ?? null, runUp: last.runUp ?? null,
    hardSessions: rows.filter(x => x.intensity === 'hard').length };
}
/** No ceiling is signed, so the app raises no workload flag of its own and changes nothing. The mechanism is here. */
export function workloadFlag(/* totals, signedLimits */ _t, signed = null) {
  if (!signed?.signOff) return { flag: null, why: 'no-signed-values', automation: false };
  return { flag: null, why: 'not-enabled', automation: false }; // a signed limit still needs the switch (irSportLoadRules, off)
}

/* ---------- Concussion ---------- */
export const CONCUSSION_ROUTE = Object.freeze({ route: 'medical', level: 'urgent', sameDayReturn: false, selfClear: false, exercise: 'off' });
/** A reported knock to the head: always the medical route. Recorded on the member, not on one injury. */
export function reportHeadKnock(S, { now = Date.now(), member = null } = {}) {
  ((S.rehab ||= {}).head ||= []).push({ at: now, member, source: 'member-report', cleared: null });
  return { ...CONCUSSION_ROUTE };
}
/**
 * May this member go back to sport after a reported head knock? Only a clearance recorded by a VERIFIED professional
 * dated after the knock, and never on the same calendar day. The member's own "I feel fine" is not an input.
 */
export function headReturn(S = {}, { now = Date.now() } = {}) {
  const k = (S.rehab?.head || []).slice(-1)[0];
  if (!k) return { ok: true, why: null };
  if (dayOf(k.at) === dayOf(now)) return { ok: false, why: 'same-day' };
  const c = k.cleared;
  if (c && c.by?.verified === true && Number.isFinite(c.at) && c.at > k.at && dayOf(c.at) !== dayOf(k.at)) return { ok: true, why: null, by: c.by };
  return { ok: false, why: 'needs-medical-clearance' };
}
