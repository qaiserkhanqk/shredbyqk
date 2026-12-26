// Longevity brief 26 Dec 2026, sections 01, 02, 03 and 07: one Fitness Age method, one dated history, safe migration.
// Every expected number below is typed by hand from the brief's own table, never worked out with the code under test.
// Synthetic people only. Run in both Asia/Dubai and Asia/Karachi.
import assert from 'node:assert/strict';
import * as L from '../js/lg-core.js';
import * as H from '../js/lg-history.js';
import { lgModel } from '../js/lg-model.js';
let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const at = (d, time = '10:00') => new Date(`${d}T${time}:00`).getTime(); // the phone's own zone
const NOV = at('2026-11-26'), DEC = at('2026-12-26'), OPT = { now: DEC, tz };
const days = (md, mm, vd, vm) => ({ q: L.FIT_Q, window: 'usual-year', modDays: md, modMinPerDay: mm, vigDays: vd, vigMinPerDay: vm });
const inp = (activity, sex = 'male', o = {}) => ({ sex, age: 43, waistCm: 87, rhr: 65, rhrProtocol: 'seated-rest', activity, ...o });
const person = (o = {}) => ({ profile: { sex: 'male', age: 43 }, fitage: [], ...o });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

/* ---------- the brief's six fixtures ---------- */
for (const [sex, a, pa, raw, shown, band] of [
  ['male', days(4, 40, 0, 0), 0, 47.214, '47.2', '40–49'], ['male', days(5, 32, 0, 0), 1, 50.316, '50.3', '30–39'],
  ['male', days(0, 0, 3, 20), 0, 47.214, '47.2', '40–49'], ['male', days(0, 0, 3, 25), 1, 50.316, '50.3', '30–39'],
  ['female', days(4, 40, 0, 0), 0, 34.589, '34.6', '50–59'], ['female', days(5, 32, 0, 0), 1, 37.263, '37.3', '40–49'],
]) t(`fixture ${sex} ${a.modDays}x${a.modMinPerDay} / ${a.vigDays}x${a.vigMinPerDay}`, () => {
  const r = L.fitnessAge(inp(a, sex)); assert.equal(r.status, 'ready'); assert.equal(r.detail.pa, pa); near(r.value, raw); assert.equal(r.value.toFixed(1), shown); assert.deepEqual([...r.detail.band.bands], [band]);
});
t('the short choices: a choice is kept as a choice, with no invented days', () => {
  assert.equal(L.paFrom({ pick: 'moderate' }), 1); assert.equal(L.paFrom({ pick: 'vigorous' }), 1); assert.equal(L.paFrom({ pick: 'neither' }), 0); assert.equal(L.paFrom({ pick: 'unsure' }), null);
  assert.equal(L.paFrom({ pick: 'unsure', ...days(5, 30, null, null) }), 1);
});
t('boundaries, blanks, impossible and mixed answers', () => {
  assert.equal(L.paFrom(days(5, 30, 0, 0)), 1); assert.equal(L.paFrom(days(5, 29, 0, 0)), 0); assert.equal(L.paFrom(days(4, 60, 2, 60)), 0);
  assert.equal(L.paFrom(days(null, null, 3, 25)), 1); assert.equal(L.paFrom(days(4, 40, null, null)), null); assert.equal(L.paFrom(days(0, null, 0, null)), 0); assert.equal(L.paFrom({}), null);
  for (const bad of [days(9, 40, 0, 0), days(-1, 40, 0, 0), days(4.5, 40, 0, 0), days(5, 2000, 0, 0), days(0, 40, 0, 0), days(5, 0, 0, 0), { ...days(5, 30, 0, 0), window: 'recent-week' }, { ...days(5, 30, 0, 0), pick: 'neither' }]) assert.equal(L.paFrom(bad), null, JSON.stringify(bad));
});
t('exact midpoints keep both groups, and the ends are above or below', () => {
  assert.deepEqual([...L.nearestBand(48.15, 'male').bands], ['30–39', '40–49']); assert.deepEqual([...L.nearestBand(39.2, 'female').bands], ['30–39', '40–49']);
  assert.equal(L.nearestBand(54.41, 'male').kind, 'above-highest'); assert.equal(L.nearestBand(28.29, 'female').kind, 'below-lowest');
});
t('eligibility: no sex, a watch pulse, 19, pregnancy, over 90', () => {
  const a = days(4, 40, 0, 0);
  assert.equal(L.fitnessAge(inp(a, 'unknown')).value, null); assert.equal(L.fitnessAge(inp(a, 'male', { rhrProtocol: 'watch' })).status, 'needs-confirmation');
  assert.equal(L.fitnessAge(inp(a, 'male', { age: 19 })).status, 'ineligible'); assert.equal(L.fitnessAge(inp(a, 'female', { pregnant: true })).status, 'ineligible'); assert.equal(L.fitnessAge(inp(a, 'male', { age: 91 })).detail.band, null);
});

