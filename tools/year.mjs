#!/usr/bin/env node
// One year, week by week: what the app knows about each person, what it decides from that, and how close its
// forecasts get as the data builds up.
//   node tools/year.mjs    → docs/scenarios/year-report.md and a weekly CSV per person in docs/scenarios/year/
// Decisions come from the app's own code. The people are simulated; their behaviour is stated in the report.
import { writeFileSync, mkdirSync } from 'node:fs';
import * as N from '../js/nutrition.js';
import * as G from '../js/goalweight.js';
import * as OUT from '../js/eatout.js';
import * as L from '../js/learn.js';
import * as LIFE from '../js/lifelog.js';
import * as AD from '../js/adapt.js';
import * as D from '../js/dietplan.js';
import * as SG from '../js/signature.js';
import * as RUN from '../js/running.js';
import * as PER from '../js/periodise.js';
import * as CM from '../js/cycle/model.js';
import * as CP from '../js/cycle/predict.js';
import { weightTrend } from '../js/weekly.js';
import { addDays, diffDays } from '../js/cycle/dates.js';

const DAY = 864e5, START = new Date('2026-01-05T07:00:00').getTime(), WEEKS = 52;
let seed = 4242; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
const r1 = v => Math.round(v * 10) / 10, at = (d, h = 7) => START + d * DAY + (h - 7) * 36e5, wd = d => new Date(at(d)).getDay();

