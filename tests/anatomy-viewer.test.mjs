// Shared anatomy viewer, pure part (js/anatomy-viewer.js). 17 Dec 2026, Connected coaching brief §6.
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/anatomy-viewer.test.mjs
import { readFileSync } from 'node:fs';
import * as AV from '../js/anatomy-viewer.js';
import { MUSCLE_PARTS, MUSCLE_GROUPS } from '../js/muscles3d.js';
import { dayWins } from '../js/wins.js';
import { moveFlag, setMoveFlag } from '../js/move-contract.js';
import { monthStory } from '../js/winstory.js';

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

// Structure index: every bundled muscle on both sides, every bone segment, nothing invented.
const list = AV.structures(), muscles = list.filter(s => s.layer === 'muscle'), bones = list.filter(s => s.layer === 'bone');
const manifest = JSON.parse(readFileSync(new URL('../models/skeleton/manifest.json', import.meta.url)));
check('every bundled muscle is selectable on both sides', muscles.length === Object.keys(MUSCLE_PARTS).length * 2, muscles.length);
check('every bone segment in the model is selectable', bones.length === manifest.segments.length && manifest.segments.every(s => bones.some(b => b.id === s.name)), bones.map(b => b.id));
check('every structure is labelled reference anatomy', list.every(s => s.kind === 'reference'));
check('ids are unique', new Set(list.map(s => s.id)).size === list.length);

// Laterality: left and right are separate parts with the side in the name.
const gL = list.find(s => s.id === 'gluteus maximus|L'), gR = list.find(s => s.id === 'gluteus maximus|R');
check('left and right gluteus maximus are separate', gL && gR && gL.side === 'L' && gR.side === 'R');
check('the side is in the name', /^Left /.test(gL.name) && /^Right /.test(gR.name), [gL.name, gR.name]);
check('left femur is the left side', list.find(s => s.id === 'femurL').side === 'L' && /Left/.test(list.find(s => s.id === 'femurL').name));
check('midline bones have no side', list.find(s => s.id === 'pelvis').side === null);

// Search: everyday words, deep muscles that are missing, joints.
const glutes = AV.search('glutes', list);
check('"glutes" finds both sides of both glute muscles', ['gluteus maximus|L', 'gluteus maximus|R', 'gluteus medius|L', 'gluteus medius|R'].every(id => glutes.found.some(s => s.id === id)), glutes.found.map(s => s.id));
// 17 Dec 2026: vastus intermedius is now in the bundled file; the missing-muscle case moves to latissimus dorsi.
const vi = AV.search('vastus intermedius', list);
check('vastus intermedius is now found on both sides', ['vastus intermedius|L', 'vastus intermedius|R'].every(id => vi.found.some(s => s.id === id)) && !vi.missing.length, vi);
const lat = AV.search('latissimus dorsi', list);
check('a muscle not in the model is reported missing, not silently empty', lat.missing.includes('latissimus dorsi') && !lat.found.length, lat);
check('everyday words reach the added muscles', ['hip flexor', 'groin', 'shin', 'rotator cuff', 'thumb'].every(q => AV.search(q, list).found.length));
check('every added muscle has a plain "what it does" line', list.filter(s => s.layer === 'muscle').every(s => AV.infoFor(s.id).does));
const knee = AV.search('knee', list);
check('"knee" finds the thigh and shin bones', ['femurL', 'femurR', 'shankL', 'shankR'].every(id => knee.found.some(s => s.id === id)));
check('empty search returns nothing', AV.search('  ', list).found.length === 0);
check('nonsense search returns nothing', AV.search('zzqx', list).found.length === 0 && AV.search('zzqx', list).missing.length === 0);

