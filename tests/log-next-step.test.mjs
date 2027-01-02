// 1 Jan 2027, seen on screen with a first workout: the Log set bar went from McGill Curl-up straight to Bird Dog, so Side Plank
// (timed) was never offered, and after the last lift the bar vanished with the planks and the cardio still to do.
import { readFileSync } from 'node:fs';
import { nextInLog } from '../js/log-next.js';
let n = 0, bad = 0; const ok = (name, c, d = '') => { n++; if (!c) { bad++; console.log('FAIL', name, JSON.stringify(d)); } };
const L = (...xs) => xs.map(([k, left]) => ({ k, left }));
const day = L(['curl', 0], ['plank', 1], ['bird', 1], ['bench', 1], ['cardio', 1]);
ok('after the curl-up: the side plank', nextInLog(day, 'curl') === 'plank', nextInLog(day, 'curl'));
ok('a fresh list: the first one with sets left', nextInLog(day, null) === 'plank');
ok('stays on the exercise while it has sets left', nextInLog(day, 'bench') === 'bench');
ok('the last lift done: cardio, not nothing', nextInLog(L(['curl', 0], ['bench', 0], ['cardio', 1]), 'bench') === 'cardio');
ok('skipped the planks and moved on: carries on forward, never dragged back up', nextInLog(L(['plank', 1], ['bench', 0], ['row', 1]), 'bench') === 'row');
ok('…and what was skipped comes at the end', nextInLog(L(['plank', 1], ['bench', 0], ['row', 0]), 'row') === 'plank');
ok('everything done: nothing', nextInLog(L(['plank', 0], ['bench', 0]), 'bench') === null);
ok('an exercise swapped out of the list', nextInLog(day, 'gone') === 'plank'); ok('no list', nextInLog([], 'x') === null);
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), st = readFileSync(new URL('../js/studio-home.js', import.meta.url), 'utf8');
ok('the list asks it', /nextInLog\(/.test(app)); ok('the bar logs a timed set and the cardio', /A\.logTimed\(/.test(st) && /logTimed: k =>/.test(app));
console.log(bad ? `log-next-step: ${bad} of ${n} FAILED` : `log-next-step: all ${n} pass`); process.exit(bad ? 1 : 0);
