// Reacting faster in sport. Two parts:
//   1. On-field reaction drills where the signal is a real person or ball (a partner, a coach, a feed).
//   2. "Read the play": short clips filmed from the athlete's own view that are cut off just before the key moment
//      (the ball leaving the hand, the foot meeting the ball, the punch starting). The athlete taps where it is going,
//      then sees what happened. This trains reading the cues, which is what separates good players, more than raw
//      reaction time.
// Evidence and limits: docs/research/mind-brain-2026-11-29.md (generic screen drills do not carry over to sport) and
// docs/research/reaction-anticipation-2026-11-30.md (sport-specific anticipation training). The app's claim is kept
// to "practises reading this cue"; it does not promise faster reactions in a match.
// Clips are added by QK (filmed with his athletes); until a sport has clips, that part stays hidden.
// Pure parts are unit tested (tests/readplay.test.mjs); the player is in js/brainui.js.

/** On-field drills. who: 'partner' | 'coach' | 'solo'. Short, sharp, done fresh after the warm-up. */
export const DRILLS = Object.freeze([
  { id: 'mirror', name: 'Mirror', sports: ['all'], who: 'partner', dose: '6 rounds of 10 seconds, 40 seconds rest', how: 'Face a partner 2 metres apart. They move side to side and forward and back without warning; you stay square to them. Swap who leads.' },
  { id: 'balldrop', name: 'Ball drop', sports: ['all'], who: 'partner', dose: '8 catches each side', how: 'Partner holds a tennis ball at shoulder height, 3 metres away, and drops it with no signal. Sprint and catch it before the second bounce. Move back half a step when it gets easy.' },
  { id: 'pointsprint', name: 'Point and go', sports: ['all'], who: 'partner', dose: '6 sprints of 5 metres, walk back', how: 'Stand in your ready stance. Partner points left, right or behind; turn and sprint 5 metres that way. The signal is their arm, not a shout.' },
  { id: 'wallcatch', name: 'Close catches off the wall', sports: ['cricket'], who: 'solo', dose: '3 rounds of 20 catches', how: 'Stand 2–3 metres from a wall and throw a tennis ball hard at it from different angles. Catch one-handed, alternate hands. A partner throwing from behind you is harder.' },
  { id: 'colourball', name: 'Call the colour', sports: ['cricket', 'tennis', 'padel', 'squash'], who: 'partner', dose: '3 rounds of 12 balls', how: 'Partner feeds balls of two colours at random. Call the colour before you play it; play one colour to the off side or cross-court and the other straight.' },
  { id: 'shadow1v1', name: 'Shadow 1 v 1', sports: ['football', 'hockey', 'basketball'], who: 'partner', dose: '6 rounds of 8 seconds', how: 'Attacker tries to reach either of two cones 5 metres apart behind the defender; defender stays goal-side by reading the hips, not the feet or the ball.' },
  { id: 'keeperdeflect', name: 'Deflection saves', sports: ['football', 'hockey'], who: 'coach', dose: '3 rounds of 8 shots', how: 'Goalkeepers: the shot comes through or off a rebound board or a crowd of cones, so the ball appears late. Set, see it, move.' },
  { id: 'tapgame', name: 'Shoulder and knee tag', sports: ['mma', 'boxing', 'bjj', 'wrestling', 'taekwondo', 'muayThai'], who: 'partner', dose: '5 rounds of 30 seconds', how: 'In stance, try to touch your partner\'s shoulders or knees with an open hand while they do the same. No strikes. Read the shoulder and the weight shift.' },
  { id: 'padcall', name: 'Random pad calls', sports: ['mma', 'boxing', 'muayThai', 'taekwondo'], who: 'coach', dose: '4 rounds of 1 minute', how: 'The pad holder shows a pad without calling it, and sometimes throws a slow counter. Hit what you see, defend what comes. No fixed combinations.' },
  { id: 'sprawlsignal', name: 'Sprawl on the level change', sports: ['mma', 'bjj', 'wrestling'], who: 'partner', dose: '3 rounds of 6', how: 'Partner moves with you and drops their level at random as if to shoot. Sprawl the moment their hips drop, then reset.' },
  { id: 'splitstep', name: 'Split step and go', sports: ['tennis', 'padel', 'squash'], who: 'partner', dose: '3 rounds of 10 feeds', how: 'Partner feeds to either side at random. Land your split step as they hit, then push off towards the ball. Time the hop to their swing, not to the bounce.' },
  { id: 'randomvolley', name: 'Random volleys', sports: ['tennis', 'padel'], who: 'partner', dose: '3 rounds of 12', how: 'At the net, partner feeds fast to forehand, backhand or body with no pattern. Short backswing, punch the ball deep.' },
]);
// Dose: trials that improved reactive agility ran about 2 sessions a week of 15–25 minutes for 6–8 weeks (Zhao 2026
// meta-analysis, g = 0.65, moderate-to-low certainty; Young & Rogers 2014; Serpell 2011). The rep schemes are convention.
export const DRILL_DOSE = 'Two sessions a week, 15 to 20 minutes, straight after the warm-up while you are fresh. Give it 6 to 8 weeks. Keep your cone and sprint work for the physical side.';
/** Sports with no published trial of video anticipation training (the app says so). */
export const UNTESTED = Object.freeze(['boxing', 'mma', 'bjj', 'padel', 'squash']);
export const READ_TIPS = Object.freeze(['Use the biggest screen you have, at arm\'s length.', 'Move as you would in play when you answer: step, set, or shadow the shot.', 'Watch the body, not the ball: hips, shoulder, the non-kicking foot, the wrist.', 'Two or three short rounds a week. The gain fades in about a month without practice.']);
export const drillsFor = sport => { const own = DRILLS.filter(d => d.sports.includes(sport)), all = DRILLS.filter(d => d.sports.includes('all')); return [...own, ...all]; };