// Opening from a feature.
const sq = AV.openFor({ feature: 'gym', muscles: ['Quads', 'Glutes'], exercise: 'Squat' });
check('gym: opens on the main target, left side', sq.select === 'rectus femoris|L', sq.select);
check('gym: the main group is the target, both sides', sq.targets.main.length === MUSCLE_GROUPS.Quads.length * 2 && sq.targets.main.includes('vastus medialis|R'));
check('gym: the second group is secondary', sq.targets.also.includes('gluteus maximus|L'));
check('gym: says it is from the library, not measured', /exercise library/.test(sq.note) && /Not measured/.test(sq.note));
const row = AV.openFor({ feature: 'gym', muscles: ['Back'] });
check('gym: a group with a muscle missing from the model says so', row.missing.includes('latissimus dorsi'), row.missing);
const none = AV.openFor({ feature: 'gym', muscles: ['Full body'] });
check('gym: an unknown group opens the whole body with nothing selected', none.select === null && none.targets === null);
const rk = AV.openFor({ feature: 'rehab', joint: 'knee', side: 'R' });
check('rehab: right knee isolates the right thigh and shin', JSON.stringify(rk.isolate) === '["femurR","shankR"]' && rk.layer === 'bones', rk);
check('rehab: says it is not a scan of your joint', /not a scan of your joint/.test(rk.note));
check('rehab: every joint view uses real segments', Object.values(AV.JOINT_BONES).every(J => ['L', 'R'].every(s => J.bones(s).every(b => manifest.segments.some(x => x.name === b)))));
check('rehab: every joint view looks at a real joint or segment', Object.values(AV.JOINT_BONES).every(J => ['L', 'R'].every(s => { const f = J.focus(s); return f.startsWith('W:') ? manifest.segments.some(x => x.name === f.slice(2)) : !!manifest.joints[f]; })));
check('rehab: every rehab area maps to a joint view', Object.values(AV.AREA_JOINT).every(j => AV.JOINT_BONES[j]));

