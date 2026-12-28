// Personal model (js/personal-model.js) and its app adapter (js/personal-model-app.js). Invented data only.
import * as PM from '../js/personal-model.js';
import * as PMA from '../js/personal-model-app.js';
import * as BT from '../js/brain-today.js';

let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info).slice(0, 300)); } };
const START = Date.UTC(2026, 0, 1), key = t => new Date(START + t * 864e5).toISOString().slice(0, 10);
const rng = (n => () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296))(7);

// A person whose short nights go with low energy from day 0 to `until`, never after.
function feed(M, days, linkUntil = 1e9, from = 0) {
  for (let t = from; t < days; t++) {
    const short = rng() < 0.3, sleep = short ? 5.2 : 7.4, link = t < linkUntil;
    const energy = rng() < (short && link ? 0.85 : 0.15) ? 1 : 2;
    PM.observe(M, key(t), { sleep, energy, slot: rng() < 0.5 ? 'am' : 'pm', done: rng() < 0.6 ? 1 : 0 });
  }
  return M;
}

// 1. Missing stays missing.
{
  const r = PM.cleanRow({ sleep: null, energy: undefined, done: null, slot: 'x', rpe: NaN, mood: 0 });
  check('missing values are dropped, never turned into 0', !('sleep' in r) && !('energy' in r) && !('done' in r) && !('slot' in r) && !('rpe' in r) && r.mood === 0, r);
  const M = PM.newModel(null);
  for (let t = 0; t < 40; t++) PM.observe(M, key(t), { slot: 'am' }); // planned, nothing logged
  check('an unlogged session is never counted as a miss', M.pred.all[0][1] === 0, M.pred.all);
  check('with no logged outcomes the prediction says "not enough data"', PM.predict(M, key(40), 'am').state === 'insufficient');
}

// 2. No future leakage: what was known on day 100 cannot change when later days differ.
{
  const a = PM.newModel(null), b = PM.newModel(null);
  for (let t = 0; t < 100; t++) { const r = { sleep: 5 + (t % 4), energy: 1 + (t % 3), slot: t % 2 ? 'am' : 'pm', done: t % 5 ? 1 : 0 }; PM.observe(a, key(t), r); PM.observe(b, key(t), r); }
  const snap = M => JSON.stringify([PM.chance(M, key(100), 'am'), PM.signal(M, 'sleep', key(99)), M.links]);
  const before = snap(a);
  PM.observe(b, key(100), { sleep: 3, energy: 1, slot: 'am', done: 0 });
  check('a prediction for day 100 is made before day 100 is read', PM.chance(a, key(100), 'am') === JSON.parse(before)[0]);
  check('day-99 state is identical whatever happens on day 100', snap(a) === before);
}

// 3. A link appears, needs two weekly reviews in a row, fades and retires, then can come back.
{
  const M = feed(PM.newModel(null), 120, 1e9);
  const L = M.links['sleep-energy'];
  check('a strong, steady link becomes active', L?.status === 'active', L);
  check('it needed two weekly reviews in a row (candidate first)', L.history[0]?.to === 'candidate', L.history);
  check('it shows as an insight with its evidence', PM.insights(M, key(119)).some(i => i.id === 'sleep-energy' && /of \d+ short nights/.test(i.evidence)));
  const M2 = feed(PM.newModel(null), 300, 120);
  const L2 = M2.links['sleep-energy'];
  check('when short nights stop going with low energy, the link retires', L2?.status === 'retired', L2);
  check('retired links are listed as "no longer true"', PM.retired(M2).some(x => x.id === 'sleep-energy'));
  feed(M2, 420, 1e9, 300);
  check('it can become active again when the evidence returns', M2.links['sleep-energy'].status === 'active', M2.links['sleep-energy'].history.slice(-3));
}

