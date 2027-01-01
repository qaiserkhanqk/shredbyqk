// Personalisation: how QK bends a program around one person. Pure functions, unit tested.
// Every rule here is plain logic that runs on the phone: no AI model, no server, the same answer every time.
import { isBeginner, isSpringy } from './train-guard.js'; // one beginner answer for sign-up and Profile (23 Dec 2026)
import { liftClass, e1rm, lightWeekDue } from './progression.js';
import { alternatives, isFastLift, drillMatch } from './refresh.js';
import { dayMinutes } from './warmup.js';
import { setupEquip } from './setups.js';
import { HARDER, HELD_REPS } from './reprange.js';
import { jointLoadHigh } from './whtr.js';
import { isOpener } from './corework.js';

const DAY = 864e5, WEEK = 7 * DAY;
const primary = (lib, id) => lib[id]?.muscles?.[0] || 'Other';
const isBig = (lib, id) => (liftClass(lib[id]) || '').startsWith('big');
const isRehab = it => /^Rehab/.test(it[4] || '');
const isSport = it => /^Sport · /.test(it[4] || ''); // sport-player extras (js/sportplay.js) are never the main lift
// Main lift: a heavy barbell lift, or the first real exercise of the day (rehab warm-ups and McGill's Big 3 don't count).
const isMain = (lib, items, i) => !isRehab(items[i]) && !isSport(items[i]) && (isBig(lib, items[i][0]) || i === items.findIndex(x => !isRehab(x) && !isSport(x) && !isOpener(x)));

// ---------- 1. Readiness: three taps before the session ----------
// Short wellness questions track training stress better than many objective markers
// (Saw et al. 2016, doi:10.1136/bjsports-2015-094758). QK uses them to lighten a bad day, never to push past the plan.
export const READY_Q = [
  { key: 'sleep', label: 'Sleep last night', opts: [['bad', 'Poor'], ['ok', 'OK'], ['good', 'Good']] },
  { key: 'sore', label: 'Muscle soreness', opts: [['very', 'Very sore'], ['some', 'A bit'], ['none', 'None']] },
  { key: 'energy', label: 'Energy today', opts: [['low', 'Low'], ['ok', 'OK'], ['high', 'High']] },
];
const PTS = { sleep: { bad: -2, ok: 0, good: 1 }, sore: { very: -2, some: -1, none: 1 }, energy: { low: -2, ok: 0, high: 1 } };
// Personal scoring (14 Dec 2026 5/5 work (training)): once a person has 10+ earlier three-tap answers, each answer is
// compared with their own usual one (how far from their average, in their own spread), because "a bit sore" is normal
// for some people and unusual for others (Saw et al. 2016: wellness answers are best read against the person's own
// baseline). Until then the fixed points above. A question left unanswered stays unknown: it is left out, never read as
// "OK" in the personal score. A safety floor stays: answers at the fixed "rough day" level still mean at least an easier day.
export const PERSONAL_MIN = 10;
const LEVELS = ['rest', 'easy', 'normal', 'ready'];
const fixedLevel = s => (s <= -4 ? 'rest' : s <= -2 ? 'easy' : s >= 2 ? 'ready' : 'normal');
/** How usual each answer is for this person: { n, mean: { sleep, sore, energy }, sd: {...} } or null under 10 answers. */
export function usualAnswers(history = []) {
  const keys = Object.keys(PTS), ok = (history || []).filter(h => h && keys.every(k => PTS[k][h[k]] != null)).slice(-28);
  if (ok.length < PERSONAL_MIN) return null;
  const mean = {}, sd = {};
  for (const k of keys) { const v = ok.map(h => PTS[k][h[k]]), m = v.reduce((a, b) => a + b, 0) / v.length; mean[k] = m; sd[k] = Math.max(0.75, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)); }
  return { n: ok.length, mean, sd };
}
/**
 * @param a { sleep, sore, energy } @param o { restHr, baseHr } optional camera heart-rate readings (bpm);
 *          history: earlier three-tap answers [{ sleep, sore, energy }] (oldest first) for the personal score
 * @returns { level: 'rest'|'easy'|'normal'|'ready', score, load (multiplier), setDelta (accessories), note, basis: 'fixed'|'personal', z? }
 */
export function readiness(a = {}, { restHr, baseHr, history = null } = {}) {
  let score = Object.keys(PTS).reduce((s, k) => s + (PTS[k][a[k]] ?? 0), 0);
  const hrHigh = restHr && baseHr && restHr - baseHr >= 7; // resting HR well above your usual
  if (hrHigh) score -= 1;
  const hr = hrHigh ? ` Your resting heart rate is ${restHr - baseHr} beats above your usual.` : '';
  let level = fixedLevel(score), basis = 'fixed', z = null;
  const U = history ? usualAnswers(history) : null, known = Object.keys(PTS).filter(k => PTS[k][a[k]] != null);
  if (U && known.length) {
    z = Math.round((known.reduce((s, k) => s + (PTS[k][a[k]] - U.mean[k]) / U.sd[k], 0) / known.length - (hrHigh ? 0.5 : 0)) * 100) / 100;
    const pl = z <= -1.5 ? 'rest' : z <= -0.75 ? 'easy' : z >= 0.75 ? 'ready' : 'normal';
    // Safety floor: a fixed rough day ('rest' or 'easy') is never read as normal or better; a fixed 'rest' that is usual
    // for this person becomes 'easy'. So the personal score can make a day lighter, or soften rest to easy, never more.
    // It also moves at most one level from the fixed one, so one unusual answer can't swing a day from normal to rest.
    const fi = LEVELS.indexOf(fixedLevel(score)), pi = Math.max(fi - 1, Math.min(fi + 1, LEVELS.indexOf(pl)));
    level = LEVELS[fi <= 1 ? Math.min(pi, 1) : pi];
    basis = 'personal';
  }
  const vs = basis === 'personal' ? ' (compared with your usual answers)' : '', base = { score, basis, ...(z != null ? { z } : {}) };
  if (level === 'rest') return { level, ...base, load: 0.9, setDelta: -1, note: `Rough day${vs}.${hr} The app made today lighter: 10% less weight and one set fewer on the extras. A recovery session is also an option.` };
  if (level === 'easy') return { level, ...base, load: 0.95, setDelta: -1, note: `Not your best day${vs}.${hr} QK took 5% off every lift and one set off the extras. Main lifts keep all their sets.` };
  if (level === 'ready') return { level, ...base, load: 1, setDelta: 0, note: 'You feel great. Weights as planned: if the last reps fly, the app adds weight next time.' };
  return { level, ...base, load: 1, setDelta: 0, note: 'Normal day. Weights as planned.' };
}
/** Today's items with the readiness adjustment: accessories lose sets (never below 2), main lifts keep theirs. */
export function readyItems(items, r, lib) {
  // A safety hold (illness, urgent bloods): rest means rest. Only rehab and mobility work stays (review 02B).
  if (r?.hold) return items.filter(it => { const L = lib?.[it[0]] || {}; return isRehab(it) || L.rehab || (L.category || L.type || L.kind) === 'stretch' || /stretch|mobility|breathing/i.test(L.name || ''); });
  if (!r?.setDelta) return items;
  // Fewer sets: extras only, never below 2. More sets: extras only, at most one more.
  return items.map((it, i) => (isMain(lib, items, i) || isRehab(it) || (r.setDelta < 0 && it[1] <= 2) ? it : [it[0], Math.max(2, it[1] + Math.max(-1, Math.min(1, r.setDelta))), ...it.slice(2)]));
}

