// Visualisation stays separate from measurement (anatomy brief, 15 Dec 2026): no module that counts reps, judges form,
// applies rehab rules or writes plans may import the skeleton drawing code, directly or through another module, and the
// skeleton code never writes the frames it is given. Pure static check of the import graph plus a runtime check.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { solvePose, measureProportions, scaleFromBody } from '../js/skeleton3d.js';
import { sampleSquat3d } from '../js/move-preview.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), JS = join(ROOT, 'js');
let n = 0, fails = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, extra); } };

// Static imports only (a lazy import() from a screen is how the UI reaches the viewer; measuring code has none).
const importsOf = file => {
  const src = readFileSync(file, 'utf8'), out = [];
  for (const m of src.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]/gm)) out.push(normalize(join(dirname(file), m[1])));
  for (const m of src.matchAll(/^\s*import\s+['"](\.[^'"]+)['"]/gm)) out.push(normalize(join(dirname(file), m[1])));
  return out.filter(existsSync);
};
const closure = start => { const seen = new Set(), stack = [start]; while (stack.length) { const f = stack.pop(); if (seen.has(f)) continue; seen.add(f); stack.push(...importsOf(f)); } seen.delete(start); return seen; };

const VISUAL = ['skeleton3d.js', 'anatomy-rig.js', 'move-ui.js', 'move-preview.js', 'muscles3d.js', 'anatomy-viewer.js', 'anatomy-viewer-ui.js', 'organs3d.js', 'replay-pose.js', 'live-skeleton.js', 'live-skeleton-gl.js', 'live-skeleton-ui.js' /* 26 Dec 2026: the live skeleton over the camera */] /* 18 Dec 2026 (merge): replay-pose.js from integrate and organs3d.js both visual. 17 Dec 2026: shared viewer added; organs3d.js (organ colours and loader, drawing only) added with the organ layer */.map(f => join(JS, f));
// Measuring and deciding modules: the rep engine and form rules, scoring, the body scan, rehab rules and measurements,
// progression and plan writers, Performance Lab rules.
const MEASURE = readdirSync(JS).filter(f => /^(exercises|formscore|bodymap|progression|worklog|angles|pose|reprange|squatdepth|kneecave|rom|limb|rehab[\w-]*|perflab-rules|plan[\w-]*|move-contract|deep-pair|gait|sportdepth)\.js$/.test(f)).map(f => join(JS, f));
check('found the measuring modules to check', MEASURE.length >= 15, MEASURE.length);
for (const f of MEASURE) {
  const bad = [...closure(f)].filter(x => VISUAL.includes(x));
  check(`${f.slice(JS.length + 1)} never imports the skeleton drawing code`, !bad.length, bad.map(x => x.slice(JS.length + 1)).join(', '));
}
// The skeleton module imports only drawing code and the shared contract's constants (read-only; the contract itself is
// checked above never to import drawing code), so it can only draw what it is given.
const own = [...closure(join(JS, 'skeleton3d.js'))].filter(x => !VISUAL.includes(x) && x !== join(JS, 'move-contract.js'));
check('skeleton3d.js imports only drawing code and the shared contract', !own.length, own.join(', '));

// The live skeleton (26 Dec 2026) may use drawing code only, and only the camera screen may load it.
for (const f of ['live-skeleton-native.js', 'live-skeleton-replay.js', 'live-skeleton.js', 'live-skeleton-gl.js', 'live-skeleton-ui.js', 'live-skeleton-flags.js']) {
  const out = [...closure(join(JS, f))].filter(x => !VISUAL.includes(x) && x !== join(JS, 'move-contract.js'));
  check(`${f} imports only drawing code and the shared contract`, !out.length, out.join(', '));
}
const users = readdirSync(JS).filter(f => f.endsWith('.js') && !/^live-skeleton/.test(f) && /live-skeleton(-gl|-ui|-replay)?\.js/.test(readFileSync(join(JS, f), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\/ .*$/gm, '')));
// 30 Dec 2026 (QK: "Skeleton should be added everywhere, live or uploaded"): the uploaded clip's player may load it too. It is a
// drawing file like the others: it may import only drawing code, and only the camera screen may open it.
// 31 Dec 2026: and the standing part of One Scan, which is a camera screen of its own. It loads it when the camera opens.
check('only the camera screens and the uploaded clip load the live skeleton', users.join() === 'app.js,onescan-ui.js,test-replay.js', users.join());
check('One Scan loads it only when the camera opens', !/^import[^\n]*live-skeleton(-gl|-ui|-replay)?\.js/m.test(readFileSync(join(JS, 'onescan-ui.js'), 'utf8')));
check('the blue body lines import only the colours', [...closure(join(JS, 'bodymesh.js'))].every(x => x === join(JS, 'theme.js')));
for (const f of [...MEASURE, join(JS, 'onescan.js'), join(JS, 'cam-setup.js')]) check(`${f.slice(JS.length + 1)} never imports the blue body lines`, !closure(f).has(join(JS, 'bodymesh.js')));
const clip = [...closure(join(JS, 'test-replay.js'))].filter(x => !VISUAL.includes(x) && x !== join(JS, 'move-contract.js'));
check('the uploaded clip imports only drawing code and the shared contract', !clip.length, clip.join(', '));
const openers = readdirSync(JS).filter(f => f.endsWith('.js') && /['"]\.\/test-replay\.js['"]/.test(readFileSync(join(JS, f), 'utf8')));
check('only the camera screen opens the uploaded clip', openers.join() === 'app.js', openers.join());
for (const f of MEASURE) check(`${f.slice(JS.length + 1)} never imports the uploaded clip's player`, !closure(f).has(join(JS, 'test-replay.js')));
check('and it is loaded when a set opens, never with the app', !/^import[^\n]*live-skeleton(-gl|-ui|-replay)?\.js/m.test(readFileSync(join(JS, 'app.js'), 'utf8')) && /import\('\.\/live-skeleton-ui\.js'\)/.test(readFileSync(join(JS, 'app.js'), 'utf8')));

// Runtime: solving, measuring proportions and scaling never change the frames or the scan.
const manifest = JSON.parse(readFileSync(join(ROOT, 'models/skeleton/manifest.json'), 'utf8'));
const frames = sampleSquat3d({ thigh: 0.5, shin: 0.4 }), snap = JSON.stringify(frames);
const prop = measureProportions(manifest, frames); let prev = null;
for (const f of frames) prev = solvePose(manifest, f, prev, { scale: prop?.scale });
check('frames unchanged after drawing every one', JSON.stringify(frames) === snap);
const scan = { ok: true, femurTorso: 1.1, tibiaFemur: 0.8, armTorso: 1.2 }, s0 = JSON.stringify(scan); scaleFromBody(manifest, scan);
check('scan unchanged after drawing from it', JSON.stringify(scan) === s0);

if (fails) { console.log(`anatomy-isolation: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`anatomy-isolation: ${n} checks passed`);
