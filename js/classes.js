// QK classes: on-demand classes that QK runs by voice, any time, with no live host.
// A class is a warm-up, blocks of timed moves, a finisher you can score, and a cool-down.
// Formats: intervals (work/rest), Tabata (8 × 20 s on / 10 s off), EMOM (every minute on the minute)
// and an AMRAP finisher ("as many rounds as possible") whose score you try to beat next time.
// Pure data and timeline builder, unit tested; the player lives in app.js.

// Moves: name, a short cue QK says as the move starts, optional `lib` (library id, for form check and
// video-free demos) and `jump` (high impact; quiet versions swap these out for apartments).
import { MOVES as ROUTINE_MOVES } from './routines.js';

const CLASS_MOVES = {
  // Seated versions (brief area 05: start from actual capacity; seated and low-equipment alternatives). Sit tall near
  // the front of a sturdy chair without wheels, feet flat. No move here needs standing or getting to the floor.
  seatedMarch: { name: 'Seated march', cue: 'Sit tall. Lift one knee, then the other, and swing your arms.', seated: true },
  seatedJacks: { name: 'Seated jacks', cue: 'Tap your feet out wide and back in while your arms go up and down.', seated: true },
  seatedPunches: { name: 'Seated punches', cue: 'Brace your stomach and punch forward fast, one arm then the other.', seated: true },
  seatedPress: { name: 'Seated overhead press', cue: 'Hands by your shoulders, press straight up, lower slowly. Water bottles add weight.', seated: true },
  seatedFly: { name: 'Seated reverse fly', cue: 'Lean a little forward with a long back, open your arms wide and squeeze your shoulder blades.', seated: true },
  seatedLegExt: { name: 'Seated leg extensions', cue: 'Straighten one knee until the leg is level, pause, lower slowly. Swap legs.', seated: true },
  seatedHeels: { name: 'Seated heel raises', cue: 'Lift both heels as high as you can, then lower slowly.', seated: true },
  seatedTwist: { name: 'Seated twist', cue: 'Arms across your chest, turn from your ribs to one side, then the other.', seated: true },
  seatedLean: { name: 'Seated lean-back', cue: 'Sit near the front, lean back a little with a straight back, brace and breathe.', seated: true },
  jacks: { name: 'Jumping jacks', cue: 'Light on your toes, arms all the way up.', jump: true, quiet: 'stepJacks' },
  stepJacks: { name: 'Step jacks', cue: 'Step out wide, arms overhead. No jumping.' },
  highKnees: { name: 'High knees', cue: 'Knees to hip height, pump your arms.', jump: true, quiet: 'marchKnees' },
  marchKnees: { name: 'Fast knee march', cue: 'Drive the knees up, quick arms.' },
  buttKicks: { name: 'Butt kicks', cue: 'Heels to glutes, stay tall.', jump: true, quiet: 'marchKnees' },
  skaters: { name: 'Skaters', cue: 'Leap side to side, land soft on one leg.', jump: true, quiet: 'curtsyLunge' },
  curtsyLunge: { name: 'Curtsy lunges', cue: 'Step back and across, chest up.' },
  squats: { name: 'Squats', cue: 'Sit back and down, chest proud.', lib: 'xBodyweightSquat' },
  jumpSquats: { name: 'Jump squats', cue: 'Squat, explode up, land soft.', lib: 'jumpSquat', jump: true, quiet: 'pulseSquats' },
  pulseSquats: { name: 'Squat pulses', cue: 'Stay low and pulse. Feel the burn.' },
  lunges: { name: 'Reverse lunges', cue: 'Step back, back knee just above the floor.', lib: 'reverseLunge' },
  jumpLunges: { name: 'Jump lunges', cue: 'Switch legs in the air, land soft.', jump: true, quiet: 'lunges' },
  pushUps: { name: 'Push-ups', cue: 'Body in one line. Knees down if you need to.', lib: 'pushUp' },
  burpees: { name: 'Burpees', cue: 'Chest to the floor, jump at the top.', lib: 'burpee', jump: true, quiet: 'squatThrusts' },
  squatThrusts: { name: 'Step-back burpees', cue: 'Hands down, step back, step in, stand.' },
  climbers: { name: 'Mountain climbers', cue: 'Hips low, drive the knees fast.', lib: 'mountainClimber' },
  plankJacks: { name: 'Plank jacks', cue: 'Hold the plank, jump the feet in and out.', jump: true, quiet: 'plankTaps' },
  plankTaps: { name: 'Plank shoulder taps', cue: 'Tap opposite shoulder, hips still.' },
  plank: { name: 'Plank hold', cue: 'Squeeze your glutes, brace your stomach.', lib: 'plank' },
  bearCrawl: { name: 'Bear crawl', cue: 'Knees just off the floor, small steps.' },
  bridges: { name: 'Glute bridges', cue: 'Drive through your heels, squeeze at the top.', lib: 'gluteBridge' },
  crunches: { name: 'Crunches', cue: 'Ribs to hips, slow on the way down.', lib: 'crunch' },
  russianTwist: { name: 'Russian twists', cue: 'Lean back, turn from the ribs.', lib: 'russianTwist' },
  flutterKicks: { name: 'Flutter kicks', cue: 'Lower back pressed down, small fast kicks.' },
  tuckJumps: { name: 'Tuck jumps', cue: 'Knees to chest, land soft.', lib: 'yKneeTuckJump', jump: true, quiet: 'pulseSquats' },
  inchworm: { name: 'Inchworms', cue: 'Walk the hands out, walk them back.', lib: 'yInchworm' },
  armCircles: { name: 'Arm circles', cue: 'Big circles, both directions.' },
  hipCircles: { name: 'Hip openers', cue: 'Knee up, open it out to the side.' },
  breathe: { name: 'Breathe and stretch', cue: 'Slow breath in through the nose, long breath out.' },
  // Dumbbell moves (home dumbbells).
  dbThruster: { name: 'Dumbbell thrusters', cue: 'Squat, then drive the weights overhead in one move.', lib: 'thruster' },
  dbRow: { name: 'Dumbbell rows', cue: 'Flat back, pull to your hip.', lib: 'dbRow' },
  dbSwing: { name: 'Dumbbell swings', cue: 'Hinge, snap the hips, arms just guide it.', lib: 'kbSwing' },
  dbPress: { name: 'Dumbbell press', cue: 'Press straight up, ribs down.', lib: 'dbShoulderPress' },
  dbRdl: { name: 'Dumbbell Romanian deadlifts', cue: 'Weights close to your legs, back flat.', lib: 'xStiffLeggedDumbbellDeadlift' },
  dbLunge: { name: 'Dumbbell lunges', cue: 'Step back, stay tall.', lib: 'xDumbbellForwardLunge' },
  dbRenegade: { name: 'Renegade rows', cue: 'Plank on the weights, row one side at a time.' },
  // Home strength moves.
  chairDips: { name: 'Chair dips', cue: 'Hands on the chair edge, elbows straight back.', lib: 'benchDip' },
  pikePushUps: { name: 'Pike push-ups', cue: 'Hips high, lower your head between your hands.' },
  superman: { name: 'Supermans', cue: 'Lift arms and legs, squeeze your back.', lib: 'superman' },
  wallSit: { name: 'Wall sit', cue: 'Back flat on the wall, thighs parallel. Hold.', lib: 'wallSit' },
  sideLunge: { name: 'Side lunges', cue: 'Step wide, sit into one hip, chest up.' },
};