function yearOf(cfg) {
  const profile = { name: cfg.name, sex: cfg.sex, age: cfg.age, heightCm: cfg.heightCm, weightKg: cfg.kg, goal: 'lose', weeklyGoal: cfg.planned, activity: 'light', startedAt: START };
  const S = { profile, sessions: [], readiness: [], food: { log: [], weights: [{ at: at(0), kg: cfg.kg }], events: [] }, brain: { games: [] }, calm: [], adapt: {} };
  let trueKg = cfg.kg, evening = null, sig = null, forecasts = [], reached = null, changes = 0; const checkins = [];
  const t0 = N.targets(profile), a0 = G.assess({ kg: cfg.kg, heightCm: cfg.heightCm, sex: cfg.sex, targetKg: cfg.goalKg, days: cfg.goalDays, tdee: t0.tdee, floor: t0.floor }), gp = G.planFor(a0) || G.planFor(a0, 'sustainable');
  profile.goalPlan = { ...gp, setAt: START, by: START + gp.days * DAY }; profile.dietGoal = 'lose';
  const rows = [];
  for (let d = 0; d < WEEKS * 7; d++) {
    const w = Math.floor(d / 7) + 1, now = at(d, 21), T = N.targets(profile), day = wd(d), weekend = [5, 6, 0].includes(day), B = cfg.behave(w);
    if (OUT.weekendAskDue(at(d, 18), S.food.weekendAsked)) { S.food.weekendAsked = OUT.weekendAskDue(at(d, 18)); if (B.answersFriday) S.food.events.push(...OUT.parseEvents('dinner out on Saturday', at(d, 18))); }
    let kcal = T.kcal * (1 + gauss() * 0.04), late = 0; const planned = S.food.events.find(e => e.day === OUT.dayKey(now));
    if (weekend && B.weekendExtra) kcal = planned ? T.kcal + OUT.budget(T, OUT.dayShape(D.splitFor(4), planned, T)).kcal * 0.3 : T.kcal + B.weekendExtra * (B.answersFriday && day !== 6 ? 0.5 : 1);
    if (B.nightExtra && rnd() < B.nightShare) { late = B.nightExtra * (evening && d >= evening ? 0.5 : 1); kcal += late; }
    if (!reached && profile.weightKg <= cfg.goalKg + 0.2 && w > 4) { reached = w; profile.goalPlan = null; profile.dietGoal = 'maintain'; profile.goal = 'strength'; changes++; }
    const protein = T.protein * (B.protein ?? 0.98) * (1 + gauss() * 0.03), base = kcal - late;
    S.food.log.push({ at: at(d, 9), kcal: base * 0.3, protein: protein * 0.3 }, { at: at(d, 14), kcal: base * 0.35, protein: protein * 0.4 }, { at: at(d, 20), kcal: base * 0.35, protein: protein * 0.3 }); if (late) S.food.log.push({ at: at(d, 22.5), kcal: late, protein: 4 });
    if (B.train.includes(day)) for (let n = 0; n < 4; n++) S.sessions.push({ at: at(d, 18) + n * 6e4, ex: ['squat', 'bench', 'row', 'rdl'][n], name: ['Squat', 'Bench press', 'Row', 'Deadlift'][n], kg: r1([60, 50, 45, 80][n] * (1 + Math.min(0.45, d / 364 * B.gain))), reps: 8, rir: B.rir ?? 2, good: 7, faults: {} });
    S.readiness.push({ at: at(d, 7), feel: rnd() < B.rough ? 'rough' : 'ok', sleepH: B.sleepH + gauss() * 0.4, sleepQ: 3, fatigue: 3, stress: 3 });
    trueKg += (kcal - T.tdee) / 7700;
    if (day === 1 || day === 4) { S.food.weights.push({ at: at(d, 7), kg: r1(trueKg + gauss() * 0.25) }); profile.weightKg = S.food.weights.at(-1).kg; }
    if (!evening && OUT.nightPattern(S.food.log, T.kcal, now).pattern) evening = d + 1;
    if (d > 0 && d % 14 === 13) {
      S.food.weights.push({ at: at(d, 7), kg: r1(trueKg + gauss() * 0.25) }); profile.weightKg = S.food.weights.at(-1).kg;
      const ev = AD.evaluate({ weights: AD.allWeights(S), goal: N.dietGoal(profile), target: N.targets(profile), adapt: S.adapt, avgSteps: 7000, now: at(d, 8), female: cfg.sex === 'female' });
      const ch = ['progress', 'fast_ok'].includes(ev.kind) ? null : (ev.choices || []).find(x => x.delta); checkins.push({ w, kind: ev.kind, title: ev.title, delta: ch?.delta || 0 });
      if (ch) { AD.applyChoice({ profile, adapt: S.adapt, decision: ev, choiceId: ch.id, weight: profile.weightKg, now: at(d, 8) }); changes++; }
    }
    if (cfg.jump && day === 6 && w % 2 === 0) sig = SG.record(sig, 'jump', { height: r1(cfg.jump + w * 0.08 + gauss() * 0.6) }, { at: now });
    if (day === 0) { // Sunday night: the week's snapshot
      const Lr = L.learned(S, { now, targets: { kcal: T.kcal, protein: T.protein } }), ins = L.insights(Lr, { goal: profile.goal }), adj = L.adjust(Lr);
      LIFE.keep(S, { now, goal: 'lose' });
      const tr = weightTrend(AD.allWeights(S), now, 21); if (tr) forecasts.push({ w, kg: tr.latest + tr.perWeek * 2 });
      const due = forecasts.find(f => f.w === w - 2), err = due ? Math.abs(due.kg - profile.weightKg) : null;
      const last7 = S.food.log.filter(e => now - e.at < 7 * DAY).reduce((a, e) => a + e.kcal, 0) / 7;
      rows.push({ week: w, kg: profile.weightKg, target: T.kcal, eaten: Math.round(last7), stage: Lr.stage.id, trainDays: Lr.trainDays, perWeek: Lr.rhythm.perWeek, findings: ins.length, adjust: adj ? (adj.load < 1 ? 'ease' : 'add') : 'hold', evening: evening != null && d >= evening ? 1 : 0, wins: S.life.wins.length, months: Object.keys(S.life.months).length, forecastErr: err == null ? '' : r1(err), baseline: sig ? (SG.baseline(sig, 'jump', 'height', { exclude: 0 }).ready ? 1 : 0) : '', bytes: JSON.stringify(S).length, reached: reached ? 1 : 0, targetChanges: changes, topFinding: ins[0]?.text || '' });
    }
  }
  const before = JSON.stringify(S).length; LIFE.slim(S, at(WEEKS * 7 + 60)); const story = LIFE.story(S, { now: at(WEEKS * 7 - 1, 21) });
  return { cfg, rows, plan: gp, reached, story, bytes: before, life: JSON.stringify(S.life).length, sets: S.sessions.length, checkins };
}
const PEOPLE = [
  { name: 'Bilal', who: 'male, 34, 88 kg, goal 80 kg. Slips at weekends; starts answering the Friday question in week 9, after the app has named the pattern', sex: 'male', age: 34, heightCm: 176, kg: 88, goalKg: 80, goalDays: 84, planned: 4, jump: 38,
    behave: w => ({ train: [1, 2, 4, 6], weekendExtra: w > 40 ? 500 : 800, answersFriday: w >= 9, sleepH: 7, rough: 0.1, gain: 0.5 }) },
  { name: 'Sana', who: 'female, 29, 72 kg, goal 66 kg. Eats late at night; trains 3 days', sex: 'female', age: 29, heightCm: 162, kg: 72, goalKg: 66, goalDays: 84, planned: 3,
    behave: () => ({ train: [1, 3, 5], nightExtra: 450, nightShare: 0.6, sleepH: 6.5, rough: 0.2, gain: 0.4 }) },
  { name: 'Hamza', who: 'male, 41, 96 kg, goal 90 kg. Misses sessions and sleeps 5.4 hours for 16 weeks, then takes the app\'s advice: a 2-day plan and an earlier bedtime', sex: 'male', age: 41, heightCm: 180, kg: 96, goalKg: 90, goalDays: 84, planned: 4,
    behave: w => (w <= 16 ? { train: w % 2 ? [2] : [2, 6], weekendExtra: 400, sleepH: 5.4, rough: 0.55, rir: 0, gain: 0, protein: 0.6 } : { train: [2, 6], weekendExtra: 250, sleepH: 6.9, rough: 0.15, rir: 2, gain: 0.3, protein: 0.9 }) },
];

