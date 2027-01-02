// One leading action, the private month and the guided physical check (26 Dec 2026, Longevity brief sections 04 to 07).
// Synthetic people only. Expected values are written by hand, not worked out with the code under test.
// Run in both zones: TZ=Asia/Dubai node tests/lg-lead-month.test.mjs; TZ=Asia/Karachi node tests/lg-lead-month.test.mjs
import assert from 'node:assert/strict';
const mem = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const H = await import('../js/lg-history.js'), P = await import('../js/lg-physical.js'), M = await import('../js/lg-month.js');
const PHYS = await import('../js/lg-phys-ui.js'), XS = await import('../js/exercise-safety.js');
const { leadAction, withPrivateFit } = await import('../js/lg-lead.js'), { lgModel } = await import('../js/lg-model.js');
const TZ = process.env.TZ || 'Asia/Dubai', at = d => Date.parse(`${d}T12:00:00${TZ === 'Asia/Karachi' ? '+05:00' : '+04:00'}`), NOW = at('2026-12-26');
let n = 0; const test = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL ' + name); throw e; } };
// 26 Dec 2026, deliberate change: a physical test now needs the sign-up safety check answered, so these people have answered it.
const ANSWERED = { answeredAt: 1 }, person = (o = {}) => ({ profile: { sex: 'male', age: 43, ageBand: 'adult', tz: TZ, exSafety: { ...ANSWERED } }, fitage: [], readiness: [], sessions: [], longevity: {}, lg: {}, ...o });
const tile = (id, o = {}) => ({ id, title: { fitage: 'Fitness age', heart: 'Heart', bloods: 'Blood results', skin: 'Skin' }[id], go: { heart: 'vitals' }[id] || id, value: null, at: null, ...o });
const tiles = [tile('fitage'), tile('heart'), tile('skin'), tile('bloods')];
const lead = (S, o = {}) => leadAction({ S, m: lgModel(S, { now: NOW, tz: TZ }), tiles, phys: P.status(S, { now: NOW, tz: TZ }), now: NOW, ...o });
const act = pick => ({ q: 'hunt-usual-year-v1', window: 'usual-year', pick }), inp = (o = {}) => ({ sex: 'male', age: 43, waistCm: 87, rhr: 65, rhrProtocol: 'seated-rest', activity: act('moderate'), ...o });
const YES = { space: true, support: true, unsteady: false };

