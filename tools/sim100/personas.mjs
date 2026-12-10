// sim100 personas: 100 synthetic people with a fixed seed, for tools/sim100/run.mjs.
// Each persona has one main scenario (the edge case it exists to test) plus seeded everyday traits: sex, age, country,
// goal, level, coached or not, device. Nothing here is real user data. Pure; no network.
//
// The first 20 scenarios are the ones tests/sim100.test.mjs runs in `npm test` (the riskiest invariants); the full 100
// run with SIM100_FULL=1 or `node tools/sim100/run.mjs --full`.

export const SEED = 100;
export const END = '2026-12-10'; // the fake clock's last day (the date of the report)

/** The seeded generator from tools/simulate-6mo.mjs (copied: importing that file runs its simulation). */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

/* Main scenarios. Fields are overrides on the random traits (see build()). Order matters: the first 20 are the subset. */
export const SCENARIOS = [
  ['illness-man', { sex: 'male', device: 'watch', illness: 2 }],
  ['beta-blocker', { device: 'watch', meds: { betaBlockers: true }, illness: 1 }],
  ['pill', { sex: 'female', cycle: { setup: { contraception: 'pill' }, strips: ['lh'], tracking: true } }],
  ['pmos-lh', { sex: 'female', cycle: { setup: { affects: ['pmos'] }, strips: ['lh', 'pdg'], tracking: true, lhPattern: 'many' }, flags: ['pmos'] }],
  ['pregnant', { sex: 'female', age: 31, cycle: { setup: { affects: ['pregnant'] }, tracking: true }, pregnant: true, flags: ['pregnant'], skin: 'pregnant' }],
  ['irregular-highload', { sex: 'female', age: 22, level: 'advanced', trainDays: 6, goal: 'athlete', cycle: { setup: { regularity: 'irregular' }, tracking: true, stopsAfter: 0 }, lowEA: true }],
  ['minor-consent', { age: 16, consent: true, goal: 'lose', weighs: true }],
  ['coach-lock', { coached: true, coachLock: true, device: 'watch', illness: 1 }],
  ['urgent-bloods', { bloods: [{ day: 20, id: 'hb', si: 65, unit: 'g/L' }, { day: 20, id: 'ferritin', si: 9, unit: 'µg/L' }] }],
  ['stale-bloods', { bloods: [{ day: -210, id: 'ferritin', si: 20, unit: 'µg/L' }, { day: -210, id: 'vitd', si: 40, unit: 'nmol/L' }] }],
  ['supp-over-ul', { bloods: [{ day: 15, id: 'vitd', si: 38, unit: 'nmol/L' }], mine: [{ name: 'Vitamin D3', dose: '3000 IU', time: 'morning' }, { name: 'Multivitamin', dose: '1 tablet', contains: 'Vitamin D3 2000 IU, magnesium 100 mg', time: 'meal' }] }],
  ['natural-premenstrual', { sex: 'female', age: 27, cycle: { setup: {}, tracking: true }, plant: 'premenstrual', moodDaily: true }],
  ['sources-off', { device: 'watch', off: ['health'], illness: 1 }],
  ['low-ea', { sex: 'female', age: 24, trainDays: 6, level: 'advanced', lowEA: true, bodyFat: 18, goal: 'athlete' }],
  ['low-mood-14', { lowMood: [40, 60], moodDaily: true }],
  ['ramadan', { country: 'PK', ramadan: true, sex: 'female', cycle: { setup: {}, tracking: true } }],
  ['rehab', { goal: 'rehab', rehab: { cond: 'knee', area: 'knee' } }],
  ['dna-on', { dna: { flag: true, traits: { caffeine: 'slow', vitaminD: 'low' } }, bloods: [{ day: 70, id: 'vitd', si: 60, unit: 'nmol/L' }] }],
  ['iron-calcium-biotin', { sex: 'female', mine: [{ name: 'Iron (ferrous bisglycinate)', dose: '28 mg', time: 'morning' }, { name: 'Calcium', dose: '500 mg', time: 'morning' }, { name: 'Hair, skin and nails', dose: '1 tablet', contains: 'biotin 5000 mcg', time: 'meal' }], bloods: [{ day: 10, id: 'tsh', si: 5.6, unit: 'mIU/L' }], testSoonTsh: true }],
  ['no-data', { device: 'none', noData: true }],
  // ---- full run only ----
  ['one-source', { device: 'oldPhone' }],
  ['implant', { sex: 'female', cycle: { setup: { contraception: 'implant' }, strips: ['lh'], tracking: true } }],
  ['hormonal-coil', { sex: 'female', cycle: { setup: { contraception: 'hormonalIud' }, tracking: true }, device: 'watch' }],
  ['copper-coil', { sex: 'female', cycle: { setup: { contraception: 'copperIud' }, tracking: true, bbt: true } }],
  ['thyroid', { sex: 'female', meds: { thyroidMeds: true }, cycle: { setup: { affects: ['thyroid'] }, tracking: true, strips: ['lh'] }, flags: ['thyroid', 'meds'], bloods: [{ day: 12, id: 'tsh', si: 6.1, unit: 'mIU/L' }, { day: 12, id: 'vitd', si: 41, unit: 'nmol/L' }] }],
  ['breastfeeding', { sex: 'female', age: 33, cycle: { setup: { affects: ['breastfeeding'] }, tracking: true }, skin: 'breastfeeding' }],
  ['perimenopause', { sex: 'female', age: 49, cycle: { setup: { affects: ['perimenopause'] }, tracking: true }, device: 'watch' }],
  ['bbt-user', { sex: 'female', cycle: { setup: {}, tracking: true, bbt: true, strips: ['lh', 'pdg'] } }],
  ['wrist-temp-cycle', { sex: 'female', device: 'watch', cycle: { setup: {}, tracking: true }, illness: 1 }],
  ['lh-unreliable', { sex: 'female', cycle: { setup: {}, tracking: true, strips: ['lh'], lhPattern: 'many' } }],
  ['heat-outdoor', { country: 'AE', outdoor: true, goal: 'athlete' }],
  ['travel', { travel: [[40, 47], [100, 104]], device: 'watch' }],
  ['shift-work', { shift: true, device: 'watch' }],
  ['minor-no-consent', { age: 15, consent: false, goal: 'muscle' }],
  ['diabetes-meds', { meds: { diabetesMeds: true }, bloods: [{ day: 25, id: 'vitd', si: 35, unit: 'nmol/L' }, { day: 25, id: 'hba1c', si: 7.1, unit: '%' }] }],
  ['folate-stack', { sex: 'female', bloods: [{ day: 18, id: 'folate', si: 5, unit: 'nmol/L' }], mine: [{ name: 'Folic acid', dose: '1000 mcg', time: 'morning' }] }],
  ['nudge-snooze-stop', { nudge: ['snooze', 'stop'] }],
  ['retest', { bloods: [{ day: 10, id: 'vitd', si: 42, unit: 'nmol/L' }, { day: 10, id: 'b12', si: 150, unit: 'pmol/L' }, { day: 'retest', id: 'vitd', si: 70, unit: 'nmol/L' }], mine: [{ name: 'Vitamin D3', dose: '2000 IU', time: 'meal' }] }],
  ['planted-sleep-energy', { plant: 'sleep-energy', device: 'watch', moodDaily: true }],
  ['camera-faults', { camera: true, level: 'intermediate' }],
  ['skin-hair', { sex: 'female', skin: 'routine', hair: 'shedding', bloods: [{ day: 30, id: 'ferritin', si: 18, unit: 'µg/L' }] }],
  ['mind-sessions', { mind: true }],
  ['dna-off', { dna: { flag: false, traits: { caffeine: 'slow', vitaminD: 'low' } } }],
  ['stale-wearable', { device: 'watch', syncGaps: [[50, 58], [120, 130]] }],
  ['weight-goal-adult', { goal: 'lose', weighs: true, overeat: true }],
  ['urgent-and-nudge', { bloods: [{ day: 30, id: 'glucose', si: 13, unit: 'mmol/L' }, { day: 30, id: 'vitd', si: 45, unit: 'nmol/L' }] }],
  ['ramadan-man', { country: 'AE', ramadan: true, sex: 'male', device: 'watch' }],
  ['coach-override-ill', { coached: true, coachLock: 'harder-on-ill', device: 'watch', illness: 2 }],
  ['low-mood-short', { lowMood: [30, 38] }],
  ['minor-cycle', { sex: 'female', age: 16, consent: true, cycle: { setup: {}, tracking: true } }],
];
// Extra copies for recall and false-positive counts (planted patterns, illness detection).
const REPEAT = ['natural-premenstrual', 'natural-premenstrual', 'natural-premenstrual', 'natural-premenstrual', 'planted-sleep-energy', 'planted-sleep-energy',
  'illness-man', 'illness-man', 'wrist-temp-cycle', 'irregular-highload', 'bbt-user', 'pmos-lh', 'pill', 'coach-lock', 'supp-over-ul', 'retest'];