/* ---------- gap C: two dates both survive ---------- */
t('saves on 26 November and 26 December both survive; editing one keeps both dates and one trail', () => {
  const S = person(); const a = H.saveFit(S, inp(days(4, 40, 0, 0)), { now: NOV, tz }), b = H.saveFit(S, inp(days(5, 32, 0, 0)), { now: DEC, tz });
  assert.deepEqual(H.fitHistory(S, OPT).map(r => r.day), ['2026-11-26', '2026-12-26']); assert.equal(S.fitage.length, 0, 'a private check is not copied to the shared list');
  assert.ok(H.correctFit(S, a.id, inp(days(4, 40, 0, 0), 'male', { waistCm: 88 }), OPT));
  const h = H.fitHistory(S, OPT); assert.equal(h.length, 2); assert.equal(h[0].day, '2026-11-26'); assert.equal(h[0].rev, 2); assert.equal(h[0].trail.length, 1); assert.equal(h[0].trail[0].was.waistCm, 87); assert.equal(h[0].inputs.waistCm, 88);
  assert.equal(H.currentFit(S, OPT).record.id, b.id);
});
t('a double tap saves once; a real same-day retest is a second record and the later one is current', () => {
  const S = person(), i = inp(days(4, 40, 0, 0)); H.saveFit(S, i, { now: DEC, tz }); assert.equal(H.saveFit(S, i, { now: DEC + 900, tz }).duplicate, true); assert.equal(S.lg.fitLog.length, 1);
  H.saveFit(S, inp(days(5, 32, 0, 0)), { now: DEC + 36e5, tz }); const c = H.currentFit(S, { now: DEC + 72e5, tz }); assert.equal(c.history.length, 2); assert.equal(c.conflict, null); assert.equal(c.result.detail.pa, 1);
});
t('metabolic and blood pressure readings on two dates both survive; the newest by date is used', () => {
  const S = person(), f = (d, sys, w) => ({ region: 'south-asian', waistCm: w, waistDate: d, bp: { sys, dia: 80, setting: 'clinic', date: d }, treat: { bp: false } });
  H.saveMetab(S, f('2026-11-26', 128, 90), { now: NOV, tz }); H.saveMetab(S, f('2026-12-26', 122, 87), { now: DEC, tz }); H.saveMetab(S, f('2026-12-26', 122, 87), { now: DEC + 1e6, tz });
  assert.deepEqual(H.bpHistory(S, OPT).map(r => r.sys), [128, 122]); assert.deepEqual(H.metabHistory(S, OPT).map(r => r.waistCm), [90, 87]);
  H.saveMetab(S, f('2026-10-01', 150, 95), { now: DEC + 2e6, tz }); // an older reading typed last
  assert.equal(H.currentMetab(S, OPT).bp.sys, 122); assert.equal(H.currentMetab(S, OPT).waistCm, 87); assert.equal(S.lg.metab.bp.sys, 122, 'an older build after a rollback finds the newest reading');
});