/**
 * Read-the-play clips. One line per clip:
 *   { id, sport, skill, title, url (https .mp4), cutAt (seconds: where the picture goes black), options: [labels], answer: index, level: 1|2|3 }
 * level 1 cuts latest (easiest), level 3 earliest (hardest).
 */
export const CLIPS = [
  // { id: 'bat-len-01', sport: 'cricket', skill: 'Batting: length', title: 'Right-arm fast, over the wicket', url: 'https://…/bat-len-01.mp4', cutAt: 2.4, options: ['Full', 'Good length', 'Short'], answer: 1, level: 1 },
];
export function validClip(c) {
  let u; try { u = new URL(String(c?.url)); } catch { return false; }
  return !!c && typeof c.id === 'string' && u.protocol === 'https:' && /\.(mp4|m4v|mov|webm)$/i.test(u.pathname) && c.cutAt > 0.3 && Array.isArray(c.options) && c.options.length >= 2 && c.options.length <= 4 && Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.options.length;
}
export const clipsFor = (sport, list = CLIPS) => list.filter(c => validClip(c) && c.sport === sport);
/** A round: up to `n` clips, easier first, shuffled within a level, no immediate repeats of a skill where possible. */
export function round(clips, n = 10, rand = Math.random) {
  const byLevel = [1, 2, 3].map(l => clips.filter(c => (c.level || 1) === l).map(c => ({ c, r: rand() })).sort((a, b) => a.r - b.r).map(x => x.c));
  return byLevel.flat().slice(0, n);
}
/** Score a round: answers = [{ id, pick, ms }]. */
export function score(clips, answers) {
  const by = Object.fromEntries(clips.map(c => [c.id, c])), done = answers.filter(a => by[a.id]);
  const right = done.filter(a => a.pick === by[a.id].answer), ms = right.map(a => a.ms).filter(v => v > 0).sort((a, b) => a - b);
  const chance = done.length ? done.reduce((s, a) => s + 1 / by[a.id].options.length, 0) / done.length : 0;
  const acc = done.length ? right.length / done.length : 0;
  return { n: done.length, right: right.length, pct: Math.round(acc * 100), chancePct: Math.round(chance * 100), medianMs: ms.length ? ms[Math.floor(ms.length / 2)] : null,
    aboveChance: done.length >= 8 && acc > chance + 0.15,
    text: !done.length ? '' : `${right.length} of ${done.length} read correctly (${Math.round(acc * 100)}%; guessing would get about ${Math.round(chance * 100)}%).${done.length < 8 ? ' A few more clips are needed before that means much.' : ''}` };
}
// What may be said (docs/research/reaction-anticipation-2026-11-30.md, section D): in small trials this kind of
// training improved reading the action on video and in staged drills (Müller 2024: 12 trials, 248 athletes). No trial
// used a phone, and match results were measured in only three small studies. Never: "improves reaction time".
export const CLAIM = 'Trains reading this action on video. In small studies that carried into staged drills on the field; it has not been tested on a phone. Pair it with the on-field drills.';