/* ---------- one leading action ---------- */
test('a new member: one start, and it is not a blood report', () => { const l = lead(person()); assert.equal(l.cta, 'Start my longevity check'); assert.equal(l.act, 'fit'); assert.ok(!/blood report/i.test(JSON.stringify(l))); });
test('an old Yes: the same check carries on', () => { const l = lead(person({ fitage: [{ at: at('2026-12-20'), activityConfirmed: true, active: true, vo2: 50.3, fitnessAge: 33, age: 43, sex: 'male', waist: 87, rhr: 65 }] })); assert.equal(l.cta, 'Continue my check'); assert.match(l.line, /previous Fitness Age estimate is saved/); });
test('"Not now" moves on to the next thing, never to a blood report', () => { const S = person({ longevity: { deferred: { fitage: NOW + 1e6, phys: NOW + 1e6 } } }); const l = lead(S); assert.equal(l.id, 'heart'); S.longevity.deferred.heart = NOW + 1e6; assert.equal(lead(S).cta, null); });
test('a very high blood pressure reading leads, and cannot be put off', () => { const S = person({ longevity: { deferred: { fitage: NOW + 1e6, urgent: NOW + 1e6 } } }); H.saveMetab(S, { bp: { sys: 195, dia: 125, setting: 'home', date: '2026-12-26' } }, { now: NOW, tz: TZ }); const l = lead(S); assert.equal(l.kind, 'urgent'); assert.equal(l.defer, false); assert.equal(l.act, 'bp'); });
test('hidden Fitness Age is never offered', () => { const S = person(); H.setFitHidden(S, true); assert.notEqual(lead(S).id, 'fitage'); delete S.profile.exSafety; assert.notEqual(lead(S).id, 'fitage', 'also when no physical test may be offered (26 Dec 2026)'); });
test('pregnancy and under 20: no Fitness Age start', () => { for (const S of [person({ profile: { sex: 'female', age: 30, pregnant: true, tz: TZ } }), person({ profile: { sex: 'male', age: 19, tz: TZ } })]) assert.notEqual(lead(S).cta, 'Start my longevity check'); });
test('a check saved privately fills the member\'s own Fitness age row, and its next date is the only thing noted outside', () => {
  const S = person(); H.saveCheck(S, H.currentFit(S, { now: NOW, tz: TZ }), inp(), null, { now: NOW, tz: TZ });
  const t = withPrivateFit(tiles, H.currentFit(S, { now: NOW, tz: TZ }))[0]; assert.equal(t.value, '30–39'); assert.equal(t.at, NOW); assert.notEqual(lead(S).id, 'fitage');
  assert.deepEqual(S.longevity, { due: { fitage: NOW + 30 * 864e5 } }); assert.equal(S.fitage.length, 0);
});
test('a changed activity answer never draws an arrow', () => { const S = person(); H.saveFit(S, inp({ activity: act('neither') }), { now: at('2026-11-26'), tz: TZ }); H.saveFit(S, inp(), { now: NOW, tz: TZ }); assert.equal(withPrivateFit(tiles, H.currentFit(S, { now: NOW, tz: TZ }))[0].dir, null); });

/* ---------- the safety decision, at every start ---------- */
test('who is not offered a physical test', () => {
  const no = (o, why) => { const r = P.mayStart(person(o), { now: NOW, tz: TZ }); assert.equal(r.ok, false, why); assert.equal(r.why, why); assert.ok(r.text.length > 10); };
  no({ profile: { sex: 'male', age: 16, ageBand: 'under18' } }, 'minor'); no({ profile: { sex: 'female', age: 30, pregnant: true } }, 'pregnancy'); no({ profile: { sex: 'male' } }, 'age');
  no({ rehab: { active: { cond: 'acl', paused: null } } }, 'rehab');
  assert.equal(P.mayStart(person({ rehab: { active: { cond: 'acl', paused: { where: 'Session stopped' } } } }), { now: NOW, tz: TZ }).why, 'safety-stop');
  assert.equal(P.mayStart(person({ profile: { sex: 'male', age: 43, exSafety: { exertional: true } } }), { now: NOW, tz: TZ }).why, 'doctor');
});
test('a skipped or never answered safety check starts no test, at any step; answering it opens the check', () => {
  for (const exSafety of [undefined, { skippedAt: NOW }, { clearedAt: NOW }]) {
    const S = person({ profile: { sex: 'male', age: 43, exSafety } }), r = P.mayStart(S, { now: NOW, tz: TZ }); assert.equal(r.ok, false); assert.equal(r.why, 'safety-check');
    assert.equal(P.mayStart(S, { now: NOW, tz: TZ, answers: YES }).why, 'safety-check', 'the three quick answers do not stand in for it');
    assert.equal(P.status(S, { now: NOW, tz: TZ }).state, 'goal', 'still offered, so the member can find it');
    PHYS.reset(); const h = PHYS.html(S, { now: NOW }); assert.match(h, /data-pc="health"/); assert.ok(!/data-pc="(goal|safety|start|run)"/.test(h));
    XS.answerSafety(S, [], NOW, '2026-12-26'); assert.equal(P.mayStart(S, { now: NOW, tz: TZ, answers: YES }).ok, true); assert.ok(!/data-pc="health"/.test(PHYS.html(S, { now: NOW })));
    XS.answerSafety(S, ['exertional'], NOW, '2026-12-26'); assert.equal(P.mayStart(S, { now: NOW, tz: TZ, answers: YES }).why, 'doctor');
  }
  assert.equal(P.mayStart(person({ profile: { sex: 'female', age: 30, pregnant: true } }), { now: NOW, tz: TZ }).why, 'pregnancy', 'the plainer reason still comes first');
});
test('the three questions: a blank is not a No, a fall or feeling unsteady means not alone', () => {
  const S = person(), q = a => P.mayStart(S, { now: NOW, tz: TZ, answers: a });
  assert.equal(q({}).why, 'unanswered'); assert.equal(q({ ...YES, unsteady: true }).why, 'unsteady'); assert.equal(q({ ...YES, space: false }).why, 'no-space'); assert.equal(q({ ...YES, support: false }).why, 'no-support'); assert.equal(q(YES).ok, true);
});
test('a paused check keeps no safety answer, and a new restriction holds it', () => { const S = person(); P.saveDraft(S, { test: 'chair', setup: { chairCm: 45 }, answers: YES }, NOW); assert.deepEqual(Object.keys(S.lg.physical.draft).sort(), ['at', 'setup', 'test']); assert.equal(P.status(S, { now: NOW, tz: TZ }).state, 'draft'); S.profile.exSafety = { exertional: true }; assert.equal(P.status(S, { now: NOW, tz: TZ }).state, 'held'); });

