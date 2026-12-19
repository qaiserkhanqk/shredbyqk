// Sign-up level 2 (plays a sport): the goal programme keeps its days; the sport's work goes inside them.
import { addSportWork, sportExtras, cleanPlay, playSports, PER_WEEK, isSportItem } from '../js/sportplay.js';
import { SPORTS, LEVELS, levelById } from '../js/athletes.js';
import { LIB } from '../js/library.js';
import { readyItems } from '../js/personal.js';
import { PROGRAMS } from '../js/programs.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

const prog = { id: 't', name: 'Test', plan: [
  { name: 'A', focus: '', items: [['squat', 3, '5', 180], ['benchPress', 3, '5', 180]] },
  { name: 'B', focus: '', items: [['deadlift', 2, '5', 180], ['nordic', 3, '5', 90]] },
] };
check('every sport is offered', playSports().length === SPORTS.length);
check('times a week: 1, 2, 3, 4+', PER_WEEK.join() === '1,2,3,4');
check('cleanPlay drops unknown sports', cleanPlay({ sport: 'curling', perWeek: 2 }) === null && cleanPlay(null) === null);
check('cleanPlay fixes a bad count to 2', cleanPlay({ sport: 'padel', perWeek: 9 }).perWeek === 2 && cleanPlay({ sport: 'padel', perWeek: '3' }).perWeek === 3);
for (const s of SPORTS) {
  const x = sportExtras(s.id, LIB);
  check(`${s.id}: extras are real library exercises`, x.protect.length >= 1 && x.protect.every(id => LIB[id]) && (!x.opener || LIB[x.opener]), JSON.stringify(x));
}
const out = addSportWork(prog, { sport: 'cricket', perWeek: 2 }, LIB);
check('no day is added', out.plan.length === prog.plan.length);
check('the opener leads the first day only', out.plan[0].items[0][0] === 'jumpSquat' && !out.plan[1].items.some(i => i[0] === 'jumpSquat'));
check('prevention finisher on every day', out.plan.every(d => d.items.some(i => i[0] === 'copenhagen')));
check('nothing repeated inside a day (nordic already on day B)', out.plan[1].items.filter(i => i[0] === 'nordic').length === 1);
check('the original programme is not changed', prog.plan[0].items.length === 2 && prog.plan[1].items.length === 2);
check('the method says no extra day is added', /no extra day/.test(out.method) && out.sportPlay.sport === 'cricket');
check('athlete programmes are left alone', addSportWork({ ...prog, athlete: { sport: 'cricket' } }, { sport: 'cricket', perWeek: 2 }, LIB).plan === prog.plan);
check('no sport, no change', addSportWork(prog, null, LIB) === prog);
check('works on every built-in programme', PROGRAMS.every(p => { const o = addSportWork(p, { sport: 'football', perWeek: 3 }, LIB); return o.plan.length === p.plan.length && o.plan.every(d => d.items.every(i => LIB[i[0]] || !LIB[i[0]] && p.plan.some(pd => pd.items.some(pi => pi[0] === i[0])))); }));
check('levels: professional, semi-pro, club or academy, school or university, recreational', LEVELS.map(l => l.id).join() === 'pro,semi,club,school,rec' && levelById('club').name === 'Club or academy' && levelById('x') === null);

// Sport items are tagged, shown under the exercise, and never the day's main lift.
check('sport items tagged', out.plan[0].items[0][4] === 'Sport · cricket power, done fresh' && out.plan[0].items.some(i => isSportItem(i) && /finisher/.test(i[4])));
check('original lifts are not tagged', !isSportItem(out.plan[0].items[1]));

check('a bad-readiness day keeps the real first lift as the main lift, not the sport opener', JSON.stringify(readyItems([['jumpSquat', 3, '3-5', 90, 'Sport · cricket power, done fresh'], ['legPress', 4, '10', 90], ['legCurl', 3, '10', 60]], { setDelta: -1 }, LIB).map(x => x[1])) === '[2,4,2]');

if (fail) { console.log(`\nsportplay: ${fail} failed`); process.exit(1); } else console.log('\nsportplay: all pass');