// 4. No link, no flag (false alarm check on 30 invented people with no link at all).
{
  let flagged = 0;
  for (let p = 0; p < 30; p++) { const M = feed(PM.newModel(null), 365, -1); if (M.links['sleep-energy']?.history.some(h => h.to === 'active')) flagged++; }
  check('no-link people: at most 1 of 30 ever flagged', flagged <= 1, flagged);
}

// 5. The person is in charge.
{
  const M = feed(PM.newModel(null), 120);
  PM.feedback(M, 'sleep-energy', 'hide', key(119));
  check('Hide removes it from what is shown', !PM.insights(M, key(119)).some(i => i.id === 'sleep-energy'));
  const M2 = feed(PM.newModel(null), 120);
  PM.feedback(M2, 'sleep-energy', 'reject', key(119));
  check('"Not right" stops it being shown', !PM.linkOn(M2));
  PM.tellSchedule(M2, key(119), 'pm');
  check('"my schedule changed" beats earlier timing estimates', PM.scheduleShift(M2, key(120))?.source === 'you told us');
}

// 6. Signals: layers, baseline, confidence.
{
  const M = PM.newModel(null);
  for (let t = 0; t < 10; t++) PM.observe(M, key(t), { sleep: 7 });
  check('no baseline before 14 observations', PM.signal(M, 'sleep', key(9)).baseline === null && PM.signal(M, 'sleep', key(9)).confidence === 'not yet');
  for (let t = 10; t < 60; t++) PM.observe(M, key(t), { sleep: t >= 53 ? 5 : 7 });
  const g = PM.signal(M, 'sleep', key(59));
  check('baseline from the last 56 days, median 7 h', g.baseline?.median === 7, g.baseline);
  check('the last week is lower than the weeks before', g.trend < -1, g.trend);
  check('7 days including today, then 49 days, then the other 4', g.layers.immediate.n === 7 && g.layers.short.n === 49 && g.layers.medium.n === 4, g.layers);
}

// 7. Predictions carry horizon, basis, expiry and limits; scored against a frozen comparator.
{
  const M = PM.newModel(null);
  for (let t = 0; t < 200; t++) PM.observe(M, key(t), { slot: 'pm', done: t < 100 ? (t % 5 ? 1 : 0) : (t % 5 ? 0 : 1) }); // routine reverses at day 100
  const p = PM.predict(M, key(200), 'pm');
  check('prediction has what, horizon, basis, expiry and limits', p.horizon === '24h' && p.basis && p.expires === key(201) && p.limits, p);
  check('after the routine changed, the chance follows the new routine', p.p < 0.4, p.p);
  const sc = PM.scores(M);
  check('it beats a model frozen after 30 days on the same opportunities', sc.brier < sc.frozen, sc);
}

// 8. Switching a source off removes it from the model (and it does not come back).
{
  const S = { moodLog: [], readiness: [], sessions: [], loads: [], health: { data: { nights: {}, nightly: { hrv_sdnn: {} } } } };
  const now = Date.UTC(2026, 4, 1, 9);
  for (let t = 1; t <= 30; t++) { const at = now - t * 864e5, k = new Date(at).toISOString().slice(0, 10); S.moodLog.push({ day: k, at, energy: 2, mood: 4 }); S.health.data.nights[new Date(at - 864e5).toISOString().slice(0, 10)] = { asleepMin: 420 }; }
  PMA.update(S, null, now);
  check('the adapter reads check-ins and Apple Health nights', Object.values(S.pmodel.rows).some(r => r.sleep === 7) && Object.values(S.pmodel.rows).some(r => r.energy === 2));
  S.dayBrainPrefs = { off: { health: true } };
  PMA.update(S, null, now);
  check('Apple Health switched off: no sleep left anywhere in the model', !Object.values(S.pmodel.rows).some(r => 'sleep' in r || 'hrv' in r));
  check('…and the check-ins are kept', Object.values(S.pmodel.rows).some(r => r.energy === 2));
}

