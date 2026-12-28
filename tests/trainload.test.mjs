// 14 Dec 2026 5/5 work (training): training load across gym and running (js/trainload.js).
// Evidence: docs/research/training-load-2026-12-14.md. Run: TZ=Asia/Dubai node tests/trainload.test.mjs
import * as T from '../js/trainload.js';
import * as R from '../js/running.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const DAY = 864e5, NOW = new Date(2026, 11, 14, 20, 0).getTime();
const gym = (d, minutes = 60, rpe = 6) => ({ at: NOW - d * DAY - 3600e3, minutes, rpe });
const run = (d, km = 6, mins = 36, rpe = 5) => ({ id: 'r' + d, at: NOW - d * DAY - 2 * 3600e3, distM: km * 1000, movingSec: mins * 60, rpe });
// A steady 6 weeks: gym Mon/Wed/Fri (60 min at 6 = 360), runs Tue/Sat (36 min at 5 = 180). 1,440 points a week.
const steady = (weeks = 6, from = 0) => { const loads = [], runs = []; for (let w = 0; w < weeks; w++) { const b = from + w * 7; loads.push(gym(b + 1), gym(b + 3), gym(b + 5)); runs.push(run(b + 2), run(b + 6)); } return { loads, runs }; };

// ---- Session load (Foster 2001) ----
check('load = minutes × effort: 60 min at 6 = 360; 36 min at 5 = 180', T.sessionLoad({ minutes: 60, rpe: 6 }) === 360 && T.sessionLoad({ minutes: 36, rpe: 5 }) === 180);
check('no effort rating, no minutes or an effort off the scale: not known (null), never 0', T.sessionLoad({ minutes: 40 }) === null && T.sessionLoad({ rpe: 7 }) === null && T.sessionLoad({ minutes: 40, rpe: 11 }) === null && T.sessionLoad(null) === null);
{ const S = steady(), list = T.sessions(S, { now: NOW });
  check('gym and runs are one list, oldest first', list.length === 30 && list.filter(s => s.kind === 'run').length === 12 && list.every((s, i) => !i || s.at >= list[i - 1].at));
  const w = T.week(list, NOW);
  check('the week adds both: 3 × 360 + 2 × 180 = 1,440, split 75% gym / 25% running', w.load === 1440 && w.gym === 1080 && w.run === 360 && T.summary(S, { now: NOW }).split.gym === 75, JSON.stringify(w));
  // days: 5 training days (360,180,360,360,180) and 2 rest: mean 205.7, sd 150.4 → 1.37; strain 1,440 × 1.37
  check('monotony = mean ÷ spread of the 7 days (1.37) and strain = load × monotony (Foster 1998)', w.monotony === 1.37 && w.strain === Math.round(1440 * 1.37), `${w.monotony} / ${w.strain}`);
  check('a steady week: change 0, ratio 1.0, level ok, nothing to say', w.change === 0 && T.ratio(list, NOW).ratio === 1 && T.ratio(list, NOW).band === 'steady' && T.summary(S, { now: NOW }).level === 'ok' && T.summary(S, { now: NOW }).why.length === 0);
  check('a rest day is a real 0 (it counts in the week); an unrated session is not', T.daily(list, NOW, 7).filter(d => d.au === 0 && d.n === 0).length === 2); }

// ---- Unknown stays unknown ----
{ const S = steady(2), r = T.ratio(T.sessions(S, { now: NOW }), NOW), sm = T.summary(S, { now: NOW });
  check('two weeks of history: the ratio is not known yet, and the words say why', r.known === false && r.reason === 'history' && /after 4 weeks of sessions/.test(sm.line) && T.fitnessFatigue(T.sessions(S, { now: NOW }), NOW).known === false, sm.line); }
{ const S = steady(); S.runs = S.runs.map(r => ({ ...r, rpe: undefined })); S.loads = S.loads.slice(0, 9);
  const r = T.ratio(T.sessions(S, { now: NOW }), NOW);
  check('too many sessions with no effort rating: not known (never a ratio from half the data)', r.known === false && r.reason === 'unrated' && T.brainSignal(S, { now: NOW }).ratio === null, JSON.stringify(r)); }
