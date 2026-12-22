// The shared health record and the history behind a body-map area (QK one-phone brief §5, 22 Dec 2026).
// Run: TZ=Asia/Dubai node tests/health-record.test.mjs
import * as R from '../js/health-record.js';
import * as B from '../js/bloods.js';
import * as D from '../js/studio-health-data.js';
import { reportModel, collections } from '../js/bloodreport.js';
import { getBloodsSignals } from '../js/bloodsplan.js';
import { lgModel } from '../js/lg-model.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const at = (d, h = 8) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).getTime(), NOW = at('2026-12-22', 12), DAY = 864e5;
const e = (id, value, date, x = {}) => { const m = B.marker(id), unit = x.unit || m.units[0]; return { id, unit, value, si: B.toSI(m, unit, value), at: at(date), via: 'report', confirmed: true, draw: 'd' + date, ...x }; };
const base = () => [
  e('ldl', 3.9, '2026-06-10', { lo: 0, hi: 3.4 }), e('ldl', 3.1, '2026-12-12', { lo: 0, hi: 3.4 }), e('hdl', 1.1, '2026-12-12', { lo: 1, hi: 2 }),
  e('hba1c', 5.8, '2026-06-10', { hi: 5.6 }), e('hba1c', 5.6, '2026-12-12', { hi: 5.6 }), e('glucose', 5.2, '2026-12-12', { lo: 3.9, hi: 5.5 }),
  e('crp', 5, '2026-12-12', { q: '<', hi: 5 }), e('vitd', 55, '2026-12-12', { via: 'typed', draw: undefined }),
];
const state = (bloods = base(), x = {}) => ({ profile: { sex: 'male', age: 40 }, longevity: { bloods }, sessions: [], readiness: [], ...x });

/* 1. Every record carries the eight things, and nothing is made up */
{
  const S = state(), recs = R.bloodRecords(S);
  ok('one record per real result, oldest first', recs.length === 8 && recs.every((r, i) => !i || recs[i - 1].at <= r.at));
  ok('every record has source, date, method, units, quality, consent, verification and corrections', recs.every(r => R.RECORD_FIELDS.every(f => r[f] !== undefined && r[f] !== null)), recs.find(r => !R.RECORD_FIELDS.every(f => r[f] != null)));
  const ldl = recs.find(r => r.id === 'ldl' && r.date === '2026-12-12'), vd = recs.find(r => r.id === 'vitd'), crp = recs.find(r => r.id === 'crp');
  ok('source says how it got here', ldl.source.text === 'Lab report you added' && vd.source.text === 'Typed in by you');
  ok('method is how it was read; the lab\'s assay is not captured and is never guessed', /checked by you line by line/.test(ldl.method.text) && ldl.method.assay === null && vd.method.text === 'Entered by hand');
  ok('units keep what was printed and the lab range', ldl.units.shown === 'mmol/L' && ldl.units.range.hi === 3.4 && ldl.units.range.from === 'your lab' && vd.units.range === null);
  ok('quality: a "<" value is marked not exact; missing range and missing sample time are noted', crp.quality.exact === false && /printed as "<5"/.test(crp.quality.notes.join()) && /no lab range saved/.test(vd.quality.notes.join()) && /time of the sample not recorded/.test(vd.quality.notes.join()));
  ok('verification: confirmed by the person, never shown as reviewed by a clinician', recs.every(r => r.verification.byYou && r.verification.clinician === false && /Not reviewed by a clinician/.test(r.verification.text)));
  ok('consent defaults: coach off, never analytics or a leaderboard, document not kept', recs.every(r => r.consent.coach === false && r.consent.analytics === false && r.consent.leaderboard === false && r.consent.documentKept === false));
  const T = state(base(), { profile: { sex: 'male', shareBloods: true, shareBloodsAt: NOW } });
  ok('consent follows the person\'s switch and its date', R.bloodRecords(T).every(r => r.consent.coach === true && r.consent.coachSince === NOW));
}

/* 2. One inclusion rule everywhere: demo, removed, replaced, unconfirmed and unresolved results are in no reader */
{
  const bloods = [...base(), e('k', 4.4, '2026-12-12', { demo: true }), e('tsh', 2, '2026-12-12', { deletedAt: NOW }), e('alt', 30, '2026-12-12', { confirmed: false }),
    e('glucose', 4.6, '2026-11-01', { draw: 'x' }), e('glucose', 6.5, '2026-11-01', { draw: 'x' })];
  const S = state(bloods), recs = R.bloodRecords(S), ids = new Set(recs.map(r => `${r.id}@${r.date}`));
  ok('the record leaves them out', !ids.has('k@2026-12-12') && !ids.has('tsh@2026-12-12') && !ids.has('alt@2026-12-12') && !ids.has('glucose@2026-11-01') && recs.length === 8, [...ids]);
  ok('and says why each is held back', JSON.stringify(R.heldBack(S).map(h => [h.id, h.why]).sort()) === JSON.stringify([['alt', 'unconfirmed'], ['glucose', 'conflict'], ['glucose', 'conflict'], ['k', 'demo']]), R.heldBack(S));
  const usable = B.usableLog(bloods).map(x => `${x.id}@${x.at}`).sort().join();
  ok('same set as the calculations use (usableLog)', recs.map(r => `${r.id}@${r.at}`).sort().join() === usable);
  const body = D.bloodBody(bloods, { now: NOW, sex: 'male' }), bodyIds = body.regions.flatMap(g => g.rows.map(r => `${r.id}@${r.at}`)).sort().join();
  ok('same set on the body map', bodyIds === usable, bodyIds);
  const repIds = collections(bloods).flatMap(c => reportModel(S, c.key, { now: NOW }).rows.map(r => `${r.id}@${r.at ?? ''}`.split('@')[0])).sort().join();
  ok('same tests in the per-sample reports', repIds === recs.map(r => r.id).sort().join(), repIds);
  ok('same set behind the coaching signals', getBloodsSignals(S).every(s => recs.some(r => r.id === s.id)) && !getBloodsSignals(S).some(s => ['k', 'tsh', 'alt'].includes(s.id)));
  ok('the Longevity model reads the same set and lists the unresolved test', lgModel(S, { now: NOW, tz: 'Asia/Dubai' }).unresolved.length === 1);
}

