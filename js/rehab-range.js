// Rehab plans set to the person's measured range (QK phone test, 2026-12-10, items 1 and 7): the camera or phone
// measures how far the joint moves, and the exercise list follows from it. Someone who can only raise the arm to
// about 100° gets no overhead pressing; someone with a clearly limited forward bend gets in-range, unloaded versions
// instead of loaded bending into the end of their range. Re-testing updates the plan, so better range brings the
// fuller versions back.
//
// Pure: no DOM, no state. Used by js/app.js on the plan preview and the programme screen.
// Every threshold below is a working rule marked [J] in docs/rehab-range-rules.md, waiting for physio sign-off.
// Wording rules: measured angles are "about"; nothing here diagnoses or treats.
import { LIB } from './library.js';
import { steadyReadings, LEVELS } from './ir-range-hold.js';
import { settled } from './two-check.js';

/**
 * Per measurement: below limitedBelow → 'limited'; below partialBelow → 'partial'; otherwise 'full'.
 * lsiLimited / lsiPartial: the same, from the tested side as a % of the other side (when both sides are measured).
 * All values in degrees, as the camera or phone reports them. [J] every number.
 */
export const RANGE_RULES = {
  shoulderFlexion: { name: 'shoulder forward raise', group: 'shoulder', limitedBelow: 120, partialBelow: 150, typical: '160–180°' },
  shoulderAbduction: { name: 'shoulder side raise', group: 'shoulderSide', limitedBelow: 90, partialBelow: 150, typical: '160–180°' },
  trunkFlexion: { name: 'forward bend', group: 'backBend', limitedBelow: 60, partialBelow: 80, typical: 'about 90° or more, including the hips' },
  trunkExtension: { name: 'backward bend', group: 'backArch', limitedBelow: 10, partialBelow: 15, typical: 'about 20–30°' },
  kneeFlexion: { name: 'knee bend', group: 'knee', limitedBelow: 90, partialBelow: 120, typical: 'about 130–140°' },
  ankleDorsiflexion: { name: 'ankle bend', group: 'ankle', limitedBelow: 25, lsiLimited: 80, typical: 'about 35° or more; compare sides' },
  hipFlexion: { name: 'hip forward lift', group: 'hipFront', limitedBelow: 70, partialBelow: 90, lsiPartial: 85, typical: 'about 90° or more standing; compare sides' },
  hipExtension: { name: 'hip backward reach', group: 'hipBack', limitedBelow: 5, partialBelow: 10, typical: 'about 10–20°; compare sides' },
};