// One move list for classes and routines (stretches, drills, foam rolling).
export const MOVES = { ...CLASS_MOVES, ...ROUTINE_MOVES };

const WARM = [['jacks', 40], ['armCircles', 30], ['hipCircles', 30], ['squats', 40], ['inchworm', 40]];
const COOL = [['breathe', 60], ['hipCircles', 30], ['breathe', 30]];

// Block types:
//   { type: 'intervals', rounds, work, rest, moves, restAfter }   each move for `work` s, `rest` s between
//   { type: 'tabata', move(s), restAfter }                          8 × 20 s on / 10 s off
//   { type: 'emom', minutes, moves: [[move, reps], ...] }           do the reps at the top of each minute
//   { type: 'amrap', secs, moves: [[move, reps], ...] }             score = rounds completed
export const CLASSES = [
  {
    id: 'ignite20', name: 'Ignite 20', level: 'Beginner', equipment: 'none', tagline: 'Your first HIIT class. 30 seconds on, 30 off. Go at your pace.',
    blocks: [
      { type: 'intervals', name: 'Block 1', rounds: 2, work: 30, rest: 30, moves: ['squats', 'jacks', 'pushUps', 'climbers'], restAfter: 60 },
      { type: 'intervals', name: 'Block 2', rounds: 2, work: 30, rest: 30, moves: ['lunges', 'highKnees', 'bridges', 'plank'], restAfter: 60 },
    ],
  },
  {
    id: 'fullThrottle30', name: 'Full Throttle 30', level: 'Intermediate', equipment: 'none', tagline: 'Full-body HIIT. 40 on, 20 off, and a finisher to beat.',
    blocks: [
      { type: 'intervals', name: 'Lower', rounds: 3, work: 40, rest: 20, moves: ['jumpSquats', 'lunges', 'skaters'], restAfter: 60 },
      { type: 'intervals', name: 'Upper and core', rounds: 3, work: 40, rest: 20, moves: ['pushUps', 'plankJacks', 'climbers'], restAfter: 60 },
      { type: 'amrap', name: 'Finisher', secs: 240, moves: [['burpees', 5], ['squats', 10], ['climbers', 20]] },
    ],
  },
  {
    id: 'tabataTorch', name: 'Tabata Torch', level: 'Advanced', equipment: 'none', tagline: 'Four Tabatas. 20 seconds all-out, 10 seconds rest. Short and brutal.',
    blocks: [
      { type: 'tabata', name: 'Tabata 1', moves: ['jumpSquats', 'pushUps'], restAfter: 60 },
      { type: 'tabata', name: 'Tabata 2', moves: ['highKnees', 'climbers'], restAfter: 60 },
      { type: 'tabata', name: 'Tabata 3', moves: ['jumpLunges', 'plankJacks'], restAfter: 60 },
      { type: 'tabata', name: 'Tabata 4', moves: ['burpees', 'tuckJumps'] },
    ],
  },
  {
    id: 'minuteMaker', name: 'Minute Maker', level: 'Intermediate', equipment: 'none', tagline: 'EMOM: do the reps at the top of every minute, rest for what\'s left.',
    blocks: [
      { type: 'emom', name: 'EMOM 20', minutes: 20, moves: [['burpees', 10], ['squats', 20], ['pushUps', 12], ['climbers', 30]] },
    ],
  },
  {
    id: 'livingRoom', name: 'Living Room Shred', level: 'All levels', equipment: 'none', quiet: true, home: true, tagline: 'No jumping, no noise. Apartment-friendly HIIT that still burns.',
    blocks: [
      { type: 'intervals', name: 'Block 1', rounds: 3, work: 40, rest: 20, moves: ['squats', 'stepJacks', 'pushUps', 'plankTaps'], restAfter: 60 },
      { type: 'intervals', name: 'Block 2', rounds: 3, work: 40, rest: 20, moves: ['curtsyLunge', 'marchKnees', 'bridges', 'flutterKicks'], restAfter: 60 },
    ],
  },
  {
    id: 'dumbbellBlitz', name: 'Dumbbell Blitz', level: 'Intermediate', equipment: 'dumbbells', home: true, tagline: 'Two dumbbells, thirty minutes. Strength and sweat in one.',
    blocks: [
      { type: 'intervals', name: 'Strength', rounds: 3, work: 45, rest: 15, moves: ['dbThruster', 'dbRow', 'dbRdl', 'dbPress'], restAfter: 60 },
      { type: 'intervals', name: 'Burn', rounds: 2, work: 40, rest: 20, moves: ['dbSwing', 'dbLunge', 'dbRenegade', 'climbers'], restAfter: 60 },
      { type: 'amrap', name: 'Finisher', secs: 180, moves: [['dbThruster', 8], ['burpees', 6]] },
    ],
  },
  {
    id: 'legBurner', name: 'Leg Burner', level: 'All levels', equipment: 'none', home: true, quiet: true, tagline: 'Legs and glutes at home. No jumping, no equipment, lots of burn.',
    blocks: [
      { type: 'intervals', name: 'Legs', rounds: 3, work: 45, rest: 15, moves: ['squats', 'lunges', 'sideLunge', 'bridges'], restAfter: 60 },
      { type: 'intervals', name: 'Burnout', rounds: 2, work: 40, rest: 20, moves: ['pulseSquats', 'curtsyLunge', 'wallSit'] },
    ],
  },
  {
    id: 'upperHome', name: 'Upper Body at Home', level: 'All levels', equipment: 'none', home: true, quiet: true, tagline: 'Chest, shoulders, arms and back with just a chair.',
    blocks: [
      { type: 'intervals', name: 'Push', rounds: 3, work: 40, rest: 20, moves: ['pushUps', 'pikePushUps', 'chairDips'], restAfter: 60 },
      { type: 'intervals', name: 'Back and core', rounds: 3, work: 40, rest: 20, moves: ['superman', 'plankTaps', 'bearCrawl'] },
    ],
  },
  {
    id: 'fullBody20', name: '20-Minute Full Body', level: 'All levels', equipment: 'none', home: true, tagline: 'No time? Twenty minutes, whole body, done.',
    warmup: [['jacks', 30], ['inchworm', 30], ['squats', 30]],
    blocks: [
      { type: 'intervals', name: 'Circuit', rounds: 3, work: 40, rest: 20, moves: ['squats', 'pushUps', 'lunges', 'climbers', 'bridges'], restAfter: 45 },
      { type: 'amrap', name: 'Finisher', secs: 120, moves: [['burpees', 5], ['squats', 10]] },
    ],
  },
  {
    id: 'coreCrusher', name: 'Core Crusher 15', level: 'All levels', equipment: 'none', home: true, tagline: 'Fifteen minutes of abs and core. Add it on after any workout.',
    warmup: [['climbers', 30], ['inchworm', 30]],
    blocks: [
      { type: 'intervals', name: 'Core', rounds: 3, work: 40, rest: 20, moves: ['crunches', 'russianTwist', 'flutterKicks', 'plankTaps'], restAfter: 30 },
    ],
  },
];