// The app's own copy of the area list stays in step with AREA_JOINT (app.js keeps it inline so start-up imports nothing).
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const inline = JSON.parse(app.match(/const ANAT_AREAS = new Set\((\[[^\]]+\])\)/)[1].replace(/'/g, '"'));
check('app.js area list matches AREA_JOINT', inline.sort().join() === Object.keys(AV.AREA_JOINT).sort().join(), inline);
const groups = JSON.parse(app.match(/const ANAT_GROUPS = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
check('app.js group list matches MUSCLE_GROUPS', groups.sort().join() === Object.keys(MUSCLE_GROUPS).sort().join(), groups);

// Facts panel: group-level, no origins, insertions or nerve supply, flagged for review.
const S = { sessions: [{ ex: 'squat', at: Date.parse('2026-12-10T10:00:00+04:00') }, { ex: 'squat', at: Date.parse('2026-12-12T10:00:00+04:00') }, { ex: 'squat', at: Date.parse('2026-12-12T10:05:00+04:00'), demo: true }, { ex: 'curl', at: Date.parse('2026-12-12T10:00:00+04:00') }] };
const lib = { squat: { muscles: ['Quads', 'Glutes'] }, curl: { muscles: ['Biceps'] } };
const now = Date.parse('2026-12-17T21:00:00+04:00');
check('progress counts logged sets whose main muscle is the group, not demo sets', AV.groupProgress(S, lib, 'Quads', now).sets === 2, AV.groupProgress(S, lib, 'Quads', now));
check('progress ignores sets older than 28 days', AV.groupProgress({ sessions: [{ ex: 'squat', at: now - 29 * 864e5 }] }, lib, 'Quads', now).sets === 0);
// 22 Dec 2026: infoFor takes no clock and counts "the last 28 days" from the real one, so the fixed December 2026 sets
// above would have dropped out in January 2027. The same four sets, dated two days before the real clock.
const Sreal = { sessions: S.sessions.map(s => ({ ...s, at: Date.now() - 2 * 864e5 })) };
const info = AV.infoFor('vastus lateralis|L', { S: Sreal, lib });
check('info: what it does comes from the group', /Straightens the knee/.test(info.does));
check('info: marked pending physiotherapist review', info.review === 'pending review');
check('info: progress is the group total and says so', /^2 logged sets for Quads .*whole group/.test(info.progress), info.progress);
check('info: no origin, insertion or innervation fields', !['origin', 'insertion', 'innervation', 'nerve'].some(k => k in info));
check('info: a bone gets a plain line and no exercise list', AV.infoFor('femurL').does && AV.infoFor('femurL').todo.length === 0);
check('info: an unknown id gives null', AV.infoFor('nope') === null);
const words = JSON.stringify([AV.GROUP_FACTS, AV.BONE_NAMES, AV.KINDS, AV.REVIEW, sq.note, rk.note, info]);
check('no banned words in viewer text', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*)\b/i.test(words), words.match(/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*)\b/i));

// Tap picking.
const centres = [{ id: 'a', x: 100, y: 100, depth: 3 }, { id: 'b', x: 102, y: 101, depth: 2 }, { id: 'c', x: 300, y: 300, depth: 1 }];
check('pick: the nearer of two overlapping parts wins', AV.pick(centres, 101, 100) === 'b');
check('pick: nothing within reach gives null', AV.pick(centres, 200, 200) === null);
check('pick: the closest on screen wins when clearly closer', AV.pick(centres, 296, 296) === 'c');
check('centroid of a triangle', JSON.stringify(AV.centroid(new Float32Array([0, 0, 0, 3, 0, 0, 0, 3, 0]))) === '[1,1,0]');
check('centroid of nothing is null', AV.centroid(new Float32Array(0)) === null);
const long = new Float32Array(Array.from({ length: 300 }, (_, i) => (i % 3 === 1 ? Math.floor(i / 3) : 0))); // 100 points up a line
const sm = AV.samples(long, 10);
check('samples spread along the whole part', sm.length === 10 && sm[0][1] === 0 && sm[9][1] >= 89, sm.map(p => p[1]));
check('samples of nothing is empty', AV.samples(new Float32Array(0)).length === 0);
check('applyMat translates', JSON.stringify(AV.applyMat([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 6, 7, 1], [1, 2, 3])) === '[6,8,10]');

// Coverage table.
const cov = AV.coverage();
check('coverage: every bundled muscle is selectable on both sides under CC BY 4.0', cov.rows.filter(r => !r.missing).every(r => r.selectable && r.bothSides && r.licence === 'CC BY 4.0'));
// 17 Dec 2026: the six deep muscles the brief names are now in the bundled file, so they must be selectable on both sides.
check('coverage: the deep muscles the brief names are selectable on both sides', AV.BRIEF_DEEP.every(m => cov.rows.some(r => r.muscle === m && !r.missing && r.selectable && r.bothSides)), AV.BRIEF_DEEP.filter(m => !cov.rows.some(r => r.muscle === m && r.selectable)));
check('coverage: latissimus dorsi and rectus abdominis still listed missing', ['latissimus dorsi', 'rectus abdominis'].every(m => cov.rows.some(r => r.muscle === m && r.missing && !r.selectable)));
check('coverage: full anatomy is not claimed', cov.complete === false);
check('coverage: no unlicensed rows are selectable', cov.rows.every(r => r.selectable ? r.licence : true));

// Same evidence, same results, viewer on or off: opening and using the viewer changes nothing the coach counts.
const mem = (() => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); } }; })();
const ev = { profile: { startedAt: Date.parse('2026-11-01T09:00:00+04:00') }, sessions: [{ ex: 'squat', at: Date.parse('2026-12-17T10:00:00+04:00'), kg: 60, reps: 8 }],
  food: { log: [], steps: {} }, goals: { habits: { 'walk-after-dinner': { id: 'walk-after-dinner', kind: 'walk', after: 'Dinner', perWeek: 3, since: '2026-12-01' } } },
  acts: { log: [{ id: 'w1', start: Date.parse('2026-12-17T20:30:00+04:00'), mins: 25 }] } };
const opts = { now, tz: 'Asia/Dubai', uid: 'u1' };
const before = JSON.stringify(ev), w0 = JSON.stringify(dayWins(ev, opts)), m0 = JSON.stringify(monthStory(ev, '2026-12', { now, tz: 'Asia/Dubai', uid: 'u1' }));
setMoveFlag('anatomyViewer', false, mem); const off = moveFlag('anatomyViewer', mem);
setMoveFlag('anatomyViewer', true, mem); const onF = moveFlag('anatomyViewer', mem);
AV.openFor({ feature: 'gym', muscles: ['Quads'] }); AV.infoFor('rectus femoris|L', { S: ev, lib }); AV.search('quads'); AV.coverage();
check('the switch really changed', off === false && onF === true);
check('day wins identical with the viewer used', JSON.stringify(dayWins(ev, opts)) === w0);
check('month story identical with the viewer used', JSON.stringify(monthStory(ev, '2026-12', { now, tz: 'Asia/Dubai', uid: 'u1' })) === m0);
check('the viewer never writes to the person\'s data', JSON.stringify(ev) === before);

console.log(`anatomy-viewer: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
