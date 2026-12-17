// 13 Dec 2026 review (training.md T02, T03, T05, T06, T07): regressions for progression, walking, season planning, the
// hybrid adapter and running plans. Run: node tests/review-training-2.test.mjs
import { LIB } from '../js/library.js';
import * as P from '../js/progression.js';
import * as W from '../js/walking.js';
import * as B from '../js/periodise.js';
import * as H from '../js/hybrid.js';
import * as A from '../js/run-adapter.js';
import * as R from '../js/running.js';
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  — ' + extra}`); if (!ok) fails++; };
const at = Date.UTC(2026, 0, 1, 12), day = 864e5, WEEK = 7 * day;

/* ---------- T02 hypertrophy: incomplete days, unknown quality, record order ---------- */
const curl = (i, extra = {}) => ({ ex: 'curl', at: at + i * 60e3, kg: 12, target: 12, reps: 12, ...extra });
const sc3 = { scheme: { lo: 8, hi: 12, sets: 3 } };
let r = P.nextFor(LIB.curl, [curl(0)], sc3);
check('T02 one 12 × 12 set of three, quality unknown: no new weight', r.kg === 12 && r.action !== 'add', JSON.stringify(r));
check('T02 ... and never "Every set hit 12 clean reps"', !/clean/i.test(r.why) && /1 of 3 sets/.test(r.why), r.why);
r = P.nextFor(LIB.curl, [curl(0), curl(1), curl(2)], sc3);
check('T02 all three sets logged by hand at 12: weight goes up (no camera is fine)', r.kg === 13 && r.action === 'add', JSON.stringify(r));
check('T02 ... and the reason does not claim clean reps', !/clean/i.test(r.why) && /wasn't checked/.test(r.why), r.why);
r = P.nextFor(LIB.curl, [0, 1, 2].map(i => curl(i, { good: 12 })), sc3);
check('T02 three camera-checked clean sets: "clean" is earned', r.kg === 13 && /clean/.test(r.why), r.why);
r = P.nextFor(LIB.curl, [curl(0, { planSets: 1 })], sc3);
check('T02 a day deliberately shortened to one set and completed: progresses and shows the basis', r.kg === 13 && /1 set planned that day/.test(r.why), r.why);
check('T02 quality unknown stays unknown in the judgement', P.judge([curl(0)], { reps: 12 }).clean === null && P.judge([curl(0)], { reps: 12 }).quality === 'unknown');
const gm = (kg, i) => ({ kg, ex: 'goodMorning', at: at + i * day, reps: 8, target: 8, good: 8, rir: 2 });
const hist = [gm(30, 0), gm(20, 2)], o = { scheme: { lo: 8, hi: 8, sets: 3 } };
check('T02 reversed record order gives the same result', P.nextFor(LIB.goodMorning, hist, o).kg === P.nextFor(LIB.goodMorning, [...hist].reverse(), o).kg,
  `${P.nextFor(LIB.goodMorning, hist, o).kg} vs ${P.nextFor(LIB.goodMorning, [...hist].reverse(), o).kg}`);
const three = [0, 1, 2].map(i => curl(i, { id: 'c' + i }));
check('T02 a duplicated import (same ids) changes nothing', JSON.stringify(P.nextFor(LIB.curl, [...three, ...three], sc3)) === JSON.stringify(P.nextFor(LIB.curl, three, sc3)));
const shuffled = [three[2], gm(20, 2), three[0], gm(30, 0), three[1]];
check('T02 shuffled order with warm-ups gives the same decision', JSON.stringify(P.nextFor(LIB.curl, [{ ...curl(-1), kg: 6, type: 'W' }, ...shuffled], sc3)) === JSON.stringify(P.nextFor(LIB.curl, three, sc3)));

/* ---------- T03 walking: no data is not zero ---------- */
const blank = W.walkingWeeks({ startedAt: at, days: {} }, at + WEEK)[1];
check('T03 a blank week does not cut next week\'s target', blank.target === W.PLAN.start && blank.change === 'held', JSON.stringify(blank));
check('T03 ... and says why without calling it inactivity', /Nothing was recorded/.test(blank.why) && !/inactive|missed/i.test(blank.why), blank.why);
const zeros = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [W.dayKeyOf(at + i * day), { health: { bouts: 0 } }]));
const zero = W.walkingWeeks({ startedAt: at, days: zeros }, at + WEEK)[1];
check('T03 a full week of recorded zero may lower the target, and says why', zero.target === 3 && zero.change === 'down' && /record shows 0 of 5/.test(zero.why), JSON.stringify(zero));
const two = { [W.dayKeyOf(at)]: { timer: [{ bouts: 1 }] }, [W.dayKeyOf(at + 2 * day)]: { timer: [{ bouts: 1 }] } };
const twoW = W.walkingWeeks({ startedAt: at, days: two }, at + WEEK)[1];
check('T03 two timed walks on two days: too few recorded days to lower the target', twoW.target === 5 && twoW.change === 'held' && /Only 2 days/.test(twoW.why), JSON.stringify(twoW));
const met = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [W.dayKeyOf(at + i * day), { timer: [{ bouts: 1 }] }]));
check('T03 meeting the target still raises it', W.walkingWeeks({ startedAt: at, days: met }, at + WEEK)[1].target === 7);
const dupe = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [W.dayKeyOf(at + i * day), { health: { bouts: 1 }, timer: [{ bouts: 1 }] }]));
check('T03 a watch import and a timer on the same day count once', W.walkingWeeks({ startedAt: at, days: dupe }, at + WEEK)[0].done === 5);

