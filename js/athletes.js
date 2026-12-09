// Athlete section: sport → position/style → season phase → a gym programme built from sport science.
// Every role lists the exercises its research brief recommends (SCIENCE.md, "Athletes"), grouped as:
//   power (explosive work), strength (main lifts), trunk (rotation and anti-rotation), protect
//   (injury prevention that runs all year) and condition (energy-system work that matches the sport).
// The generator turns a role into the same program shape as programs.js, so QK's weights, the Today
// plan, workout mode, warm-ups, the monthly refresh and swaps all work unchanged.
// Where research is thin, the role says so in `gaps`; the app shows it rather than overclaiming.

const role = (id, name, desc, picks, extra = {}) => ({ id, name, desc, ...picks, ...extra });

import { BLOCKS, dose as blockDose } from './periodise.js';
import { fitReps } from './reprange.js';
import { DIRECTIONS, ranked as rankedDirections, drillDose, rtpOpen } from './sportdepth.js';
export const SPORTS = [
  {
    id: 'cricket', name: 'Cricket', icon: '🏏',
    intro: 'Hamstring strains are the most common cricket injury; lumbar stress fractures in young fast bowlers are the most serious.',
    protect: ['nordic', 'copenhagen'],
    roles: [
      role('fastSide', 'Fast bowler: side-on action', 'Hips and shoulders both closed at back-foot contact. Pace comes from hip–shoulder separation and a braced front leg.',
        { power: ['jumpSquat', 'yMedicineBallScoopThrow'], strength: ['trapBarDeadlift', 'bulgarian', 'singleLegRdl'], trunk: ['pallof', 'backExtHold'], protect: ['dropStick', 'pronYTW'], condition: 'runSprints' },
        { why: 'Faster bowlers have more relative strength (mid-thigh pull) and jump height.' }),
      role('fastFront', 'Fast bowler: front-on action', 'Hips and shoulders both open. Relies more on side-bending, so anti-side-bend strength and hip mobility come first.',
        { power: ['jumpSquat', 'yMedicineBallScoopThrow'], strength: ['trapBarDeadlift', 'bulgarian', 'singleLegRdl'], trunk: ['suitcaseCarry', 'sidePlank', 'backExtHold'], protect: ['dropStick', 'pronYTW'], condition: 'runSprints' }),
      role('fastMixed', 'Fast bowler: mixed action', 'Hips open but shoulders closed (shoulders counter-rotate). The action most linked to lower-back stress injuries: maximum trunk protection, and get the action checked by a coach.',
        { power: ['jumpSquat'], strength: ['trapBarDeadlift', 'bulgarian', 'singleLegRdl'], trunk: ['pallof', 'suitcaseCarry', 'backExtHold', 'sidePlank'], protect: ['dropStick', 'pronYTW'], condition: 'runSprints' },
        { flag: 'Mixed actions have the strongest link to lumbar stress fractures (counter-rotation over 30°). Ask your coach to review the action; training supports it but doesn\'t fix technique.' }),
      role('spin', 'Spin bowler', 'Shoulder rotation and wrist drive spin. Fewer injuries than quicks, mostly shoulder.',
        { power: ['mbShotPut'], strength: ['singleLegRdl', 'straightArmPulldown', 'bentRow'], trunk: ['cableChop', 'landmineRotation'], protect: ['bandER', 'wristCurl', 'nordic'], condition: 'turn505' }),
      role('batPower', 'Batter: explosive / power hitter', 'Bat speed comes from pulling strength, rotational power and hip–shoulder separation.',
        { power: ['mbShotPut', 'landminePunch', 'jumpSquat'], strength: ['frontSquat', 'chinUp', 'bentRow'], trunk: ['cableChop', 'landmineRotation'], protect: ['farmerCarry'], condition: 'turn505' },
        { gaps: 'Batting research is small; this is built from bat-speed studies and practice.' }),
      role('batClassic', 'Batter: conventional / technical', 'Long innings and repeated sprints between the wickets: endurance, hamstrings and turning.',
        { power: ['yLateralBound'], strength: ['bulgarian', 'singleLegRdl', 'bentRow'], trunk: ['pallof'], protect: ['farmerCarry'], condition: 'turn505' }),
      role('keeper', 'Wicketkeeper', 'Every ball: deep squats and explosive sideways moves. Hips, groin and fingers.',
        { power: ['skaterBounds', 'yLateralBound'], strength: ['gobletSquat', 'lateralLunge', 'singleLegRdl'], trunk: ['pallof'], protect: ['cossack', 'tibRaise', 'platePinch', 'y9090Hamstring'], condition: 'turn505' },
        { gaps: 'Very little keeper research; built from a narrative review and practice.' }),
      role('allrounder', 'All-rounder', 'Bowling and batting load together, so bowling load rules first and total volume is about a quarter lower.',
        { power: ['jumpSquat', 'mbShotPut'], strength: ['trapBarDeadlift', 'bulgarian'], trunk: ['pallof', 'backExtHold'], protect: ['dropStick'], condition: 'turn505' }, { volume: 0.75 }),
    ],
    gaps: 'Nordic and Copenhagen evidence comes from football; cricket uses them widely.',
    season: { off: 'Strength and muscle; rebuild bowling volume gradually.', pre: 'Turn strength into power; build bowling load slowly (no big weekly jumps).', in: 'Two short sessions to hold strength; keep the Nordic and Copenhagen work.', peak: 'Before a big series or tournament: half the gym work, weights kept heavy; hold bowling load steady rather than raise it.', rtp: 'Back from injury, once cleared: running and gym first, then bowling built back over weeks, a few overs a session with no big weekly jumps.' },
  },
  {
    id: 'football', name: 'Football', icon: '⚽',
    intro: 'Hamstring injuries are now about a quarter of all injuries in elite football. The FIFA 11+ warm-up, Nordic curls and the Copenhagen exercise each cut injuries in trials.',
    protect: ['nordic', 'copenhagen'],
    roles: [
      role('gk', 'Goalkeeper', 'Short explosive saves, dives and jumps. Shoulder injuries are twice as likely as for outfield players.',
        { power: ['trapBarJump', 'skaterBounds', 'mbShotPut'], strength: ['squat', 'lateralLunge'], trunk: ['pallof'], protect: ['landminePress', 'bandER', 'tgu'], condition: 'runSprints' }),
      role('cb', 'Centre-back', 'Least high-intensity running, most headers and aerial duels: jump, strength and braking.',
        { power: ['yFrontBoxJump', 'jumpSquat'], strength: ['trapBarDeadlift', 'squat', 'landminePress'], trunk: ['farmerCarry'], protect: ['neckIso', 'dropStick'], condition: 'turn505' },
        { gaps: 'Neck training for heading is plausible, not proven.' }),
      role('fb', 'Full-back / wing-back', 'Repeated overlapping sprints, and the biggest rise in sprint demands of any position.',
        { power: ['yLateralBound', 'skaterBounds'], strength: ['hipThrust', 'singleLegRdl', 'bulgarian'], trunk: ['pallof'], protect: ['rdl', 'calfRaise'], condition: 'runSprints' }),
      role('cdm', 'Defensive midfielder', 'Most total distance, constant turning and duels: aerobic engine, braking and contact strength.',
        { power: ['yLateralBound'], strength: ['frontSquat', 'bulgarian', 'dbRow'], trunk: ['pallof'], protect: ['lateralLunge'], condition: 'runIntervals' }),
      role('cm', 'Central midfielder (box-to-box)', 'Covers the most ground box to box: aerobic engine, repeated sprints, duels and late runs into the box.',
        { power: ['yLateralBound', 'jumpSquat'], strength: ['frontSquat', 'singleLegRdl', 'dbRow'], trunk: ['pallof'], protect: ['calfRaise'], condition: 'runIntervals' }),
      role('cam', 'Attacking midfielder (number 10)', 'Works in tight spaces between the lines: quick first steps, sharp turns and balance under contact.',
        { power: ['skaterBounds', 'yLateralBound'], strength: ['bulgarian', 'trapBarDeadlift', 'singleLegRdl'], trunk: ['landmineRotation'], protect: ['dropStick', 'calfRaise'], condition: 'turn505' }),
      role('wide', 'Winger', 'The most high-intensity running and 1v1 cutting: top speed, change of direction and ACL-safe landing.',
        { power: ['skaterBounds', 'yLateralBound'], strength: ['hipThrust', 'trapBarDeadlift', 'singleLegRdl'], trunk: ['pallof'], protect: ['dropStick', 'calfRaise'], condition: 'runSprints' }),
      role('st', 'Striker', 'Straight sprints and jumps come before most goals; holding off defenders.',
        { power: ['jumpSquat', 'hyroxSledPush'], strength: ['hipThrust', 'squat', 'xStandingDumbbellShoulderPress'], trunk: ['landmineRotation'], protect: ['dropStick'], condition: 'runSprints' }),
    ],
    gaps: 'No trials of position-specific gym programmes; picks follow each position\'s demands.',
    season: { off: 'Strength and muscle, 2–3 sessions a week.', pre: '2 sessions of strength and power; start the Nordic and Copenhagen build-up.', in: '1–2 sessions a week holds the gains (one every two weeks loses them). Heavy early in the week, primers the day before a match.', peak: 'Before a key match or tournament: cut the work by about half over 1–2 weeks and keep it fast and heavy.', rtp: 'Back from injury, once cleared: straight running, then cutting, then full training, then match minutes built up.' },
  },
  {
    id: 'hockey', name: 'Field hockey', icon: '🏑',
    intro: 'Dribbling in a crouch loads the lower back. Ankle sprains are the most common injury.',
    protect: ['nordic', 'copenhagen', 'backExt'],
    roles: [
      role('gk', 'Goalkeeper', 'Low crouch, lateral splits and slides in heavy kit.',
        { power: ['yLateralBound'], strength: ['lateralLunge', 'gobletSquat', 'cossack'], trunk: ['pallof', 'sidePlank'], protect: ['y9090Hamstring'], condition: 'turn505' },
        { gaps: 'Hockey goalkeepers are barely studied.' }),
      role('def', 'Defender', 'Braking and side-to-side work in a low stance; ball impact at penalty corners.',
        { power: ['skaterBounds'], strength: ['trapBarDeadlift', 'bulgarian', 'singleLegRdl'], trunk: ['sidePlank'], protect: ['dropStick'], condition: 'turn505' }),
      role('mid', 'Midfielder', 'High distance and repeated sprints; posture endurance.',
        { power: ['yLateralBound'], strength: ['frontSquat', 'hipThrust'], trunk: ['suitcaseCarry', 'sidePlank', 'deadBug'], protect: [], condition: 'runIntervals' }),
      role('pc', 'Penalty-corner specialist (drag-flicker)', 'A long, low lunge and a fast whip through the hips and trunk: high, repeated load on the lower back and the front leg.',
        { power: ['mbShotPut', 'yLateralBound'], strength: ['bulgarian', 'singleLegRdl', 'trapBarDeadlift'], trunk: ['landmineRotation', 'sidePlank', 'backExtHold'], protect: ['dropStick'], condition: 'turn505' },
        { gaps: 'Drag-flick research is small: mostly movement studies and lower-back case series.' }),
      role('fwd', 'Forward', 'Highest top speed and work rate; power in a low dribbling position.',
        { power: ['trapBarJump', 'hyroxSledPush'], strength: ['hipThrust', 'singleLegRdl'], trunk: ['landmineRotation'], protect: [], condition: 'runSprints' }),
    ],
    gaps: 'Prevention programmes are borrowed from football; not yet tested in hockey.',
    season: { off: 'Strength, aerobic base and back endurance.', pre: 'Power and repeated sprints.', in: 'At least one strength session a week; primers only during tournaments.', peak: 'Tournament: primers only, short and sharp, and the back endurance work.', rtp: 'Back from injury, once cleared: straight running, then cutting in the low dribbling position, then stick work and full training.' },
  },
  {
    id: 'mma', name: 'MMA', icon: '🥋',
    intro: 'Fights are mostly aerobic with explosive bursts (about 1 part work to 2–4 parts recovery). Lower-body power and relative strength separate higher-level fighters.',
    protect: ['neckIso', 'farmerCarry'],
    roles: [
      role('striker', 'Striker', 'Standing exchanges and takedown defence: rotational and leg power.',
        { power: ['mbShotPut', 'landminePunch', 'jumpSquat'], strength: ['trapBarDeadlift', 'bulgarian'], trunk: ['pallof'], protect: ['singleLegRdl'], condition: 'bikeIntervals' }),
      role('grappler', 'Grappler / wrestler', 'Long isometric efforts, grip fights and takedowns: maximal strength, grip and neck.',
        { power: ['trapBarJump'], strength: ['deadlift', 'frontSquat', 'imtp', 'pullUp'], trunk: ['backExt'], protect: ['towelPullUp', 'nordic', 'copenhagen'], condition: 'hyroxSledPush' }),
      role('allround', 'All-rounder', 'Both: one power day, one strength day; neck and grip all year.',
        { power: ['mbShotPut', 'jumpSquat'], strength: ['trapBarDeadlift', 'frontSquat', 'pullUp'], trunk: ['pallof'], protect: ['towelPullUp'], condition: 'bikeIntervals' }),
    ],
    gaps: 'No studies compare MMA styles. Neck training may reduce head acceleration but is not proven to prevent concussion.',
    season: { off: 'Off camp: build strength 3 times a week and the aerobic base. Fix weak links (neck, grip).', pre: 'Fight camp: 2–3 gym sessions, strength turning into power; rounds that match the fight.', in: 'Between fights: two short gym sessions hold strength and power around sparring.', peak: 'Taper and fight week: cut volume by about half, keep it sharp. Weight cutting only with medical supervision.', rtp: 'Back from injury, once cleared: conditioning and gym first, then drilling, then light sparring, then hard sparring.' },
  },
  {
    id: 'boxing', name: 'Boxing', icon: '🥊',
    intro: 'Punch impact is strongly linked to lower-body power and upper-body explosive strength. Hand injuries are the most common upper-limb injury.',
    protect: ['neckIso', 'eccWristExt'],
    roles: [
      role('out', 'Out-boxer', 'Highest punch volume and footwork: aerobic engine, springy calves, shoulder endurance.',
        { power: ['pogoJumps', 'yPlyoPushUp'], strength: ['bulgarian', 'calfRaise'], trunk: ['pallof'], protect: ['facePull', 'bandER'], condition: 'runIntervals' }),
      role('pressure', 'Pressure fighter', 'Sustained output and inside work: repeated rotational power and trunk stiffness.',
        { power: ['mbShotPut', 'landmineRotation'], strength: ['trapBarDeadlift'], trunk: ['pallof', 'farmerCarry'], protect: [], condition: 'bikeIntervals' }),
      role('power', 'Power puncher', 'Fewer, maximal punches: maximal strength, then explosive power.',
        { power: ['trapBarJump', 'landminePunch', 'mbShotPut', 'yPlyoPushUp'], strength: ['trapBarDeadlift', 'squat'], trunk: ['cableChop'], protect: ['wristCurl'], condition: 'runSprints' }),
    ],
    gaps: 'No studies compare boxing styles; the styles are built from sport-level research.',
    season: { off: 'Strength and aerobic base.', pre: 'Fight camp: power and 3-minute rounds with 1-minute rest.', in: 'Between fights: two short sessions hold strength around sparring.', peak: 'Taper the last 2 weeks; primers in fight week. No extreme weight cutting.', rtp: 'Back from injury, once cleared: roadwork and gym first, then bag and pads, then light sparring, then hard sparring.' },
  },
  {
    id: 'padel', name: 'Padel', icon: '🎾',
    intro: 'Rallies last about 10–15 seconds. Elbow, shoulder and ankle are the most injured areas. Wear eye protection.',
    protect: ['bandER', 'eccWristExt', 'copenhagen'],
    roles: [
      role('left', 'Left side (revés)', 'More smashes, winners and accelerations; left-side players tend to be stronger.',
        { power: ['mbShotPut', 'skaterBounds'], strength: ['squat', 'nordic', 'bulgarian'], trunk: ['cableChop'], protect: ['pronYTW', 'platePinch'], condition: 'turn505' }),
      role('right', 'Right side (drive)', 'More defence and longer rallies: repeated efforts and change of direction.',
        { power: ['yLateralBound', 'jumpSquat'], strength: ['bulgarian', 'reverseLunge', 'singleLegRdl'], trunk: ['pallof'], protect: ['pronYTW'], condition: 'turn505' }),
    ],
    gaps: 'Padel injury research is mostly surveys; programmes borrow from tennis and handball.',
    season: { off: 'Strength 2–3 times a week and the shoulder programme 3 times a week.', pre: 'Power and rally-length intervals (10–15 s on).', in: '1–2 short heavy sessions; shoulder and ankle work in the warm-up.', peak: 'Tournament week: short primers, no new exercises, shoulder work in the warm-up.', rtp: 'Back from injury, once cleared: straight running, then court movement, then strokes and smashes, then match play.' },
  },
  {
    id: 'tennis', name: 'Tennis', icon: '🎾',
    intro: 'Points last under 10 seconds with 3–5 times as much rest. The serve is the hardest stroke on the shoulder; a weak external-rotation ratio predicts shoulder problems.',
    protect: ['bandER', 'pronYTW', 'eccWristExt'],
    roles: [
      role('aggressive', 'Aggressive baseliner / serve-and-volley', 'More serves, overheads and hard braking.',
        { power: ['mbShotPut', 'yOverheadSlam', 'jumpSquat'], strength: ['trapBarDeadlift', 'bulgarian'], trunk: ['pallof'], protect: ['crossBody'], condition: 'runSprints' }),
      role('allcourt', 'All-court player', 'Baseline rallies mixed with approaches to the net: speed forward and back, and a strong serve.',
        { power: ['mbShotPut', 'yLateralBound'], strength: ['trapBarDeadlift', 'bulgarian', 'singleLegRdl'], trunk: ['pallof'], protect: ['crossBody', 'calfRaise'], condition: 'turn505' }),
      role('counter', 'Counter-puncher / defensive', 'Longer rallies and constant lateral movement.',
        { power: ['yLateralBound'], strength: ['bulgarian', 'lateralLunge', 'singleLegRdl'], trunk: ['sidePlank'], protect: ['copenhagen', 'calfRaise'], condition: 'runIntervals' }),
    ],
    gaps: 'Only juniors have been compared by style.',
    season: { off: 'Strength and the shoulder programme.', pre: 'Power and point-length intervals.', in: '1–2 short heavy sessions; cut gym volume by about half in tournament weeks.', peak: 'Tournament: primers only and the shoulder programme; keep serving volume steady.', rtp: 'Back from injury, once cleared: straight running, then court movement, then groundstrokes, then a gradual serving build-up, then match play.' },
  },
  {
    id: 'squash', name: 'Squash', icon: '🎾',
    intro: 'The most demanding racket sport: about 92% of max heart rate and 70% of the match in play. One match drops thigh strength by 16%.',
    protect: ['copenhagen', 'calfRaise', 'eccWristExt'],
    roles: [
      role('attack', 'Attacking player', 'Shorter, explosive rallies: first step, change of direction, rotation.',
        { power: ['skaterBounds', 'mbShotPut'], strength: ['bulgarian', 'squat'], trunk: ['cableChop'], protect: ['bandER'], condition: 'turn505' }),
      role('retrieve', 'Retriever / attritional', 'Rallies over 20 seconds: aerobic engine and lunge endurance.',
        { power: ['yLateralBound'], strength: ['reverseLunge', 'legPress', 'lateralLunge'], trunk: ['pallof'], protect: ['seatedCalf'], condition: 'runIntervals' }),
    ],
    gaps: 'No studies compare squash styles.',
    season: { off: 'Aerobic intervals 2–3 times a week and lunge strength.', pre: 'Repeated sprints and ghosting-style change of direction.', in: '1–2 short heavy sessions; hydrate well (indoor heat).', peak: 'Tournament: short ghosting primers, no heavy legs in the last 3 days.', rtp: 'Back from injury, once cleared: straight running, then slow ghosting, then full-speed ghosting, then solo hitting, then games.' },
  },
  // Endurance and hybrid racing (QK, 2026-12-02: "marathon in athletes, with marathon workouts"; HYROX moved here from
  // the general programmes). Gym days keep the legs and trunk strong enough to hold form for hours; run days carry the
  // engine (polarised: mostly easy, one quality session, one long run; Seiler 2010, Stöggl & Sperlich 2014).
  {
    id: 'marathon', name: 'Marathon', icon: '🏃',
    intro: 'Most running injuries are overuse: calf, Achilles, shin and knee. Strength twice a week cuts that risk and improves running economy.',
    protect: ['tibRaise', 'singleCalf', 'copenhagen'],
    roles: [
      role('first', 'First marathon', 'Finish strong and healthy: build mileage slowly, long run every week, two short gym sessions.',
        { power: ['pogoJumps'], strength: ['bulgarian', 'singleLegRdl', 'stepUp'], trunk: ['sidePlank', 'deadBug'], protect: ['tibRaise', 'singleCalf'], condition: null,
          runs: { off: [['Easy run', 'runEasy'], ['Long run', 'runLong']], pre: [['Easy run', 'runEasy'], ['Tempo run', 'runTempo'], ['Long run', 'runLong']], in: [['Easy run', 'runEasy'], ['Long run', 'runLong']] } }),
      role('time', 'Racing a time', 'A goal time: one interval or tempo session, one long run, the rest easy; heavier strength for economy.',
        { power: ['pogoJumps', 'jumpSquat'], strength: ['trapBarDeadlift', 'bulgarian', 'singleLegRdl'], trunk: ['sidePlank', 'pallof'], protect: ['tibRaise', 'singleCalf'], condition: null,
          runs: { off: [['Easy run', 'runEasy'], ['Long run', 'runLong']], pre: [['Intervals', 'runIntervals'], ['Tempo run', 'runTempo'], ['Long run', 'runLong']], in: [['Tempo run', 'runTempo'], ['Long run', 'runLong']] } },
        { why: 'Heavy and plyometric strength improves running economy by about 2–8% in trained runners (Balsalobre-Fernández 2016).' }),
      role('ultra', 'Ultra / trail', 'Long hours on feet and hills: more single-leg strength, ankles and downhill control.',
        { power: ['pogoJumps'], strength: ['stepUp', 'bulgarian', 'singleLegRdl'], trunk: ['suitcaseCarry', 'sidePlank'], protect: ['tibRaise', 'singleCalf'], condition: null,
          runs: { off: [['Easy run', 'runEasy'], ['Long run', 'runLong']], pre: [['Easy run', 'runEasy'], ['Hill tempo', 'runTempo'], ['Long run', 'runLong']], in: [['Easy run', 'runEasy'], ['Long run', 'runLong']] } }),
    ],
    gaps: 'Strength-for-runners trials are mostly in trained runners over 6–12 weeks.',
    season: { off: 'Base: easy miles and strength.', pre: 'Build: one quality run, the long run grows, strength holds.', in: 'Race block: keep the quality and the long run; gym volume down.', peak: 'Taper: running volume down by about 40–60% over the last 2–3 weeks, some race-pace work kept.', rtp: 'Back from injury, once cleared: walk–run, then easy running, then the long run, then quality sessions.' },
  },
  {
    id: 'hyrox', name: 'HYROX', icon: '🏋️',
    intro: '8 × 1 km runs, each followed by a station: ski, sled push, sled pull, burpee broad jumps, row, farmer\'s carry, sandbag lunges, wall balls.',
    protect: ['tibRaise', 'copenhagen'],
    roles: [
      role('open', 'Open', 'Finish well: run engine first, then the stations at race weights.',
        { power: ['jumpSquat'], strength: ['trapBarDeadlift', 'bulgarian', 'farmerCarry'], trunk: ['pallof', 'suitcaseCarry'], protect: ['tibRaise'], condition: 'hyroxRun',
          runs: { off: [['Easy run', 'runEasy'], ['Stations', 'hyroxSledPush', 'hyroxWallBalls', 'hyroxRow']], pre: [['Run + station', 'hyroxRun', 'hyroxSki', 'hyroxSledPull'], ['Stations', 'hyroxSledPush', 'hyroxBurpeeBJ', 'hyroxWallBalls'], ['Long run', 'runLong']], in: [['Race practice', 'hyroxRun', 'hyroxLunges', 'hyroxWallBalls'], ['Easy run', 'runEasy']] } }),
      role('pro', 'Pro', 'Heavier sleds and faster splits: more strength, more race-pace running.',
        { power: ['jumpSquat', 'pogoJumps'], strength: ['trapBarDeadlift', 'frontSquat', 'farmerCarry'], trunk: ['pallof', 'suitcaseCarry'], protect: ['tibRaise'], condition: 'hyroxRun',
          runs: { off: [['Intervals', 'runIntervals'], ['Stations', 'hyroxSledPush', 'hyroxSledPull', 'hyroxWallBalls']], pre: [['Run + station', 'hyroxRun', 'hyroxSki', 'hyroxSledPush'], ['Stations', 'hyroxSledPull', 'hyroxBurpeeBJ', 'hyroxFarmers'], ['Tempo run', 'runTempo']], in: [['Race practice', 'hyroxRun', 'hyroxRow', 'hyroxWallBalls'], ['Easy run', 'runEasy']] } }),
      role('doubles', 'Doubles / relay', 'Shared stations, faster efforts: repeat high-intensity work with short rests.',
        { power: ['jumpSquat'], strength: ['trapBarDeadlift', 'bulgarian', 'farmerCarry'], trunk: ['pallof'], protect: ['tibRaise'], condition: 'runIntervals',
          runs: { off: [['Easy run', 'runEasy'], ['Stations', 'hyroxSledPush', 'hyroxWallBalls']], pre: [['Intervals', 'runIntervals'], ['Stations', 'hyroxSki', 'hyroxSledPull', 'hyroxBurpeeBJ']], in: [['Race practice', 'hyroxRun', 'hyroxWallBalls'], ['Easy run', 'runEasy']] } }),
    ],
    gaps: 'HYROX-specific research is new; built from hybrid and concurrent-training studies and race demands.',
    season: { off: 'Engine and strength base.', pre: 'Race-specific: runs paired with stations.', in: 'Race practice: runs paired with stations at race weight.', peak: 'Race week: fresh legs, a few short race-pace pieces.', rtp: 'Back from injury, once cleared: walk–run and stations at light weights, then race weights, then race practice.' },
  },
];

