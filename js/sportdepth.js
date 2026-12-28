// Sport depth (QK, 2026-12-06: "any athlete who signs up should actually improve, each sport in detail").
// For every sport in athletes.js: how much each position needs each MOVEMENT DIRECTION (linear speed, change of
// direction, lateral, vertical), what each PHYSICAL SEGMENT means in that sport (speed, power, endurance, strength,
// mobility, sport-specific conditioning), the FIELD TESTS with published reference values and their sources, and a
// RETURN-TO-PLAY ladder. The season phases (off, pre, in, peak, return to play) live in athletes.js.
//
// Reference values are rounded from the cited studies, which tested adult players with timing gates, jump mats or
// force plates. They are context, not a pass mark: the app's camera tests are not yet validated against those
// methods, so the app compares an athlete with their own earlier results first.
// Movement drills progress week by week inside a block (more reps, then a deload week), and change with the phase.
// Pure; tested by tests/sportdepth.test.mjs.

export const DIRECTIONS = Object.freeze({
  linear: { name: 'Linear speed', sub: 'Accelerating and sprinting in a straight line', drills: ['accelSprint', 'flySprint'] },
  cod: { name: 'Change of direction', sub: 'Braking, cutting and turning', drills: ['decelDrill', 'cutDrill', 'turn505'] },
  lateral: { name: 'Lateral', sub: 'Shuffles, crossovers and side-on pushes', drills: ['lateralShuffle', 'skaterBounds'] },
  vertical: { name: 'Vertical', sub: 'Jumping, landing and reaching', drills: ['dropStick', 'yFrontBoxJump'] },
});
export const DIRECTION_IDS = Object.keys(DIRECTIONS);
export const SEGMENTS = Object.freeze({
  speed: 'Speed', power: 'Power', endurance: 'Endurance', strength: 'Strength', mobility: 'Mobility', conditioning: 'Sport-specific conditioning',
});
export const SEGMENT_IDS = Object.keys(SEGMENTS);

const d = s => Object.fromEntries(s.split(' ').map(p => { const [k, v] = p.split(':'); return [k, +v]; }));

// Shared sources (short form; full references in docs/research/sport-depth-2026-12-06.md).
const SRC = {
  haugenM: 'Haugen, Tønnessen & Seiler 2013, Int J Sports Physiol Perform 8:148 (Norwegian professional men, 1995–2010)',
  haugenF: 'Haugen, Tønnessen & Seiler 2012, Int J Sports Physiol Perform 7:340 (elite women, 1995–2010)',
  bangsbo: 'Bangsbo, Iaia & Krustrup 2008, Sports Med 38:37 (Yo-Yo intermittent recovery test review)',
  djaoui: 'Djaoui et al. 2017, J Strength Cond Res 31:1509 (top speed in elite matches and training)',
  nimphius: 'Nimphius et al. 2016, J Strength Cond Res 30:3024 (5-0-5 and change-of-direction deficit)',
  grindem: 'Grindem et al. 2016, Br J Sports Med 50:804 (hop symmetry under 90% and re-injury after ACL surgery)',
  timmins: 'Timmins et al. 2016, Br J Sports Med 50:1524 (Nordic strength, fascicle length and hamstring injury)',
  buckthorpe: 'Buckthorpe et al. 2019, J Orthop Sports Phys Ther 49:565 (on-field rehabilitation: running before cutting, load built gradually)',
  bosquet: 'Bosquet et al. 2007, Med Sci Sports Exerc 39:1358 (taper meta-analysis: cut volume 40–60%, keep intensity)',
  cricketStrength: 'Pyne et al. 2006, J Strength Cond Res 20:620 (strength and fast-bowling speed in junior and senior cricketers)',
  mcgill: 'McGill, Childs & Liebenson 1999, Arch Phys Med Rehabil 80:941 (trunk endurance times in young healthy adults)',
  dennis: 'Dennis et al. 2003, J Sci Med Sport 6:359 (bowling workload and injury in fast bowlers: build load gradually)',
  james: 'James et al. 2016, Sports Med 46:1525 (what separates higher-level MMA fighters)',
  chaabene: 'Chaabene et al. 2015, Sports Med 45:337 (amateur boxing: physical attributes)',
  kovacs: 'Kovacs 2007, Sports Med 37:189 (tennis physiology and training)',
  seiler: 'Seiler 2010, Int J Sports Physiol Perform 5:276 (how endurance athletes spread easy and hard training)',
  balsalobre: 'Balsalobre-Fernández et al. 2016, J Strength Cond Res 30:2361 (strength training and running economy)',
  bangsbo06: 'Bangsbo, Mohr & Krustrup 2006, J Sports Sci 24:665 (10–13 km a match for outfield players)',
  // Combat sports added 18 Dec 2026; each checked against PubMed (PMID in brackets).
  chaabeneW: 'Chaabene et al. 2017, J Strength Cond Res 31:1411 (wrestlers: physical and physiological attributes; PMID 28030533)',
  andreato: 'Andreato et al. 2017, Sports Med Open 3:9 (Brazilian jiu-jitsu athletes: systematic review; PMID 28194734)',
  bridge: 'Bridge et al. 2014, Sports Med 44:713 (taekwondo athletes: physical and physiological profiles; PMID 24549477)',
  crisafulli: 'Crisafulli et al. 2009, Appl Physiol Nutr Metab 34:143 (energy cost of a simulated Muay Thai match; PMID 19370044)',
  gartland: 'Gartland, Malik & Lovell 2001, Br J Sports Med 35:308 (injuries in Muay Thai; PMID 11579062)',
};
export const SOURCES = SRC;

