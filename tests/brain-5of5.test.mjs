// 14 Dec 2026 5/5 work (brain): steadier HRV trigger, shadow outcome loop, personal check-in triggers without a watch.
import * as BS from '../js/brain-signals.js';
import * as BT from '../js/brain-today.js';
import * as BO from '../js/brain-outcomes.js';
import { addDays } from '../js/health.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const DAY = 864e5, NOW = Date.parse('2026-12-10T08:00:00'), TODAY = '2026-12-10', LAST = '2026-12-09';
const at = (k, h = 8) => Date.parse(`${k}T${String(h).padStart(2, '0')}:00:00`);
const back = n => addDays(TODAY, -n);
const decide = (S, o = {}) => BT.decideToday(S, { now: NOW, ...o });
const fired = (d, id) => d.fired.includes(id);

/* ---------- 1. HRV: the steadier trigger ---------- */
// 40 nights of steady data (wobble so the SD is real); `low` overrides nights by how many nights back from last night.
function health({ low = {}, days = 40, sleepH = 7.5 } = {}) {
  const nights = {}, nightly = { hrv_rmssd: {} }, daily = { resting_hr: {} };
  for (let i = 0; i < days; i++) {
    const k = addDays(LAST, -i), wob = (i % 3) - 1;
    nights[k] = { asleepMin: (i === 0 ? sleepH : 7.5 + wob * 0.3) * 60, start: at(k, 23), end: at(addDays(k, 1), 7), source: 'w', sourceName: 'Apple Watch' };
    nightly.hrv_rmssd[k] = { value: low[i] ?? 60 + wob * 4, source: 'w', sourceName: 'Apple Watch' };
    daily.resting_hr[addDays(k, 1)] = { value: 55 + wob, source: 'w' };
  }
  return { data: { nights, nightly, daily } };
}
const base = (extra = {}) => ({ profile: { sex: 'male', age: 32, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [], health: health(), ...extra });
{
  const one = decide(base({ health: health({ low: { 0: 35 } }) }));
  // Deliberate behaviour change (14 Dec 2026 5/5 work, brain): one low night used to make the session lighter.
  ok('one low HRV night alone: no lighter session', !fired(one, 'recovery.hrv-low') && !one.changes.some(c => c.rule.startsWith('recovery.hrv')), one.fired);
  ok('one extreme night cannot move the 7-night average on its own', one.signals.hrv.trend && !one.signals.hrv.trend.below, one.signals.hrv.trend);
  ok('one low night: z is still reported', one.signals.hrv.z < -1 && one.signals.hrv.lowRun === 1 && one.signals.hrv.steadyLow === false, one.signals.hrv);
  const two = decide(base({ health: health({ low: { 0: 50, 1: 50 } }) })); // each over 2 SD under normal
  ok('two low nights running: lighter', fired(two, 'recovery.hrv-low') && two.changes.some(c => c.rule === 'recovery.hrv-low' && c.value === 'lighter'), two.fired);
  ok('two low nights: the why says so', /nights/.test(two.changes.find(c => c.rule === 'recovery.hrv-low')?.why || ''), two.changes);
  const twoBig = decide(base({ health: health({ low: { 0: 40, 3: 40 } }) }));
  ok('two very low nights in one week: the 7-night average is down, lighter', twoBig.signals.hrv.trend?.below === true && fired(twoBig, 'recovery.hrv-low'), twoBig.signals.hrv.trend);
  const gap = decide(base({ health: health({ low: { 0: 56, 1: 60, 2: 56, 3: 64, 4: 60, 5: 60, 6: 64 } }) })); // an otherwise ordinary week
  ok('moderately low nights (z about -1.3) in an ordinary week: no change', gap.signals.hrv.lowRun === 0 && !fired(gap, 'recovery.hrv-low'), gap.signals.hrv);
  // Deliberate change (14 Dec 2026 5/5 work, brain, tuning): two nights at z between -1 and -2 no longer count by
  // themselves; only very low nights (z < -2) or a 7-night average outside her own usual spread.
  const mod2 = decide(base({ health: health({ low: { 0: 55, 1: 55 } }) }));
  ok('two moderately low nights (z about -1.6): no change on their own', !fired(mod2, 'recovery.hrv-low'), mod2.signals.hrv);
  // Short history: under 28 nights before the window, no trend (unknown); 28 to 55 nights, the wider early band.
  const h30 = decide(base({ health: health({ days: 30 }) }));
  ok('23 nights before the window: no trend yet', h30.signals.hrv.trend === null && h30.signals.hrv.steadyLow === false, h30.signals.hrv);
  const h40 = BS.hrvTrend(health({ days: 40 }).data.nightly.hrv_rmssd, LAST, 'w'), h70 = BS.hrvTrend(health({ days: 70 }).data.nightly.hrv_rmssd, LAST, 'w');
  ok('early history: a wider band; 56+ nights: the usual band, never under 0.5 SD of single nights', h40.trend && h70.trend && h40.trend.band >= 0.5 * h40.trend.base.sd - 1e-12 && h70.trend.band >= 0.5 * h70.trend.base.sd - 1e-12, { h40: h40.trend, h70: h70.trend });
  // A week-long dip of about 10% (each night only modestly low, never z < -1 twice in a row by itself).
  const dip = {}; for (let i = 0; i < 7; i++) dip[i] = [55, 56, 54, 57, 55, 56, 54][i];
  const wk = decide(base({ health: health({ low: dip }) }));
  ok('7-night average below normal by more than the smallest worthwhile change: lighter', wk.signals.hrv.trend?.below === true && fired(wk, 'recovery.hrv-low'), wk.signals.hrv.trend);
  ok('7-night why names the trend', /over the last 7 nights/.test(wk.changes.find(c => c.rule === 'recovery.hrv-low')?.why || ''), wk.changes);
  ok('hrv-and-sleep uses the same steady trigger', fired(decide(base({ health: health({ low: { 0: 50, 1: 50 }, sleepH: 5.5 }) })), 'recovery.hrv-and-sleep') && !fired(decide(base({ health: health({ low: { 0: 35 }, sleepH: 5.5 }) })), 'recovery.hrv-and-sleep'));
  // Unknown stays unknown: under 14 nights of baseline, no trend and no "low".
  const young = decide(base({ health: health({ low: { 0: 30, 1: 30 }, days: 12 }) }));
  ok('under 14 nights: no baseline, no HRV rule', !young.signals.hrv.baseline && !young.signals.hrv.trend && young.signals.hrv.steadyLow === false && !fired(young, 'recovery.hrv-low'), young.signals.hrv);
  // Too few nights in the 7-night window: no trend (missing nights are not filled in).
  const h = health({ low: { 0: 55, 6: 55 } }); for (const i of [1, 2, 3, 4, 5]) delete h.data.nightly.hrv_rmssd[addDays(LAST, -i)];
  const sparse = decide(base({ health: h }));
  ok('fewer than 5 nights in the window: no trend', sparse.signals.hrv.trend === null && !fired(sparse, 'recovery.hrv-low'), sparse.signals.hrv);
  // A new device builds its own normal: an old device's nights never count.
  const nd = health({ low: { 0: 30, 1: 30 } }); for (const i of [0, 1]) nd.data.nightly.hrv_rmssd[addDays(LAST, -i)].source = 'ring';
  const newDev = decide(base({ health: nd }));
  ok('new device: no comparison with the old one', !newDev.signals.hrv.baseline && !fired(newDev, 'recovery.hrv-low'), newDev.signals.hrv);
  const meds = base({ health: health({ low: { 0: 40, 1: 40 } }) }); meds.profile.health = { betaBlockers: true };
  ok('heart-rate medicine: HRV still not used', !decide(meds).signals.hrv && !fired(decide(meds), 'recovery.hrv-low'));
  // Seeded simulation with correlated nights (r = 0.3 and 0.5, as real HRV is). Larger runs are in the report.
  let seed = 4242; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const S0 = '2026-01-01', person = (n, phi, dipAt = null, dipSd = 0) => { const a = {}; let e = 0; for (let i = 0; i < n; i++) { e = phi * e + Math.sqrt(1 - phi * phi) * gauss() * 0.1; a[addDays(S0, i)] = { value: Math.exp(Math.log(50) + e - (dipAt != null && i >= dipAt && i < dipAt + 7 ? dipSd * 0.1 : 0)), source: 'w' }; } return a; };
  const oldRule = (a, d) => { const xs = []; for (let i = 1; i <= 28; i++) if (a[addDays(d, -i)]) xs.push(Math.log(a[addDays(d, -i)].value)); const m = xs.reduce((x, y) => x + y) / xs.length, sd = Math.sqrt(xs.reduce((x, v) => x + (v - m) ** 2, 0) / (xs.length - 1)); return Math.round((Math.log(a[d].value) - m) / sd * 10) / 10 < -1; };
  for (const phi of [0.3, 0.5]) {
    let on = 0, onOld = 0, n = 0;
    for (let p = 0; p < 40; p++) { const a = person(160, phi); for (let i = 100; i < 160; i++) { const d = addDays(S0, i); n++; if (BS.hrvTrend(a, d, 'w').steadyLow) on++; if (oldRule(a, d)) onOld++; } }
    ok(`correlated ordinary nights (r = ${phi}): lighter on 10% of days or fewer, and fewer than the one-night rule`, on / n <= 0.10 && on < onOld, { on: on / n, old: onOld / n });
  }
  for (const [dipSd, need] of [[1.5, 0.95], [1, 0.70]]) {
    let det = 0; const N = 60;
    for (let p = 0; p < N; p++) { const a = person(110, 0.3, 100, dipSd); for (let i = 100; i < 107; i++) if (BS.hrvTrend(a, addDays(S0, i), 'w').steadyLow) { det++; break; } }
    ok(`a true week-long ${dipSd} SD dip is caught (${need * 100}%+ in this small run)`, det / N >= need, det);
  }
}

/* ---------- 2. Outcome loop (shadow) ---------- */
{
  const S = base({ health: health({ low: { 0: 40, 1: 40 } }) });
  const d = decide(S); BT.applyToday(S, d, NOW);
  const log = S.dayBrain.outcomes?.log || [];
  ok('a change made today is written down', log.some(e => e.day === TODAY && e.rule === 'recovery.hrv-low' && e.setting === 'intensity' && e.value === 'lighter' && !e.result), log);
  ok('the outcome log never goes to the coach', !/outcome/.test(JSON.stringify(BT.forSync(S, d))) && !/outcome/.test(JSON.stringify(BT.brainForSync(S))), BT.brainForSync(S));
  BT.applyToday(S, d, NOW + 1000);
  ok('a refresh does not write it twice', S.dayBrain.outcomes.log.filter(e => e.day === TODAY).length === 1);
  BT.undo(S, TODAY, 'intensity'); BO.score(S, NOW);
  ok('an undone change is not scored', !S.dayBrain.outcomes.log.some(e => e.day === TODAY), S.dayBrain.outcomes.log);
  // Shadow: the decision is the same with or without any outcome history.
  const A = base({ health: health({ low: { 0: 40, 1: 40 } }) }), B = base({ health: health({ low: { 0: 40, 1: 40 } }) });
  BT.state(B, NOW).outcomes = { log: Array.from({ length: 10 }, (_, i) => ({ day: back(i + 3), rule: 'recovery.hrv-low', setting: 'intensity', value: 'lighter', result: { v: 'no-difference', done: false } })) };
  const strip = x => JSON.stringify({ c: x.changes, f: x.fired, r: x.rejected, k: x.cards });
  ok('outcomes never change the plan (shadow)', strip(decide(A)) === strip(decide(B)));
}
{
  // Scoring from existing data: session done, its feel, the next day's check-in.
  const day = back(3), checks = [];
  for (let i = 5; i <= 20; i++) checks.push({ at: at(back(i)), sleepQ: 2, fatigue: 2, stress: 2, soreness: 2 });
  const S = { profile: {}, plan: { days: [new Date(`${day}T12:00:00`).getDay()] }, sessions: [{ at: at(day, 18), ex: 'squat', kg: 80, reps: 5 }], feels: [{ at: at(day, 19), rating: 'right' }], loads: [], readiness: [...checks, { at: at(addDays(day, 1)), sleepQ: 2, fatigue: 3, stress: 2, soreness: 2 }], dayBrain: { days: {} } };
  BO.outcomesOf(S).log.push({ day, rule: 'recovery.hrv-low', setting: 'intensity', value: 'lighter', at: at(day) });
  BO.score(S, NOW);
  const e = S.dayBrain.outcomes.log[0];
  ok('done, felt right, next day normal: helped', e.result?.v === 'helped' && e.result.done === true && e.result.nextDay === 'ok', e);
  ok('a per-rule tally is kept', S.dayBrain.outcomes.tally['recovery.hrv-low']?.helped === 1, S.dayBrain.outcomes.tally);
  const ev = (o = {}) => BO.verdictOf({ done: null, feel: null, nextFeel: null, nextDay: null, ...o });
  ok('felt too hard: no difference', ev({ done: true, feel: 'hard' }) === 'no-difference');
  ok('next day worse than usual: no difference', ev({ done: true, nextDay: 'worse' }) === 'no-difference');
  ok('nothing known: not enough data', ev() === null);
  // Unknown stays unknown: no session on a day that was not a planned training day is not "not done".
  const U = { profile: {}, plan: { days: [] }, sessions: [], feels: [], loads: [], readiness: [], dayBrain: { days: {} } };
  ok('no log on an unplanned day: done unknown', BO.evidence(U, { day, value: 'lighter' }).done === null);
  U.plan.days = [new Date(`${day}T12:00:00`).getDay()];
  // 19 Dec 2026 (journey brief check 06): a planned day with nothing logged is UNKNOWN, not "not done". The completion
  // now comes from js/opportunity.js; only a confirmed miss ("Skipping today") is "not done". Invariant kept: unknown is
  // never counted as a failure, and a real miss still is.
  ok('no log on a planned training day: unknown, not a failure', BO.evidence(U, { day, value: 'lighter' }, NOW).done === null);
  const UA = { ...U, profile: { planAcceptedAt: Date.parse(`${addDays(day, -30)}T12:00:00`) }, oppLog: [{ day, id: 'plan', status: 'missed' }] };
  ok('a confirmed miss on a planned day: not done', BO.evidence(UA, { day, value: 'lighter' }, NOW).done === false);
  ok('a confirmed miss on a rest change is still never "not done"', BO.evidence(UA, { day, value: 'rest' }, NOW).done === null);
  const UP = { ...UA, oppLog: [{ day, id: 'plan', status: 'partial' }] };
  ok('a reported partial session counts as done', BO.evidence(UP, { day, value: 'lighter' }, NOW).done === true);
  ok('a rest day with no session is never "not done"', BO.evidence(U, { day, value: 'rest' }).done === null);
  // One-tap answers are estimates: a "Rough" tap the next day is not used as the next day's check-in.
  const R = { ...S, readiness: [...checks, { at: at(addDays(day, 1)), feel: 'rough', est: true, sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 }] };
  ok('one-tap next-day answer: not used', BO.evidence(R, { day, value: 'lighter' }).nextDay === null);
  ok('today is not scored before the next day is over', (() => { const T = { ...U, dayBrain: { days: {} } }; BO.outcomesOf(T).log.push({ day: back(1), rule: 'x', setting: 'intensity', value: 'lighter' }); BO.score(T, NOW); return !T.dayBrain.outcomes.log[0].result; })());
}
{
  // Report and the card line.
  const mk = (n, v, done = true, rule = 'recovery.hrv-low') => Array.from({ length: n }, (_, i) => ({ day: back(i + 2), rule, setting: 'intensity', value: 'lighter', result: { v, done } }));
  const r3 = BO.report(mk(3, 'helped'));
  ok('3 scored: not enough data', r3['recovery.hrv-low'].verdict === 'not-enough-data' && r3['recovery.hrv-low'].helped === 3, r3);
  const r4 = BO.report([...mk(4, 'helped'), ...mk(2, 'unknown', null, 'recovery.soreness')]);
  ok('4 helped: helped, with counts', r4['recovery.hrv-low'].verdict === 'helped' && r4['recovery.hrv-low'].scored === 4, r4);
  ok('unknown outcomes are not scored', r4['recovery.soreness'].verdict === 'not-enough-data' && r4['recovery.soreness'].unknown === 2, r4);
  const mixed = [...mk(2, 'helped'), ...mk(3, 'no-difference').map(e => ({ ...e, day: addDays(e.day, -10) }))];
  ok('mostly no: no difference', BO.report(mixed)['recovery.hrv-low'].verdict === 'no-difference', BO.report(mixed));
  const lighter = [{ setting: 'intensity', value: 'lighter', rule: 'recovery.hrv-low' }];
  ok('card line needs 4 known lighter days', BO.lighterLine(mk(3, 'helped'), lighter, TODAY) === null);
  ok('card line with 4', BO.lighterLine(mk(4, 'helped'), lighter, TODAY) === 'Last 4 lighter days: you finished 4 of 4', BO.lighterLine(mk(4, 'helped'), lighter, TODAY));
  ok('card line counts not-done honestly', BO.lighterLine([...mk(3, 'helped'), ...mk(1, 'no-difference', false).map(e => ({ ...e, day: back(20) }))], lighter, TODAY) === 'Last 4 lighter days: you finished 3 of 4');
  ok('unknown days are named separately, never as failures', BO.lighterLine([...mk(4, 'helped').map((e, i) => ({ ...e, day: back([2, 5, 6, 7][i]) })), ...mk(2, 'unknown', null).map((e, i) => ({ ...e, day: back(3 + i) }))], lighter, TODAY) === 'Last 4 lighter days: you finished 4 of 4 · 2 not logged', BO.lighterLine([...mk(4, 'helped').map((e, i) => ({ ...e, day: back([2, 5, 6, 7][i]) })), ...mk(2, 'unknown', null).map((e, i) => ({ ...e, day: back(3 + i) }))], lighter, TODAY));
  ok('unknown "done" never counted', BO.lighterLine([...mk(3, 'helped'), ...mk(3, 'unknown', null).map((e, i) => ({ ...e, day: back(30 + i) }))], lighter, TODAY) === null);
  ok('no line on a day that is not lighter', BO.lighterLine(mk(6, 'helped'), [{ setting: 'volume', value: 'more' }], TODAY) === null && BO.lighterLine(mk(6, 'helped'), [{ ...lighter[0], undone: true }], TODAY) === null);
  // Capped in size.
  const S = { dayBrain: { days: {}, outcomes: { log: Array.from({ length: 300 }, (_, i) => ({ day: addDays(TODAY, -(i % 150) - 2), rule: 'r', setting: 'intensity', value: 'lighter', result: { v: 'helped', done: true } })) } } };
  BO.score(S, NOW);
  ok('the log is capped', S.dayBrain.outcomes.log.length <= BO.OUTCOME_CAP.entries, S.dayBrain.outcomes.log.length);
}

/* ---------- 3. Better without a watch: the check-in against the person's own normal ---------- */
const noWatch = (extra = {}) => ({ profile: { sex: 'female', age: 35, goal: 'fitness' }, sessions: [], loads: [], readiness: [], moodLog: [], ...extra });
const usual = (S, n = 10, v = { sleepQ: 2, fatigue: 2, stress: 2, soreness: 2, sleepH: 8 }) => { for (let i = 1; i <= n; i++) S.readiness.push({ at: NOW - i * DAY, ...v, sleepH: v.sleepH + ((i % 3) - 1) * 0.2, detailed: true }); return S; };
{
  const S = usual(noWatch()); S.readiness.push({ at: NOW, sleepQ: 4, fatigue: 4, stress: 4, soreness: 4, detailed: true });
  const d = decide(S);
  ok('no watch: ctx says so', d.ctx.noWatch === true);
  ok('fixed cut-offs alone would not fire (all 4 of 7)', !fired(d, 'recovery.soreness') && !fired(d, 'recovery.stress-very-high'), d.fired);
  // 22 Dec 2026 (QK one-phone brief §5: "a poor full check-in may offer a lighter workout with confirmation"):
  // expected behaviour changed. The rule still fires on the same numbers, but with no device her own answers no longer
  // change the session by themselves. It is offered (recovery.checkin-offer) and applies only on her own tap.
  ok('no watch: a check-in well above her normal fires the rule, and the lighter session is offered, not applied', fired(d, 'recovery.checkin-personal') && !d.changes.some(c => ['intensity', 'volume'].includes(c.setting)) && d.rejected.some(r => r.rule === 'recovery.checkin-personal' && r.reason === 'needs-confirmation') && d.cards.some(c => c.id === 'recovery.checkin-offer' && c.offer.includes('easier')), { f: d.fired, c: d.changes, cards: d.cards.map(c => c.id) });
  ok('the offer gives her own numbers as the reason', /added up to 16, against your usual 8/.test(d.signals.checkinOffer?.say || ''), d.signals.checkinOffer);
  { const T = usual(noWatch()); T.readiness.push({ at: NOW, sleepQ: 4, fatigue: 4, stress: 4, soreness: 4, detailed: true }); const d0 = decide(T); BT.chooseOffer(T, d0.day, 'recovery.checkin-offer', 'easier'); const d1 = decide(T);
    ok('after her own tap: today is lighter, marked as her choice, and can be undone', d1.changes.some(c => c.setting === 'intensity' && c.value === 'lighter' && c.offer === 'recovery.checkin-offer' && /You chose/.test(c.why)) && BT.undoOffer(T, d0.day, 'recovery.checkin-offer') && !decide(T).changes.some(c => c.setting === 'intensity'), d1.changes); }
  ok('soreness against her normal: one set fewer', fired(d, 'recovery.soreness-personal'), d.fired);
  ok('still at most 2 changes', d.changes.length <= 2);
  // With a watch the watch's signals lead: the personal check-in rules stay off.
  const W = usual(noWatch({ health: health() })); W.readiness.push({ at: NOW, sleepQ: 4, fatigue: 4, stress: 4, soreness: 4, detailed: true });
  const dw = decide(W);
  ok('with a watch: personal check-in rules do not run', dw.ctx.noWatch === false && !fired(dw, 'recovery.checkin-personal') && !fired(dw, 'recovery.soreness-personal'), dw.fired);
  // Health switched off in Settings counts as no watch.
  W.dayBrainPrefs = { off: { health: true } };
  ok('Apple Health switched off: personal rules apply', fired(decide(W), 'recovery.checkin-personal'));
  // Check-ins switched off: nothing from them.
  S.dayBrainPrefs = { off: { checkin: true } };
  ok('check-ins switched off: no personal rule', !fired(decide(S), 'recovery.checkin-personal') && !decide(S).signals.wellness);
}
{
  // Unknown stays unknown: under 7 real check-ins, no normal.
  const S = usual(noWatch(), 6); S.readiness.push({ at: NOW, sleepQ: 5, fatigue: 5, stress: 5, soreness: 5, detailed: true });
  const d = decide(S);
  ok('6 earlier check-ins: no personal normal yet', !d.signals.wellness.baseline && d.signals.wellness.pz == null && !fired(d, 'recovery.checkin-personal'), d.signals.wellness);
  // A steady answerer: one point up is not "well above normal" (SD floor).
  const T = usual(noWatch()); T.readiness.push({ at: NOW, sleepQ: 3, fatigue: 2, stress: 3, soreness: 2, detailed: true });
  ok('a small change in a very steady person: no trigger', !fired(decide(T), 'recovery.checkin-personal'), decide(T).signals.wellness);
}
{
  // The one-tap "Rough" estimate (12 Dec review) stays out of every normal and never fires a personal rule.
  const S = usual(noWatch()); S.readiness.push({ at: NOW, feel: 'rough', est: true, source: 'one-tap', sleepH: null, sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 });
  const d = decide(S);
  ok('Rough one-tap: no personal rule, no wellness total', !d.signals.wellness && !fired(d, 'recovery.checkin-personal') && !fired(d, 'recovery.soreness-personal'), d.fired);
  ok('Rough one-tap still meets the fixed cut-offs as before', fired(d, 'recovery.soreness'), d.fired);
  // Ten Rough taps in the history are not a normal.
  const R = noWatch(); for (let i = 1; i <= 10; i++) R.readiness.push({ at: NOW - i * DAY, feel: 'rough', est: true, sleepH: null, sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 });
  R.readiness.push({ at: NOW, sleepQ: 3, fatigue: 3, stress: 3, soreness: 3, detailed: true });
  const dr = decide(R);
  ok('one-tap history never builds the normal', !dr.signals.wellness.baseline && !dr.signals.soreness.baseline, dr.signals.wellness);
  // Old one-tap entries without the est flag (exact Rough numbers) are still estimates.
  const O = noWatch(); for (let i = 1; i <= 10; i++) O.readiness.push({ at: NOW - i * DAY, feel: 'rough', sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 });
  O.readiness.push({ at: NOW, sleepQ: 3, fatigue: 3, stress: 3, soreness: 3, detailed: true });
  ok('legacy one-tap history: not a normal either', !decide(O).signals.wellness.baseline);
}
{
  // Typed sleep hours against her own typed normal.
  const S = usual(noWatch()); S.readiness.push({ at: NOW, sleepH: 6.5, sleepQ: 2, fatigue: 2, stress: 2, soreness: 2, detailed: true });
  const d = decide(S);
  ok('typed sleep 6h30 against a usual 8h: sleep-early tip', fired(d, 'recovery.sleep-personal') && d.changes.some(c => c.setting === 'recovery' && c.value === 'sleep-early'), { f: d.fired, s: d.signals.sleep });
  ok('the fixed short-sleep rule (under 6 h) would not have fired', !fired(d, 'recovery.short-sleep'));
  ok('sleep why in plain words', /under your usual/.test(d.signals.sleep.say), d.signals.sleep.say);
  const W = usual(noWatch({ health: health() })); W.readiness.push({ at: NOW, sleepH: 6.5, sleepQ: 2, fatigue: 2, stress: 2, soreness: 2, detailed: true });
  ok('with a watch: typed sleep uses the watch normal, no personal rule', !decide(W).signals.sleep.personal && !fired(decide(W), 'recovery.sleep-personal'));
  // Mood against her normal: a card only, never a plan change.
  const M = noWatch(); for (let i = 1; i <= 10; i++) M.moodLog.push({ day: back(i), at: NOW - i * DAY, mood: i % 2 ? 4 : 5 }); M.moodLog.push({ day: TODAY, at: NOW, mood: 3 });
  const dm = decide(M);
  ok('mood well under her normal: the Mind card, no plan change', fired(dm, 'mind.low-mood-personal') && dm.cards.some(c => c.id === 'mind.low-mood-personal') && dm.changes.length === 0, { f: dm.fired, c: dm.cards });
  ok('mood cards stay private from the coach', !BT.forSync(M, dm).flags.includes('mind.low-mood-personal'));
}

console.log(`brain-5of5: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
