// Prototype switches outside cycle tracking (js/cycle/flags.js keeps the cycle ones). OFF by default until QK
// reviews them, except heartIllustration, which QK switched on for everyone on 17 Dec 2026. Not health data, so plain localStorage under their own key.
export const PROTO_FLAGS = {
  // js/heartbeat.js + js/heart3d.js. ON by default since 17 Dec 2026 (QK: "turn on the heart illustration"); a phone can
  // still switch it off (setProtoFlag). Drawing is paced so it never takes time from the pulse reading (framePace).
  heartIllustration: { default: true, label: 'Beating heart drawing during pulse checks', desc: 'While the camera reads your pulse, a drawn heart moves once for each beat it picks up. It is an illustration, not an image of your heart, and it does not change your numbers.' },
  // js/skin3d.js: 3D cut-away block of scalp (Hair page) and face skin (Skin page), built in code from published
  // measurements (docs/research/skin3d-sources-2026-12-18.md), 18 Dec 2026. Off until QK reviews it.
  skinTissue3D: { default: false, label: '3D skin and scalp cross-section (prototype)', desc: 'Adds a 3D block of skin you can turn, on the Skin and Hair pages, with its layers, hair follicles and glands labelled. It is an illustration, not a picture of your skin.' },
  // js/library-gaps.js: 10 exercises from free-exercise-db (public domain), 17 Dec 2026.
  // js/scalp.js + js/scalp-ui.js: guided scalp photos, QK 17 Dec 2026. Photo estimates only; see the evidence file.
  scalpScanner: { default: false, label: 'Scalp scanner: guided hair and scalp photos (prototype)', desc: 'Guided photos of your crown, parting, hairline and temples, taken the same way each time, with a slider to compare months. Photos stay on this phone. Its numbers are photo estimates for your own tracking, not a medical reading.' },
  libraryGaps: { default: false, label: 'Extra exercises: pullover, glute-ham raise and more (prototype)', desc: 'Adds 10 common gym exercises the library was missing, with voice guidance. Off until the coaching text is reviewed.' },
};
export const PROTO_KEY = 'shred_proto_flags_v1';
export function readProtoFlags(storage = globalThis.localStorage) {
  let saved = {}; try { saved = JSON.parse(storage?.getItem(PROTO_KEY) || '{}') || {}; } catch { saved = {}; }
  return Object.fromEntries(Object.entries(PROTO_FLAGS).map(([k, d]) => [k, typeof saved[k] === 'boolean' ? saved[k] : d.default]));
}
export function setProtoFlag(name, on, storage = globalThis.localStorage) {
  if (!(name in PROTO_FLAGS)) throw new Error('unknown flag');
  const f = readProtoFlags(storage); f[name] = !!on;
  try { storage.setItem(PROTO_KEY, JSON.stringify(f)); } catch { /* storage blocked: stays in memory only */ }
  return f;
}
