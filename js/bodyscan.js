// Body Scan: posture + joint-alignment analysis from a standing photo or short video,
// plus body-fat estimation from tape measurements (US Navy method).
//
// What a camera CAN measure reliably: joint angles, left/right asymmetry, posture alignment.
// What it CANNOT measure from video: body water, muscle density, bone mass. Those need
// bioimpedance (smart scale / InBody) or DEXA — the app lets clients log those readings instead.
import { getImageLandmarker, drawPose } from './pose.js';
import { toPx, tilt, angle, dist, mid, viewOf, bestSide, fromVertical } from './angles.js';
import { col, rgba, SCAN } from './theme.js';

const median = arr => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

// Run pose on a photo, or on ~12 frames of a video and take the median pose (removes sway / jitter).
export async function landmarksFrom(file) {
  const lm = await getImageLandmarker('heavy', { masks: true });
  if (file.type.startsWith('image/')) {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    const r = lm.detect(img);
    return { source: img, w: img.naturalWidth, h: img.naturalHeight, lms: r.landmarks[0], mask: maskOf(r) };
  }
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.src = URL.createObjectURL(file);
  await new Promise((res, rej) => { video.onloadeddata = res; video.onerror = rej; });
  const frames = [], N = 12, dur = video.duration || 1;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  let snapshot = null;
  for (let i = 0; i < N; i++) {
    video.currentTime = dur * (0.1 + 0.8 * i / (N - 1));
    await new Promise(res => { video.onseeked = res; });
    ctx.drawImage(video, 0, 0);
    const r = lm.detect(canvas);
    if (r.landmarks[0]) {
      frames.push(r.landmarks[0]);
      if (i === Math.floor(N / 2) || !snapshot) { snapshot = document.createElement('canvas'); snapshot.width = canvas.width; snapshot.height = canvas.height; snapshot.getContext('2d').drawImage(canvas, 0, 0); }
    }
  }
  if (!frames.length) return { lms: null };
  const lms = medianPose(frames);
  // The outline comes from the middle frame (the median pose has no mask of its own).
  let mask = null; try { if (snapshot) mask = maskOf(lm.detect(snapshot)); } catch {}
  return { source: snapshot, w: canvas.width, h: canvas.height, lms, mask };
}

/** One pose from several: the middle value of every joint, so one shaky frame cannot move the reading. */
export const medianPose = frames => frames[0].map((_, j) => ({
  x: median(frames.map(f => f[j].x)), y: median(frames.map(f => f[j].y)),
  z: median(frames.map(f => f[j].z)), visibility: median(frames.map(f => f[j].visibility)),
}));
/** The same reading from live camera pictures (One Scan, js/onescan-ui.js) as from a chosen video above. */
export async function landmarksFromFrames(canvases) {
  const lm = await getImageLandmarker('heavy', { masks: true }), seen = [];
  for (const c of canvases) { const r = lm.detect(c); if (r.landmarks[0]) seen.push({ c, r, lms: r.landmarks[0], mask: maskOf(r) }); }
  if (!seen.length) return { lms: null };
  const m = seen[seen.length >> 1];
  return { w: m.c.width, h: m.c.height, lms: medianPose(seen.map(s => s.lms)), mask: m.mask };
}

/** The person-outline mask as plain numbers (0–1 per pixel), copied out so MediaPipe's buffer can be freed. */
function maskOf(r) {
  const m = r?.segmentationMasks?.[0]; if (!m) return null;
  try { return { data: Float32Array.from(m.getAsFloat32Array()), w: m.width, h: m.height }; } finally { try { m.close(); } catch {} }
}

/* ---------- Back outline: kyphosis, lordosis, flat back (QK, 2026-12-11) ----------
 * The pose model has no points on the spine, so the curves are read from the outline of the back in a side photo:
 * for each row between shoulder and hip, the first body pixel from the back side. A straight line from the
 * shoulder-level point to the hip-level point is the reference; how far the outline bulges behind that line in the
 * upper part is the upper-back curve, how far it dips in front of it in the lower part is the lower-back hollow. Both
 * are % of torso length. Clothing, hair and arms change the outline, so this is an estimate, never a measurement of
 * the spine. Thresholds in BACK_LIMITS are [J], provisional: not yet checked against real photos or a physio. */