/* ---------- trials ---------- */
test('blank, zero and stopped are three different things', () => {
  const S = person(); assert.match(P.saveTrial(S, { test: 'chair' }, { now: NOW, tz: TZ }).error, /enter 0/); assert.equal(P.history(S).length, 0);
  const z = P.saveTrial(S, { test: 'chair', value: 0 }, { now: NOW, tz: TZ }).rec; assert.equal(z.value, 0); assert.equal(z.status, 'done');
  const s = P.saveTrial(S, { test: 'chair', value: 7, stop: 'pain' }, { now: NOW + 1e5, tz: TZ }).rec; assert.equal(s.value, null); assert.equal(s.status, 'stopped');
});
test('chair rises: 11 then 13 with the same set-up; arms, help, height or camera are never compared', () => {
  const S = person(), a = { now: at('2026-11-26'), tz: TZ }, b = { now: NOW, tz: TZ };
  P.saveTrial(S, { test: 'chair', value: 11, setup: { chairCm: 45, arms: false } }, a); const r = P.saveTrial(S, { test: 'chair', value: 13, setup: { chairCm: 45 } }, b).rec;
  const c = P.compare(S, r); assert.equal(c.prev.value, 11); assert.equal(c.d, 2); assert.equal(c.word, 'better');
  for (const [setup, src] of [[{ chairCm: 45, arms: true }, 'manual'], [{ chairCm: 50 }, 'manual'], [{ chairCm: 45, assisted: true }, 'manual'], [{ chairCm: 45 }, 'camera']]) { const T = person(); P.saveTrial(T, { test: 'chair', value: 11, setup: { chairCm: 45 } }, a); const x = P.compare(T, P.saveTrial(T, { test: 'chair', value: 13, setup, src }, b).rec); assert.equal(x.prev, null); assert.equal(x.changed, true); }
});
test('usual walk: 4 metres in 5 seconds is 0.80 m/s; no tape or no helper means no speed', () => {
  const ok = { metres: 4, measured: true, secs: 5, timedByHelper: true }; assert.equal(P.readTrial('walk4', { setup: ok }).value, 0.8);
  for (const bad of [{ measured: false }, { timedByHelper: false }, { secs: null }, { secs: 0 }, { secs: -5 }, { metres: null }, { metres: 3 }]) assert.ok(P.readTrial('walk4', { setup: { ...ok, ...bad } }).error, JSON.stringify(bad));
});
test('the walk ships off, and the walking goal then uses Timed up and go', () => { assert.equal(P.walkOn(), false); assert.ok(!P.choices().includes('walk4')); assert.equal(P.testFor('walk'), 'tug'); mem.shred_launch_flags_v1 = '{"guidedWalk":true}'; assert.equal(P.testFor('walk'), 'walk4'); delete mem.shred_launch_flags_v1; });
test('correct keeps the date and the trail; delete leaves no result; a double tap is one record', () => {
  const S = person(), a = P.saveTrial(S, { test: 'chair', value: 11 }, { now: NOW, tz: TZ }), b = P.saveTrial(S, { test: 'chair', value: 11 }, { now: NOW + 500, tz: TZ }); assert.equal(b.duplicate, true); assert.equal(P.history(S).length, 1);
  P.correctTrial(S, a.rec.id, { value: 12 }, NOW + 1000); assert.equal(P.history(S)[0].value, 12); assert.equal(P.history(S)[0].at, NOW); assert.equal(P.history(S)[0].trail[0].was.value, 11);
  P.deleteTrial(S, a.rec.id, NOW + 2000); assert.equal(P.history(S).length, 0); assert.ok(!/:12[,}\]]/.test(JSON.stringify(S.lg.physical.log))); // the value 12, not a "12" inside a random id or a time (1 Jan 2027)
});
test('how stairs felt is kept apart from the test', () => { const S = person(); P.setGoal(S, 'stairs', '', NOW); P.saveTrial(S, { test: 'chair', value: 13 }, { now: NOW, tz: TZ }); P.saveDaily(S, 'easier', { now: NOW, tz: TZ }); assert.equal(P.history(S)[0].daily, undefined); assert.equal(P.lastDaily(S).ans, 'easier'); });

