// Launch audit, 26 Dec 2026. M01: a "no running" limit takes out easy, long and hard runs on every route and only a
// fresh, matching approval brings them back. M02: under a hold no test instructions, no pace button. M03: 25:90 is not
// a time. M07: undo removes one run. M08: one calendar-day index for the running plan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const DAY = 864e5, NOW = new Date(2026, 11, 26, 10).getTime(), Real = Date;
globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
let hooks = {}, html = '', fields = {}, toasts = [];
globalThis.document = { addEventListener: (n, f) => { hooks[n] = f; }, getElementById: () => ({}), querySelector: s => (fields[s] ??= {}), querySelectorAll: () => [], head: { appendChild() {} }, createElement: () => ({}) };
globalThis.localStorage = { getItem: () => null, setItem() {} };
const [LC, TG, AG, RG, RO, RUI, HUI, R, XS, P, { PROGRAMS }, { LIB }] = await Promise.all(['lifestage-card', 'train-guard', 'activity-gate', 'run-guard', 'run-offer', 'run-ui', 'hybrid-ui', 'running', 'exercise-safety', 'personal', 'programs', 'library'].map(f => import(`../js/${f}.js`)));
let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const ctxFor = s => ({ gate: AG.activityGate(s, { now: NOW }), guards: TG.conditionGuards(s, { now: NOW }), areas: TG.painAreas(s) });
const person = (over = {}) => ({ profile: { gender: 'woman', age: 30 }, food: { supp: { flags: [] } }, ...over });
const after = () => { const S = person(); LC.applyCard(S, { picks: ['postpartum'], use: true }, NOW); return S; };
const approve = (S, at = NOW - 60e3) => { LC.answerFollowUp(S, 'ppSince', 'm3-6', NOW - 200 * DAY); LC.setRunOk(S, true, at); LC.setReadiness(S, [], at + 1000); return S; };
const plan = [{ kind: 'run', key: '1-0', title: 'Easy run', band: 'easy', km: 5 }, { kind: 'run', key: '1-1', title: 'Long run', band: 'easy', type: 'long', km: 14 }, { kind: 'run', key: '1-2', title: 'Intervals', band: 'interval', km: 8 }, { kind: 'strength', key: '1-s1', title: 'Runner strength', items: [] }];
const HY = { startedAt: NOW, run: { goal: 'k10', days: 3, level: 'returning' }, side: { kind: 'gym', goal: 'general', days: 3 }, priority: 'run' };
const open = (S, guard = () => ctxFor(S)) => { toasts = []; html = ''; RUI.initRunUi({ S, runGuard: guard, isAthlete: () => false, openSheet: x => { html = x; }, closeSheet() {}, toast: x => toasts.push(x), persist() {}, renderToday() {}, startLive() { toasts.push('STARTED'); }, tab() {}, setGaitMode() {} }); RUI.renderRun(); return html; };
const tap = id => hooks.click({ target: { id, dataset: {}, closest: () => null } });

