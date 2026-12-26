// Monthly awards (brief §7, 15 Dec 2026): who may be proposed, one recipient per place, ties, and the states an award
// moves through. Pure; tests/awards.test.mjs. Nothing here gives a prize: the coach confirms every award by hand
// (coach.html), and the server enforces the same rules (supabase/migrations/20261215_awards.sql).
//
//   draft ─publish→ published ─(month starts)→ open ─(month ends)→ grace ─(24 h)→ review
//   review ─confirm→ confirmed ─fulfil→ fulfilled            any state before fulfilled ─withdraw→ withdrawn
//
// The month's phase comes from the clock; an award's state only changes by a coach action.
import { parse, startOf, DEFAULT_TZ } from './periods.js';
import { addDays } from './evidence.js';

export const AWARDS_VERSION = 1;
export const MAX_PLACES = 3;                  // [J] brief §7 proposal; QK sets the real number (1–3)
export const GRACE_MS = 24 * 3600e3;          // [J] late syncs from phones that were offline at month end
export const MIN_DAYS_JOINED = 14;            // [J] proposed eligibility: on the board 14+ days before month end
export const MIN_ACTIVE_WEEKS = 2;            // [J] and scored in at least 2 of the month's weeks
export const STATES = Object.freeze(['draft', 'published', 'open', 'grace', 'review', 'confirmed', 'fulfilled', 'withdrawn']);

/** The month's phase from the clock. period: an id ('LM2026-12' / 'M2026-12') or a parsed period. */
export function phaseOf(period, now = Date.now(), { published = true, tz = DEFAULT_TZ } = {}) {
  const p = typeof period === 'string' ? parse(period, tz) : period;
  if (!p) return 'invalid';
  if (!published) return 'draft';
  if (now < startOf(p.start, p.tz)) return 'published';
  if (now < p.closesAt) return 'open';
  if (now < p.closesAt + GRACE_MS) return 'grace';
  return 'review';
}

/**
 * May this member be proposed for a prize? m: { id, role, optedIn, joinedKey ('YYYY-MM-DD'), activeWeeks, flagged,
 * firstWeek (Monday of the first scored week, used only when no join date is recorded) }.
 * Returns { ok, why }. A coach never wins their own board.
 */
export function eligibility(m = {}, period, { tz = DEFAULT_TZ } = {}) {
  const p = typeof period === 'string' ? parse(period, tz) : period;
  if (!p) return { ok: false, why: 'Unknown month.' };
  if (m.role === 'coach') return { ok: false, why: 'Coaches are not eligible.' };
  if (!m.optedIn) return { ok: false, why: 'Not on the board (private).' };
  if (m.flagged) return { ok: false, why: 'A score needs checking first.' };
  // 26 Dec 2026 (Codex brief 25 Dec, Phase 4C): the first scored week was read as the join date, up to six days too
  // early (a Sunday join gave the Monday before). Without a recorded date only what the week proves is used: clearly in
  // time, clearly too late, or not known, which the coach is told.
  if (!m.joinedKey && m.firstWeek) {
    const cut = addDays(p.end, -MIN_DAYS_JOINED);
    if (m.firstWeek <= cut && addDays(m.firstWeek, 6) > cut) return { ok: false, why: `Join date not recorded: it may be less than ${MIN_DAYS_JOINED} days before the month ended. Check it first.` };
    m = { ...m, joinedKey: m.firstWeek };
  }
  if (!m.joinedKey || m.joinedKey > addDays(p.end, -MIN_DAYS_JOINED)) return { ok: false, why: `Joined less than ${MIN_DAYS_JOINED} days before the month ended.` };
  if (!(m.activeWeeks >= MIN_ACTIVE_WEEKS)) return { ok: false, why: `Scored in fewer than ${MIN_ACTIVE_WEEKS} weeks this month.` };
  return { ok: true, why: '' };
}

/**
 * Proposed awards from the month's final standings. rows: [{ client_id, score, exact?, weeks?, planShare? }];
 * members: Map or object of client_id → member for eligibility(). One recipient per place, at most `places`.
 * Ties use the published order (brief §7): unrounded score (exact), then weeks with a qualifying action, then the
 * share of planned opportunities completed. Never name, sign-up time, device or extra exercise. A tie still left
 * after that, or one whose next figure is not known for everyone in it, is NOT broken by the app: the slot is marked tie with every tied candidate and the places below wait.
 * settled (26 Dec 2026, Codex brief 25 Dec, Phase 4A): the month's confirmed or fulfilled awards [{ place, client_id }].
 * Those places are fixed and those members take no second place; the open places are worked out from everyone else.
 * Before, settling a first-place tie left second and third waiting for good, because the old tie was still counted.
 * A withdrawn award is not in the list, so its place opens again.
 * Returns { slots, skipped }; a fixed place is { place, state: 'settled', client_id }.
 */
