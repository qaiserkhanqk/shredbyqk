// Athlete section: sport → position/style → season phase → a gym programme built from sport science.
// Every role lists the exercises its research brief recommends (SCIENCE.md, "Athletes"), grouped as:
//   power (explosive work), strength (main lifts), trunk (rotation and anti-rotation), protect
//   (injury prevention that runs all year) and condition (energy-system work that matches the sport).
// The generator turns a role into the same program shape as programs.js, so QK's weights, the Today
// plan, workout mode, warm-ups, the monthly refresh and swaps all work unchanged.
// How many sessions, sets and conditioning each training level gets, and why: docs/athlete-programming-logic.md.
// Where research is thin, the role says so in `gaps`; the app shows it rather than overclaiming.

const role = (id, name, desc, picks, extra = {}) => ({ id, name, desc, ...picks, ...extra });

import { BLOCKS, dose as blockDose, microcycle } from './periodise.js';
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
    season: { off: 'Strength and muscle; rebuild bowling volume gradually.', pre: 'Turn strength into power; build bowling load slowly (no big weekly jumps).', in: 'Short sessions to hold strength; keep the Nordic and Copenhagen work.', peak: 'Before a big series or tournament: half the gym work, weights kept heavy; hold bowling load steady rather than raise it.', rtp: 'Back from injury, once cleared: running and gym first, then bowling built back over weeks, a few overs a session with no big weekly jumps.' },
  },
  {
    id: 'football', name: 'Football', icon: '⚽',
    // Exercise-based knee and ACL injury prevention: JOSPT guideline, 2023 update (PMID 36587265), replaces the 2018 one.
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
      role('wide', 'Winger', 'The most high-intensity running and 1v1 cutting: top speed, change of direction and landing control.',
        { power: ['skaterBounds', 'yLateralBound'], strength: ['hipThrust', 'trapBarDeadlift', 'singleLegRdl'], trunk: ['pallof'], protect: ['dropStick', 'calfRaise'], condition: 'runSprints' }),
      role('st', 'Striker', 'Straight sprints and jumps come before most goals; holding off defenders.',
        { power: ['jumpSquat', 'hyroxSledPush'], strength: ['hipThrust', 'squat', 'xStandingDumbbellShoulderPress'], trunk: ['landmineRotation'], protect: ['dropStick'], condition: 'runSprints' }),
    ],
    gaps: 'No trials of position-specific gym programmes; picks follow each position\'s demands.',
    season: { off: 'Strength, muscle and the aerobic base.', pre: 'Strength turns into power (weightlifting and jumps) and match-speed running; build up the Nordic and Copenhagen work.', in: 'At least one strength session a week holds the gains (one every two weeks loses them). Heavy early in the week, primers close to the match.', peak: 'Before a key match or tournament: cut the work by about half over 1–2 weeks and keep it fast and heavy.', rtp: 'Back from injury, once cleared: straight running, then cutting, then full training, then match minutes built up.' },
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
    season: { off: 'Off camp: build strength and the aerobic base. Fix weak links (neck, grip).', pre: 'Fight camp: strength turning into power; rounds that match the fight.', in: 'Between fights: short gym sessions hold strength and power around sparring.', peak: 'Taper and fight week: cut volume by about half, keep it sharp. Weight cutting only with medical supervision.', rtp: 'Back from injury, once cleared: conditioning and gym first, then drilling, then light sparring, then hard sparring.' },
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
    season: { off: 'Strength and aerobic base.', pre: 'Fight camp: power and 3-minute rounds with 1-minute rest.', in: 'Between fights: short sessions hold strength around sparring.', peak: 'Taper the last 2 weeks; primers in fight week. No extreme weight cutting.', rtp: 'Back from injury, once cleared: roadwork and gym first, then bag and pads, then light sparring, then hard sparring.' },
  },
  // Four combat sports added 18 Dec 2026 (QK: "build ... the four sport profiles"). Sport-level facts are from one
  // review or study each (cited in js/sportdepth.js SOURCES); every style split below is our judgement [J].
  {
    id: 'wrestling', name: 'Wrestling', icon: '🤼',
    intro: 'Matches need a good aerobic base to last and recover between periods. Anaerobic power and capacity, maximal and isometric strength, explosive strength and strength endurance separate higher-level wrestlers; flexibility does not.',
    protect: ['neckIso', 'copenhagen'],
    roles: [
      role('light', 'Lighter weights', 'Speed in scrambles and shots: explosive and relative strength, repeat efforts.',
        { power: ['trapBarJump', 'jumpSquat'], strength: ['frontSquat', 'pullUp'], trunk: ['pallof'], protect: ['towelPullUp', 'platePinch'], condition: 'bikeIntervals' }),
      role('heavy', 'Heavier weights', 'Hand fighting, lifts and holding position: maximal and isometric strength, grip.',
        { power: ['trapBarJump', 'mbShotPut'], strength: ['deadlift', 'imtp', 'frontSquat'], trunk: ['backExt'], protect: ['towelPullUp', 'farmerCarry'], condition: 'hyroxSledPush' }),
    ],
    gaps: 'The review found the same main qualities across styles and weight classes; the lighter/heavier split here is our judgement. Most studies are on men. Neck training is not proven to prevent neck injury.',
    season: { off: 'Strength, isometric strength and the aerobic base; neck and grip all year.', pre: 'Strength turning into power; match-length efforts with short recoveries.', in: 'Short gym sessions hold strength and power around mat work.', peak: 'Taper before the event: cut volume by about half, keep it sharp. Making weight only with medical supervision.', rtp: 'Back from injury, once cleared: conditioning and gym first, then drilling, then live wrestling at low intensity, then full live.' },
  },
  {
    id: 'bjj', name: 'Brazilian jiu-jitsu', icon: '🥋',
    intro: 'Matches are stop-start: hard grip and power actions between moderate and easy work, often four to six matches in a competition day. Maximal, isometric and strength-endurance qualities go with success; aerobic fitness did not separate levels.',
    protect: ['neckIso', 'towelPullUp'],
    roles: [
      role('gi', 'Gi', 'Long grip fights on the jacket: grip strength endurance, pulling strength.',
        { power: ['trapBarJump'], strength: ['trapBarDeadlift', 'pullUp'], trunk: ['pallof'], protect: ['platePinch', 'bandER'], condition: 'bikeIntervals' }),
      role('nogi', 'No-gi', 'Faster scrambles with fewer grips: lower-body power and pulling strength.',
        { power: ['trapBarJump', 'mbShotPut'], strength: ['trapBarDeadlift', 'frontSquat', 'pullUp'], trunk: ['pallof'], protect: ['farmerCarry', 'bandER'], condition: 'bikeIntervals' }),
    ],
    gaps: 'No studies compare gi and no-gi; the two styles here differ by grip work only (our judgement). Few studies include women, and power in matches is not yet well described.',
    season: { off: 'Strength, grip endurance and the aerobic base.', pre: 'Strength turning into power; rolls that match match length with short rests.', in: 'Short gym sessions hold strength around rolling.', peak: 'Taper before the competition: cut volume by about half, keep it sharp. Making weight only with medical supervision.', rtp: 'Back from injury, once cleared: conditioning and gym first, then drilling, then positional rolling, then full rolling.' },
  },
  {
    id: 'taekwondo', name: 'Taekwondo', icon: '🦵',
    intro: 'A kicking sport. High leg power, from jumps and the stretch-shortening cycle, goes with success internationally; moderate to high aerobic fitness supports fighting and recovery between matches; the legs need a high range of movement.',
    protect: ['copenhagen', 'tibRaise'],
    roles: [
      role('attacker', 'Attacker', 'Repeated fast kicks and pressure: leg power, single-leg strength.',
        { power: ['skaterBounds', 'yLateralBound', 'jumpSquat'], strength: ['bulgarian', 'frontSquat'], trunk: ['pallof'], protect: ['singleCalf', 'copenhagen'], condition: 'runSprints' }),
      role('counter', 'Counter-fighter', 'Waits and counters: springy legs, balance on one leg, quick reactions.',
        { power: ['pogoJumps', 'yFrontBoxJump'], strength: ['bulgarian', 'singleLegRdl'], trunk: ['cableChop'], protect: ['tibRaise', 'singleCalf'], condition: 'runIntervals' }),
    ],
    gaps: 'Most studies are on international athletes. No studies compare fighting styles; attacker and counter-fighter are our judgement.',
    season: { off: 'Strength, leg power and the aerobic base; hip range of movement.', pre: 'Power and repeated bouts that match the round length.', in: 'Short gym sessions hold strength and power around sparring.', peak: 'Taper before the event: cut volume by about half, keep it sharp. Making weight only with medical supervision.', rtp: 'Back from injury, once cleared: conditioning and gym first, then kicking drills, then light sparring, then full sparring.' },
  },
  {
    id: 'muayThai', name: 'Muay Thai', icon: '🥊',
    intro: 'Fights work both the aerobic and anaerobic systems hard: a burst of anaerobic effort early, then more aerobic. Injuries to the legs are the most common, then head injuries in amateurs and professionals.',
    protect: ['neckIso', 'tibRaise', 'copenhagen'],
    roles: [
      role('kicker', 'Kicker', 'Range fighting with kicks: rotational and leg power, single-leg strength, shins and calves.',
        { power: ['skaterBounds', 'landmineRotation', 'mbShotPut'], strength: ['bulgarian', 'trapBarDeadlift'], trunk: ['pallof'], protect: ['tibRaise', 'singleCalf'], condition: 'runIntervals' }),
      role('clinch', 'Clinch fighter', 'Knees and clinch work: pulling strength, neck and grip.',
        { power: ['trapBarJump', 'landminePunch'], strength: ['deadlift', 'pullUp'], trunk: ['pallof'], protect: ['platePinch'], condition: 'bikeIntervals' }),
    ],
    gaps: 'The evidence is thin: one laboratory study of 10 men in a simulated fight and one injury survey. The kicker and clinch styles are our judgement.',
    season: { off: 'Strength and the aerobic base; shins, calves and neck all year.', pre: 'Fight camp: power and rounds that match the fight.', in: 'Between fights: short gym sessions hold strength and power around sparring.', peak: 'Taper the last 2 weeks; primers in fight week. Making weight only with medical supervision.', rtp: 'Back from injury, once cleared: conditioning and gym first, then pads and bag, then light sparring, then hard sparring.' },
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
      // Brief section 3 (13 Dec 2026): left, right, or "I play both / unsure" with a balanced option, never an invented side.
      role('both', 'Both sides / not sure', 'Balanced: the overhead and acceleration work of the left side with the change of direction and repeated efforts of the right.',
        { power: ['mbShotPut', 'yLateralBound'], strength: ['squat', 'bulgarian', 'singleLegRdl'], trunk: ['cableChop'], protect: ['pronYTW', 'platePinch'], condition: 'turn505' }),
    ],
    gaps: 'Padel injury research is mostly surveys; programmes borrow from tennis and handball.',
    season: { off: 'Strength, the aerobic base and the shoulder programme (3 times a week).', pre: 'Power and rally-length intervals (10–15 s on).', in: 'Short heavy sessions; shoulder and ankle work in the warm-up.', peak: 'Tournament week: short primers, no new exercises, shoulder work in the warm-up.', rtp: 'Back from injury, once cleared: straight running, then court movement, then strokes and smashes, then match play.' },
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
    season: { off: 'Strength and the shoulder programme.', pre: 'Power and point-length intervals.', in: 'Short heavy sessions; cut gym volume by about half in tournament weeks.', peak: 'Tournament: primers only and the shoulder programme; keep serving volume steady.', rtp: 'Back from injury, once cleared: straight running, then court movement, then groundstrokes, then a gradual serving build-up, then match play.' },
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
    season: { off: 'Aerobic intervals and lunge strength.', pre: 'Repeated sprints and ghosting-style change of direction.', in: 'Short heavy sessions; hydrate well (indoor heat).', peak: 'Tournament: short ghosting primers, no heavy legs in the last 3 days.', rtp: 'Back from injury, once cleared: straight running, then slow ghosting, then full-speed ghosting, then solo hitting, then games.' },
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

