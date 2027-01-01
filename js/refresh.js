// Monthly program refresh: keeps clients from getting bored without breaking what works.
// Every 4 weeks QK builds the next "month" (block) of the same program:
//  - Same formula: same days, same slot structure, same movement pattern in each slot.
//  - Main lifts stay; up to 2 accessories a day get a similar exercise (same pattern / muscles) not used last month.
//    Strength-sport programs keep their main competition lift; beginners keep their main lifts.
//  - Rep ranges rotate: base → volume (higher reps) → strength (lower reps) → base …
//  - Volume follows what the lifter actually did: missed sessions → fewer sets; every session done with
//    clean form → one more set on the main lifts.
//  - Exercises the lifter swapped out are never brought back.
// Pure functions, unit tested.
import { liftClass } from './progression.js';

// Sprint starts, cuts and shuffles are filed as gym work, so a bodyweight member's calf raise or hip abduction was swapped for
// "45° and 90° Cuts" or "Acceleration Starts" (independent check, 30 Dec 2026). They only ever stand in for one another. [J]
const DRILLS = new Set(['flySprint', 'accelSprint', 'decelDrill', 'runSprints', 'run_hillSprints', 'condRSA', 'condSIT', 'turn505', 'courtBursts', 'yProwlerSprint', 'cutDrill', 'lateralShuffle', 'ghosting', 'sprawl', 'heelFlicks', 'jumpSquat']);
export const drillMatch = (from, to) => !DRILLS.has(to) || DRILLS.has(from);
/** Similar exercises for a swap, best first. */
export function alternatives(id, lib, { avoid = [], exclude = [], n = 6 } = {}) {
  const me = lib[id]; if (!me) return [];
  const mus = new Set(me.muscles || []);
  const score = x => {
    let s = 0;
    if (me.pattern && x.pattern === me.pattern) s += 4;
    if ((x.kind || 'gym') === (me.kind || 'gym')) s += 2;
    for (const m of x.muscles || []) if (mus.has(m)) s += (m === me.muscles?.[0] ? 2 : 1);
    if (x.equipment === me.equipment) s += 1;
    if (x.pattern && !me.pattern) s -= 1;
    return s;
  };
  return Object.values(lib)
    // Same type of training (HYROX with HYROX, Olympic with Olympic) and, for camera lifts, the same movement.
    .filter(x => x.id !== id && !x.rehab && drillMatch(id, x.id) && !avoid.includes(x.id) && !exclude.includes(x.id) && (x.kind || 'gym') === (me.kind || 'gym') && (!me.pattern || x.pattern === me.pattern))
    .map(x => ({ id: x.id, s: score(x) }))
    .filter(x => x.s >= 4)
    .sort((a, b) => b.s - a.s || a.id.localeCompare(b.id))
    .slice(0, n).map(x => x.id);
}

const PHASES = ['base', 'volume', 'strength'];
export const phaseOf = block => PHASES[(block - 1) % 3];

/** Reps text for a block phase. '8-12' → volume '10-15' / strength '6-8'; '5' → '8' / '3'. Time and distance unchanged. */
export function repsFor(reps, phase) {
  if (phase === 'base') return reps;
  const m = /^(\d+)(?:-(\d+))?$/.exec(String(reps)); if (!m) return reps;
  const lo = +m[1], hi = +(m[2] || m[1]);
  if (phase === 'volume') return lo === hi ? String(Math.min(lo + 3, 12)) : `${lo + 2}-${Math.min(hi + 3, 20)}`;
  if (lo === hi) return String(Math.max(lo - 2, 2));
  const a = Math.max(lo - 2, 3), b = Math.max(hi - 4, lo); return a === b ? String(a) : `${a}-${b}`; // '3', not '3-3' (28 Dec 2026)
}