// ---------- 2. My gym: only exercises the client can actually do ----------
export const EQUIP = [
  { key: 'barbell', label: 'Barbell and rack', match: ['Barbell', 'EZ bar', 'Plate'] },
  { key: 'dumbbells', label: 'Dumbbells', match: ['Dumbbells', 'Dumbbell'] },
  { key: 'machines', label: 'Machines', match: ['Machine'] },
  { key: 'cable', label: 'Cable station', match: ['Cable'] },
  { key: 'kettlebell', label: 'Kettlebells', match: ['Kettlebell', 'Kettlebells'] },
  { key: 'bands', label: 'Resistance bands', match: ['Band'] },
  { key: 'pullup', label: 'Pull-up bar and dip bars', match: ['Pull-up bar', 'Dip bars'] },
  { key: 'bench', label: 'Bench and box', match: ['Bench', 'Box', 'Step', 'Hyperextension bench'] },
  { key: 'cardio', label: 'Cardio machines and sled', match: ['Treadmill', 'SkiErg', 'Rower', 'Sled', 'Exercise bike'] },
];
const ALWAYS = ['Bodyweight', 'No equipment', 'None', 'Wall', 'Mat', 'Chair', 'Towel', 'Table', 'Ab wheel', 'Dowel', 'Foam roller', 'Ball', 'Exercise ball', 'Medicine ball', 'Sandbag', 'Slant board'];
// Filed under Bench or Step, but a table edge, a sofa or a stair does the job. Before 28 Dec 2026 a beginner at home had the
// raised-hands push-up swapped for a deficit push-up, which is harder, and the calf raise for a balance drill.
const HOUSEHOLD_OK = new Set(['inclinePushUp', 'singleCalf']);
const EASY_CARDIO = ['walk', 'bikeEasy', 'yRowingStationary']; // what an easy day is built from (js/weeks.js, js/programs.js)
/** Can this exercise be done with this equipment? `have` = EQUIP keys; empty/undefined = a full gym. */
export function canDo(lib, id, have) {
  if (!have || !have.length) return true; // nothing ticked = a full gym ('none' = bodyweight only)
  // Rings and suspension straps are listed as bodyweight but need something to hang from.
  if (/suspension|\bring\b/i.test(lib[id]?.name || '')) return have.includes('pullup');
  if (HOUSEHOLD_OK.has(id)) return true;
  const eq = lib[id]?.equipment; if (!eq || ALWAYS.includes(eq)) return true;
  return EQUIP.some(e => have.includes(e.key) && e.match.includes(eq));
}

// ---------- 3. Pain: work around it, add a little rehab ----------
// Not a diagnosis. Rules keep loaded movements away from the sore area and add gentle exercises a physio
// would commonly start with. Sharp pain, swelling, numbness or pain past two weeks: see a professional.
// Impact and sprint moves that have no `kind` of their own (the library files them under gym, cardio or hyrox).
const IMPACT_IDS = ['yRopeJumping', 'yJoggingTreadmill', 'yRunningTreadmill', 'yTrailRunningWalking', 'burpee', 'jumpingJacks', 'hyroxBurpeeBJ', 'hyroxRun', 'flySprint', 'accelSprint', 'decelDrill', 'heelFlicks', 'yProwlerSprint', 'yKneelingJumpSquat', 'jumpShrug',
  'cutDrill', 'lateralShuffle', 'ghosting', 'sprawl']; // 28 Dec 2026: a sore knee was offered a cutting drill in place of a front squat
// Lifts caught in a deep or split squat (28 Dec 2026): with a sore knee the power versions, caught high, stand in [J].
const DEEP_CATCH = ['ySnatch', 'yHangSnatch', 'yHangSnatchBelowKnees', 'ySnatchFromBlocks', 'yClean', 'yHangClean', 'yHangCleanBelowTheKnees', 'yCleanFromBlocks', 'yCleanAndJerk', 'ySplitJerk', 'ySplitClean', 'ySplitSnatch', 'ySnatchBalance', 'yHeavingSnatchBalance', 'yJerkBalance'];
// 28 Dec 2026 (outside review): a sore shoulder or neck had its push press swapped for a clean and jerk, and a sore back or
// wrist kept full cleans and snatches. Lists [J], for the physio to check with the rest.
const OVERHEAD = ['ySnatch', 'yHangSnatch', 'yHangSnatchBelowKnees', 'ySnatchFromBlocks', 'yPowerSnatch', 'yPowerSnatchFromBlocks', 'yMuscleSnatch', 'ySplitSnatch', 'ySnatchBalance', 'yHeavingSnatchBalance', 'yCleanAndJerk', 'ySplitJerk', 'yPowerJerk', 'yJerkBalance', 'yPushPress', 'yPushPressBehindTheNeck', 'yOverheadSquat', 'dbSnatch', 'dbPushPress'];
const RACKED = ['yClean', 'yPowerClean', 'yHangPowerClean', 'yHangClean', 'yHangCleanBelowTheKnees', 'yCleanFromBlocks', 'yPowerCleanFromBlocks', 'ySplitClean', 'yRackDelivery', 'yFrankensteinSquat', 'dbHangPowerClean'];
const DIPS = ['chestDip', 'benchDip', 'chairDip', 'xTricepsDip', 'xRingDip', 'xWeightedBenchDip'];
const SPRINT_IDS = ['flySprint', 'accelSprint', 'decelDrill', 'runSprints', 'run_hillSprints', 'condRSA', 'turn505', 'courtBursts', 'yProwlerSprint'];
export const PAIN = {
  shoulder: { label: 'Shoulder', avoidPattern: ['press', 'dip'], avoidIds: [...OVERHEAD, ...RACKED, 'uprightRow', 'arnoldPress', 'frontRaise', 'yPushPressBehindTheNeck', 'yOverheadSquat', 'xOneArmOverheadKettlebellSquat', 'pikePushUp', 'dbPushPress', 'elevatedPikePushUp', 'pseudoPlanchePushUp'], rehab: ['bandER', 'bandPullApart'], alt: ['isoER', 'wallSlide', 'scapSetting'] },
  // 23 Dec 2026 (audit 02, fix 4): a sore knee also changes squats, the leg press and running, not only lunges [J].
  knee: { label: 'Knee', avoidPattern: ['lunge', 'squat', 'kneeExt'], avoidKinds: ['plyo', 'run'], avoidIds: ['legExtension', 'jumpSquat', 'xZercherSquat', 'shrimpSquat', 'assistedPistol', 'cossack', 'lateralLunge', 'stepUpBalance', 'wallSit', ...DEEP_CATCH, ...IMPACT_IDS], prefer: ['hipThrust', 'gluteBridge', 'rdl', 'seatedLegCurl', 'lyingLegCurl', 'singleLegBridge'], rehab: ['spanishSquat', 'terminalKneeExt'], alt: ['straightLegRaise', 'quadSet'] },
  back: { label: 'Lower back', avoidPattern: [], avoidKinds: ['olympic'], avoidIds: ['xBandGoodMorning', 'deadlift', 'yCleanDeadlift', 'ySnatchDeadlift', 'yRomanianDeadliftFromDeficit', 'yWideStanceStiffLegs', 'xStiffLegGoodMorning', /* 28 Dec 2026: the same pulls under other names */ 'goodMorning', 'bentRow', 'xBarbellRearDeltRow', 'xLandmineRow', 'yCleanPull', 'backExt', 'dbSnatch', 'dbHangPowerClean'], prefer: ['hipThrust', 'gluteBridge', 'lyingLegCurl', 'singleLegBridge'], rehab: ['mcgillCurlUp', 'birdDog'] },
  elbow: { label: 'Elbow', avoidPattern: ['triExt'], avoidIds: ['closeGrip', 'chinUp', ...DIPS, 'xSmithMachineCloseGripBenchPress', 'bandPushdown'], rehab: ['eccWristExt', 'isoWristExt'], alt: ['elbowWristHandAROM', 'wallPushWristExt'] },
  wrist: { label: 'Wrist', avoidPattern: ['pushUp'], avoidIds: [...OVERHEAD, ...RACKED, ...DIPS, 'bearCrawl', 'frontSquat', 'wristCurl', 'xBarbellFloorPress', 'pikePushUp', 'archerPushUp', 'pseudoPlanchePushUp', 'elevatedPikePushUp'], rehab: ['isoWristFlex', 'gripSqueeze'], alt: ['wristAROM', 'towelBehindBack'] },
  // Seven more areas (23 Dec 2026, audit 02 fix 4). Every list is [J], conservative, built only from the app's own
  // library, and listed for the physio in docs/clinical-review/training-rehab.md. Not a diagnosis.
  ankle: { label: 'Ankle or foot', avoidPattern: ['calf'], avoidKinds: ['plyo', 'run'], avoidIds: [...IMPACT_IDS], rehab: ['ankleAlphabet', 'singleLegBalance'], alt: ['calfStretch', 'bandedEversion'] },
  shin: { label: 'Shin', avoidPattern: [], avoidKinds: ['plyo', 'run'], avoidIds: [...IMPACT_IDS, 'tibRaise'], rehab: ['calfStretch', 'isoCalf'], alt: ['ankleAlphabet'] },
  calf: { label: 'Calf', avoidPattern: ['calf'], avoidKinds: ['plyo', 'run'], avoidIds: [...IMPACT_IDS], rehab: ['isoCalf', 'calfStretch'], alt: ['ankleAlphabet'] },
  hamstring: { label: 'Hamstring', avoidPattern: ['rdl', 'kneeFlex'], avoidKinds: [], avoidIds: ['nordic', 'slidingLegCurl', 'kbSwing', 'deadlift', 'heelFlicks', ...SPRINT_IDS], prefer: ['hipThrust', 'gluteBridge', 'xBarbellGluteBridge'], rehab: ['hamIso', 'bridgeLongLever'], alt: ['gluteBridgeHold'] },
  groin: { label: 'Groin', avoidPattern: ['lunge'], avoidKinds: [], avoidIds: ['copenhagen', 'cossack', 'lateralLunge', 'sideLyingAdduction', 'xWideStanceBarbellSquat', 'xPliDumbbellSquat', 'skaterBounds', 'yLateralBound', ...SPRINT_IDS], rehab: ['adductorSqueeze', 'clamshell'], alt: ['gluteBridgeHold'] },
  neck: { label: 'Neck or upper back', avoidPattern: ['press'], avoidKinds: [], avoidIds: [...OVERHEAD, ...RACKED, 'shrug', 'uprightRow', 'yPushPressBehindTheNeck', 'yCleanShrug', 'ySnatchShrug', 'jumpShrug', 'pilNeckPull', 'situp', 'yOverheadSquat', 'pikePushUp', 'elevatedPikePushUp'], rehab: ['chinTuck', 'neckRotAROM'], alt: ['neckSideBendAROM', 'scapSetting'] },
  hip: { label: 'Hip', avoidPattern: ['lunge'], avoidIds: [...SPRINT_IDS, 'lateralShuffle', 'cutDrill', 'ghosting', 'cossack', 'lateralLunge', 'xWideStanceBarbellSquat', 'xPliDumbbellSquat', 'bulgarian', 'shrimpSquat', 'assistedPistol'], rehab: ['clamshell', 'sideLyingAbd'], alt: ['birdDog'] },
};
// When the usual kind of training can't be done at all (Olympic lifts with no barbell or dumbbells, HYROX stations
// with no sled or ski machine), the nearest kind that trains the same qualities [J] (domain training, 10 Dec 2026).
// 28 Dec 2026: then a plain gym lift, so a sore knee (which rules out jumps too) no longer leaves one exercise in the day.
// What stands in when a safety rule (a condition, pregnancy, a birth, age, rehab) takes a move out (30 Dec 2026) [J]. The nearest
// match kept the kind of work and not the effort: an easy run after a birth became 4 × 4 min hard intervals, a burpee at 70
// became mountain climbers. Conditioning becomes one easy walk or bike ride; a few moves name a calmer stand-in; and none of
// the hard moves in HARD_STANDIN is ever brought in.
const CALM_CARDIO = x => ['run', 'cardio'].includes(x?.kind) || ['hyroxRun', 'hyroxBurpeeBJ', 'burpee', 'sprawl', 'flySprint', 'decelDrill', 'accelSprint'].includes(x?.id);
const CALMER = { jumpSquat: ['xBodyweightSquat', 'gobletSquat'], hangingRaise: ['deadBug', 'plank'], abWheel: ['deadBug', 'plank'], mountainClimber: ['deadBug', 'plank'],
  thruster: ['xBodyweightSquat'], hyroxWallBalls: ['xBodyweightSquat'] }; // wall balls had become a barbell back squat, 4 × 20 (independent check, 30 Dec 2026)