// What each group changes. swap: exercise → in-range version. note: added to the dose. [J] every mapping.
const OVERHEAD_SWAP = { press: 'serratusPunch', dbShoulderPress: 'serratusPunch', latPulldown: 'cableRow', chinUp: 'cableRow', pullUp: 'cableRow' };
const DEEP_SQUAT_NOTE = 'only as deep as stays comfortable';
const EFFECTS = {
  shoulder: {
    why: 'Lifting or pulling with the arm above your head goes past the range you have now and could flare the shoulder.',
    limited: { swap: { ...OVERHEAD_SWAP, wallSlide: 'tableSlide', pronYTW: 'bandPullApart', shoulderFlexRaise: 'tableSlide' } },
    partial: { swap: OVERHEAD_SWAP, note: { wallSlide: 'only as high as is comfortable', pronYTW: 'leave out the Y (arms overhead)', shoulderFlexRaise: 'only as high as is comfortable' } },
  },
  shoulderSide: {
    why: 'Raising the arm out to the side above shoulder height goes past the range you have now.',
    limited: { swap: { ...OVERHEAD_SWAP, lateralRaise: 'isoAbd', wallSlide: 'tableSlide', pronYTW: 'bandPullApart', shoulderAbdRaise: 'isoAbd', shoulderScapRaise: 'isoAbd' } },
    partial: { swap: { press: 'serratusPunch', dbShoulderPress: 'serratusPunch' }, note: { lateralRaise: 'to shoulder height or below', shoulderAbdRaise: 'only as high as is comfortable', shoulderScapRaise: 'only as high as is comfortable' } },
  },
  backBend: {
    why: 'Loaded bending into the end of your forward bend is left out until it moves further. You keep moving within the range you have.',
    limited: { swap: { rdl: 'hipHingeDowel', squat: 'sitToStand', gobletSquat: 'sitToStand', woodChop: 'pallofBand', seatedFlexion: 'posteriorPelvicTilt', catCamel: 'posteriorPelvicTilt' },
      note: { hipHingeDowel: 'small range: stop well before it pulls', kneeToChest: 'only as far as is comfortable', sitToStand: 'use a higher seat and keep your back tall', dbRow: 'rest your free hand on a bench' } },
    partial: { swap: { rdl: 'hipHingeDowel' }, note: { squat: DEEP_SQUAT_NOTE, gobletSquat: DEEP_SQUAT_NOTE, catCamel: 'small, comfortable range', woodChop: 'small range' } },
  },
  backArch: {
    why: 'Arching back under load goes past the backward bend you have now. You keep moving within the range you have.',
    limited: { swap: { backExt: 'birdDog' }, note: { pronePressUp: 'only as far as is comfortable, don\'t push into pain', proneThoracicExt: 'small lift', catCamel: 'small, comfortable range' } },
    partial: { note: { backExt: 'stop short of a full arch', pronePressUp: 'only as far as is comfortable' } },
  },
  knee: {
    why: 'Deep knee bends go past the range you have now. In-range versions build strength without forcing the bend.',
    limited: { swap: { squat: 'sitToStand', gobletSquat: 'sitToStand', lunge: 'splitSquatSupported', reverseLunge: 'splitSquatSupported', bulgarian: 'splitSquatSupported', jumpSquat: 'calfRaise', declineSquat: 'spanishSquat' },
      note: { legPress: 'part range: stop before the knee feels tight', wallSit: 'sit higher, with the knee less bent', sitToStand: 'use a higher seat', bikeEasy: 'raise the seat so the knee bends less', stepUp: 'use a low step', splitSquatSupported: 'small range' } },
    partial: { note: { squat: DEEP_SQUAT_NOTE, gobletSquat: DEEP_SQUAT_NOTE, lunge: DEEP_SQUAT_NOTE, reverseLunge: DEEP_SQUAT_NOTE, bulgarian: DEEP_SQUAT_NOTE } },
  },
  ankle: {
    why: 'Hopping and jumping need more ankle bend than you have now on that side.',
    limited: { swap: { jumpSquat: 'calfRaise', hopDrill: 'singleLegBalance', sideHopDrill: 'singleLegBalance', figure8HopDrill: 'singleLegBalance', runSprints: 'bikeEasy' }, note: { lunge: 'short step' } },
  },
  hipFront: {
    why: 'Lifting the knee high or squatting deep goes past the hip range you have now.',
    limited: { swap: { hangingKneeRaise: 'standingKneeRaise', kickProgression: 'standingKneeDriveBand', squat: 'sitToStand', gobletSquat: 'sitToStand', bulgarian: 'splitSquatSupported' },
      note: { sitToStand: 'use a higher seat', stepUp: 'use a low step', lunge: 'short step' } },
    partial: { note: { squat: DEEP_SQUAT_NOTE, gobletSquat: DEEP_SQUAT_NOTE, bulgarian: DEEP_SQUAT_NOTE } },
  },
  hipBack: {
    why: 'Sprinting and long strides need the hip to reach back further than it does now.',
    limited: { swap: { runSprints: 'bikeEasy', aSkip: 'standingKneeDriveBand' }, note: { lunge: 'short step', reverseLunge: 'short step' } },
    partial: { note: { runSprints: 'build the effort slowly', lunge: 'short step' } },
  },
};
const ORDER = { limited: 0, partial: 1, full: 2 };

/** The tests in a condition that change its plan. */
export const rangeTests = cond => (cond?.tests || []).filter(t => RANGE_RULES[t]);

