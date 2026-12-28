// Fairness check for the proposed next-season scoring (js/season.js) against the current season (js/leaderboard.js).
// Synthetic members only (brief §6: "synthetic data only"). Each persona does what a real person on that plan could
// realistically do in one week; the question is whether equal effort on different plans scores about the same, and
// whether gaming (logging lots, training past the plan, reporting low stress) earns anything.
// Run: TZ=Asia/Dubai node tools/season-fairness.mjs [out.md]
import { writeFileSync } from 'node:fs';
import { weekPoints } from '../js/season.js';
import { weekScore } from '../js/leaderboard.js';
import { addDays } from '../js/evidence.js';
const MON = '2026-12-07', END = new Date('2026-12-13T23:00:00+04:00').getTime();
const at = (k, h = 9) => new Date(`${k}T${String(h).padStart(2, '0')}:00:00+04:00`).getTime();
const days = Array.from({ length: 7 }, (_, i) => addDays(MON, i));
const wd = k => new Date(`${k}T12:00:00Z`).getUTCDay();
const P = { weightKg: 75, heightCm: 172, age: 35, sex: 'female', noCalories: true };
function base(o = {}) { return { profile: { ...P, ...(o.profile || {}) }, plan: o.plan, sessions: [], calm: [], readiness: [], recovery: [], food: { log: [], steps: {} }, fitage: [{ at: at('2026-12-01'), fitnessAge: 33, age: 35 }], ...o.extra }; }
function daily(S, k, { food = true, steps = 9000, check = true, calm = true } = {}) {
  if (food) S.food.log.push({ at: at(k, 8), meal: 'B', kcal: 1, protein: 1, carbs: 0, fat: 0, low: 0, high: 0 }, { at: at(k, 18), meal: 'D', kcal: 1, protein: 1, carbs: 0, fat: 0, low: 0, high: 0 });
  if (steps) S.food.steps[k] = steps;
  if (check) S.readiness.push({ at: at(k, 7), sleepH: 7, sleepQ: 3, fatigue: 3, stress: 3, soreness: 3 });
  if (calm) S.calm.push({ at: at(k, 20) });
}
const train = (S, k) => S.sessions.push({ at: at(k, 17), ex: 'squat', reps: 8, kg: 40 });
const P_ = [];
const persona = (name, note, S) => P_.push({ name, note, S });
{ const S = base({ plan: { days: [1, 3, 5] } }); days.forEach(k => { daily(S, k); if ([1, 3, 5].includes(wd(k))) train(S, k); }); persona('3-day plan, everything done', 'reference', S); }
{ const S = base({ plan: { days: [1, 2, 3, 4, 5] } }); days.forEach(k => { daily(S, k); if (wd(k) >= 1 && wd(k) <= 5) train(S, k); }); persona('5-day plan, everything done', 'same effort, busier plan', S); }
{ const S = base({ plan: { days: [2] } }); days.forEach(k => { daily(S, k); if (wd(k) === 2) train(S, k); }); persona('1-day plan, done', 'beginner / low frequency', S); }
{ const S = base({ plan: { days: [] }, extra: { rehab: { active: { checkins: [2, 4, 6].map(i => ({ at: at(days[i]) })) } } } }); days.forEach(k => daily(S, k)); persona('Rehab only, prescribed sessions done', 'injured member', S); }
{ const S = base({ plan: { days: [] } }); days.forEach(k => daily(S, k)); persona('No training in plan (wellbeing only)', 'training left out, not zero', S); }
{ const S = base({ plan: { days: [1, 3, 5] }, extra: { holdDays: days.slice(0, 4) } }); days.forEach((k, i) => { if (i >= 4) { daily(S, k); if (wd(k) === 5) train(S, k); } }); persona('Ill Mon–Thu (hold), back Fri', 'pause, not punish', S); }
{ const S = base({ plan: { days: [1, 3, 5] } }); days.forEach(k => { daily(S, k); train(S, k); train(S, k); }); S.calm.push(...days.flatMap(k => Array.from({ length: 9 }, () => ({ at: at(k, 21) })))); days.forEach(k => { S.food.steps[k] = 40000; });
  persona('Gamer: trains twice daily, 10 calm a day, 40k steps', 'should not beat the reference', S); }
{ const S = base({ plan: { days: [1, 3, 5] } }); days.forEach(k => { if ([1, 3, 5].includes(wd(k))) train(S, k); }); persona('Trains as planned, logs nothing else', 'training only', S); }
{ const S = base({ plan: { days: [1, 3, 5] }, profile: { stepGoal: 0 } }); days.forEach(k => { daily(S, k, { steps: 0 }); if ([1, 3, 5].includes(wd(k))) train(S, k); }); persona('Wheelchair user, steps not a goal', 'activity left out', S); }
{ const S = base({ plan: { days: [1, 3, 5] } }); days.forEach(k => { daily(S, k); if ([1, 3, 5].includes(wd(k))) train(S, k); }); S.readiness = S.readiness.map(r => ({ ...r, stress: 1, fatigue: 1, soreness: 1, sleepQ: 1 }));
  persona('Same as reference, reports "perfect" wellbeing', 'answers must not change points', S); }
const rows = P_.map(({ name, note, S }) => { const v2 = weekPoints(S, MON, { now: END }); let v1 = null; try { v1 = weekScore(S, new Date(`${MON}T00:00:00+04:00`).getTime(), END).score; } catch {} return { name, note, v1, v2: v2.score, max: v2.eligibleMax }; });
const f = x => x == null ? '–' : (Math.round(x * 10) / 10).toString();
let md = `# Fairness check: current season vs proposed next season\n\nGenerated ${new Date().toISOString().slice(0, 10)} by \`tools/season-fairness.mjs\` from synthetic members (no real data). One week, ${MON} to ${days[6]}, Dubai time.\n\n`;
md += `"Current" is the live weekly score (js/leaderboard.js, after tonight's bug fixes). "Proposed" is version 2 (js/season.js), off until QK publishes the rules. Both are out of 100. "Counted" is how many of the 100 points were open to that person (the rest are left out, not scored as zero).\n\n| Member | Why it matters | Current | Proposed | Counted |\n|---|---|---|---|---|\n`;
for (const r of rows) md += `| ${r.name} | ${r.note} | ${f(r.v1)} | ${f(r.v2)} | ${r.max} |\n`;
const ref = rows[0].v2, bad = rows.filter(r => /Gamer|perfect/.test(r.name) && r.v2 > ref + 1e-9);
md += `\n**Checks:** gaming beats the reference: ${bad.length ? 'YES – fix before publishing' : 'no'}. Same effort on 1-, 3- and 5-day plans scores the same under the proposal: ${new Set(rows.slice(0, 3).map(r => f(r.v2))).size === 1 ? 'yes' : 'no'}.\n`;
const out = process.argv[2]; if (out) writeFileSync(out, md); console.log(md);