export const byId = id => CLASSES.find(c => c.id === id);
// Moves that load a sore spot, and what replaces them. Hands on the floor: wrist, elbow, shoulder.
// Lunging and jumping: knee, hip. (The swap keeps the effort: cardio for cardio, legs for push-ups.)
const HANDS = { pushUps: 'pulseSquats', pikePushUps: 'pulseSquats', chairDips: 'wallSit', burpees: 'marchKnees', squatThrusts: 'marchKnees', climbers: 'marchKnees', plankJacks: 'marchKnees', plankTaps: 'flutterKicks', plank: 'flutterKicks', bearCrawl: 'marchKnees', inchworm: 'hipCircles', dbRenegade: 'dbRdl', walkouts: 'torsoTwist', pushUpPlus: 'shoulderRolls' };
const LEGS = { lunges: 'bridges', jumpLunges: 'bridges', curtsyLunge: 'bridges', sideLunge: 'bridges', skaters: 'bridges', lungeTwist: 'torsoTwist', dbLunge: 'dbRdl', skips: 'legSwings', jumpSquats: 'pulseSquats', tuckJumps: 'pulseSquats' };
// Seated: every standing, jumping or floor move in the classes has a chair version that keeps the purpose
// (cardio for cardio, legs for legs, pushing for pushing, core for core).
export const SEATED = { jacks: 'seatedJacks', stepJacks: 'seatedJacks', highKnees: 'seatedMarch', marchKnees: 'seatedMarch', climbers: 'seatedMarch', skaters: 'seatedMarch', skips: 'seatedMarch',
  burpees: 'seatedPunches', tuckJumps: 'seatedPunches', jumpSquats: 'seatedPunches', squatThrusts: 'seatedPunches', dbSwing: 'seatedPunches',
  squats: 'seatedLegExt', pulseSquats: 'seatedLegExt', wallSit: 'seatedLegExt', lunges: 'seatedLegExt', jumpLunges: 'seatedLegExt', curtsyLunge: 'seatedLegExt', sideLunge: 'seatedLegExt', dbLunge: 'seatedLegExt', bridges: 'seatedHeels',
  pushUps: 'seatedPress', pikePushUps: 'seatedPress', chairDips: 'seatedPress', dbPress: 'seatedPress', dbThruster: 'seatedPress',
  dbRow: 'seatedFly', dbRdl: 'seatedFly', dbRenegade: 'seatedFly', superman: 'seatedFly', bearCrawl: 'seatedFly',
  plank: 'seatedLean', plankTaps: 'seatedLean', plankJacks: 'seatedLean', flutterKicks: 'seatedLean', crunches: 'seatedLean', russianTwist: 'seatedTwist', inchworm: 'seatedTwist', hipCircles: 'seatedTwist' };
