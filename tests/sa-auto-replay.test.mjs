// Safety brief, phase 9 (27 Dec 2026): the 3D replay after a set the camera recognised by itself. Before, no frames were
// kept in that mode at all. Now they are, per exercise, and only when the app is sure which exercise it was.
// Run: node tests/sa-auto-replay.test.mjs
import { readFileSync } from 'node:fs';
import { autoPoseBuffer, pushPose, POSE_KEEP, AUTO_REPLAY_MIN } from '../js/move-contract.js';
import { coverage, HOLD_MS } from '../js/replay-pose.js';
let bad = 0, n = 0;
const ok = (name, c, x) => { n++; if (!c) bad++; console.log(`${c ? 'ok' : 'FAIL'} ${name}${c ? '' : ' ' + JSON.stringify(x ?? '')}`); };
const px = (k = 0) => Array.from({ length: 33 }, (_, i) => ({ x: 100 + i + k, y: 200 + i, visibility: 0.9 }));
const seen = Array.from({ length: 60 }, (_, i) => ({ px: px(i), t: 1000 + i * 33 })); // about 2 s at 30 a second

const sure = autoPoseBuffer({ confidence: 0.9 }, seen);
ok('recognised with confidence: the frames that led to it are kept', sure && sure.frames.length >= 20, sure?.frames.length);
ok('…at the usual rate, with their own times, in order', sure.frames[0].t === 1000 && sure.frames.every((f, i, F) => !i || f.t - F[i - 1].t >= 1000 / POSE_KEEP.hz), sure.frames.slice(0, 4).map(f => f.t));
ok('…and new frames follow on', pushPose(sure, px(), 3100) && sure.frames.at(-1).t === 3100);
ok('not sure enough: nothing is kept, so no replay is offered', autoPoseBuffer({ confidence: AUTO_REPLAY_MIN - 0.01 }, seen) === null);
for (const c of [undefined, null, NaN, '0.9', 2]) ok(`a confidence of ${String(c)} is not trusted`, autoPoseBuffer({ confidence: c }, seen) === null);
ok('no recognition: nothing', autoPoseBuffer(null, seen) === null);
const picked = autoPoseBuffer({ picked: true }, []);
ok('the person named the exercise: kept from that moment, nothing from before', picked && picked.frames.length === 0);
ok('…even when earlier frames are handed over', autoPoseBuffer({ picked: true }, seen).frames.length === 0);
const second = autoPoseBuffer({ confidence: 0.85 }, seen.slice(30));
ok('another exercise starts its own list: none of the first one\'s frames', second !== sure && second.frames[0].t === seen[30].t);
ok('frames that run backwards or have no time are left out', autoPoseBuffer({ confidence: 0.9 }, [{ px: px(), t: 5000 }, { px: px(), t: 4000 }, { px: px(), t: NaN }, { px: null, t: 5200 }]).frames.map(f => f.t).join() === '5000');
const cut = autoPoseBuffer({ confidence: 0.9 }, [...seen.slice(0, 30), ...seen.slice(30).map(f => ({ ...f, t: f.t + 2000 }))]);
ok('a camera interruption stays a gap, never filled in', coverage(cut.frames).gaps.length === 1 && coverage(cut.frames).gaps[0].ms > HOLD_MS);
const gone = seen.map(f => ({ ...f, px: f.px.map((p, i) => (i === 25 ? null : p)) }));
ok('a joint the camera did not see stays unseen', autoPoseBuffer({ confidence: 0.9 }, gone).frames.every(f => f.px[25] === null));

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), adopt = app.slice(app.indexOf('function adoptExercise('), app.indexOf('function saveQuietSet('));
ok('the app starts a fresh list each time it takes up an exercise', /live\.pose = moveFlag\('anatomyViewer'\) \? autoPoseBuffer\(res, replay \? live\.buf : \[\]\) : null/.test(adopt));
ok('a tap on "Change" counts as the person naming it', /adoptExercise\(\{ \.\.\.r, picked: true \}/.test(app));
console.log(bad ? `${bad} FAILED (${n})` : `ALL PASS (${n})`); process.exit(bad ? 1 : 0);