export const PHASES = [
  { id: 'off', name: 'Off-season', sub: 'Build strength and muscle' },
  { id: 'pre', name: 'Pre-season', sub: 'Turn it into speed and power' },
  { id: 'in', name: 'In-season', sub: 'Stay strong and fresh for games' },
  { id: 'peak', name: 'Taper / peak', sub: 'Fresh and sharp for the big one' },
  { id: 'rtp', name: 'Return to play', sub: 'Back from injury, step by step' },
];

// Competitive level, asked at sign-up (QK, 2026-12-06). Recorded with the athlete and shown on the programme.
export const LEVELS = [
  { id: 'pro', name: 'Professional', sub: 'Paid to play, or a national squad' },
  { id: 'semi', name: 'Semi-pro', sub: 'Top domestic or regional level' },
  { id: 'club', name: 'Club or academy', sub: 'Regular training and matches' },
  { id: 'school', name: 'School or university', sub: 'Team at school, college or university' },
];
export const levelById = id => LEVELS.find(l => l.id === id) || null;
export const sportById = id => SPORTS.find(s => s.id === id);
export const roleOf = (sport, id) => sportById(sport)?.roles.find(r => r.id === id);

// Sets × reps by category and phase.
const DOSE = {
  off: { power: [3, '5', 120], strength: [4, '5-6', 150], trunk: [3, '10/side', 60], protect: [3, '6', 60], condition: [1, '20 min', 0] },
  pre: { power: [4, '3-5', 150], strength: [3, '3-5', 180], trunk: [3, '8/side', 60], protect: [2, '6', 60], condition: [1, '15 min', 0] },
  in: { power: [3, '3', 120], strength: [2, '3-5', 150], trunk: [2, '8/side', 45], protect: [2, '5', 45], condition: [1, '10 min', 0] },
  peak: { power: [2, '3', 150], strength: [2, '2-3', 180], trunk: [1, '8/side', 45], protect: [1, '5', 45], condition: [1, '8 min', 0] },
  rtp: { power: [2, '3', 90], strength: [3, '8-10', 90], trunk: [2, '8/side', 45], protect: [3, '8', 60], condition: [1, '15 min easy', 0] },
};
// Movement drills (js/sportdepth.js): which drill of a direction each phase uses (0 = the first, the gentler one).
const DRILL_PICK = { off: 0, pre: 1, in: 1, peak: 1, rtp: 0 };
const REPS = {
  linear: { off: '10 m', pre: '20 m', in: '10 m', peak: '10 m', rtp: '40 m, easy build-up' },
  cod: { off: '2 each way', pre: '2 each way', in: '2 each way', peak: '1 each way', rtp: '2 each way, gentle' },
  lateral: { off: '5 m each way', pre: '5 m each way', in: '5 m each way', peak: '5 m each way', rtp: '5 m each way, slow' },
  vertical: { off: '3 each leg', pre: '3', in: '3', peak: '3', rtp: '3 each leg, low box' },
};
/** One movement-direction drill as a programme item: [id, rounds, reps, rest]. Rounds grow inside the block. */
function drill(lib, dir, phase, week = 1) {
  const ids = DIRECTIONS[dir]?.drills || [], id = ids[Math.min(DRILL_PICK[phase] ?? 0, ids.length - 1)];
  if (!id || !lib[id]) return null;
  return [id, drillDose(phase, dir, week).rounds, REPS[dir][phase] || REPS[dir].pre, dir === 'vertical' ? 90 : 60];
}
const it = (lib, id, cat, phase, scale = 1, blk = null) => {
  if (!lib[id]) return null;
  let [sets, reps, rest] = blk ? blockDose(blk.block, cat, blk.week) : DOSE[phase][cat];
  const x = lib[id];
  if (x.hold) reps = `${x.hold}s`;
  if (x.coach === 'timer') reps = `${x.mins || 1} min`;
  if (x.kind === 'run' || x.kind === 'cardio' || x.coach === 'intervals') { sets = 1; reps = `${x.rounds || 8} rounds`; rest = 0; }
  reps = fitReps(x, reps); // no load, no heavy range: a glute bridge or band rotation gets bodyweight reps (js/reprange.js)
  return [id, Math.max(1, Math.round(sets * scale)), reps, rest];
};
const uniq = xs => [...new Set(xs.filter(Boolean))];

