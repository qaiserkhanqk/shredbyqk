// Switches for the live skeleton over the camera (js/live-skeleton-ui.js), one per path (live skeleton brief, 26 Dec 2026).
// In a file of its own so the whole layer can be switched off in one place. 26 Dec 2026 (QK, in this session): it must be there when the
// camera opens for a workout, injury rehab and the Performance Lab, so those paths are on.
// Turning the whole layer off again: all false. The camera, counting, scoring and rehab rules do not read this file.
// Tests: tests/live-skeleton-ui.test.mjs.
export const LIVE_SKELETON_FLAGS = Object.freeze({
  workout: true,  // camera sets (form checks and the camera coach)
  rehab: true, //    rehab camera checks, and camera sets while a rehab plan is active
  running: true,  // walking, running and sprint checks filmed with the ordinary camera
  sport: true, //    jumps, landings, bowling and the athlete tests filmed with the ordinary camera
  scan: true, //    the standing part of One Scan (js/onescan-ui.js), 31 Dec 2026
  replay: true, //  hold to compare on the set summary (js/live-skeleton-replay.js)
  native: true, //  the slow-motion camera in the iPhone app (LiveSkeletonOverlay.swift). On: QK, 26 Dec 2026, to try on their iPhone
});
const KEY = 'shred_live_skeleton_v1';
/** Per-phone override for testing (never synced). */
export function liveSkeletonFlag(name, storage = globalThis.localStorage) {
  if (!Object.hasOwn(LIVE_SKELETON_FLAGS, name)) return false;
  try { const v = JSON.parse(storage?.getItem(KEY) || '{}')[name]; return typeof v === 'boolean' ? v : LIVE_SKELETON_FLAGS[name]; } catch { return LIVE_SKELETON_FLAGS[name]; }
}
export function setLiveSkeletonFlag(name, on, storage = globalThis.localStorage) {
  if (!Object.hasOwn(LIVE_SKELETON_FLAGS, name)) throw new Error('unknown switch');
  let f = {}; try { f = JSON.parse(storage?.getItem(KEY) || '{}') || {}; } catch {}
  f[name] = !!on; try { storage.setItem(KEY, JSON.stringify(f)); } catch {}
  return f;
}

const RUN = ['gait', 'sprint'], SPORT = ['jump', 'land', 'sls', 'bowl'];
/**
 * Which path a session belongs to, or null for none. A live camera and an uploaded video both have the layer (QK, 30 Dec
 * 2026: "Skeleton should be added everywhere, no matter if it's a live video or an uploaded video"); the demo and the body
 * scan never do. During a rehab plan a set counts as rehab, the stricter switch.
 */
export function livePath({ mode, source, rehab = false } = {}) {
  if (source !== 'camera' && source !== 'file') return null;
  if (mode === 'form') return rehab ? 'rehab' : 'workout';
  if (mode === 'rom') return 'rehab';
  if (RUN.includes(mode)) return 'running';
  if (SPORT.includes(mode) || /^c_/.test(mode || '')) return 'sport';
  return null;
}

const SHOULDER = [11, 12, 13, 14, 15, 16];
/**
 * A rehab check shows the whole body, with the part being checked brighter: { emph, trace, spot }. side 'L' or 'R' keeps the
 * other limb out, so a right shoulder check never lights a left arm or a knee. (QK, 26 Dec 2026: people should see
 * themselves, their body; it first drew the checked part alone.) joints: the check's own landmark list (js/rom.js ROM_TESTS).
 */
export function focusOf({ joints = [], side = null, midline = false } = {}) {
  if (!joints.length) return null; const has = (...a) => joints.some(j => a.includes(j));
  if (has(11, 12) && has(25, 26)) return region('hip', side, !midline);
  if (has(25, 26, 27, 28)) return region(has(23, 24) ? 'knee' : 'ankle', side, !midline);
  if (has(13, 14, 15, 16)) return region(has(15, 16) ? 'elbow' : 'shoulder', side, true);
  return region(has(23, 24, ...SHOULDER) ? 'back' : 'ankle', side, false);
}
/* Each region: the bones lit, the joint the soft focus sits on (points of the reference skeleton, on the first of `on` that
   is drawn), and what may show inside it. S stands for the side. */
const REGIONS = {
  hip: { emph: ['femurS', 'shankS'], trace: ['femurS'], at: ['hipS'], on: ['femurS', 'pelvis'], near: ['pelvis', 'lumbar', 'femurS'] },
  knee: { emph: ['femurS', 'shankS'], trace: ['shankS'], at: ['kneeS'], on: ['femurS', 'shankS'], near: ['femurS', 'shankS', 'footS'] },
  ankle: { emph: ['shankS', 'footS'], trace: ['shankS'], at: ['ankleS'], on: ['shankS', 'footS'], near: ['shankS', 'footS'] },
  shoulder: { emph: ['humerusS', 'forearmS'], trace: ['humerusS'], at: ['shoulderS'], on: ['humerusS', 'torso'], near: ['neck', 'torso', 'humerusS', 'forearmS'] },
  elbow: { emph: ['humerusS', 'forearmS'], trace: ['forearmS'], at: ['elbowS'], on: ['humerusS', 'forearmS'], near: ['humerusS', 'forearmS', 'handS'] },
  back: { emph: ['lumbar', 'torso'], trace: null, at: ['L1', 'L5'], on: ['lumbar', 'pelvis'], near: ['pelvis', 'lumbar', 'torso'] },
};
function region(key, side, trace) {
  const r = REGIONS[key], one = side === 'L' || side === 'R', sides = one ? [side] : ['L', 'R'], fill = a => [...new Set(a.flatMap(n => sides.map(s => n.replace(/S$/, s))))];
  // The soft focus needs one place to sit: a limb with no chosen side has none.
  return { emph: fill(r.emph), trace: trace && r.trace ? fill(r.trace) : null, spot: one || key === 'back' ? { at: fill(r.at), on: fill(r.on), near: fill(r.near) } : null };
}
const AREA = { Knee: 'knee', Hip: 'hip', Shoulder: 'shoulder', Elbow: 'elbow', 'Ankle & foot': 'ankle', Shin: 'ankle', Thigh: 'hip', 'Lower back': 'back', 'Upper back': 'back', Pelvis: 'back' };
/** The same for a set done during a rehab plan: the plan's own area and injured side. */
export const focusOfArea = (area, side) => (AREA[area] ? region(AREA[area], side, false) : null);
/** The bones that work hardest in an exercise are drawn a little brighter. From the exercise's main joint only. */
export const emphasisFor = primary => (primary === 'elbow' ? ['humerusL', 'humerusR', 'forearmL', 'forearmR'] : primary === 'shoulder' ? ['torso', 'humerusL', 'humerusR'] : primary === 'hip' ? ['pelvis', 'femurL', 'femurR'] : primary ? ['femurL', 'femurR', 'shankL', 'shankR'] : []);
