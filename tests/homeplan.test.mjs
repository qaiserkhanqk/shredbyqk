// Home around one decision (UX & retention brief P0 §2). Run: node tests/homeplan.test.mjs
import { primaryCard, secondaryShown, reasonFor, SECONDARY } from '../js/homeplan.js';
let n = 0, f = 0; const ok = (m, c) => { n++; if (!c) { f++; console.log('FAIL', m); } else console.log('ok  ', m); };

ok('1a no quick start: the Today card leads', primaryCard({ kind: 'workout' }) === 'todayCard');
ok('1b quick-start member before full setup: the quick-start card leads (not two Start buttons)', primaryCard({ qkShown: true, kind: 'workout' }) === 'qkToday');
ok('1c a safety hold beats the quick-start card', primaryCard({ qkShown: true, kind: 'hold' }) === 'todayCard');
ok('1d a workout in progress beats the quick-start card', primaryCard({ qkShown: true, kind: 'continue' }) === 'todayCard');
ok('1e rehab beats the quick-start card', primaryCard({ qkShown: true, kind: 'rehabToday' }) === 'todayCard');

ok('2a one compact secondary update only', secondaryShown(['weekMoment', 'bpHome', 'readyCard']).length === 1);
ok('2b how-you-feel leads, then blood results to confirm, before reminders', secondaryShown(['weekMoment', 'bpHome'])[0] === 'bpHome');
ok('2c last week\'s report folds; QK\'s one question a day does not (owner decision O7)', SECONDARY.includes('weekMoment') && !SECONDARY.includes('laterQ'));
ok('2d nothing to show: nothing shown', secondaryShown([]).length === 0);
ok('2e the score card is not a secondary card (it always shows)', !SECONDARY.includes('scoreCard'));

ok('3a every action has a reason', ['feel', 'calm', 'weigh', 'food', 'week', 'rehab'].every(a => reasonFor(a).length > 0));
ok('3b a hold explains itself with its own reason when it has one', reasonFor('calm', 'hold', { sub: 'You said you have a fever.' }) === 'You said you have a fever.');
ok('3c an optional session says it is optional', /only if you feel like it/.test(reasonFor('start', 'workout', { optional: true })));
ok('3d a rest day reads as part of the plan, not a miss', /rest today/.test(reasonFor('start', 'rest')));
ok('3e no reason makes a medical claim', !['feel', 'calm', 'weigh', 'food', 'week', 'rehab', 'start'].some(a => /cure|treat|diagnos|validated|accurate/i.test(reasonFor(a))));

console.log(f ? `homeplan: ${f} FAILED of ${n}` : `homeplan: all ${n} pass`); if (f) process.exit(1);