const LIGHT_ONLY = ['thruster', 'hyroxWallBalls'];
const HARD_STANDIN = x => ['run', 'cardio', 'hyrox', 'plyo', 'olympic'].includes(x?.kind) || /archer|planche|pistol|shrimp|cossack|copenhagen|nordic|thruster|mountain climber|bear crawl|leg raise|flutter|deficit|handstand|mid-thigh pull|easy cardio/i.test(x?.name || '');
const NEAR_KIND = { olympic: ['plyo', 'gym'], hyrox: ['cardio', 'plyo', 'gym'], cardio: ['run'], run: ['cardio'] };
// A sore leg or back is never handed a jump, sprint or cut in place of what hurt it (30 Dec 2026) [J].
const LEGS_BACK = ['knee', 'ankle', 'shin', 'calf', 'hamstring', 'groin', 'hip', 'back'];
// Metres only for a move that travels; anything else gets reps or seconds (a sore back got "Leg Extension 20m").
const TRAVELS = x => ['run', 'cardio'].includes(x?.kind) || /carry|sled|\brower\b|\browing\b|\bski|lunge|shuffle|sprint|burpee|acceleration start|bound|walk/i.test(x?.name || '');
const doseFor = (reps, x) => (/\d\s*m\b/.test(String(reps ?? '')) && !TRAVELS(x) ? (x.hold ? '30s' : isSpringy(x) ? '5' : '8-12') : null);
export function hurts(lib, id, areas = []) {
  const x = lib[id]; if (!x) return false;
  return areas.some(a => { const r = PAIN[a]; return r && (r.avoidIds.includes(id) || r.avoidPattern.includes(x.pattern) || (r.avoidKinds || []).includes(x.kind)); });
}

/** Not to be offered by hand either: what hurts, and any jump, sprint or cut for a sore leg or back (a sore back was offered
 *  burpees and jumping jacks in the Swap list, 30 Dec 2026) [J]. */
export const notForSwap = (lib, id, areas = []) => hurts(lib, id, areas) || (areas.some(a => LEGS_BACK.includes(a)) && (['plyo', 'run'].includes(lib[id]?.kind) || IMPACT_IDS.includes(id) || SPRINT_IDS.includes(id) || isSpringy(lib[id]) || /\b(jump|hop|bound)/i.test(lib[id]?.name || '')));

/**
 * A program day made personal: exercises the client can't do (equipment), shouldn't do (pain) or keeps
 * skipping are swapped for the closest alternative; pain areas get two rehab moves first.
 * @returns { items, swaps: [{ from, to, why }] }
 */
