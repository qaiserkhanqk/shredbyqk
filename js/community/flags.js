// Community switches (Implementation Brief 03, 25 Dec 2026). Ten features, each with its own switch, ALL OFF by
// default: shipping this file changes nothing a member sees. Kept apart from js/launch-flags.js on purpose: those are
// live features that ship on, these are a pilot that ships off, and a separate file means no edit to a shared one.
// The network features (a1, a4, b7, c8, c10) are ALSO switched on the server (table club_switches): a phone that
// turns its own switch on gets "off" from every server function until QK turns the server switch on too.
// How to turn each on for a local pilot, and back off: docs/community/SWITCHES.md.
//
//   Stage A   clubResponses   A1  coach question, reviewed response, private "See my option"      server: a1
//             planTest        A2  "Test this plan" in the plan preview                            phone only
//             changeReview    A3  "How did this change work?" in the weekly review                phone only
//             clubChallenge   A4  30 days of consistency, private groups, shared wins, cheers     server: a4
//   Stage B   lifeEvents      B5  Life Event Mode                                                 phone only
//             healthBudget    B6  time, money and effort limits                                   phone only
//             comebackClub    B7  private comeback milestone, optional neutral celebration        server: b7
//   Stage C   clubGoals       C8  one collective goal and its reward status                       server: c8
//             simplifyTracking C9 "Simplify tracking"                                             phone only
//             localUpdates    C10 verified local updates                                          server: c10
//   Stage F   clubFriends     friends' numbers and photo moments (1 Jan 2027)                     server: a4 and f1
// 26 Dec 2026, QK: "turn on all features for clients as well". The five that never leave the phone ship ON. The five that need
// the club server stay off until that server is live: on, they would only show "Community is switched off for now".
export const CLUB_FLAGS = Object.freeze({
  clubResponses: false, planTest: true, changeReview: true, clubChallenge: false,
  lifeEvents: true, healthBudget: true, comebackClub: false,
  clubGoals: false, simplifyTracking: true, localUpdates: false,
  clubFriends: false, // 1 Jan 2027: friends' numbers and photo moments. Needs the server switches a4 (groups) and f1
});
export const CLUB_FLAG_NAMES = Object.freeze(Object.keys(CLUB_FLAGS));
export const STAGES = Object.freeze({ A: ['clubResponses', 'planTest', 'changeReview', 'clubChallenge'], B: ['lifeEvents', 'healthBudget', 'comebackClub'], C: ['clubGoals', 'simplifyTracking', 'localUpdates'], F: ['clubFriends'] });
/** Which server switch a phone switch also needs (null: the feature never leaves the phone). */
export const SERVER_SWITCH = Object.freeze({ clubResponses: 'a1', clubChallenge: 'a4', comebackClub: 'b7', clubGoals: 'c8', localUpdates: 'c10', clubFriends: 'f1' });
/** Per-device override for a pilot phone or a test (never synced, never in a backup). */
export const CLUB_KEY = 'shred_club_flags_v1';
const saved = storage => { try { const v = JSON.parse(storage?.getItem(CLUB_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };

export function clubFlag(name, storage = globalThis.localStorage) {
  if (!(name in CLUB_FLAGS)) return false;
  const v = saved(storage)[name];
  return typeof v === 'boolean' ? v : CLUB_FLAGS[name];
}
export function setClubFlag(name, on, storage = globalThis.localStorage) {
  if (!(name in CLUB_FLAGS)) throw new Error('unknown switch');
  const f = saved(storage); f[name] = !!on;
  try { storage.setItem(CLUB_KEY, JSON.stringify(f)); } catch { /* private mode: the switch stays at its default */ }
  return f;
}
export const clubState = (storage = globalThis.localStorage) => Object.fromEntries(CLUB_FLAG_NAMES.map(n => [n, clubFlag(n, storage)]));
/** True when at least one community switch is on. The app loads no community code at all when this is false. */
export const anyClub = (storage = globalThis.localStorage) => CLUB_FLAG_NAMES.some(n => clubFlag(n, storage));
/** True when a switch that talks to the server is on (only then is the club ever fetched). */
export const anyNetwork = (storage = globalThis.localStorage) => Object.keys(SERVER_SWITCH).some(n => clubFlag(n, storage));
