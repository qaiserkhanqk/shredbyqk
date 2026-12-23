// js/train-rx.js: what each prescriptive training rule does once signed (build 2, 23 Dec 2026).
// `stub` below is a TEST-ONLY reviewer. It is passed in as an argument and never touches REVIEWED in
// js/train-guard.js. This file fails if that register is no longer empty without this test being updated by a person.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as TG from '../js/train-guard.js';
import * as TRX from '../js/train-rx.js';
import { rxHtml } from '../js/train-rx-ui.js';
import { LIB } from '../js/library.js';

let n = 0; const t = (name, f) => { f(); n++; };
const NOW = new Date(2026, 11, 23, 18).getTime(), DAY = 864e5;
const stub = id => true, only = (...ids) => id => ids.includes(id); // test-only reviewers
const mk = (flags = [], extra = {}) => ({ profile: { healthFlags: flags, age: 40, ...extra.profile }, sessions: extra.sessions || [], runs: [], trainRx: extra.trainRx, rehab: extra.rehab });
const rx = (S, o = {}) => TRX.prescriptions(S, { now: NOW, ...o });
const act = (S, id, o = {}) => rx(S, { approved: stub, ...o }).acting.find(a => a.id === id);
const WORDS = /accurate|validated|diagnos|\btreat|\bcure|unlock|elevate|revolutionise|game-changer|BMI/i;

t('the real register is empty: no prescriptive rule is approved, and nothing acts', () => {
  for (const id of TRX.RX_IDS) assert.equal(TG.ruleApproved(id), false, id);
  assert.equal(TRX.RX_IDS.length, 8);
  for (const f of [['bp'], ['cardiac', 'exerciseCleared'], ['diabetes', 'insulin'], ['pregnant'], ['osteoporosis'], ['arthritis'], []]) {
    const S = mk(f, { profile: { age: f.length ? 40 : 70 } }), pr = rx(S), g0 = TG.conditionGuards(S), g = TRX.guardsWith(g0, pr);
    assert.equal(pr.acting.length, 0); assert.ok(pr.waiting.length >= 1, f.join());
    assert.equal(g.minReps, g0.minReps); assert.equal(g.noAdd, g0.noAdd); assert.equal(g.noMax, g0.noMax);
    assert.deepEqual(TRX.avoidWith(g0.avoid(LIB), LIB, pr).sort(), g0.avoid(LIB).sort());
    const items = [['squat', 3, '5']]; assert.equal(TRX.addBalance(items, LIB, pr), items);
    assert.equal(TRX.powerLine(pr), ''); assert.equal(rxHtml(pr, { S }), '');
  }
  const src = fs.readFileSync(new URL('../js/train-guard.js', import.meta.url), 'utf8');
  assert.match(src, /const REVIEWED = Object\.freeze\(\{ \/\*[^*]*\*\/ \}\);/); // still only the commented example
});

t('one signature switches on one rule and no other', () => {
  const S = mk(['bp', 'arthritis']);
  const pr = rx(S, { approved: only('bp.aerobic-dose') });
  assert.deepEqual(pr.acting.map(a => a.id), ['bp.aerobic-dose']); assert.deepEqual(pr.waiting, ['arthritis.dose']);
});

t('a rule never acts for someone it does not apply to, signed or not', () => {
  assert.equal(rx(mk([]), { approved: stub }).acting.length, 0);
});

t('blood pressure: 30 minutes on most days, counted from what was logged', () => {
  const sessions = [0, 1, 2].map(d => ({ at: NOW - d * DAY, ex: 'walk', name: 'Walk', reps: 1, mins: 35 })).concat([{ at: NOW - 3 * DAY, ex: 'walk', name: 'Walk', reps: 1, mins: 20 }, { at: NOW - 9 * DAY, ex: 'walk', name: 'Walk', reps: 1, mins: 60 }]);
  const a = act(mk(['bp'], { sessions }), 'bp.aerobic-dose');
  assert.match(a.lines[0], /30 minutes of moderate activity on most days/);
  assert.equal(a.progress.done, 3); assert.match(a.progress.text, /3 days with 30 minutes or more/); // the 20-minute day and last week do not count
});