/** Exercises that are running (said once in chat: "I hate running", js/hear.js). Used to swap them for other cardio. */
export const runIds = lib => Object.keys(lib || {}).filter(id => lib[id]?.kind === 'run' || /^run[A-Z]|^run_|Jogging|Running|hyroxRun/.test(id));
/** The avoid list with "running" expanded to its exercises, unless the person chose a running or sport plan. */
export function expandAvoid(avoid = [], lib, { runningPlan = false } = {}) {
  const out = avoid.filter(x => x !== 'running');
  if (avoid.includes('running') && !runningPlan) out.push(...runIds(lib));
  return [...new Set(out)];
}
export function personalDay(items, lib, { have, pain = [], avoid = [], impact = [], must = [], covered = [] } = {}) {
  // covered: areas with a rehab programme running (31 Dec 2026). The programme's own session is done first and holds this
  // phase's exercises, so nothing from the general list is added on top: day one of an ACL programme used to get a Spanish
  // squat hold, a tendon-pain exercise, in the gym workout. Only takes exercises out.
  // must: what a declared condition leaves out (26 Dec 2026, audit M01). Like a sore area it is swapped or dropped, never
  // kept because nothing else fits: before this a run stayed in the day when no other exercise matched the kit.
  const swaps = [], used = new Set(items.map(it => it[0]));
  // impact: high-impact moves to swap out for clients whose joints carry more load (js/heavier.js); treated like a sore area.
  const ok = id => canDo(lib, id, have) && !hurts(lib, id, pain) && !avoid.includes(id) && !impact.includes(id) && !must.includes(id);
  const out = items.map(it => {
    if (ok(it[0])) return it;
    const why = !canDo(lib, it[0], have) ? 'equipment' : hurts(lib, it[0], pain) ? 'pain' : impact.includes(it[0]) ? 'impact' : must.includes(it[0]) ? 'condition' : 'skipped';
    const safety = must.includes(it[0]);
    if (safety && CALM_CARDIO(lib[it[0]])) {
      const easy = ['walk', 'bikeEasy'].find(id => lib[id] && !used.has(id) && ok(id)) || null, min = +(/^(\d+)\s*min$/.exec(String(it[2]).trim()) || [])[1] || 10;
      swaps.push({ from: it[0], to: easy, why }); if (easy) used.add(easy);
      return easy && [easy, 1, `${Math.min(min, 20)} min`, 0];
    }
    // Easy cardio stays easy (29 Dec 2026): with no bike this used to become 30 minutes of sprints, or of bear crawls for a
    // sore knee. It becomes a walk, or the bike when walking is out; if neither suits them, it is left out.
    if (EASY_CARDIO.includes(it[0]) && /^\d+\s*min$/.test(String(it[2]).trim())) {
      const easy = ['walk', 'bikeEasy'].find(id => lib[id] && !used.has(id) && ok(id)) || null;
      swaps.push({ from: it[0], to: easy, why }); if (easy) used.add(easy);
      return easy && [easy, ...it.slice(1)];
    }
    const exclude = [...used];
    // A sore area can name what it would rather use (PAIN[area].prefer, [J]): hip-led work for a sore knee, not
    // another knee-led move that happens to share a muscle (23 Dec 2026).
    // Not a third exercise for the same main muscle in one day: a glute day with a sore knee would otherwise pile every
    // swap onto the glutes (domain training found 31 sets a week). The next preferred move is taken instead.
    const mainOf = id => (lib[id]?.muscles || [])[0], sameMain = id => [...used].filter(u => u !== it[0] && lib[u] && ok(u) && mainOf(u) === mainOf(id)).length;
    let to = why === 'pain' && ['gym', 'olympic'].includes(lib[it[0]].kind || 'gym') ? pain.filter(a => hurts(lib, it[0], [a])).flatMap(a => PAIN[a]?.prefer || []).find(id => lib[id] && !used.has(id) && ok(id) && sameMain(id) < 2) : null;
    // A pull or a squat is never swapped for a clean or snatch: its reps and weight would not suit a fast lift (28 Dec 2026).
    const soreLow = pain.some(a => LEGS_BACK.includes(a) && (why !== 'pain' || hurts(lib, it[0], [a]))); // whatever the reason for the swap
    const suits = id => !(soreLow && isSpringy(lib[id])) && (isFastLift(it[0]) || !isFastLift(id)) && drillMatch(it[0], id) && !(safety && HARD_STANDIN(lib[id])) && !(safety && LIGHT_ONLY.includes(it[0]) && !ALWAYS.includes(lib[id]?.equipment || 'None'));
    if (safety) to ||= (CALMER[it[0]] || []).find(id => lib[id] && !used.has(id) && ok(id));
    to ||= alternatives(it[0], lib, { avoid, exclude, n: 20 }).find(id => ok(id) && suits(id));
    if (!to) {
      // Wider search: same kind of training and main muscle; then same kind and any shared muscle; then the nearest
      // kind (NEAR_KIND) with the same main muscle, then any shared muscle. Domain training (10 Dec 2026) found 67
      // programme exercises with nothing for a home set-up (e.g. curls with only bands, Olympic lifts with no barbell).
      const me = lib[it[0]], kind = me.kind || 'gym', mus = new Set(me.muscles || []), pool = Object.values(lib).filter(x => !x.rehab && x.id !== it[0] && !used.has(x.id) && ok(x.id) && suits(x.id));
      const near = NEAR_KIND[kind] || []; // a sore area: a steady gym lift before a jump
      for (const k of [kind, ...(why === 'pain' && near.includes('gym') ? ['gym', ...near.filter(x => x !== 'gym')] : near)]) {
        const same = pool.filter(x => (x.kind || 'gym') === k);
        // For an Olympic lift the gym stand-in is one with a weight, and not a third exercise for that muscle.
        if (kind === 'olympic' && k === 'gym') { to = same.find(x => liftClass(x) && x.muscles?.[0] === me.muscles?.[0] && sameMain(x.id) < 2)?.id || same.find(x => liftClass(x) && (x.muscles || []).some(m => mus.has(m)) && sameMain(x.id) < 2)?.id; if (to) break; continue; }
        to = same.find(x => x.muscles?.[0] === me.muscles?.[0])?.id || same.find(x => (x.muscles || []).some(m => mus.has(m) && m !== 'Full body'))?.id;
        if (to) break;
      }
    }
    // Nothing suitable: an exercise they can't do or that loads a sore spot is left out (and listed);
    // one they merely skipped stays, and they can still swap it by hand.
    if (!to) { if (why === 'skipped') return it; swaps.push({ from: it[0], to: null, why }); return null; }
    swaps.push({ from: it[0], to, why }); used.add(to);
    // A heavy barbell slot (3–5 reps) swapped for dumbbells, a machine or a kettlebell keeps the effort, not the rep
    // number: those can't be loaded that heavy or in small enough steps, so 6–10 reps [J] (domain training, 10 Dec
    // 2026: 310 swaps had kept 3–5 reps, e.g. a 3-rep goblet squat). Similar growth across 6–30 reps when sets are hard
    // (Schoenfeld 2017, doi:10.1519/JSC.0000000000002200).
    const fit = doseFor(it[2], lib[to]); if (fit) return [to, Math.min(it[1], 3), fit, Math.max(it[3] || 0, 60)];
    const lo = +(/^(\d+)(?:-\d+)?$/.exec(String(it[2] ?? '').trim()) || [])[1];
    if (why === 'pain' && isFastLift(it[0]) && lib[to].kind === 'olympic' && !isFastLift(to)) return [to, Math.min(it[1], 4), ...it.slice(2, 4)]; // six quick singles are not six pulls
    // A hold is counted in seconds. A sore area never gets the old lift's heavy reps on a new exercise (28 Dec 2026).
    if (lib[to].hold && lo) return [to, it[1], '30s', ...it.slice(3, 4)];
    if (lo && lo < 8 && why === 'pain' && lib[it[0]].kind !== 'olympic' && isBig(lib, it[0])) return [to, Math.min(it[1], 3), '8-10', Math.min(it[3], 120)] /* lighter, so a shorter rest */;
    if (lo && lo < 6 && lib[it[0]].kind === 'olympic' && !lib[to].kind) return [to, Math.min(it[1], 3) /* five or six fast sets are not five or six hard ones */, '6-10', ...it.slice(3, 4)]; // the clean's cue does not fit its stand-in
    if (lo && lo < 6 && isBig(lib, it[0]) && !isBig(lib, to) && liftClass(lib[to]) && !lib[to].kind) return [to, it[1], '6-10', ...it.slice(3)];
    return [to, ...it.slice(1)];
  });
  // Two gentle moves per sore area, from the ones this set-up allows (a band move needs a band; domain training found
  // 521 band moves given to people with no band). Falls back to the area's no-equipment moves. Never one a declared
  // condition leaves out: a sore area used to bring bridges and curl-ups into a pregnancy (29 Dec 2026).
  const rehab = [...new Set(pain.filter(a => !covered.includes(a)).flatMap(a => [...(PAIN[a]?.rehab || []), ...(PAIN[a]?.alt || [])].filter(id => lib[id] && !used.has(id) && canDo(lib, id, have) && !must.includes(id)).slice(0, 2)))].map(id => [id, 2, lib[id].hold || /iso|Iso/.test(id) ? '30s' : '12', 45, 'Rehab: easy, pain-free range']);
  return { items: [...rehab, ...out.filter(Boolean)], swaps };
}