// The latest value for one side ('L' | 'R') or the midline (null), from the plan's measurement records. A later skip
// of the same test (for that side, or with no side) supersedes any earlier reading: 13 Dec 2026 review (movement.md),
// a skipped left test kept reusing an earlier full reading.
function latest(tests, id, side) {
  for (let i = tests.length - 1; i >= 0; i--) {
    const t = tests[i]; if (t.test !== id) continue;
    if (t.skipped) { if (t.side == null || t.side === side || !side) return null; continue; }
    if (side && t[side] != null) return t[side];
    if (side && t.side === side && t.value != null) return t.value;
    if (!side && t.side == null && t.value != null) return t.value;
  }
  return null;
}

/**
 * One measurement's level. With a known injured side, only that side's reading counts: the other side is never used in
 * its place (13 Dec 2026 review, movement.md, release blocker: an injured left knee with only a right reading of 135°
 * was set to "full"). The other side is used only for the left/right percentage. With no injured side, the lower side;
 * for a midline test, the value. Returns { test, value, lsi, level, measured } or null when the condition doesn't use the test.
 */
export function rangeLevel(id, tests = [], injured = null) {
  const plain = levelFrom(id, tests, injured), two = settled(tests, id, id === 'kneeExtension' ? '<=' : '>=');
  if (two === tests || !plain?.measured) return plain;
  // 31 Dec 2026: the camera and the phone on the limb disagree (js/two-check.js). Worked out both ways, and the more
  // careful answer is used: a lower reading on the healthy side alone would raise the left/right percentage.
  const careful = levelFrom(id, two, injured); return ORDER[careful.level] <= ORDER[plain.level] ? careful : plain;
}
function levelFrom(id, tests0, injured) {
  const r = RANGE_RULES[id]; if (!r) return null;
  // 25 Dec 2026 (Injury & Recovery brief, section 05; js/ir-range-hold.js): a fair or poor camera recording is not a
  // result, and a retest eases a level only when it clears the threshold by more than the working error margin.
  // Reproduced: 89° (good) then 90° (fair) brought a loaded squat back. Both rules can only keep the plan more cautious.
  const steady = steadyReadings(tests0, id, r), tests = steady.tests;
  const L = latest(tests, id, 'L'), R = latest(tests, id, 'R'), mid = latest(tests, id, null);
  const sided = tests.some(t => t.test === id && (t.side === 'L' || t.side === 'R' || t.L != null || t.R != null));
  let value = sided ? null : mid, side = null;
  if (injured === 'L' || injured === 'R') {
    if (sided) { side = injured; value = injured === 'L' ? L : R; }
  } else if (L != null || R != null) {
    side = L == null ? 'R' : R == null ? 'L' : L <= R ? 'L' : 'R';
    value = side === 'L' ? L : R;
  }
  if (value == null) return { test: id, value: null, lsi: null, level: null, measured: false, ...(side ? { side } : {}) };
  const other = side === 'L' ? R : side === 'R' ? L : null;
  const lsi = other ? Math.round(value / other * 100) : null;
  let level = 'full';
  if ((r.partialBelow != null && value < r.partialBelow) || (r.lsiPartial != null && lsi != null && lsi < r.lsiPartial)) level = 'partial';
  if ((r.limitedBelow != null && value < r.limitedBelow) || (r.lsiLimited != null && lsi != null && lsi < r.lsiLimited)) level = 'limited';
  const cap = steady.cap[side || 'mid'];
  if (cap != null && ORDER[level] > cap) return { test: id, value: Math.round(value), side, lsi, level: LEVELS[cap], measured: true, held: steady.held.filter(h => h.why === 'within-margin' && (h.side || null) === (side || null)).slice(-1)[0] || true };
  return { test: id, value: Math.round(value), side, lsi, level, measured: true };
}

/**
 * The plan's range profile: one entry per range test in the condition. A test not measured yet counts as 'limited'
 * (the cautious plan) unless the person has measured it. skipped: tests the person couldn't do (also 'limited').
 */
export function rangeProfile(cond, tests = [], { injured = null, skipped = [] } = {}) {
  return rangeTests(cond).map(id => {
    const x = rangeLevel(id, tests, injured);
    if (x.measured && !skipped.includes(id)) return x; // a test skipped this time supersedes an earlier reading
    return { ...x, level: 'limited', cautious: true, skipped: skipped.includes(id) };
  });
}