// Snatches, cleans and jerks stay at low reps every month: tired reps teach poor positions (technique first, then load:
// NSCA position statement, PMID 36952649; at most 24 reps a lift for power, ACSM 2026, PMID 41843416). Before 28 Dec 2026
// a volume month turned doubles into sets of five. Pulls and squats (js/library.js calls them big-lower) still move. [J]
const FAST_LIFT = /^y(Power|Hang|Split|Muscle)?(Clean|Snatch|Jerk)|^yCleanAndJerk|^yHangPowerClean|^yPushPress|^ySplitJerk|^dbSnatch|^dbHangPowerClean/;
const NOT_FAST = /Pull|Deadlift|Shrug|Balance|Squat/;
export const isFastLift = id => FAST_LIFT.test(id) && !NOT_FAST.test(id);

// What a slot may turn into (28 Dec 2026, after an outside review of months 2 to 4). Before this a light back extension
// could come back as a barbell deadlift, a leg curl as sprint starts, easy cycling as court ghosting and rear-delt work as
// front raises. A swap now keeps the slot's job: no heavier class of lift, no drill, the same end of the shoulder, holds
// for holds, and a power clean stays a power clean [J].
const REAR = /rearDelt|facePull/i, big = x => (liftClass(x) || '').startsWith('big'), power = id => /Power/.test(id);
export function sameJob(from, to, lib) {
  const a = lib[from], b = lib[to]; if (!a || !b) return false;
  return isFastLift(from) === isFastLift(to) && (!isFastLift(from) || power(from) === power(to)) && (big(a) || !big(b)) && (DRILLS.has(from) || !DRILLS.has(to)) && REAR.test(from) === REAR.test(to) && (to !== 'frontRaise') /* side raises stay side raises */
    && (!liftClass(a) || !!liftClass(b)) && (b.equipment !== 'Band' || a.equipment === 'Band') && isHold(a) === isHold(b) && (!isFastLift(from) || FAMILY.every(f => f.test(from) === f.test(to)));
}
const FAMILY = [/Jerk/, /Snatch/, /Clean/], isHold = x => !!x.hold || /Hold$/.test(x.id);
const EASY_KINDS = ['aerobic', 'walk'];

const KEEP_MAIN = ['Powerlifting', 'Olympic lifting', 'Gains'];
// Race stations and run sessions are the sport itself: they keep their place, only reps and volume move.
const FIXED_KINDS = ['hyrox', 'run'];
// The first MAIN_SLOTS gym lifts of a day stay each month; ROTATE accessories change.
const MAIN_SLOTS = 2, ROTATE = 2;

/**
 * Build the next block.
 * @param def program definition (programs.js)
 * @param cur { block, plan } the block just finished (plan = def.plan in block 1)
 * @param o { lib, avoid, compliance (0..1 of planned days done), clean (0..1 of reps clean) }
 * @returns { block, phase, plan, changes: [{ from, to, day }], volume: 'less'|'more'|'same', note }
 */
