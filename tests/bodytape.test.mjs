// Tape-measured proportions on the Biomechanics Scan, and the scan's proportions drawing the 3D skeleton (15 Dec 2026).
import { readFileSync } from 'node:fs';
import { TAPE, checkTape, withTape, cameraBody, tapeVsCamera, personalFor, explainBodyMap, fitLines } from '../js/bodymap.js';
import { scaleFromBody, PROPORTION_LIMITS } from '../js/skeleton3d.js';
import { MOVEMENT_FLAGS } from '../js/move-contract.js';

let n = 0, fails = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, extra); } };
const manifest = JSON.parse(readFileSync(new URL('../models/skeleton/manifest.json', import.meta.url)));
// A made-up (synthetic) camera scan with typical proportions.
const scan = { ok: true, v: 2, at: 1, femurTorso: 0.85, tibiaFemur: 0.95, armTorso: 1.15, kneeMin: 70, leanAtDepth: 40, shinAtDepth: 23, kneeStraight: 180, hipStraight: 180, elbowStraight: 178, line: 178, hingeMin: 60 };

// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
check('switch ships on', MOVEMENT_FLAGS.bodyTape === true);
check('five landmarks, each with how-to-measure words', Object.keys(TAPE).length === 5 && Object.values(TAPE).every(f => f.how.length > 20));
check('thigh and torso are required', !checkTape({ thigh: 48 }).ok && checkTape({ thigh: 48, torso: 50 }).ok);
check('typos are caught (cm range)', !checkTape({ thigh: 480, torso: 50 }).ok && /Thigh: 30–70 cm/.test(checkTape({ thigh: 480, torso: 50 }).issues[0]));
check('one arm length alone is refused', !checkTape({ thigh: 48, torso: 50, upperArm: 30 }).ok);
check('blank optional fields are fine (form gives empty strings)', checkTape({ thigh: '48', torso: '50', shin: '', upperArm: '', forearm: '' }).ok);

// Long femur by tape: 52 cm thigh, 47 cm torso, 40 cm shin.
const tape = { thigh: 52, torso: 47, shin: 40, upperArm: 31, forearm: 26 };
const b = withTape(scan, tape);
check('tape sets thigh : torso', b.femurTorso === 1.11, b.femurTorso);
check('tape sets shin : thigh and arm : torso', b.tibiaFemur === 0.77 && b.armTorso === 1.21, JSON.stringify([b.tibiaFemur, b.armTorso]));
check('camera ratios kept beside the tape', b.camera.femurTorso === 0.85 && b.ratioSource === 'tape');
check('ranges of motion are untouched', b.kneeMin === 70 && b.leanAtDepth === 40 && b.hingeMin === 60);
check('re-applying a tape starts from the camera values (no drift)', JSON.stringify(withTape(b, tape)) === JSON.stringify(b));
check('removing the tape gives the camera scan back', cameraBody(b).femurTorso === 0.85 && cameraBody(b).ratioSource === undefined);
check('invalid tape leaves the scan as the camera measured it', withTape(scan, { thigh: 5 }).femurTorso === 0.85);
check('tape vs camera disagreement over 15% is named', tapeVsCamera(b).some(s => /thigh : torso: tape 1.11, camera 0.85/.test(s)), JSON.stringify(tapeVsCamera(b)));

// Judging follows the tape: more squat and lunge lean allowed for the long femur.
const pCam = personalFor('squat', scan), pTape = personalFor('squat', b);
check('long femur by tape → more squat lean allowed', pTape.sqLean > pCam.sqLean, `${pTape.sqLean} vs ${pCam.sqLean}`);
check('lunge lean follows too', personalFor('lunge', b).luLean > personalFor('lunge', scan).luLean);
check('setup sheet says so in words', fitLines('squat', b).some(l => /Forward lean allowed/.test(l)));
check('results say the tape set the proportions', explainBodyMap(b).some(f => /tape measurements/.test(f.detail)));
check('camera-only results invite a tape for more exactness', explainBodyMap(scan).some(f => /tape measure is more exact/.test(f.detail)));
check('long thighs card suggests a wider stance (Demers 2018)', explainBodyMap(b)[0].detail.includes('wider stance'));

// The 3D skeleton draws the scan's proportions (display only).
const sCam = scaleFromBody(manifest, scan), sTape = scaleFromBody(manifest, b);
check('scan → display scales', sCam && sTape && sTape.source === 'tape' && sCam.source === 'scan');
check('long femur by tape → longer drawn thigh than the camera scan', sTape.scale.thigh > sCam.scale.thigh + 0.05, JSON.stringify([sTape.scale, sCam.scale]));
check('short shin by tape → shorter drawn shin', sTape.scale.shin < sCam.scale.shin);
check('scales stay inside the display clamp', [sCam, sTape].every(x => Object.values(x.scale).every(v => v >= PROPORTION_LIMITS.min && v <= PROPORTION_LIMITS.max)));
check('no scan → no scales (reference model)', scaleFromBody(manifest, null) === null);
const before = JSON.stringify(b); scaleFromBody(manifest, b);
check('drawing never changes the scan (display stays separate from judging)', JSON.stringify(b) === before);

if (fails) { console.log(`bodytape: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`bodytape: ${n} checks passed`);