export const BACK_LIMITS = Object.freeze({ upperPct: 7, lowerPct: 6, flatPct: 2.5, referPct: 14 }); // [J]

/** Back outline points [{x, y}] in image pixels, shoulder to hip, or null. face: +1 = facing image-right. */
export function backOutline(mask, s, face, imgW, imgH) {
  if (!mask || !s?.sh || !s?.hip) return null;
  const sx = mask.w / imgW, sy = mask.h / imgH, y0 = Math.round(s.sh.y * sy), y1 = Math.round(s.hip.y * sy);
  if (y1 - y0 < 20) return null;
  const pts = [], step = Math.max(1, Math.round((y1 - y0) / 60));
  for (let y = y0; y <= y1; y += step) {
    const row = y * mask.w; let x = -1;
    if (face > 0) { for (let i = 0; i < mask.w; i++) if (mask.data[row + i] > 0.5) { x = i; break; } }
    else { for (let i = mask.w - 1; i >= 0; i--) if (mask.data[row + i] > 0.5) { x = i; break; } }
    if (x >= 0) pts.push({ x: x / sx, y: y / sy });
  }
  return pts.length >= 10 ? pts : null;
}

/** Upper-back bulge and lower-back hollow, % of torso, from outline points. back: −face (the way "behind" points in x). */
export function backCurves(pts, torso, face) {
  if (!pts || pts.length < 10 || !(torso > 0)) return null;
  const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
  // Signed distance from the shoulder–hip line, + = further behind the line.
  const d = pts.map(p => ((p.x - a.x) * dy - (p.y - a.y) * dx) / L * (dy > 0 ? 1 : -1) * -face);
  const n = pts.length, upper = d.slice(0, Math.ceil(n * 0.6)), lower = d.slice(Math.floor(n * 0.4));
  return { upper: Math.max(0, ...upper) / torso * 100, lower: Math.max(0, ...lower.map(v => -v)) / torso * 100 };
}

/** Findings for the back curves. Plain titles with the textbook word in brackets; never a diagnosis. */
export function backFindings(c, swayBack) {
  if (!c) return [];
  const L = BACK_LIMITS, out = [], OUTLINE = 'Read from the outline of your back, so loose clothes, hair or arms can change it.';
  if (c.upper > L.referPct || c.lower > L.referPct) return [{ title: 'Your back looks strongly curved in this photo', physio: true,
    why: `${OUTLINE} A camera can't tell a habit from the shape of the spine itself. A physio can check it.`,
    fix: ['See a physio before adding exercises for this.'], ids: [] }];
  const up = c.upper > L.upperPct, low = c.lower > L.lowerPct;
  if (up) out.push({ title: 'Upper back looks more rounded than most (kyphosis pattern)',
    why: `${OUTLINE} Upper-back extension and rowing work is a common place to start.`,
    fix: ['Thoracic extension over a foam roller', 'Prone upper-back lifts', 'Face pulls'],
    ids: [['thoracicExt', '2×8'], ['proneThoracicExt', '2×10'], ['facePull', '2×12']] });
  if (low && !swayBack) out.push({ title: 'Lower back looks more curved than most (lordosis pattern)',
    why: `${OUTLINE} Core control, glute work and a hip-flexor stretch are a common place to start. Some curve here is normal.`,
    fix: ['Dead bug', 'Glute bridge', 'Kneeling hip-flexor stretch'],
    ids: [['deadBug', '2×8 each side'], ['gluteBridge', '2×12'], ['yKneelingHipFlexor', '2×30 s each side']] });
  if (!up && !low && !swayBack && c.upper < L.flatPct && c.lower < L.flatPct) out.push({ title: 'Back looks flatter than most (flat-back pattern)',
    why: `${OUTLINE} Gentle spine movement and back-extensor work are a common place to start.`,
    fix: ['Cat–camel', 'Bird dog', 'Hamstring stretch'],
    ids: [['catCamel', '2×8'], ['birdDog', '2×8 each side'], ['yHamstringStretch', '2×30 s each side']] });
  return out;
}

