// One straight walk, no turning (1 Jan 2027): good walkers' feet are still at a turn, and a film with a stop gets no result. One
// straight crossing gives a result, also when they have left the picture before the recording ends. Run: node tests/walk-one-way.test.mjs
// ALL WALKS HERE ARE MADE UP (drawn by code), never a real person's.
import test from 'node:test'; import a from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { analyseGait, simulateWalker } from '../js/gait.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), html = read('index.html'), app = read('js/app.js');
const LINE = 'Walk in one straight line, no turning, until you are out of the picture.';
test('the walking panel says it once, where it is seen without opening anything', () => { a.equal(html.split(LINE).length, 2); const at = html.indexOf(LINE), fold = html.indexOf('<details', html.indexOf('data-panel="gait"')); a.ok(at > html.indexOf('data-panel="gait"') && at < fold); });
test('the voice says the same words before a walk', () => a.ok(app.includes(`${LINE} Recording starts after the countdown.`)));
test('with a treadmill speed typed in, the voice is as before', () => a.match(app, /tmSpeed[^\n]*'Walk naturally\. Recording starts after the countdown\.'/));
test('running is as before', () => { a.ok(app.includes("'Start running at an easy pace. Recording starts after the countdown.'")); a.ok(app.includes("'Run at an easy pace for 10 seconds'")); a.match(app, /\$\('#gaitWalkTip'\)\.hidden = gaitMode === 'run'/); });
test('each step of the panel is one block: a step is a grid, so loose text after an inner tag falls into the narrow number column', () => { const panel = html.slice(html.indexOf('data-panel="gait"'), html.indexOf('data-panel="jump"')); for (const [, li] of panel.matchAll(/<li>([\s\S]*?)<\/li>/g)) a.ok(!li.includes('<') || /^<span>[\s\S]*<\/span>$/.test(li), li); });
const cross = secs => Array.from({ length: Math.round(secs * 30) }, (_, i) => ({ t: i / 30 * 1000, px: simulateWalker(i / 30, { asym: false }) }));
test('five seconds of walking, then nobody in the picture: the result comes from the part they walked', () => { const r = analyseGait(cross(5)), q = analyseGait([...cross(5), ...Array.from({ length: 150 }, (_, i) => ({ t: 5000 + i / 30 * 1000, px: null }))]);
  a.equal(q.ok, true, q.reason); a.deepEqual(q.metrics, r.metrics); });