check('nothing logged: level unknown, and a plain sentence', T.summary({}, { now: NOW }).level === 'unknown' && /not known/.test(T.summary({}, { now: NOW }).line) && T.runOffer({}, { days: [] }, { now: NOW }) === null);
{ const S = steady(); S.loads.push({ at: S.runs[0].at + 600e3, minutes: 36, rpe: 5 });
  check('a run that was also rated on the Ready screen counts once', T.week(T.sessions(S, { now: NOW }), NOW).load === 1440); }
{ const S = steady(); S.runs[0] = { ...S.runs[0], rpe: undefined }; S.loads.push({ at: S.runs[0].at + 600e3, minutes: 35, rpe: 7 });
  check('…and an unrated run borrows that rating', T.sessions(S, { now: NOW }).find(s => s.kind === 'run' && s.at === S.runs[0].at).au === 36 * 7); }

// ---- A jump ----
const spike = () => { const S = steady(5, 7); for (const d of [1, 2, 3, 4, 5, 6]) S.loads.push(gym(d, 75, 8)); S.runs.push(run(2, 12, 75, 7), run(5, 14, 90, 7)); return S; };
{ const S = spike(), list = T.sessions(S, { now: NOW }), r = T.ratio(list, NOW), sm = T.summary(S, { now: NOW });
  check('a week 3× the usual: ratio high, level high, both reasons named', r.known && r.band === 'high' && r.ratio >= T.TL.ratioHigh && sm.level === 'high' && sm.why.length >= 2, sm.line);
  check('the weighted version rises too, but less (it remembers this week inside the average)', r.ewma > 1.2 && r.ewma < r.ratio, `${r.ewma} vs ${r.ratio}`);
  check('the words carry the caveat and never promise or predict', /not a prediction/.test(sm.caveat) && !/injur(y|ies) (risk|will)|safe|danger|optimal|accurate|validated/i.test(sm.line + T.TREND_NOTE));
  const sig = T.brainSignal(S, { now: NOW });
  check('brain signal: level, numbers, a line, offer-only, and the evidence file', sig.id === 'trainload' && sig.level === 'high' && sig.ratio === r.ratio && sig.offerOnly === true && /training-load-2026-12-14/.test(sig.evidence) && typeof sig.line === 'string'); }
{ const S = steady(5, 7); S.loads.push(gym(1, 60, 6), gym(3, 60, 6), gym(5, 60, 6), gym(4, 70, 7)); S.runs.push(run(2), run(6));
  const sm = T.summary(S, { now: NOW });
  check('a week 34% up: "watch", with the percent in the words', sm.level === 'watch' && sm.week.change === 0.34 && /34% above last week/.test(sm.line), sm.line); }
{ const S = steady(5, 7); for (let d = 0; d < 7; d++) S.loads.push(gym(d, 35, 6));
  const sm = T.summary(S, { now: NOW });
  check('the same session every day: monotony flagged in plain words', sm.week.monotony === null || sm.week.monotony >= 2 ? /very alike|steady/.test(sm.line) : false, `${sm.week.monotony} ${sm.line}`); }
{ const S = steady(5, 7); S.loads.push(gym(2, 30, 4));
  check('a light week reads "lighter", not as a warning', T.summary(S, { now: NOW }).level === 'low' && /lighter/i.test(T.summary(S, { now: NOW }).line)); }

// ---- Fitness and fatigue: a direction only ----
{ const up = { loads: [], runs: [] }; for (let d = 55; d >= 0; d--) if (d % 2 === 0) up.loads.push(gym(d, 40 + (55 - d), 6));
  const f = T.fitnessFatigue(T.sessions(up, { now: NOW }), NOW), s = T.fitnessFatigue(T.sessions(steady(8), { now: NOW }), NOW);
  const off = steady(8, 21), e = T.fitnessFatigue(T.sessions(off, { now: NOW }), NOW);
  check('rising load reads "building", three weeks off reads "easing", a steady block "holding"', f.trend === 'building' && e.trend === 'easing' && s.trend === 'holding', `${f.trend} ${e.trend} ${s.trend}`);
  check('after time off, fatigue has fallen faster than fitness (7-day against 42-day memory)', e.fatigue < e.fitness && e.form > 0 && f.fatigue > f.fitness);
  check('it is labelled a trend, not a measurement', /trend, not a measurement/.test(T.TREND_NOTE)); }

