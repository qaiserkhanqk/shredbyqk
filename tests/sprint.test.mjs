// Sprint form check on synthetic landmark data with known values (js/sprint.js).
import { analyseSprint, simulateSprinter, precision, FILMING } from '../js/sprint.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const film = (fps, o = {}, secs = 1.2) => Array.from({ length: Math.round(fps * secs) }, (_, i) => ({ t: i * 1000 / fps, px: simulateSprinter(i / fps, o) }));
const BANNED = /unlock|elevate|game-changer|prevents? injur|guarantee|cures?\b|diagnos|accurate|validated/i;

// Known values: contact 110 ms, flight 120 ms, step 420 px (leg 240 px), lean 8°, thigh peak 70°, fold 120°, foot 0.2 leg ahead.
const hi = analyseSprint(film(240), { phase: 'maxv', heightM: 1.8 });
check('240 fps: a result', hi.ok, hi.reason);
check('240 fps: contact time within ±1 frame of 110 ms', Math.abs(hi.metrics.contactMs - 110) <= 5, String(hi.metrics.contactMs));
check('240 fps: flight time within ±10 ms of 120 ms', Math.abs(hi.metrics.flightMs - 120) <= 10, String(hi.metrics.flightMs));
check('step rate about 1 / 0.23 s = 4.35 a second', Math.abs(hi.metrics.stepRate - 4.35) < 0.15, String(hi.metrics.stepRate));
check('step length about 420 / 240 = 1.75 leg lengths', Math.abs(hi.metrics.stepLenLeg - 1.75) < 0.25, String(hi.metrics.stepLenLeg));
check('trunk lean about 8°', Math.abs(hi.metrics.trunkLate - 8) <= 2, String(hi.metrics.trunkLate));
check('knee fold in swing about 120°', Math.abs(hi.metrics.heelFold - 120) <= 8, String(hi.metrics.heelFold));
check('foot lands about 0.2 leg lengths ahead', Math.abs(hi.metrics.footAhead - 0.2) < 0.08, String(hi.metrics.footAhead));
check('good mechanics: nothing stands out', hi.findings.length === 1 && hi.findings[0].ok);
check('precision at 240 fps: fair guide', hi.precision.contactOk && /fair guide/.test(hi.precision.text));

const lo = analyseSprint(film(30), { phase: 'maxv', heightM: 1.8 });
check('30 fps: still a result, step rate and length close', lo.ok && Math.abs(lo.metrics.stepRate - 4.35) < 0.4 && Math.abs(lo.metrics.stepLenLeg - 1.75) < 0.3, JSON.stringify(lo.metrics));
check('30 fps: honest wording, timing is a rough guide only', !lo.precision.contactOk && /rough guide/.test(lo.precision.text) && /33 ms/.test(lo.precision.text));
check('30 fps: long-contact finding never judged at low frame rates', !analyseSprint(film(30, { contact: 0.2 }), { phase: 'maxv' }).findings.some(f => f.id === 'longContact'));

const poor = analyseSprint(film(240, { thighPeak: 35, kneeFold: 80, aheadFrac: 0.45, lean: 30, contact: 0.16 }), { phase: 'maxv' });
const ids = poor.findings.map(f => f.id);
check('poor top-speed mechanics → front-side, heel recovery, foot ahead, lean, long contact', ['frontSide', 'heelRecovery', 'footAhead', 'trunkLean', 'longContact'].every(i => ids.includes(i)), ids.join(','));
check('findings say "about" for angles', poor.findings.filter(f => /°/.test(f.why)).every(f => /about/.test(f.why)));
const acc = analyseSprint(film(240, { lean: 12 }), { phase: 'accel' });
check('acceleration filmed upright → "upright too soon"', acc.findings.some(f => f.id === 'accelUpright'));
check('acceleration with a clear lean → no upright finding', !analyseSprint(film(240, { lean: 40 }), { phase: 'accel' }).findings.some(f => f.id === 'accelUpright'));
check('auto phase: big lean reads as acceleration', analyseSprint(film(240, { lean: 40 })).phase === 'accel' && analyseSprint(film(240)).phase === 'maxv');
check('speed in m/s only with a height', hi.metrics.speed > 0 && analyseSprint(film(240), { phase: 'maxv' }).metrics.speed === null);
check('runs right-to-left too', (() => { const fr = film(240).map(f => ({ t: f.t, px: f.px.map(p => ({ ...p, x: 4000 - p.x })) })), r = analyseSprint(fr, { phase: 'maxv' }); return r.ok && Math.abs(r.metrics.footAhead - 0.2) < 0.08 && Math.abs(r.metrics.trunkLate - 8) <= 2; })());
check('too short a clip is refused with advice', !analyseSprint(film(240, {}, 0.03)).ok);
check('unknown frame rate: no timing', precision(0).ms === null);
check('filming tips: side-on, distance, height, zone, slow motion', FILMING.length >= 4 && /side-on/i.test(FILMING[0]) && FILMING.some(t => /8–10 m/.test(t)) && FILMING.some(t => /hip height/.test(t)) && FILMING.some(t => /20–40 m|10 m/.test(t)) && FILMING.some(t => /slow motion/i.test(t)));
check('no banned words in wording', !BANNED.test(JSON.stringify([poor.findings, FILMING, precision(30), precision(240)])));

console.log(fails ? `sprint: ${fails} failing` : 'sprint: all pass'); process.exit(fails ? 1 : 0);