// ---------- 4. Likes and skips ----------
/** Exercises skipped twice in four weeks drop out of future months. */
export function skipDrops(skips = {}, { now = Date.now() } = {}) {
  return Object.entries(skips).filter(([, ts]) => ts.filter(t => now - t < 4 * WEEK).length >= 2).map(([id]) => id);
}
/** Favourites: exercises done on 4+ days in the last 8 weeks with every set completed. Kept in new months. */
export function favourites(sessions = [], { now = Date.now() } = {}) {
  const days = {};
  for (const s of sessions) if (!s.demo && now - s.at < 8 * WEEK && (s.reps > 0 || s.secs)) (days[s.ex] ||= new Set()).add(new Date(s.at).toDateString());
  return Object.entries(days).filter(([, d]) => d.size >= 4).map(([id]) => id);
}

// ---------- 5. Where to start: age and experience ----------
/** New lifters and those 50+ start month 1 with one set fewer on the extras, and get a light week every 5 weeks. */
// New to training, 50 or older, or joints carrying more load (unless they switched the gentler start off): month one
// starts with fewer sets. 23 Dec 2026: "more load" is a waist of 0.6 of height or more when a waist is on file [J];
// with none, the old weight-for-height line (30) as a silent fallback (js/whtr.js jointLoadHigh).
export const cautious = (p = {}) => isBeginner(p) || (p.age || 0) >= 50 || (jointLoadHigh(p) && p.lowImpact !== false);
export const lightEvery = (p = {}) => ((p.age || 0) >= 50 ? 5 : 7);
export function startItems(items, lib, profile, block = 1) {
  if (block > 1 || !cautious(profile)) return items;
  const cut = items.map((it, i) => (isMain(lib, items, i) || it[1] <= 2 ? it : [it[0], it[1] - 1, ...it.slice(2)]));
  // The hardest bodyweight versions (archer, pseudo-planche, shrimp, pistol...) start as their easier version in month
  // one: the library's `easier` (js/bodybuild.js), unless that one is already in the day.
  const ids = new Set(cut.map(it => it[0]));
  return cut.map(it => { const e = lib[it[0]]?.easier; if (!e || !lib[e] || ids.has(e)) return it; ids.add(e); return [e, ...it.slice(1)]; });
}

// ---------- 6. Weak points: from the client's own numbers and form ----------
const FAULT_FIX = {
  sq_shift: { muscle: 'Quads', pick: ['bulgarian', 'xDumbbellSplitSquat', 'stepDown'], why: 'You shift to one side in the squat. Single-leg work evens the legs out.' },
  lu_torso: { muscle: 'Core', pick: ['deadBug', 'plank', 'birdDog'], why: 'Your torso tips forward in lunges. Extra core work helps you stay tall.' },
  pl_sag: { muscle: 'Core', pick: ['deadBug', 'abWheel', 'birdDog'], why: 'Your hips sag in the plank. More core work helps you hold a straight line.' },
  pu_sag: { muscle: 'Core', pick: ['plank', 'deadBug', 'birdDog'], why: 'Your hips sag in push-ups. More core work helps you hold a straight line.' },
};
/**
 * Up to two weak points, each with one exercise to add:
 *  - a form fault seen in 3+ sets in the last 4 weeks (with a known fix);
 *  - a lift whose estimated 1RM hasn't moved in 6 weeks while the others went up 3%+.
 * @returns [{ id (exercise to add), muscle, why }]
 */
/** True when at least three lifts have a number in both halves of the six-week window weakPoints() compares. Without it
 *  "none found" would be reassurance from missing data (user test, 30 Dec 2026). */
export function weakBasis(sessions = [], { now = Date.now() } = {}) {
  const seen = {};
  for (const s of sessions) if (!s.demo && s.kg && now - s.at <= 6 * WEEK && e1rm(s.kg, s.reps)) (seen[s.ex] ||= {})[now - s.at < 3 * WEEK ? 'late' : 'early'] = true;
  return Object.values(seen).filter(x => x.early && x.late).length >= 3;
}
export function weakPoints(sessions = [], lib, { now = Date.now(), plan = [], have, pain = [], avoid = [] } = {}) {
  const inPlan = new Set(plan.flatMap(d => d.items.map(it => it[0]))), out = [];
  const usable = id => lib[id] && !inPlan.has(id) && canDo(lib, id, have) && !hurts(lib, id, pain) && !avoid.includes(id) && !out.some(o => o.id === id);
  const recent = sessions.filter(s => !s.demo && now - s.at < 4 * WEEK);
  const tally = {};
  for (const s of recent) for (const [f, n] of Object.entries(s.faults || {})) if (n > 0) tally[f] = (tally[f] || 0) + 1;
  for (const [f, n] of Object.entries(tally).sort((a, b) => b[1] - a[1])) {
    const fix = FAULT_FIX[f]; if (!fix || n < 3) continue;
    const id = fix.pick.find(usable); if (id) out.push({ id, muscle: fix.muscle, why: fix.why });
    if (out.length >= 2) return out;
  }
  // Strength: best e1RM in the first vs the last three weeks of a six-week window.
  const gains = {};
  for (const s of sessions) {
    if (s.demo || !s.kg || now - s.at > 6 * WEEK) continue;
    const v = e1rm(s.kg, s.reps); if (!v) continue;
    const g = (gains[s.ex] ||= { early: 0, late: 0 }), late = now - s.at < 3 * WEEK;
    if (late) g.late = Math.max(g.late, v); else g.early = Math.max(g.early, v);
  }
  const ch = Object.entries(gains).filter(([, g]) => g.early && g.late).map(([id, g]) => ({ id, pct: (g.late - g.early) / g.early * 100 }));
  if (ch.length >= 3) {
    for (const lag of ch.filter(c => c.pct <= 0)) {
      const others = ch.filter(c => c.id !== lag.id).map(c => c.pct).sort((a, b) => a - b), med = others[Math.floor(others.length / 2)];
      if (med < 3) continue;
      const m = primary(lib, lag.id);
      const pick = Object.values(lib).filter(x => !x.rehab && (x.kind || 'gym') === 'gym' && x.muscles?.[0] === m && ['mid', 'small'].includes(liftClass(x))).map(x => x.id).sort().find(usable);
      if (pick) out.push({ id: pick, muscle: m, why: `${lib[lag.id].name} hasn't gone up in 6 weeks while your other lifts did. Extra ${m.toLowerCase()} work to catch it up.` });
      if (out.length >= 2) break;
    }
  }
  return out;
}
// Easy cardio, walks, runs and conditioning keep their own job: 30 minutes of cycling is "one set", so the extras all
// landed there and an easy 36 minutes became 86 (3-month run in the app, 31 Dec 2026).
const NOT_LIFTING = new Set(['aerobic', 'walk', 'run', 'cardio', 'conditioning', 'rest']);
/** Add weak-point exercises (3 × 8-12) to the lifting sessions with the fewest sets. */
export function addWeak(plan, weak) {
  const out = plan.map(d => ({ ...d, items: d.items.map(it => it.slice()) }));
  const lifting = out.filter(d => !NOT_LIFTING.has(d.kind)); if (!lifting.length) return out;
  for (const w of weak) {
    const day = lifting.reduce((a, d) => (d.items.reduce((s, it) => s + it[1], 0) < a.items.reduce((s, it) => s + it[1], 0) ? d : a));
    day.items.push([w.id, 3, '8-12', 75, `Weak point: ${w.muscle.toLowerCase()}`]);
  }
  return out;
}

// ---------- 7. Missed sessions ----------
const mon = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
/**
 * Behind this week? Planned sessions = `perWeek`; done = log entries this week (merged ones count twice);
 * training days left = planned weekdays from today on (today included if not trained yet).
 * @returns null or { behind, missedDays: [weekday], left }
 */
