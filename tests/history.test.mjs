// History: weekly sets per muscle, recovery, freshest session, the calendar month and one day's detail.
import * as H from '../js/history.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const LIB = { bench: { name: 'Bench', muscles: ['Chest', 'Triceps', 'Shoulders'] }, squat: { name: 'Squat', muscles: ['Quads', 'Glutes'] }, row: { name: 'Row', muscles: ['Back', 'Biceps'] }, cardio20: { name: 'Cardio', muscles: ['Full body'] } };
const NOW = new Date(2026, 11, 4, 18).getTime(), H1 = 3600e3; // Friday
const sets = (ex, at, n, extra = {}) => Array.from({ length: n }, (_, i) => ({ ex, at: at + i * 60e3, kg: 60, reps: 8, ...extra }));

const S = [...sets('bench', NOW - 24 * H1, 4), ...sets('bench', NOW - 24 * H1 - 600e3, 2, { type: 'W' }), ...sets('squat', NOW - 72 * H1, 5), { ex: 'cardio20', at: NOW - H1, mins: 20, reps: 1 }];
const wk = Object.fromEntries(H.weekMuscles(S, LIB, NOW).map(m => [m.muscle, m]));
check('bench: 4 working sets → chest 4, triceps and shoulders 2 each (warm-ups left out)', wk.Chest.sets === 4 && wk.Triceps.sets === 2 && wk.Shoulders.sets === 2, JSON.stringify(wk.Chest));
check('squat on Tuesday counts this week: quads 5, glutes 2.5', wk.Quads.sets === 5 && wk.Glutes.sets === 2.5);
check('status against 10–20 sets', wk.Chest.status === 'low' && wk.Back.status === 'none' && H.weekMuscles(sets('bench', NOW - H1, 12), LIB, NOW)[0].status === 'in');
check('the week starts on Monday', new Date(H.weekStart(NOW)).getDay() === 1);

const rec = H.recovery(S, LIB, NOW);
check('chest trained hard 24 h ago is partly recovered; quads 72 h ago are fresh', rec.Chest > 0.3 && rec.Chest < 0.6 && rec.Quads === 1 && rec.Back === 1, JSON.stringify(rec));
const plan = [{ items: [['bench', 4]] }, { items: [['squat', 4]] }, { items: [['row', 4]] }];
check('freshest session: not the chest day', [1, 2].includes(H.freshest(plan, rec, LIB)));
check('all muscles fresh → no pick shown', H.freshest(plan, H.recovery([], LIB, NOW), LIB) === -1);

const g = H.monthGrid(2026, 11, S);
check('December 2026 starts on a Tuesday: one blank before the 1st, 31 days', g[0] === null && g[1].day === 1 && g.filter(Boolean).length === 31);
check('trained days are marked', g.find(d => d?.day === 3).trained && g.find(d => d?.day === 1).trained && !g.find(d => d?.day === 2).trained);
const d = H.dayDetail(S, H.dayKey(NOW - 24 * H1), LIB);
check('a day shows each exercise with its sets in order, warm-ups included and marked', d.length === 1 && d[0].name === 'Bench' && d[0].sets.length === 6 && d[0].sets[0].type === 'W');
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('history: all pass');
