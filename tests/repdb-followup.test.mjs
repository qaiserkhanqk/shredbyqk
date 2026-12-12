// RepDB follow-up (2026-12-12): 27 common exercises added, rower MET, air bike label, muscle corrections.
// Run: node tests/repdb-followup.test.mjs
import fs from 'node:fs';
import { LIBRARY, LIB, MUSCLES, MUSCLE_FIX } from '../js/library.js';
import { EXTRA } from '../js/library-extra.js';
import { MORE } from '../js/library-more.js';
import * as C from '../js/cardio.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const root = new URL('..', import.meta.url).pathname;

const NEW = ['hollowHold', 'reverseCrunch', 'flutterKicks', 'deadBugHold', 'bearCrawl', 'vUp',
  'fireHydrant', 'gluteKickback', 'gluteBridgeHold', 'sideLyingAdduction', 'hipSwitch9090', 'deepSquatHold',
  'tandemStance', 'heelToeWalk', 'stepUpBalance', 'supportedLegStand',
  'threadNeedle', 'pigeonStretch', 'downwardDog', 'doorwayChestStretch', 'sphinx', 'lizardStretch', 'legSwingFront', 'legSwingSide',
  'jumpingJacks', 'heelFlicks', 'plyoLunge'];
const miss = NEW.filter(id => !LIB[id]);
check('all 27 new exercises are in the library', NEW.length === 27 && !miss.length, miss.join(', '));
{ const { EX_IMG, IMG_DIR } = await import('../js/library-img.js'), fs = await import('node:fs');
  const noPic = NEW.filter(id => !(EX_IMG[id]?.length >= 1 && EX_IMG[id].every(f => fs.existsSync(root + IMG_DIR + f + '.webp'))));
  check('all 27 have their pictures in the app (QK go-ahead, 2026-12-12)', !noPic.length, noPic.join(', ')); }
const xs = NEW.map(id => LIB[id]).filter(Boolean);
const bad = f => xs.filter(x => !f(x)).map(x => x.id).join(', ');
check('each has a guide of a useful length', !bad(x => typeof x.guide === 'string' && x.guide.length >= 60 && x.guide.length <= 260), bad(x => typeof x.guide === 'string' && x.guide.length >= 60 && x.guide.length <= 260));
check('each has muscles from the app\'s list, main one first', !bad(x => x.muscles?.length && x.muscles.every(m => MUSCLES.includes(m))), bad(x => x.muscles?.length && x.muscles.every(m => MUSCLES.includes(m))));
check('each has equipment and a level', !bad(x => x.equipment && ['beginner', 'intermediate', 'advanced'].includes(x.level)), bad(x => x.equipment && ['beginner', 'intermediate', 'advanced'].includes(x.level)));
check('each is voice-guided with a way to run it (hold, reps or tempo)', !bad(x => x.pattern === null && (!x.coach || (x.coach === 'hold' ? x.hold > 0 : x.reps > 0))));
check('none is marked rehab (no rehab-programme wording added here)', !xs.some(x => x.rehab));
const noFile = LIBRARY.flatMap(x => x.img || []).filter(f => !fs.existsSync(root + f));
check('every picture path that is set points to a file in the repo', !noFile.length, noFile.slice(0, 5).join(', '));
check('a new exercise with a picture has 1–2 of them', xs.every(x => !x.img || (x.img.length >= 1 && x.img.length <= 2)));

const ids = LIBRARY.map(x => x.id), dup = ids.filter((id, i) => ids.indexOf(id) !== i);
check('no duplicate ids in the whole library', !dup.length, dup.join(', '));
const src = fs.readFileSync(root + 'js/library.js', 'utf8');
const own = [...src.matchAll(/^\s*X\('([^']+)'/gm)].map(m => m[1]);
const other = new Set([...EXTRA, ...MORE].map(r => r[0]));
const clash = own.filter(id => other.has(id)), ownDup = own.filter((id, i) => own.indexOf(id) !== i);
check('library.js ids are unique and never reused in library-extra.js or library-more.js', !clash.length && !ownDup.length, [...clash, ...ownDup].join(', '));
const names = LIBRARY.map(x => x.name.toLowerCase());
check('no new exercise repeats an existing name', xs.every(x => names.filter(n => n === x.name.toLowerCase()).length === 1));

const guides = xs.map(x => x.guide);
check('wording: no banned words, medical claims or promises', !guides.some(t => /unlock|elevate|revolutionis|game.?changer|holistic|guarantee|accurate|validated|diagnos|\bcures?\b|\btreats?\b|\bprevents?\b|\bheals?\b|in \d+ (days|weeks)/i.test(t)));
check('wording: British spelling', !guides.some(t => /\b(center|color|favorite|stabiliz|centimeters?|meters?)\b/i.test(t)));

// Cardio MET values (2024 Adult Compendium of Physical Activities, pacompendium.com/conditioning-exercise).
const rower = C.byId('rower'), air = C.byId('airbike');
check('rower uses the Compendium steady value: 5.0, code 02071', rower.met === 5.0 && rower.code === '02071' && !rower.estimate);
check('80 kg, 30 min steady rowing ≈ 200 kcal (5.0 × 80 × 0.5)', C.kcal('rower', 30, 80) === 200, String(C.kcal('rower', 30, 80)));
check('air bike has no Compendium code, so it is labelled an estimate in the data', air.estimate === true && !air.code && /estimate/i.test(air.note || ''));
const cardioSrc = fs.readFileSync(root + 'js/cardio.js', 'utf8');
check('the source comment cites the 2024 Compendium and code 02071', /2024 Adult Compendium/.test(cardioSrc) && /02071/.test(cardioSrc) && /02119/.test(cardioSrc));
const app = fs.readFileSync(root + 'js/app.js', 'utf8');
check('the machine picker shows the estimate note', /CARDIO\.byId\(c\.m\)\.estimate \?[^\n]*CARDIO\.byId\(c\.m\)\.note/.test(app));
check('only machines without a source carry the estimate label', C.MACHINES.filter(m => m.estimate).map(m => m.id).join() === 'airbike');

// Muscle corrections.
const fixed = Object.keys(MUSCLE_FIX);
check('corrected rows exist and no longer list calves or forearms', fixed.length >= 20 && fixed.every(id => LIB[id] && !LIB[id].muscles.includes('Calves') && !LIB[id].muscles.includes('Forearms')), fixed.filter(id => !LIB[id]).join(', '));
const raw = Object.fromEntries([...EXTRA, ...MORE].map(r => [r[0], r[2]]));
check('the main muscle (weekly sets) is unchanged by the corrections', fixed.every(id => raw[id]?.[0] === LIB[id].muscles[0]));
check('barbell hack squat: quads, glutes, hamstrings', LIB.xBarbellHackSquatBarBehindLegs.muscles.join() === 'Quads,Glutes,Hamstrings');
const left = LIBRARY.filter(x => (x.pattern === 'squat' || x.pattern === 'lunge') && x.muscles[0] === 'Quads' && (x.muscles.includes('Calves') || x.muscles.includes('Forearms')));
check('no camera squat or lunge still lists calves or forearms as a helper', !left.length, left.map(x => x.id).join(', '));

if (fails) { console.log(`\n${fails} failing`); process.exit(1); }
console.log('\nall passed');