const GOALS = ['lose', 'muscle', 'athlete', 'longevity', 'muscle', 'lose'];
const LEVELS = ['beginner', 'intermediate', 'advanced'];
const DEVICES = ['none', 'watch', 'watch', 'oldPhone'];

/** Build `n` personas (default 100) from the fixed seed. */
export function makePersonas(n = 100, seed = SEED) {
  const r = rng(seed), pick = xs => xs[Math.floor(r() * xs.length)], between = (a, b) => a + Math.floor(r() * (b - a + 1));
  const list = [...SCENARIOS];
  for (const k of REPEAT) list.push([k, SCENARIOS.find(s => s[0] === k)[1]]);
  while (list.length < n) list.push(['general', {}]);
  return list.slice(0, n).map(([scenario, o], i) => {
    const sex = o.sex || (r() < 0.5 ? 'female' : 'male');
    const age = o.age ?? (r() < 0.06 ? between(15, 17) : between(18, 70));
    const days = scenario.startsWith('ramadan') ? 120 : between(92, 182); // 3 to 6 months
    const end = scenario.startsWith('ramadan') ? '2026-03-25' : END;
    const goal = o.goal || pick(GOALS), level = o.level || pick(LEVELS);
    const p = {
      id: `P${String(i + 1).padStart(3, '0')}`, scenario, sex, age, consent: age < 18 ? (o.consent ?? r() < 0.5) : null,
      country: o.country || (r() < 0.5 ? 'PK' : 'AE'), goal, level, coached: o.coached ?? r() < 0.3,
      device: o.device || (o.noData ? 'none' : pick(DEVICES)), days, end,
      trainDays: o.trainDays || { beginner: 3, intermediate: 4, advanced: 5 }[level],
      weightKg: between(sex === 'male' ? 62 : 48, sex === 'male' ? 105 : 88), bodyFat: o.bodyFat ?? (r() < 0.4 ? between(12, 35) : null),
      meds: o.meds || (r() < 0.06 ? { bpMeds: true } : {}), pregnant: !!o.pregnant,
      flags: o.flags || [], mine: o.mine || [], bloods: o.bloods || (r() < 0.35 ? [{ day: between(5, 60), id: 'vitd', si: between(25, 110), unit: 'nmol/L' }, { day: 'same', id: 'ferritin', si: between(8, 140), unit: 'µg/L' }] : []),
      cycle: o.cycle || (sex === 'female' && age >= 13 && age <= 52 && r() < 0.5 ? { setup: {}, tracking: true } : null),
      illness: o.illness ?? (r() < 0.2 ? 1 : 0), dna: o.dna || null, off: o.off || [], plant: o.plant || null,
      lowEA: !!o.lowEA, lowMood: o.lowMood || null, moodDaily: !!o.moodDaily, ramadan: !!o.ramadan, rehab: o.rehab || null,
      travel: o.travel || null, shift: !!o.shift, outdoor: !!o.outdoor || (o.country === 'AE' && r() < 0.3), coachLock: o.coachLock || null,
      noData: !!o.noData, nudge: o.nudge || null, camera: !!o.camera || r() < 0.15, skin: o.skin || null, hair: o.hair || null,
      mind: !!o.mind || r() < 0.2, syncGaps: o.syncGaps || null, weighs: o.weighs ?? r() < 0.5, overeat: !!o.overeat, testSoonTsh: !!o.testSoonTsh,
      seed: seed * 1000 + i,
    };
    if (p.device === 'oldPhone') p.camera = false; // no ARKit: no 3D camera checks
    if (p.age >= 53 && p.cycle && !o.cycle) p.cycle = null;
    return p;
  });
}