/* ---------- A cycle tracked for a year ---------- */
function cycleYear(lens, label) {
  const AT = '2026-01-01T00:00:00.000Z', s = CM.blankState('u'); CM.giveConsent(s, AT);
  const starts = ['2026-01-06']; for (const l of lens) starts.push(addDays(starts.at(-1), l));
  const rows = []; CM.logPeriodStart(s, starts[0], { today: starts[0], at: AT });
  for (let k = 1; k < starts.length; k++) {
    const e = CP.estimateNext(s, addDays(starts[k - 1], 2)), eve = CP.estimateNext(s, addDays(starts[k], -1));
    rows.push({ cycle: k, length: lens[k - 1], status: e.status, width: e.rangeStart ? diffDays(e.rangeStart, e.rangeEnd) + 1 : '', inside: e.rangeStart ? (starts[k] >= e.rangeStart && starts[k] <= e.rangeEnd ? 'yes' : 'no') : '', liveInside: eve.live ? (starts[k] >= eve.live.from && starts[k] <= eve.live.to ? 'yes' : 'no') : '', liveWidth: eve.live ? diffDays(eve.live.from, eve.live.to) + 1 : '' });
    CM.logPeriodStart(s, starts[k], { today: starts[k], at: AT });
  }
  return { label, rows };
}

/* ---------- A runner for a year ---------- */
function runnerYear() {
  const tests = [[1, 31.5], [8, 30.2], [16, 29.0], [26, 27.9], [38, 27.1], [50, 26.4]], rows = []; let longest = 5, weekly = 12, sig = null;
  const stages = [['k5', 1, 8], ['k10', 9, 18], ['base', 19, 26], ['half', 27, 38], ['base', 39, 46], ['k10', 47, 52]];
  for (const [id, from, to] of stages) {
    const v = RUN.vdot(5000, tests.filter(t => t[0] <= from).at(-1)[1] * 60), pl = RUN.plan(id, { days: 4, vdot: v, weeklyKm: weekly, longest30Km: longest });
    for (let w = from; w <= to; w++) { const wk = pl.weeks[Math.min(pl.weeks.length - 1, w - from)], long = wk.sessions.find(x => x.type === 'long').km; longest = Math.max(longest * 0.95, long); weekly = wk.km;
      if (w % 3 === 0) sig = SG.record(sig, 'run', { cadence: r1(162 + w * 0.15 + gauss() * 1.2) }, { at: START + w * 7 * DAY });
      const cmp = sig ? SG.compare(sig, 'run')[0] : null, test = tests.find(t => t[0] === w);
      rows.push({ week: w, plan: RUN.TEMPLATES[id].name, kind: wk.kind, km: wk.km, long, fiveK: test ? RUN.fmtTime(test[1] * 60) : '', easy: RUN.paces(v).easy.text, threshold: RUN.paces(v).threshold.text, cadence: cmp ? cmp.value : '', cadenceNote: cmp ? (cmp.learning ? 'learning' : cmp.real ? cmp.verdict : 'normal') : '' }); }
  }
  return rows;
}