/* ---------- T05 season plan: nothing after the event ---------- */
for (const wk of [0.5, 1, 2, 3, 4, 5, 6]) {
  const event = at + wk * WEEK, blocks = B.seasonPlan({ start: at, event, phase: 'pre' });
  check(`T05 event ${wk} week(s) away: plan ends on the event, taper last and running up to it`, blocks.at(-1).end === event && blocks.at(-1).block === 'taper' && blocks.every(b => b.end <= event) && B.position(blocks, event - 1).block === 'taper',
    JSON.stringify(blocks.map(b => [b.block, b.weeks, (b.end - at) / WEEK])));
  if (wk <= 3) check(`T05 event ${wk} week(s) away: marked as fitted, with a coach-review note`, blocks.every(b => b.fitted) && /coach/.test(blocks[0].review), blocks[0].review);
}
check('T05 12 weeks away: the full sequence, not marked as fitted', B.seasonPlan({ start: at, event: at + 12 * WEEK, phase: 'pre' }).map(b => b.block).join() === 'strengthSpeed,speedStrength,speed,taper' && !B.seasonPlan({ start: at, event: at + 12 * WEEK, phase: 'pre' })[0].fitted);

/* ---------- T06 hybrid: easier weeks change the sets; the adapter keeps the baseline ---------- */
const sets = x => x.items.reduce((n, it) => n + it[1], 0);
for (const goal of ['strength', 'muscle', 'general']) {
  const f = opts => H.gymSessions(goal, 2, opts).map(sets);
  check(`T06 ${goal}: lighter and taper weeks have fewer sets than a normal week`, f({ deload: true }).every((n, i) => n < f({})[i]) && f({ taper: true }).every((n, i) => n < f({})[i]), JSON.stringify([f({}), f({ deload: true }), f({ taper: true })]));
}
const hw = H.hybridWeek({ week: 1, side: { kind: 'gym', goal: 'strength', days: 2 }, run: { goal: 'k10', days: 3 } });
const heavy = d => d.items.find(x => x.kind === 'gym' && x.hard), tday = hw.days.find(heavy);
if (tday) { const after = heavy(H.adjustDay(hw, tday.dow, 'adjust').week.days[tday.dow]);
  check('T06 "one set fewer" really takes a set off each lift', after.items.every((it, i) => it[1] === Math.max(1, heavy(tday).items[i][1] - 1)) && sets(after) < sets(heavy(tday))); }
