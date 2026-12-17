// What QK learns about one person, and the lifelong record.
import * as L from '../js/learn.js';
import * as F from '../js/lifelog.js';
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' — ' + extra}`); if (!ok) fails++; };
const DAY = 864e5, NOW = new Date('2026-11-29T18:00').getTime();
const at = (d, h = 18) => { const x = new Date(NOW - d * DAY); x.setHours(h, 0, 0, 0); return x.getTime(); };
const set = (d, ex, kg, reps, more = {}) => ({ at: at(d), ex, name: ex, kg, reps, ...more });
// A person: `weeks` of training on the given weekdays offsets, squat going up `gain` kg a week.
function person({ weeks = 6, perWeek = 3, gain = 2.5, rir = 2, faultRate = 0, feel = 'ok', sleepH = 7.5 } = {}) {
  const S = { profile: { weeklyGoal: 4, goal: 'lose', startedAt: at(weeks * 7) }, sessions: [], readiness: [], food: { log: [], weights: [] }, brain: { games: [] }, calm: [] };
  for (let w = weeks - 1; w >= 0; w--) for (let k = 0; k < perWeek; k++) {
    const d = w * 7 + k * 2 + 1, i = (weeks - 1 - w) * perWeek + k;
    for (let n = 0; n < 3; n++) S.sessions.push({ ...set(d, 'squat', 60 + (weeks - 1 - w) * gain, 8, { rir }), at: at(d) + n * 60000, good: 6, faults: (i + n) % 10 < faultRate * 10 ? { knees_in: 2 } : {}, roms: [90, 92] });
  }
  for (let d = 0; d < weeks * 7; d++) S.readiness.push({ at: at(d, 7), feel, sleepH, sleepQ: feel === 'rough' ? 6 : 3, fatigue: feel === 'rough' ? 6 : 3, stress: feel === 'rough' ? 5 : 2 });
  return S;
}

// Stages: by evidence, not only time
const brandNew = person({ weeks: 1 }), two = person({ weeks: 3 }), six = person({ weeks: 6 });
check('week 1: still getting to know them, no change to the plan', L.learned(brandNew, { now: NOW }).stage.id === 'new' && L.adjust(L.learned(brandNew, { now: NOW })) === null);
check('3 weeks and 9 workouts: learning', L.learned(two, { now: NOW }).stage.id === 'learning', L.learned(two, { now: NOW }).stage.id);
check('6 weeks and 18 workouts: personal', L.learned(six, { now: NOW }).stage.id === 'personal');
const lazy = person({ weeks: 6, perWeek: 1 });
check('6 weeks but only 6 workouts: not "personal" yet (needs evidence, not just time)', L.learned(lazy, { now: NOW }).stage.id === 'learning');
check('the stage says what is still needed', L.learned(brandNew, { now: NOW }).stage.needSessions > 0);

// No two people get the same plan
const tired = person({ weeks: 6, feel: 'rough', sleepH: 5.5, gain: -2 }), strong = person({ weeks: 6, perWeek: 4, rir: 4, feel: 'great', gain: 2.5 });
const aT = L.adjust(L.learned(tired, { now: NOW })), aS = L.adjust(L.learned(strong, { now: NOW }));
check('poor sleep and falling lifts: 10% lighter and one set fewer, with the reason', aT && aT.load === 0.9 && aT.setDelta === -1 && /5.5 hours/.test(aT.note), JSON.stringify(aT));
check('never misses, recovers well, plenty left: one more set', aS && aS.setDelta === 1 && aS.load === 1, JSON.stringify(aS));
check('the same programme gives the two people different workouts', JSON.stringify(aT) !== JSON.stringify(aS));
const tiredEarly = person({ weeks: 3, feel: 'rough', sleepH: 5.5, gain: -2 }), aE = L.adjust(L.learned(tiredEarly, { now: NOW }));
check('while still learning, changes are half strength (5% lighter, no set removed)', aE && aE.load === 0.95 && aE.setDelta === 0, JSON.stringify(aE));
const strongEarly = person({ weeks: 3, perWeek: 4, rir: 4, feel: 'great' });
check('while still learning, QK does not add work yet', L.adjust(L.learned(strongEarly, { now: NOW })) === null);

// Movement pattern
const kn = person({ weeks: 6, faultRate: 0.7 }), mv = L.learned(kn, { now: NOW }).movement;
check('a fault in most sets of one exercise is learned as a pattern', mv[0]?.fault === 'knees_in' && mv[0].ex === 'squat' && mv[0].rate >= 0.5, JSON.stringify(mv));
check('a clean lifter has no pattern flagged', L.learned(six, { now: NOW }).movement.length === 0);
const ins = L.insights(L.learned(kn, { now: NOW }), { labels: { knees_in: 'Knees out' } });
check('the pattern is explained in plain words with the cue', ins.some(i => i.area === 'movement' && /Knees out/.test(i.text) && /%/.test(i.text)));

// Rhythm
const r = L.learned(lazy, { now: NOW });
check('trains 1 day a week on a 4-day plan: suggests a plan that fits', L.insights(r).some(i => i.area === 'schedule' && /2-day plan/.test(i.text)), JSON.stringify(L.insights(r)));
check('learns the usual time of day', L.learned(six, { now: NOW }).rhythm.partOfDay === 'evening');

// Food
const eater = person({ weeks: 6 });
for (let d = 0; d < 14; d++) { const wd = new Date(at(d)).getDay(), extra = [5, 6, 0].includes(wd) ? 500 : 0; eater.food.log.push({ at: at(d, 9), kcal: 900 + extra, protein: 30 }, { at: at(d, 20), kcal: 1100, protein: 35 }); }
const fi = L.insights(L.learned(eater, { now: NOW, targets: { kcal: 2000, protein: 150 } }));
check('low protein on most days is learned', fi.some(i => i.area === 'food' && /protein/.test(i.text)));
check('the weekend pattern is learned (about 500 kcal more)', fi.some(i => /Friday to Sunday/.test(i.text) && /500 kcal/.test(i.text)), JSON.stringify(fi.filter(i => i.area === 'food')));
check('nothing is said about food with no diary', !L.insights(L.learned(six, { now: NOW })).some(i => i.area === 'food'));
check('no banned or medical words', !/unlock|elevate|revolutioni|game-changer|cure|treat|heal\b/i.test(JSON.stringify([ins, fi, aT, aS])));

// ---------- The lifelong record ----------
const long = person({ weeks: 30, gain: 1 });
long.food.weights = [{ at: at(205), kg: 92 }, { at: at(120), kg: 88.4 }, { at: at(60), kg: 86 }, { at: at(2), kg: 84.6 }];
for (let d = 200; d >= 0; d -= 2) long.brain.games.push({ game: 'pvt', at: at(d, 8), score: 50 + Math.round((200 - d) / 10), median: 360 - Math.round((200 - d) / 5) });
long.calm = Array.from({ length: 12 }, (_, i) => ({ at: at(100 - i * 3), before: 6, after: 3 }));
long.jumps = [{ at: at(150), cm: 31 }, { at: at(20), cm: 35.5 }];
const added = F.keep(long, { now: NOW, names: { 'brain:pvt': 'Alertness check' } });
check('finished months are saved once, small', Object.keys(long.life.months).length >= 6 && JSON.stringify(long.life.months).length / Object.keys(long.life.months).length < 700, String(JSON.stringify(long.life.months).length));
check('saving again adds nothing new (safe on every app open)', F.keep(long, { now: NOW }).length === 0);
check('wins are dated: first workout, workout counts, kg down, personal bests, brain, calm, jump', ['first', 'w50', 'kg7', 'calm10'].every(id => long.life.wins.some(w => w.id === id)) && long.life.wins.some(w => w.kind === 'strength') && long.life.wins.some(w => w.kind === 'brain') && long.life.wins.some(w => /Jump height/.test(w.text)), long.life.wins.map(w => w.id).join());
check('each weigh-in that passes a new full kg is one win (3, 6, then 7 kg down)', added.filter(w => w.kind === 'body').map(w => w.id).join() === 'kg3,kg6,kg7', added.filter(w => w.kind === 'body').map(w => w.id).join());
const st = F.story(long, { now: NOW, names: { 'brain:pvt': 'Alertness check' } });
const row = id => st.rows.find(x => x.id === id);
check('start → now: weight 92 → 84.6', row('weight')?.from === '92 kg' && row('weight').to === '84.6 kg' && row('weight').change === -7.4, JSON.stringify(row('weight')));
check('start → now: the lift, in kg and marked better', row('lift:squat')?.better === true && /kg/.test(row('lift:squat').to));
check('start → now: reaction time is faster and marked better', row('react')?.better === true, JSON.stringify(row('react')));
check('start → now: jump height from the Performance Lab', row('jump')?.from === '31 cm' && row('jump').to === '35.5 cm');
check('start → now: brain score', row('brain:pvt')?.better === true);
check('the record covers workouts, body, brain, calm and recovery by month', st.months.some(m => m.brainDays > 0 && m.days > 0 && m.checks > 0) && st.months.some(m => m.calm > 0));
// The starting point never moves
const firstV = long.life.firsts.squat.v; long.sessions.push(set(0, 'squat', 140, 5)); F.keep(long, { now: NOW });
check('the starting point never changes later', long.life.firsts.squat.v === firstV && long.life.start.kg === 92);

// Ten years
const decade = { profile: { goal: 'muscle' }, sessions: [], readiness: [], food: { log: [], weights: [] } };
for (let d = 3650; d >= 0; d -= 2) for (let n = 0; n < 12; n++) decade.sessions.push({ at: at(d) + n * 60000, ex: 'e' + (n % 6), kg: 40 + (3650 - d) / 100, reps: 8, roms: [90, 91, 92, 93, 90, 91, 92, 93], tempo: { up: 1.1, down: 2.2 }, vl: 20, good: 8, faults: {} });
const before = JSON.stringify(decade.sessions).length;
F.keep(decade, { now: NOW }); const slimmed = F.slim(decade, NOW), after = JSON.stringify(decade.sessions).length;
check('10 years: about 120 monthly summaries, under 100 KB together', Object.keys(decade.life.months).length >= 119 && JSON.stringify(decade.life).length < 100000, `${Object.keys(decade.life.months).length} months, ${JSON.stringify(decade.life).length} bytes`);
check('10 years: old sets are slimmed and still hold weight, reps and date', slimmed > 15000 && after < before * 0.75 && decade.sessions[0].kg > 0 && decade.sessions[0].reps === 8 && !decade.sessions[0].roms, `${before} → ${after}`);
check('10 years: the latest year keeps its camera detail', !!decade.sessions[decade.sessions.length - 1].roms);
check('10 years: the story still starts at the very first lift', F.story(decade, { now: NOW }).days >= 3649 && decade.life.firsts.e0.v < 60);

// Consistency, from their own numbers
const bc = { sessions: [], brain: { games: [] }, readiness: [], calm: [] };
for (let w = 0; w < 8; w++) { const steady = w % 2 === 0; for (let k = 0; k < (steady ? 4 : 1); k++) bc.brain.games.push({ game: 'choice', at: at(w * 7 + k + 1), score: steady ? 80 : 68 }); }
const cons = F.consistency(bc, { now: NOW, names: { 'brain:choice': 'Choice reaction' } });
check('steady weeks against thin weeks, with their own scores', cons.some(c => c.area === 'brain' && /80/.test(c.text) && /68/.test(c.text) && /18% better/.test(c.text)), JSON.stringify(cons));
check('with too little data it says nothing (no invented numbers)', F.consistency({ brain: { games: [{ game: 'choice', at: at(1), score: 70 }] } }).length === 0);
check('no borrowed brain claims', !/hippocamp|brain growth|neuro/i.test(JSON.stringify(cons)));

console.log(fails ? `${fails} FAILED` : 'learn: all pass'); if (fails) process.exit(1);