/* ---------- gaps A and B: one answer from every record ---------- */
const legacyYes = (when = DEC) => ({ at: when, activityConfirmed: true, vo2: 50.3, met: 14.4, fitnessAge: 33, diff: -10, pct: 106, age: 43, sex: 'male', waist: 87, rhr: 65, rhrSource: 'manual', rhrAt: null, active: true });
t('an old Yes is a previous estimate: never PA = 1, never "not estimated yet"', () => {
  const S = person({ fitage: [legacyYes(NOV)] }), c = H.currentFit(S, OPT); assert.equal(c.result.status, 'previous'); assert.equal(c.result.value, null); assert.equal(c.previous.day, '2026-11-26'); assert.equal(c.result.action.id, 'confirm-activity');
  assert.equal(lgModel(S, OPT).fit.status, 'previous');
});
t('both save directions give the tile the same result', () => {
  const act = days(4, 40, 0, 0), A = person({ fitage: [{ ...legacyYes(), activity: act, rhrProtocol: 'seated-rest', active: false }] }), B = person(); H.saveFit(B, inp(act), OPT);
  for (const S of [A, B]) { const m = lgModel(S, OPT); assert.equal(m.fit.status, 'ready'); near(m.fit.value, 47.214); assert.deepEqual([...m.fit.detail.band.bands], ['40–49']); }
});
t('confirming an old record keeps its date and its old number on the trail', () => {
  const S = person({ fitage: [legacyYes(NOV)] }), id = `fa-${NOV}`;
  assert.ok(H.correctFit(S, id, inp({ pick: 'neither' }), { ...OPT, fill: i => ({ activity: i.activity, rhrProtocol: 'seated-rest', active: false, vo2: 47.2, fitnessAge: 45 }) }));
  assert.equal(S.fitage.length, 1); assert.equal(S.fitage[0].at, NOV); assert.equal(S.fitage[0].trail[0].was.fitnessAge, 33); near(H.currentFit(S, OPT).result.value, 47.214);
});
t('hide works from either switch; pregnancy withholds an older estimate too', () => {
  for (const o of [{ prefs: { hideFitnessAge: true } }, { lg: { hidden: { fit: true } } }]) { const S = person({ fitage: [legacyYes()], ...o }); assert.equal(H.currentFit(S, OPT).result.status, 'hidden'); assert.equal(H.fitHistory(S, OPT).length, 0); }
  const P = person({ fitage: [{ ...legacyYes(), sex: 'female' }] }); P.profile = { sex: 'female', age: 31, pregnant: true }; assert.equal(H.currentFit(P, OPT).result.status, 'ineligible');
});

/* ---------- migration ---------- */
const snap = (d = '2026-12-20', a = { modDays: 4, modMinPerDay: 40, vigDays: 0, vigMinPerDay: 0 }) => ({ age: 43, waistCm: 87, rhr: 65, rhrProtocol: 'seated-rest', date: d, activity: a });
const met = { region: 'south-asian', waistCm: 92, waistDate: '2026-12-10', bp: { sys: 124, dia: 80, setting: 'clinic', date: '2026-12-10' }, treat: { bp: false } };
const fixtures = { 'legacy-only': { fitage: [legacyYes(NOV)] }, 'current-only': { lg: { fit: snap(), metab: met } }, mixed: { fitage: [legacyYes(NOV)], lg: { fit: snap(), metab: met, grip: [{ kg: 30, date: '2026-12-01' }] } },
  corrupt: { fitage: [null, 'x', { at: 'no' }, legacyYes(NOV)], lg: { fit: snap('not a date'), fitLog: [null, 7, { id: 'a' }], bpLog: 'junk', metab: { bp: null } } } };