export function nextBlock(def, cur, { lib, avoid = [], compliance = 1, clean = 1, keep = [], noAdd = false } = {}) {
  const block = (cur?.block || 1) + 1, phase = phaseOf(block), prev = cur?.plan || def.plan;
  const keepMain = KEEP_MAIN.some(g => def.goal.startsWith(g));
  const volume = compliance < 0.6 ? 'less' : compliance >= 0.9 && clean >= 0.8 && !noAdd ? 'more' : 'same'; // noAdd: a cut, a diet break, a condition or rehab holds the sets (26 Dec 2026)
  const changes = [];
  const plan = prev.map((day, di) => {
    const used = new Set(day.items.map(it => it[0]));
    const base = def.plan[di] || day;
    // Main lifts stay so progress on them shows month to month; accessories rotate, at most ROTATE a day and a
    // different few each month (QK, 2026-12-05: moderate variation, not a whole new programme). Favourites
    // (`keep`), HYROX stations and runs never rotate. Strength sports keep their first lift (as before).
    // An easy cardio or walking day stays easy, and a beginner learns the same Olympic lifts every month.
    const learning = id => def.level === 'Beginner' && lib[id]?.kind === 'olympic';
    const movable = (it, ii) => !EASY_KINDS.includes(day.kind) && !learning((base.items[ii] || it)[0]) && !keep.includes(it[0]) && !FIXED_KINDS.includes(lib[(base.items[ii] || it)[0]]?.kind);
    const isMain = (it, ii) => ii < MAIN_SLOTS && (lib[it[0]]?.kind || 'gym') === 'gym';
    let acc = day.items.map((it, ii) => ii).filter(ii => movable(day.items[ii], ii) && !isMain(day.items[ii], ii) && !(keepMain && ii === 0));
    if (!acc.length) acc = day.items.map((it, ii) => ii).filter(ii => movable(day.items[ii], ii) && !(keepMain && ii === 0)); // a day of main lifts only
    const pick = new Set(acc.length ? Array.from({ length: Math.min(ROTATE, acc.length) }, (_, j) => acc[((block - 2) * ROTATE + j) % acc.length]) : []);
    day.items.forEach((it, ii) => { if (avoid.includes(it[0]) && movable(it, ii)) pick.add(ii); }); // swapped out: always replaced
    // Extras an older version put on an easy day come off again (31 Dec 2026).
    const items = (EASY_KINDS.includes(day.kind) ? day.items.slice(0, base.items.length) : day.items).map((it, ii) => {
      const orig = base.items[ii] || it;
      let id = it[0];
      if (pick.has(ii)) {
        // Rotate through the original exercise and its close alternatives, never repeating last month's.
        const pool = [orig[0], ...alternatives(orig[0], lib, { avoid, n: 12 })].filter(x => !avoid.includes(x) && lib[x] && (x === orig[0] || sameJob(orig[0], x, lib)));
        const next = pool.find(x => x !== it[0] && !used.has(x)) || it[0];
        if (next !== id) { changes.push({ from: id, to: next, day: day.name }); used.delete(id); used.add(next); id = next; }
      }
      let sets = orig[1];
      const main = ii < 2;
      // Single-session items (a run, a timed piece) keep one set; volume moves on the set-based work.
      if (volume === 'less' && !main && sets > 2) sets -= 1;
      if (volume === 'more' && main && sets > 1 && sets < 10) sets += 1;
      // A plan whose first month is a one-off (10×10): from `after.block` on, no more than `after.maxSets` a lift.
      if (def.after && block >= def.after.block) sets = Math.min(sets, def.after.maxSets);
      return [id, sets, isFastLift(orig[0]) || (phase === 'strength' && lib[id] && !liftClass(lib[id])) /* no weight to add, so fewer reps would only be easier */ ? orig[2] : repsFor(orig[2], phase), orig[3], orig[4] || (orig[5] ? '' : undefined), orig[5]].filter((x, k) => k < 4 || x !== undefined);
    });
    return { ...day, items };
  });
  const note = {
    less: 'You trained fewer days than planned last month, so QK trimmed the extra sets to fit your week.',
    more: 'You hit every session with clean form, so QK added a set to your main lifts.',
    same: 'Same amount of work as last month.',
  }[volume];
  const phaseNote = { base: 'Back to the core rep ranges.', volume: 'Volume month: more reps per set.', strength: 'Strength month: heavier, fewer reps.' }[phase];
  return { block, phase, plan, changes, volume, note: `${phaseNote} Your main lifts stay the same so you can track your progress on them; a few accessory exercises change. ${note}` };
}

/** Swap one exercise everywhere in a plan. */
export function swapIn(plan, from, to) {
  return plan.map(day => ({ ...day, items: day.items.map(it => (it[0] === from ? [to, ...it.slice(1)] : it)) }));
}

/** How much of the plan was done in the last `weeks` weeks (program days logged ÷ planned). */
export function compliance(active, daysPerWeek, { now = Date.now(), weeks = 4 } = {}) {
  const from = now - weeks * 7 * 864e5, done = (active?.log || []).filter(l => l.at >= from).length;
  return Math.min(1, done / (daysPerWeek * weeks || 1));
}