/**
 * One field test. id links to a Combine test (js/combine/combine.js) where there is one.
 * ref: rounded published values; src: where they come from; how: one line on doing it without a lab.
 */
const t = (id, name, unit, ref, src, how, extra = {}) => ({ id, name, unit, ref, src, how, ...extra });

export const DEPTH = {
  football: {
    directions: d('linear:3 cod:3 lateral:2 vertical:2'),
    roles: {
      gk: d('linear:1 cod:2 lateral:3 vertical:3'), cb: d('linear:2 cod:2 lateral:2 vertical:3'), fb: d('linear:3 cod:2 lateral:2 vertical:1'),
      cdm: d('linear:2 cod:3 lateral:2 vertical:2'), cm: d('linear:2 cod:3 lateral:2 vertical:1'), cam: d('linear:2 cod:3 lateral:3 vertical:1'),
      wide: d('linear:3 cod:3 lateral:2 vertical:1'), st: d('linear:3 cod:2 lateral:1 vertical:3'),
    },
    segments: {
      speed: 'Most duels are decided over the first 5–20 m; top speed matters most for full-backs, wingers and strikers. Sprint fresh, fully rested.',
      power: 'Jumping for headers, the first step and shooting. Jumps, bounds and loaded jumps, few reps at full effort.',
      endurance: 'Outfield players cover about 10–13 km a match, much of it at changing speeds. The Yo-Yo test tracks it.',
      strength: 'Lower-body strength per kilo of body weight, plus Nordic curls and the Copenhagen exercise all year.',
      mobility: 'Hip flexors, groin and ankles: a deep lunge and a full ankle bend let you brake and cut low.',
      conditioning: 'Small-sided games and repeated sprints with turns: the way a match is actually played.',
    },
    tests: [
      t('sprint10', '10 m sprint', 's', 'Professional men about 1.7–1.8 s; elite women about 1.9–2.0 s.', `${SRC.haugenM}; ${SRC.haugenF}`, 'Two phones or a friend with a stopwatch at 0 and 10 m; standing start, best of 3.'),
      t('fly10', 'Top speed (flying sprint)', 'km/h', 'Elite men reach about 31–34 km/h in matches; wingers and full-backs are fastest.', SRC.djaoui, 'Combine: Flying 10 m sprint.'),
      t('cmj', 'Countermovement jump', 'cm', 'Professional men about 38–40 cm; elite women about 29–31 cm (hands on hips). Centre-backs and keepers jump highest.', `${SRC.haugenM}; ${SRC.haugenF}`, 'Combine: Countermovement jump.'),
      t('s505', '5-0-5 change of direction', 's', 'Trained team-sport men about 2.2–2.4 s; women about 2.4–2.6 s. Test both turning feet.', SRC.nimphius, 'Combine: 5-0-5.'),
      t('codDeficit', 'Change-of-direction deficit', 's', 'Your 5-0-5 time minus your 10 m time. A smaller gap means you turn well for your speed; track your own trend.', SRC.nimphius, 'Do the 10 m sprint and the 5-0-5 on the same day.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'Elite men about 2,000–2,500 m; elite women about 1,300–1,600 m. Midfielders and full-backs score highest.', SRC.bangsbo, 'Combine: Yo-Yo (enter your distance).'),
      t('nordic', 'Nordic lower', '°', 'No published camera norm. Force-plate studies link weak Nordic strength with hamstring strains, so watch your own trend.', SRC.timmins, 'Combine: Nordic hamstring lower.'),
      t('slHop', 'Single-leg jump, left vs right', '% gap', 'Under 10% is the usual return-to-sport target after a knee injury.', SRC.grindem, 'Combine: Single-leg jump.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; walking, jogging and single-leg squats feel fine the next day.',
      'Straight-line running: 60% → 80% → 90% effort over a few sessions, then sprints.',
      'Change of direction: 45° cuts → 90° → full turns, then side-on shuffles.',
      'Ball work: passing, then long passes and shooting; jumps and landings for headers.',
      'Full team training for at least a week, then match minutes built up: about 45, then 60, then 90.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  cricket: {
    directions: d('linear:2 cod:2 lateral:1 vertical:1'),
    roles: {
      fastSide: d('linear:3 cod:1 lateral:1 vertical:2'), fastFront: d('linear:3 cod:1 lateral:1 vertical:2'), fastMixed: d('linear:3 cod:1 lateral:1 vertical:2'),
      spin: d('linear:1 cod:2 lateral:1 vertical:1'), batPower: d('linear:2 cod:3 lateral:1 vertical:1'), batClassic: d('linear:3 cod:3 lateral:1 vertical:0'),
      keeper: d('linear:1 cod:2 lateral:3 vertical:2'), allrounder: d('linear:3 cod:2 lateral:1 vertical:2'),
    },
    segments: {
      speed: 'Running between the wickets and chasing in the field: 10–20 m sprints with a turn at the crease.',
      power: 'The bound into the delivery stride for quicks; bat speed for batters. Jumps and rotational throws.',
      endurance: 'A long spell or a long innings, in heat. Bowlers repeat the run-up for hours; the Yo-Yo test tracks repeat-effort fitness.',
      strength: 'Single-leg strength and a strong trunk to brace the front leg and absorb landing forces of several times body weight.',
      mobility: 'Hips, thoracic spine and shoulders: rotation without forcing it through the lower back.',
      conditioning: 'Runs of twos and threes with turns, and bowling-specific spells built up gradually, never in big weekly jumps.',
    },
    tests: [
      t('sprint10', '10 m sprint', 's', 'No large published cricket norm; compare with your own earlier results.', SRC.nimphius, 'Two phones or a friend at 0 and 10 m; standing start, bat in hand for batters.'),
      t('runTwo', 'Run a two', 's', 'Two lengths of the pitch (2 × 17.7 m) with a turn. Track your own time; turning both ways.', SRC.nimphius, 'Stopwatch from bat lift to grounding the bat after the second run.'),
      t('s505', '5-0-5 change of direction', 's', 'Turning at the crease is the cricket version of this test. Track both feet and the change-of-direction deficit.', SRC.nimphius, 'Combine: 5-0-5.'),
      t('cmj', 'Countermovement jump', 'cm', 'Faster bowlers tend to be stronger for their weight; track your own jump trend.', SRC.cricketStrength, 'Combine: Countermovement jump.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank (weaker side).'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'Team-sport values in the review; cricket values vary widely by format. Track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; walking, jogging and gym work feel fine the next day.',
      'Running: straight lines, then sprints, then turns at the crease.',
      'Batters: throwdowns, then nets, then match practice. Keepers: standing up to spin before standing back.',
      'Bowlers: a few overs a session at part pace, built up over weeks with no big weekly jumps; full pace last.',
      'Match play once a full session of your role feels fine the next day.',
    ],
    rtpSrc: SRC.dennis,
  },
  hockey: {
    directions: d('linear:3 cod:3 lateral:2 vertical:1'),
    roles: { gk: d('linear:1 cod:2 lateral:3 vertical:2'), def: d('linear:2 cod:3 lateral:3 vertical:1'), mid: d('linear:3 cod:3 lateral:2 vertical:1'), fwd: d('linear:3 cod:3 lateral:2 vertical:1'), pc: d('linear:2 cod:2 lateral:2 vertical:1') },
    segments: {
      speed: 'Repeated sprints with rolling substitutes: short shifts at very high intensity.',
      power: 'First steps in a low stance, and hitting or drag-flicking power through the hips and trunk.',
      endurance: 'High distance per minute on the pitch; the Yo-Yo test tracks repeat-effort fitness.',
      strength: 'Legs and back strong enough to hold a low, bent posture for long periods.',
      mobility: 'Hips, hamstrings and thoracic spine for the low dribbling position.',
      conditioning: 'Repeated sprints and small-sided games in the low position, matching shift lengths.',
    },
    tests: [
      t('sprint10', '10 m sprint', 's', 'No large published hockey norm; compare with your own earlier results.', SRC.nimphius, 'Two phones or a friend at 0 and 10 m; with a stick for match feel.'),
      t('s505', '5-0-5 change of direction', 's', 'Team-sport men about 2.2–2.4 s; women about 2.4–2.6 s. Test both turning feet.', SRC.nimphius, 'Combine: 5-0-5.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'See the team-sport values in the review; midfielders tend to score highest.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('cmj', 'Countermovement jump', 'cm', 'Track your own trend.', SRC.haugenM, 'Combine: Countermovement jump.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
      t('slHop', 'Single-leg jump, left vs right', '% gap', 'Under 10% is the usual return-to-sport target after a knee injury.', SRC.grindem, 'Combine: Single-leg jump.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; walking, jogging and gym work feel fine the next day.',
      'Straight-line running: 60% → 80% → 90% effort, then sprints.',
      'Change of direction and side-on moves, then the same in the low dribbling position.',
      'Stick work: passing, then hitting and tackling; penalty corners last.',
      'Full training for at least a week, then match minutes built up.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  mma: {
    directions: d('linear:1 cod:2 lateral:2 vertical:2'),
    roles: { striker: d('linear:1 cod:2 lateral:3 vertical:2'), grappler: d('linear:1 cod:2 lateral:1 vertical:2'), allround: d('linear:1 cod:2 lateral:2 vertical:2') },
    segments: {
      speed: 'Hand and foot speed in exchanges; a fast level change for takedowns.',
      power: 'Lower-body power and relative strength separate higher-level fighters: jumps, throws, loaded jumps.',
      endurance: 'Rounds are mostly aerobic with explosive bursts, about 1 part work to 2–4 parts lower effort.',
      strength: 'Maximal and grip strength for clinches and grappling; neck strength all year.',
      mobility: 'Hips for kicks and guard work; shoulders for frames and underhooks.',
      conditioning: 'Fight-paced rounds: hard bursts with easier work between, matching round length.',
    },
    tests: [
      t('cmj', 'Countermovement jump', 'cm', 'Higher-level fighters jump higher in the studies reviewed; track your own trend.', SRC.james, 'Combine: Countermovement jump.'),
      t('pushups', 'Max push-ups', 'reps', 'Track your own trend.', SRC.james, 'Combine: Max push-ups.'),
      t('deadHang', 'Dead hang', 's', 'Track your own trend; grip falls as a fight goes on.', SRC.james, 'Combine: Dead hang.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; conditioning and gym work feel fine the next day.',
      'Shadow work and pad drills, no contact.',
      'Technical drilling with a partner, then positional sparring at low intensity.',
      'Light sparring, then hard sparring once a full session felt fine the next day.',
      'After any head knock, follow your doctor\'s return-to-sport steps before any contact.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  boxing: {
    directions: d('linear:1 cod:2 lateral:3 vertical:1'),
    roles: { out: d('linear:1 cod:2 lateral:3 vertical:1'), pressure: d('linear:2 cod:2 lateral:2 vertical:1'), power: d('linear:1 cod:2 lateral:2 vertical:1') },
    segments: {
      speed: 'Hand speed and footwork: in and out of range, angles off the line.',
      power: 'Punch impact is linked to leg power and upper-body explosive strength: jumps, throws, plyo push-ups.',
      endurance: 'Three-minute rounds at a high work rate, with one minute to recover.',
      strength: 'Legs and trunk to transfer force; shoulders and wrists to handle thousands of punches.',
      mobility: 'Thoracic rotation, hips and ankles for pivots and slips.',
      conditioning: 'Rounds on the bag or pads at fight pace, plus roadwork for the aerobic base.',
    },
    tests: [
      t('cmj', 'Countermovement jump', 'cm', 'Lower-body power is linked to punch impact; track your own trend.', SRC.chaabene, 'Combine: Countermovement jump.'),
      t('pushups', 'Max push-ups', 'reps', 'Track your own trend.', SRC.chaabene, 'Combine: Max push-ups.'),
      t('hops', 'Reactive hops', 'RSI', 'Springy calves for footwork; track your own trend.', SRC.chaabene, 'Combine: Reactive hops.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; roadwork and gym work feel fine the next day.',
      'Shadow boxing, then the bag at part power, hands wrapped.',
      'Pads with a coach, then technical sparring.',
      'Light sparring, then hard sparring once a full session felt fine the next day.',
      'After any head knock, follow your doctor\'s return-to-sport steps before any contact.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  wrestling: {
    directions: d('linear:2 cod:2 lateral:2 vertical:2'),
    roles: { light: d('linear:2 cod:3 lateral:2 vertical:2'), heavy: d('linear:1 cod:2 lateral:2 vertical:2') },
    segments: {
      speed: 'Fast level changes and shots; quick hands in the hand fight.',
      power: 'Explosive strength and anaerobic power separate higher-level wrestlers: jumps, throws, loaded jumps.',
      endurance: 'A good aerobic base to last the match and recover between periods.',
      strength: 'Maximal and isometric strength, and strength endurance, for lifts, holds and hand fighting; neck and grip all year.',
      mobility: 'Enough hip and shoulder range for stance and bridging; extra flexibility did not separate levels.',
      conditioning: 'Match-length efforts with short recoveries.',
    },
    tests: [
      t('cmj', 'Countermovement jump', 'cm', 'Explosive strength goes with higher-level wrestling; track your own trend.', SRC.chaabeneW, 'Combine: Countermovement jump.'),
      t('pushups', 'Max push-ups', 'reps', 'Strength endurance; track your own trend.', SRC.chaabeneW, 'Combine: Max push-ups.'),
      t('deadHang', 'Dead hang', 's', 'Grip and strength endurance; track your own trend.', SRC.chaabeneW, 'Combine: Dead hang.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; conditioning and gym work feel fine the next day.',
      'Drilling with a partner, no live wrestling.',
      'Live wrestling from set positions at low intensity.',
      'Light live work, then full intensity once a full session felt fine the next day.',
      'After any head knock, follow your doctor\'s return-to-sport steps before any contact.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  bjj: {
    directions: d('linear:1 cod:2 lateral:1 vertical:1'),
    roles: { gi: d('linear:1 cod:2 lateral:1 vertical:1'), nogi: d('linear:1 cod:2 lateral:2 vertical:2') },
    segments: {
      speed: 'Quick scrambles and guard passes.',
      power: 'Decisive actions in a match depend mainly on muscular power: sweeps, takedowns, escapes.',
      endurance: 'Stop-start matches, often four to six in a competition day; aerobic fitness did not separate levels.',
      strength: 'Maximal, isometric and strength-endurance qualities go with success: grip and pulling above all.',
      mobility: 'Hips for guard work; shoulders and neck to handle positions safely.',
      conditioning: 'Rolls that match match length, with short rests, several times in a session.',
    },
    tests: [
      t('deadHang', 'Dead hang', 's', 'Grip endurance goes with success in the studies reviewed; track your own trend.', SRC.andreato, 'Combine: Dead hang.'),
      t('pushups', 'Max push-ups', 'reps', 'Strength endurance; track your own trend.', SRC.andreato, 'Combine: Max push-ups.'),
      t('cmj', 'Countermovement jump', 'cm', 'Lower-body power; track your own trend.', SRC.andreato, 'Combine: Countermovement jump.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; conditioning and gym work feel fine the next day.',
      'Drilling with a partner, no live rolling.',
      'Positional rolling from set positions at low intensity.',
      'Light live work, then full intensity once a full session felt fine the next day.',
      'After any head knock, follow your doctor\'s return-to-sport steps before any contact.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  taekwondo: {
    directions: d('linear:2 cod:2 lateral:3 vertical:2'),
    roles: { attacker: d('linear:3 cod:2 lateral:2 vertical:2'), counter: d('linear:2 cod:3 lateral:3 vertical:1') },
    segments: {
      speed: 'Fast kicks and footwork in and out of range.',
      power: 'High leg power, including the stretch-shortening cycle, goes with success internationally: bounds, hops, jumps.',
      endurance: 'Moderate to high aerobic fitness supports fighting and recovery between matches.',
      strength: 'Moderate to high leg and upper-body strength; trunk and hip-flexor endurance.',
      mobility: 'High leg range of movement for head-height kicks.',
      conditioning: 'Bouts that match round length, with matching rests.',
    },
    tests: [
      t('cmj', 'Countermovement jump', 'cm', 'High leg power goes with international success; track your own trend.', SRC.bridge, 'Combine: Countermovement jump.'),
      t('hops', 'Reactive hops', 'RSI', 'Stretch-shortening power for kicks and footwork; track your own trend.', SRC.bridge, 'Combine: Reactive hops.'),
      t('slHop', 'Single-leg hop', 'cm', 'Left and right legs: track the difference and your own trend.', SRC.bridge, 'Combine: Single-leg hop.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; conditioning and gym work feel fine the next day.',
      'Kicking drills and pads, no contact.',
      'Technical sparring at low intensity.',
      'Light live work, then full intensity once a full session felt fine the next day.',
      'After any head knock, follow your doctor\'s return-to-sport steps before any contact.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  muayThai: {
    directions: d('linear:1 cod:2 lateral:2 vertical:1'),
    roles: { kicker: d('linear:1 cod:2 lateral:3 vertical:1'), clinch: d('linear:2 cod:2 lateral:1 vertical:1') },
    segments: {
      speed: 'Fast kicks, knees and punches; footwork to set up range.',
      power: 'Rotational and leg power for kicks and knees: throws, bounds, jumps.',
      endurance: 'Both the aerobic and anaerobic systems work hard: an early anaerobic burst, then more aerobic.',
      strength: 'Legs and trunk for kicks; neck, grip and pulling strength for the clinch.',
      mobility: 'Hips for high kicks and checks; thoracic rotation.',
      conditioning: 'Rounds on the bag or pads at fight pace, plus runs for the aerobic base.',
    },
    tests: [
      t('cmj', 'Countermovement jump', 'cm', 'Leg power; track your own trend.', SRC.crisafulli, 'Combine: Countermovement jump.'),
      t('pushups', 'Max push-ups', 'reps', 'Track your own trend.', SRC.crisafulli, 'Combine: Max push-ups.'),
      t('slHop', 'Single-leg hop', 'cm', 'Leg injuries are the most common in Muay Thai: track left and right.', SRC.gartland, 'Combine: Single-leg hop.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for aerobic and repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; conditioning and gym work feel fine the next day.',
      'Pads and bag at part power, no contact.',
      'Technical sparring, then clinch work at low intensity.',
      'Light live work, then full intensity once a full session felt fine the next day.',
      'After any head knock, follow your doctor\'s return-to-sport steps before any contact.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  padel: {
    directions: d('linear:2 cod:3 lateral:3 vertical:2'),
    roles: { left: d('linear:2 cod:3 lateral:3 vertical:3'), right: d('linear:2 cod:3 lateral:3 vertical:1'), both: d('linear:2 cod:3 lateral:3 vertical:2') },
    segments: {
      speed: 'First steps to the net and back: 2–5 m bursts, again and again.',
      power: 'Smashes and the jump to reach a lob: rotational throws and jumps.',
      endurance: 'Rallies of about 10–15 seconds with short rests, over long matches in heat.',
      strength: 'Legs for low volleys and lunges; shoulder and forearm strength for thousands of strokes.',
      mobility: 'Shoulders and thoracic spine for overheads; hips and ankles for low balls.',
      conditioning: 'Court bursts: 10–20 seconds hard, about half as long to rest, in sets.',
    },
    tests: [
      t('s505', '5-0-5 change of direction', 's', 'No padel-specific norm; team-sport men about 2.2–2.4 s, women about 2.4–2.6 s.', SRC.nimphius, 'Combine: 5-0-5.'),
      t('cmj', 'Countermovement jump', 'cm', 'Track your own trend.', SRC.haugenM, 'Combine: Countermovement jump.'),
      t('hops', 'Reactive hops', 'RSI', 'Quick feet on court; track your own trend.', SRC.nimphius, 'Combine: Reactive hops.'),
      t('slHop', 'Single-leg jump, left vs right', '% gap', 'Under 10% is the usual return-to-sport target after a knee injury.', SRC.grindem, 'Combine: Single-leg jump.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; walking, jogging and gym work feel fine the next day.',
      'Straight-line running, then short court movement: forward, back and side-on.',
      'Groundstrokes and volleys, then lobs and smashes.',
      'Practice games, then match play once a full session felt fine the next day.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  tennis: {
    directions: d('linear:2 cod:3 lateral:3 vertical:2'),
    roles: { aggressive: d('linear:2 cod:3 lateral:2 vertical:3'), counter: d('linear:2 cod:3 lateral:3 vertical:1'), allcourt: d('linear:3 cod:3 lateral:2 vertical:2') },
    segments: {
      speed: 'The first 2–3 steps to the ball and the recovery step back to the middle.',
      power: 'Serve and groundstroke speed come from the legs and trunk: jumps and rotational throws.',
      endurance: 'Points under 10 seconds with 3–5 times as much rest, over matches of hours.',
      strength: 'Legs for braking and loading; a strong external-rotation side of the shoulder for the serve.',
      mobility: 'Shoulder rotation, thoracic spine and hips.',
      conditioning: 'Point-length intervals with change of direction, in sets that match a game.',
    },
    tests: [
      t('s505', '5-0-5 change of direction', 's', 'Team-sport men about 2.2–2.4 s, women about 2.4–2.6 s; track your own.', SRC.nimphius, 'Combine: 5-0-5.'),
      t('cmj', 'Countermovement jump', 'cm', 'Track your own trend.', SRC.kovacs, 'Combine: Countermovement jump.'),
      t('hops', 'Reactive hops', 'RSI', 'Track your own trend.', SRC.kovacs, 'Combine: Reactive hops.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('pushups', 'Max push-ups', 'reps', 'Track your own trend.', SRC.kovacs, 'Combine: Max push-ups.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; walking, jogging and gym work feel fine the next day.',
      'Straight-line running, then court movement side to side.',
      'Groundstrokes from the baseline, then volleys.',
      'Serving built up gradually over several sessions, part pace first.',
      'Practice sets, then match play once a full session felt fine the next day.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  squash: {
    directions: d('linear:2 cod:3 lateral:3 vertical:1'),
    roles: { attack: d('linear:2 cod:3 lateral:3 vertical:1'), retrieve: d('linear:2 cod:3 lateral:3 vertical:0') },
    segments: {
      speed: 'Explosive first steps from the T to all four corners.',
      power: 'Pushing back out of a deep lunge, again and again; rotational power for the drive.',
      endurance: 'About 70% of a match in play, near the top of your heart rate; the most demanding racket sport.',
      strength: 'Lunge strength and endurance; thigh strength drops noticeably over one match.',
      mobility: 'Hips, groin and ankles for a long, low lunge.',
      conditioning: 'Ghosting: the T to a corner and back, in work and rest sets that match rallies.',
    },
    tests: [
      t('s505', '5-0-5 change of direction', 's', 'Team-sport men about 2.2–2.4 s, women about 2.4–2.6 s; track your own.', SRC.nimphius, 'Combine: 5-0-5.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
      t('slHop', 'Single-leg jump, left vs right', '% gap', 'Under 10% is the usual return-to-sport target after a knee injury.', SRC.grindem, 'Combine: Single-leg jump.'),
      t('copenhagen', 'Copenhagen plank', 's', 'Track your own trend; groin strength matters for the deep lunge.', SRC.timmins, 'Combine: Copenhagen plank.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; walking, jogging and gym work feel fine the next day.',
      'Straight-line running, then slow ghosting at a comfortable lunge depth.',
      'Full-speed ghosting, then solo hitting.',
      'Drills with a partner, then games once a full session felt fine the next day.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  marathon: {
    directions: d('linear:3'),
    roles: { first: d('linear:3'), time: d('linear:3 vertical:1'), ultra: d('linear:3 lateral:1 vertical:1') },
    segments: {
      speed: 'Running economy and a little top speed: strides and short hills keep your stride efficient.',
      power: 'Springy calves and ankles: pogo jumps and short hops improve running economy.',
      endurance: 'Mostly easy running, one quality session and one long run a week.',
      strength: 'Twice a week, heavy enough to be hard: better economy and stronger calves and hips.',
      mobility: 'Ankles, hips and calves, kept short and after running.',
      conditioning: 'Race-pace and tempo running at the right effort, never every run hard.',
    },
    tests: [
      t('mas2k', '2,000 m time trial', 'min', 'Sets your training paces in the running plan; track your own trend.', SRC.seiler, 'On a track or flat road, as fast as you can evenly.'),
      t('hops', 'Reactive hops', 'RSI', 'Springier legs relate to better running economy; track your own trend.', SRC.balsalobre, 'Combine: Reactive hops.'),
      t('cmj', 'Countermovement jump', 'cm', 'Track your own trend.', SRC.balsalobre, 'Combine: Countermovement jump.'),
      t('slHop', 'Single-leg jump, left vs right', '% gap', 'Under 10% is the usual return-to-sport target after a knee injury.', SRC.grindem, 'Combine: Single-leg jump.'),
      t('sidePlank', 'Side plank hold', 's', 'Young healthy adults hold about 1.5 min (men) and 1.2 min (women).', SRC.mcgill, 'Combine: Side plank.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; walking briskly and gym work feel fine the next day.',
      'Walk–run: for example 1 minute running, 1 minute walking, building the running parts.',
      'Easy continuous running, a little longer each week.',
      'The long run back, then strides, then tempo and interval sessions.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  hyrox: {
    directions: d('linear:3 vertical:1'),
    roles: { open: d('linear:3 vertical:1'), pro: d('linear:3 vertical:2'), doubles: d('linear:3 vertical:2') },
    segments: {
      speed: 'Running each 1 km at an even pace after every station.',
      power: 'Sled pushes, burpee broad jumps and wall balls: jumps and loaded pushes.',
      endurance: 'About an hour or more of mixed running and stations; mostly easy running in training.',
      strength: 'Legs and grip for the sleds, the carry and the sandbag lunges.',
      mobility: 'Hips and ankles for lunges; shoulders for the ski erg and wall balls.',
      conditioning: 'Runs paired with stations at race weights.',
    },
    tests: [
      t('mas2k', '2,000 m time trial', 'min', 'Sets your training paces; track your own trend.', SRC.seiler, 'On a track or flat road, as fast as you can evenly.'),
      t('cmj', 'Countermovement jump', 'cm', 'Track your own trend.', SRC.balsalobre, 'Combine: Countermovement jump.'),
      t('deadHang', 'Dead hang', 's', 'Grip for the carry and the sled pull; track your own trend.', SRC.seiler, 'Combine: Dead hang.'),
      t('pushups', 'Max push-ups', 'reps', 'Track your own trend.', SRC.seiler, 'Combine: Max push-ups.'),
      t('yoyo', 'Yo-Yo intermittent recovery level 1', 'm', 'A field stand-in for repeat-effort fitness; track your own.', SRC.bangsbo, 'Combine: Yo-Yo.'),
    ],
    rtp: [
      'Cleared by your physio or doctor; walking and gym work feel fine the next day.',
      'Walk–run, then easy running.',
      'Stations at light weights, then race weights.',
      'Runs paired with stations, then a full race practice.',
    ],
    rtpSrc: SRC.buckthorpe,
  },
  };

/** Direction needs (0–3) for a sport and position: the position's own, else the sport's. */
export function directionsFor(sport, role) {
  const s = DEPTH[sport]; if (!s) return null;
  return { ...(s.directions || {}), ...((s.roles || {})[role] || {}) };
}
/** Directions ranked by need, highest first (ties keep the DIRECTIONS order). */
export const ranked = (sport, role) => { const w = directionsFor(sport, role) || {}; return DIRECTION_IDS.filter(k => (w[k] || 0) > 0).sort((a, b) => (w[b] || 0) - (w[a] || 0)); };

// Movement-drill dose by phase, then by week inside the block: [rounds, distance or reps]. Week 4 is the deload.
const DRILL = {
  off: { base: 4, step: 1, text: { linear: '10 m starts, technique pace', cod: 'brake in 3 steps from a jog', lateral: '5 m shuffles each way', vertical: 'jumps, stick every landing' } },
  pre: { base: 5, step: 1, text: { linear: '10–20 m at full speed, full rest', cod: '45° and 90° cuts at full speed', lateral: 'shuffle–crossover–sprint', vertical: 'jumps at full height, full rest' } },
  in: { base: 4, step: 0, text: { linear: '10 m starts, fast and few', cod: '2–3 sharp cuts each way', lateral: 'quick shuffles, game speed', vertical: 'a few full jumps' } },
  peak: { base: 3, step: 0, text: { linear: '10 m starts, sharp and few', cod: 'a few sharp cuts', lateral: 'a few quick shuffles', vertical: '3 full jumps' } },
  rtp: { base: 4, step: 1, text: { linear: 'straight runs at the effort your step allows', cod: 'gentle cuts once straight running feels fine', lateral: 'slow shuffles once cuts feel fine', vertical: 'two-leg landings, then one leg' } },
};
/** The drill's sets and reps text for a phase, direction and week of the block (1-based). */
export function drillDose(phase, dir, week = 1) {
  const p = DRILL[phase] || DRILL.pre, w = Math.max(1, week), deload = w % 4 === 0;
  const rounds = deload ? Math.max(2, p.base - 1) : p.base + p.step * Math.min(2, (w - 1) % 4);
  return { rounds, text: p.text[dir], deload };
}
/**
 * Return to play: which directions are open in week n. Straight running first, then landing, cutting, lateral.
 * Each step opens only after the last felt fine the next day; the app shows the ladder, the athlete moves on it.
 */
export function rtpOpen(week = 1) {
  return DIRECTION_IDS.filter(k => ({ linear: 1, vertical: 2, cod: 3, lateral: 4 })[k] <= week);
}
/** The sport's depth for the UI: directions for this position, segments, tests, return-to-play ladder. */
export function profile(sport, role) {
  const s = DEPTH[sport]; if (!s) return null;
  const w = directionsFor(sport, role);
  return {
    directions: DIRECTION_IDS.map(k => ({ id: k, name: DIRECTIONS[k].name, sub: DIRECTIONS[k].sub, need: w[k] || 0 })),
    segments: SEGMENT_IDS.map(k => ({ id: k, name: SEGMENTS[k], text: s.segments?.[k] || '' })).filter(x => x.text),
    tests: s.tests || [], rtp: s.rtp || [], rtpSrc: s.rtpSrc || '',
  };
}