for (const [name, fx] of Object.entries(fixtures)) t(`migration ${name}: twice adds nothing, loses nothing, invents nothing`, () => {
  const S = person(JSON.parse(JSON.stringify(fx))), before = JSON.stringify([S.fitage, S.lg?.fit, S.lg?.metab, S.lg?.grip]), seen = H.fitHistory(S, OPT).map(r => [r.id, r.day, r.result.status]);
  H.migrate(S, OPT); const once = JSON.stringify(S); assert.equal(H.migrate(S, { now: DEC + 9e8 }).added, 0); assert.equal(JSON.stringify(S), once);
  assert.equal(JSON.stringify([S.fitage, S.lg?.fit, S.lg?.metab, S.lg?.grip]), before); assert.deepEqual(H.fitHistory(S, OPT).map(r => [r.id, r.day, r.result.status]), seen); assert.ok((S.lg.fitLog || []).filter(r => r?.src === 'migrated').length <= 1);
});
t('two results for one day with no order: both kept, the comparison withheld, fixed by deleting one', () => {
  const S = person({ fitage: [{ ...legacyYes(DEC), activity: days(5, 32, 0, 0), rhrProtocol: 'seated-rest' }], lg: { fit: snap('2026-12-26') } }); H.migrate(S, OPT);
  const c = H.currentFit(S, OPT); assert.equal(c.result.status, 'conflict'); assert.equal(c.result.value, null); assert.equal(c.conflict.length, 2);
  H.deleteFit(S, `fa-${DEC}`, OPT); near(H.currentFit(S, OPT).result.value, 47.214);
});
t('a phone that cannot save, or saves only part, keeps its old data and tries again', () => {
  for (const [save, stored] of [[() => false, null], [() => { throw new Error('full'); }, null], [() => true, () => ({ lg: { fitLog: [] } })]]) {
    const S = person({ lg: { fit: snap(), metab: met } }), was = JSON.stringify(S); assert.equal(H.migrateAtStart(S, save, { now: DEC, stored }).ok, false); assert.equal(JSON.stringify(S), was); assert.equal(lgModel(S, OPT).fit.status, 'ready');
    let disk; assert.deepEqual(H.migrateAtStart(S, () => { disk = JSON.parse(JSON.stringify(S)); return true; }, { now: DEC, stored: () => disk }), { added: 3, ok: true });
  }
});
t('deleted stays deleted: a rerun, an old window and an old backup cannot bring it back', () => {
  const S = person({ fitage: [legacyYes(NOV)], lg: { fit: snap(), metab: { ...met, bp: { ...met.bp, sys: 150 } } } }), old = JSON.parse(JSON.stringify(S)); H.migrate(S, OPT);
  for (const r of H.fitHistory(S, OPT)) H.deleteFit(S, r.id, OPT); for (const r of H.bpHistory(S, OPT)) H.deleteMetab(S, r.id, OPT);
  const empty = X => { assert.equal(H.fitHistory(X, OPT).length, 0); assert.equal(H.bpHistory(X, OPT).length, 0); assert.equal(H.currentFit(X, OPT).result.status, 'no-data'); };
  H.migrate(S, OPT); empty(S); assert.ok(!/"waistCm":87|"waist":87|"rhr":65/.test(JSON.stringify([S.fitage, S.lg.fitLog, S.lg.fit])), 'the values are gone, only the id and date stay');
  S.lg.fit = snap(); empty(S); // an old window writes its copy again
  const back = H.keepRemovals(S, old); empty(back); H.migrate(back, OPT); empty(back); assert.equal(H.currentMetab(back, OPT).waistCm, 92, 'what was not deleted is restored');
});
t('a restore keeps hidden results hidden', () => { const now = person({ lg: { hidden: { fit: true, met: true } } }), b = H.keepRemovals(now, person({ fitage: [legacyYes()] })); assert.ok(H.fitHidden(b)); assert.equal(b.lg.hidden.met, true); });