export function behind(log = [], { perWeek, weekdays = [], now = Date.now(), since = 0 } = {}) {
  if (!perWeek || !weekdays.length) return null;
  const start = mon(now), today = new Date(now).getDay(), ord = d => (d + 6) % 7;
  // Only planned days on or after the program start (or the last days change) can be missed.
  const sinceDay = new Date(since); sinceDay.setHours(0, 0, 0, 0);
  weekdays = weekdays.filter(d => start + ord(d) * DAY >= sinceDay.getTime());
  if (!weekdays.length) return null;
  const week = log.filter(l => l.at >= start && l.at <= now);
  const done = week.reduce((a, l) => a + (l.merged != null ? 2 : 1), 0);
  const doneToday = week.some(l => new Date(l.at).toDateString() === new Date(now).toDateString());
  const left = weekdays.filter(d => ord(d) > ord(today) || (d === today && !doneToday)).length;
  const missedDays = weekdays.filter(d => ord(d) < ord(today) && !week.some(l => new Date(l.at).getDay() === d));
  const need = Math.min(perWeek, weekdays.length) - done;
  return need > left && left > 0 && missedDays.length ? { behind: need - left, missedDays, left } : null;
}
/**
 * Today's session plus the main lifts of the next one, so a missed day isn't lost.
 * Extra lifts come in one set lighter (never below 2); the session stays under `maxMinutes`.
 * @returns { items, added: [id] }
 */
export function rescue(today, next, lib, { maxMinutes = 80 } = {}) {
  const have = new Set(today.map(it => it[0])), items = today.map(it => it.slice()), added = [];
  const warm = its => its.reduce((a, it) => a + (isBig(lib, it[0]) ? 3 : 0), 0);
  for (let i = 0; i < next.length; i++) {
    const it = next[i];
    if (isRehab(it) || !isMain(lib, next, i) || have.has(it[0])) continue;
    const cand = [it[0], Math.max(2, it[1] - 1), ...it.slice(2, 5)];
    // Insert after today's rehab warm-ups and main lifts, before its accessories.
    const at = items.findIndex((x, k) => !isRehab(x) && !isOpener(x) && !isMain(lib, items, k));
    const tryItems = at < 0 ? [...items, cand] : [...items.slice(0, at), cand, ...items.slice(at)];
    if (dayMinutes(tryItems, warm(tryItems)) > maxMinutes) continue;
    items.splice(0, items.length, ...tryItems); added.push(it[0]); have.add(it[0]);
  }
  // Still too long? Trim today's accessories a set at a time (never below 2).
  for (let k = items.length - 1; dayMinutes(items, warm(items)) > maxMinutes && k >= 0; k--) {
    if (!isMain(lib, items, k) && items[k][1] > 2) { items[k] = [items[k][0], items[k][1] - 1, ...items[k].slice(2)]; k++; }
  }
  return { items, added };
}

// ---------- 8. Time per day ----------
/** Minutes allowed today: a one-off cap first, else the client's budget for this weekday. The budget is either
 *  { weekday: minutes } (Training → time per day) or one number for every day: 19 Dec 2026 (journey brief §1,
 *  check 03) an accepted "about 30 minutes" weekly change (js/barrier.js commit) is stored as one number, and this
 *  read it as a weekday map, so the accepted cap never reached the workout. */
export const minutesFor = (budget = {}, cap = null, now = Date.now()) => cap || (typeof budget === 'number' ? (budget > 0 ? budget : null) : budget?.[new Date(now).getDay()]) || null;

// ---------- 9. Coming back after a break ----------
// Maximal strength holds up fairly well over a few weeks off (lockdown studies: Washif et al. 2026,
// doi:10.5114/biolsport.2026.153307), but jumping straight back to old weights invites soreness and strain.
// QK starts lighter and ramps back over a few sessions (practical rule, not a research finding).
const memo1 = (f, max = 4096) => { const m = new Map(); return x => { if (typeof x !== 'number' && typeof x !== 'string') return f(x); let v = m.get(x); if (v === undefined) { if (m.size >= max) m.clear(); v = f(x); m.set(x, v); } return v; }; }; // 14 Dec 2026: small cache for hot date helpers (same answers, much faster; profiled in tools/study3y)
const dayStart = memo1(t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); });
/** @returns null or { gapDays, session, of, load, setDelta, note } */
export function welcomeBack(sessions = [], { now = Date.now() } = {}) {
  const days = [...new Set(sessions.filter(s => !s.demo && s.at <= now).map(s => dayStart(s.at)))].sort((a, b) => a - b);
  if (!days.length) return null;
  const today = dayStart(now), last = days[days.length - 1];
  let gap, after;
  if (today - last >= 14 * DAY) { gap = Math.round((today - last) / DAY); after = 0; }
  else {
    let i = days.length - 1; while (i > 0 && days[i] - days[i - 1] < 14 * DAY) i--;
    if (i === 0) return null;
    gap = Math.round((days[i] - days[i - 1]) / DAY); after = days.filter(d => d >= days[i] && d < today).length;
  }
  const of = gap >= 56 ? 4 : gap >= 28 ? 3 : 2, start = gap >= 56 ? 0.75 : gap >= 28 ? 0.85 : 0.9;
  if (after >= of) return null;
  const load = Math.round((start + (1 - start) * after / of) * 100) / 100, weeks = Math.round(gap / 7);
  return { gapDays: gap, session: after + 1, of, load, setDelta: gap >= 28 ? -1 : 0,
    note: `Welcome back! About ${weeks} week${weeks === 1 ? '' : 's'} off, so session ${after + 1} of ${of} back is at ${Math.round(load * 100)}% of your old weights${gap >= 28 ? ' with one set fewer on the extras' : ''}. QK ramps you back up from here.` };
}
/**
 * Back after a break? Used for one thing: no heavier weight is offered during a workout until it ends.
 * [J] QK, 29 Dec 2026: "more than 10 days not at first, but less than 5 days should be offered". 5 to 10 days: offered, as
 * before. It ends with the ramp above (2 to 4 training days); 11 to 13 days off, where the ramp has not started, take its
 * shortest, 2. "Returning" at sign-up shows no gap here, so it counts as the ramp's longest, from their first day.
 * The lighter come-back weights are unchanged and still start at 14 days.
 */
const NO_RISE_AFTER = 10; // days off
export function comingBack(profile, sessions = [], { now = Date.now() } = {}) {
  if (welcomeBack(sessions, { now })) return true;
  const today = dayStart(now), days = [...new Set(sessions.filter(s => !s.demo && s.at <= now).map(s => dayStart(s.at)))].sort((a, b) => a - b), gap = (a, b) => Math.round((b - a) / DAY);
  // Today, or one of the two training days that began after the gap.
  if (days.length && gap(days[days.length - 1], today) > NO_RISE_AFTER) return true;
  if (days.some((d, i) => i && gap(days[i - 1], d) > NO_RISE_AFTER && days.filter(x => x >= d && x < today).length < 2)) return true;
  if (profile?.trainingAge !== 'returning') return false;
  const own = sessions.filter(s => !s.demo && s.at <= now), first = Math.min(...own.map(s => s.at));
  return !own.length || !!welcomeBack([{ at: first - 56 * DAY }, ...own], { now });
}
/** Combine today's adjustments (readiness, welcome back, Ramadan): the lightest load and fewest sets win. */
export function combine(...adj) {
  const a = adj.filter(Boolean); if (!a.length) return null;
  // Any reason to go lighter wins over a reason to add a set. A lighter weight or a hold from any source (the day's
  // brain, readiness, comeback ramp, Ramadan) also blocks an added set, so a day never reads "lighter session" and
  // "one more set" together (13 Dec 2026 adaptive audit).
  // noAdd (23 Dec 2026): an active rehab programme or a condition guard blocks an added set without making the day lighter.
  const ds = a.map(x => x.setDelta ?? 0), easier = a.some(x => (x.load ?? 1) < 1 || x.hold || x.noAdd || x.noIncrease);
  const setDelta = ds.some(d => d < 0) ? Math.min(...ds) : easier ? 0 : Math.max(...ds);
  return { level: a.find(x => x.level)?.level || 'normal', load: Math.min(...a.map(x => x.load ?? 1)), setDelta, ...(a.some(x => x.hold) ? { hold: true } : {}), note: a.map(x => x.note).filter(Boolean).join(' ') };
}