/* ---------- Pelvic tilt from two tapped points (QK, 2026-12-11) ----------
 * The pose model has no pelvis landmarks, so the person (or a friend) taps the bony point at the front of the hip
 * (ASIS) and the dimple at the back (PSIS) on the side photo. Pelvic angle = the line between them from horizontal,
 * + = front lower (anterior tilt). Herrington 2011 (doi:10.1016/j.math.2011.04.006, 120 pain-free young adults,
 * same ASIS–PSIS line): 85% of men and 75% of women tilted forward, so a forward tilt is shown as common, not a fault. */
export function pelvicTilt(asis, psis) {
  if (!asis || !psis || asis.x === psis.x) return null;
  const deg = Math.atan2(asis.y - psis.y, Math.abs(asis.x - psis.x)) * 180 / Math.PI; // image y grows downwards
  const r = Math.round(deg * 10) / 10, dir = r > 1 ? 'forward' : r < -1 ? 'backward' : 'level';
  const note = dir === 'forward' ? 'Most pain-free adults tilt forward a little: about 8 in 10 in one study of 120 young adults.'
    : dir === 'backward' ? 'A backward tilt is less common: under 1 in 10 in one study of 120 pain-free young adults.'
    : 'Close to level. In one study of 120 pain-free young adults, about 1 in 8 stood this way.';
  return { deg: r, dir, note: `${note} The angle on its own doesn't show whether your back will hurt; tapping by eye is also rough, so treat it as a guide.` };
}

// Signed knee deviation in the frontal plane. Positive = knee drifts toward the midline (valgus).
function kneeDeviation(hip, knee, ankle, midX) {
  const t = (knee.y - hip.y) / ((ankle.y - hip.y) || 1);
  const lineX = hip.x + t * (ankle.x - hip.x);
  const legLen = dist(hip, ankle) || 1;
  const towardMid = Math.sign(midX - lineX);
  return towardMid * (knee.x - lineX) / legLen * 100; // % of leg length
}

// Posture can only be judged in a relaxed, neutral stance. Anything else (lunging, arms up,
// mid-rep) produces "asymmetries" that are just the pose, so we refuse rather than mislead.
// Side view: only the side facing the camera is read. The far side is hidden behind the body, so its joints get low
// visibility and guessed positions (audit 2026-12-06: clear side-on photos were refused as "can't see your whole body",
// and a guessed far knee or arm could read as bent or raised).
/**
 * Standing at an angle (30 Dec 2026: a man standing three-quarter on got "uneven shoulders" and exercises for it). Half
 * turned, one shoulder is nearer the camera and looks lower, so no number would be right. Two signs must agree, because
 * the picture's depth is only an estimate and a real front photo was once refused (2 Dec 2026): the shoulders AND hips are
 * turned, and the shoulders look too narrow for a front photo and too wide for a side one. Limits are [J].
 */
