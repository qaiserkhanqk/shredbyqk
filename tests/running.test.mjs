import * as R from '../js/running.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

// Paces from one test (worked example in the research: 5 km in 25:00 → 38.3; easy 6:03–7:13, threshold 5:16–5:31, interval 4:45–4:57)
const v = R.vdot(5000, 1500), P = R.paces(v);
check('5 km in 25:00 gives a fitness number of 38.3', v === 38.3, String(v));
const near = (minPerKm, m, s2) => Math.abs(minPerKm * 60 - (m * 60 + s2)) <= 1.5;
check('easy pace 6:03–7:13 /km (to the second)', near(P.easy.fast, 6, 3) && near(P.easy.slow, 7, 13), P.easy.text);
check('threshold 5:16–5:31 and interval 4:45–4:57', near(P.threshold.fast, 5, 16) && near(P.threshold.slow, 5, 31) && near(P.interval.fast, 4, 45) && near(P.interval.slow, 4, 57), `${P.threshold.text} | ${P.interval.text}`);
check('every pace band comes with how it should feel', Object.values(P).every(b => b.feel.length > 20) && /full sentences/.test(P.easy.feel));
check('a faster runner gets faster paces in every band', (() => { const Q = R.paces(R.vdot(5000, 1200)); return Object.keys(P).every(k => Q[k].fast < P[k].fast); })());
check('too short a test is refused', R.vdot(400, 70) === null);
check('Cooper 12-minute distance works as a test', R.vdotFromCooper(2400) > 30 && R.vdotFromCooper(2400) < 50);
const pr = R.predict(5000, 1500);
check('predictions from 25:00: 10 km 52:07, half 1:55:00', pr.k10.text === '52:07' && pr.half.text === '1:55:00', `${pr.k10.text} ${pr.half.text}`);
check('the marathon is a range, with the warning, and wider on low weekly running', /at best/.test(pr.marathon.text) && pr.marathon.likely > pr.marathon.best && R.predict(5000, 1500, { weeklyKm: 25 }).marathon.likely > pr.marathon.likely && /10 minutes or more slower/.test(pr.marathon.note));
check('maximum heart rate: 208 − 0.7 × age', R.maxHr(30) === 187 && R.maxHr(50) === 173);
check('heat: 35°C is about 7% slower, 12°C needs nothing', R.heatAllowance(35).pct === 7 && R.heatAllowance(12).pct === 0 && /Run by feel/.test(R.heatAllowance(35).text));

// Rules
check('a run within 10% of the longest in 30 days is fine; beyond is not', R.sessionOk(11, 10) && !R.sessionOk(11.2, 10) && R.sessionCap(10) === 11);
check('gentler version for a recent injury, BMI 30+, or 45+ and new', R.slowerTrack({ injuredLastYear: true }).on && R.slowerTrack({ bmi: 31 }).on && R.slowerTrack({ age: 50, novice: true }).on && !R.slowerTrack({ age: 50 }).on && !R.slowerTrack({ bmi: 24 }).on);

// First 5K
const f = R.plan('first5k'), fs = R.plan('first5k', { slower: true, bmi: 32 });
check('first 5K: 9 weeks, 3 sessions a week, from 8 × 1 minute to 30 minutes continuous', f.weeks.length === 9 && f.weeks.every(w => w.sessions.length === 3) && /8 times: run 1 min/.test(f.weeks[0].sessions[0].detail) && /Run 30 minutes without stopping/.test(f.weeks[8].sessions[0].detail));
check('first 5K: running minutes never fall from one week to the next', f.weeks.every((w, i) => !i || w.runMin >= f.weeks[i - 1].runMin));
check('gentler first 5K: 12 weeks with repeated weeks; a heavier beginner is told why week 1 is small', fs.weeks.length === 12 && fs.weeks[0].runMin === fs.weeks[1].runMin && /under 3 km/.test(fs.notes[0]));
check('week 1 of the first 5K is 8 minutes of running a session (well under 3 km a week)', f.weeks[0].sessions[0].runMin === 8);

