// Audit J15 and J16 (26 Dec 2026): one community week and day key for freezing, scoring and uploading, and a day marked
// "I didn't log everything" keeps its own date. In Karachi the frozen training target of the week before was used.
// Run: node tests/lf-coach-weekkeys.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import { weekScore, targetFor, weekStart, SCORING } from '../js/leaderboard.js';
import { freezeTarget, planUploads } from '../js/scoresync.js';
import { setCommunityZone, compWeekKeyFor, compWeekStartFor, startOf } from '../js/periods.js';
import { compRecords, markedMeal } from '../js/compevidence.js';
import { buildReport } from '../js/report.js';
import { targets } from '../js/nutrition.js';
import { markSpan } from '../js/food.js';

let fails = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && got !== undefined ? '  — ' + JSON.stringify(got)?.slice(0, 400) : ''}`); };
const D = 864e5, H = 3600e3;
const set = at => ({ ex: 'squat', reps: 5, kg: 10, at });
for (const z of ['Asia/Dubai', 'Asia/Karachi']) {
  const mk = () => { const S = { profile: {}, plan: { days: [1, 3] }, sessions: [] }; setCommunityZone(S, z, startOf('2026-12-14', z) + 2 * D, { fresh: true }); return S; };
  const S = mk(), last = startOf('2026-12-14', z), mon = startOf('2026-12-21', z);
  freezeTarget(S, last + 2 * D); S.plan.days = [1, 2, 3, 4, 5];
  ok(`${z}: last week keeps its own frozen target after the plan changed`, targetFor(S, last) === 2);
  ok(`${z}: a minute before Monday is still last week, frozen already`, freezeTarget(S, mon - 6e4) === false && Object.keys(S.weekTargets).join() === '2026-12-14', S.weekTargets);
  ok(`${z}: at Monday 00:00 the new week freezes the new plan`, freezeTarget(S, mon) === true && S.weekTargets['2026-12-21'] === 5, S.weekTargets);
  S.plan.days = [1]; ok(`${z}: repeated calls and a midweek edit change nothing`, freezeTarget(S, mon + D) === false && freezeTarget(S, mon + 6 * D) === false && S.weekTargets['2026-12-21'] === 5);
  S.sessions = [set(mon + H)]; const now = mon + 2 * D, r = weekScore(S, null, now), up = planUploads(S, { now, uid: 'u' }).rows.find(x => x.week === '2026-12-21');
  ok(`${z}: scored and uploaded on the same target (1 of 5 days = 6 points)`, r.target === 5 && r.parts.train === 6 && up?.parts.train === 6, { target: r.target, train: r.parts.train, up });
  // The weekly report passes the phone's own Monday; any phone clock must name the same community week.
  for (const phone of ['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'Australia/Sydney']) {
    const a = weekScore(S, startOf('2026-12-21', phone), now);
    ok(`${z}: a Monday from a phone in ${phone} is the same week`, a.score === r.score && a.target === 5, { score: a.score, want: r.score });
  }
  const T = mk(); T.sessions = [set(startOf('2026-12-28', z) - 20 * 6e4)]; T.weekTargets = { '2026-12-21': 2 };
  const R = buildReport(T, weekStart(startOf('2026-12-21', z) + 3 * D), { now: startOf('2026-12-28', z) + 9 * H });
  ok(`${z}: a workout just before the community week ends is in that week's report points`, R.board.score === 15, R.board);
}
{ // A change of community zone: the first week after it freezes, scores and uploads under one key.
  const S = { profile: {}, plan: { days: [1, 3] }, sessions: [] }, at = Date.parse('2026-12-16T08:00:00Z');
  setCommunityZone(S, 'Asia/Karachi', at - 30 * D, { fresh: true }); freezeTarget(S, at); setCommunityZone(S, 'Asia/Dubai', at);
  const sw = S.compTz.at(-1).from; S.plan.days = [1, 2, 3, 4, 5]; freezeTarget(S, sw); S.sessions = [set(sw + 1000)];
  ok('zone change: the switch instant is the new week, with the new target', compWeekKeyFor(S, sw) === '2026-12-21' && S.weekTargets['2026-12-21'] === 5 && weekScore(S, compWeekStartFor(S, sw), sw + D).parts.train === 6, S.weekTargets);
}
{ // The versioned rule reads the same key (its switch-on Monday came a week late in Karachi).
  const S = { profile: {}, flags: {} }; setCommunityZone(S, 'Asia/Karachi', Date.now(), { fresh: true });
  const was = SCORING.v2From; SCORING.v2From = '2026-12-21'; const first = SCORING.ruleFor(S, startOf('2026-12-21', 'Asia/Karachi')), before = SCORING.ruleFor(S, startOf('2026-12-14', 'Asia/Karachi')); SCORING.v2From = was;
  ok('a rule that starts on 21 December starts that very week in Karachi', first === 'v2' && before === 'v1', { first, before });
}
/* ---------- J16 ---------- */
const day = (y, m, d, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).getTime(); // the phone's own clock
const profile = { age: 31, sex: 'male', goal: 'muscle', weightKg: 75, heightCm: 175, trainDays: 4 }, t = targets(profile);
const meals = (ats) => ats.map((at, i) => ({ id: 'm' + at, at, meal: ['Breakfast', 'Lunch', 'Dinner', 'Snack'][i % 4], name: 'x', kcal: Math.round((t?.kcal || 2000) / ats.length), protein: Math.ceil((t?.protein || 100) / ats.length) }));
const food = (log, marks = []) => { const f = { log, incomplete: {}, steps: {} }; for (const [k, at] of marks) { f.incomplete[k] = true; markSpan(f, k, at); } return f; };
const pts = (S, z, now) => { S.compTz = [{ tz: z, from: 0 }]; return weekScore(S, null, now).parts.food; };
for (const z of ['Asia/Dubai', 'Asia/Karachi']) {
  const noon = [day(2026, 12, 23, 9), day(2026, 12, 23, 14)], now = day(2026, 12, 24, 12);
  ok(`${z}: control, a full day to plan earns food points`, pts({ profile, food: food(meals(noon)) }, z, now) === 4);
  ok(`${z}: the same day marked incomplete earns none`, pts({ profile, food: food(meals(noon), [['2026-12-23', noon[0]]]) }, z, now) === 0);
  const early = [day(2026, 12, 23, 0, 10), day(2026, 12, 23, 0, 20)], late = [day(2026, 12, 22, 23, 40), day(2026, 12, 22, 23, 50)];
  ok(`${z}: just after midnight, marked: none, whichever community day it falls on`, pts({ profile, food: food(meals(early), [['2026-12-23', early[0]]]) }, z, now) === 0);
  ok(`${z}: just before midnight, marked: none`, pts({ profile, food: food(meals(late), [['2026-12-22', late[0]]]) }, z, now) === 0);
  ok(`${z}: Monday just after midnight, Monday marked: none`, pts({ profile, food: food(meals([day(2026, 12, 21, 0, 5), day(2026, 12, 21, 0, 15)]), [['2026-12-21', day(2026, 12, 21, 0, 5)]]) }, z, now) === 0);
  ok(`${z}: a full day beside a marked one keeps its points`, pts({ profile, food: food([...meals(noon), ...meals([day(2026, 12, 22, 9), day(2026, 12, 22, 14)])], [['2026-12-22', day(2026, 12, 22, 9)]]) }, z, now) === 4);
}
{ // Travel: marked on one clock, read on another. The day keeps its own start and end.
  const f = { incomplete: { '2026-12-22': true }, incompleteSpan: { '2026-12-22': [Date.parse('2026-12-22T00:00:00Z'), Date.parse('2026-12-23T00:00:00Z')] } }, isM = markedMeal(f);
  ok('marked in London, read here: the London day, both ends', isM(Date.parse('2026-12-22T00:00:00Z')) && isM(Date.parse('2026-12-22T23:59:00Z')) && !isM(Date.parse('2026-12-23T00:00:00Z')) && !isM(Date.parse('2026-12-21T23:59:00Z')));
  const g = food([], [['2026-12-22', day(2026, 12, 22, 9)]]); ok('a mark records its day', g.incompleteSpan['2026-12-22'][0] === day(2026, 12, 22) && g.incompleteSpan['2026-12-22'][1] === day(2026, 12, 23));
  g.incomplete = {}; markSpan(g, '2026-12-22', day(2026, 12, 22, 9)); ok('taking the mark off (a correction) removes it', !g.incompleteSpan['2026-12-22'] && !markedMeal(g)(day(2026, 12, 22, 12)));
  ok('an old mark without a span still works', markedMeal({ incomplete: { '2026-12-22': true } })(day(2026, 12, 22, 0, 1)) && !markedMeal({ incomplete: { '2026-12-22': true } })(day(2026, 12, 23, 0, 1)));
  const S = { food: food(meals([day(2026, 12, 23, 9), day(2026, 12, 23, 14)]), [['2026-12-23', day(2026, 12, 23, 9)]]) }, R = compRecords(S, { now: day(2026, 12, 24) });
  ok('the meals stay in the record and are counted as left out', R.meals.length === 2 && R.excluded['incomplete-day'] === 2 && R.food.size === 0, R.excluded);
}
console.log(`\nlf-coach-weekkeys: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
