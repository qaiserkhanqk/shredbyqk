// N6, 26 Dec 2026: while calories are only tracked (pregnancy, breastfeeding, after a birth; js/nutrition-targets.js
// trackOnly) a food day on the board never depends on calories. Same 20 points within reach, nothing in what is sent
// says why, and an ordinary member's points are as they were.
import { weekScore, MAX } from '../js/leaderboard.js';
import { planUploads } from '../js/scoresync.js';
import { dayEvidence } from '../js/evidence.js';
import { targets } from '../js/nutrition.js';
import { compWeekStart } from '../js/periods.js';
let n = 0, bad = 0; const ok = (c, m, i) => { n++; if (!c) { bad++; console.error('FAIL', m, i === undefined ? '' : JSON.stringify(i)); } };
const DAY = 864e5, at = (d, h) => new Date(`2026-12-${d}T${h}:00:00+04:00`).getTime(), NOW = at(20, 21), WS = compWeekStart(at(16, 12));
const BASE = { sex: 'female', gender: 'woman', age: 31, weightKg: 66, heightCm: 165, activity: 'light', goal: 'maintain', startedAt: at('01', '09') };
const plain = targets(BASE);
const week = (profile, kcalShare, proteinShare = 1, days = 5, meals = 2) => ({ profile, plan: { days: [] }, sessions: [], checkins: [], readiness: [],
  food: { log: Array.from({ length: days }, (_, d) => Array.from({ length: meals }, (_, m) => ({ id: `${d}-${m}`, at: at(14 + d, m ? 19 : 13), meal: m ? 'dinner' : 'lunch', name: 'Daal', eaten: true,
    kcal: plain.kcal * kcalShare / meals, protein: (targets(profile)?.protein ?? 80) * proteinShare / meals, carbs: 20, fat: 5 }))).flat() } });
const food = S => weekScore(S, WS, NOW, { rule: 'v1' }).parts.food;
const STAGES = { pregnant: { ...BASE, healthFlags: ['pregnant'], pregnant: true }, breastfeeding: { ...BASE, breastfeeding: true }, 'after a birth': { ...BASE, lifeStageFrom: { cycle: { postpartum: true } } }, 'not clear which': { ...BASE, healthFlags: ['pregnant'] } };
for (const [k, p] of Object.entries(STAGES)) {
  ok(targets(p)?.trackOnly === true, `${k}: calories are only tracked`, targets(p));
  const got = [0.5, 0.8, 1, 1.3, 2].map(x => food(week(p, x)));
  ok(got.every(v => v === MAX.food), `${k}: the same full food points at any calories`, got);
  ok(food(week(p, 1, 1, 5, 1)) === 0, `${k}: one meal is still not a food day`);
  ok(food(week(p, 1, 0.5)) === 0, `${k}: protein still counts, as for everyone`);
  ok(dayEvidence(week(p, 1.6), '2026-12-16', { now: NOW }).nutrition.met === true, `${k}: the day's own record agrees with the board`);
}
// Control: an ordinary member.
ok(!plain.trackOnly && food(week(BASE, 1)) === MAX.food, 'ordinary: on plan earns the 20 points');
for (const x of [0.5, 0.85, 1.15, 1.6]) ok(food(week(BASE, x)) === 0, `ordinary: ${x} of the calories earns none, as before`, food(week(BASE, x)));
ok(food(week(BASE, 1.09)) === MAX.food && food(week(BASE, 0.91)) === MAX.food, 'ordinary: within 10% still counts');
ok(dayEvidence(week(BASE, 1.6), '2026-12-16', { now: NOW }).nutrition.met === false, 'ordinary: the day\'s record is unchanged');
// Privacy: what is sent for her has exactly the same shape and rule numbers as anyone's, and no reason in it.
const up = p => { const S = { ...week(p, p === BASE ? 1 : 1.6), cloud: { board: true } }; const r = planUploads(S, 'u1', { now: NOW }); return (r.rows || r).map(x => ({ ...x, updated_at: 0, rev: 0 })); };
const a = up(BASE), b = up(STAGES.pregnant);
ok(a.length > 0 && JSON.stringify(a) === JSON.stringify(b), 'the row sent is the same as an on-plan member\'s', [a, b]);
ok(!/preg|breast|birth|track|stage|calor|kcal/i.test(JSON.stringify(b)), 'and nothing in it names a stage or calories');
console.log(bad ? `${bad} of ${n} failed` : `${n} checks passed`); process.exit(bad ? 1 : 0);
