// Runs the app's camera angles against marker motion capture over the OpenCap lab-validation dataset
// (Uhlrich et al. 2023, doi 10.1371/journal.pcbi.1011462; SimTK project "opencap", file LabValidation_withVideos.zip,
// Apache 2.0; needs a SimTK account and about 20 GB of disk). The data is NOT in this repository.
//   NODE_PATH=... node tools/mocap-bench/opencap.mjs <unzipped LabValidation folder> [--trials squats,STS] [--model heavy]
//     [--cams Cam0,Cam1,Cam2,Cam3,Cam4] [--subjects subject2,subject3] > docs/mocap-bench-opencap.md
// Layout expected (from the authors' code, opencap-core ReproducePaperResults/labValidationVideosToKinematics.py; not
// yet checked against the zip): subjectN/VideoData/Session0/CamK/<trial>/<trial>.avi and the marker IK as a .mot
// somewhere under subjectN/OpenSimData/ in a folder or file name containing "Mocap". Files are FOUND by search, and
// anything not found is listed in the report, never guessed. Cameras: Cam0 −70°, Cam1 −45°, Cam2 0° (facing),
// Cam3 +45°, Cam4 +70°. The app's knee and hip angles are 2D, so they are only meaningful from the side: Cam0/Cam4 are
// the nearest to the app's "side-on" instruction; the facing camera is reported but expected to be poor for bending.
// Landmarks are cached next to the report (mocap-cache/) so a rerun does not redo the pose model.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { compare, readMot } from './compare.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const root = args[0];
if (!root || !fs.existsSync(root)) { console.error('usage: node tools/mocap-bench/opencap.mjs <LabValidation folder> [--trials squats,STS] [--model heavy]'); process.exit(2); }
const trials = opt('trials', 'squats,STS').split(','), model = opt('model', 'heavy'), cams = opt('cams', 'Cam0,Cam1,Cam2,Cam3,Cam4').split(',');
const VIEW = { Cam0: '−70°', Cam1: '−45°', Cam2: '0° (facing)', Cam3: '+45°', Cam4: '+70°' };
const cache = path.resolve(opt('cache', 'mocap-cache')); fs.mkdirSync(cache, { recursive: true });
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

const subjects = (opt('subjects') ? opt('subjects').split(',') : fs.readdirSync(root).filter(d => /^subject\d+$/i.test(d))).sort((a, b) => parseInt(a.slice(7)) - parseInt(b.slice(7)));
const rows = [], missing = [];
for (const sub of subjects) {
  const files = walk(path.join(root, sub));
  const mots = files.filter(f => f.endsWith('.mot') && /mocap/i.test(path.relative(path.join(root, sub), f)) && !/force/i.test(f));
  for (const cam of cams) for (const f of files.filter(f => /\.(avi|mov|mp4)$/i.test(f) && f.split(path.sep).includes(cam))) {
    const trial = path.basename(f).replace(/\.\w+$/, '');
    if (!trials.some(t => new RegExp(`^${t}\\d*$`, 'i').test(trial))) continue;
    const mot = mots.find(m => path.basename(m).replace(/\.mot$/, '').replace(/_.*$/, '') === trial) || mots.find(m => path.basename(m).startsWith(trial));
    if (!mot) { missing.push(`${sub} ${trial}: no marker IK .mot found`); continue; }
    const lm = path.join(cache, `${sub}_${cam}_${trial}_${model}.json`);
    if (!fs.existsSync(lm)) execFileSync('node', [path.join(path.dirname(new URL(import.meta.url).pathname), 'landmarks.cjs'), f, lm, '--model', model], { stdio: ['ignore', 'ignore', 'inherit'] });
    const L = JSON.parse(fs.readFileSync(lm, 'utf8')), M = readMot(fs.readFileSync(mot, 'utf8'));
    for (const side of ['r', 'l']) {
      try { rows.push({ sub, cam, trial, side, ...compare(L, M, side) }); } catch (e) { missing.push(`${sub} ${cam} ${trial} ${side}: ${e.message}`); }
    }
  }
}

// Per camera: pool frames across subjects and trials (weighted by frames), and give each subject's MAE so one person
// can't hide behind the average.
const pool = (rs, key) => { const ok = rs.filter(r => r[key]?.n); const n = ok.reduce((s, r) => s + r[key].n, 0); return n ? { n, mae: ok.reduce((s, r) => s + r[key].mae * r[key].n, 0) / n, bias: ok.reduce((s, r) => s + r[key].bias * r[key].n, 0) / n, subjects: new Set(ok.map(r => r.sub)).size } : null; };
const fmt = e => (e ? `${e.mae.toFixed(1)}° (bias ${e.bias >= 0 ? '+' : ''}${e.bias.toFixed(1)}°, ${e.subjects} people, ${e.n} frames)` : '–');
const peaks = rs => { const v = rs.flatMap(r => r.kneePeaks || []).map(Math.abs); return v.length ? `${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}° (${v.length} reps)` : '–'; };
console.log(`# App camera angles vs marker motion capture (OpenCap lab validation)\n`);
console.log(`Pose model: MediaPipe ${model} (the app's own files). Trials: ${trials.join(', ')}. ${subjects.length} subjects. Only the leg nearer the camera counts in each row's "near" figure.\n`);
console.log('| Camera | Knee bend, error (near leg) | Knee deepest point, mean error | Hip bend, error (near leg) |\n|---|---|---|---|');
for (const cam of cams) {
  // The near leg is the one the tracker saw more clearly in that recording.
  const near = rows.filter(r => r.cam === cam).filter(r => { const o = rows.find(q => q.sub === r.sub && q.cam === r.cam && q.trial === r.trial && q.side !== r.side); return !o || r.framesSeen >= o.framesSeen; });
  console.log(`| ${cam} ${VIEW[cam] || ''} | ${fmt(pool(near, 'knee'))} | ${peaks(near)} | ${fmt(pool(near, 'hip'))} |`);
}
console.log(`\nError = mean absolute difference per frame after lining up the clocks; bias = app minus mocap. Published single-phone`);
console.log(`target: OpenCap Monocular reports about 4.8° (preprint, arXiv 2603.24733); two-phone OpenCap 4.5° (doi 10.1371/journal.pcbi.1011462).`);
if (missing.length) console.log(`\n## Not measured\n${missing.map(m => `- ${m}`).join('\n')}`);
