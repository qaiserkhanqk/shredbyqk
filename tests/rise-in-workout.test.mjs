// Going up in the middle of a workout (QK, 28 Dec 2026: "yes, build it with all four rules").
//  1. After any easy set with all the reps done: about 10% more, or one plate or dumbbell if that is bigger.
//  2. At most twice for one lift in one workout.  3. A beginner: one dumbbell up, once.
//  4. Pain, holds, rehab, pregnancy and under 18 still block it, and the member taps to accept.
// The app's own functions (js/app.js) run without a browser. Made-up members only. Run: node tests/rise-in-workout.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { LIB } from '../js/library.js';
import * as prog from '../js/progression.js';
import * as JF from '../js/jointflag.js';
import * as SW from '../js/startweight.js';
import * as personal from '../js/personal.js';
import * as WL from '../js/worklog.js';
import * as SC from '../js/set-coach.js';
import { smallSteps } from '../js/programs.js';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const cut = (from, to) => { const i = app.indexOf(from); assert.ok(i >= 0, from); const j = app.indexOf(to, i + 1); assert.ok(j > i, to); return app.slice(i, j); };
let n = 0; const bad = [], t = (name, fn) => { n++; try { fn(); } catch (e) { bad.push(name); console.log(`FAIL ${name}\n     ${String(e.message).split('\n').filter(Boolean).slice(0, 4).join(' | ')}`); } };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} is not ${b}`);
const T0 = new Date().setHours(12, 0, 0, 0), DAY = 864e5;

/** One phone. who changes the member or the day; tap answers the box when it opens ('accept' | 'keep'). */
function phone(who = {}) {
  let clock = T0, tap = 'accept'; const boxes = [];
  class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } }
  const el = () => ({ dataset: {}, style: {}, hidden: false, parentElement: { parentElement: {} }, focus() {}, select() {}, setAttribute() {}, textContent: '' });
  const document = { hidden: false, querySelector: () => null, addEventListener() {}, removeEventListener() {}, body: { appendChild() {}, append() {} },
    createElement: () => { const parts = {}, d = { ...el(), open: false, setAttribute() {}, remove() {}, querySelector: s => (parts[s] ||= el()), showModal() { d.open = true; boxes.push(d); d.text = parts['[data-load=accept]']?.textContent; const a = tap; queueMicrotask(() => {}); d.answer = () => d.onclick({ target: { dataset: { load: a } } }); }, close() { d.open = false; d.onclose?.(); } }; return d; } };
  const S = { profile: { age: 30, ...who.profile }, sessions: [], jointFlags: who.flags || [], prog: {}, prefs: {}, wl: { day: new Clock().toDateString(), identity: { workoutId: 'w1' }, ...who.wl } };
  const ctx = { S, LIB, prog, JF, ...SC, Date: Clock, console, document, window: { addEventListener() {}, removeEventListener() {} }, liftOf: k => LIB[k], unit: () => who.unit || 'kg', persist() {}, toast() {}, todayKey: () => new Clock().toDateString(),
    lightWeek: () => !!who.light, bpUI: { holding: () => !!who.blood }, personal: { hurts: () => !!who.back, comingBack: (p, s) => personal.comingBack(p, s, { now: Clock.now() }) }, memory: { returningAreas: () => [] }, wlWho: () => who.who || {}, painNow: () => who.sore || [], readyLevelNow: () => who.level || 'go',
    gateNow: () => { if (who.broken) throw new Error('cannot be read'); return { exercise: who.exercise !== false, restricted: !!who.restricted }; }, todayAdjust: () => who.adjust || null, lifestage: { lifeStage: () => who.stage || null },
    // 29 Dec 2026 (review of 347): the planned % of the max, and a sport plan's own deload week
    strengthPct: () => who.pct ?? null, programScheme: () => who.scheme, activeProgram: () => ({ athlete: !!who.sport }), athleteSeason: () => ({ pos: { deload: !!who.deload } }),
    // 29 Dec 2026 (join with the new plans): small steps also for an experienced lifter learning an Olympic lift on a Beginner plan
    // 29 Dec 2026 (weekly weights, js/loadplan.js): {} = this lift is not on the build-up, so the rules below apply as before
    waveFor: () => who.wave || {},
    stepFor: k => smallSteps(!!ctx.wlWho().beginner, { level: who.planLevel }, LIB[k]),
    adjustKg: (k, kg) => ({ kg: Math.min(kg * (who.adjust?.load || 1), who.kit || Infinity) }) };
  runInNewContext([cut('const jointKg = ', '\n'), cut('function latestCalibration(k)', "$('#rirSeg').onclick")].join('\n').replace(/^(let|const) /gm, 'var '), ctx);
  /** Log one working set and answer "how did it feel": returns the weight for the next set. */
  const set = (ex, kg, { reps = 8, rir = 4, target = 8, answer = 'accept', ...x } = {}) => {
    clock += 3 * 6e4; tap = answer; const before = boxes.length, s = { ex, kg, reps, rir, target, manual: true, at: clock, workoutId: S.wl.identity.workoutId, planSets: 4, ...x }; S.sessions.push(s);
    ctx.askNextLoad(s, target, () => {}); const box = boxes[before]; if (box) box.answer();
    return { next: ctx.selectedLoad(ex) ?? kg, offered: !!box, box, s };
  };
  return { ctx, S, set, boxes, tomorrow: () => { clock += DAY; S.wl = { day: new Clock().toDateString(), identity: { workoutId: 'w' + clock } }; } };
}

/* ---------- Review of 347, 29 Dec 2026 ---------- */
t('Olympic lifts never go up inside a workout, for anyone; on a Beginner Olympic plan the squat still does', () => {
  for (const planLevel of ['Beginner', 'Advanced']) for (const ex of ['yClean', 'yPowerClean', 'yCleanDeadlift']) assert.equal(phone({ planLevel }).set(ex, 60).offered, false, ex);
  assert.ok(phone({ planLevel: 'Beginner' }).set('squat', 60).offered); });
t('a weight planned as a % of the max stays as planned: bench 70 kg in week 1 no longer reaches 82.5, above week 3', () => {
  const who = { pct: 0.75, scheme: { lo: 4, hi: 4, sets: 5 } }, p = phone(who); p.set('benchPress', 80, { reps: 4, target: 4, answer: 'keep' }); p.tomorrow();
  for (let i = 0; i < 3; i++) { const r = p.set('benchPress', 70, { reps: 4, target: 4 }); assert.equal(r.offered, false); near(r.next, 70); }
});
t('with no earlier day there is no % yet, a rep range is not planned by %, and assistance lifts still move', () => {
  assert.ok(phone({ pct: 0.75, scheme: { lo: 4, hi: 4, sets: 5 } }).set('benchPress', 70, { reps: 4, target: 4 }).offered);
  for (const [ex, lo, hi] of [['benchPress', 6, 8], ['lateralRaise', 12, 12]]) { const p = phone({ pct: 0.75, scheme: { lo, hi, sets: 3 } }); p.set(ex, 10, { reps: hi, target: lo, answer: 'keep' }); p.tomorrow(); assert.ok(p.set(ex, 10, { reps: hi, target: lo }).offered, ex); }
});
t('a lift on the weekly build-up stays at its planned weight inside a workout, however easy it felt', () => {
  const p = phone({ wave: { planned: { kg: 85, reps: 5 } } }); for (let i = 0; i < 3; i++) { const r = p.set('benchPress', 85, { reps: 5, target: 5 }); assert.equal(r.offered, false); near(r.next, 85); }
});
t("nothing goes up in a sport plan's deload week; its other weeks are unchanged", () => {
  assert.equal(phone({ sport: true, deload: true }).set('squat', 60).offered, false); assert.ok(phone({ sport: true }).set('squat', 60).offered);
});

/* ---------- Rule 1: how much ---------- */
t('about 10%, or one plate or dumbbell when that is bigger', () => {
  for (const [ex, from, to] of [['squat', 20, 22.5], ['squat', 40, 42.5], ['squat', 60, 65], ['squat', 100, 110], ['benchPress', 50, 55], ['dbBench', 8, 9], ['dbBench', 10, 12], ['dbBench', 30, 32], ['dbBench', 40, 44], ['legPress', 100, 110]])
    near(phone().set(ex, from).next, to, `${ex} ${from}:`);
});
t('8, 20 and 40 kg now move in the same workout: the reason for the change', () => { for (const [ex, kg] of [['dbBench', 8], ['squat', 20], ['squat', 40]]) assert.ok(phone().set(ex, kg).next > kg, `${ex} ${kg}`); });
t('never more than 10% unless it is exactly one step, on every lift and weight', () => {
  for (const it of Object.values(LIB)) { const cls = prog.liftClass(it); if (!cls) continue;
    for (const unit of ['kg', 'lb']) for (let u = 1; u <= 200; u += 0.5) { const kg = prog.fromUnit(u, unit), o = { item: it, cls, unit }, to = SC.riseTo(kg, o); assert.ok(to > kg, `${it.id} ${u}${unit}`); assert.ok(to <= kg * 1.1 + 1e-6 || Math.abs(to - prog.nextUp(kg, o)) < 1e-6, `${it.id} ${u}${unit} → ${prog.toUnit(to, unit)}`); } }
});
t('only an easy set with every rep done', () => {
  for (const x of [{ rir: 2.5 }, { rir: 1 }, { rir: 0 }, { rir: null }, { reps: 7 }, { type: 'W' }, { type: 'D' }, { type: 'F' }, { demo: true }, { guided: true }, { pain: true }, { discomfort: true }, { vl: 0.35 }, { manual: false, good: 7 }, { manual: false, good: 8, edited: true }, { manual: false, good: 8, unsure: 1 }])
    assert.ok(phone().set('squat', 60, x).next <= 60, JSON.stringify(x));
});
t('hard still brings the weight down exactly as before', () => { near(phone().set('squat', 60, { reps: 5, rir: 0 }).next, prog.roundLoad(60 * 35 / 40, 'big-lower')); });

/* ---------- Rule 2: twice ---------- */
t('twice for one lift in one workout, then no more; another lift has its own two', () => {
  const p = phone(); let kg = 60; const seen = []; for (let i = 0; i < 5; i++) { const r = p.set('squat', kg); kg = r.next; seen.push(kg); }
  assert.deepEqual(seen.map(x => +x.toFixed(2)), [65, 70, 70, 70, 70]); assert.ok(p.set('benchPress', 50).next > 50); assert.equal(p.boxes.length, 3);
});
t('an offer that was not taken still counts, so the box never nags', () => { const p = phone(); for (let i = 0; i < 4; i++) near(p.set('squat', 60, { answer: 'keep' }).next, 60); assert.equal(p.boxes.length, 2); });
t('the next day starts again', () => { const p = phone(); let kg = 60; for (let i = 0; i < 3; i++) kg = p.set('squat', kg).next; p.tomorrow(); assert.ok(p.set('squat', kg).next > kg); });

/* ---------- Rule 3: beginners ---------- */
const newb = { who: { beginner: true } };
t('a beginner: one dumbbell up, once', () => { const p = phone(newb), a = p.set('dbBench', 4), b = p.set('dbBench', a.next); near(a.next, 5); near(b.next, 5); assert.equal(p.boxes.length, 1); });
t('a beginner: never above 25%, and nothing on a bar, machine, cable or kettlebell', () => {
  for (const kg of [1, 2, 3]) near(phone(newb).set('dbBench', kg).next, kg); near(phone(newb).set('dbBench', 10).next, 12);
  for (const ex of ['squat', 'legPress', 'latPulldown', 'kbSwing', 'barbellCurl']) near(phone(newb).set(ex, 20).next, 20, ex);
});
const nextDay = (rows, x = {}) => prog.nextFor(LIB.dbBench, rows, { scheme: { sets: 3, lo: 8, hi: 10 }, beginner: true, ease: true, now: T0 + 2 * DAY, ...x });
t('one good day is not two jumps: the day after a beginner went up, the weight stays', () => {
  const p = phone(newb); p.set('dbBench', 4, { reps: 10, target: 8, planSets: 3 }); for (let i = 0; i < 3; i++) p.set('dbBench', 5, { reps: 10, target: 8, planSets: 3 });
  const r = nextDay(p.S.sessions); near(r.kg, 5); assert.match(r.why, /went up during your last workout/);
  const flat = p.S.sessions.map(s => ({ ...s, nextLoad: undefined })); assert.ok(nextDay(flat).kg > 5, 'the check has something to stop');
  for (let i = 0; i < 3; i++) p.S.sessions.push({ ex: 'dbBench', kg: 5, reps: 10, rir: 2.5, target: 8, planSets: 3, manual: true, at: T0 + 3 * DAY + i * 6e4, workoutId: 'later' });
  near(nextDay(p.S.sessions, { now: T0 + 5 * DAY }).kg, 5, 'the day they went up is not one of the two full sessions');
});

/* ---------- Rule 4: every block ---------- */
const blocks = { pain: { who: { pain: true } }, 'a neck limit from sign-up': { sore: ['neck'] }, 'an injured knee, no rehab plan': { sore: ['knee'] }, rehab: { who: { rehab: true } }, 'under 18': { who: { minor: true } }, 'age 16': { profile: { age: 16 } }, 'age not known': { profile: { age: null } }, pregnant: { who: { pregnant: true } }, 'pregnant (life stage)': { stage: { pregnant: true } }, 'after birth': { stage: { postpartum: true } },
  hold: { who: { hold: true } }, 'hold (today)': { adjust: { hold: true } }, 'blood or blood pressure': { blood: true }, 'joint flag': { flags: [{ ex: 'dbBench', area: 'elbow', at: T0 - DAY }] }, 'a sore spot just back': { back: true }, 'light week': { light: true }, 'restricted day': { restricted: true }, 'no exercise today': { exercise: false },
  'low readiness: recover': { level: 'recover' }, 'low readiness: adjust': { level: 'adjust' }, 'rest day': { level: 'rest' }, 'lighter today': { adjust: { load: 0.8 } }, 'cannot be read': { broken: true }, 'their heaviest dumbbells': { kit: 8 }, 'a build-up set felt hard today': { wl: { stay: { dbBench: { kg: 8, at: 1 } } } }, 'looking back at a workout': { wl: { review: true } } };
for (const [why, who] of Object.entries(blocks)) t(`blocked: ${why}`, () => { for (const x of [who, { ...who, who: { ...who.who, beginner: true } }]) { const p = phone(x), r = p.set('dbBench', 8); assert.ok(r.next <= 8 + 1e-9, String(r.next)); assert.equal(p.boxes.filter(b => /Accept 9/.test(b.text || '')).length, 0); } });
t('and the same member with nothing blocking is offered it', () => assert.ok(phone().set('dbBench', 8).next > 8));
t('nothing changes without a tap: the box opens on Keep', () => { const p = phone(), r = p.set('dbBench', 8, { answer: 'keep' }); assert.equal(r.offered, true); near(r.next, 8); assert.equal(r.s.nextLoad.action, 'keep'); });
t('accepted, then the day changes: a block that starts later takes it back', () => { const p = phone(), r = p.set('dbBench', 8); near(r.next, 9); p.ctx.wlWho = () => ({ pain: true }); near(p.ctx.selectedLoad('dbBench'), 8); });

/* ---------- Found by the safety review, 28 Dec 2026 ---------- */
t('undoing the set they went up from does not give the offer back', () => {
  const p = phone(); const a = p.set('squat', 100), b = p.set('squat', a.next); near(b.next, 120); p.S.sessions = p.ctx.S.sessions = p.S.sessions.filter(s => s !== a.s); assert.equal(p.set('squat', 120).offered, false);
  const q = phone(newb), c = q.set('dbBench', 10); near(c.next, 12); q.ctx.keepRise(c.s); q.S.sessions.splice(q.S.sessions.indexOf(c.s), 1); assert.equal(q.set('dbBench', 12).offered, false);
});
t('nor does correcting it, the quick log, or a second workout the same day', () => {
  const p = phone(newb), w = p.S.wl; p.S.wl = null; w.identity.workoutId = undefined; p.S.wl = w; const a = p.set('dbBench', 10); near(a.next, 12); a.s.nextLoad = undefined; w.identity.workoutId = 'w1'; assert.equal(p.set('dbBench', 12).offered, false); p.S.wl.identity.workoutId = 'w2'; assert.equal(p.set('dbBench', 12, { workoutId: 'w2' }).offered, false);
});
t('and the day after, the weight still holds when that first set was undone', () => {
  const p = phone(newb), a = p.set('dbBench', 4, { reps: 10, planSets: 3 }); for (let i = 0; i < 3; i++) p.set('dbBench', 5, { reps: 10, planSets: 3 }); p.ctx.keepRise(a.s); near(nextDay(p.S.sessions.filter(s => s !== a.s)).kg, 5);
});
t('Olympic lifts: no heavier offer in the workout', () => { const id = Object.values(LIB).find(x => x.kind === 'olympic' && prog.liftClass(x)).id; assert.equal(phone().set(id, 60).offered, false); });

// The build-up rows of the workout list: the app's own functions, with today's plan passed in.
function list(est, kg) {
  const now = Date.now(), wl = { day: new Date().toDateString(), start: now - 6e4, extra: {}, edit: {}, types: {}, ids: ['squat'] }, o = { est, kg };
  const ctx = { wl, WL, SW, prog, S: { wl, sessions: [], prefs: {}, profile: {} }, unit: () => 'kg', persist() {}, toast() {}, todayKey: () => new Date().toDateString(), startKind: () => (o.est ? 'est' : 'light'), startEst: () => o.est, console };
  runInNewContext([cut('function stayKg(k)', '\n'), cut('function wlAutoWarm(k, plan)', '/** A toast with one button')].join('\n').replace(/^(let|const) /gm, 'var '), ctx);
  const plan = () => ({ cls: 'big-lower', kg: ctx.stayKg('squat') != null ? Math.min(o.kg, ctx.stayKg('squat')) : o.kg, reps: 5 });
  const draw = () => { ctx.wlAutoWarm('squat', plan()); return Object.keys(wl.types.squat || {}).filter(n => wl.types.squat[n] === 'W').map(n => wl.edit.squat[n].kg); };
  const tick = kg => { const s = { ex: 'squat', kg, reps: 5, type: 'W', at: Date.now() }; ctx.S.sessions.push(s); return s; };
  return { o, wl, ctx, draw, tick };
}
const E = strong => ({ kg: 0, from: 'body', strong });
t('build-up rows appear when the estimate does, follow it when it changes, and go when it goes', () => {
  const l = list(null, 20); assert.deepEqual(l.draw(), []); l.o.est = E(false); l.o.kg = 82.5; assert.deepEqual(l.draw(), [40, 60]); assert.deepEqual(l.draw(), [40, 60]);
  l.o.est = E(true); l.o.kg = 120; assert.deepEqual(l.draw(), [60, 90, 107.5]); assert.equal(l.wl.extra.squat, 3); l.o.est = null; l.o.kg = 20; assert.deepEqual(l.draw(), []); assert.equal(l.wl.extra.squat, 0);
});
t('they come even with warm-up sets switched off, and only the ones still to do are changed', () => {
  const l = list(E(false), 82.5); l.ctx.S.prefs.warmFirst = false; l.draw(); l.tick(40); l.o.est = E(true); l.o.kg = 120; assert.deepEqual(l.draw(), [40, 60, 90, 107.5]);
});
t('a hard one ends the climb; ticked by mistake, it comes back', () => {
  const l = list(E(false), 82.5); l.draw(); const s = l.tick(40); s.build = 8; s.reps = 8; s.rir = 0; l.ctx.wlStay('squat'); assert.equal(l.ctx.stayKg('squat'), 40); assert.deepEqual(l.draw(), [40]);
  l.ctx.S.sessions.length = 0; l.ctx.wlStay('squat'); assert.deepEqual(l.draw(), [40, 60]); assert.equal(l.wl.extra.squat, 2);
});

/* ---------- Found by the second safety review, 28 Dec 2026 ---------- */
t('the helpers Home needs at start-up are functions, so they exist before that part of the file has run', () => {
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const n of ['stayKg', 'riseLog', 'risesToday', 'noteRise', 'keepRise', 'upMark', 'weightClear', 'mayEstimate', 'wlDone', 'wlBuild', 'wlStay', 'buildSet']) { assert.match(src, new RegExp('^function ' + n + '\\(', 'm'), n); assert.doesNotMatch(src, new RegExp('^(const|let) ' + n + ' =', 'm'), n); }
});
t('missed reps on a build-up set: stay there; corrected to the full reps or the right weight, the stay is worked out again', () => {
  const l = list(E(false), 82.5); l.draw(); const s = l.tick(40); s.build = 8; s.reps = 1; l.ctx.buildSet(s); assert.equal(l.ctx.stayKg('squat'), 40); assert.deepEqual(l.draw(), [40]);
  s.reps = 8; l.ctx.buildSet(s); assert.equal(l.ctx.stayKg('squat'), null); assert.notEqual(s.rir, 0); assert.deepEqual(l.draw(), [40, 60]);
  s.rir = 0; s.kg = 4; l.ctx.buildSet(s); assert.equal(l.ctx.stayKg('squat'), 4); s.kg = 40; l.ctx.buildSet(s); assert.equal(l.ctx.stayKg('squat'), 40);
});
t('a "hard" answer survives a miscount: 8, 5, 8 again, still stay', () => {
  const l = list(E(false), 82.5); l.draw(); const s = l.tick(40); Object.assign(s, { build: 8, reps: 8, rir: 1 }); l.ctx.buildSet(s); assert.equal(l.ctx.stayKg('squat'), 40);
  s.reps = 5; l.ctx.buildSet(s); s.reps = 4; l.ctx.buildSet(s); s.reps = 8; l.ctx.buildSet(s); assert.equal(s.rir, 1); assert.equal(l.ctx.stayKg('squat'), 40); assert.deepEqual(l.draw(), [40]);
});
t('two build-up sets: correcting or undoing the easy one never forgets the hard one', () => {
  const l = list(E(false), 82.5); l.draw(); const a = l.tick(40), b = l.tick(60); Object.assign(a, { build: 8, reps: 8, rir: 3.5 }); Object.assign(b, { build: 5, reps: 5, rir: 0 });
  l.ctx.buildSet(a); l.ctx.buildSet(b); assert.equal(l.ctx.stayKg('squat'), 60); a.reps = 3; l.ctx.buildSet(a); assert.equal(l.ctx.stayKg('squat'), 40); a.reps = 8; l.ctx.buildSet(a); assert.equal(l.ctx.stayKg('squat'), 60);
  l.ctx.S.sessions.splice(0, 1); l.ctx.wlStay('squat'); assert.equal(l.ctx.stayKg('squat'), 60);
});
t('a beginner who undoes the only set they went up from still holds the next day', () => {
  const p = phone(newb), a = p.set('dbBench', 10, { reps: 10, planSets: 3 }); near(a.next, 12); p.ctx.keepRise(a.s); p.S.sessions.splice(p.S.sessions.indexOf(a.s), 1);
  assert.deepEqual({ ...p.ctx.upMark('dbBench') }, { up: true }); for (let i = 0; i < 3; i++) p.set('dbBench', 12, { reps: 10, planSets: 3, ...p.ctx.upMark('dbBench') }); near(nextDay(p.S.sessions).kg, 12);
});
t('a corrected typo is not a rise', () => { const p = phone(newb), a = p.set('dbBench', 10, { reps: 10, planSets: 3 }); a.s.nextLoad = { action: 'keep', kg: 20 }; p.ctx.keepRise(a.s); assert.notEqual(a.s.up, true); assert.doesNotMatch(nextDay([a.s]).why || '', /went up/); });
t('a limit that names no body area blocks it too', () => { const p = phone(); p.S.profile.limitation = { area: 'General' }; assert.equal(p.set('squat', 100).offered, false); });

/* ---------- Back after a break: not at first (QK, 29 Dec 2026) ---------- */
t('"Returning" at sign-up: no heavier offer on their first four training days, then it comes', () => {
  const p = phone({ profile: { trainingAge: 'returning' } }), days = []; for (let d = 0; d < 6; d++) { days.push(p.set('squat', 60).offered); p.set('squat', 60, { rir: 2.5 }); p.tomorrow(); p.tomorrow(); }
  assert.deepEqual(days, [false, false, false, false, true, true]);
});
const backAfter = off => { const p = phone({ profile: { trainingAge: 'regular' } }), days = []; assert.equal(p.set('squat', 60).offered, true); for (let i = 0; i < off; i++) p.tomorrow();
  for (let d = 0; d < 5; d++) { days.push(p.set('squat', 60).offered); p.set('squat', 60, { rir: 2.5 }); p.tomorrow(); p.tomorrow(); } return days.indexOf(true); };
t('more than 10 days off: none at first (2 training days, 3 from 28 days, 4 from 56), then as before', () => {
  for (const [off, wait] of [[11, 2], [13, 2], [14, 2], [20, 2], [28, 3], [60, 4]]) assert.equal(backAfter(off), wait, `${off} days off`);
});
t('less than 5 days off: offered; 5 to 10 days: offered too, as before', () => { for (const off of [1, 2, 4, 5, 7, 10]) assert.equal(backAfter(off), 0, `${off} days off`); });
t('during that stage a set that was too heavy still brings the weight down, the same as for anyone', () => {
  const hard = { reps: 5, rir: 0 }; near(phone({ profile: { trainingAge: 'returning' } }).set('squat', 60, hard).next, phone().set('squat', 60, hard).next); assert.ok(phone({ profile: { trainingAge: 'returning' } }).set('squat', 60, hard).next < 60);
});

/* ---------- When the app asks, and the warm-ups ---------- */
t('"how did it feel" shows on a middle set only when an easy answer could bring an offer', () => {
  const p = phone(), s = { ex: 'squat', kg: 60, reps: 8, rir: 2.5, target: 8, manual: true, at: T0, workoutId: 'w1' }; assert.equal(p.ctx.mayRise(s, 8), true);
  for (const x of [{ type: 'W' }, { reps: 6 }, { kg: undefined }]) assert.equal(p.ctx.mayRise({ ...s, ...x }, 8), false, JSON.stringify(x));
  assert.equal(phone({ who: { pain: true } }).ctx.mayRise(s, 8), false); assert.equal(phone({ broken: true }).ctx.mayRise(s, 8), false);
});
t('the workout list and the quick log both use it, and a warm-up row never does', () => {
  assert.match(app, /mayRise\(s, plan\.reps\)/); assert.match(app, /const eligible = !wl\.review && plan\.cls && s\.type !== 'W' &&/); assert.match(app, /const later = !ql\.first && ql\.cls && rir >= 3\.5/);
});
t('easy warm-ups and build-ups change nothing and use up nothing', () => { const p = phone(); for (const kg of [30, 45, 55]) assert.equal(p.set('squat', kg, { type: 'W', reps: 5 }).offered, false); near(p.set('squat', 60).next, 65); near(p.set('squat', 65).next, 70); });

/* ---------- Two made-up members, start to finish ---------- */
t('a returning-strong member: warm-up, easy, easy, good, hard', () => {
  const p = phone(); p.set('squat', 20, { type: 'W' }); let r = p.set('squat', 40); near(r.next, 42.5); r = p.set('squat', r.next); near(r.next, 45); r = p.set('squat', r.next, { rir: 2.5 }); near(r.next, 45); r = p.set('squat', r.next, { reps: 5, rir: 0 }); assert.ok(r.next < 45);
  assert.deepEqual(p.S.sessions.map(s => s.kg), [20, 40, 42.5, 45, 45]);
});
t('a beginner: easy at 4 kg, then 5 kg for the rest of the day whatever they say', () => { const p = phone(newb); let kg = 4; const lifted = []; for (const rir of [4, 4, 2.5, 4]) { lifted.push(kg); kg = p.set('dbShoulderPress', kg, { rir }).next; } assert.deepEqual(lifted, [4, 5, 5, 5]); });

/* ---------- What one step can come to (for QK) ---------- */
if (process.argv.includes('--table')) for (const [name, id, from] of [['Barbell', 'squat', 20], ['Barbell, small lift', 'barbellCurl', 10], ['Dumbbell', 'dbBench', 1], ['Dumbbell', 'dbBench', 4], ['Dumbbell', 'dbBench', 8], ['Dumbbell', 'dbBench', 10], ['Kettlebell', 'kbSwing', 8], ['Machine', 'legPress', 10], ['Cable', 'latPulldown', 10], ['Machine or cable, small', 'legExtension', 5]]) { const o = { item: LIB[id], cls: prog.liftClass(LIB[id]) }, to = SC.riseTo(from, o); console.log(`${name} (${o.item.equipment}): ${from} → ${to} kg, ${Math.round((to / from - 1) * 100)}%`); }
console.log(`rise-in-workout: ${n - bad.length} passed, ${bad.length} failed`);
if (bad.length) process.exit(1);