export const SEATED_OK = new Set(['armCircles', 'breathe']);
// Seated and sore (13 Dec 2026 review, T04: the chair version used to ignore shoulder and knee pain). Arm moves leave
// the sore arm alone; knee and hip moves leave the sore leg alone; with both, the slot becomes slow breathing.
const SEATED_ARMS = { seatedPress: 'seatedHeels', seatedFly: 'seatedHeels', seatedPunches: 'seatedMarch', seatedJacks: 'seatedMarch', armCircles: 'seatedTwist' };
const SEATED_LEGS = { seatedLegExt: 'seatedHeels', seatedMarch: 'seatedPunches', seatedJacks: 'seatedPunches' };
function seatedPain(m, pain) {
  const arm = pain.some(a => ['wrist', 'elbow', 'shoulder'].includes(a)), leg = pain.some(a => ['knee', 'hip'].includes(a));
  if (arm && SEATED_ARMS[m]) m = SEATED_ARMS[m];
  if (leg && SEATED_LEGS[m]) m = SEATED_LEGS[m];
  if (arm && SEATED_ARMS[m]) m = 'breathe'; // a leg swap landed on an arm move: nothing left that spares both
  return m;
}
/** The move to do, given quiet mode, sore areas and seated-only. */
export function moveFor(id, { quiet = false, pain = [], seated = false } = {}) {
  if (seated) return seatedPain(MOVES[id]?.seated || SEATED_OK.has(id) ? id : SEATED[id] || 'seatedMarch', pain);
  let m = quiet && MOVES[id]?.jump && MOVES[id].quiet ? MOVES[id].quiet : id;
  if (pain.some(a => ['wrist', 'elbow', 'shoulder'].includes(a)) && HANDS[m]) m = HANDS[m];
  if (pain.some(a => ['knee', 'hip'].includes(a)) && (LEGS[m] || MOVES[m]?.jump)) m = LEGS[m] || MOVES[m]?.quiet || m;
  return m;
}
let PAIN = [], SEAT = false, OUT = [], BAD = () => false;
// out: library ids an active rehab phase leaves out (js/train-guard.js rehabLiftsOut); a class does a bridge instead.
const mvRehab = (id, quiet) => { const m = moveFor(id, { quiet, pain: PAIN, seated: SEAT }); return OUT.length && !SEAT && (OUT.includes(MOVES[m]?.lib) || MOVES[m]?.jump) ? 'bridges' : m; };
// bad: moves a condition, a pregnancy, a birth or age leaves out (js/train-guard.js classMoveOut, 30 Dec 2026). The stand-in is
// on her feet, never a bridge on her back, and is checked against the same rules. [J] for the choice of stand-in.
const FAST = ['marchKnees', 'stepJacks', 'squats', 'armCircles', 'breathe'], STEADY = ['squats', 'marchKnees', 'armCircles', 'breathe'], CARDIO = new Set(['climbers', 'squatThrusts', 'bearCrawl', 'dbSwing']);
const mv = (id, quiet) => { const m = mvRehab(id, quiet); if (SEAT || !BAD(m)) return m;
  return (MOVES[id]?.jump || CARDIO.has(id) ? FAST : STEADY).find(k => !BAD(k) && !OUT.includes(MOVES[k].lib)) || 'breathe'; };