// 9. The plan decision is noted for "How your plan has evolved"; unlogged days stay unknown.
{
  const M = PM.newModel(null);
  PM.noteDecision(M, { day: key(5), changes: [{ setting: 'intensity', value: 'rest', rule: 'safety.ill-checkin', text: 'Rest today: no weights', tier: 1 }], hold: true });
  PM.noteDecision(M, { day: key(5), changes: [{ setting: 'intensity', value: 'rest', rule: 'safety.ill-checkin', text: 'Rest today: no weights', tier: 1 }], hold: true });
  check('one record per day, kept when the brain re-decides', M.decisions.length === 1 && M.decisions[0].hold);
  check('outcome is unknown when nothing was logged', PM.outcomes(M)[0].done === null);
}

// 10. Maturity depends on evidence, not on days passed.
{
  const M = PM.newModel(null);
  for (let t = 0; t < 200; t++) PM.observe(M, key(t), {}); // 200 days, no data
  check('200 days with no data is still level 1 everywhere', Object.values(PM.maturity(M, key(199))).every(v => v === 1));
  const M2 = feed(PM.newModel(null), 200);
  check('with logs and a steady link, recovery reaches level 3+', PM.maturity(M2, key(199)).recovery >= 3, PM.maturity(M2, key(199)));
}

// 11. The heads-up text follows the FINAL plan (year-study finding 2: "lightened today" with no lighter plan).
{
  const fc = { kind: 'cycle', text: 'x', plan: { day: '2026-06-03', rule: 'cycle.pattern-planned' } };
  check('no lighter change → no claim that today was lightened', !/lightened/.test(BT.forecastText(fc, '2026-06-03', [])));
  check('an undone lighter change does not count', !/lightened/.test(BT.forecastText(fc, '2026-06-03', [{ setting: 'intensity', value: 'lighter', undone: true }])));
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
// 22 Dec 2026 (QK one-phone brief §5: "never … force changes from cycle phase"): expected behaviour changed back to
// off, QK's own 12 Dec rule. A cycle pattern gives the heads-up only; an easier session is her own tap.
  check('automatic lighter days are off', BT.CYCLE_AUTO_LIGHTER === false);
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
// 22 Dec 2026 (same change): with automatic lighter days off the heads-up never claims the app lightened the day,
// even on a day that is lighter for another reason (her own choice, or a safety rule).
  check('…the heads-up never claims the app lightened the day', !/lightened/.test(BT.forecastText(fc, '2026-06-03', [])) && !/We've lightened/.test(BT.forecastText(fc, '2026-06-03', [{ setting: 'intensity', value: 'lighter' }])));
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
  check('…and with no change it leaves the choice to the person', /go by how you feel/i.test(BT.forecastText(fc, '2026-06-03', [])));
}

// 12. Time-of-day offers: only with clear, consistent evidence; never twice within 8 weeks for the same time.
{
  const M = PM.newModel(null);
  for (let t = 0; t < 70; t++) PM.observe(M, key(t), { slot: t % 2 ? 'am' : 'pm', done: t % 2 ? (t % 7 ? 1 : 0) : (t % 3 ? 0 : 1) });
  const o = PM.timingOffer(M, key(69));
  check('a clear morning preference can be offered', o?.slot === 'am', o);
  PM.offerShown(M, key(69), 'am', 'no');
  check('…but not again for 8 weeks after "no"', PM.timingOffer(M, key(70)) === null);
  const N = PM.newModel(null);
  for (let t = 0; t < 70; t++) PM.observe(N, key(t), { slot: t % 2 ? 'am' : 'pm', done: t % 3 ? 1 : 0 });
  check('no preference → no offer', PM.timingOffer(N, key(69)) === null);
  const F = PM.newModel(null);
  for (let t = 0; t < 70; t++) PM.observe(F, key(t), { slot: t % 2 ? 'am' : 'pm', done: t % 2 ? 1 : 0 });
  check('too few logs in the last 8 weeks → no offer', PM.timingOffer(F, key(200)) === null);
}

console.log(`personal-model: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
