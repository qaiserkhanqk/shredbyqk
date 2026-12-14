// The alertness check as a same-day check against the person's own usual, with their own day-to-day noise shown
// (14 Dec 2026 5/5 work, mind and support). Run: node tests/mind-alertness.test.mjs
import * as B from '../js/brain.js';
import { readFileSync } from 'node:fs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const NOW = Date.parse('2026-12-14T08:00:00+04:00'), DAY = 864e5, g = (d, median) => ({ game: 'pvt', at: NOW - d * DAY, median, lapses: 0 });
{ const t = B.pvtTrend([g(2, 300), g(1, 310), g(0, 340)], NOW);
  check('under 4 earlier days: own spread is unknown (null, never 0) and the fixed 25 ms is used', t.noise === null && t.band === 25 && t.verdict === 'slower'); }
{ const noisy = [g(6, 280), g(5, 340), g(4, 300), g(3, 360), g(2, 290), g(1, 330)], t = B.pvtTrend([...noisy, g(0, 355)], NOW);
  check('a noisy person: 40 ms slower is inside their own day-to-day spread → "usual"', t.usual === 315 && t.noise === 37 && t.band === 56 && t.delta === 40 && t.verdict === 'usual', JSON.stringify([t.usual, t.noise, t.band, t.delta, t.verdict]));
  check('…and 80 ms slower is outside it → "slower"', B.pvtTrend([...noisy, g(0, 395)], NOW).verdict === 'slower'); }
{ const steady = [g(5, 300), g(4, 302), g(3, 299), g(2, 301), g(1, 300)], t = B.pvtTrend([...steady, g(0, 320)], NOW);
  check('a very steady person: the band never goes under 25 ms', t.noise <= 2 && t.band === 25 && t.verdict === 'usual' && B.pvtTrend([...steady, g(0, 330)], NOW).verdict === 'slower'); }
const ui = readFileSync(new URL('../js/brainui.js', import.meta.url), 'utf8'), lab = B.LAB.find(x => x.id === 'pvt');
check('the result names it "Today\'s alertness check" and shows the day-to-day spread', /Today's alertness check/.test(ui) && /id="pvNoise"/.test(ui) && /from one day to the next/.test(ui) && /inside your normal day-to-day spread/.test(ui));
check('the claim: same-day, own usual, measures and does not train', /same-day alertness check against your own usual/.test(lab.claim) && /does not train/.test(lab.claim));
const copy = JSON.stringify([B.GAMES, B.LAB, B.LESSONS]);
check('no game or lesson says it improves the brain, thinking or IQ, or is proven', !/improves? your (brain|thinking|memory|iq)|sharpens? your (mind|brain)|makes you smarter|\bproven\b|your brain age\b/i.test(copy));
check('the ACTIVE lesson carries the caveats: 65 and over, "linked to", and that the result is disputed', (() => { const s = JSON.stringify(B.LESSONS.find(l => l.id === 'speed')); return /65 and over/.test(s) && /linked to/.test(s) && /not secure/.test(s) && !/long-term evidence/.test(s); })());
check('the alertness check still feeds nothing else (measurement only)', ['brain-today.js', 'brain-signals.js', 'brain-rules.js', 'mind-adapt.js'].every(f => !/pvtTrend|game === 'pvt'/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'))));
console.log(fails ? `${fails} FAILED` : 'mind-alertness: all pass'); if (fails) process.exit(1);