export function proposeAwards(rows = [], members = {}, period, { places = MAX_PLACES, tz = DEFAULT_TZ, settled = [] } = {}) {
  const get = id => (members instanceof Map ? members.get(id) : members[id]) || { id };
  const n = Math.max(1, Math.min(MAX_PLACES, places | 0));
  const skipped = [], ok = [];
  const fixed = new Map(settled.filter(x => x?.client_id && x.place >= 1).map(x => [+x.place, x.client_id])), won = new Set(fixed.values());
  for (const r of rows) {
    if (!r || !Number.isFinite(+r.score) || won.has(r.client_id)) continue;
    const e = eligibility(get(r.client_id), period, { tz });
    // Audit J19 (26 Dec 2026): a tie-break figure nobody sent is unknown (null), never 0: it must not cost anyone a place.
    const num = v => (v != null && v !== '' && Number.isFinite(+v) ? +v : null);
    const base = { client_id: r.client_id, score: +r.score, exact: num(r.exact) ?? +r.score, weeks: num(r.weeks), planShare: num(r.planShare) };
    (e.ok ? ok : skipped).push(e.ok ? base : { ...base, why: e.why });
  }
  const groups = order(ok);
  const slots = []; let i = 0;
  for (let place = 1; place <= n; place++) {
    if (fixed.has(place)) { slots.push({ place, state: 'settled', client_id: fixed.get(place) }); continue; }
    if (i >= groups.length) continue;
    const { same, unknown } = groups[i];
    if (same.length > 1) { // a tie on this place: the coach decides (rules: shared place or tie-break, QK's choice)
      slots.push({ place, state: 'tie', score: same[0].score, candidates: same.map(r => r.client_id), unknown });
      for (let q = place + 1; q <= n; q++) slots.push(fixed.has(q) ? { place: q, state: 'settled', client_id: fixed.get(q) } : { place: q, state: 'waiting', why: `Depends on how the tie for place ${place} is settled.` });
      break;
    }
    slots.push({ place, state: 'proposed', client_id: same[0].client_id, score: same[0].score, exact: same[0].exact }); // exact (23 Dec 2026, Codex P8): what decided the place
    i++;
  }
  return { slots, skipped };
}

/** The score to print beside a proposed place: the unrounded one when it differs from the whole points shown on the
 *  board (70.2 beside a 70), so two places with the same whole number explain themselves. 23 Dec 2026 (Codex P8). */
export function scoreText(slot = {}) {
  const e = Number.isFinite(slot.exact) ? Math.round(slot.exact * 100) / 100 : null;
  return String(e == null || Math.abs(e - slot.score) < 1e-9 ? slot.score : e);
}

// Published tie order. 1e-9: two unrounded scores that differ only by float noise are equal. Returns the members in
// order as groups { same, unknown }: more than one in a group is a tie. A step decides only when its figure is known for
// everyone still level; otherwise they stay tied and unknown says which figure is missing ('weeks' or 'planShare').
function order(rows) {
  const split = (list, key) => { const out = []; for (const r of [...list].sort((a, b) => b[key] - a[key])) { const g = out.at(-1); if (g && Math.abs(g[0][key] - r[key]) < 1e-9) g.push(r); else out.push([r]); } return out; };
  const step = (same, [key, ...rest]) => same.length < 2 || !key ? [{ same, unknown: null }]
    : same.some(r => r[key] == null) ? [{ same, unknown: key }] : split(same, key).flatMap(g => step(g, rest));
  return rows.length ? step(rows, ['exact', 'weeks', 'planShare']) : [];
}

/** Same request twice gives the same key, so a double tap or a retry never makes two awards. */
export const awardKey = (coachId, periodId, place) => `${coachId}:${periodId}:${place}`;

const MOVES = {
  publish: { from: ['draft'], to: 'published' },
  confirm: { from: ['review'], to: 'confirmed' },
  fulfil: { from: ['confirmed'], to: 'fulfilled' },
  withdraw: { from: ['draft', 'published', 'open', 'grace', 'review', 'confirmed'], to: 'withdrawn' },
};

/**
 * One coach action on an award. award: { state, place, client_id, period }; ctx: { role, now, phase, others }.
 * others: the period's other awards (to keep one recipient per place and at most MAX_PLACES). Returns
 * { ok, award?, audit?, why? } and never mutates the input.
 */
export function act(award, action, { role, now = Date.now(), phase, others = [], by = null, note = '' } = {}) {
  const m = MOVES[action];
  if (!m) return { ok: false, why: `Unknown action "${action}".` };
  if (role !== 'coach') return { ok: false, why: 'Only the coach can change an award.' };
  if (!m.from.includes(award.state)) return { ok: false, why: `Can't ${action} an award that is ${award.state}.` };
  if (action === 'confirm') {
    if (phase !== 'review') return { ok: false, why: phase === 'grace' ? 'Wait until late syncs are in (24 hours after the month ends).' : 'The month is not over yet.' };
    if (!award.client_id) return { ok: false, why: 'Pick who gets this place first.' };
    const live = others.filter(o => o !== award && ['confirmed', 'fulfilled'].includes(o.state));
    if (live.some(o => o.place === award.place)) return { ok: false, why: `Place ${award.place} already has a confirmed winner.` };
    if (live.some(o => o.client_id === award.client_id)) return { ok: false, why: 'This member already has a place this month.' };
    if (live.length >= MAX_PLACES) return { ok: false, why: `At most ${MAX_PLACES} awards a month.` };
  }
  const next = { ...award, state: m.to, [`${m.to}At`]: now };
  return { ok: true, award: next, audit: { at: now, by, action, from: award.state, to: m.to, place: award.place, client_id: award.client_id || null, note: String(note).slice(0, 200) } };
}