/* The strength base every field, court and combat athlete builds on (QK, 2026-12-06, from his UKSCA training): a
   heavy hinge, an upper-body pull and press, and a weightlifting derivative for power. Weightlifting derivatives:
   hang power clean in the off- and pre-season; in-season the clean pull (no catch: less to learn, less fatigue).
   Suchomel, Comfort & Stone 2015 (Sports Med 45:823) and Suchomel et al. 2017 (Sports Med 47:663) on weightlifting
   derivatives; NSCA/UKSCA practice. Endurance roles (run days) keep their own plan. */
const HINGES = ['deadlift', 'trapBarDeadlift'], PULLS = ['pullUp', 'chinUp', 'bentRow', 'dbRow', 'cableRow', 'towelPullUp'],
  PRESSES = ['press', 'landminePress', 'benchPress', 'dbBench', 'dbShoulderPress', 'xStandingDumbbellShoulderPress', 'yPushPress'];
const OLY = { off: 'yHangPowerClean', pre: 'yHangPowerClean', in: 'yCleanPull' };
function base(r, lib) {
  if (r.runs) return { hinge: null, pull: null, push: null, oly: () => null };
  const has = (list) => [...(r.strength || []), ...(r.power || []), ...(r.protect || [])].some(x => list.includes(x));
  const pick = (list, id) => (has(list) || !lib[id] ? null : id);
  return { hinge: pick(HINGES, 'trapBarDeadlift'), pull: pick(PULLS, 'pullUp'), push: pick(PRESSES, 'press'), oly: ph => (lib[OLY[ph]] ? OLY[ph] : null) };
}