/**
 * The class as a list of timed segments.
 * @param o { quiet } swap jumping moves for quiet versions
 * @returns { segs: [{ kind: 'warmup'|'work'|'rest'|'emom'|'amrap'|'cooldown', move?, secs, reps?, label, block, round? }], total }
 */
export function timeline(cls, { quiet = !!cls.quiet, pain = [], seated = false, out = [], bad = null } = {}) {
  PAIN = pain; SEAT = !!seated; OUT = out; BAD = bad || (() => false);
  const segs = [], add = s => segs.push(s);
  for (const [m, s] of cls.warmup || WARM) add({ kind: 'warmup', move: mv(m, quiet), secs: s, label: 'Warm-up', block: 'Warm-up' });
  cls.blocks.forEach((b, bi) => {
    if (b.type === 'intervals') {
      for (let r = 1; r <= b.rounds; r++) b.moves.forEach((m, i) => {
        add({ kind: 'work', move: mv(m, quiet), secs: b.work, label: b.name, block: b.name, round: r, of: b.rounds });
        const last = r === b.rounds && i === b.moves.length - 1;
        if (!last && b.rest) add({ kind: 'rest', secs: b.rest, label: 'Rest', block: b.name });
      });
    } else if (b.type === 'tabata') {
      for (let i = 0; i < 8; i++) {
        add({ kind: 'work', move: mv(b.moves[i % b.moves.length], quiet), secs: 20, label: b.name, block: b.name, round: i + 1, of: 8 });
        if (i < 7) add({ kind: 'rest', secs: 10, label: 'Rest', block: b.name });
      }
    } else if (b.type === 'emom') {
      for (let i = 0; i < b.minutes; i++) { const [m, reps] = b.moves[i % b.moves.length]; add({ kind: 'emom', move: mv(m, quiet), reps, secs: 60, label: b.name, block: b.name, round: i + 1, of: b.minutes }); }
    } else if (b.type === 'flow') {
      // Timed moves back to back; one-sided moves get a segment per side.
      for (const [m, s] of b.moves) {
        if (SEAT) { add({ kind: 'hold', move: mv(m), secs: s, label: b.name, block: b.name }); continue; }
        if (MOVES[m]?.sides) { add({ kind: 'hold', move: m, secs: s, side: 1, label: b.name, block: b.name }); add({ kind: 'hold', move: m, secs: s, side: 2, label: b.name, block: b.name }); }
        else add({ kind: 'hold', move: m, secs: s, label: b.name, block: b.name });
      }
    } else if (b.type === 'amrap') {
      add({ kind: 'amrap', moves: b.moves.map(([m, reps]) => [mv(m, quiet), reps]), secs: b.secs, label: b.name, block: b.name });
    }
    if (b.restAfter && bi < cls.blocks.length - 1) add({ kind: 'rest', secs: b.restAfter, label: 'Block rest', block: b.name });
  });
  for (const [m, s] of cls.cooldown || COOL) add({ kind: 'cooldown', move: SEAT ? mv(m) : BAD(m) ? 'breathe' : m, secs: s, label: 'Cool-down', block: 'Cool-down' });
  return { segs, total: segs.reduce((a, s) => a + s.secs, 0) };
}