export function angled(px) {
  const turn = (a, b) => (Number.isFinite(px[a]?.zp) && Number.isFinite(px[b]?.zp) ? Math.atan2(Math.abs(px[a].zp - px[b].zp), Math.abs(px[a].x - px[b].x)) * 180 / Math.PI : NaN);
  const sh = turn(11, 12), hp = turn(23, 24), wide = dist(px[11], px[12]) / (dist(mid(px[11], px[12]), mid(px[23], px[24])) || 1);
  return sh > 28 && sh < 62 && hp > 28 && hp < 62 && wide > 0.3 && wide < 0.62;
}
export const FOOT_OUT = 0.31; // [J]
export function stanceProblem(px, view) {
  const near = view === 'side' ? (bestSide(px).side === 'left' ? [0] : [1]) : [0, 1]; // 0 = left (odd indices), 1 = right
  const J = (i, k) => i + k; // left index + 0 or + 1
  const k = Math.min(...near.map(n => angle(px[J(23, n)], px[J(25, n)], px[J(27, n)])));
  if (k < 155) return 'Stand up straight with your knees relaxed, not bent.';
  if (near.some(n => px[J(15, n)].y < px[J(11, n)].y)) return 'Let your arms hang by your sides.';
  // After the pose itself: a lunge also looks turned, and "stand up straight" is what helps there.
  if (angled(px)) return 'You\'re standing at an angle. Face the camera straight on, or turn fully side-on, then take it again.';
  if (view === 'front' && dist(px[27], px[28]) > dist(px[23], px[24]) * 1.8) return 'Stand with your feet about hip-width apart.';
  const joints = near.flatMap(n => [11, 23, 25, 27].map(i => J(i, n)));
  const hidden = joints.filter(i => px[i].v < 0.5);
  if (hidden.length > joints.length / 4) return 'I can\'t see your whole body. Step back so head to feet are in frame.';
  return null;
}