/* ---------- the month ---------- */
const days = (ym, list, v) => list.map(d => ({ at: Date.parse(`${ym}-${String(d).padStart(2, '0')}T07:00:00+04:00`), wake: `${ym}-${String(d).padStart(2, '0')}`, sleepQ: v, fatigue: v, stress: v, soreness: v }));
const D12 = [1, 2, 3, 4, 8, 9, 10, 11, 15, 16, 17, 18]; // three different weeks
test('12 full days over 3 weeks in each month: daily means, 50 up from 33', () => { // every answer 5 → 100·(28−20)/24 = 33.33; every answer 4 → 50
  const r = M.monthReview(person({ readiness: [...days('2026-11', D12, 5), ...days('2026-12', D12, 4)] }), { now: NOW, tz: TZ }); assert.equal(r.win.id, 'rec'); assert.match(r.win.text, /averaged 50 of 100, up from 33/); assert.equal(r.recovery.b.mean, 50);
});
test('11 days, or 12 days in 2 weeks: counts only, no average', () => {
  for (const l of [D12.slice(1), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(x => x + 5)]) { const m = M.recoveryMonth(days('2026-12', l, 4), '2026-12', TZ); if (l.length === 11) assert.equal(m.enough, false); assert.equal(m.enough, l.length >= 12 && m.weeks >= 3); if (!m.enough) assert.equal(m.mean, null); }
  const r = M.monthReview(person({ readiness: [...days('2026-11', D12, 5), ...days('2026-12', D12.slice(1), 4)] }), { now: NOW, tz: TZ }); assert.equal(r.win, null); assert.ok(r.missing.some(x => /11 this month, 12 the month before/.test(x.text)));
});
test('the same day twice counts once, the latest answer; an estimate or a part answer does not count', () => { const l = days('2026-12', [1], 4), again = { ...l[0], at: l[0].at + 1000, sleepQ: 1, fatigue: 1, stress: 1, soreness: 1 }; assert.equal(M.recoveryMonth([l[0], again, { ...l[0], wake: '2026-12-02', est: true }, { ...l[0], wake: '2026-12-03', stress: null }], '2026-12', TZ).days, 1); });
test('fewer metabolic checks measured is never an improvement', () => { const c = o => ({ sampleDate: o.d, detail: { criteria: Object.fromEntries(['waist', 'tg', 'hdl', 'bp', 'glucose'].map((k, i) => [k, { status: o.s[i] }])) } }); const f = 'flagged', k = 'clear', u = 'unknown';
  assert.deepEqual(M.compareMet(c({ d: 'a', s: [f, f, k, k, k] }), c({ d: 'b', s: [f, k, k, k, u] })), { same: false }); assert.deepEqual(M.compareMet(c({ d: 'a', s: [f, f, k, k, k] }), c({ d: 'b', s: [f, k, k, k, k] })), { same: true, checks: 5, before: 2, after: 1 }); });
