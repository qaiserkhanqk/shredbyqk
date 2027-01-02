// Longevity, simple (QK, 1 Jan 2027). The rules behind the rings and the one-at-a-time questions, and the safety parts that
// must not move with them. The screens themselves: tests/longevity-simple-ui.cjs.
import { readFileSync } from 'node:fs';
import { tileRing, bigRing } from '../js/longevity-ui.js';
import { planHTML } from '../js/longevity-plan.js';
import { stepThrough, simple } from '../js/steps.js';
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? pass++ : fail++; if (!c) console.log('FAIL', n, x); };
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
ok('the long layout stays where nothing asks for the simple one', simple() === false);
ok('nothing measured: an empty ring with a word', JSON.stringify(tileRing({ id: 'gut' })) === '{"fill":0,"text":"3 taps"}');
ok('a saved value fills the ring', tileRing({ id: 'sleep', value: '61 bpm resting pulse' }).text === '61 bpm' && tileRing({ id: 'sleep', value: '61 bpm' }).fill === 1);
const met = p => tileRing({ id: 'met' }, [{ key: 'met', mid: '+', fill: 0, parts: p }]);
ok('metabolic: how many are checked', met(['clear', 'unknown', 'unknown', 'clear', 'unknown']).text === '2 of 5');
ok('metabolic: a flag is said, never hidden in the count', met(['flagged', 'unknown', 'unknown', 'clear', 'unknown']).text === '1 flagged');
ok('metabolic: nothing checked', met(Array(5).fill('unknown')).fill === 0);
for (const mid of ['!', '?', '–', '+']) ok(`fitness ${mid}: never drawn as a result`, tileRing({ id: 'fit' }, [{ key: 'fit', mid, fill: 1 }]).fill === 0);
const plan = planHTML({ doctor: ['Chest pain'], habits: [] }, { id: 'v', title: 'x', fold: true }); ok('"See a doctor if" is never inside a fold', plan.includes('See a doctor if') && !/<details[\s\S]*See a doctor if[\s\S]*<\/details>/.test(plan));
const S0 = {}; ok('posture: how many things, never a made-up score', bigRing('posture', null, { posture: { at: 1, findings: ['a', 'b'] } }).mid === '2' && bigRing('posture', null, { posture: { at: 1, findings: [] } }).mid === '✓' && bigRing('posture', null, S0).fill === 0);
ok('heart: the pulse inside', JSON.stringify(bigRing('sleep', { value: '61', unit: 'bpm resting pulse' }, S0)) === '{"mid":"61","text":"bpm","fill":1}');
ok('skin and hair: no number, only when it was looked at', bigRing('skin', { at: Date.now(), value: '3' }, S0).mid === '✓' && bigRing('hair', { at: null }, S0).fill === 0);
globalThis.document = { documentElement: { dataset: { homesimple: '1' } } };
const short = planHTML({ doctor: ['First sign', 'Second', 'Third'] }, { id: 'gut' }), one = planHTML({ doctor: ['Only sign', 'Two'] }, { id: 'v' }); delete globalThis.document; // 1 Jan 2027, QK's choice: first line in view, the rest one tap away
ok('simple: the heading and first sign are in view, the rest one tap away, none lost', /See a doctor if[\s\S]*First sign[\s\S]*<details[\s\S]*2 more signs[\s\S]*Second[\s\S]*Third/.test(short)); ok('a short list is never folded', !one.includes('<details'));
const bc = read('js/braincheck-ui.js');
ok('the help card is opened before the next question is drawn', /needsSupport\(form, ans\)\) \{ supportOn = true; support\(\); \} if \(simple\(\)\)/.test(bc));
ok('Help now is beside every question', /const n = f\.items\.length[^\n]*data-go="help"/.test(bc));
const css = read('css/styles.css'); ok('the help card is never hidden while questions are asked', !/data-asking\][^{]*bcSupport/.test(css));
ok('no step form without a save button', stepThrough([{ els: [{}] }], {}) === null);
console.log(`longevity-simple: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
