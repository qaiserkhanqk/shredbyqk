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
  // js/hearing.js + js/hearing-ui.js: digits-in-noise hearing check (Smits 2013; antiphasic, De Sousa 2020), 18 Dec 2026.
  // Off until QK reviews it: the recordings are not normed like the published versions (see hearing.js).
  hearingCheck: { default: false, label: 'Hearing in noise check (prototype)', desc: 'Adds a 4-minute check on the Mouth, eyes and ears page: three digits in a hiss through headphones, repeated until the app finds the level where you hear half of them. Compared with your own earlier runs. Not a hearing test.' },
  scalpScanner: { default: false, label: 'Scalp scanner: guided hair and scalp photos (prototype)', desc: 'Guided photos of your crown, parting, hairline and temples, taken the same way each time, with a slider to compare months. Photos stay on this phone. Its numbers are photo estimates for your own tracking, not a medical reading.' },
  libraryGaps: { default: false, label: 'Extra exercises: pullover, glute-ham raise and more (prototype)', desc: 'Adds 10 common gym exercises the library was missing, with voice guidance. Off until the coaching text is reviewed.' },
  // js/twin/ (QK My Body kit, 18 Dec 2026): one "Review my body" button on Progress, a private side-by-side review of the
  // person's own records, plus the six-cue practice in Mind. OFF until QK reviews it and the device checks are done.
  // Turning it on turns nothing else on (3D still follows anatomyViewer and the Atlas switch). docs/twin/INTEGRATION.md.
  bodyReview: { default: false, label: 'Review my body (prototype)', desc: 'Adds one "Review my body" button to Progress: your own steps, sleep, mood, pulse, waist, blood results and workouts side by side, with 7 to 365-day comparisons. Also adds a six-cue attention practice to Mind. Nothing leaves this phone and nothing in your plan changes.' },
};
/** The "Review my body" gate. Off unless this phone switched it on; never for a known under-18 [J] (the review shows
 *  blood results and body measures, which the app keeps from under-18s elsewhere). */
export function bodyReviewOn(S, storage = globalThis.localStorage) {
  if (readProtoFlags(storage).bodyReview !== true) return false;
  const p = S?.profile || {}, age = +p.age;
  return !(p.ageBand === 'under18' || (age > 0 && age < 18));
}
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