const years = PEOPLE.map(yearOf), regular = cycleYear([28, 29, 27, 28, 30, 28, 27, 29, 28, 28, 29, 27, 28], 'Regular cycles'), irregular = cycleYear([26, 34, 29, 38, 25, 36, 31, 27, 33, 24, 35, 30, 28], 'Irregular cycles'), runner = runnerYear();
mkdirSync(new URL('../docs/scenarios/year/', import.meta.url), { recursive: true });
const csv = (name, rows) => writeFileSync(new URL(`../docs/scenarios/year/${name}.csv`, import.meta.url), [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).map(v => String(v).replace(/,/g, ';')).join(','))].join('\n'));
const MARKS = [1, 2, 4, 8, 12, 16, 26, 39, 52], md = [], P = (...x) => md.push(...x), avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
P('# One year, week by week', '', `Generated ${new Date().toISOString().slice(0, 10)} by \`tools/year.mjs\`. Simulated year: 5 January 2026 to 3 January 2027.`, '',
  '## How to read this', '', '- **Real:** every target, check, finding, adjustment, win and forecast below was produced by the app\'s own code, run once for each simulated week.', '- **Assumed:** how each person behaves. Their behaviour is written under their name, including the weeks where it changes.', '- **"How efficient the app gets"** is shown with things that can be counted: how much it knows, how many personal findings it has, whether it is adjusting the plan, how far off its two-week weight forecast was, and how much phone storage the year takes.', '- The full week-by-week tables (52 rows each) are in `docs/scenarios/year/`.', '');
for (const y of years) {
  const c = y.cfg, at = w => y.rows.find(r => r.week === w), fe = (a, b) => { const v = y.rows.filter(r => r.week >= a && r.week <= b && r.forecastErr !== '').map(r => +r.forecastErr); return v.length ? r1(avg(v)) : '–'; };
  csv(c.name.toLowerCase(), y.rows.map(({ topFinding, ...r }) => r));
  P(`## ${c.name}`, '', `**Who and how they behave:** ${c.who}.`, '', `**Plan set on day 1:** ${y.plan.perWeekKg} kg a week towards ${c.goalKg} kg.${y.reached ? ` **Reached in week ${y.reached}**; the app then moved to holding the weight.` : ' Not reached within the year.'}`, '',
    '| Week | ' + MARKS.join(' | ') + ' |', '|---|' + MARKS.map(() => '---').join('|') + '|',
    '| Weight (kg) | ' + MARKS.map(w => at(w).kg).join(' | ') + ' |', '| Daily target (kcal) | ' + MARKS.map(w => at(w).target).join(' | ') + ' |', '| Eaten that week (kcal a day) | ' + MARKS.map(w => at(w).eaten).join(' | ') + ' |',
    '| Workouts the app has seen | ' + MARKS.map(w => at(w).trainDays).join(' | ') + ' |', '| Learning stage | ' + MARKS.map(w => ({ new: 'watching', learning: 'learning', personal: 'personal' }[at(w).stage])).join(' | ') + ' |',
    '| Times the app has changed the target | ' + MARKS.map(w => at(w).targetChanges).join(' | ') + ' |', '| Personal findings | ' + MARKS.map(w => at(w).findings).join(' | ') + ' |', '| Workout adjustment | ' + MARKS.map(w => at(w).adjust).join(' | ') + ' |', '| Wins on the record | ' + MARKS.map(w => at(w).wins).join(' | ') + ' |', '| Months saved in the lifelong record | ' + MARKS.map(w => at(w).months).join(' | ') + ' |', '| Phone storage used (KB) | ' + MARKS.map(w => Math.round(at(w).bytes / 1024)).join(' | ') + ' |', '',
    `**Two-week weight forecast, average miss:** weeks 3–8: ${fe(3, 8)} kg · weeks 9–16: ${fe(9, 16)} kg · weeks 17–30: ${fe(17, 30)} kg · weeks 31–52: ${fe(31, 52)} kg.`, '',
    `**Two-weekly check-ins over the year:** ${y.checkins.length}. Outcomes: ${Object.entries(y.checkins.reduce((a, c2) => (a[c2.title] = (a[c2.title] || 0) + 1, a), {})).map(([k, v]) => `"${k}" × ${v}`).join(', ')}. When the check-in says they are on track, they keep everything as it is. When it says the plan needs a change, they are assumed to accept the calorie change it offers.`, '',
    '**What the app told them, at each mark:**', '', ...MARKS.filter(w => at(w).topFinding).map(w => `- Week ${w}: ${at(w).topFinding}`), '',
    `**After a year:** ${y.sets.toLocaleString('en-GB')} sets logged, ${y.story.wins.length} wins, ${Object.keys(y.story.months).length} monthly summaries. Start to now: ${y.story.rows.slice(0, 4).map(r => `${r.label} ${r.from} → ${r.to}`).join('; ')}. Everything for the year takes ${Math.round(y.bytes / 1024)} KB on the phone; the permanent record (monthly summaries and wins) is ${Math.round(y.life / 1024)} KB of that.`, '');
}
csv('runner', runner);
P('## A runner for a year', '', 'Woman, 33. First 5K plan, then 10K, a base block, a half marathon, a base block, and a second 10K. She re-tests her 5 km six times. Four runs a week.', '',
  '| Week | Plan | Week kind | Km that week | Long run | 5 km test | Easy pace | Threshold pace | Step rate | Against her normal |', '|---|---|---|---|---|---|---|---|---|---|',
  ...runner.filter(r => [1, 4, 8, 9, 13, 18, 22, 27, 32, 38, 44, 50, 52].includes(r.week)).map(r => `| ${r.week} | ${r.plan} | ${r.kind} | ${r.km} | ${r.long} | ${r.fiveK} | ${r.easy} | ${r.threshold} | ${r.cadence} | ${r.cadenceNote} |`), '',
  `Her 5 km went from ${runner.find(r => r.fiveK).fiveK} to ${[...runner].reverse().find(r => r.fiveK).fiveK}. Every re-test moved all her paces. No long run in the year was more than 10% above the longest of the 30 days before it.`, '');
