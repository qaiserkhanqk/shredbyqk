// Verified local updates and today's session (Implementation Brief 03 §10, C10). Pure: no screen, no network, no writes.
//
// The server sends the checked updates for the venues this member chose (club_venue_updates): a venue, a kind of
// equipment, "unavailable", how it was checked, when, and when it lapses. This file answers one question for THIS
// member only: does today's session use that equipment?
//   'affected'      yes. It names the moves and points to the normal "kit is the problem today" path
//                   (js/barrier.js proposal(S, 'place', { scope: 'today' })). The member decides there. Nothing is changed here.
//   'not-affected'  no, or there is no update that can be used. No recommendation of any kind.
//   'locked'        the coach has locked the plan. The plan stays as it is and nothing is suggested.
// An update that is pending, rejected, disputed, withdrawn, out of date or missing its check is never used, even if
// one is passed in by mistake. A group update never changes anyone's plan.
//
// Which moves need which equipment comes from the app's own exercise library (js/library.js, the `equipment` field),
// plus four short rules below for things that field does not name (a bench under a press, a squat rack, the leg press,
// the Smith machine). A move the library does not know is never guessed at.
import { LIB } from '../library.js';
import * as BRK from '../barrier.js';

export const EQUIPMENT = Object.freeze({
  'squat-rack': 'squat rack', bench: 'bench', cable: 'cable machine', 'leg-press': 'leg press', smith: 'Smith machine',
  treadmill: 'treadmill', rower: 'rowing machine', dumbbells: 'dumbbells', barbell: 'barbell', 'pull-up-bar': 'pull-up bar' });
const BY_FIELD = { Barbell: 'barbell', Dumbbells: 'dumbbells', Dumbbell: 'dumbbells', Cable: 'cable', Bench: 'bench', 'Pull-up bar': 'pull-up-bar', Treadmill: 'treadmill', Rower: 'rower' };
// [J] the four rules the library's field does not cover. Kept short on purpose: a move not listed here is not guessed.
const RACK_IDS = ['squat', 'frontSquat', 'xBoxSquat', 'xWideStanceBarbellSquat', 'xNarrowStanceSquat', 'yOlympicSquat', 'yOverheadSquat'];
const LEG_PRESS_IDS = ['legPress'];
const PRESS_ON_BENCH = /\bbench press\b|^incline (barbell |dumbbell )?(bench )?press\b|^decline (bench |dumbbell bench )?press\b|incline dumbbell press/i;

/** Equipment keys one library move needs. Empty for a move the library does not know. */
export function needs(id) {
  const x = LIB[id]; if (!x) return [];
  const out = new Set(), smith = /smith machine/i.test(x.name || '');
  if (BY_FIELD[x.equipment]) out.add(BY_FIELD[x.equipment]);
  if (smith) out.add('smith');
  if (!smith && PRESS_ON_BENCH.test(x.name || '') && /^(Barbell|Dumbbells?)$/.test(x.equipment || '')) out.add('bench');
  if (RACK_IDS.includes(id)) out.add('squat-rack');
  if (LEG_PRESS_IDS.includes(id)) out.add('leg-press');
  return [...out];
}
/** equipment key → the library ids that need it (built once from the library; read only). */
export const USES = Object.freeze(Object.keys(LIB).reduce((m, id) => { for (const k of needs(id)) (m[k] ||= []).push(id); return m; }, Object.fromEntries(Object.keys(EQUIPMENT).map(k => [k, []]))));

const time = t => (typeof t === 'number' ? t : Date.parse(t));
/** Why an update cannot be used, or null when it can. */
export function unusable(u, now) {
  if (!u || typeof u !== 'object') return 'missing';
  if (u.state !== 'verified') return u.state === 'pending' ? 'pending' : u.state === 'withdrawn' ? 'withdrawn' : 'unverified';
  if (u.disputed || u.disputed_at) return 'disputed';
  if (u.withdrawn || u.withdrawn_at) return 'withdrawn';
  if (u.status !== 'unavailable' || !Object.hasOwn(EQUIPMENT, u.equipment)) return 'unknown';
  if (!u.source || !Number.isFinite(time(u.reviewed_at))) return 'unverified';
  if (!Number.isFinite(time(u.expires_at)) || time(u.expires_at) <= now) return 'stale';
  if (time(u.reviewed_at) > now + 5 * 60000) return 'unverified';   // a check dated in the future is not a check
  return null;
}
/** The updates that may be used right now. */
export const usable = (updates, now) => (Array.isArray(updates) ? updates : []).filter(u => unusable(u, now) === null);

const until = (iso, now) => { const d = Math.ceil((time(iso) - now) / 864e5); return d <= 1 ? 'until tomorrow at the latest' : `for up to ${d} more days`; };
const names = ids => ids.map(id => LIB[id]?.name || id);
const list = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] || '');

/**
 * Does a checked update touch today's session for this member? Read only.
 *   updates  what club_venue_updates returned (only venues the member chose come back from the server)
 *   items    today's session items, [{ id, sets }] (facts.items)
 *   opts     { now (required), locked }  locked: the coach has locked the plan
 */
export function check(S, updates, items, opts = {}) {
  const now = opts.now;
  if (!Number.isFinite(now)) return { kind: 'not-affected', why: 'no-clock', lines: [], writes: 0 };
  const ids = (Array.isArray(items) ? items : []).map(i => i?.id).filter(id => typeof id === 'string');
  const hits = [];
  for (const u of usable(updates, now)) {
    const moves = ids.filter(id => needs(id).includes(u.equipment));
    if (moves.length) hits.push({ update: u.id, venue: u.venue, venue_name: u.venue_name || 'your venue', equipment: u.equipment, label: EQUIPMENT[u.equipment], moves: [...new Set(moves)], expires_at: u.expires_at, source: u.source, reviewed_at: u.reviewed_at });
  }
  if (opts.locked && !hits.length) return { kind: 'locked', hits: [], lines: [], stays: ['Your plan, exactly as it is'], writes: 0 };
  if (!hits.length) return { kind: 'not-affected', why: ids.length ? 'not-used-today' : 'no-session', lines: [], writes: 0 };
  const notice = hits.map(h => `At ${h.venue_name}, the ${h.label} is reported unavailable ${until(h.expires_at, now)}. Reported by a member and checked by a reviewer.`);
  if (opts.locked) return { kind: 'locked', hits, lines: [...notice, 'Your coach has locked this plan, so it stays exactly as it is. Ask your coach if you need a change.'], stays: ['Your plan, exactly as it is'], writes: 0 };
  let proposal = null;
  try { proposal = BRK.proposal(S, 'place', { scope: 'today', now }); } catch { proposal = null; }
  return { kind: 'affected', hits,
    lines: [...notice, `Today's session uses it: ${list(names([...new Set(hits.flatMap(h => h.moves))]))}.`, 'You can look at an option for today. Nothing changes unless you choose it.', 'Training somewhere else today? Then nothing here applies to you.'],
    route: { via: 'barrier.proposal', id: 'place', opts: { scope: 'today' }, button: 'See my option for today' }, proposal,
    stays: ['Your usual plan', 'Your targets and your coach\'s settings'], writes: 0 };
}