/* ---------- blood pressure safety across the history ---------- */
const bpForm = (sys, dia, date) => ({ region: null, treat: {}, bp: { sys, dia, date, setting: 'clinic' } });
t('a very high reading holds after an older normal one is added, after an empty box, and when undated', () => {
  const S = person(); H.saveMetab(S, bpForm(195, 125, '2026-12-26'), OPT); H.saveMetab(S, bpForm(118, 76, '2026-12-01'), OPT); H.saveMetab(S, bpForm(null, null, null), OPT); assert.equal(lgModel(S, OPT).bp.tier, 'severe');
  const U = person(); H.saveMetab(U, bpForm(118, 76, '2026-12-26'), { now: DEC - 5e3, tz }); H.saveMetab(U, bpForm(195, 125, null), OPT); assert.equal(lgModel(U, OPT).bp.tier, 'severe');
  const V = person(); H.saveMetab(V, bpForm(195, 125, '2026-12-20'), OPT); H.saveMetab(V, bpForm(118, 76, null), OPT); assert.equal(lgModel(V, OPT).bp.tier, 'severe');
  H.saveMetab(S, bpForm(120, 78, '2026-12-26'), { now: DEC + 6e5, tz }); assert.equal(lgModel(S, { now: DEC + 7e5, tz }).bp.tier, 'none');
});
t('local midnight and month end: the day is the member\'s own', () => { const S = person(), a = at('2026-11-30', '23:59'); H.saveFit(S, inp(days(4, 40, 0, 0)), { now: a, tz }); H.saveFit(S, inp(days(5, 32, 0, 0)), { now: a + 12e4, tz }); assert.deepEqual(S.lg.fitLog.map(r => r.day), ['2026-11-30', '2026-12-01']); });
/* ---------- the short rows of 25 December (batch 4) join the one history ---------- */
const E = (o = {}) => person({ lg: { fitHistory: [{ date: '2026-10-01', ecrf: 47.2, band: 'Similar to the 40–49 group average', age: 43, waistCm: 87, rhr: 65, version: 'v1' }, { date: '2026-11-26', ecrf: 50.3, band: 'Similar to the 30–39 group average', age: 43, waistCm: 87, rhr: 65, version: 'v1' }],
  bpHistory: [{ date: '2026-10-01', dated: true, sys: 128, dia: 84, setting: 'clinic' }, { date: '2026-11-02', dated: false, sys: 190, dia: 124, setting: null }], metHistory: [{ date: '2026-10-01', k: 1, n: 3, flagged: ['waist'], version: 'v1' }], ...o } });