/** @param view 'front' | 'side' when the person told us which photo it is (the guess from shoulder width can be wrong). */
/** @param mask optional person outline from landmarksFrom (side view: back curves). */
export function analyse(px, view = viewOf(px), mask = null, imgW = mask?.w, imgH = mask?.h) {
  const findings = [], metrics = [], labels = [];
  let sides = null; // front view: which side each unsided number leans to (js/posture-compare.js keeps it with the number)
  const add = (f) => findings.push(f);

  if (view === 'front') {
    const sh = tilt(px[12], px[11]), hp = tilt(px[24], px[23]);
    const shTilt = Math.abs(sh) > 90 ? 180 - Math.abs(sh) : Math.abs(sh);
    const hpTilt = Math.abs(hp) > 90 ? 180 - Math.abs(hp) : Math.abs(hp);
    // In image space the subject's left shoulder is on the viewer's right.
    const lowShoulder = px[11].y > px[12].y ? 'left' : 'right';
    const lowHip = px[23].y > px[24].y ? 'left' : 'right';
    const midX = (px[23].x + px[24].x) / 2;
    const lKnee = kneeDeviation(px[23], px[25], px[27], midX);
    const rKnee = kneeDeviation(px[24], px[26], px[28], midX);
    const hipW = dist(px[23], px[24]) || 1;
    const shift = (mid(px[23], px[24]).x - mid(px[27], px[28]).x) / hipW * 100;

    metrics.push(['Shoulder tilt', `${shTilt.toFixed(1)}°`, shTilt > 3]);
    metrics.push(['Hip tilt', `${hpTilt.toFixed(1)}°`, hpTilt > 3]);
    metrics.push(['Left knee alignment', `${lKnee > 0 ? 'in' : 'out'} ${Math.abs(lKnee).toFixed(1)}%`, Math.abs(lKnee) > 4]);
    metrics.push(['Right knee alignment', `${rKnee > 0 ? 'in' : 'out'} ${Math.abs(rKnee).toFixed(1)}%`, Math.abs(rKnee) > 4]);
    // Toes turned out (30 Dec 2026): how far each foot points away from the middle, against the shin (a foot is about 0.62 of a
    // shin long, so 0.31 is about 30°) [J]. Only when heel and toes are both seen. Not checked by a physio.
    const footOut = (heel, toe, kn, an) => { if ([heel, toe].some(i => !(px[i]?.v >= 0.6))) return null; const away = Math.sign(px[an].x - midX) || 1; return (px[toe].x - px[heel].x) * away / (dist(px[kn], px[an]) || 1); };
    const lOut = footOut(29, 31, 25, 27), rOut = footOut(30, 32, 26, 28);
    metrics.push(['Weight shift', `${Math.abs(shift).toFixed(0)}% of hip width`, Math.abs(shift) > 12]);

    sides = { sh: lowShoulder, hp: lowHip, ws: shift > 0 ? 'left' : 'right' };
    labels.push({ at: px[11], value: shTilt, bad: shTilt > 3 }, { at: px[23], value: hpTilt, bad: hpTilt > 3 });
    labels.push({ at: px[25], value: angle(px[23], px[25], px[27]), bad: Math.abs(lKnee) > 4 });
    labels.push({ at: px[26], value: angle(px[24], px[26], px[28]), bad: Math.abs(rKnee) > 4 });

    if (shTilt > 3) add({ title: `Uneven shoulders (${lowShoulder} side lower)`,
      why: 'Often linked to a tighter lat or weaker upper back on one side, or carrying bags on one shoulder.',
      fix: ['Single-arm dumbbell rows (start with the weaker side)', 'Suitcase carries', 'Side planks'],
      ids: [['dbRow', '2×10 each, weaker side first'], ['suitcaseCarry', '2×20 m each side'], ['sidePlank', '2×20 s each side']] });
    if (hpTilt > 3) add({ title: `Hip tilt (${lowHip} hip lower)`,
      why: 'Hip strength work on the lower side is a common place to start.',
      fix: ['Side-lying hip abduction', 'Single-leg Romanian deadlift', 'Copenhagen plank'],
      ids: [['sideLyingAbd', '2×12 each side'], ['clamshell', '2×12 each side'], ['copenhagenShort', '2×15 s each side']] });
    if (lKnee > 4 || rKnee > 4) add({ title: `Knees drifting inward (${[lKnee > 4 && 'left', rKnee > 4 && 'right'].filter(Boolean).join(' & ')})`,
      why: 'Hip and foot strength work is a common place to start.',
      fix: ['Banded lateral walks', 'Clamshells', 'Short-foot drill for arch strength'],
      ids: [['bandedWalk', '2×10 steps each way'], ['clamshell', '2×12 each side']] });
    // 30 Dec 2026: both legs were marked past the limit and the page still said nothing stood out. No exercises: bones or habit, a photo can't tell. [J]
    if (lKnee < -4 || rKnee < -4) add({ title: `Knees sitting outward (${[lKnee < -4 && 'left', rKnee < -4 && 'right'].filter(Boolean).join(' & ')})`, why: 'Often just how your legs are built. If it is new, on one side only, or it hurts, see a physio.', fix: [] });
    if (lOut > FOOT_OUT || rOut > FOOT_OUT) add({ title: `Toes turned out (${[lOut > FOOT_OUT && 'left', rOut > FOOT_OUT && 'right'].filter(Boolean).join(' & ')})`, why: 'Often just how your hips and legs are built. If it is new, on one side only, or it hurts, see a physio.', fix: [] });
    if (Math.abs(shift) > 12) add({ title: `Weight shifted to the ${shift > 0 ? 'left' : 'right'}`,
      why: 'Standing with weight favouring one leg can hide a strength imbalance.',
      fix: ['Bulgarian split squats, weaker leg first', 'Single-leg balance holds'],
      ids: [['singleLegBridge', '2×10 each, weaker side first'], ['bandedWalk', '2×10 steps each way']] });
    // No condition named and no exercises here (compliance review 2026-12-03): a camera can't tell why, so refer.
    if (shTilt > 5 && hpTilt > 5) add({ title: 'Shoulders and hips both look uneven', physio: true,
      why: 'A camera can\'t tell why. A physio can check it.',
      fix: ['See a physio before adding exercises for this.'], ids: [] });
  } else {
    const s = bestSide(px);
    // Which way the person faces: toes ahead of the heel, else toes ahead of the ankle, else nose ahead of the ear.
    const face = Math.sign(s.ft.x - s.he.x) || Math.sign(s.ft.x - s.an.x) || Math.sign(px[0].x - s.ear.x) || 1;
    const headFwd = (s.ear.x - s.sh.x) * face; // ear ahead of shoulder
    const torso = dist(s.sh, s.hip) || 1;
    const headPct = headFwd / torso * 100;
    // Signed: + = the head tilts forward of the shoulder, − = behind it. Unsigned, a head held BEHIND the shoulder was
    // reported as forward head posture (audit 2026-12-06).
    const neckAngle = fromVertical(s.sh, s.ear) * (Math.sign(headFwd) || 1);
    const shFwd = (s.sh.x - s.hip.x) * face / torso * 100;
    const knee = angle(s.hip, s.kn, s.an);
    const hipFwd = (s.hip.x - s.an.x) * face / torso * 100; // hips ahead of the ankles

    metrics.push(['Head position', `${headPct > 0 ? 'forward' : 'back'} ${Math.abs(headPct).toFixed(0)}% of torso`, headPct > 12]);
    metrics.push(['Neck angle from vertical', `${Math.abs(neckAngle).toFixed(0)}° ${neckAngle < 0 ? 'back' : 'forward'}`, neckAngle > 20]);
    metrics.push(['Shoulders vs hips', `${shFwd > 0 ? 'forward' : 'back'} ${Math.abs(shFwd).toFixed(0)}%`, shFwd > 10]);
    metrics.push(['Knee angle', `${knee.toFixed(0)}°`, knee < 170]);
    metrics.push(['Hips vs ankles', `${hipFwd > 0 ? 'forward' : 'back'} ${Math.abs(hipFwd).toFixed(0)}%`, hipFwd > 12 && shFwd < 0]);
    labels.push({ at: s.ear, value: Math.abs(neckAngle), bad: neckAngle > 20 }, { at: s.kn, value: knee, bad: knee < 170 }, { at: s.hip, value: angle(s.sh, s.hip, s.kn), bad: false });

    if (headPct > 12 || neckAngle > 20) add({ title: 'Forward head posture',
      why: 'Head sits ahead of the shoulders — common with desk and phone time. Loads the neck and upper traps.',
      fix: ['Chin tucks, 3×10 daily', 'Deep neck flexor holds', 'Thoracic extensions over a foam roller'],
      ids: [['chinTuck', '2×10'], ['thoracicExt', '1×10']] });
    if (shFwd > 10) add({ title: 'Rounded shoulders / upper-back lean',
      why: 'Shoulders sit forward of the hips — often tight chest and weak mid-back.',
      fix: ['Face pulls', 'Band pull-aparts', 'Doorway pec stretch'],
      ids: [['bandPullApart', '2×15'], ['proneThoracicExt', '2×10'], ['facePull', '2×12']] });
    if (knee < 170) add({ title: 'Soft knees when standing',
      why: 'Standing with bent knees can mean tight hip flexors or hamstrings.',
      fix: ['Half-kneeling hip-flexor stretch', 'Hamstring floss / stretch'],
      ids: [['yKneelingHipFlexor', '2×30 s each side'], ['yHamstringStretch', '2×30 s each side']] });
    // Hips pushed ahead of the ankles with the shoulders behind them: a sway-back stance.
    const sway = hipFwd > 12 && shFwd < 0;
    const curves = backCurves(backOutline(mask, s, face, imgW, imgH), torso, face);
    if (curves) {
      metrics.push(['Upper-back curve (outline)', `${curves.upper.toFixed(0)}% of torso`, curves.upper > BACK_LIMITS.upperPct]);
      metrics.push(['Lower-back curve (outline)', `${curves.lower.toFixed(0)}% of torso`, curves.lower > BACK_LIMITS.lowerPct]);
      backFindings(curves, sway).forEach(add);
    }
    if (sway) add({ title: 'Hips pushed forward (sway-back)',
      why: 'Hips sit ahead of your ankles and shoulders lean back. Glute and core work is a common place to start.',
      fix: ['Glute bridge', 'Dead bug', 'Kneeling hip-flexor stretch'],
      ids: [['gluteBridge', '2×12'], ['deadBug', '2×8 each side'], ['yKneelingHipFlexor', '2×30 s each side']] });
  }
  if (!findings.length) add({ title: 'Nothing stood out in these photos', why: 'Nice — keep it that way with balanced training.', fix: [], good: true });
  return { view, findings, metrics, labels, sides };
}