// ---------- 10. Home weights have a ceiling ----------
const KIT = { Dumbbells: 'dumbbells', Dumbbell: 'dumbbells', Kettlebell: 'kettlebell', Kettlebells: 'kettlebell' };
/**
 * If QK asks for more than the heaviest dumbbell/kettlebell the client owns: use the heaviest and progress
 * with reps and a slower lowering instead. `maxKg` = { dumbbells, kettlebell } (per hand).
 * @returns null or { kg, note }
 */
export function capLoad(lib, id, kg, maxKg = {}) {
  const k = KIT[lib[id]?.equipment], m = k && maxKg[k];
  if (!m || !(kg > m)) return null;
  return { kg: m, note: `That's past your heaviest ${k === 'kettlebell' ? 'kettlebell' : 'dumbbells'} (${m} kg). Use them and make it harder instead: 2 more reps a set and 3 seconds on the way down.` };
}

// ---------- 11. Pain gets re-checked ----------
/** Areas marked sore 14+ days ago (and not asked in the last 14 days): time to ask "Is it better?" */
export function painDue(profile = {}, { now = Date.now() } = {}) {
  const since = profile.painSince || {}, asked = profile.painAsked || {};
  return (profile.pain || []).filter(a => now - (since[a] || now) >= 14 * DAY && now - (asked[a] || 0) >= 14 * DAY);
}

// ---------- 12. Fatigue and plateaus: an early light week ----------
/**
 * Offer a light week now when (a) 3+ of the last 7 days had a lighter or recovery check-in, or (b) 3+ lifts
 * have all stalled for 6 weeks (none up more than 1%): a pattern of fatigue, sleep or food, not one weak lift.
 * @param checks [{ at, level: 'rest'|'easy'|'normal'|'ready' }]
 * @returns null or { why: 'fatigue'|'plateau', note }
 */
export function lightWeekOffer(sessions = [], checks = [], { now = Date.now() } = {}) {
  const rough = new Set(checks.filter(c => now - c.at < 7 * DAY && ['rest', 'easy'].includes(c.level)).map(c => dayStart(c.at)));
  if (rough.size >= 3) return { why: 'fatigue', note: `${rough.size} rough days this week. That's a pattern, not a bad day: a light week now lets you recover and come back stronger.` };
  const g = {};
  for (const s of sessions) {
    if (s.demo || !s.kg || now - s.at > 6 * WEEK) continue;
    const v = e1rm(s.kg, s.reps); if (!v) continue;
    const x = (g[s.ex] ||= { early: 0, late: 0 }); if (now - s.at < 3 * WEEK) x.late = Math.max(x.late, v); else x.early = Math.max(x.early, v);
  }
  const ch = Object.values(g).filter(x => x.early && x.late).map(x => (x.late - x.early) / x.early * 100);
  // 15 Dec 2026 (100k study: only 25% of plateau light weeks were really due): a stall alone often means the weights
  // went up too slowly, not tiredness, so the plateau offer also needs a tiredness sign in the last 2 weeks: a rough
  // check-in, or 2+ working sets that missed their target or ended at max effort. Our judgement [J].
  const tired = checks.some(c => now - c.at < 2 * WEEK && ['rest', 'easy'].includes(c.level))
    || sessions.filter(s => !s.demo && s.kg && now - s.at < 2 * WEEK && (s.rir === 0 || (s.target && s.reps < s.target))).length >= 2;
  if (ch.length >= 3 && ch.every(p => p <= 1) && tired) return { why: 'plateau', note: `Your lifts have all stalled for 6 weeks. That usually means tiredness, sleep or food, not one weak lift. A light week now, then QK freshens the programme. Check your sleep and protein too.` };
  return null;
}

// ---------- 12b. One owner for light weeks (14 Dec 2026 5/5 work (training)) ----------
// Five things can call for a light week: the programme month's week 4 (or an athlete plan's deload), every 7 training
// weeks (5 from age 50), 2 lifts backed off in 3 weeks, 3 rough check-ins in 7 days, and every lift stalled for 6 weeks.
// Each used to be checked on its own, so a block deload could follow straight after an early light week. This function
// gathers them all and returns one decision with every reason that applied. Spacing rules (app defaults):
//   - a light week lasts 7 days; nothing new starts in the 7 days after one ends (so never two back to back), and
//     the "every few weeks", "lifts backed off" and offered light weeks wait 3 weeks from the last one;
//   - coming back from a break of 2 weeks or more: the comeback ramp is already lighter, so no light week starts during
//     it, and the break counts as the last rest (the "every few weeks" count starts again from the return);
//   - what QK has learned (learn.adjust easing today) only supports a fatigue offer: 2 rough days instead of 3.
// Automatic: the scheduled ones (block, every few weeks, lifts backed off). Offered only, on a tap: fatigue and plateau.
const lastBreakEnd = (sessions, now) => {
  const days = [...new Set(sessions.filter(s => !s.demo && s.at <= now).map(s => dayStart(s.at)))].sort((a, b) => a - b);
  for (let i = days.length - 1; i > 0; i--) if (days[i] - days[i - 1] >= 14 * DAY) return days[i];
  return 0;
};
/**
 * @param o { sessions, checks: [{ at, level }] (rough check-ins), profile, prog: S.prog { lightAt, lastDeload, lightOfferAt, resets },
 *            blockWeek: week of the gym programme month (1–4, 0 = none), athlete: plans its own deloads,
 *            athleteDeload: this is an athlete plan's deload week (js/periodise.js position().deload),
 *            ownEasy: a meet countdown with its own easy weeks: the 'about 7 weeks' count waits, tiredness still counts,
 *            learned: today's learn.adjust() result (or null), now }
 * @returns { light, start, kind: 'ongoing'|'block'|'due'|'resets'|null, offer: null | { why, note }, reasons: [{ id, text }], held: [{ id, text }], note }
 *   light  today is in a light week; start  a new one starts today (the caller saves the day: prog.lastDeload for
 *   'block', prog.lightAt otherwise); held  triggers that applied but were held back by the spacing rules, with why.
 */