const SH = { profile: { age: 44 }, run: { plan: { id: 'k10', days: 3, startedAt: at, weeklyKm: 9, longestKm: 3, slower: true } } };
const direct = R.runningWeek(SH, 1, { now: at }), viaAdapter = A.runWeek('k10', { week: 1, days: 3, S: SH });
check('T06 the adapter keeps the saved gentler 10K plan (same km as the running engine)', viaAdapter.engine === 'runningWeek' && Math.abs(viaAdapter.sessions.reduce((a, s) => a + s.km, 0) - direct.km) < 0.05, `${viaAdapter.sessions.reduce((a, s) => a + s.km, 0)} vs ${direct.km}`);
check('T06 two speed days give two sessions', A.runWeek('speed', { days: 2 }).sessions.length === 2);

/* ---------- T07 running: opening-week caps and the long run's place ---------- */
let over = [];
for (const id of ['k5', 'k10', 'half', 'marathon', 'general', 'base']) for (const L of [2, 3, 4, 5, 8, 12]) {
  const pl = R.plan(id, { days: 3, longest30Km: L, weeklyKm: L * 3 });
  for (const s of pl.weeks[0].sessions) if (!R.sessionOk(s.km, L)) over.push(`${id}/${L}: ${s.type} ${s.km}`);
}
check('T07 no opening-week run above the engine\'s own sessionOk limit (36 fixtures)', !over.length, over.join('; '));
check('T07 a too-short longest run says the plan may not suit yet', /short for this plan/.test(R.plan('k5', { days: 3, longest30Km: 2, weeklyKm: 6 }).notes.join(' ')) && R.plan('k5', { days: 3, longest30Km: 2, weeklyKm: 6 }).shortStart);
let longBad = 0, notLast = 0, hardBad = 0;
for (let i = 0; i < 365; i++) {
  const startedAt = at + i * day, S = { profile: { age: 35 }, run: { plan: { id: 'k10', days: 3, weekdays: [2, 4, 6], startedAt, weeklyKm: 18, longestKm: 8 } } };
  const seq = [];
  for (let w = 1; w <= 5; w++) { const runs = R.runningWeek(S, w, { now: startedAt }).days.flatMap(d => d.items.filter(s => s.kind === 'run').map(s => ({ at: d.at, type: s.type, band: s.band }))); if (runs.at(-1)?.type !== 'long') notLast++; seq.push(...runs); }
  for (let k = 0; k + 1 < seq.length; k++) { const gap = Math.round((seq[k + 1].at - seq[k].at) / day); if (seq[k].type === 'long' && gap <= 1) longBad++; if (seq[k].band !== 'easy' && seq[k + 1].band !== 'easy' && gap <= 1) hardBad++; }
}
check('T07 all 365 start dates: the long run is the last run of each 7-day window (was 209 of 365 wrong)', notLast === 0, notLast);
check('T07 all 365 start dates: never a run the day after the long run, never hard days back to back', longBad === 0 && hardBad === 0, `${longBad} / ${hardBad}`);
for (const nd of [4, 5]) {
  let bad = 0; for (let i = 0; i < 365; i++) { const startedAt = at + i * day, S = { profile: { age: 35 }, run: { plan: { id: 'half', days: nd, startedAt, weeklyKm: 30, longestKm: 10 } } };
    const seq = []; for (let w = 1; w <= 5; w++) seq.push(...R.runningWeek(S, w, { now: startedAt }).days.flatMap(d => d.items.filter(s => s.kind === 'run').map(s => ({ at: d.at, type: s.type, band: s.band }))));
    for (let k = 0; k + 1 < seq.length; k++) { const gap = Math.round((seq[k + 1].at - seq[k].at) / day); if ((seq[k].type === 'long' && gap <= 1) || (seq[k].band !== 'easy' && seq[k + 1].band !== 'easy' && seq[k].type !== 'long' && gap <= 1)) bad++; } }
  check(`T07 ${nd} runs a week, all 365 start dates: no run the day after the long run, no hard days back to back`, bad === 0, bad);
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