// Fine lines between tracked joints, so the scan reads as a mesh. Every end is a real tracked point; none is placed by eye.
const WEB = [[11, 24], [12, 23], [0, 11], [0, 12], [11, 25], [12, 26], [13, 23], [14, 24], [23, 26], [24, 25], [25, 28], [26, 27], [15, 23], [16, 24]];
export function render(canvas, source, w, h, px, labels, view) {
  const maxW = 900, scale = Math.min(1, maxW / w);
  canvas.width = w * scale; canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  ctx.fillStyle = rgba('ink', .25); ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sp = px.map(p => ({ ...p, x: p.x * scale, y: p.y * scale }));
  // Plumb line: through ankle midpoint (front) or ankle (side).
  const base = view === 'front' ? mid(sp[27], sp[28]) : bestSide(sp).an;
  ctx.setLineDash([8, 8]); ctx.strokeStyle = rgba('text', .7); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(base.x, 0); ctx.lineTo(base.x, canvas.height); ctx.stroke(); ctx.setLineDash([]);
  if (view === 'front') {
    ctx.strokeStyle = rgba('warn', .9);
    for (const [a, b] of [[11, 12], [23, 24]]) { ctx.beginPath(); ctx.moveTo(sp[a].x, sp[a].y); ctx.lineTo(sp[b].x, sp[b].y); ctx.stroke(); }
  }
  ctx.strokeStyle = `rgba(${SCAN},.8)`; ctx.lineWidth = Math.max(1.2, canvas.width / 450); ctx.beginPath();
  for (const [a, b] of WEB) if (sp[a].v >= 0.4 && sp[b].v >= 0.4) { ctx.moveTo(sp[a].x, sp[a].y); ctx.lineTo(sp[b].x, sp[b].y); }
  ctx.stroke();
  drawPose(ctx, sp, { color: `rgb(${SCAN})`, labels: labels.map(l => ({ ...l, at: { x: l.at.x * scale, y: l.at.y * scale } })) });
}