/**
 * A programme for sport + role + phase, in the same shape as programs.js.
 * Off-season: 3 days. Pre-season: 2 days. In-season: 2 short days.
 * focus (optional, from the Athlete Combine, js/combine/): { limiter: { name, cat, ex: [ids] }, fixes: [{ title, ex: [ids] }] }.
 * The limiter's work opens every day (done fresh); up to two movement fixes follow it. Their ids win over
 * the role's own picks when both appear, so nothing is doubled.
 */
export function buildProgram(sportId, roleId, phase, lib, focus = null, opts = {}) {
  const sp = sportById(sportId), r = roleOf(sportId, roleId); if (!sp || !r) return null;
  // opts.block / opts.week: the season block the athlete is in (js/periodise.js) sets the sets × reps; without it, the phase's.
  const blk = opts.block && BLOCKS[opts.block] ? { block: opts.block, week: opts.week || 1 } : null;
  const k = r.volume || 1, I = (id, cat) => it(lib, id, cat, phase, k, blk);
  const protect = uniq([...(sp.protect || []), ...(r.protect || [])]);
  const P = r.power || [], S = r.strength || [], T = r.trunk || [];
  const B = base(r, lib), Oly = ph => { const x = B.oly(ph) && I(B.oly(ph), 'power'); return x ? [x[0], x[1], '3', x[3]] : null; }; // weightlifting: 3s, always
  const week = opts.week || 1, dirs = rankedDirections(sportId, roleId) || [], D = (i, ph = phase) => dirs[i] ? drill(lib, dirs[i], ph, week) : null;
  const days = [];
  if (phase === 'off') {
    days.push({ name: 'Strength', focus: 'Main lifts and trunk', items: [...uniq([B.hinge, S[0], S[1], B.pull, B.push, S[2]]).slice(0, 5).map(x => I(x, 'strength')), ...T.slice(0, 2).map(x => I(x, 'trunk')), I(protect[0], 'protect')] });
    days.push({ name: 'Power + protect', focus: 'Explosive work and injury prevention', items: [D(0), Oly('off'), ...P.slice(0, 2).map(x => I(x, 'power')), ...protect.slice(1, 4).map(x => I(x, 'protect')), I(r.condition, 'condition')] });
    days.push({ name: 'Strength + engine', focus: 'Second strength day and conditioning', items: [D(1), ...S.slice(1, 3).map(x => I(x, 'strength')), I(P[2] || P[0], 'power'), ...T.slice(2).map(x => I(x, 'trunk')), I(protect[0], 'protect'), I(r.condition, 'condition')] });
  } else if (phase === 'pre') {
    days.push({ name: 'Power', focus: 'Heavy, then fast', items: [D(0), Oly('pre'), I(B.hinge || S[0], 'strength'), B.hinge ? I(S[0], 'strength') : null, ...P.slice(0, 3).map(x => I(x, 'power')), I(T[0], 'trunk'), I(protect[0], 'protect')] });
    days.push({ name: 'Speed + protect', focus: 'Sport-speed work and prevention', items: [D(1), D(2), I(S[1] || S[0], 'strength'), I(B.pull, 'strength'), I(B.push, 'strength'), I(P[1] || P[0], 'power'), ...protect.slice(1, 4).map(x => I(x, 'protect')), I(r.condition, 'condition')] });
  } else if (phase === 'in') {
    days.push({ name: 'Maintain A', focus: 'Short and heavy, early in the week', items: [Oly('in'), I(B.hinge || S[0], 'strength'), B.hinge ? I(S[0], 'strength') : null, I(P[0], 'power'), I(T[0], 'trunk'), I(protect[0], 'protect')] });
    days.push({ name: 'Maintain B', focus: 'Prevention dose and a primer', items: [D(0), I(S[1] || S[0], 'strength'), I(B.pull, 'strength'), ...protect.slice(1, 3).map(x => I(x, 'protect')), I(P[1] || P[0], 'power')] });
  } else if (phase === 'peak') {
    // Taper: about half the work, the weights kept heavy, fast and few (Bosquet 2007).
    days.push({ name: 'Sharpen A', focus: 'Heavy and fast, little of it', items: [D(0), I(S[0], 'strength'), I(P[0], 'power'), I(protect[0], 'protect')] });
    days.push({ name: 'Sharpen B', focus: 'A primer: a few fast reps, no fatigue', items: [D(1), I(P[1] || P[0], 'power'), I(T[0], 'trunk'), I(protect[1], 'protect')] });
  } else {
    // Return to play: rebuild strength, then movement in order: straight running, landing, cutting, side-on.
    const open = rtpOpen(week), mv = ['linear', 'vertical', 'cod', 'lateral'].filter(k => open.includes(k) && dirs.includes(k)).map(k => drill(lib, k, 'rtp', week));
    // Landing, cutting or side-on drills that sit in the role's lists wait for their step too.
    const shut = new Set(Object.keys(DIRECTIONS).filter(k => !open.includes(k)).flatMap(k => DIRECTIONS[k].drills)), ok = x => x && !shut.has(x);
    const PR = protect.filter(ok), PW = P.filter(ok);
    days.push({ name: 'Rebuild strength', focus: 'Main lifts at a comfortable weight', items: [...S.slice(0, 3).map(x => I(x, 'strength')), I(B.pull, 'strength'), I(B.push, 'strength'), I(T[0], 'trunk'), I(PR[0], 'protect')] });
    days.push({ name: 'Move again', focus: 'Movement back in order, one step at a time', items: [...mv, ...PR.slice(1, 3).map(x => I(x, 'protect')), I(r.condition, 'condition')] });
    days.push({ name: 'Rebuild + power', focus: 'Second strength day, light jumps once landing feels fine', items: [I(S[1] || S[0], 'strength'), I(S[2], 'strength'), open.includes('vertical') ? I(PW[0], 'power') : null, I(T[1] || T[0], 'trunk'), I(PR[0], 'protect'), I(PR[1], 'protect')] });
  }
  // Endurance sports: their run (and station) days follow the gym days, one day each.
  for (const [name, ...ids] of (r.runs?.[phase] || r.runs?.[{ peak: 'in', rtp: 'off' }[phase]] || [])) {
    const items = ids.map(id => lib[id] ? [id, 1, lib[id].kind === 'run' || /^run/.test(id) ? (id === 'runLong' ? (phase === 'off' ? '60–75 min easy' : '75–120 min easy') : id === 'runEasy' ? '30–45 min easy' : id === 'runTempo' ? '20–30 min steady-hard' : id === 'runIntervals' ? '6 × 2 min hard' : '1 km') : id === 'hyroxRun' ? '1 km' : '1 round', 0] : null).filter(Boolean);
    if (items.length) days.push({ name, focus: ids.some(x => /^hyrox/.test(x)) ? 'HYROX stations at race weight' : 'Running', items });
  }
  if (focus) {
    const lim = focus.limiter ? focus.limiter.ex.map(x => I(x, focus.limiter.cat)) : [];
    const fix = uniq((focus.fixes || []).flatMap(f => f.ex)).slice(0, 2).map(x => I(x, 'protect'));
    for (const d of days) d.items = [...lim, ...fix, ...d.items];
  }
  for (const d of days) { const seen = new Set(); d.items = d.items.filter(x => x && !seen.has(x[0]) && seen.add(x[0])); }
  const ph = PHASES.find(p => p.id === phase);
  return {
    id: `ath-${sportId}-${roleId}-${phase}`, name: `${sp.name}: ${r.name}`, goal: `${sp.name} · ${ph.name}`, level: 'Athlete',
    days: days.length, weeks: phase === 'in' ? 12 : phase === 'peak' ? 2 : 6, athlete: { sport: sportId, role: roleId, phase },
    block: blk ? { id: blk.block, name: BLOCKS[blk.block].name, week: blk.week, emphasis: BLOCKS[blk.block].emphasis, rir: BLOCKS[blk.block].rir } : undefined,
    tagline: r.desc, method: `${sp.season[phase]} ${r.why || ''}${focusNote(focus)}`.trim(), flag: r.flag, focus: focus || undefined, gaps: [r.gaps, sp.gaps].filter(Boolean).join(' '),
    plan: days,
  };
}

const focusNote = f => !f ? '' : ` From your Athlete Combine: ${[f.limiter && `your #1 limiter is ${f.limiter.name.toLowerCase()}, so its work opens every session`, f.fixes?.length && `movement work for ${f.fixes.map(x => x.title.toLowerCase()).join(' and ')}`].filter(Boolean).join('; ')}.`;

/** Parse an athlete programme id back into its parts (for saved state). */
export function parseId(id) {
  const m = /^ath-([a-z]+)-([A-Za-z]+)-(off|pre|in|peak|rtp)$/.exec(id || ''); return m ? { sport: m[1], role: m[2], phase: m[3] } : null;
}