const nameOf = id => LIB[id]?.name || id;
const about = x => `${RANGE_RULES[x.test].name} about ${x.value}°`;

/** "Your plan is set to your range: forward bend about 45°." or the cautious line when nothing is measured. */
export function rangeLine(profile) {
  if (!profile.length) return '';
  const done = profile.filter(x => x.measured), not = profile.filter(x => !x.measured);
  if (!done.length) return 'No range measured yet, so your plan uses cautious versions. Measure your range to set it to you.';
  return `Your plan is set to your range: ${done.map(about).join(', ')}.${not.length ? ` Not measured yet: ${not.map(x => RANGE_RULES[x.test].name).join(', ')}, so those parts stay cautious.` : ''}`;
}

function reasonFor(x) {
  const r = RANGE_RULES[x.test];
  if (x.skipped) return `Your ${r.name} was too hard to do in the test.`;
  if (!x.measured) return `Your ${r.name} hasn't been measured yet.`;
  return `Your ${r.name} was about ${x.value}°${x.lsi != null && x.lsi < 100 ? ` (${x.lsi}% of your other side)` : ''}; typical is ${r.typical}.`;
}

/**
 * Apply the profile to a phase's exercise list ([[id, dose]]). Returns { list, changes }.
 * changes: { kind: 'swap' | 'hide' | 'note', from, to?, note?, why } in plain English, for the "what changed" list.
 * The strictest level of each group wins. A swap whose replacement is already in the list hides the item instead.
 */
export function adaptExercises(list, profile) {
  const byGroup = {};
  for (const x of profile) { const g = RANGE_RULES[x.test].group; if (!byGroup[g] || ORDER[x.level] < ORDER[byGroup[g].level]) byGroup[g] = x; }
  const swap = {}, note = {};
  for (const [g, x] of Object.entries(byGroup)) {
    const e = EFFECTS[g]?.[x.level]; if (!e) continue;
    const why = `${reasonFor(x)} ${EFFECTS[g].why}`;
    for (const [from, to] of Object.entries(e.swap || {})) swap[from] ||= { to, why };
    for (const [id, n] of Object.entries(e.note || {})) note[id] ||= { n, why };
  }
  const out = [], changes = [], have = new Set(list.map(([id]) => id).filter(id => !swap[id]));
  for (const [id, d] of list) {
    const s = swap[id];
    if (s) {
      if (have.has(s.to)) { changes.push({ kind: 'hide', from: id, why: s.why }); continue; }
      have.add(s.to); out.push([s.to, d]);
      changes.push({ kind: 'swap', from: id, to: s.to, why: s.why });
      continue;
    }
    const n = note[id];
    if (n && !String(d).includes(n.n)) { out.push([id, `${d} · ${n.n}`]); changes.push({ kind: 'note', from: id, note: n.n, why: n.why }); }
    else out.push([id, d]);
  }
  // A replacement can itself carry a note (e.g. sit to stand: use a higher seat).
  for (const row of out) { const n = note[row[0]]; if (n && !String(row[1]).includes(n.n)) row[1] = `${row[1]} · ${n.n}`; }
  return { list: out, changes };
}

/** One change in plain English, for the list under the plan. */
export function changeWords(c) {
  if (c.kind === 'swap') return `${nameOf(c.from)} → ${nameOf(c.to)}. ${c.why}`;
  if (c.kind === 'hide') return `${nameOf(c.from)} left out for now. ${c.why}`;
  return `${nameOf(c.from)}: ${c.note}. ${c.why}`;
}

/**
 * After a new measurement: which exercises came back into this phase's list, and which went out.
 * before/after are rangeProfile results; list is the phase's unadapted list.
 */
export function rangeDiff(list, before, after) {
  const a = new Set(adaptExercises(list, before).list.map(([id]) => id)), b = new Set(adaptExercises(list, after).list.map(([id]) => id));
  return { back: [...b].filter(id => !a.has(id)).map(nameOf), out: [...a].filter(id => !b.has(id)).map(nameOf) };
}