/* ---------- M01 ---------- */
const jointS = person(); jointS.rehab = { active: { cond: 'postTKR' } };
const careS = person(); LC.applyCard(careS, { picks: ['pregnant'], use: true }, NOW); careS.profile.lifeCard.detail = { ...(careS.profile.lifeCard.detail || {}), care: { restrictions: 'yes' } };
for (const [name, S] of [['after a birth', after()], ['a care team limit', careS], ['a replaced joint', jointS]]) {
  t(`${name}: easy, long and hard runs all go, strength stays`, () => {
    assert.equal(TG.conditionGuards(S, { now: NOW }).noRun, true);
    const c = ctxFor(S), out = RO.applyOffer(plan, RO.runOffer(c, plan));
    assert.equal(out.state, 'auto');
    assert.deepEqual(out.items.map(x => x.kind === 'run'), [false, false, false, false]); assert.equal(out.items[3].title, 'Runner strength');
    assert.equal(RO.applyOffer(plan, RO.runOffer(c, plan), 'keep').items.some(x => x.kind === 'run'), false); // no button declines it
    assert.ok(RG.runStop(c));
  });
  t(`${name}: every day of the hybrid week, and its totals`, () => {
    S.hybrid = structuredClone(HY); HUI.initHybrid({ S, runGuard: () => ctxFor(S) });
    const w = HUI.currentWeek().w; assert.equal(w.days.flatMap(d => d.items).some(x => x.kind === 'run'), false); assert.equal(w.runKm, 0);
    assert.ok(w.days.flatMap(d => d.items).some(x => x.kind === 'gym')); // the gym days stay
    assert.doesNotMatch(HUI.trainCardHtml(), /hyStartRun|data-hyrun/);
  });
  t(`${name}: the running sheet shows no run in any week, no test and no new plan`, () => {
    S.run = { test: null, done: {}, log: [], plan: { id: 'k10', days: 3, startedAt: NOW - 3 * DAY } }; const page = open(S);
    assert.doesNotMatch(page, /all-out|id="runTestSave"|Target:|Warm-up \(/); assert.match(page, /id="runHeld"/);
    hooks.click({ target: { id: '', dataset: {}, closest: s => (s === '[data-runweek]' ? { dataset: { runweek: '3' } } : null) } });
    assert.match(html, /Week 3 of/); assert.doesNotMatch(html, /Target:|Warm-up \(/); assert.match(html, /No running for now/);
  });
}
t('only a fresh approval for this recovery brings the saved plan back', () => {
  const S = approve(after()); const g = TG.conditionGuards(S, { now: NOW }); assert.equal(g.noRun, false);
  assert.equal(RO.banRuns(plan, g), plan); assert.equal(RG.runStop(ctxFor(S)), '');
  const o = RO.runOffer(ctxFor(S), plan); assert.equal(o.reason, 'guard'); assert.equal(RO.applyOffer(plan, o).items.filter(x => x.kind === 'run').length, 3); // back, hard ones still easy
  assert.equal(TG.conditionGuards(approve(after(), NOW - 200 * DAY), { now: NOW }).noRun, true); // old approval
  const s2 = approve(after()); LC.setReadiness(s2, ['pain'], NOW); assert.equal(TG.conditionGuards(s2, { now: NOW }).noRun, true); // symptoms
  const other = approve(after()); other.profile.lifeCard.runOk.episode = 'another'; assert.equal(TG.conditionGuards(other, { now: NOW }).noRun, true);
});
t('pregnancy alone is not a running ban: easy stays, hard becomes easy', () => {
  const S = person(); LC.applyCard(S, { picks: ['pregnant'], use: true }, NOW); assert.equal(TG.conditionGuards(S, { now: NOW }).noRun, false);
  const it = RO.applyOffer(plan, RO.runOffer(ctxFor(S), plan)).items; assert.deepEqual(it.slice(0, 3).map(x => [x.kind, x.band]), [['run', 'easy'], ['run', 'easy'], ['run', 'easy']]);
});
t('pregnancy: no hard run and no strides on any day still to come, though the week rolls past Sunday', () => {
  const S = person(); LC.applyCard(S, { picks: ['pregnant'], use: true }, NOW); const today = '2026-12-26', left = []; let seen = 0;
  for (const goal of ['general', 'k5', 'k10', 'half', 'marathon', 'speed', 'hyrox']) for (let back = 0; back < 28; back++) for (const v2 of [undefined, true]) {
    S.hybrid = { ...structuredClone(HY), startedAt: NOW - back * DAY, run: { goal, days: 4, ...(v2 && { v2, planWeeks: 12 }) } }; HUI.initHybrid({ S, runGuard: () => ctxFor(S) });
    for (const d of HUI.currentWeek().w.days) if (d.date >= today) for (const x of d.items) if (x.kind === 'run') { seen++; if (x.hard || /strides|hard|interval|threshold|steady|sprint/i.test(x.title)) left.push([goal, back, d.date, x.title]); } }
  assert.ok(seen > 300, String(seen)); assert.deepEqual(left.slice(0, 5), []);
});
t('a check that cannot be read means no run starts, never "clear"', () => {
  for (const c of [{ gate: null, guards: { active: [] } }, { gate: { exercise: true }, guards: null }]) { assert.equal(RO.runOffer(c, plan).hold, true); assert.equal(RG.runStop(c), RG.UNCHECKED_RUN); }
  const S = person({ hybrid: structuredClone(HY) }); HUI.initHybrid({ S, runGuard: () => { throw Error('x'); } });
  const warn = console.warn; console.warn = () => {}; try { const td = (new Date().getDay() + 6) % 7; assert.equal(HUI.currentWeek().w.days[td].items.some(x => x.kind === 'run'), false);
    assert.match(open(person(), () => { throw Error('x'); }), /id="runHeld"/); } finally { console.warn = warn; }
});
t('gym programmes: no run item survives, with or without kit to swap to', () => {
  for (const have of [undefined, []]) for (const p of PROGRAMS) for (const d of p.plan) {
    const must = TG.conditionGuards(after(), { now: NOW }).avoid(LIB), out = P.personalDay(d.items, LIB, { ...(have ? { have } : {}), must }).items;
    assert.deepEqual(out.filter(it => TG.isRunItem(LIB[it[0]])).map(it => it[0]), [], `${p.id} ${d.name}`);
  }
  assert.equal(TG.isRunItem(LIB.hyroxRun), true); assert.equal(TG.isRunItem(LIB.accelSprint), true); assert.equal(TG.isRunItem(LIB.yWalkingTreadmill), false); assert.equal(TG.isRunItem(LIB.yRunnerSStretch), false);
});
t('app.js: calendar, day panel, decision, chat, Home and every start read the limited runs', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.equal(app.match(/runMod\.runningDays?\(/g).length, 1); // only inside planRuns
  for (const f of ['function openSetup(k) {\n  if (runItemGuard(k)) return;', "mode === 'sprint' || (mode === 'gait' && gaitMode === 'run')", 'guards: safe(() => condNow())', 'const noRunItems =']) assert.ok(app.includes(f), f);
  assert.match(app.slice(app.indexOf('function startGuided()')).slice(0, 700), /runItemGuard\(exKey\)/); // voice and tap both start here
});

/* ---------- M02 ---------- */
t('a hold: no all-out instruction, no pace button; the plan and the runs already done stay', () => {
  const S = person({ profile: { age: 30, gender: 'man' }, run: { test: null, done: {}, log: [{ at: NOW - 2 * DAY, km: 5, key: '1-0' }], plan: { id: 'k10', days: 3, startedAt: NOW - 3 * DAY } } });
  XS.answerSafety(S, ['doctorNo'], NOW, '2026-12-26'); const page = open(S);
  assert.doesNotMatch(page, /all-out|id="runTestSave"|id="runPlanStart"|id="sprintCheck"|id="runGaitGo"/); assert.match(page, /Your last runs/); assert.match(page, /id="runPlanCard"/);
});
t('a hold that arrives after the sheet was drawn stops the tap', () => {
  const S = person({ profile: { age: 30, gender: 'man' } }); assert.match(open(S), /id="runTestSave"/);
  fields['#runTestKind'] = { value: '5000' }; fields['#runTestTime'] = { value: '25:00' };
  XS.answerSafety(S, ['doctorNo'], NOW, '2026-12-26'); tap('runTestSave'); assert.equal(S.run.test, null); assert.equal(toasts.length, 1);
  tap('sprintRecord'); assert.ok(!toasts.includes('STARTED')); assert.match(html, /id="runHeld"/);
});
t('control: nobody held sees the test and can save it', () => {
  const S = person({ profile: { age: 30, gender: 'man' } }); assert.match(open(S), /all-out/); tap('runTestSave'); assert.equal(S.run.test.secs, 1500);
});

/* ---------- M03 ---------- */
t('25:90 is not a time, in the 5 km test and the 2 km form; 25:59 is', () => {
  const S = person({ profile: { age: 30, gender: 'man' } }); open(S); fields['#runTestKind'] = { value: '5000' };
  for (const v of ['25:90', '25:60', '25.99']) { fields['#runTestTime'] = { value: v }; tap('runTestSave'); assert.equal(S.run.test, null, v); assert.match(toasts.at(-1), /Enter your time/); }
  fields['#runMasTime'] = { value: '8:75' }; tap('runMasSave'); assert.equal(S.run.mas, undefined);
  fields['#runTestTime'] = { value: '25:59' }; tap('runTestSave'); assert.equal(S.run.test.secs, 1559);
});

/* ---------- M07 ---------- */
const logged = S => [S.run.log.map(x => x.km), S.sessions.map(x => x.km)];
t('undo in a new plan keeps the run done in the old plan at the same slot', () => {
  const S = { run: { done: {}, log: [], plan: { id: 'k10', startedAt: NOW - 15 * DAY } } };
  RUI.runDone(S, '1-0', { km: 4, now: NOW - 14 * DAY }); S.run.plan = { id: 'k5', startedAt: NOW - DAY }; S.run.done = {};
  RUI.runDone(S, '1-0', { km: 6, now: NOW }); RUI.runUndo(S, '1-0'); assert.deepEqual(logged(S), [[4], [4]]);
  assert.equal(RUI.runUndo(S, '1-0'), false); assert.deepEqual(logged(S), [[4], [4]]); // undo twice takes nothing more
  RUI.runDone(S, '1-0', { km: 5, now: NOW + 1000 }); RUI.runUndo(S, '1-0'); assert.deepEqual(logged(S), [[4], [4]]);
});
t('undo of a linked GPS run keeps the run and the old plan row', () => {
  for (const workoutId of ['w9', undefined]) {
    const S = { sessions: [{ at: NOW - 3600e3, ex: 'run', kind: 'run', km: 5.2, runId: 'r1', workoutId }], run: { done: {}, log: [{ at: NOW - 14 * DAY, km: 4, key: '1-0' }], plan: { id: 'k5', startedAt: NOW - DAY } } };
    RUI.runDone(S, '1-0', { linkRunId: 'r1', now: NOW }); assert.equal(S.run.log.length, 2);
    RUI.runUndo(S, '1-0'); assert.deepEqual(S.run.log.map(x => x.km), [4]); assert.equal(S.sessions.length, 1); assert.equal(S.sessions[0].runKey, undefined);
  }
});
t('undo of a row from before event ids: the nearest one, and none when it is not clear which', () => {
  const mk = log => ({ sessions: log.map(l => ({ at: l.at, ex: 'run', kind: 'run', km: l.km })), run: { done: { '1-0': NOW }, log, plan: { id: 'k5', startedAt: NOW - DAY } } });
  const S = mk([{ at: NOW - 14 * DAY, km: 4, key: '1-0' }, { at: NOW, km: 6, key: '1-0' }]); RUI.runUndo(S, '1-0'); assert.deepEqual(logged(S), [[4], [4]]);
  const two = mk([{ at: NOW - 5, km: 4, key: '1-0' }, { at: NOW + 5, km: 6, key: '1-0' }]); assert.equal(RUI.runUndo(two, '1-0'), true); assert.deepEqual(logged(two), [[4, 6], [4, 6]]);
});

/* ---------- M08 ---------- */
t('the week number, the week view and the day agree across every hour of the turn-over day', () => {
  for (const startH of [0, 6, 18, 23]) for (const nowH of [0, 1, 10, 18, 23]) for (const back of [6, 7, 13, 14]) {
    const S = { profile: { age: 30 }, run: { done: {}, log: [], plan: { id: 'k10', days: 3, startedAt: new Date(2026, 11, 26 - back, startH, 5).getTime() } } }, now = new Date(2026, 11, 26, nowH, 30).getTime();
    const wk = R.runningWeek(S, undefined, { now }); assert.equal(wk.week, Math.floor(back / 7) + 1, `${startH} ${nowH} ${back}`); const d = wk.days.find(x => x.key === '2026-12-26'); assert.ok(d);
    assert.deepEqual(R.runningDay(S, now, { now }).map(x => x.key), d.items.map(x => x.key)); assert.deepEqual((R.runningDays(S, now, now)['2026-12-26'] || []).map(x => x.key), d.items.map(x => x.key));
  }
});
t('a week that crosses a clock change has seven different days', () => {
  for (const s of [new Date(2026, 2, 24, 23, 30), new Date(2026, 9, 20, 0, 30)]) { const S = { profile: { age: 30 }, run: { done: {}, log: [], plan: { id: 'k10', days: 3, startedAt: s.getTime() } } };
    const keys = [1, 2, 3].flatMap(w => R.runningWeek(S, w).days.map(d => d.key)); assert.equal(new Set(keys).size, 21); for (const w of [1, 2, 3]) for (const d of R.runningWeek(S, w).days) assert.equal(R.weekNumber(S.run, { weeks: Array(9) }, d.at + 12 * 36e5), w); }
});
console.log(`lf-training-runs: ${n} checks passed`);

// 31 Dec 2026: a HYROX run done without GPS is two numbers in a form, not two system pop-ups.
{
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../js/hybrid-ui.js', import.meta.url), 'utf8');
  assert.deepEqual(HUI.handRun('5', '30'), { distM: 5000, movingSec: 1800 }); assert.deepEqual(HUI.handRun('3,2', '18.5'), { distM: 3200, movingSec: 1110 });
  for (const [k, m] of [['', '30'], ['5', ''], ['0', '30'], ['5', '5'], ['120', '900'], ['abc', '30'], ['5', '-3']]) assert.equal(HUI.handRun(k, m), null, `${k} km in ${m}`);
  assert.doesNotMatch(src, /[^.\w]prompt\(/, 'no system pop-ups on the running page');
}

// 31 Dec 2026 (user test): on a HYROX run day Home's button opened hip thrusts and deadlifts called "Today's run".
{
  const { readFileSync } = await import('node:fs'), app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /const todayItems = .*hyNoGym\(\) \? \[\] : TODAY_DEFAULT/, 'no general gym list on a run day');
  const open = app.slice(app.indexOf('function openOverview()'), app.indexOf('function openOverview()') + 1400);
  assert.ok(open.indexOf('holdGuard()') < open.indexOf('hyNoGym()') && open.indexOf('hyNoGym()') < open.indexOf('runFlow()'), 'a hold first, then the run, and only then the gym flow');
  const S = { hybrid: structuredClone(HY), profile: { gender: 'man', age: 30 }, food: {}, sessions: [], workouts: [] };
  HUI.initHybrid({ S, runGuard: () => ctxFor(S) }); const { H: _h, w } = HUI.currentWeek(), iso = XS && new Date(), today = w.days.find(d => d.dow === (iso.getDay() + 6) % 7);
  if (today?.items.some(x => x.kind === 'run')) { assert.match(HUI.trainCardHtml(), /id="hyStartRun"/); S.sessions.push({ at: Date.now(), kind: 'run', runId: 'r1' }); const done = HUI.trainCardHtml(); assert.match(done, /id="hyRunDone"/); assert.doesNotMatch(done, /id="hyStartRun"/); }
  const { LIB: L } = await import('../js/library.js'); for (const x of Object.values(L)) if (x.kind === 'hyrox') assert.doesNotMatch(x.name, /\(/, 'the race distance is not in the name beside a different dose');
}
