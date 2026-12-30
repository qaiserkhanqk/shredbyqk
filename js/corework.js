// Core finisher for every gym workout (QK, 14 Dec 2026: "McGill's Big Three should be a staple in every workout ...
// we also need abs work, maybe leg raises or crunches, Russian twist").
//
// 29 Dec 2026 (QK: "the McGill's big three should be in the start, like training core is always better to do it in the
// start"): the Big 3 now opens the session and the abs exercise stays last. One 15-minute bout of isometric core work
// raised trunk stiffness straight afterwards (Lee & McGill 2017, PMID 28282756, doi 10.1080/02640414.2016.1235791, 24
// men; lifting performance was not measured). What comes first gains the most strength (Nunes 2021, PMID 32077380,
// doi 10.1080/17461391.2020.1733672), so the dose stays short and easy, to leave the main lifts fresh [J].
//
// What it adds to a gym day, unless the day already has that exercise:
//   1. McGill's Big 3, the trunk-endurance trio: curl-up, side plank, bird dog. Short holds of about 8–10 s.
//      Evidence: McGill's own recommendation, built on his spine-load and trunk-endurance work. Grade: convention
//      (an expert protocol widely used in coaching and rehab), not a trial showing better results than other core work.
//   2. One abs exercise, rotating by day so a week covers all three: lying leg raise, crunch, Russian twist.
//      Grade: convention.
// Sets, reps and rests below are our judgement, kept short (about 7 minutes) so the session does not run long.
//
// Who gets a different version (our judgement, for a clinician to confirm; see docs/research/core-finisher-2026-12-14.md):
//   - Pregnant or within months of a birth: no exercise lying on the back or bending forward against load (curl-up,
//     crunch, leg raise, Russian twist), and the side plank from the knees. Bird dog stays. Common antenatal advice is
//     to avoid lying flat on the back after the first trimester and to avoid crunch-type work while the abdominal wall
//     is stretched; the plan should not choose for her.
//   - Under 18: the same as adults (bodyweight trunk work suits young people).
// Pure: no DOM, no state. Tests: tests/corework.test.mjs.

export const BIG3 = Object.freeze([
  ['mcgillCurlUp', 2, '6', 20, "McGill Big 3: hold each rep about 8–10 s, then relax"],
  ['sidePlank', 2, '20s/side', 20, 'McGill Big 3: straight line from head to feet'],
  ['birdDog', 2, '6/side', 20, 'McGill Big 3: hold each rep about 8–10 s, hips level'],
]);
export const ABS = Object.freeze([
  ['legRaise', 2, '10', 30, 'Abs: lower back stays down on the floor'],
  ['crunch', 2, '15', 30, 'Abs: slow up and down, chin off the chest'],
  ['russianTwist', 2, '20', 30, 'Abs: turn from the ribs, a light plate or none'],
]);
// Exercises that already do this job: a day that has one keeps it and gets no second one of that kind.
const SAME = { mcgillCurlUp: ['mcgillCurlUp'], sidePlank: ['sidePlank', 'sidePlankKnee', 'sidePlankAbd'], birdDog: ['birdDog'] };
const ABS_IDS = ['legRaise', 'crunch', 'russianTwist', 'reverseCrunch', 'hangingRaise', 'abWheel', 'xOverheadReachCrunch'];
const NOT_IN_PREGNANCY = new Set(['mcgillCurlUp', 'legRaise', 'crunch', 'russianTwist']);

const OPENERS = new Set(Object.values(SAME).flat());
/** A Big 3 row. They open the session (29 Dec 2026) but are never its main lift, so the time cap, the catch-up lifts and
 *  the lighter-day rules look past them. */
export const isOpener = it => OPENERS.has(it?.[0]);

/**
 * The day's items with the Big 3 first and one abs exercise last. A Big 3 move the day already has is brought to the
 * front with its own sets, unless it is part of a superset.
 * @param items  programme day items: [id, sets, reps, rest, note?]
 * @param opts   { dayIndex: which day of the programme (picks the abs exercise), pregnant: boolean, lib?: library map }
 */
export function withCore(items, { dayIndex = 0, pregnant = false, lib = null } = {}) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return list;
  const has = new Set(list.map(it => it[0]));
  const first = [], moved = new Set();
  for (const it of BIG3) {
    const same = SAME[it[0]] || [it[0]];
    if (same.some(id => has.has(id))) {
      for (const own of list) if (same.includes(own[0]) && !own[5]) { first.push(own); moved.add(own); }
      continue;
    }
    if (pregnant && NOT_IN_PREGNANCY.has(it[0])) continue;
    const row = pregnant && it[0] === 'sidePlank' ? ['sidePlankKnee', ...it.slice(1)] : it;
    if (lib && !lib[row[0]]) continue;
    first.push([...row]);
  }
  const out = [...first, ...list.filter(it => !moved.has(it))];
  if (!pregnant && !list.some(it => ABS_IDS.includes(it[0]))) {
    const a = ABS[((dayIndex % ABS.length) + ABS.length) % ABS.length];
    if (!lib || lib[a[0]]) out.push([...a]);
  }
  return out;
}

/** Minutes the finisher adds, roughly (for the session-length line). */
export const FINISHER_MINUTES = 7;
