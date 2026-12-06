// The Monday moment (A-to-Z #4): 3 numbers, the main win, one focus; and the Monday 09:00 notification time.
import { mondayMoment, nextMondayMorning } from '../js/report.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const r = { training: { days: 3, planned: 3, kg: 12500, prs: [{ name: 'Squat' }] }, wins: ['You hit your plan: 3 of 3 training days.'], focus: 'Keep the same three days.' };
const m = mondayMoment(r);
check('three numbers: days, weight, bests', m.numbers.length === 3 && m.numbers[0].value === '3/3' && m.numbers[1].value === '12.5' && m.numbers[1].label === 'tonnes lifted' && m.numbers[2].label === 'personal best');
check('the main win and the focus', /3 of 3/.test(m.win) && m.focus === r.focus);
check('under 10 tonnes in kg', mondayMoment({ ...r, training: { ...r.training, kg: 2300, prs: [] } }).numbers[1].value === '2,300');
check('no wins: no win line', mondayMoment({ ...r, wins: [] }).win === null);
const sun = new Date(2026, 11, 6, 20).getTime(), mon10 = new Date(2026, 11, 7, 10).getTime();
const a = new Date(nextMondayMorning(sun)), b = new Date(nextMondayMorning(mon10));
check('from Sunday: the next morning at 09:00', a.getDay() === 1 && a.getDate() === 7 && a.getHours() === 9);
check('from Monday 10:00: a week later', b.getDay() === 1 && b.getDate() === 14);
const c = new Date(nextMondayMorning(new Date(2026, 11, 7, 7).getTime()));
check('from Monday 07:00: this morning at 09:00', c.getDate() === 7 && c.getHours() === 9);
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('week-moment: all pass');
