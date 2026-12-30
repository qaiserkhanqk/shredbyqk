// Home's compact strip, wording of the one card, and the receipt after an action (QK client-journey brief §2, 19 Dec 2026).
// Run: node tests/home-strip.test.mjs   (pure; synthetic records only)
import { strip, stripOrder, STRIP_MAX, INVITE, INVITE_MORE } from '../js/homestrip.js';
import { todayView, quickLine, nextPlannedDay } from '../js/homeview.js';
import { receipt, itemText, RECEIPT_MINUTES } from '../js/receipt.js';
import { scoreTiles } from '../js/homecard.js';

let fails = 0, n = 0;
const ok = (name, c, d = '') => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d ? '  — ' + d : ''}`); };
const tile = (key, value) => ({ key, value, name: key, label: key, band: value == null ? 'none' : 'mid' });

// 1. Strip: at most three measures with data; an invitation, never empty rings.
const none = scoreTiles({}, {}, {});
ok('1a a new client: no measures, one invitation', strip(none, {}).items.length === 0 && strip(none, {}).invite === INVITE);
const all = ['health', 'nutrition', 'activity', 'workout', 'sleep', 'recovery', 'brain', 'fitness'].map((k, i) => tile(k, 40 + i));
ok('1b never more than three', strip(all, { goal: 'lose' }).items.length === STRIP_MAX);
ok('1c fat loss leads with nutrition, activity, workout [J]', strip(all, { goal: 'lose' }).items.map(t => t.key).join() === 'nutrition,activity,workout');
ok('1d strength leads with workout, recovery, sleep [J]', strip(all, { goal: 'strength' }).items.map(t => t.key).join() === 'workout,recovery,sleep');
ok('1e a missing measure is skipped, the next with data fills in', strip([tile('nutrition', null), tile('workout', 60), tile('sleep', 70)], { goal: 'lose' }).items.map(t => t.key).join() === 'workout,sleep');
ok('1f an observed 0 counts as data; null does not', strip([tile('workout', 0), tile('sleep', null)], {}).items.map(t => t.key).join() === 'workout');
ok('1g Health (a summary) comes last', stripOrder({}).at(-1) === 'health');
ok('1h something logged but no measure yet: never "after your first meal"', strip(none, {}, { started: true }).invite === INVITE_MORE);

// 2. The one card's wording (the decision itself is the selectors').
const pick = { eyebrow: 'Today', line: 'Shred Circuit, about 40 min.', cta: "Start today's workout", act: 'start' };
ok('2a workout in progress: Continue set 3 of 4 · Resume', todayView({ ...pick, line: 'You have a workout in progress.' }, 'continue', { inProgress: { done: 2, total: 4 } }).line === 'Continue set 3 of 4');
ok('2b …never past the last set', todayView(pick, 'continue', { inProgress: { done: 4, total: 4 } }).line === 'Continue set 4 of 4');
ok('2c accepted rest: Rest today. Your next session is Friday. · Undo', (v => v.line === 'Rest today. Your next session is Friday.' && v.cta === 'Undo')(todayView(pick, 'workout', { rest: { accepted: true, next: 'Friday' } })));
ok('2d accepted rest with no planned day: no day is invented', todayView(pick, 'rest', { rest: { accepted: true, next: null } }).line === 'Rest today.');
const hold = { eyebrow: 'Rest today', line: 'Rest today.', cta: 'Calm now', act: 'calm' };
ok('2e a hold keeps its reviewed wording, even with a rest choice', todayView(hold, 'hold', { rest: { accepted: true, next: 'Friday' } }).line === 'Rest today.');
ok('2f rehab keeps its own wording', todayView({ line: 'Morning mobility', cta: 'Start', act: 'rehab' }, 'rehab-morning', {}).line === 'Morning mobility');
ok('2g2 a rehab session stopped: rest, not "complete" (29 Dec 2026)', todayView({ eyebrow: 'Session stopped', line: 'Rest today. See you tomorrow.', cta: 'See my week', act: 'week' }, 'done', {}).line === 'Rest today. See you tomorrow.');
ok('2g day done: Your plan for today is complete. · View progress, the verified count kept', (v => v.line === 'Your plan for today is complete.' && v.cta === 'View progress' && v.win === '2 of 3 this week')(todayView({ line: "Today's session is done.", cta: 'See my week', act: 'week', done: '2 of 3 this week' }, 'done', {})));
ok('2h quick start: 10-minute strength session when it fits', quickLine({ line: 'Strength, 10 minutes: A, about 10 min.', minutes: 10 }, { intent: 'strength', mins: 10 }) === '10-minute strength session');
ok("2i …the honest won't-fit line stays", /won't fit/.test(quickLine({ line: "Strength: the shortest safe version today is about 13 min, so it won't fit 10 minutes." }, { intent: 'strength', mins: 10 })));
ok('2j quiet break: 5 minutes of calm', quickLine({ line: 'A quiet break: 5 minutes of slow breathing.', minutes: 5 }, { intent: 'quiet', mins: null }) === '5 minutes of calm');
ok('2k next planned day: tomorrow, a weekday, or none', nextPlannedDay([2], 1) === 'tomorrow' && nextPlannedDay([5], 1) === 'Friday' && nextPlannedDay([], 1) === null);

// 3. Receipt after a meal.
const NOW = Date.parse('2026-12-19T13:30:00+04:00');
const lunch = [{ id: 'a', at: NOW - 60e3, meal: 'lunch', name: 'Roti', label: '1 roti' }, { id: 'b', at: NOW - 50e3, meal: 'lunch', name: 'Daal', label: '1 katori (≈150 g)' }];
const r = receipt({ food: { log: lunch } }, { now: NOW });
ok('3a Lunch saved · 1 roti and daal', r?.line === 'Lunch saved · 1 roti and daal', r?.line);
ok('3b it carries both entries for Undo', r?.ids.join() === 'a,b');
ok('3c the verified fact: meals in today\'s diary', r?.mealsToday === 1);
ok(`3d gone after ${RECEIPT_MINUTES} minutes`, receipt({ food: { log: lunch } }, { now: NOW + (RECEIPT_MINUTES + 1) * 60e3 }) === null);
ok('3e a closed receipt stays closed', receipt({ food: { log: lunch } }, { now: NOW, dismissed: [r.id] }) === null);
ok('3f a failed save is never called saved: Retry with the draft', receipt({ food: { log: lunch } }, { now: NOW, saved: false })?.line === 'Lunch not saved on this phone yet · 1 roti and daal');
ok('3g deleted, unconfirmed and demo entries make no receipt', receipt({ food: { log: [{ ...lunch[0], deleted: true }, { ...lunch[1], confirmed: false }, { id: 'd', at: NOW, meal: 'lunch', name: 'X', demo: true }] } }, { now: NOW }) === null);
ok('3h an amount that does not name the food falls back to the name', itemText({ name: 'Chicken karahi', label: '1 plate (≈300 g)' }) === 'chicken karahi');

console.log(fails ? `home-strip: ${fails} of ${n} failed` : `home-strip: all ${n} pass`);
process.exit(fails ? 1 : 0);
