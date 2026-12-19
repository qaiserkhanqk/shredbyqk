// Prototype switches outside cycle tracking (js/cycle/flags.js keeps the cycle ones). ALL ON by default since
// 18 Dec 2026 (QK: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included)). A phone can still switch any of them off. Not health data, so plain localStorage under their own key.
export const PROTO_FLAGS = {
  // js/heartbeat.js + js/heart3d.js. ON by default since 17 Dec 2026 (QK: "turn on the heart illustration"); a phone can
  // still switch it off (setProtoFlag). Drawing is paced so it never takes time from the pulse reading (framePace).
  heartIllustration: { default: true, label: 'Beating heart drawing during pulse checks', desc: 'While the camera reads your pulse, a drawn heart moves once for each beat it picks up. It is an illustration, not an image of your heart, and it does not change your numbers.' },
  // js/skin3d.js: 3D cut-away block of scalp (Hair page) and face skin (Skin page), built in code from published
  // measurements (docs/research/skin3d-sources-2026-12-18.md), 18 Dec 2026. Off until QK reviews it.
  skinTissue3D: { default: true, label: '3D skin and scalp cross-section (prototype)', desc: 'Adds a 3D block of skin you can turn, on the Skin and Hair pages, with its layers, hair follicles and glands labelled. It is an illustration, not a picture of your skin.' },
  // js/library-gaps.js: 10 exercises from free-exercise-db (public domain), 17 Dec 2026.
  // js/scalp.js + js/scalp-ui.js: guided scalp photos, QK 17 Dec 2026. Photo estimates only; see the evidence file.
  // js/hearing.js + js/hearing-ui.js: digits-in-noise listening practice (Smits 2013; antiphasic, De Sousa 2020).
  // 19 Dec 2026 (QK final brief §3): OFF for clients. Renamed from hearingCheck so a phone that saved hearingCheck:true
  // under the 18 Dec "all on" default (setProtoFlag writes every switch) does not keep it on. Internal only: the
  // recordings have no norms, so it gives no score, comparison or referral (docs/validation/hearing-plan.md).
  listeningPractice: { default: false, label: 'Listening practice (internal, not a hearing test)', desc: 'Adds a 4-minute digits-in-noise practice on the Eye and ear symptoms page. Needs headphones. It cannot check hearing and shows no score.' },
  scalpScanner: { default: true, label: 'Scalp scanner: guided hair and scalp photos (prototype)', desc: 'Guided photos of your crown, parting, hairline and temples, taken the same way each time, with a slider to compare months. Photos stay on this phone. Its numbers are photo estimates for your own tracking, not a medical reading.' },
  libraryGaps: { default: true, label: 'Extra exercises: pullover, glute-ham raise and more (prototype)', desc: 'Adds 10 common gym exercises the library was missing, with voice guidance. Off until the coaching text is reviewed.' },
  // js/atlas-v2/ (QK Atlas package, 18 Dec 2026): seven educational 3D views opened from one button per screen. Staging
  // only, OFF until acceptance testing and the asset-rights review are done. Also on for one browser tab with ?atlas=1
  // (atlasOn below), so a web preview needs no settings change; the native app has no address bar, so it uses this switch.
  atlasV2: { default: true, label: 'QK Atlas 3D views (staging)', desc: 'Adds one "Explore" button to training, lab, rehab, skin, hair, brain, heart, food and progress screens. It opens educational 3D models. They are illustrations, not pictures of your body, and they change none of your numbers.' },
  // js/twin/ (QK My Body kit, 18 Dec 2026): one "Review my body" button on Progress, a private side-by-side review of the
  // person's own records, plus the six-cue practice in Mind. OFF until QK reviews it and the device checks are done.
  // Turning it on turns nothing else on (3D still follows anatomyViewer and the Atlas switch). docs/twin/INTEGRATION.md.
  bodyReview: { default: true, label: 'Review my body (prototype)', desc: 'Adds one "Review my body" button to Progress: your own steps, sleep, mood, pulse, waist, blood results and workouts side by side, with 7 to 365-day comparisons. Also adds a six-cue attention practice to Mind. Nothing leaves this phone and nothing in your plan changes.' },
  // Twin laboratory brief (QK, 18 Dec 2026), docs/twin/LAB-REPORT.md. All OFF until QK reviews them.
  // twinLab: inside "Review my body" (needs bodyReview): 7-365-day timeline with custom dates and before/after,
  // front/back muscle workload map, coordinated weekly response, monthly story, brain regions and environment details.
  twinLab: { default: true, label: 'Body lab extras in Review my body (prototype)', desc: 'Adds the timeline, the front and back muscle map, one joined-up weekly suggestion, the monthly story and brain regions to Review my body. Needs Review my body on.' },
  // viewerLarge: the shared anatomy viewer gets a larger stage, front/side/back/oblique views, double-tap to show one
  // part, full screen, a name label on the selected part, collapsible controls and a clean report view.
  viewerLarge: { default: true, label: 'Larger anatomy viewer (prototype)', desc: 'The 3D anatomy sheet fills most of the screen, with front, side, back and angled views, double-tap to show one part, full screen and a clean report view.' },
  // kneeModel (name kept for saved settings): articulated drawings of the rehab plan's joint; the knee (femur, tibia,
  // patella, ligaments, menisci) rolls and glides with the
  // bend angle, for knee rehab plans. Educational; waits for physiotherapist review before it can be switched on.
  kneeModel: { default: true, label: 'Articulated joint drawings for rehab (knee, hip, ankle, shoulder, elbow, wrist, back, neck)', desc: 'Shows the joint your rehab plan is about moving through its typical range, with its bones, cartilage, ligaments and tendons named. Educational drawing, not your joint; a physio review is still advised.' },
  // homeCalendar: this week's days on Home, under today's workout (moved 18 Dec so the name of Allah stays first) (QK's brief section 19). Taps open Train on that day.
  homeCalendar: { default: true, label: 'Week calendar on Home (prototype)', desc: 'Shows this week under today\'s workout on Home, with trained days ticked. Tap a day to open it in Train.' },
};
/** QK Atlas gate. ?atlas=1 turns it on for this tab (kept in sessionStorage, because a campaign link cleans the address
 *  bar), ?atlas=0 turns that off; otherwise the atlasV2 switch above decides. Default: off. */