t('short rows: moved once, with their dates, and the short lists go', () => {
  const S = E(); assert.equal(H.migrate(S, OPT).added, 4); assert.equal(S.lg.fitHistory, undefined); assert.equal(S.lg.bpHistory, undefined); assert.equal(S.lg.metHistory.length, 1);
  const once = JSON.stringify(S); assert.equal(H.migrate(S, OPT).added, 0); assert.equal(JSON.stringify(S), once);
  assert.deepEqual(H.fitHistory(S, OPT).map(r => [r.day, r.result.status, r.result.value.toFixed(3), r.result.detail.pa]), [['2026-10-01', 'ready', '47.214', 0], ['2026-11-26', 'ready', '50.316', 1]]);
  assert.deepEqual(H.bpHistory(S, OPT).map(r => [r.date, r.sys]), [['2026-10-01', 128], [null, 190]]);
  assert.ok(S.lg.fitLog.every(r => r.inputs.activity === null), 'no activity answer is made up in the record');
});
t('short rows: a figure that fits neither answer, or an older method, stays an earlier estimate', () => {
  for (const o of [{ ecrf: 44 }, { version: 'v0' }]) { const S = E(); Object.assign(S.lg.fitHistory[1], o); H.migrate(S, OPT); assert.equal(H.fitHistory(S, OPT)[1].result.status, 'previous'); }
});
t('short rows: the same check kept twice by that build becomes one record', () => {
  const S = E({ fit: snap('2026-11-26'), metab: { region: null, bp: { sys: 128, dia: 84, setting: 'clinic', date: '2026-10-01' }, treat: {} } });
  S.lg.fitHistory[1].ecrf = Math.round(L.fitnessAge({ ...S.lg.fit, sex: 'male' }).value * 10) / 10; H.migrate(S, OPT);
  assert.deepEqual(H.fitHistory(S, OPT).map(r => r.day), ['2026-10-01', '2026-11-26']); assert.equal(H.bpHistory(S, OPT).length, 2);
});
t('short rows: a deleted reading does not come back from a backup made by that build', () => {
  const S = E({ fit: snap('2026-11-26'), metab: { region: null, bp: { sys: 128, dia: 84, setting: 'clinic', date: '2026-10-01' }, treat: {} } }); S.lg.fitHistory[1].ecrf = Math.round(L.fitnessAge({ ...S.lg.fit, sex: 'male' }).value * 10) / 10;
  const old = JSON.parse(JSON.stringify(S)); H.migrate(S, OPT); for (const r of H.fitHistory(S, OPT)) H.deleteFit(S, r.id, OPT); for (const r of H.bpHistory(S, OPT)) H.deleteMetab(S, r.id, OPT);
  const back = H.keepRemovals(S, old); H.migrate(back, OPT); assert.equal(H.fitHistory(back, OPT).length, 0); assert.equal(H.bpHistory(back, OPT).length, 0); assert.equal(back.lg.fitHistory, undefined);
});
t('short rows: corrected first, then deleted, it still does not come back from that backup', () => {
  const S = E({ fit: snap('2026-11-26') }); S.lg.fitHistory[1].ecrf = Math.round(L.fitnessAge({ ...S.lg.fit, sex: 'male' }).value * 10) / 10; const old = JSON.parse(JSON.stringify(S)); H.migrate(S, OPT);
  for (const r of H.fitHistory(S, OPT)) { H.correctFit(S, r.id, { ...r.inputs, activity: { pick: 'neither' }, waistCm: 91 }, OPT); H.deleteFit(S, r.id, OPT); }
  const back = H.keepRemovals(S, old); H.migrate(back, OPT); assert.deepEqual(H.fitHistory(back, OPT).map(r => r.day), []);
});
t('short rows: a phone that cannot save keeps them as they were; a damaged row is left alone', () => {
  const S = E(), was = JSON.stringify(S); assert.equal(H.migrateAtStart(S, () => false, { now: DEC }).ok, false); assert.equal(JSON.stringify(S), was);
  const X = E(); X.lg.fitHistory.push({ date: 'soon', ecrf: 1 }); X.lg.bpHistory = 'junk'; H.migrate(X, OPT); assert.deepEqual(X.lg.fitHistory, [{ date: 'soon', ecrf: 1 }]); assert.equal(X.lg.bpHistory, 'junk'); H.migrate(X, OPT); assert.equal(X.lg.fitLog.length, 2);
});
t('short rows: a very high reading among them still counts for safety', () => { const S = E(); H.migrate(S, OPT); assert.equal(lgModel(S, OPT).bp.tier, 'severe'); });
t('the five-check counts come from the logs, beside the older kept counts, and nothing new is stored', () => {
  const S = E(), f = (d, sys, w) => ({ region: 'south-asian', waistCm: w, waistDate: d, bp: { sys, dia: 80, setting: 'clinic', date: d }, treat: { bp: false } });
  H.saveMetab(S, f('2026-11-26', 124, 87), { now: NOV, tz }); H.saveMetab(S, f('2026-12-26', 138, 95), { now: DEC, tz }); const was = JSON.stringify(S);
  const rows = H.metEarlier(S, (X, o) => lgModel(X, o).met, OPT); assert.deepEqual(rows.map(r => [r.date, r.flagged]), [['2026-10-01', ['waist']], ['2026-11-26', []], ['2026-12-26', ['waist', 'bp']]]); assert.equal(JSON.stringify(S), was);
});

console.log(`lg-history: ${n} passed (${tz})`);