/* Season in ordinary words (brief section 3, 13 Dec 2026): explained when it is asked, and never silently set to
   pre-season. sportWeek() returns needs: ['season'] until the person picks one. */
export const SEASON_WORDS = Object.freeze({
  off: 'Off-season: no matches for a while. The time to build strength, muscle and fitness.',
  pre: 'Preparation (pre-season): the weeks before matches start. Strength is turned into speed and power.',
  in: 'Competition (in-season): matches most weeks. Short sessions keep you strong and fresh for game day.',
  peak: 'Taper: a big match, tournament or race is close. Less work, so you arrive fresh and sharp.',
  rtp: 'Return to play: coming back from an injury once you have been cleared. Step by step back to full training.',
});
export const seasonChoices = () => PHASES.map(p => ({ id: p.id, name: p.name, sub: p.sub, words: SEASON_WORDS[p.id] }));

/* Sport search (brief section 3): the selector is built from SPORTS; common spellings find the right sport. */
export const SPORT_ALIASES = Object.freeze({
  padel: ['paddle', 'paddle tennis', 'padel tennis', 'pádel'], football: ['soccer'], hockey: ['field hockey'],
  mma: ['mixed martial arts', 'cage fighting'], wrestling: ['freestyle', 'greco-roman', 'greco roman', 'kushti', 'folkstyle'], bjj: ['jiu-jitsu', 'jiu jitsu', 'jujitsu', 'grappling', 'gi', 'no-gi'], taekwondo: ['tae kwon do', 'tkd'], muayThai: ['muay thai', 'thai boxing', 'kickboxing'], marathon: ['running', 'road running'], hyrox: ['hyrox race', 'fitness racing'],
});
/** Sports matching a search, best match first: the name or id, then an alias. Empty query → every sport. */
export function findSports(query = '') {
  const q = String(query).trim().toLowerCase(); if (!q) return [...SPORTS];
  const score = s => { const n = s.name.toLowerCase(); return n === q || s.id === q ? 3 : n.startsWith(q) ? 2 : (SPORT_ALIASES[s.id] || []).some(a => a === q || a.startsWith(q)) ? 1.5 : n.includes(q) ? 1 : (SPORT_ALIASES[s.id] || []).some(a => a.includes(q)) ? 0.5 : 0; };
  return SPORTS.map(s => [s, score(s)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

// Competitive level, asked at sign-up (QK, 2026-12-06). Recorded with the athlete and shown on the programme.
export const LEVELS = [
  { id: 'pro', name: 'Professional', sub: 'Paid to play, or a national squad' },
  { id: 'semi', name: 'Semi-pro', sub: 'Top domestic or regional level' },
  { id: 'club', name: 'Club or academy', sub: 'Regular training and matches' },
  { id: 'school', name: 'School or university', sub: 'Team at school, college or university' },
  { id: 'rec', name: 'Recreational', sub: 'I play for fun or fitness' },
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
// Fighters turn and change level on a mat; they do not cut on a run (short sprints stay). Running cuts opened a wrestling warm-up (30 Dec 2026) [J].
const MAT_SPORTS = ['wrestling', 'bjj', 'mma', 'boxing', 'taekwondo', 'muayThai'];
function drill(lib, dir, phase, week = 1, sport = '') {
  if (dir === 'cod' && MAT_SPORTS.includes(sport) && lib.lateralShuffle) return ['lateralShuffle', drillDose(phase, 'lateral', week).rounds, REPS.lateral[phase] || REPS.lateral.pre, 60];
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
   heavy hinge, an upper-body pull and press, and weightlifting derivatives for power. Endurance roles (run days) keep
   their own plan. Sources and the reasoning for every number below: docs/athlete-programming-logic.md. */
const HINGES = ['deadlift', 'trapBarDeadlift'], PULLS = ['pullUp', 'chinUp', 'bentRow', 'dbRow', 'cableRow', 'towelPullUp'],
  PRESSES = ['press', 'landminePress', 'benchPress', 'dbBench', 'dbShoulderPress', 'xStandingDumbbellShoulderPress', 'yPushPress'];
function base(r, lib) {
  if (r.runs) return { hinge: null, pull: null, push: null };
  const has = (list) => [...(r.strength || []), ...(r.power || []), ...(r.protect || [])].some(x => list.includes(x));
  const pick = (list, id) => (has(list) || !lib[id] ? null : id);
  return { hinge: pick(HINGES, 'trapBarDeadlift'), pull: pick(PULLS, 'pullUp'), push: pick(PRESSES, 'press') };
}

/* Training level (QK feedback 2026-12-09, item 14): how much a week the athlete can train and recover from.
   Session counts follow the NSCA season ranges (off-season 4–6 resistance sessions, pre-season 3–4, in-season 1–3) and
   training-status ranges (intermediate 3–4, advanced 4–7); the split between gym and conditioning is coaching judgement. */
export const TIERS = [
  { id: 'rec', name: 'Recreational', sub: 'Training around work or study' },
  { id: 'am', name: 'Competitive amateur', sub: 'Club, school or university competition' },
  { id: 'pro', name: 'Professional', sub: 'Full-time: training is the job' },
];
// Sign-up level → training level. Semi-pro maps to competitive amateur because most semi-pros also work (judgement).
const LEVEL_TIER = { rec: 'rec', school: 'am', club: 'am', semi: 'am', pro: 'pro' };
/** The training level a sign-up level maps to, or null for an unknown level. */
export const tierForLevel = level => LEVEL_TIER[level] || null;
/* A saved tier wins (an explicit choice), except when it was derived from a level that has since changed: an athlete
   saved with { tier, tierFrom: 'club' } who is now { level: 'pro' } gets the pro tier (brief section 3, 13 Dec 2026).
   Records without tierFrom keep their tier, as before. */
export const tierOf = a => {
  const saved = TIERS.some(t => t.id === a?.tier) ? a.tier : null;
  const stale = saved && a.tierFrom && a.level && a.tierFrom !== a.level && LEVEL_TIER[a.level];
  return saved && !stale ? saved : LEVEL_TIER[a?.level] || 'am';
};
export const tierById = id => TIERS.find(t => t.id === id) || TIERS[1];

/* The week, by training level and phase. Day keys: gym days (S1 heavy strength, P1 power + protect, S2 second strength
   day, U1 upper body, PA/PB power days, SP speed + protect, MA/MB maintenance, SA/SB taper, R1–R3 return to play) and
   conditioning days (C1, C2, C3). A trailing '+' adds the role's conditioning piece to the end of a gym day. */
export const WEEK = {
  rec: { off: ['S1', 'P1', 'S2+'], pre: ['PA', 'SP+', 'C1'], in: ['MA', 'MB'], peak: ['SA', 'SB'], rtp: ['R1', 'R2', 'R3'] },
  am: { off: ['S1', 'P1', 'C1', 'S2+'], pre: ['PA', 'SP', 'C1', 'PB'], in: ['MA', 'MB+'], peak: ['SA', 'SB'], rtp: ['R1', 'R2', 'R3'] },
  pro: { off: ['S1', 'P1', 'C1', 'U1', 'S2', 'C2'], pre: ['PA', 'SP', 'C1', 'PB', 'C2'], in: ['MA', 'MB', 'C3'], peak: ['SA', 'SB'], rtp: ['R1', 'R2', 'R3'] },
};
// Endurance roles: gym days only (their run days follow); professionals add one more easy run.
const ENDURANCE_WEEK = { rec: { off: ['S1', 'S2'], pre: ['PA', 'SP'], in: ['MA', 'MB'] }, am: { off: ['S1', 'P1', 'S2'], pre: ['PA', 'SP'], in: ['MA', 'MB'] }, pro: { off: ['S1', 'P1', 'S2'], pre: ['PA', 'SP'], in: ['MA', 'MB'] } };

/* Weightlifting derivatives by level and phase. Recreational lifters get the jump shrug (no catch, so less to learn);
   competitive athletes the hang power clean off-season; professionals add the hang high pull, push press and jump shrug
   in pre-season (QK: "Olympic lifting in pre-season for neuromuscular benefit and general power"); in-season the clean
   pull (no catch: less fatigue). Always sets of 3 (2 in the taper). Suchomel et al. 2015, doi:10.1007/s40279-015-0314-y;
   Hackett et al. 2016, doi:10.1136/bjsports-2015-094951. */
export const OLY = {
  rec: { off: ['jumpShrug'], pre: ['jumpShrug'], in: ['jumpShrug'] },
  am: { off: ['yHangPowerClean'], pre: ['yHangPowerClean', 'jumpShrug'], in: ['yCleanPull'], peak: ['jumpShrug'] },
  pro: { off: ['yHangPowerClean', 'hangHighPull'], pre: ['yHangPowerClean', 'yPushPress', 'jumpShrug'], in: ['yCleanPull', 'jumpShrug'], peak: ['jumpShrug'] },
};
export const OLY_IDS = ['yHangPowerClean', 'yCleanPull', 'yPushPress', 'jumpShrug', 'hangHighPull'];
/* Without explicit weightlifting competence (brief section 3, 13 Dec 2026: Olympic-lift variants need explicit
   competence, the right kit and supervision where needed), each derivative becomes a simpler jump or throw with the same
   intent: triple extension for the pulls, an overhead throw for the push press. Used when opts.olympic === false. */
export const OLY_ALT = Object.freeze({ yHangPowerClean: 'trapBarJump', yCleanPull: 'trapBarJump', hangHighPull: 'yMedicineBallScoopThrow', jumpShrug: 'jumpSquat', yPushPress: 'yStandingTwoArmOverheadThrow' });

/* How many sessions a week: a real choice (brief section 3). Before, an amateur's off- and pre-season template always
   gave 4 days. Keys as in WEEK; '+' adds the role's conditioning piece. Endurance roles (their runs follow the gym
   days) use END_MENU with no '+', so a run is never stacked onto a gym day as well as on its own day. */
export const SESSION_MENU = Object.freeze({
  rec: { off: { 2: ['S1', 'P1'], 3: ['S1', 'P1', 'S2+'] }, pre: { 2: ['PA', 'SP+'], 3: ['PA', 'SP+', 'C1'] }, in: { 1: ['MA'], 2: ['MA', 'MB'] }, peak: { 1: ['SA'], 2: ['SA', 'SB'] } },
  am: { off: { 2: ['S1', 'P1'], 3: ['S1', 'P1', 'S2+'] }, pre: { 2: ['PA', 'SP+'], 3: ['PA', 'SP+', 'PB'] }, in: { 1: ['MA'], 2: ['MA', 'MB+'] }, peak: { 1: ['SA'], 2: ['SA', 'SB'] } },
  pro: {
    off: { 2: ['S1', 'P1'], 3: ['S1', 'P1', 'U1'], 4: ['S1', 'P1', 'U1', 'S2'], 5: ['S1', 'P1', 'U1', 'S2', 'C1'], 6: ['S1', 'P1', 'C1', 'U1', 'S2', 'C2'] },
    pre: { 2: ['PA', 'SP+'], 3: ['PA', 'U1', 'SP+'], 4: ['PA', 'U1', 'SP+', 'PB'], 5: ['PA', 'U1', 'SP+', 'PB', 'C1'], 6: ['PA', 'U1', 'SP', 'PB', 'C1', 'C2'] },
    in: { 2: ['MA', 'MB'], 3: ['MA', 'MB', 'C3'] }, peak: { 2: ['SA', 'SB'] },
  },
});
const END_MENU = { off: ['S1', 'S2', 'P1'], pre: ['PA', 'SP', 'PB'], in: ['MA', 'MB'], peak: ['SA', 'SB'] };
/** The gym-day keys for a chosen number of sessions (the nearest the menu has). */
export function menuKeys(tier, phase, n, endurance = false) {
  if (endurance) { const m = END_MENU[phase] || []; return m.slice(0, Math.max(1, Math.min(m.length, n))); }
  const m = SESSION_MENU[tier]?.[phase]; if (!m) return null;
  const counts = Object.keys(m).map(Number), k = counts.reduce((a, c) => (Math.abs(c - n) < Math.abs(a - n) ? c : a), counts[0]);
  return [...m[k]];
}

/* Conditioning matched to each sport's energy demands (docs/athlete-programming-logic.md, section 4).
   C1/C2: the two conditioning days of the phase; C3: the in-season top-up. */
const COND_GROUP = { football: 'field', hockey: 'field', cricket: 'cricket', tennis: 'racket', padel: 'racket', squash: 'squash', mma: 'mma', boxing: 'boxing', wrestling: 'mma', bjj: 'mma', taekwondo: 'kick', muayThai: 'kick' };
export const CONDITIONING = {
  field: { off: { C1: ['cond4x4'], C2: ['cond3030'] }, pre: { C1: ['cond3030', 'condRSA'], C2: ['cond1515', 'turn505'] }, in: { C3: ['cond1515'] } },
  cricket: { off: { C1: ['cond4x4'], C2: ['cond3030'] }, pre: { C1: ['turn505', 'condRSA'], C2: ['cond1515', 'runSprints'] }, in: { C3: ['cond1515'] } },
  racket: { off: { C1: ['cond4x4'], C2: ['cond3030'] }, pre: { C1: ['courtBursts', 'turn505'], C2: ['cond1515', 'courtBursts'] }, in: { C3: ['courtBursts'] } },
  squash: { off: { C1: ['cond4x4'], C2: ['ghosting'] }, pre: { C1: ['ghosting', 'courtBursts'], C2: ['cond1515', 'turn505'] }, in: { C3: ['ghosting'] } },
  mma: { off: { C1: ['cond4x4'], C2: ['bikeIntervals'] }, pre: { C1: ['fightRounds'], C2: ['condSIT', 'sprawl'] }, in: { C3: ['fightRounds'] } },
  boxing: { off: { C1: ['cond4x4'], C2: ['bikeIntervals'] }, pre: { C1: ['boxRounds'], C2: ['condSIT', 'pogoJumps'] }, in: { C3: ['boxRounds'] } },
  // Kicking sports (18 Dec 2026): 3-minute rounds on the bag or pads (Muay Thai rounds are 3 minutes; taekwondo's are
  // shorter), sprint intervals and springy calves. [J]
  kick: { off: { C1: ['cond4x4'], C2: ['bikeIntervals'] }, pre: { C1: ['boxRounds'], C2: ['condSIT', 'pogoJumps'] }, in: { C3: ['boxRounds'] } },
};
const condFor = (sportId, phase, day) => { const c = CONDITIONING[COND_GROUP[sportId]]?.[phase]; return c?.[day] || c?.C1 || c?.C3 || []; };

/* Sprint strength (11 Dec 2026, docs/athlete-programming-logic.md section 11; the [J] items below were signed off by QK on 12 Dec 2026): roles whose sport has
   straight-line sprinting (a field sport, and linear speed one of the role's top two movement demands) get loaded hip flexion, adductor and calf work on the pre-season speed day. Below about 7 m/s
   the calves give most of the support (longer steps); faster than that the hip muscles, mainly iliopsoas, swing the
   legs faster (Dorn, Schache & Pandy 2012, doi:10.1242/jeb.064527). A 2026 simulation ranked hip-flexor then adductor
   strength first for top speed (Yang, Lin & Pandy, doi:10.1007/s10439-026-04184-9): a model, not a training trial. */
export const SPRINT_STRENGTH = ['bandHipFlexion', 'copenhagen', 'singleCalf'];
export const SPRINT_SPORTS = ['football', 'hockey', 'cricket']; // field sports where straight sprints decide moments; racket and combat footwork are short bursts [J]
export const SPRINT_WHY = 'Speed day also has hip-flexor, inner-thigh and calf strength: the calves drive acceleration and longer steps, and at top speed the hip muscles swing the legs through faster.';

/* The block picks the power exercises, not only the sets (29 Dec 2026). Before, a role kept the same jumps and throws in
   every pre-season block. Load class follows the evidence on peak power: heavy pulls and cleans at 70% or more, jump
   squats at 30% or less [E] PMID 26063470; the choice of exercise in each block is [J].
     strengthSpeed: a loaded trap-bar jump leads.   speedStrength: light jumps and throws, no heavy pulls.
     speed: quick bounds and hops lead, no heavy pulls. */
const HEAVY_FAST = ['trapBarJump', 'hyroxSledPush'], QUICK = ['pogoJumps', 'yLateralBound', 'skaterBounds'];
const LEAD = { strengthSpeed: ['trapBarJump'], speedStrength: ['jumpSquat'], speed: ['pogoJumps'] };
export const LIGHT_BLOCKS = ['speedStrength', 'speed'];
export function powerFor(list, block) {
  if (!LEAD[block]) return list;
  const own = LIGHT_BLOCKS.includes(block) ? list.filter(x => !HEAVY_FAST.includes(x)) : list;
  const quick = block === 'speed' ? [...own.filter(x => QUICK.includes(x)), ...own.filter(x => !QUICK.includes(x))] : own;
  return uniq([...(block === 'speed' && quick.some(x => QUICK.includes(x)) ? [] : LEAD[block]), ...quick]);
}

/** Working sets a week of gym work (strength, power, trunk, prevention), not counting conditioning or drills. */
export function weeklySets(p, lib) {
  let n = 0;
  for (const d of p.plan) for (const it of d.items) { const x = lib[it[0]]; if (!x || x.kind === 'run' || x.kind === 'cardio' || x.kind === 'hyrox' || x.coach === 'intervals' || x.coach === 'timer') continue; if (Object.values(DIRECTIONS).some(dd => dd.drills.includes(it[0]))) continue; n += it[1]; }
  return n;
}

/**
 * A programme for sport + role + phase, in the same shape as programs.js.
 * opts.tier: 'rec' | 'am' | 'pro' (default 'am'); the week comes from WEEK[tier][phase].
 * focus (optional, from the Athlete Combine, js/combine/): { limiter: { name, cat, ex: [ids] }, fixes: [{ title, ex: [ids] }], extra?: [{ quality, name, cat, ex }] }.
 * The limiter's work opens every gym day (done fresh); up to two movement fixes follow it. Conditioning days get the
 * limiter only when it is itself conditioning (speed, aerobic). Their ids win over the role's own picks, so nothing is doubled.
 */
export function buildProgram(sportId, roleId, phase, lib, focus = null, opts = {}) {
  const sp = sportById(sportId), r = roleOf(sportId, roleId); if (!sp || !r) return null;
  const tier = TIERS.some(t => t.id === opts.tier) ? opts.tier : 'am';
  // opts.block / opts.week: the season block the athlete is in (js/periodise.js) sets the sets × reps; without it, the phase's.
  const blk = opts.block && BLOCKS[opts.block] ? { block: opts.block, week: opts.week || 1 } : null;
  const k = r.volume || 1, I = (id, cat) => it(lib, id, cat, phase, k, blk);
  const protect = uniq([...(sp.protect || []), ...(r.protect || [])]);
  const P = r.runs || !blk ? r.power || [] : powerFor(r.power || [], blk.block), S = r.strength || [], T = r.trunk || [];
  // opts.olympic === false: no weightlifting competence confirmed, so simpler jumps and throws (OLY_ALT) take their place.
  const B = base(r, lib), olyList = r.runs || LIGHT_BLOCKS.includes(blk?.block) ? [] : (OLY[tier][phase] || []).map(id => (opts.olympic === false ? OLY_ALT[id] || id : id));
  // Weightlifting: always sets of 3 (2 in the taper), sets from the power dose.
  const Oly = i => { const id = olyList[i]; const x = id && lib[id] && I(id, 'power'); return x ? [x[0], x[1], phase === 'peak' ? '2' : '3', x[3]] : null; };
  const week = opts.week || 1, dirs = rankedDirections(sportId, roleId) || [], D = (i, ph = phase) => dirs[i] ? drill(lib, dirs[i], ph, week, sportId) : null;
  const rolePulls = [...S, ...P].filter(x => PULLS.includes(x)), rolePress = [...S, ...P].filter(x => PRESSES.includes(x));
  const pull2 = ['chinUp', 'dbRow', 'cableRow', 'bentRow'].find(x => lib[x] && !rolePulls.includes(x) && x !== B.pull);
  const press2 = ['dbBench', 'landminePress', 'benchPress'].find(x => lib[x] && !rolePress.includes(x) && x !== B.push);
  const piece = I(r.condition, 'condition');
  const sprinter = SPRINT_SPORTS.includes(sportId) && dirs.slice(0, 2).includes('linear'); // straight-line sprinting is one of the role's top two movement demands [J]
  const condDay = (key) => [D(0), ...condFor(sportId, phase, key).map(x => I(x, 'condition')), I(T[T.length - 1], 'trunk'), I(protect[protect.length - 1], 'protect')];
  const DAYS = {
    S1: () => ({ name: 'Strength A', focus: 'Heavy: main lifts at about 80–85% of your max, 1–2 reps in reserve', items: [...uniq([B.hinge, S[0], S[1], B.pull, B.push, S[2]]).slice(0, 5).map(x => I(x, 'strength')), ...T.slice(0, 2).map(x => I(x, 'trunk')), I(protect[0], 'protect')] }),
    P1: () => ({ name: 'Power + protect', focus: 'Explosive work done fresh, then injury-prevention work', items: [D(0), Oly(0), ...P.slice(0, 2).map(x => I(x, 'power')), ...protect.slice(1, 4).map(x => I(x, 'protect'))] }),
    S2: () => ({ name: 'Strength B', focus: 'Single-leg strength, a jump and trunk', items: [D(1), ...S.slice(1, 3).map(x => I(x, 'strength')), I(B.pull || pull2, 'strength'), I(P[2] || P[0], 'power'), ...T.slice(2).map(x => I(x, 'trunk')), I(protect[0], 'protect')] }),
    U1: () => ({ name: 'Strength C', focus: 'Upper body, a weightlifting pull and trunk', items: [Oly(1), I(B.pull || rolePulls[0], 'strength'), I(B.push || rolePress[0], 'strength'), I(pull2, 'strength'), I(press2, 'strength'), I(T[0], 'trunk'), I(protect[1] || protect[0], 'protect')] }),
    PA: () => ({ name: 'Power A', focus: 'Weightlifting first, then heavy, then fast. Fewer strength sets than the off-season', items: [D(0), Oly(0), I(B.hinge || S[0], 'strength'), B.hinge ? I(S[0], 'strength') : null, ...P.slice(0, 3).map(x => I(x, 'power')), I(T[0], 'trunk'), I(protect[0], 'protect')] }),
    SP: () => ({ name: 'Speed + protect', focus: sprinter ? 'Sport-speed drills, upper body, sprint strength and prevention' : 'Sport-speed drills, upper body and prevention', items: [D(1), D(2), Oly(tier === 'pro' ? 2 : 1), I(S[1] || S[0], 'strength'), I(B.pull || pull2, 'strength'), I(B.push || press2, 'strength'), I(P[1] || P[0], 'power'), ...protect.slice(1, 4).map(x => I(x, 'protect')), ...(sprinter ? SPRINT_STRENGTH.map(x => I(x, 'protect')) : [])] }),
    PB: () => ({ name: 'Power B', focus: 'Second power day: a weightlifting lift, single-leg strength, jumps', items: [D(3) || D(0), tier === 'pro' ? Oly(1) : null, I(S[2] || S[1] || S[0], 'strength'), I(pull2, 'strength'), I(P[2] || P[0], 'power'), I(T[1] || T[0], 'trunk'), I(protect[0], 'protect'), I(protect[1], 'protect')] }),
    MA: () => ({ name: 'Maintain A', focus: 'Short and heavy, early in the week (about 4 days before a match)', items: [Oly(0), I(B.hinge || S[0], 'strength'), B.hinge ? I(S[0], 'strength') : null, I(P[0], 'power'), I(T[0], 'trunk'), I(protect[0], 'protect')] }),
    MB: () => ({ name: 'Maintain B', focus: 'Prevention dose and a primer (about 2 days before a match)', items: [D(0), tier === 'pro' ? Oly(1) : null, I(S[1] || S[0], 'strength'), I(B.pull || pull2, 'strength'), ...protect.slice(1, 3).map(x => I(x, 'protect')), I(P[1] || P[0], 'power')] }),
    // Taper: about half the work, the weights kept heavy, fast and few (Bosquet 2007).
    SA: () => ({ name: 'Sharpen A', focus: 'Heavy and fast, little of it', items: [D(0), Oly(0), I(S[0], 'strength'), I(P[0], 'power'), I(protect[0], 'protect')] }),
    SB: () => ({ name: 'Sharpen B', focus: 'A primer: a few fast reps, no fatigue', items: [D(1), I(P[1] || P[0], 'power'), I(T[0], 'trunk'), I(protect[1], 'protect')] }),
    C1: () => ({ name: 'Conditioning A', focus: phase === 'off' ? 'Aerobic base: long intervals' : phase === 'in' ? 'Top-up: short and sharp' : 'Your sport\'s work-to-rest pattern', items: condDay('C1'), cond: true }),
    C2: () => ({ name: 'Conditioning B', focus: phase === 'off' ? 'Shorter, faster intervals' : 'Repeated efforts at match speed', items: condDay('C2'), cond: true }),
    C3: () => ({ name: 'Conditioning top-up', focus: 'For weeks with one match or few minutes played: short and sharp, not the day before a match', items: condDay('C3').slice(1), cond: true }),
  };
  let keys;
  if (phase === 'rtp') keys = null;
  // opts.keys: the exact gym days (sportWeek places them on the calendar); opts.sessions: how many a week (SESSION_MENU).
  else if (Array.isArray(opts.keys) && opts.keys.length) keys = opts.keys.filter(k => DAYS[k.replace('+', '')]);
  else if (opts.sessions) keys = menuKeys(tier, phase, +opts.sessions, !!r.runs) || WEEK[tier][phase];
  else if (r.runs) keys = ENDURANCE_WEEK[tier][phase] || WEEK[tier][phase];
  else keys = WEEK[tier][phase];
  let days = [];
  if (keys) {
    for (const key of keys) {
      const add = key.endsWith('+'), d = DAYS[key.replace('+', '')]();
      if (add) d.items.push(piece);
      if (opts.keys) d.key = key.replace('+', ''); // which template day, for sportWeek's calendar
      days.push(d);
    }
  } else {
    // Return to play: rebuild strength, then movement in order: straight running, landing, cutting, side-on. Same for every level.
    const open = rtpOpen(week), mv = ['linear', 'vertical', 'cod', 'lateral'].filter(k => open.includes(k) && dirs.includes(k)).map(k => drill(lib, k, 'rtp', week, sportId));
    // Landing, cutting or side-on drills that sit in the role's lists wait for their step too.
    const shut = new Set(Object.keys(DIRECTIONS).filter(k => !open.includes(k)).flatMap(k => DIRECTIONS[k].drills)), ok = x => x && !shut.has(x);
    const PR = protect.filter(ok), PW = P.filter(ok);
    days.push({ name: 'Rebuild strength', focus: 'Main lifts at a comfortable weight', items: [...S.slice(0, 3).map(x => I(x, 'strength')), I(B.pull, 'strength'), I(B.push, 'strength'), I(T[0], 'trunk'), I(PR[0], 'protect')] });
    days.push({ name: 'Move again', focus: 'Movement back in order, one step at a time', items: [...mv, ...PR.slice(1, 3).map(x => I(x, 'protect')), I(r.condition, 'condition')] });
    days.push({ name: 'Rebuild + power', focus: 'Second strength day, light jumps once landing feels fine', items: [I(S[1] || S[0], 'strength'), I(S[2], 'strength'), open.includes('vertical') ? I(PW[0], 'power') : null, I(T[1] || T[0], 'trunk'), I(PR[0], 'protect'), I(PR[1], 'protect')] });
  }
  // Endurance sports: their run (and station) days follow the gym days, one day each.
  const runDays = [...(r.runs?.[phase] || r.runs?.[{ peak: 'in', rtp: 'off' }[phase]] || [])];
  if (r.runs && tier === 'pro' && !['peak', 'rtp'].includes(phase)) runDays.push(['Easy run 2', 'runEasy']);
  for (const [name, ...ids] of runDays) {
    const items = ids.map(id => lib[id] ? [id, 1, lib[id].kind === 'run' || /^run/.test(id) ? (id === 'runLong' ? (phase === 'off' ? '60–75 min easy' : '75–120 min easy') : id === 'runEasy' ? '30–45 min easy' : id === 'runTempo' ? '20–30 min steady-hard' : id === 'runIntervals' ? '6 × 2 min hard' : '1 km') : id === 'hyroxRun' ? '1 km' : '1 round', 0] : null).filter(Boolean);
    if (items.length) days.push({ name, focus: ids.some(x => /^hyrox/.test(x)) ? 'HYROX stations at race weight' : 'Running', items, run: true });
  }
  if (focus) {
    const lim = focus.limiter ? focus.limiter.ex.map(x => I(x, focus.limiter.cat)) : [];
    const fix = uniq((focus.fixes || []).flatMap(f => f.ex)).slice(0, 2).map(x => I(x, 'protect'));
    // Work the athlete chose to add from a Combine result (js/combine/flow.js), next to the limiter's.
    const ext = (focus.extra || []).flatMap(x => (x.ex || []).map(id => I(id, x.cat))).slice(0, 2);
    for (const d of days) {
      if (d.run) continue;
      if (d.cond) { if (focus.limiter?.cat === 'condition') d.items = [...lim, ...d.items]; continue; }
      d.items = [...lim, ...ext, ...fix, ...d.items];
    }
  }
  for (const d of days) { const seen = new Set(); d.items = d.items.filter(x => x && !seen.has(x[0]) && seen.add(x[0])); d.kind = d.run ? 'run' : d.cond ? 'conditioning' : 'gym'; delete d.run; delete d.cond; }
  const ph = PHASES.find(p => p.id === phase), tr = tierById(tier);
  return {
    id: `ath-${sportId}-${roleId}-${phase}`, name: `${sp.name}: ${r.name}`, goal: `${sp.name} · ${ph.name}`, level: tr.name,
    days: days.length, weeks: phase === 'in' ? 12 : phase === 'peak' ? 2 : 6, athlete: { sport: sportId, role: roleId, phase, tier },
    block: blk ? { id: blk.block, name: BLOCKS[blk.block].name, week: blk.week, emphasis: BLOCKS[blk.block].emphasis, rir: BLOCKS[blk.block].rir } : undefined,
    tagline: r.desc, method: `${sp.season[phase]} ${tierNote(tier, phase, days)}${sprinter && keys?.some(k => k.startsWith('SP')) ? ' ' + SPRINT_WHY : ''}${r.why ? ' ' + r.why : ''}${focusNote(focus)}`.trim(), flag: r.flag, focus: focus || undefined, gaps: [r.gaps, sp.gaps].filter(Boolean).join(' '),
    plan: days,
  };
}

const tierNote = (tier, phase, days) => {
  const g = days.filter(d => d.kind === 'gym').length, c = days.filter(d => d.kind === 'conditioning').length, ru = days.filter(d => d.kind === 'run').length;
  const parts = [`${g} gym session${g === 1 ? '' : 's'}`, c && `${c} conditioning`, ru && `${ru} run${ru === 1 ? '' : 's'}`].filter(Boolean).join(', ');
  return `${tierById(tier).name}: ${parts} a week.${['in', 'peak'].includes(phase) ? ' Fewer gym days than the days you gave, because matches count as hard days.' : ''}`;
};

const focusNote = f => !f ? '' : ` From your Athlete Combine: ${[f.limiter && `your #1 limiter is ${f.limiter.name.toLowerCase()}, so its work opens every gym session`, f.fixes?.length && `movement work for ${f.fixes.map(x => x.title.toLowerCase()).join(' and ')}`, f.extra?.length && `work you added for ${f.extra.map(x => (x.name || x.quality || "").toLowerCase()).join(' and ')}`].filter(Boolean).join('; ')}.`;

/** Parse an athlete programme id back into its parts (for saved state). */
export function parseId(id) {
  // 18 Dec 2026: sport ids may have capitals (muayThai), like role ids; [a-z]+ left Muay Thai programmes unopenable.
  const m = /^ath-([a-z][A-Za-z]*)-([A-Za-z]+)-(off|pre|in|peak|rtp)$/.exec(id || ''); return m ? { sport: m[1], role: m[2], phase: m[3] } : null;
}

/* ---------- One sport week on a calendar (QK brief 13 Dec 2026, section 3) ----------
   Pure. Gym sessions, team practice, matches, conditioning and runs share one Monday-to-Sunday calendar, so a day with
   practice and a gym session is counted as a double, not hidden. Days are JavaScript day numbers: 0 Sunday … 6 Saturday. */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SPREAD = { 1: [3], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
const HEAVY = new Set(['S1', 'S2', 'PA', 'PB', 'U1', 'MA', 'C1', 'C2']);
const PRACTICE_NAME = { padel: ['Court technique', 'Match simulation'] };
const dayIdx = d => WEEKDAYS.indexOf(d);
const gap = (a, b) => Math.min(Math.abs(dayIdx(a) - dayIdx(b)), 7 - Math.abs(dayIdx(a) - dayIdx(b)));

/** Choices offered for a sport week: gym sessions a week for this level and season, and total days for prepared professionals. */
export function weekChoices(tier, season) {
  if (['off', 'pre'].includes(season)) return tier === 'pro' ? { sessions: [2, 3, 4, 5], days: [5, 6] } : { sessions: [2, 3] };
  if (season === 'in') return tier === 'pro' ? { sessions: [2, 3] } : { sessions: [1, 2] };
  if (season === 'peak') return { sessions: tier === 'pro' ? [2] : [1, 2] };
  return { sessions: [3] };
}

/**
 * A week of training for one athlete.
 * @param q { sport (id or search text, e.g. 'paddle'), role, level: 'pro'|'semi'|'club'|'school'|'rec', season: 'off'|'pre'|'in'|'peak'|'rtp',
 *            practiceDays: [day numbers], matchDays: [day numbers], sessions: gym sessions (amateurs 2 or 3),
 *            days: total training days for a prepared professional in off/pre (5 or 6), prepared: false if a professional
 *            is not yet conditioned for that load, olympic: true only with confirmed weightlifting competence, lib }
 * @returns without a season: { needs: ['season'], seasons, note }. Otherwise { sport, role, tier, season, phase, choices, sessions,
 *          calendar: [7 × { day, name, items: [{ type, name, key? }], load }], program, counts: { trainingDays, gymSessions,
 *          practice, matches, doubles, rest }, notes, warnings, olympic: { used, swapped }, seasonText }
 */
export function sportWeek(q = {}) {
  const lib = q.lib || {};
  const sp = sportById(q.sport) || findSports(q.sport || '')[0];
  if (!sp || !q.sport) return { needs: ['sport'], sports: SPORTS.map(s => ({ id: s.id, name: s.name })), note: 'Pick your sport.' };
  const roles = sp.roles || [];
  const role = roles.find(r => r.id === q.role) || roles.find(r => r.id === 'both') || roles[0];
  // Season is never assumed: the person picks it, with each option explained in plain words.
  if (!PHASES.some(p => p.id === q.season)) return { needs: ['season'], sport: sp.id, role: role?.id, seasons: seasonChoices(), note: 'Which part of your season are you in? It changes the whole week, so we ask rather than guess.' };
  const season = q.season, tier = tierForLevel(q.level) || (TIERS.some(t => t.id === q.level) ? q.level : 'am');
  const match = [...new Set(q.matchDays || [])].filter(d => d >= 0 && d < 7);
  const practice = [...new Set(q.practiceDays || [])].filter(d => d >= 0 && d < 7 && !match.includes(d));
  const choices = weekChoices(tier, season), notes = [], warnings = [];
  const endurance = !!role?.runs, twoMatches = match.length >= 2, build = season === 'off' || season === 'pre';
  let phase = season, gymN, totalDays = null;
  if (season === 'rtp') gymN = 3;
  else if (twoMatches) {
    // Two matches: a maintenance week whatever the season label. One strength session (professionals add a short primer), nothing heavy the day before a match.
    phase = build ? 'in' : season; gymN = tier === 'pro' ? 2 : 1;
    notes.push('Two matches this week: one short strength session well away from both games, plus recovery. The build waits for a quieter week.');
  } else if (tier === 'pro' && build && q.prepared !== false && endurance) {
    // Endurance professionals: the runs and stations are training days too, so the gym takes what is left (at least 2).
    totalDays = [5, 6].includes(+q.days) ? +q.days : 5;
    const runs = (role.runs[season] || []).length + 1; // + the professional's second easy run
    gymN = Math.max(2, Math.min(3, totalDays - runs - practice.length));
    notes.push(`${totalDays} training days: runs and stations on ${Math.min(runs, totalDays - gymN)}, the gym on ${gymN}.`);
  } else if (tier === 'pro' && build && q.prepared !== false) {
    totalDays = [5, 6].includes(+q.days) ? +q.days : 5;
    gymN = Math.max(2, Math.min(5, totalDays - practice.length - (totalDays === 6 ? 1 : 0)));
    notes.push(`${totalDays} training days: ${practice.length} on court or with the team, ${gymN} gym or conditioning sessions${totalDays === 6 ? ', and one easy technical day' : ''}.`);
  } else {
    const allowed = tier === 'pro' && build ? [2, 3] : choices.sessions, want = +q.sessions || allowed[allowed.length - 1];
    gymN = allowed.includes(want) ? want : allowed.reduce((a, c) => (Math.abs(c - want) < Math.abs(a - want) ? c : a), allowed[0]);
    if (q.sessions && gymN !== +q.sessions) warnings.push(`${q.sessions} sessions is outside what we plan for this level and season; you have ${gymN}.`);
    if (tier === 'pro' && build && q.prepared === false) warnings.push('Not yet conditioned for a 5 or 6 day week: build up with these sessions first.');
  }
  let keys = season === 'rtp' ? null : menuKeys(tier, phase, gymN, endurance);
  if (keys && twoMatches) keys = tier === 'pro' ? ['MA', 'SB'] : ['MA'];
  if (keys && endurance) keys = keys.map(k => k.replace('+', '')); // their runs have their own days
  const olympic = q.olympic === true;
  const program = buildProgram(sp.id, role.id, phase, lib, null, { tier, olympic, ...(keys ? { keys } : {}) });
  if (!program) return { needs: ['role'], sport: sp.id, roles: roles.map(r => ({ id: r.id, name: r.name })) };
  // HYROX: a farmer carry in the gym is the same work as the farmers station; keep the station.
  if (program.plan.some(d => d.items.some(it => it[0] === 'hyroxFarmers'))) for (const d of program.plan) if (d.kind === 'gym') d.items = d.items.filter(it => it[0] !== 'farmerCarry');
  // Over the chosen number of days: the optional second easy run goes first.
  if (totalDays && endurance && program.plan.length + practice.length > totalDays) { program.plan = program.plan.filter(d => d.name !== 'Easy run 2'); program.days = program.plan.length; }
  const sixth = totalDays === 6 && !endurance;

  // ---- Everything on one calendar ----
  const cal = new Map(WEEKDAYS.map(d => [d, []]));
  for (const d of match) cal.get(d).push({ type: 'match', name: 'Match' });
  const pNames = PRACTICE_NAME[sp.id] || ['Team practice', 'Team practice'];
  practice.forEach((d, i) => cal.get(d).push({ type: 'practice', name: practice.length > 1 && i === practice.length - 1 ? pNames[1] : pNames[0] }));
  const beforeMatch = d => match.some(m => (m - d + 7) % 7 === 1), afterMatch = d => match.some(m => (d - m + 7) % 7 === 1);
  const used = [];
  const ok = (d, key, allowDouble) => !match.includes(d) && !used.includes(d) && !(afterMatch(d) && key !== 'SB') && !(HEAVY.has(key) && beforeMatch(d)) && (allowDouble || !practice.includes(d));
  const place = (day, wanted) => {
    for (const allowDouble of [false, true]) {
      const order = [...WEEKDAYS].sort((a, b) => gap(a, wanted) - gap(b, wanted) || dayIdx(a) - dayIdx(b));
      const d = order.find(x => ok(x, day.key || day.kind, allowDouble));
      if (d != null) {
        used.push(d); cal.get(d).push({ type: day.kind, name: day.name, ...(day.key ? { key: day.key } : {}) });
        if (practice.includes(d)) notes.push(`${DAY_NAME[d]} is a double: ${day.name.toLowerCase()} and practice. Lift after practice, or at least 6 hours apart.`);
        return d;
      }
    }
    warnings.push(`No safe day left for ${day.name}; it is left out this week.`); return null;
  };
  const gymDays = program.plan.filter(d => d.kind === 'gym'), otherDays = program.plan.filter(d => d.kind !== 'gym');
  // Match weeks follow the match-day pattern (js/periodise.js): strength about 4 days out, a primer 2 days out.
  const targets = match.length ? microcycle({ matchDays: match }).filter(x => x.kind === 'A' || x.kind === 'B').map(x => x.day) : [];
  const spread = SPREAD[Math.min(6, Math.max(1, gymDays.length))];
  gymDays.forEach((d, i) => place(d, targets[i] ?? spread[i] ?? 1));
  // Conditioning and runs: one each on its own day where there is room.
  otherDays.forEach(d => place(d, WEEKDAYS.find(x => !used.includes(x) && !match.includes(x) && !practice.includes(x)) ?? 0));
  if (sixth) {
    const free = WEEKDAYS.find(x => cal.get(x).length === 0);
    if (free != null) cal.get(free).push({ type: 'technical', name: 'Easy technical session', optional: true });
    else notes.push('No free day for a sixth, easy technical session this week, so it is left out.');
  }
  for (const m of match) { const r = (m + 1) % 7; if (cal.get(r).length === 0) cal.get(r).push({ type: 'recovery', name: 'Recovery: easy movement and mobility' }); }
  const TRAIN = ['gym', 'practice', 'conditioning', 'run', 'technical'];
  const loadOf = items => items.some(i => i.type === 'match') ? 'match' : items.filter(i => TRAIN.includes(i.type)).length >= 2 || items.some(i => i.type === 'gym' && HEAVY.has(i.key)) ? 'hard' : items.some(i => TRAIN.includes(i.type) && i.type !== 'technical') ? 'moderate' : items.length ? 'light' : 'rest';
  const calendar = WEEKDAYS.map(d => ({ day: d, name: DAY_NAME[d], items: cal.get(d), load: loadOf(cal.get(d)) }));
  const counts = {
    trainingDays: calendar.filter(c => c.items.some(i => TRAIN.includes(i.type))).length,
    gymSessions: calendar.reduce((a, c) => a + c.items.filter(i => i.type === 'gym').length, 0),
    practice: practice.length, matches: match.length,
    doubles: calendar.filter(c => c.items.filter(i => TRAIN.includes(i.type) || i.type === 'match').length >= 2).length,
    rest: calendar.filter(c => !c.items.length).length,
  };
  const ids = new Set(program.plan.flatMap(d => d.items.map(it => it[0])));
  if (!olympic && !endurance && (OLY[tier]?.[phase] || []).length) notes.push('Weightlifting moves are swapped for jumps and throws with the same purpose. Tell us if a coach has taught you the lifts and we will add them.');
  return {
    sport: sp.id, role: role.id, tier, season, phase, choices, sessions: gymN, calendar, program, counts, notes, warnings,
    olympic: { used: OLY_IDS.filter(id => ids.has(id)), swapped: !olympic }, seasonText: SEASON_WORDS[season],
  };
}