// ---- Running: an offer only, never past the plan's own limits ----
const wk = (longKm = 14) => ({ days: [{ at: NOW + DAY, items: [{ kind: 'run', key: 'k1', title: 'Intervals', km: 8, band: 'interval' }] }, { at: NOW + 2 * DAY, items: [{ kind: 'run', key: 'k2', title: 'Tempo run', km: 8, band: 'threshold' }] }, { at: NOW + 4 * DAY, items: [{ kind: 'run', key: 'k3', title: 'Long run', km: longKm, band: 'easy' }] }] });
{ const S = spike(); S.runs.push(run(9, 10, 62, 5));
  const o = T.runOffer(S, wk(), { now: NOW, cap: 15.4 });
  check('load well up: offer to keep the long run at last week\'s longest (10 km, not 14)', o && o.level === 'high' && o.suggestLongKm === 10 && o.runs[0].key === 'k3' && /keep long run at 10 km this week instead of 14 km/.test(o.note), o?.note);
  check('…worded as a choice, and it says the plan does not change', /You could/.test(o.note) && /Your choice: the plan does not change by itself/.test(o.note) && /swap one hard run for an easy one/.test(o.note));
  check('the offer is never above the plan\'s own one-run limit', T.runOffer(S, wk(), { now: NOW, cap: 9 }).suggestLongKm === 9);
  check('…and never above what was planned (it only holds back)', T.runOffer(S, wk(8), { now: NOW, cap: 15 }).runs.every(r => r.suggestKm <= r.km));
  const before = JSON.stringify(wk()), w2 = wk(); T.runOffer(S, w2, { now: NOW, cap: 15 });
  check('the week passed in is not changed', JSON.stringify(w2) === before); }
check('steady or lighter load, or load not known: no offer', T.runOffer(steady(), wk(), { now: NOW }) === null && T.runOffer(steady(2), wk(), { now: NOW }) === null);

// ---- Wired into the running plan; existing limits untouched ----
check('the running limits are what they were: one run 10% past the longest, weekly step 10%, stop at 20%', R.RULES.SESSION_CAP === 1.10 && R.RULES.WEEK_STEP === 0.10 && R.RULES.WEEK_STOP === 0.20);
{ const mk = extra => ({ profile: { age: 30 }, run: { test: null, plan: { id: 'k10', days: 3, weeklyKm: 20, longestKm: 9, startedAt: NOW - 8 * DAY }, done: {}, log: [] }, ...extra });
  const calm = R.runningWeek(mk(steady()), null, { now: NOW }), hot = R.runningWeek(mk(spike()), null, { now: NOW });
  check('runningWeek carries the offer when load is well up, and null when steady', calm && calm.load === null && hot.load && hot.load.level === 'high', hot?.load?.note);
  const kms = w => w.days.flatMap(d => d.items.filter(i => i.kind === 'run').map(i => i.km)).join();
  check('the planned runs are the same with and without the offer (nothing changes by itself)', kms(calm) === kms(hot) && calm.km === hot.km);
  const longest = R.longestLogged(mk(spike()), NOW), cap = Math.floor(longest * 1.1 * 10) / 10;
  check('a suggested distance is never over 10% past the longest logged run', (hot.load.runs || []).every(r => r.suggestKm <= cap + 1e-9), `${JSON.stringify(hot.load.runs)} cap ${cap}`);
  check('another week (not the one being run) gets no offer', R.runningWeek(mk(spike()), 5, { now: NOW }).load === null); }

console.log(fails ? `\n${fails} FAILED` : '\ntrainload: all pass');
process.exit(fails ? 1 : 0);
