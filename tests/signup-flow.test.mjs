// One main goal, then what else is true (QK approved the flow, 27 Dec 2026; js/signup-flow.js). The rules themselves:
// what each choice leads to, and that every race week the sign-up can ask for can be built.
// Run: TZ=Asia/Dubai node tests/signup-flow.test.mjs
import * as FL from '../js/signup-flow.js';
import { hybridWeek } from '../js/hybrid.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const f = o => ({ main: null, adds: [], other: [], ...o });

ok('five goals on the first screen, two under More', FL.MAIN.length === 5 && FL.MORE.length === 2);
ok('an injury never replaces the goal', FL.resolve(f({ main: 'muscle', adds: ['hurts'] })).goal === 'muscle' && FL.resolve(f({ main: 'muscle', adds: ['hurts'] })).route === 'physical');
ok('…unless they choose rehab only for now', FL.resolve(f({ main: 'muscle', adds: ['hurts'], rehabOnly: true })).route === 'rehab');
ok('playing a sport never replaces the goal', FL.resolve(f({ main: 'strength', adds: ['play'], other: [{ sport: 'football', days: [2] }] })).goal === 'strength');
ok('muscle and fat loss together is body recomposition', FL.resolve(f({ main: 'muscle', adds: ['fat'] })).goal === 'recomp');
ok('HYROX and running are the combined week; other sports are not', FL.resolve(f({ main: 'sport', sport: 'hyrox' })).route === 'hybrid' && FL.resolve(f({ main: 'sport', sport: 'running' })).route === 'hybrid' && FL.resolve(f({ main: 'sport', sport: 'football' })).route === 'sport');
ok('"I also want to lose fat" is not offered to someone losing fat', !FL.addsFor(f({ main: 'lose' })).some(([k]) => k === 'fat') && FL.addsFor(f({ main: 'strength' })).some(([k]) => k === 'fat'));
ok('more gym is offered for a race only', FL.addsFor(f({ main: 'sport', sport: 'hyrox' })).some(([k]) => k === 'gym') && !FL.addsFor(f({ main: 'muscle' })).some(([k]) => k === 'gym'));
ok('every goal can say something hurts', [...FL.MAIN].every(m => FL.addsFor(f({ main: m.id })).some(([k]) => k === 'hurts')));

const play = f({ main: 'muscle', adds: ['play'], other: [{ sport: 'football', days: [2, 4] }] });
const t = FL.fitTraining(4, FL.playDays(play), [1, 2, 4, 5]);
ok('gym days move off the days the sport is played', t.days.length === 4 && !t.days.some(d => [2, 4].includes(d)) && !t.tooMuch, t);
ok('too much for one week is said, with a number that fits', FL.fitTraining(5, [1, 3, 5]).tooMuch && FL.fitTraining(5, [1, 3, 5]).fits === 3 && !FL.fitTraining(3, [1, 3, 5]).tooMuch);
ok('sport days left in after unticking the add-on do not count', FL.playDays({ ...play, adds: [] }).length === 0);
ok('no swap is promised for "General" pain', !/swap/i.test(FL.clearLine('General')) && FL.aroundLine('General') === '' && FL.aroundLine('Lower back') === 'Working around: lower back');
ok('no sex given takes the lighter HYROX loads', FL.divisionKey('open', null) === 'women' && FL.divisionKey('pro', 'man') === 'menPro' && FL.divisionKey('relay', 'man') === 'doubles');

let weeks = 0; const bad = [];
for (const sport of ['hyrox', 'running']) for (const raceDate of [undefined, '2027-02-06', '2027-05-01']) for (const total of [3, 4, 5, 6]) for (const gym of [false, true]) for (const days of [[], [2], [2, 4], [1, 3, 5]]) {
  if (total > 3 && total + days.length > 6) continue; // sign-up says "too much" and does not build these
  const g = f({ main: 'sport', sport, runGoal: sport === 'running' ? 'half' : undefined, raceAsk: !!raceDate, raceDate, adds: [...(gym ? ['gym'] : []), ...(days.length ? ['play'] : [])], other: days.length ? [{ sport: 'football', days }] : [] });
  const c = FL.raceConfig(g, { total, gender: 'woman', today: '2026-12-27', now: 0, names: { football: 'Football' } });
  for (const week of [1, 6, 12]) { weeks++; const w = hybridWeek({ run: c.run, side: c.side, priority: c.priority, prefs: c.prefs, week, weekStart: '2026-12-28', S: {} });
    const free = w.days?.filter(d => !d.items.length).length, sportDays = w.days?.filter(d => d.items.some(i => i.kind === 'sport')).length;
    if (!w.ok || !free || sportDays !== days.length) bad.push([sport, raceDate, total, gym, days, week, w.ok, free, sportDays]); }
}
ok(`every race week can be built, keeps the sport's days and at least one rest day (${weeks} weeks)`, weeks > 200 && !bad.length, bad.slice(0, 4));
console.log(fail ? `signup-flow: ${fail} FAILED` : `signup-flow: ALL PASS (${pass})`); process.exit(fail ? 1 : 0);