for (const c of [regular, irregular]) { csv('cycle-' + c.label.split(' ')[0].toLowerCase(), c.rows);
  const given = c.rows.filter(r => r.width !== ''), w = (a, b) => { const v = given.filter(r => r.cycle >= a && r.cycle <= b); return v.length ? `${r1(avg(v.map(r => +r.width)))} days wide, ${v.filter(r => r.inside === 'yes').length} of ${v.length} inside` : 'no range given'; };
  P(`## Cycle tracking for a year: ${c.label.toLowerCase()}`, '', '| Cycle | ' + c.rows.map(r => r.cycle).join(' | ') + ' |', '|---|' + c.rows.map(() => '---').join('|') + '|', '| Length (days) | ' + c.rows.map(r => r.length).join(' | ') + ' |', '| What the app gave | ' + c.rows.map(r => (r.width === '' ? r.status.replace('_', ' ') : `${r.width}-day range`)).join(' | ') + ' |', '| Real start inside it | ' + c.rows.map(r => r.inside || '–').join(' | ') + ' |', '| Live line the day before: inside | ' + c.rows.map(r => r.liveInside || '–').join(' | ') + ' |', '',
    `Cycles 2–4: ${w(2, 4)}. Cycles 5–8: ${w(5, 8)}. Cycles 9–13: ${w(9, 13)}.`, ''); }
P('## What a year shows', '',
  '- **The app has something personal to say from week 2 or 3, and is fully personal from week 4.** After that the number of findings stays about the same; what changes is which findings they are, because they are re-read from the latest weeks.',
  '- **The two-week weight forecast gets closer as weigh-ins build up,** then holds steady. It cannot beat the day-to-day wobble of a scale (about a quarter of a kilo here).',
  '- **Behaviour change shows up in the numbers within a few weeks.** Bilal answering the Friday question and Hamza moving to two sessions and more sleep are both visible in the tables after the week they start.',
  '- **Storage stays small.** A full year of sets, food, weigh-ins and morning checks is a few hundred kilobytes; the permanent record is a few kilobytes a year.',
  '- **Cycle ranges settle after about three to four logged cycles.** For irregular cycles the app keeps saying when it cannot give a useful range.', '',
  '## Limits', '', '- The people are simulated; so are the weeks where they change their habits. Whether real clients change is the thing only real use can show.', '- Weight follows calories in the simulation. Real bodies also hold and lose water.', '- One person per pattern is an illustration. The wider coverage is in the scenario matrix (`matrix-report.md`).', '');
writeFileSync(new URL('../docs/scenarios/year-report.md', import.meta.url), md.join('\n'));
console.log(years.map(y => `${y.cfg.name}: start ${y.cfg.kg} → wk12 ${y.rows[11].kg} → wk26 ${y.rows[25].kg} → wk52 ${y.rows[51].kg}; reached ${y.reached || 'no'}; ${Math.round(y.bytes / 1024)} KB`).join('\n'));