/** The first 6 weeks after a birth (30 Dec 2026, independent check) [J]: two rounds, and about 15 minutes with the warm-up. */
export const GENTLE_SECS = 15 * 60;
export function gentle(cls) {
  const short = b => (b.type === 'intervals' ? { ...b, rounds: Math.min(2, b.rounds) } : b.type === 'tabata' ? { ...b, type: 'intervals', rounds: 2, work: 20, rest: 40, moves: b.moves } : b.type === 'emom' ? { ...b, minutes: Math.min(8, b.minutes) } : b.type === 'amrap' ? { ...b, secs: Math.min(120, b.secs) } : b);
  const out = { ...cls, blocks: [], gentle: true };
  for (const b of cls.blocks.map(short)) { const t = { ...out, blocks: [...out.blocks, b] }; if (!out.blocks.length || timeline(t).total <= GENTLE_SECS) out.blocks = t.blocks; }
  return out;
}
/** Is any of the class's own work left once the limits are read? If not, it is not that class any more. */
export const keepsOwn = (cls, bad) => !bad || cls.blocks.some(b => b.moves.some(m => { const k = Array.isArray(m) ? m[0] : m; return !bad(k) && !bad(MOVES[k]?.jump && MOVES[k].quiet ? MOVES[k].quiet : k); }));
/** What a class card lists for a block: the moves this member will really be called through. */
export const blockMoves = (t, name) => { const seen = new Set(), out = [];
  for (const s of t.segs) if (s.block === name && s.kind !== 'rest') for (const [m, reps] of s.moves || [[s.move, s.reps]]) if (!seen.has(m)) { seen.add(m); out.push([m, reps]); }
  return out; };