/** The personas tests/sim100.test.mjs runs by default (the first 20 scenarios). */
export const SUBSET = SCENARIOS.slice(0, 20).map(s => s[0]);

/* ---- Domain training (tools/domaintrain/): 1,000+ profiles for the rule engines ----
 * Built on makePersonas (same seed, same sex/age/goal/level/weight/body-fat traits), with the extra fields the training
 * and nutrition engines read: height, programme goal, days and minutes, equipment, sore areas, diet (halal, vegetarian,
 * allergies), Ramadan and pregnancy. The first 100 are the sim100 personas themselves; the rest are seeded "general"
 * people. Every 8th profile is under 18 so the youth rules get real coverage. */
const PROG_GOALS = ['lose', 'recomp', 'muscle', 'powerbuild', 'strength', 'powerlifting', 'mass', 'physique', 'athlete', 'power', 'hyrox', 'hybrid', 'glutes', 'olympic', 'jump', 'core', 'home', 'homeDb', 'homeBand'];
const EQUIP_SETS = [[], [], [], ['dumbbells', 'bench'], ['none'], ['bands'], ['dumbbells', 'kettlebell', 'bands', 'pullup'], ['machines', 'cable', 'dumbbells', 'bench', 'cardio'], ['barbell', 'dumbbells', 'bench', 'pullup']];
const PAIN_AREAS = ['shoulder', 'knee', 'back', 'elbow', 'wrist', 'hip'];
const ALLERGIES = ['nuts', 'dairy', 'egg', 'gluten', 'fish', 'shellfish', 'soy'];
export function makeProfiles(n = 1000, seed = SEED) {
  const base = makePersonas(Math.max(100, n), seed), r = rng(seed + 7);
  const pick = xs => xs[Math.floor(r() * xs.length)], between = (a, b) => a + Math.floor(r() * (b - a + 1));
  return base.slice(0, n).map((p, i) => {
    const age = i >= 100 && i % 8 === 0 ? between(13, 17) : p.age;
    const heightCm = p.sex === 'male' ? between(158, 195) : between(147, 180);
    const experience = { beginner: r() < 0.6 ? 'new' : 'some', intermediate: 'some', advanced: 'lots' }[p.level];
    const progGoal = r() < 0.25 ? ({ lose: 'lose', muscle: 'muscle', athlete: 'athlete', longevity: 'core' }[p.goal] || pick(PROG_GOALS)) : pick(PROG_GOALS);
    const pain = r() < 0.25 ? [pick(PAIN_AREAS), ...(r() < 0.25 ? [pick(PAIN_AREAS)] : [])] : [];
    const veg = r() < 0.12, allergies = r() < 0.15 ? [pick(ALLERGIES), ...(r() < 0.2 ? [pick(ALLERGIES)] : [])] : [];
    return {
      ...p, age, heightCm, experience, progGoal, trainDays: Math.min(6, Math.max(2, p.trainDays + between(-1, 1))),
      minutes: pick([null, null, 30, 45, 60, 75, 90]), equip: pick(EQUIP_SETS), pain: [...new Set(pain)],
      dietGoal: pick([undefined, undefined, 'lose', 'maintain', 'gain']), job: pick(['desk', 'feet', 'physical', undefined]),
      dietStyle: pick(['balanced', 'protein', 'lowcarb', 'lowfat']), pace: pick([undefined, 'relaxed', 'steady', 'faster']),
      halal: r() < 0.92, veg, allergies: [...new Set(allergies)], ramadan: p.ramadan || r() < 0.08,
      pregnant: p.pregnant || (p.sex === 'female' && age >= 20 && age <= 42 && r() < 0.04),
      breastfeeding: p.sex === 'female' && age >= 20 && age <= 42 && r() < 0.03,
      weightKg: age < 18 ? Math.min(p.weightKg, between(40, 80)) : p.weightKg,
      unit: r() < 0.15 ? 'lb' : 'kg',
    };
  });
}
