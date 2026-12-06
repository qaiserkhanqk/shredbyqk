import * as Sg from '../js/signature.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const build = (movement, rows) => rows.reduce((s, v, i) => Sg.record(s, movement, v, { at: 1e12 + i * 864e5 }), null);
// Two runners, both steady, with different styles
const A = build('run', [166, 167, 165, 166, 167].map(c => ({ cadence: c, kneeContact: 18 }))), B = build('run', [182, 181, 183, 182, 182].map(c => ({ cadence: c, kneeContact: 12 })));
const cA = Sg.compare(A, 'run').find(m => m.id === 'cadence'), cB = Sg.compare(B, 'run').find(m => m.id === 'cadence');
check('two runners with different step rates are both "no real change": each is judged against their own normal', cA.verdict === 'same' && cB.verdict === 'same' && cA.baseline === 166 && cB.baseline === 182, JSON.stringify([cA, cB]));
check('…and the text gives their normal and the range that counts as noise', /Your normal is 166/.test(cA.text) && /±/.test(cA.text));
// Under 3 earlier recordings: still learning
const young = build('run', [{ cadence: 170 }, { cadence: 171 }]);
check('with too few recordings the app says it is still learning, and judges nothing', Sg.compare(young, 'run')[0].learning && /2 more recordings|more recording/.test(Sg.compare(young, 'run')[0].text));
// A real change
const drop = build('run', [...[176, 175, 177, 176].map(c => ({ cadence: c })), { cadence: 165 }]), d = Sg.compare(drop, 'run')[0];
check('a drop of 11 steps a minute is beyond the noise and flagged as worth a look', d.real && d.verdict === 'watch' && d.direction === 'down' && /Worth a look/.test(d.text), JSON.stringify(d));
const tiny = build('run', [...[176, 175, 177, 176].map(c => ({ cadence: c })), { cadence: 173 }]);
check('a drop of 3 is inside the noise and not flagged', !Sg.compare(tiny, 'run')[0].real);
// The camera floor
const flat = build('bowl', [...[150, 150, 150, 150].map(k => ({ kneeRelease: k })), { kneeRelease: 154 }]);
check('identical earlier values do not make the noise zero: the camera\'s own ±5° floor holds', Sg.baseline(flat, 'bowl', 'kneeRelease').noise === 5 && !Sg.compare(flat, 'bowl')[0].real, JSON.stringify(Sg.baseline(flat, 'bowl', 'kneeRelease')));
check('front-on angles get a wider floor than side-on ones', Sg.CAMERA_FLOOR.angleFront > Sg.CAMERA_FLOOR.angleSide);
// Better / worse where a direction is better
const jump = build('jump', [...[31, 32, 31.5, 32].map(h => ({ height: h })), { height: 39 }]);
check('a jump 7 cm above their normal is a real improvement', Sg.compare(jump, 'jump')[0].verdict === 'better');
const side = build('bowl', [...[38, 39, 37, 38].map(t => ({ trunkSide: t })), { trunkSide: 64 }]);
check('more side bend at release than their normal is flagged as worse', Sg.compare(side, 'bowl').find(m => m.id === 'trunkSide').verdict === 'worse');
// Style metrics are not called better or worse
const style = build('bowl', [...[150, 151, 149, 150].map(k => ({ kneeFFC: k })), { kneeFFC: 170 }]);
check('a style measure that changes is reported as changed, not as good or bad', ['changed', 'watch'].includes(Sg.compare(style, 'bowl')[0].verdict) && !/improvement/.test(Sg.compare(style, 'bowl')[0].text));
// Trends
const creeping = build('run', [170, 171, 170, 169, 170, 171, 160, 159, 170].map(c => ({ cadence: c })));
check('the same change in 2 of the last 3 recordings is a trend', Sg.trends(creeping, 'run').some(t => t.id === 'cadence' && t.direction === 'down'));
check('one odd recording is not a trend', Sg.trends(build('run', [170, 171, 170, 169, 170, 171, 170, 159, 170].map(c => ({ cadence: c }))), 'run').length === 0);
check('missing or non-numeric values are ignored', Sg.record(null, 'run', { cadence: NaN, x: 'a' }) && !Sg.record(null, 'run', { cadence: NaN }).run);
check('recording advice puts frame rate and a still camera before resolution; error is stated per measure', /Frame rate first/.test(Sg.RECORD_WELL[0]) && /±5°/.test(Sg.confidence('angleSide')) && /rough guide/.test(Sg.confidence('angleFront')));
console.log(fails ? `${fails} FAILED` : 'signature: all pass'); if (fails) process.exit(1);
