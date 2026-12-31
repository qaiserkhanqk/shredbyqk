// 27 Dec 2026 (QK: "yes, joint pain should hold the weight too"). A joint flagged on an exercise in the last 14 days holds
// that exercise at the last working weight, also when the member set a heavier weight themselves. The app's own functions
// (js/app.js), run without a browser. Synthetic data only.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { LIB } from '../js/library.js';
import * as prog from '../js/progression.js';
import * as WL from '../js/worklog.js';
import * as JF from '../js/jointflag.js';
import * as brief from '../js/brief.js';
import * as warm from '../js/warmup.js';
import { calibration, resolveCalibration, readCalibration, choiceKey, riseTo, riseLeft } from '../js/set-coach.js'; // 28 Dec 2026: the rise rules QK approved
import * as M from '../js/studio-home-model.js';
import * as SW from '../js/startweight.js';
import { smallSteps } from '../js/programs.js'; // 29 Dec 2026: the join with the new plans
import * as FIRST_LIFTS from '../js/beginnerstart.js'; // 28 Dec 2026: the first weight can come from a known lift

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const cut = (from, to) => { const i = app.indexOf(from); assert.ok(i >= 0, from); const j = app.indexOf(to, i + 1); assert.ok(j > i, to); return app.slice(i, j); };
const line = from => cut(from, '\n');
let n = 0; const bad = [];
const t = (name, fn) => { n++; try { fn(); } catch (e) { bad.push(name); console.log(`FAIL ${name}\n     ${String(e.message).split('\n').filter(Boolean).slice(0, 4).join(' | ')}`); } };

const DAY = 864e5, K = 'benchPress', noon = new Date().setHours(12, 0, 0, 0);
class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(Clock.t); } static now() { return Clock.t; } }
Clock.t = noon;
const day = (d, kg, x = {}) => [0, 1, 2].map(i => ({ ex: K, at: noon - d * DAY + i * 3e5, kg, reps: 8, good: 8, target: 8, rir: 2.5, manual: true, ...x }));