// US Navy circumference method. Inputs in cm. Typical error vs DEXA: ±3–4 % body fat.
export function navyBodyFat({ sex, heightCm, neckCm, waistCm, hipCm }) {
  const inch = v => v / 2.54;
  const H = inch(heightCm), N = inch(neckCm), W = inch(waistCm), Hp = inch(hipCm || 0);
  let bf;
  if (sex === 'male') {
    if (W - N <= 0) return NaN;
    bf = 86.010 * Math.log10(W - N) - 70.041 * Math.log10(H) + 36.76;
  } else {
    if (W + Hp - N <= 0) return NaN;
    bf = 163.205 * Math.log10(W + Hp - N) - 97.684 * Math.log10(H) - 78.387;
  }
  return Math.max(2, Math.min(60, bf));
}

export function bfCategory(bf, sex) {
  const t = sex === 'male' ? [6, 14, 18, 25] : [14, 21, 25, 32];
  return bf < t[0] ? 'Essential / stage-lean' : bf < t[1] ? 'Athletic' : bf < t[2] ? 'Fit' : bf < t[3] ? 'Average' : 'Above healthy range';
}

/* QK Studio (20 Dec 2026, appendix `scan`: "suppress unsupported posture diagnostics"): one standing photo cannot name a
   spinal condition, so the Studio look shows the observation without the clinical pattern name ("kyphosis pattern",
   "lordosis pattern", "flat-back pattern", "sway-back"). Stored findings are not changed. Pure. */
const PATTERN_NAME = /\s*\((?:kyphosis|lordosis|flat-back) pattern\)|\s*\(sway-back\)/gi;
export const plainTitle = t => String(t ?? '').replace(PATTERN_NAME, '').trim();
