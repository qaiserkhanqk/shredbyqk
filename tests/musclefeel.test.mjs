// How each muscle felt → sets next time; a stalled lift.
import * as M from '../js/musclefeel.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const LIB = { bench: { muscles: ['Chest', 'Triceps'] }, fly: { muscles: ['Chest'] }, row: { muscles: ['Back', 'Biceps'] }, burpee: { muscles: ['Full body'] }, curl: { muscles: ['Biceps'] } };
// 22 Dec 2026: 09:00 on the machine's own clock (was 09:00 UTC). Answers are kept per phone day; 09:00 UTC is 23:00
// at UTC+14, so "an hour later, the same day" crossed midnight there and the one-per-day check failed.
const D = 864e5, T = new Date(2026, 11, 1, 9).getTime();
check('main muscles: each exercise\'s first, no repeats, no "Full body"', M.mainMuscles(['bench', 'fly', 'row', 'burpee', 'curl'], LIB).join() === 'Chest,Back,Biceps');
let L = M.record([], 'Chest', 1, T); L = M.record(L, 'Chest', 0, T + 3600e3);
check('one answer per muscle per day: a second tap changes it', L.length === 1 && L[0].v === 0);
L = [{ at: T, muscle: 'Chest', v: 1 }, { at: T + 2 * D, muscle: 'Chest', v: 1 }, { at: T + 4 * D, muscle: 'Chest', v: 1 }, { at: T + D, muscle: 'Back', v: -1 }, { at: T + 3 * D, muscle: 'Biceps', v: 0 }];
const a = M.setAdjust(L, T - D);
check('easy answers add up, capped at +2; too much takes one off; just right changes nothing', a.Chest === 2 && a.Back === -1 && !('Biceps' in a), JSON.stringify(a));
check('only this month\'s answers count', !('Back' in M.setAdjust(L, T + 1.5 * D)) && M.setAdjust(L, T + 1.5 * D).Chest === 2);
check('easy then too much: back to the plan', !('Chest' in M.setAdjust([{ at: T, muscle: 'Chest', v: 1 }, { at: T + D, muscle: 'Chest', v: -1 }])));
const r = M.applyAdjust([['bench', 4, '6-8'], ['fly', 3, '12'], ['row', 1, '10']], { Chest: 2, Back: -1 }, LIB);
check('the change goes on the first exercise for that muscle only; never below 1 set', r.items[0][1] === 6 && r.items[1][1] === 3 && r.items[2][1] === 1 && r.items[0][2] === '6-8' && r.changed.length === 1, JSON.stringify(r));
check('overall feel from the muscles', M.overall({ Chest: 1, Back: 1 }) === 'easy' && M.overall({ Chest: 1, Back: -1 }) === 'hard' && M.overall({ Chest: 0 }) === 'right' && M.overall({}) === null);
const s = (kg, reps, d, x = {}) => ({ ex: 'bench', kg, reps, at: T + d * D, ...x });
const flat = [s(80, 5, 0), s(82.5, 5, 3), s(80, 5, 6), s(82.5, 4, 9), s(80, 6, 12)];
check('stalled: three sessions without beating the best before them', !!M.stalled(flat, 'bench'));
check('not stalled when a recent session beat it', !M.stalled([...flat.slice(0, 4), s(85, 5, 12)], 'bench'));
check('not stalled with too little history', !M.stalled(flat.slice(0, 3), 'bench'));
check('warm-ups and a day\'s lighter sets don\'t count', M.sessionBests([s(40, 8, 0, { type: 'W' }), s(80, 5, 0), s(70, 8, 0)], 'bench').length === 1);
// 27 Dec 2026: a memory longer than one month, and a check against the lifts.
{ const ans = (m, v, d) => ({ at: T + d * D, muscle: m, v }), start = T + 30 * D;
  const down2 = [ans('Chest', -1, 3), ans('Chest', -1, 10)], up2 = [ans('Back', 1, 3), ans('Back', 1, 10)];
  check('new month: a muscle that was too much twice starts one set down, not from zero', M.blockAdjust(down2, start).Chest === -1);
  check('…one that was easy twice starts one set up; a single answer is not carried', M.blockAdjust(up2, start).Back === 1 && !('Chest' in M.blockAdjust(down2.slice(0, 1), start)));
  check('…this month\'s answers still move it, never past two sets', M.blockAdjust([...up2, ans('Back', 1, 31), ans('Back', 1, 34)], start).Back === 2 && !('Chest' in M.blockAdjust([...down2, ans('Chest', 1, 31)], start)));
  check('…nothing is carried from two months ago, or into a first month', !Object.keys(M.blockAdjust(down2, T + 70 * D)).length && M.blockAdjust(down2, 0).Chest === -2);
  const dip = [s(80, 5, 0), s(82.5, 5, 4), s(82.5, 5, 8), s(75, 5, 12), s(75, 5, 16)], now = T + 17 * D;
  check('lifts going down: two sessions in a row 5% under the best', M.dropping(dip, LIB, now).join() === 'Chest');
  check('…not after one poor day, with little history, or from a lift left alone for weeks', !M.dropping(dip.slice(0, 4), LIB, now).length && !M.dropping(dip.slice(2), LIB, now).length && !M.dropping(dip, LIB, now + 20 * D).length);
  check('easy, but the lifts are down: no set added', !('Chest' in M.blockAdjust([ans('Chest', 1, 15)], T, { dropping: ['Chest'] })));
  check('…a cut always stands', M.blockAdjust([ans('Chest', -1, 15)], T, { dropping: ['Chest'] }).Chest === -1);
  check('…and the lifter is told why', /dipped lately, so no set is added/.test(M.feelLine('Chest', 0, { held: true })) && /No sets are added while/.test(M.feelLine('Chest', 1, { held: true, noAdd: true }))); }
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('musclefeel: all pass');