/* 3. Corrections keep their history */
{
  let log = base(); const old = log.find(x => x.id === 'hdl');
  log = B.correctEntry(log, old, { ...old, value: 1.3, si: 1.3 }, NOW);
  const r = R.bloodRecords(state(log)).find(x => x.id === 'hdl');
  ok('a corrected result shows the new value and keeps the old one with when it changed', r.value === 1.3 && r.corrections.length === 1 && r.corrections[0].value === 1.1 && r.corrections[0].changedAt === NOW && r.corrections[0].why === 'corrected', r.corrections);
  ok('an untouched result has an empty history, not a missing one', R.bloodRecords(state()).find(x => x.id === 'ldl').corrections.length === 0);
}

/* 4. Tap Heart → lipid trends, dates, sources; tap Blood sugar → glucose and HbA1c history */
{
  const S = state(), recs = R.bloodRecords(S), body = D.bloodBody(S.longevity.bloods, { now: NOW, sex: 'male' });
  const heart = D.regionHistory(body.regions.find(g => g.id === 'heart'), recs), sugar = D.regionHistory(body.regions.find(g => g.id === 'sugar'), recs);
  ok('Heart: LDL and HDL, each with every dated result', heart.map(h => h.id).sort().join() === 'hdl,ldl' && heart.find(h => h.id === 'ldl').points.map(p => p.date).join() === '2026-06-10,2026-12-12');
  ok('Heart: LDL direction is plain ("down"), HDL has one result so no direction', heart.find(h => h.id === 'ldl').direction === 'down' && heart.find(h => h.id === 'hdl').direction === null);
  ok('Heart: each point carries its source and verification', heart.flatMap(h => h.points).every(p => p.source.text && p.verification.text));
  ok('Blood sugar: glucose and HbA1c history', sugar.map(h => h.id).sort().join() === 'glucose,hba1c' && sugar.find(h => h.id === 'hba1c').points.length === 2 && sugar.find(h => h.id === 'hba1c').direction === 'down');
  ok('a "<" value is never given a direction', R.historyOf([...recs, R.bloodRecord(e('crp', 3, '2026-12-20', { hi: 5 }))], 'crp').direction === 'not comparable');
  ok('direction words never judge: no better, worse, improved', !/better|worse|improv|good|bad/i.test(JSON.stringify([...heart, ...sugar].map(h => h.direction))));
  ok('every area that has results is listed, with its list-only groups (inflammation, vitamins)', body.regions.map(g => g.id).sort().join() === 'heart,inflammation,sugar,vitamins', body.regions.map(g => g.id));
}

/* 5. Activity beside it: counts only; nothing logged is "not recorded", never zero effort */
{
  const none = D.activityBefore(state(), '2026-12-12');
  ok('nothing logged → any:false and minutes null (not 0)', none.any === false && none.minutes === null && none.workouts === 0 && none.from === '2026-11-15' && none.to === '2026-12-12', none);
  const S = state(base(), { sessions: [{ at: at('2026-12-01'), ex: 'squat', reps: 8 }, { at: at('2026-12-01', 9), ex: 'rdl', reps: 8 }, { at: at('2026-12-05'), ex: 'run', kind: 'run', mins: 30 }, { at: at('2026-10-01'), ex: 'run', kind: 'run', mins: 40 }, { at: at('2026-12-06'), ex: 'squat', demo: true }, { at: at('2026-12-20'), ex: 'squat' }],
    readiness: [{ at: at('2026-12-02'), sleepQ: 3, fatigue: 3, stress: 3, soreness: 3 }, { at: at('2026-12-03'), est: true }] });
  const a = D.activityBefore(S, '2026-12-12');
  ok('counts days in the four weeks before the sample only (not after it, not older, not demo)', a.workouts === 2 && a.cardio === 1 && a.minutes === 30 && a.any === true, a);
  ok('one-tap estimates are not counted as full check-ins', a.checkins === 1);
  ok('no date → nothing', D.activityBefore(S, null) === null);
}
console.log(`health-record: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
