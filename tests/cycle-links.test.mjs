// A save in Cycle reaches the other pages at once (QK, 29 Dec 2026: "it directly communicates with all departments").
// Made-up answers only. Run: node tests/cycle-links.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), app = src('app'), food = src('food'), cyc = src('cycle/ui');
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok   ${name}`); };
const next = new Function(`return ${food.match(/export const nextCycleStatus = (.+);\n/)[1]}`)();
t('a new answer replaces the old one', () => assert.equal(next(null, { status: 'pregnant' }, 'on'), 'pregnant'));
t('"none of these" clears it, without a restart', () => assert.equal(next('pregnant', { status: 'natural' }, 'on'), null));
t('Cycle that cannot be read is never taken as "not pregnant"', () => { for (const a of ['unknown', undefined, 'on']) assert.equal(next('pregnant', null, a), 'pregnant'); });
t('tracking switched off, or permission withdrawn: nothing from Cycle is kept', () => assert.equal(next('pmos', null, 'off'), null));
t('every save in Cycle tells the app, with no data in the call', () => { assert.match(cyc, /notify: \(\) => \{ channel\?\.postMessage\('changed'\); try \{ onSaved\?\.\(\); \}/); assert.match(app, /onSaved: \(\) => cycleSaved\(\)/); });
t('the app then refreshes Cycle care, weigh-ins, Food and today\'s decision, and redraws', () => {
  const f = app.slice(app.indexOf('function cycleSaved()'), app.indexOf('cycleCareUI.initCycleCare(')), at = x => { const i = f.indexOf(x); assert.ok(i > 0, x); return i; };
  assert.ok(at('cycleCareUI.today()') < at('foodCycleChanged()') && at('foodCycleChanged()') < at("announcer.tellNow('cycle')") && at('announcer.tellNow') < at('redrawOpen()')) /* 29 Dec 2026, deliberate: Cycle now goes through the one announcement, so the Twin checks it too, and a page she is typing in is not redrawn */; at('refreshWeighInPeriods()'); at('clearTimeout(cycleSaveTimer)');
});
t('the run plan is given the day\'s "no hard intervals"', () => assert.match(app.slice(app.indexOf('function runGuardCtx()')).slice(0, 900), /noHardIntervals: !!safe\(\(\) => dayBrainUI\.hooks\(\)\.training\.noHardIntervals\)/));
console.log(`cycle-links: all ${n} pass`);