t('heart: waits for clearance; then 2 strength days, 8 reps or more, no added sets, no all-out tests', () => {
  const no = act(mk(['cardiac']), 'cardiac.resistance-dose');
  assert.match(no.title, /waiting for your cardiologist/); assert.deepEqual(no.builder, {});
  const S = mk(['cardiac', 'exerciseCleared'], { sessions: [0, 2, 4].map(d => ({ at: NOW - d * DAY, ex: 'squat', name: 'Squat', reps: 10, kg: 40 })) });
  const pr = rx(S, { approved: stub }), a = pr.acting.find(x => x.id === 'cardiac.resistance-dose');
  assert.equal(a.builder.strengthDaysMax, 2); assert.equal(a.progress.over, true); assert.match(a.progress.text, /3 strength days logged.*Your plan is 2/);
  const g0 = TG.conditionGuards(S), g = TRX.guardsWith(g0, pr);
  assert.equal(g0.minReps, 0);                     // cleared: the safer rule has stepped back
  assert.equal(g.minReps, TG.MIN_REPS); assert.equal(g.noAdd, true); assert.equal(g.noMax, true); // the signed rule keeps it moderate
  const heavy = Object.values(LIB).find(x => (x.kind || 'gym') === 'gym' && !x.rehab && !['Bodyweight', 'No equipment', 'Band'].includes(x.equipment));
  assert.equal(TG.moderateItems([[heavy.id, 3, '5']], LIB, g)[0][2], TG.MOD_REPS);
});

t('diabetes: the app shows her team\'s amounts and never sets one', () => {
  const S = mk(['diabetes', 'insulin']), a = act(S, 'diabetes.carb-plan');
  assert.equal(a.needsInput, true); assert.match(a.lines.join(' '), /never sets carbohydrate or insulin amounts/);
  assert.doesNotMatch(a.lines.join(' '), /\d+\s?(g|grams|mmol|mg|units)\b/);
  const b = act(mk(['diabetes', 'insulin'], { trainRx: { diabetes: { before: '15 g if under 7', during: '30 g an hour' } } }), 'diabetes.carb-plan');
  assert.equal(b.needsInput, false); assert.ok(b.lines.includes('Before exercise: 15 g if under 7')); assert.match(b.lines.at(-1), /your diabetes team gave you/);
});

t('pregnancy: about 150 minutes a week; the week comes from Cycle when given', () => {
  const S = mk(['pregnant'], { sessions: [{ at: NOW - DAY, ex: 'walk', name: 'Walk', reps: 1, mins: 40 }, { at: NOW - 2 * DAY, ex: 'v', name: 'Class', reps: 0, secs: 1800 }] });
  const a = act(S, 'pregnancy.weekly-dose', { pregnancyWeek: 22 });
  assert.match(a.title, /week 22/); assert.match(a.progress.text, /70 of about 150 minutes/);
  assert.match(act(S, 'pregnancy.weekly-dose').title, /^Pregnancy: your weekly plan$/);
  assert.match(TRX.weekNote(22), /week 22.*whole pregnancy/); assert.equal(TRX.weekNote(null), '');
});

t('pregnancy week never relaxes anything by itself; only the separate signed rule does, and only under 14 weeks', () => {
  const S = mk(['pregnant']), g0 = TG.conditionGuards(S), base = g0.avoid(LIB).sort();
  for (const wk of [6, 13, 14, 30, null]) {
    assert.deepEqual(TRX.avoidWith(g0.avoid(LIB), LIB, rx(S, { pregnancyWeek: wk })).sort(), base, `unsigned, week ${wk}`);
    assert.deepEqual(TRX.avoidWith(g0.avoid(LIB), LIB, rx(S, { pregnancyWeek: wk, approved: only('pregnancy.weekly-dose') })).sort(), base);
  }
  const early = TRX.avoidWith(g0.avoid(LIB), LIB, rx(S, { pregnancyWeek: 10, approved: only('pregnancy.by-week') }));
  assert.ok(early.length < base.length);                                       // lying-on-the-back moves come back
  const back = base.filter(id => !early.includes(id)).map(id => LIB[id]);
  assert.ok(back.length > 0 && back.every(x => x.kind !== 'plyo' && x.kind !== 'olympic' && !/jump|burpee|sprint/i.test(x.name)), back.map(x => x.name).join());
  for (const wk of [14, 30, null]) assert.deepEqual(TRX.avoidWith(g0.avoid(LIB), LIB, rx(S, { pregnancyWeek: wk, approved: only('pregnancy.by-week') })).sort(), base, `signed, week ${wk}`);
  const g = TRX.guardsWith(g0, rx(S, { pregnancyWeek: 10, approved: stub }));
  assert.equal(g.minReps, g0.minReps); assert.equal(g.noMax, true); assert.equal(g.noAdd, true); // the rest of the safer rule is untouched
});