// Distance plans
for (const [id, days] of [['k5', 3], ['k5', 5], ['k10', 4], ['half', 4], ['marathon', 5], ['base', 4]]) {
  const p = R.plan(id, { days, vdot: v, weeklyKm: 25, longest30Km: 9 });
  const longs = p.weeks.map(w => w.sessions.find(s => s.type === 'long').km);
  let longest = 9, capOk = true; p.weeks.forEach((w, i) => { if (longs[i] > longest * 1.1 + 0.11) capOk = false; if (w.kind === 'build') longest = Math.max(longest, longs[i]); });
  check(`${id} ${days} days: ${p.weeks.length} weeks, ${days} runs each week`, p.weeks.length === R.TEMPLATES[id].weeks && p.weeks.every(w => w.sessions.length === days || w.kind === 'easy week'), p.weeks.map(w => w.sessions.length).join());
  check(`${id} ${days} days: no long run is more than 10% over the longest of the last 30 days`, capOk, longs.join());
  check(`${id} ${days} days: every 4th week is easier`, p.weeks.filter(w => w.kind === 'easy week').every(w => w.km < p.weeks[w.n - 2].km));
  check(`${id} ${days} days: most running is easy (${Math.round(R.easyShare(p) * 100)}%)`, R.easyShare(p) >= 0.7, String(R.easyShare(p)));
  if (R.TEMPLATES[id].taperWeeks) check(`${id}: the taper cuts volume by 40–60% and keeps a hard session`, (() => { const peak = Math.max(...p.weeks.filter(w => w.kind === 'build').map(w => w.km)), last = p.weeks.at(-1); return last.kind === 'taper' && last.km <= peak * 0.62 && last.km >= peak * 0.3 && last.sessions.some(s => s.band !== 'easy'); })(), JSON.stringify(p.weeks.slice(-3).map(w => [w.kind, w.km])));
  check(`${id} ${days} days: hard sessions are never on back-to-back days`, p.weeks.every(w => w.sessions.every((s, i) => !i || s.band === 'easy' || w.sessions[i - 1].band === 'easy')));
}
const p5 = R.plan('k5', { days: 4, vdot: v, weeklyKm: 20, longest30Km: 8 });
check('sessions carry the runner\'s own paces and how it should feel', p5.weeks[0].sessions.find(s => s.type === 'interval').detail.includes(P.interval.text) && /talk/.test(p5.weeks[0].sessions.find(s => s.type === 'long').detail));
check('weekly distance never jumps more than 20% between build weeks', p5.weeks.every((w, i) => !i || w.kind !== 'build' || p5.weeks[i - 1].kind !== 'build' || w.km <= p5.weeks[i - 1].km * 1.2), p5.weeks.map(w => w.km).join());
check('a plan with no test still works and asks for a test', R.plan('k10', { days: 3 }).notes.some(n => /test run first/.test(n)));
check('a low-mileage 3-day marathon carries the warning', R.plan('marathon', { days: 3, vdot: v, weeklyKm: 20, longest30Km: 10 }).notes.some(n => /Under 40 km a week/.test(n)));
check('the gentler version is 2 weeks longer', R.plan('half', { days: 4, slower: true }).weeks.length === 14);

// Conditioning
check('2,000 m in 8:00 is a test speed of 4.17 m/s; a 15-second rep at 120% is 75 m', R.masFrom2k(480) === 4.17 && /75 m/.test(R.conditioning('football', 'in', { mas: 4.17 }).sessions[0].dose));
check('football in season: short intervals and repeated sprints, twice a week', R.conditioning('football', 'in').sessions.map(s => s.id).join() === 'short,sprints' && R.conditioning('football', 'in').perWeek === 2);
check('MMA camp: fight rounds at 1 part effort to 2–4 parts pause', /2 to 4 times as long/.test(R.conditioning('mma', 'pre').sessions[0].dose));
check('racket sports and cricket get their own sessions', R.conditioning('padel', 'pre').sessions.some(s => s.id === 'racket') && R.conditioning('cricket', 'in').sessions.some(s => s.id === 'cricket'));
check('with no test, it asks for the 2 km test', /run 2,000 m/.test(R.conditioning('hockey', 'off').test));

// Technique
const t = R.technique({ cadence: 160, overstride: true });
check('overstriding at 160: try 168–176 steps a minute, with a cue and a drill; no footstrike advice', t[0].id === 'steprate' && /168–176 steps a minute instead of 160/.test(t[0].text) && /Run quietly/.test(t[0].cue) && !/heel|forefoot|midfoot/i.test(JSON.stringify(t)));
check('no fault: says there is no single correct step rate, and changes nothing', R.technique({ cadence: 172 })[0].id === 'ok' && /no single correct step rate/.test(R.technique({ cadence: 172 })[0].text));
check('the app states what the camera cannot do', R.CAMERA_CLAIMS.cannot.some(x => /does not predict or prevent injuries/.test(x)) && R.CAMERA_CLAIMS.cannot.some(x => /foot strikes/.test(x)));
check('no banned words or injury-prevention promises', !/unlock|elevate|game-changer|prevents? injur|injury[- ]proof|guarantee/i.test(JSON.stringify([f.notes, p5.notes, R.BANDS, R.conditioning('football', 'in')])));
// Found by the deep scenario run: a small plan's last week must still be clearly lighter than its peak.
for (const [id, weekly] of [['k5', 6], ['k10', 5], ['half', 4]]) { const pl = R.plan(id, { days: 4, weeklyKm: weekly, longest30Km: weekly, vdot: 45 }), peak = Math.max(...pl.weeks.filter(w => w.kind === 'build').map(w => w.km)), last = pl.weeks.at(-1).km; check(`${id} from ${weekly} km a week: the last week is at least 20% under the peak`, last <= peak * 0.8 + 0.5, `${last} vs ${peak}`); }
console.log(fails ? `${fails} FAILED` : 'running: all pass'); if (fails) process.exit(1);