export const minutes = cls => Math.round(timeline(cls).total / 60);
/** Work-to-rest summary for the class card, e.g. "40 on / 20 off". */
export function format(cls) {
  const t = cls.blocks.map(b => (b.type === 'intervals' ? `${b.work} on / ${b.rest} off` : b.type === 'tabata' ? 'Tabata' : b.type === 'emom' ? 'EMOM' : b.type === 'flow' ? `${b.moves.length} moves, guided` : 'AMRAP finisher'));
  return [...new Set(t)].join(' · ');
}

/** What QK says as a segment starts. */
export function callout(seg, next) {
  const name = m => MOVES[m]?.name || m;
  if (seg.kind === 'rest') return `Rest. ${next?.move ? `Next up: ${name(next.move)}.` : ''}`.trim();
  if (seg.kind === 'emom') return `Minute ${seg.round}. ${seg.reps} ${name(seg.move).toLowerCase()}. Go!`;
  if (seg.kind === 'amrap') return `Finisher! As many rounds as you can: ${seg.moves.map(([m, r]) => `${r} ${name(m).toLowerCase()}`).join(', ')}. Tap the screen after every round. Go!`;
  const m = MOVES[seg.move];
  if (seg.kind === 'hold' && seg.side === 2) return 'Switch sides.';
  if (seg.kind === 'hold' && seg.side === 1) return `${m?.name || seg.move}. ${m?.cue || ''} First side.`.trim();
  return `${m?.name || seg.move}. ${m?.cue || ''}`.trim();
}

/** Last time's finisher score for a class, from saved class results. */
export const bestScore = (results, id) => Math.max(0, ...results.filter(r => r.class === id && r.score != null).map(r => r.score));