export function lightWeekDecision({ sessions = [], checks = [], profile = {}, prog = {}, blockWeek = 0, athlete = false, athleteDeload = false, ownEasy = false, learned = null, now = Date.now() } = {}) {
  const P = prog || {}, lastLight = Math.max(+P.lightAt || 0, +P.lastDeload || 0), since = now - lastLight;
  const reasons = [], held = [], add = (list, id, text) => list.push({ id, text });
  const comeback = welcomeBack(sessions, { now }), breakEnd = lastBreakEnd(sessions, now), every = lightEvery(profile);
  const block = athlete ? !!athleteDeload : blockWeek === 4;
  const resets = new Set((P.resets || []).filter(r => now - r.at < 3 * WEEK).map(r => r.ex)).size;
  const due = !ownEasy && lightWeekDue(sessions, { now, lastLight: Math.max(lastLight, breakEnd), resets: [], every });
  const roughDays = new Set(checks.filter(c => now - c.at < 7 * DAY && ['rest', 'easy'].includes(c.level)).map(c => dayStart(c.at))).size;
  const easing = !!learned && (learned.load ?? 1) < 1;
  const offer0 = lightWeekOffer(sessions, checks, { now }) || (easing && roughDays >= 2 ? { why: 'fatigue', note: `${roughDays} rough days this week, and QK has learned your recovery runs low. A light week now lets you recover and come back stronger.` } : null);
  // The triggers that apply today, before spacing.
  if (block) add(reasons, 'block', athlete ? 'Your plan\'s deload week.' : 'Week 4 of the programme month: the planned light week.');
  if (due) add(reasons, 'due', `About ${every} weeks of training since the last light week.`);
  if (resets >= 2) add(reasons, 'resets', `${resets} lifts had to back off in the last 3 weeks.`);
  if (offer0) add(reasons, offer0.why, offer0.note);
  const done = (o) => ({ offer: null, held, reasons, ...o, note: o.light ? `Light week: ${reasons.map(r => r.text).join(' ')}`.trim() : o.offer ? o.offer.note : null });
  // 1. In a light week now: it carries on; nothing else starts.
  if (lastLight && since < WEEK) { for (const r of reasons) add(held, r.id, 'Already in a light week.'); reasons.length = 0; add(reasons, 'ongoing', 'You are in a light week.'); return done({ light: true, start: false, kind: 'ongoing' }); }
  const hold = (why) => { for (const r of reasons) add(held, r.id, why); reasons.length = 0; return done({ light: false, start: false, kind: null }); };
  // 2. Coming back from a break: the ramp is lighter already.
  if (comeback) return hold('Coming back from a break: the comeback sessions are lighter already.');
  // 3. A light week ended under 7 days ago: never two back to back, the block's one included.
  if (lastLight && since < 2 * WEEK) return hold('A light week ended less than a week ago.');
  // 4. Scheduled: the block's own light week, or the count / backed-off lifts (3 weeks apart; lightWeekDue checks that).
  if (block) return done({ light: true, start: true, kind: 'block' });
  const resetsOk = resets >= 2 && (!lastLight || since >= 3 * WEEK) && (!breakEnd || now - breakEnd >= 3 * WEEK);
  if (due || resetsOk) return done({ light: true, start: true, kind: due ? 'due' : 'resets' });
  if (resets >= 2) { const r = reasons.findIndex(x => x.id === 'resets'); add(held, 'resets', 'Less than 3 weeks since the last light week or a break.'); reasons.splice(r, 1); }
  // 5. Offered on a tap: fatigue or plateau, 3 weeks after the last light week, not more than once a week.
  if (offer0) {
    const r = reasons.findIndex(x => x.id === offer0.why);
    if (lastLight && since < 3 * WEEK) { add(held, offer0.why, 'Less than 3 weeks since the last light week: today\'s check-in makes the day lighter instead.'); reasons.splice(r, 1); }
    else if (now - (+P.lightOfferAt || 0) <= WEEK) { add(held, offer0.why, 'Offered in the last week already.'); reasons.splice(r, 1); }
    else return done({ light: false, start: false, kind: null, offer: offer0 });
  }
  return done({ light: false, start: false, kind: null });
}

// ---------- 13. Travel ----------
export const TRAVEL = { none: { label: 'No equipment', equip: [] }, hotel: { label: 'Hotel gym', equip: ['dumbbells', 'machines', 'cable', 'bench', 'cardio'] } };
/** Equipment in use now: travel kit while travelling (ends by itself), else the setup picked (Home / Travel), else
 *  the client's gym. `null` = full gym. */
export function equipNow(profile = {}, { now = Date.now() } = {}) {
  const t = profile.travel;
  if (t && now < t.until) return t.kind === 'none' ? ['none'] : TRAVEL[t.kind]?.equip || profile.equip;
  return setupEquip(profile) ?? profile.equip; // Home / Travel setup picked for today (js/setups.js); Gym = profile.equip
}

// ---------- 14. Ramadan ----------
// Strength gains were better training after iftar (fed) than fasted (Triki et al. 2023, doi:10.1123/ijspp.2022-0268),
// and trimming volume ~22% during Ramadan improved strength and power (Rebaï et al. 2014, doi:10.1055/s-0033-1353216).
export const ramadanOn = (profile = {}, now = Date.now()) => !!profile.ramadan && now < profile.ramadan.until;
export const RAMADAN = { load: 1, setDelta: -1, maxMinutes: 45, note: 'Ramadan mode: sessions up to 45 minutes and one set fewer on the extras. Train after iftar if you can: strength gains were better fed than fasted.' };

// ---------- 15. Bodyweight and timed exercises progress too ----------
/**
 * Push-ups, pull-ups, planks: no weight to add, so QK adds reps (or seconds), then a slower tempo.
 * Looks at the last day the exercise was done: every set at or past the target → +2 reps / +5 s.
 * @param scheme { sets, lo, hi } for reps, or { secs } for holds
 * @returns null or { reps?, secs?, line, why }
 */
export function bwTarget(sessions = [], id, scheme, { now = Date.now() } = {}) {
  const sets = sessions.filter(s => s.ex === id && !s.demo && s.at < dayStart(now)), last = sets.length ? dayStart(Math.max(...sets.map(s => s.at))) : null;
  if (!last || !scheme || HELD_REPS.includes(id)) return null; // slow held reps stay as planned
  const day = sets.filter(s => dayStart(s.at) === last), n = scheme.sets || day.length;
  if (scheme.secs) {
    const held = Math.min(...day.map(s => s.secs || 0)); if (!held) return null;
    if (held >= 90) return { secs: 90, line: `${n} × 90 s, slower and stricter`, why: 'You hold 90 seconds easily. Make it harder: squeeze everything, or lift one foot.' };
    const secs = held >= scheme.secs ? Math.min(90, held + 5) : scheme.secs;
    return { secs, line: `${n} × ${secs} s`, why: held >= scheme.secs ? `Last time you held ${held} s every set. 5 more seconds today.` : `Aim for ${secs} s every set.` };
  }
  const reps = Math.min(...day.map(s => s.reps || 0)); if (!reps) return null;
  const top = Math.max(scheme.hi || reps, reps);
  // 20+ on every set: a harder version is the better next step than ever more reps (QK, 2026-12-09).
  const harder = reps >= 20 && HARDER[id] ? ` Ready for a harder version: ${HARDER[id]}. Swap it in when you like.` : '';
  if (reps >= 25) return { reps: 25, line: `${n} × 25, 3 seconds down`, why: '25+ reps a set: time to make each rep harder. Lower for 3 seconds and pause at the bottom.' + harder, harder: !!harder };
  const target = reps >= (scheme.hi || reps) ? Math.min(25, reps + 2) : scheme.hi || reps;
  return { reps: target, line: `${n} × ${target}`, why: (reps >= (scheme.hi || reps) ? `Last time you got ${reps} on every set. 2 more today.` : `Aim for ${target} on every set.`) + harder, ...(harder ? { harder: true } : {}) };
}

// ---------- 16. First time on an exercise: "how many more could you have done?" ----------
// Trained lifters judge reps in reserve to within about one rep (Refalo et al. 2024, doi:10.1519/JSC.0000000000004653);
// beginners less so, so QK never raises a beginner's weight by more than 10% from one answer.
/** Weight for `target` reps with ~2 in reserve, from a set of `reps` at `kg` with `rir` left. */
export function rirKg(kg, reps, rir, target, { beginner = false } = {}) {
  const e1 = kg * (1 + (reps + rir) / 30), next = e1 / (1 + (target + 2) / 30);
  return beginner ? Math.min(next, kg * 1.1) : next;
}

// ---------- 17. Short on time: superset before cutting ----------
// Supersets give similar results to straight sets in about half the time (Mang et al. 2025, doi:10.1519/JSC.0000000000005246).
/** Pair neighbouring accessories that train different muscles into supersets (letters after any existing ones). */
export function pairUp(items, lib) {
  const used = new Set(items.map(it => it[5]).filter(Boolean)), out = items.map(it => it.slice());
  let L = 'ABCDEFGH'.split('').filter(l => !used.has(l));
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i], b = out[i + 1];
    if (a[5] || b[5] || isMain(lib, out, i) || isMain(lib, out, i + 1) || isRehab(a) || isRehab(b) || primary(lib, a[0]) === primary(lib, b[0]) || !L.length) continue;
    const l = L.shift();
    for (const x of [a, b]) { while (x.length < 5) x.push(x.length === 4 ? '' : undefined); x[5] = l; }
    a[3] = 15; i++; // first of the pair: just a short walk to the next exercise
  }
  return out;
}
