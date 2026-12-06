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
  bangsbo06: 'Bangsbo, Mohr & Krustrup 2006, J Sports Sci 24:665 (10–13 km a match for outfield players)',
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
  // Sport-level movement needs; each sport's positions, tests and ladders follow in their own updates.
  cricket: { directions: d('linear:2 cod:2 lateral:1 vertical:1') },
  hockey: { directions: d('linear:3 cod:3 lateral:2 vertical:1') },
  mma: { directions: d('linear:1 cod:2 lateral:2 vertical:2') },
  boxing: { directions: d('linear:1 cod:2 lateral:3 vertical:1') },
  padel: { directions: d('linear:2 cod:3 lateral:3 vertical:2') },
  tennis: { directions: d('linear:2 cod:3 lateral:3 vertical:2') },
  squash: { directions: d('linear:2 cod:3 lateral:3 vertical:1') },
  marathon: { directions: d('linear:3') },
  hyrox: { directions: d('linear:3 vertical:1') },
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