function phone({ sessions = day(2, 40), own = null, ownAt = noon - DAY, flags = [], blood = false, now = noon, wave = {} } = {}) {
  Clock.t = now;
  const dom = {}, $ = s => dom[s] ||= { value: '', hidden: false, textContent: '', innerHTML: '', classList: { toggle() {}, add() {}, remove() {} }, parentElement: {}, lastChild: {}, dataset: {} };
  const S = { profile: { age: 30 }, sessions: [...sessions], jointFlags: flags, prog: own ? { override: { [K]: { kg: own, at: ownAt } } } : {}, prefs: {} };
  const ctx = { $, S, LIB, SW, FIRST_LIFTS, prog, WL, JF, brief, warm, calibration, resolveCalibration, readCalibration, choiceKey, riseTo, riseLeft, Date: Clock, console, wl: null, hyGym: null, exKey: K,
    unit: () => 'kg', persist() {}, toast() {}, lightWeek: () => false, programScheme: () => null, strengthPct: () => null, blockWeek: () => 1, isYouth: () => false, TG: { isBeginner: () => false },
    adjustKg: (id, kg) => ({ kg, changed: false, note: '' }), bpUI: { holding: () => blood }, todayKey: () => new Clock().toDateString(), todayItems: () => [[K, '3×8']], dayItems: () => [[K, 3, 8, 90]],
    restCap: () => null, hyGymOn: () => false, plannedSets: () => 3, setsToday: () => ctx.S.sessions.filter(s => s.ex === K && s.at >= new Date(Clock.t).setHours(0, 0, 0, 0)).length, personal: { bwTarget: () => null, hurts: () => false, comingBack: () => false, canDo: () => true, equipNow: () => [] }, painNow: () => [],
    memory: { returningAreas: () => [] }, wlWho: () => ({}), waveFor: () => wave, nextTurn: () => Clock.t + DAY, /* 29 Dec 2026: the weekly build-up (js/loadplan.js); {} = not on it */ smallSteps, activeProgram: () => null, meetRow: () => null, readyLevelNow: () => 'go', gateNow: () => ({ exercise: true, restricted: false }), todayAdjust: () => null, lifestage: { lifeStage: () => null },
    inPlan: () => true, exFor: () => null, isHoldId: () => false, coachOf: () => '', clearInterval() {}, deloadWeek: () => false, TIPS: {}, BREATHING: { cue: '' } };
  // The app's own once-per-drawing memory (30 Dec 2026), read from the file like the rest.
  const code = [line('let drawMemo'), line('const drawKey ='), line('const once ='), line('const drawing ='), cut('function rxFor(k)', 'let curRx = null'), cut('let curRx = null', "$('#rxEdit').onclick"), cut(app.includes('const holdRow =') ? 'const holdRow =' : 'const planToday = () =>', 'let planAll'), cut('function latestCalibration(k)', 'function askNextLoad'),
    cut('function quickMode()', 'let ql = null'), 'var ql = null, qlTimer = null, saidBreathSafety = false;', cut('function qlStartKg(k)', "$('#qlSwap').onclick"), cut('function wlPlan(k)', 'let wlTapGuard'), line('function wlFirstTime(k)'), cut('function liftOf(k)', 'function adjustKg('), app.includes('function nextHeld(') ? line('function nextHeld(') : '',
    cut('const LOADED = [', '\n}\n') + '\n}'].join('\n').replace(/^(let|const) /gm, 'var ');
  runInNewContext(code, ctx);
  // The rows of the workout list, filled in as renderWorkLog fills them (the same call, read from the file).
  const call = /const e = (WL\.exerciseRows\([^\n]+\));/.exec(app)[1];
  ctx.rows = () => { ctx.wl = { extra: {}, types: {}, edit: {}, start: Clock.t, day: ctx.todayKey() }; return runInNewContext(`(k => { const plan = wlPlan(k); return ${call}; })`, ctx)(K).rows; };
  ctx.card = () => { const t0 = new Date(Clock.t).setHours(0, 0, 0, 0);
    return M.trainNext({ items: [[K, 3, 8, 90]], plan: ctx.wlPlan, last: k => { const l = [...S.sessions].reverse().find(x => x.ex === k && x.kg > 0 && x.type !== 'W' && x.at < t0); return l || null; },
      pain: k => (flags.some(x => x.ex === k && Clock.t - x.at < 14 * DAY) ? 'No increase today: joint pain was flagged on this exercise. Same as last time.' : false) }); };
  ctx.dom = dom; return ctx;
}
const flag = (d = 1, ex = K) => [{ ex, area: 'elbow', at: noon - d * DAY }];