test('a changed activity answer is said, and is not a win', () => { const S = person(); H.saveFit(S, inp({ activity: act('neither') }), { now: at('2026-11-26'), tz: TZ }); H.saveFit(S, inp(), { now: NOW, tz: TZ }); const r = M.monthReview(S, { now: NOW, tz: TZ }); assert.equal(r.win, null); assert.ok(r.facts.some(f => /activity answer changed/.test(f.text))); });
test('an urgent reading replaces any good news', () => { const S = person({ readiness: [...days('2026-11', D12, 5), ...days('2026-12', D12, 4)] }); H.saveMetab(S, { bp: { sys: 195, dia: 125, setting: 'home', date: '2026-12-26' } }, { now: NOW, tz: TZ }); const r = M.monthReview(S, { now: NOW, tz: TZ }); assert.equal(r.win, null); assert.equal(r.watch.id, 'urgent'); });
test('empty account: what is missing, no invented win, a date, and the member\'s own next step is kept for that month', () => { const S = person(), r = M.monthReview(S, { now: NOW, tz: TZ }); assert.equal(r.win, null); assert.equal(r.watch, null); assert.ok(r.missing.length >= 2); assert.equal(r.nextDate, '2027-01-01'); M.savePlan(S, 'Walk after dinner', { now: NOW, tz: TZ }); assert.equal(M.monthReview(S, { now: NOW, tz: TZ }).next, 'Walk after dinner'); assert.equal(M.monthReview(S, { now: at('2027-01-05'), tz: TZ }).own, false); });
test('reading an earlier month changes nothing', () => { const S = person({ readiness: days('2026-12', D12, 4) }); H.saveFit(S, inp(), { now: NOW, tz: TZ }); const was = JSON.stringify(S); M.monthReview(S, { now: NOW, tz: TZ }); assert.equal(JSON.stringify(S), was); });
test('no wording promises or grades', () => { for (const t of [JSON.stringify(P.TESTS), JSON.stringify(P.GOALS), JSON.stringify(P.PRE)]) assert.ok(!/accurate|validated|diagnos|\btreat|\bcure|unlock|elevate|normal for|risk score|Short Physical/i.test(t)); });
/* ---------- lab summary under 18 ---------- */
const DS = await import('../js/doctor-summary.js');
test('lab summary under 18: no adult comment, the lab range still decides, an urgent line stays, and it says why', () => {
  const S = (age, bloods) => ({ profile: { sex: 'male', age }, longevity: { bloods } }), T0 = at('2026-12-10');
  const kid = DS.summaryModel(S(15, [{ id: 'k', value: 7.2, unit: 'mmol/L', si: 7.2, at: T0 }, { id: 'ldl', value: 6, unit: 'mmol/L', si: 6, at: T0 }]), { now: NOW }), adult = DS.summaryModel(S(40, [{ id: 'ldl', value: 6, unit: 'mmol/L', si: 6, at: T0 }]), { now: NOW });
  assert.ok(adult.flagged.some(r => r.levelText)); assert.match(kid.notes[0], /under 18/); assert.ok(!/under 18/.test(adult.notes.join())); assert.ok(!kid.flagged.some(r => r.level === 'review'));
  assert.ok(kid.flagged.some(r => r.id === 'k' && r.level === 'urgent' && r.levelText));
});
console.log(`lg-lead-month: ${n} passed (${TZ})`);