t('bone health: no "no fracture" answer means the careful option; balance work is added', () => {
  const S = mk(['osteoporosis']), pr = rx(S, { approved: stub }), a = pr.acting.find(x => x.id === 'osteoporosis.loading');
  assert.equal(a.needsInput, true); assert.equal(a.builder.noImpact, true); assert.match(a.lines.join(' '), /keep impact to brisk walking/);
  const g0 = TG.conditionGuards(S), av = TRX.avoidWith(g0.avoid(LIB), LIB, pr);
  assert.ok(av.length > g0.avoid(LIB).length); assert.ok(Object.values(LIB).filter(x => x.kind === 'plyo').every(x => av.includes(x.id)));
  const no = rx(mk(['osteoporosis'], { trainRx: { spineFracture: false } }), { approved: stub });
  assert.equal(no.acting[0].builder.noImpact, false); assert.deepEqual(TRX.avoidWith(g0.avoid(LIB), LIB, no).sort(), g0.avoid(LIB).sort());
  const yes = rx(mk(['osteoporosis'], { trainRx: { spineFracture: true } }), { approved: stub });
  assert.equal(yes.acting[0].builder.noImpact, true); assert.equal(yes.acting[0].needsInput, false);
  const items = [['squat', 3, '8']], out = TRX.addBalance(items, LIB, pr), hasBal = Object.values(LIB).some(x => /balance|single-leg stand|tandem/i.test(x.name));
  if (hasBal) { assert.equal(out.length, 2); assert.match(LIB[out[1][0]].name, /balance|single-leg stand|tandem/i); assert.equal(TRX.addBalance(out, LIB, pr), out); } else assert.equal(out, items);
});

t('arthritis and age 65+: a weekly plan, counts, and the fast lighter set', () => {
  const a = act(mk(['arthritis'], { sessions: [{ at: NOW - DAY, ex: 'squat', name: 'Squat', reps: 10, kg: 20 }] }), 'arthritis.dose');
  assert.equal(a.progress.done, 1); assert.match(a.progress.text, /0 aerobic days and 1 strength day/);
  const pr = rx(mk([], { profile: { age: 70 } }), { approved: stub }), o = pr.acting.find(x => x.id === 'older.power-balance');
  assert.ok(o.builder.addBalance && o.builder.powerSet); assert.match(TRX.powerLine(pr), /30 to 70% of your best/);
});

t('the card: plain words, short sentences, one block per signed rule, inputs only where a rule asks', () => {
  const S = mk(['bp', 'diabetes', 'insulin', 'osteoporosis', 'arthritis', 'pregnant', 'cardiac', 'exerciseCleared'], { profile: { age: 70 } }), pr = rx(S, { approved: stub, pregnancyWeek: 20 });
  assert.equal(pr.acting.length, 7);
  const h = rxHtml(pr, { S, pregnant: true });
  assert.equal((h.match(/data-rx="/g) || []).length, 7); assert.match(h, /id="rxWeek"/); assert.match(h, /data-rxsave="diabetes"/); assert.match(h, /data-rxfx="1"/);
  for (const a of pr.acting) for (const l of [a.title, ...a.lines, a.progress?.text || '']) {
    assert.doesNotMatch(l, WORDS, l);
    for (const s of l.split(/(?<=[.!?])\s+/)) assert.ok(s.split(/\s+/).length <= 20, s);
  }
  assert.doesNotMatch(h, /<script|onerror=/i);
  const x = rxHtml(rx(mk(['diabetes', 'insulin'], { trainRx: { diabetes: { before: '<img src=x onerror=1>', during: '' } } }), { approved: stub }), { S: { trainRx: { diabetes: { before: '<img src=x onerror=1>' } } } });
  assert.doesNotMatch(x, /<img/);
});

t('week facts count only what was logged, in the last 7 days, never a demo set', () => {
  const w = TRX.weekFacts({ sessions: [{ at: NOW, reps: 8, kg: 50, name: 'Squat' }, { at: NOW, reps: 8, kg: 50, name: 'Squat', demo: true }, { at: NOW - 7 * DAY, reps: 8, kg: 50, name: 'Squat' }, { at: NOW - DAY, reps: 1, mins: 30, name: 'Bike' }, { at: NOW - DAY, reps: 12, name: 'Single-leg stand balance' }] }, NOW);
  assert.equal(w.strengthDays, 1); assert.equal(w.minutes, 30); assert.equal(w.daysWith30, 1); assert.equal(w.balanceDays, 1);
  assert.deepEqual(TRX.weekFacts({}, NOW), { minutes: 0, minutesByDay: {}, daysWith30: 0, strengthDays: 0, balanceDays: 0, aerobicDays: 0 });
});

t('wiring: the app folds the signed rules into the same guard object the builder already reads', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /TRX\.prescriptions\(S, \{ now: Date\.now\(\), guards: g0, pregnancyWeek: pregWk \}\)/);
  assert.match(app, /TRX\.guardsWith\(g0, pr\)/); assert.match(app, /TRX\.avoidWith\(g0\.avoid\(LIB\), LIB, pr\)/);
  assert.equal((app.match(/TRX\.addBalance\(TG\.moderateItems\(/g) || []).length, 2);
  assert.doesNotMatch(app, /approved:/); // the app never passes its own reviewer: only the real register decides
  assert.match(fs.readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8'), /export async function pregnancyWeekToday\(\)/);
});

console.log(`train-rx: ${n} tests passed`);