t('no joint pain: the member\'s own 50 kg is filled in, as before', () => {
  const p = phone({ own: 50 }); assert.equal(p.rxFor(K).kg, 50); assert.equal(p.rows()[0].kg, 50); assert.equal(p.card().why, '');
});
t('joint pain flagged: the target, the workout list and the Studio card all show last time\'s 40 kg', () => {
  const p = phone({ own: 50, flags: flag() });
  assert.equal(p.rxFor(K).kg, 40); assert.deepEqual([...p.rows()].map(r => r.kg), [40, 40, 40]);
});
t('29 Dec 2026: a joint hold lowers a weight planned by the weekly build-up too', () => {
  const planned = { kg: 47.5, reps: 5, sets: 3, mode: 'linear', cls: 'big-upper', action: 'pct', why: 'Week 3: stop with about 1 rep left.' };
  assert.equal(phone({ wave: { planned } }).rxFor(K).kg, 47.5); const p = phone({ wave: { planned }, flags: flag() }); assert.equal(p.rxFor(K).kg, 40); assert.deepEqual([...p.rows()].map(r => r.kg), [40, 40, 40]);
});
t('29 Dec 2026: someone kept off the build-up is held to its lightest week, on every screen that shows the weight', () => {
  const p = phone({ wave: { capKg: 37.5 } }); assert.equal(p.rxFor(K).kg, 37.5); assert.equal(p.rows()[0].kg, 37.5);
});
t('the Studio line still says why, with the same number in the box', () => {
  const p = phone({ own: 50, flags: flag() }), c = p.card();
  assert.equal(p.rows()[0].kg, 40); assert.equal(c.kg, 40); assert.equal(c.last.kg, 40); assert.match(c.why, /joint pain was flagged on this exercise\. Same as last time\./);
});
t('classic set-up screen: target, weight field, plates and warm-up from 40 kg, with the reason', () => {
  const p = phone({ own: 50, flags: flag() }); p.showRx(K);
  assert.equal(p.$('#loadKg').value, 40); assert.equal(p.$('#rxKg').value, 40); assert.match(p.$('#rxLine').textContent, /40 kg/); assert.match(p.$('#rxWhy').textContent, /joint pain was flagged/);
  assert.equal(p.$('#rxWarm').textContent, `Warm-up first: ${warm.warmupLine(warm.warmupSets(LIB[K], 40, 'kg'), 'kg')}`);
});
t('quick log: 40 kg filled in, warm-up from 40 kg', () => {
  const p = phone({ own: 50, flags: flag() }); p.quickLog(K);
  assert.equal(p.ql.kg, 40); assert.equal(p.$('#qlKg').value, 40); assert.match(p.$('#qlNote').textContent, /joint pain was flagged/);
});
t('the app\'s own increase is held too: list, plan of the day and what the voice says at the start of a set', () => {
  const free = phone(); assert.ok(free.rxFor(K).kg > 40, 'the test needs an increase to hold');
  const p = phone({ flags: flag() }); assert.equal(p.rxFor(K).kg, 40);
  const row = p.planToday()[0]; assert.equal(row.rx.kg, 40); assert.match(row.line, /40 kg/); assert.notEqual(row.change, 'up');
  const said = p.setupLine({ name: 'Bench', libId: K, patternKey: 'bench', setup: '' }); assert.match(said, /40 kilos/); assert.doesNotMatch(said, /42\.5|Up /);
});
t('the "next time" line after a set does not promise more while the hold lasts, and does once it ends before then', () => {
  const kg = flags => phone({ flags }).nextHeld(K, { unit: 'kg' }).kg; assert.equal(kg(flag(1)), 40); assert.ok(kg(flag(13)) > 40); assert.ok(kg([]) > 40);
});
t('a lighter weight the member set stays as it is', () => {
  const p = phone({ own: 30, flags: flag() }); assert.equal(p.rxFor(K).kg, 30); assert.equal(p.rows()[0].kg, 30); p.quickLog(K); assert.equal(p.ql.kg, 30); assert.equal(p.rxFor(K).why, 'Weight set by you.');
});
t('only the flagged exercise is held', () => {
  const p = phone({ own: 50, flags: flag(1, 'squat') }); assert.equal(p.rxFor(K).kg, 50); assert.equal(p.rows()[0].kg, 50);
});
t('heavier typed during the set: logged as lifted, and the next set is offered at 40 kg again', () => {
  const lifted = { ex: K, at: noon - 6e4, kg: 50, reps: 8, rir: 2.5, manual: true, target: 8 }, p = phone({ own: 50, flags: flag(), sessions: [...day(2, 40), lifted] });
  const r = p.rows(); assert.equal(r[0].done, true); assert.equal(r[0].kg, 50); assert.equal(r[1].kg, 40); p.quickLog(K); assert.equal(p.ql.kg, 40); assert.equal(p.S.sessions.at(-1).kg, 50);
});
t('a "next set" choice kept on a heavier set is held as well', () => {
  const s = { ex: K, at: noon - 6e4, kg: 50, reps: 8, rir: 2.5, manual: true, target: 8 }; s.nextLoad = { key: choiceKey(s), target: 8, action: 'keep', kg: 50 };
  assert.equal(phone({ sessions: [...day(2, 40), s] }).selectedLoad(K), 50);
  const p = phone({ sessions: [...day(2, 40), s], flags: flag() }); assert.equal(p.selectedLoad(K), 40); assert.equal(p.rows()[1].kg, 40);
});
t('the hold starts and ends when it did: 14 days after the flag the member\'s own 50 kg is back', () => {
  assert.equal(phone({ own: 50, flags: [{ ex: K, area: 'elbow', at: noon - 14 * DAY + 1 }] }).rxFor(K).kg, 40);
  assert.equal(phone({ own: 50, flags: [{ ex: K, area: 'elbow', at: noon - 14 * DAY }] }).rxFor(K).kg, 50);
});
t('training at the held weight does not wipe the member\'s own number: it is back when the hold ends, and never edited', () => {
  const held = [...day(20, 40), ...day(10, 40), ...day(5, 40)], x = { own: 50, ownAt: noon - 15 * DAY, sessions: held };
  assert.equal(phone({ ...x, flags: flag(13) }).rxFor(K).kg, 40);
  const p = phone({ ...x, flags: flag(14) }); assert.equal(p.rxFor(K).kg, 50); assert.equal(p.S.prog.override[K].kg, 50);
  assert.notEqual(phone(x).rxFor(K).why, 'Weight set by you.'); // never flagged: a later session ends it, as before
});
t('once they really lift it, their own number has done its job, as before', () => {
  const p = phone({ own: 50, ownAt: noon - 15 * DAY, sessions: [...day(20, 40), ...day(5, 50)], flags: flag(14) }); assert.notEqual(p.rxFor(K).why, 'Weight set by you.');
});
t('warm-ups and demo sets are never "last time"; a first time has nothing to hold', () => {
  const p = phone({ own: 50, flags: flag(), sessions: [...day(3, 40), ...day(2, 20, { type: 'W' }), ...day(1, 25, { demo: true })] }); assert.equal(p.rxFor(K).kg, 40);
  assert.equal(phone({ own: 50, flags: flag(), sessions: [] }).rxFor(K).kg, 50);
});
t('an urgent blood result keeps its own words, "see your doctor", when both hold', () => {
  const p = phone({ own: 50, flags: flag(), blood: true }), r = p.rxFor(K); assert.equal(r.kg, 40); assert.match(r.why, /see your doctor/);
});
// 28 Dec 2026 (QK: "add a light split squat weight"): the app's own functions, for this one exercise.
t('Bulgarian split squat: 4 kg the first time, bodyweight for beginners, no dumbbells, pain and holds', () => {
  const B = 'bulgarian', go = (ch = () => {}) => { const p = phone({ sessions: [] }); p.wlWho = () => ({ beginner: false }); ch(p); return { kg: p.wlPlan(B).kg, first: p.wlFirstTime(B) }; };
  assert.deepEqual(go(), { kg: 4, first: true });
  for (const [why, ch] of Object.entries({ beginner: p => { p.wlWho = () => ({ beginner: true }); }, 'no dumbbells': p => { p.personal.canDo = () => false; }, pain: p => { p.wlWho = () => ({ pain: true }); }, 'sore area': p => { p.personal.hurts = () => true; }, rehab: p => { p.wlWho = () => ({ rehab: true }); },
    pregnant: p => { p.wlWho = () => ({ pregnant: true }); }, 'under 18': p => { p.wlWho = () => ({ minor: true }); }, 'joint flag': p => { p.S.jointFlags = [{ ex: B, area: 'knee', at: noon - DAY }]; }, 'blood result': p => { p.gateNow = () => ({ exercise: true, restricted: true }); }, 'cannot be checked': p => { p.gateNow = () => { throw new Error('x'); }; } }))
    assert.deepEqual(go(ch), { kg: null, first: false }, why);
  const p = phone({ sessions: day(2, 6, { ex: B }) }); p.wlWho = () => ({ beginner: true }); assert.ok(p.wlPlan(B).kg >= 6 && !p.wlFirstTime(B), 'a logged weight keeps its box');
  const h = phone({ sessions: day(2, 6, { ex: B }), flags: flag(1, B) }); assert.equal(h.wlPlan(B).kg, 6, 'and a joint flag holds it');
});
console.log(`joint-hold-weight: ${n - bad.length} passed, ${bad.length} failed`);
if (bad.length) process.exit(1);