export function atlasOn(loc = globalThis.location, storage = globalThis.localStorage, tab = globalThis.sessionStorage) {
  try {
    const q = new URLSearchParams(loc?.search || '').get('atlas');
    if (q === '1') { try { tab?.setItem('qk_atlas', '1'); } catch {} return true; }
    // ?atlas=0 switches it off for this tab even though it now ships on (18 Dec 2026), and the tab remembers that.
    if (q === '0') { try { tab?.setItem('qk_atlas', '0'); } catch {} return false; }
    const latch = tab?.getItem('qk_atlas');
    if (latch === '1') return true;
    if (latch === '0') return false;
  } catch {}
  return readProtoFlags(storage).atlasV2 === true;
}
/** The "Review my body" gate. Off unless this phone switched it on; never for a known under-18 [J] (the review shows
 *  blood results and body measures, which the app keeps from under-18s elsewhere). */
export function bodyReviewOn(S, storage = globalThis.localStorage) {
  if (readProtoFlags(storage).bodyReview !== true) return false;
  const p = S?.profile || {}, age = +p.age;
  return !(p.ageBand === 'under18' || (age > 0 && age < 18));
}
/** Twin lab extras: only inside Review my body, so they follow its gate (age included). */
export function twinLabOn(S, storage = globalThis.localStorage) { return bodyReviewOn(S, storage) && readProtoFlags(storage).twinLab === true; }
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
