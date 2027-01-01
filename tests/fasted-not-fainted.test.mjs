// "Can I train fasted" was read as "fainted" and sent to a doctor (31 Dec 2026). One real word is left as typed; fainting is still caught.
import { needsQK, preRoute } from '../js/chatbot.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
for (const t of ['can I train fasted', 'I fasted for Ramadan', 'is fasted cardio better']) ok(`not a warning sign: ${t}`, needsQK(t) !== 'Red flag' && preRoute(t).reason !== 'Red flag', needsQK(t));
for (const t of ['I fainted during squats', 'I faintd in the gym', 'I fanted after my run', 'I fasted and then fainted', 'I trained fasted and fainted', 'I passed out training fasted']) ok(`still a warning sign: ${t}`, needsQK(t) === 'Red flag' || preRoute(t).reason === 'Red flag', needsQK(t));
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
