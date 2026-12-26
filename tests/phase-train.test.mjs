// Training follows the diet phase (js/phase-train.js, 26 Dec 2026).
// Run: TZ=Asia/Dubai node tests/phase-train.test.mjs
import { trainFor, tiredSigns, REVERSE_HOLD_WEEKS } from '../js/phase-train.js';
let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' — ' + JSON.stringify(d)}`); if (!ok) fails++; };
const fine = { wellbeing: { days: 5, sleepH: 7.4, rough: 0, stressed: 0 }, strength: { change: 1 } };
const tired = { wellbeing: { days: 5, sleepH: 5.4, rough: 1, stressed: 0 }, strength: { change: -7 } };
const oneSign = { wellbeing: { days: 5, sleepH: 5.4, rough: 1, stressed: 0 }, strength: { change: 0 } };

check('cut: the app adds no set by itself', trainFor({ phase: 'cut', signals: fine }).autoAdd === false);
check('cut, feeling fine: nothing is trimmed', trainFor({ phase: 'cut', signals: fine }).offerTrim === false);
check('cut, two signs: one set less is offered', trainFor({ phase: 'cut', signals: tired }).offerTrim === true);
check('cut, one sign: nothing is offered', trainFor({ phase: 'cut', signals: oneSign }).offerTrim === false);
check('cut, tired, already in a light week: no second trim', trainFor({ phase: 'cut', signals: tired, lightWeek: true }).offerTrim === false);
check('short nights and rough mornings together are one sign, not two', trainFor({ phase: 'cut', signals: { wellbeing: { days: 6, sleepH: 5.2, rough: 5, stressed: 0 }, strength: { change: 0 } } }).offerTrim === false);
check('diet break: volume never drops because of the break', [fine, oneSign, tired].every(s => trainFor({ phase: 'break', signals: s }).offerTrim === false));
check('diet break: no set is added either', trainFor({ phase: 'break', signals: fine }).autoAdd === false);
check('reverse: sets hold for the first weeks, then may rise', trainFor({ phase: 'reverse', weeksIn: REVERSE_HOLD_WEEKS - 1, signals: fine }).autoAdd === false && trainFor({ phase: 'reverse', weeksIn: REVERSE_HOLD_WEEKS, signals: fine }).autoAdd === true);
check('reverse and tired: sets do not rise', trainFor({ phase: 'reverse', weeksIn: 6, signals: tired }).autoAdd === false);
check('build and hold: normal progress when recovered', ['build', 'hold'].every(p => trainFor({ phase: p, signals: fine }).autoAdd));
check('build but tired: no set added by the app', trainFor({ phase: 'build', signals: tired }).autoAdd === false);
check('unknown phase: training is left as it was', JSON.stringify(trainFor({ phase: null, signals: tired })) === JSON.stringify({ phase: null, autoAdd: true, offerTrim: false, signs: [], line: '' }));
check('no data is never a sign of tiredness', tiredSigns({}).length === 0 && tiredSigns({ wellbeing: { days: 1, sleepH: 4, rough: 1 }, strength: { change: null } }).length === 0);
check('no phase line uses a banned word', ['cut', 'break', 'reverse', 'hold', 'build'].every(p => [fine, tired].every(s => !/accurate|validated|diagnose|treat|cure|unlock|elevate|revolution|game-changer/i.test(trainFor({ phase: p, weeksIn: 5, signals: s }).line))));
console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
