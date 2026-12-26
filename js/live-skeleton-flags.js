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
  native: false, //  the slow-motion camera in the iPhone app (LiveSkeletonOverlay.swift)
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
 * Which path a camera session belongs to, or null for none. Only a live camera has a live layer: an uploaded or
 * recorded video, the demo and the body scan never do. During a rehab plan a set counts as rehab, the stricter switch.
 */
export function livePath({ mode, source, rehab = false } = {}) {
  if (source !== 'camera') return null;
  if (mode === 'form') return rehab ? 'rehab' : 'workout';
  if (mode === 'rom') return 'rehab';
  if (RUN.includes(mode)) return 'running';
  if (SPORT.includes(mode) || /^c_/.test(mode || '')) return 'sport';
  return null;
}

const SHOULDER = [11, 12, 13, 14, 15, 16], KNEE = [25, 26, 27, 28];
/**
 * A rehab check shows the whole body, with the part being checked brighter: { emph, trace }. side 'L' or 'R' keeps the
 * other limb out, so a right shoulder check never lights a left arm or a knee. (QK, 26 Dec 2026: people should see
 * themselves, their body; it first drew the checked part alone.) joints: the check's own landmark list (js/rom.js ROM_TESTS).
 */
export function focusOf({ joints = [], side = null, midline = false } = {}) {
  const sides = side === 'L' || side === 'R' ? [side] : ['L', 'R'], each = names => names.flatMap(n => sides.map(s => n + s));
  if (!joints.length) return null;
  if (joints.some(j => KNEE.includes(j))) return { emph: each(['femur', 'shank']), trace: midline ? null : each(['shank']) };
  if (joints.some(j => [13, 14, 15, 16].includes(j))) return { emph: each(['humerus', 'forearm']), trace: each(['humerus']) };
  if (joints.some(j => j === 23 || j === 24) || joints.some(j => SHOULDER.includes(j))) return { emph: ['lumbar', 'torso'], trace: null };
  return { emph: each(['foot']), trace: null };
}
/** The bones that work hardest in an exercise are drawn a little brighter. From the exercise's main joint only. */
export const emphasisFor = primary => (primary === 'elbow' ? ['humerusL', 'humerusR', 'forearmL', 'forearmR'] : primary === 'shoulder' ? ['torso', 'humerusL', 'humerusR'] : primary === 'hip' ? ['pelvis', 'femurL', 'femurR'] : primary ? ['femurL', 'femurR', 'shankL', 'shankR'] : []);
