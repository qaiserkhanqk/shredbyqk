// Diet phases and diet breaks: when QK suggests one, what it eats, how it ends, and how it learns. Run: node tests/phase.test.mjs
import { weekPattern, weekendShift, breakAdvice, breakKcal, startBreak, endBreak, tick, learn, phaseOf, defaultInterval, intervalOf, breakCheckin, withBreak, weeksCutting, trendWeights } from '../js/phase.js';
import { cleanProfile } from '../js/clean.js';
import { foodCard } from '../js/foodsync.js';
import * as N from '../js/nutrition.js';

let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${typeof got === 'string' ? got : JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const DAY = 864e5, WEEK = 7 * DAY, now = Date.parse('2026-12-03T09:00:00Z');
const P = (x = {}) => ({ sex: 'male', age: 32, heightCm: 175, weightKg: 78, job: 'desk', trainDays: 4, dietGoal: 'lose', ...x });
const A = weeks => ({ cutStart: now - weeks * WEEK });
const good = { wellbeing: { poor: false }, strength: { change: 1 }, engagement: { foodDays14: 12 } };

/* ---- Interval: leaner sooner ---- */
check('lean (BMI < 22): every 6 weeks', defaultInterval(P({ weightKg: 64 })) === 6);
check('average (BMI 22–27): every 8 weeks', defaultInterval(P()) === 8);
check('heavier (BMI 27+): every 12 weeks', defaultInterval(P({ weightKg: 100 })) === 12);
check('learned interval wins, kept 6–16', intervalOf(P(), { breakEvery: 20 }) === 16 && intervalOf(P(), { breakEvery: 3 }) === 6);

/* ---- When QK suggests one ---- */
check('not before 4 weeks of cutting', breakAdvice({ profile: P(), adapt: A(3), signals: { wellbeing: { poor: true }, strength: { change: -8 } }, trendPct: 0, now }).due === false);
check('losing steadily and feeling fine at 7 weeks: no break', breakAdvice({ profile: P(), adapt: A(7), signals: good, trendPct: -0.6, now }).due === false);
const tired = breakAdvice({ profile: P(), adapt: A(7), signals: { wellbeing: { poor: true, sleepH: 5.5 }, strength: { change: -6 }, engagement: { foodDays14: 12 } }, trendPct: -0.3, now });
check('7 weeks in, short sleep and lifts dipping: break suggested', tired.due && /short sleep/.test(tired.why) && /lifts dipping/.test(tired.why), tired.why);
check('one signal is enough once the interval is reached (8 weeks)', breakAdvice({ profile: P(), adapt: A(8.5), signals: { ...good, strength: { change: -7 } }, trendPct: -0.4, now }).due);
check('stalled while logging well counts as a signal', /stalled/.test(breakAdvice({ profile: P(), adapt: A(9), signals: good, trendPct: -0.05, now }).why));
check('a long unbroken cut gets one even if it feels fine (interval + 4)', breakAdvice({ profile: P(), adapt: A(12.5), signals: good, trendPct: -0.5, now }).due);
check('gaining on a cut: logging first, not a break', breakAdvice({ profile: P(), adapt: A(10), signals: { wellbeing: { poor: true } }, trendPct: 0.5, now }).why === 'gaining');
check('not when maintaining or gaining', breakAdvice({ profile: P({ dietGoal: 'maintain' }), adapt: A(20), now }).due === false);
check('not in Ramadan', breakAdvice({ profile: P(), adapt: A(14), signals: good, ramadan: true, now }).due === false);
check('off means off', breakAdvice({ profile: P({ breakMode: 'off' }), adapt: A(20), signals: { wellbeing: { poor: true } }, now }).due === false);
check('"Not now" snoozes two weeks', breakAdvice({ profile: P(), adapt: { ...A(13), breakSnoozeUntil: now + DAY }, signals: good, now }).why === 'snoozed');
const planned = breakAdvice({ profile: P({ breakMode: 'planned' }), adapt: A(8.2), signals: good, trendPct: -0.6, now });
check('planned mode: due at the interval whatever the signals', planned.due && /plan/.test(planned.why), planned.why);
check('planned mode: says when', breakAdvice({ profile: P({ breakMode: 'planned' }), adapt: A(5), signals: good, now }).why === 'planned in 3 weeks');
check('1 week after a shorter cut, 2 weeks after 12+ weeks', tired.weeks === 1 && breakAdvice({ profile: P(), adapt: A(12.5), signals: good, now }).weeks === 2);
check('heavier clients get 2-week breaks (MATADOR)', breakAdvice({ profile: P({ weightKg: 100 }), adapt: A(16.5), signals: good, now }).weeks === 2);

/* ---- What a break eats ---- */
const p0 = P(), cut = N.targets(p0).kcal, m = N.maintenance(p0).tdee;
check('break kcal = maintenance (formula), above the cut', Math.abs(breakKcal(p0) - Math.round(m / 10) * 10) <= 10 && breakKcal(p0) > cut, `${breakKcal(p0)} vs cut ${cut}`);
check('real maintenance from logs and scale wins when known', breakKcal(p0, 2350) === 2350);
check('check-in adjustments carry over (adaptation)', breakKcal(P({ kcalAdjust: -200 })) === Math.round((m - 200) / 10) * 10);
check('never less than 150 above the cut', breakKcal(p0, 1000) >= cut + 150);

/* ---- Start, targets during, end, tick ---- */
const p = P(), ad = A(9), b = startBreak({ profile: p, adapt: ad, weeks: 2, kcal: 2500, before: { lossPct: -0.2, foodDays14: 8, strength: -6, poor: true, cutKcal: cut, weeksCut: 9 }, now: Date.now() });
check('break lasts 14 days', Math.round((b.end - b.start) / DAY) === 14);
check('targets follow the break: 2,500 kcal, protein unchanged', N.targets(p).kcal === 2500 && N.targets(p).onBreak && N.targets(p).protein === N.targets(P()).protein);
check('phase: diet break, day 1 of 14', phaseOf(p, ad, [], Date.now()).id === 'break' && phaseOf(p, ad, [], Date.now()).day === 1);
check('check-in during a break changes nothing and warns about water', breakCheckin(p, Date.now())?.kind === 'on-break' && /water and glycogen/.test(breakCheckin(p, Date.now()).message));
check('no break advice while on one', breakAdvice({ profile: p, adapt: ad, now: Date.now() }).why === 'on a break');
check('tick ends it when the time is up', tick({ profile: p, adapt: ad, now: b.end + 1000 }) === 'ended' && !p.dietBreak);
check('after the break: a new cutting block starts, cut target back', ad.cutStart === b.end && N.targets(p).kcal === cut && weeksCutting(ad, [], b.end + DAY) < 1);
check('ending early is recorded', (() => { const q = P(), a = A(8); startBreak({ profile: q, adapt: a, weeks: 2, kcal: 2400, now }); endBreak({ profile: q, adapt: a, now: now + 3 * DAY }); return a.breaks[0].early === true; })());
check('an existing cut is inferred from the first check-in (counted at most 6 weeks back)', Math.round(weeksCutting({ history: [{ at: now - 4 * WEEK }] }, [], now)) === 4 && Math.round(weeksCutting({ history: [{ at: now - 30 * WEEK }] }, [], now)) === 6);

/* ---- Learning ---- */
check('too soon to learn (under 3 weeks back)', learn({ profile: p, adapt: ad, after: { lossPct: -0.6 }, now: b.end + 10 * DAY }) === null);
const out = learn({ profile: p, adapt: ad, after: { lossPct: -0.7, foodDays14: 12, strength: -1 }, now: b.end + 22 * DAY });
check('it helped (loss picked up, logging up, lifts back): next break a week sooner', out.helped && ad.breakEvery === 7 && out.better.length === 3, out);
check('learns once per break', learn({ profile: p, adapt: ad, after: {}, now: b.end + 40 * DAY }) === null);
const q = P(), aq = A(9); startBreak({ profile: q, adapt: aq, weeks: 1, kcal: 2400, before: { lossPct: -0.5, foodDays14: 11, strength: 0 }, now }); endBreak({ profile: q, adapt: aq, now: now + 7 * DAY });
const out2 = learn({ profile: q, adapt: aq, after: { lossPct: -0.45, foodDays14: 11, strength: 0 }, now: now + 30 * DAY });
check('no difference: next break two weeks later', !out2.helped && aq.breakEvery === 10, out2);

/* ---- In the check-in ---- */
const dec = { kind: 'stalled', title: 'Your weight has paused', message: 'Steady.', choices: [{ id: 'steps', label: 'Walk more' }, { id: 'keep', label: 'Keep' }] };
const w = withBreak(dec, tired);
check('a due break becomes the first check-in choice, with kcal', w.choices[0].id === 'break' && /1-week diet break/.test(w.choices[0].label) && w.choices.length === 3);
check('not added to a weigh-in typo or period-week check-in', withBreak({ ...dec, kind: 'check' }, tired).choices.length === 2 && withBreak({ ...dec, kind: 'cycle' }, tired).choices.length === 2);

/* ---- Review fixes ---- */
const signup = P({ dietGoal: undefined, goal: 'lose' });
check('"lose" picked at sign-up counts as cutting', phaseOf(signup, A(9), [], now).id === 'cut' && breakAdvice({ profile: signup, adapt: A(12.5), signals: good, now }).due);
check('no targets (no height/age): no break offered', breakAdvice({ profile: P({ heightCm: undefined, age: undefined }), adapt: A(20), signals: good, now }).why === 'no targets');
check('rehab: no break prompts', breakAdvice({ profile: P(), adapt: A(20), signals: good, rehab: true, now }).why === 'rehab');
const at = d => now - d * DAY, brkAd = { breaks: [{ start: at(30), end: at(16), endedAt: at(16) }] };
const ws = [40, 32, 28, 20, 12, 5].map(d => ({ at: at(d), kg: 80 }));
check('trends skip the break and the week after it (water weight)', trendWeights(ws, brkAd, {}).map(w => Math.round((now - w.at) / DAY)).join() === '40,32,5');
const tk = { history: [{ at: now - 10 * WEEK }] };
tick({ profile: P(), adapt: tk, weights: [], now });
check('existing cutters keep their weeks (tick infers, not restarts)', Math.round(weeksCutting(tk, [], now)) === 6);
const lowCap = P({ weightKg: 130, heightCm: 160 }), capCut = N.targets(lowCap);
startBreak({ profile: lowCap, adapt: A(10), weeks: 1, kcal: capCut.kcal + 700, before: { cutKcal: capCut.kcal }, now: Date.now() });
check('protein stays at the cut level during a break', N.targets(lowCap).protein === capCut.protein, `${capCut.protein} → ${N.targets(lowCap).protein}`);
const cp = cleanProfile({ name: 'x', food_week: { checkin: { last: { day: '2026-12-01' } }, phase: { id: 'break', day: 3, days: 14, kcal: 2400, label: '<b>x</b>' } } });
check('cleaning keeps the check-in date and the phase numbers', cp.food_week.checkin.last.day === '2026-12-01' && cp.food_week.phase.day === 3 && cp.food_week.phase.kcal === 2400);
check('a made-up phase id is dropped', cleanProfile({ name: 'x', food_week: { phase: { id: 'hack' } } }).food_week.phase === null);
check('the phase reaches the coach card', foodCard({ phase: { id: 'cut', weeks: 9 } }, [], now)?.phase?.weeks === 9);
const tired2 = breakAdvice({ profile: P(), adapt: A(7), signals: { wellbeing: { poor: true, sleepH: 5 }, strength: { change: -6 }, engagement: { foodDays14: 12 } }, trendPct: -0.3, now });
check('check-in wording: "QK noticed short sleep and lifts dipping"', /QK noticed short sleep and lifts dipping/.test(withBreak({ kind: 'stalled', message: 'Paused.', choices: [] }, tired2).message));

// Six-month simulation (2026-12-03): someone whose cut is held back (under 18, pregnant, underweight) eats at maintenance
// already, so a diet break makes no sense; it was offered at "maintenance + 150 kcal".
{
  const teen = P({ age: 16, weightKg: 70, heightCm: 172 }), A = { cutStart: now - 20 * WEEK };
  const adv = breakAdvice({ profile: teen, adapt: A, weights: [], signals: { wellbeing: { poor: true, sleepH: 5 } }, trendPct: -0.3, now });
  check('no diet break offered to an under-18 (their cut is held)', !adv.due, adv);
  const adult = breakAdvice({ profile: P(), adapt: A, weights: [], signals: { wellbeing: { poor: true, sleepH: 5 } }, trendPct: -0.3, now });
  check('an adult cutting 20 weeks and sleeping badly is still offered one', adult.due, adult);
}

/* ---- Weekends that undo the week ---- */
{
  const mkLog = (wdK, weK, weeks = 4, skip = () => false) => {
    const log = [], end = new Date(now); end.setHours(0, 0, 0, 0);
    for (let d = 1; d <= weeks * 7; d++) { const t = new Date(end); t.setDate(t.getDate() - d); if (skip(t)) continue; t.setHours(13); log.push({ at: t.getTime(), kcal: [0, 5, 6].includes(t.getDay()) ? weK : wdK }); }
    return log;
  };
  const pat = weekPattern(mkLog(1800, 3200), 2400, now, 4);
  check('weekdays 1,800 + Fri–Sun 3,200 at 2,400 maintenance: weekends cancel it', pat.cancels && pat.knownWeeks === 4 && pat.notCut === 4, { avg: pat.avg, weekday: pat.weekday, weekend: pat.weekend });
  check('a steady 1,900 every day: real cut weeks, nothing cancelled', (r => !r.cancels && r.notCut === 0 && r.knownWeeks === 4)(weekPattern(mkLog(1900, 1900), 2400, now, 4)));
  check('a modest weekend (+300) is not flagged', !weekPattern(mkLog(1800, 2100), 2400, now, 4).cancels);
  check('barely logged weeks give the benefit of the doubt', (r => r.knownWeeks === 0 && r.notCut === 0 && !r.cancels)(weekPattern(mkLog(1800, 3200, 4, t => t.getDate() % 3 !== 0), 2400, now, 4)));
  check('weeks with no Fri–Sun logged are not judged', weekPattern(mkLog(1800, 3200, 4, t => [0, 5, 6].includes(t.getDay())), 2400, now, 4).knownWeeks === 0);
  check('today does not count yet', weekPattern([{ at: now, kcal: 5000 }], 2400, now, 1).weeks[0].weekend === null);
  check('no maintenance: no pattern', weekPattern(mkLog(1800, 3200), 0, now) === null);
  check('weekend shift: Sat + Sun, +500 when the gap is big, else +300', weekendShift(pat).extra === 500 && weekendShift(pat).days.join() === '6,0' && weekendShift({ weekday: 1800, weekend: 2300 }).extra === 300);

  const w = breakAdvice({ profile: P(), adapt: A(12.5), signals: { wellbeing: { poor: true } }, trendPct: -0.05, pattern: pat, now });
  check('weekends cancelling: no break, the weekend card instead', w.due === false && w.why === 'weekends' && w.weekend.shift.extra === 500 && !w.snoozed, w);
  check('weekend card snoozes', breakAdvice({ profile: P(), adapt: { ...A(12.5), weekendSnoozeUntil: now + DAY }, signals: good, pattern: pat, now }).snoozed === true);
  check('only real cut weeks count toward a break', breakAdvice({ profile: P(), adapt: A(12.5), signals: good, trendPct: -0.5, pattern: { notCut: 6, cancels: false }, now }).due === false);
  check('…and without a pattern nothing changes', breakAdvice({ profile: P(), adapt: A(12.5), signals: good, trendPct: -0.5, now }).due);

  const c = cleanProfile({ food_week: { phase: { id: 'cut', label: 'Cutting', weeks: 9, weekends: { weekday: 1800, weekend: 3200, avg: 2400, maintenance: 2400, x: 'bad' } } } });
  check('coach sees the weekend flag (numbers only)', c.food_week.phase.weekends?.weekend === 3200 && !('x' in c.food_week.phase.weekends), c.food_week.phase);
  check('no flag: no weekends key', !('weekends' in cleanProfile({ food_week: { phase: { id: 'cut', label: 'Cutting' } } }).food_week.phase));
}

console.log(fails ? `\n${fails} FAILED` : '\nall diet-break checks passed');
process.exit(fails ? 1 : 0);
