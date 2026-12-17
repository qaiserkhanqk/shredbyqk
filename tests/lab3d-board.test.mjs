// 3D Lab printed calibration board (js/lab3d-calib.js): an 8 × 6 board of 3 cm squares (7 × 5 inner corners).
// A synthetic board is drawn into a camera image (perspective, anti-aliased, with sensor noise); the detector must find
// all 35 corners to about a pixel, the board pose must give the camera's angle, and a two-camera calibration from the
// board must recover the angle between the phones. SYNTHETIC images: real prints, lighting and blur will be worse.
import { detectBoard, boardPose, homography, reconstructCalibrated, BOARD } from '../js/lab3d-calib.js';
import { camera, board, filmCam, pose } from '../js/lab-demo.js';
import { measure } from '../js/lab3d.js';
import { readFileSync, existsSync } from 'node:fs';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

check('board spec: 7 × 5 inner corners of 3 cm (an 8 × 6 board fits A4)', BOARD.cols === 7 && BOARD.rows === 5 && BOARD.square === 0.03 && 8 * 3 <= 29.7 && 6 * 3 <= 21);
// Homography: exact for an exact projective map.
{
  const H0 = [800, 30, 400, -20, 820, 300, 0.05, 0.08, 1], ap = (H, p) => { const w = H[6] * p[0] + H[7] * p[1] + H[8]; return [(H[0] * p[0] + H[1] * p[1] + H[2]) / w, (H[3] * p[0] + H[4] * p[1] + H[5]) / w]; };
  const src = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) src.push([i * 0.03, -j * 0.03]);
  const H = homography(src, src.map(p => ap(H0, p)));
  check('homography: recovers a known projective map', H.every((v, i) => Math.abs(v - H0[i]) < 1e-6 * Math.max(1, Math.abs(H0[i]))));
}
// Detection on rendered images from two cameras 60° apart, board facing between them.
const B = board({ yawDeg: -126, c: { x: 0, y: 1.1, z: 0 } });
const cams = [camera({ az: -96, W: 720, H: 1280, dist: 1.8, camH: 1.1 }), camera({ az: -156, W: 720, H: 1280, dist: 1.8, camH: 1.1 })];
const found = cams.map(cam => {
  const truth = B.corners(cam), got = detectBoard(B.render(cam), cam.W, cam.H);
  const errs = got ? got.map((p, i) => Math.hypot(p.x - truth[i].x, p.y - truth[i].y)) : [];
  check(`corners: all 35 found in order, mean ${(errs.reduce((a, b) => a + b, 0) / (errs.length || 1)).toFixed(2)} px, worst ${errs.length ? Math.max(...errs).toFixed(2) : '–'} px`, got && got.length === 35 && Math.max(...errs) < 1.5);
  return got;
});
check('corners: a plain image (no board) finds nothing', detectBoard(new Uint8Array(720 * 1280).fill(120), 720, 1280) === null);
// Pose from the true corners: the camera's angle to the board and its focal length.
{
  const P = cams.map(cam => boardPose(B.corners(cam), cam.W, cam.H));
  const yaw = P.map(p => Math.atan2(p.R[0][2], p.R[0][0]) * 180 / Math.PI);
  check(`board pose: the two cameras are 60° apart (found ${Math.abs(yaw[0] - yaw[1]).toFixed(1)}°), focal length within 3%`, Math.abs(Math.abs(yaw[0] - yaw[1]) - 60) < 0.5 && P.every((p, i) => Math.abs(p.f / cams[i].F - 1) < 0.03));
}
// Calibration from the board, with no still pose: the board alone sets the camera geometry.
{
  const opts = { still: 0 };
  const s = filmCam({ az: -96, W: 1920, H: 1080, opts, seed: 3 }), b = filmCam({ az: -156, W: 1080, H: 1920, opts, seed: 5, kind: 'back' });
  const Bf = board({ yawDeg: -126, c: { x: 0, y: 1.0, z: 0 } });
  const boards = [s, b].map(v => ({ corners: Bf.corners(v.cam), w: v.w, h: v.h }));
  const rec = reconstructCalibrated([{ pos: 'sideR', ...s }, { pos: 'back', ...b }], { heightM: 1.75, boards });
  const e = []; for (const f of rec.frames) { const m = measure(f.P), tr = measure(pose(f.t, opts).P); for (const k of ['kneeL', 'kneeR', 'hipL', 'hipR', 'valgusL', 'valgusR', 'trunkLean', 'pelvisRot']) e.push(Math.abs(m[k] - tr[k])); }
  const err = e.reduce((a, c) => a + c, 0) / e.length;
  check(`board calibration: method "board", phones ${rec.info.calib.between}° apart (true 60°), SYNTHETIC joint-angle error ${err.toFixed(1)}°`, rec.info.calib.method === 'board' && Math.abs(rec.info.calib.between - 60) <= 2 && err < 2);
  void found;
}
// The printable board exists and is the right size.
{
  const path = new URL('../print/lab-board.pdf', import.meta.url);
  const pdf = existsSync(path) ? readFileSync(path, 'latin1') : '';
  check('printable board: print/lab-board.pdf is an A4 landscape PDF', /^%PDF-1\.\d/.test(pdf) && /\/MediaBox \[0 0 841\.89 595\.28\]/.test(pdf));
  const squares = (pdf.match(/ 85\.04 85\.04 re f/g) || []).length;
  check(`printable board: 24 black squares of 3 cm (85.04 pt) (${squares})`, squares === 24);
  check('printable board: tells people to print at 100% and check a square measures 3 cm', /100%/.test(pdf) && /3 cm/.test(pdf));
}

if (fail) { console.log(`\n${fail} failed`); process.exit(1); }
console.log('\n3D lab board: all passed');
