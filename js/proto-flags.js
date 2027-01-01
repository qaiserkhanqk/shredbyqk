// Prototype switches outside cycle tracking (js/cycle/flags.js keeps the cycle ones). ALL ON by default since
// 18 Dec 2026 (QK: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included)). Atlas and the skin cross-section were retired on 19 Dec 2026 (RETIRED_FLAGS). A phone can still switch any of them off. Not health data, so plain localStorage under their own key.
export const PROTO_FLAGS = {
  // js/heartbeat.js + js/heart3d.js. ON by default since 17 Dec 2026 (QK: "turn on the heart illustration"); a phone can
  // still switch it off (setProtoFlag). Drawing is paced so it never takes time from the pulse reading (framePace).
  heartIllustration: { default: true, label: 'Beating heart drawing during pulse checks', desc: 'While the camera reads your pulse, a drawn heart moves once for each beat it picks up. It is an illustration, not an image of your heart, and it does not change your numbers.' },
  // js/library-gaps.js: 10 exercises from free-exercise-db (public domain), 17 Dec 2026.
  // js/scalp.js + js/scalp-ui.js: guided scalp photos, QK 17 Dec 2026. Photo estimates only; see the evidence file.
  // js/hearing.js + js/hearing-ui.js: digits-in-noise listening practice (Smits 2013; antiphasic, De Sousa 2020).
  // History: 19 Dec 2026 (QK final brief §3) it was switched OFF for clients and renamed from hearingCheck, so a phone
  // that saved hearingCheck:true under the 18 Dec "all on" default did not keep it on. 20 Dec 2026: QK "Turn on
  // everything", so it is ON by default again and clients see it. 25 Dec 2026 (Digital Twin brief, requirement 20):
  // this note and the label now say what the switch does (they still said "off for clients" and "internal").
  // What it is: practice only. The recordings have no norms, so it gives no score, comparison or referral
  // (docs/validation/hearing-plan.md), and it is never a clinical hearing test. It opens only when no urgent eye or
  // ear answer is open and the sudden-hearing question has an explicit No (js/senses.js listeningGate).
  // js/urdu-pause.js: Urdu screens, the Urdu coaching voice and the language choices. OFF since 30 Dec 2026 (QK: "Yes, pause Urdu").
  urduScreens: { default: false, label: 'Urdu screens (paused)', desc: 'Shows the Urdu button and language choices again. The Urdu has not been read by a native reader yet.' },
  listeningPractice: { default: true, /* 20 Dec 2026: QK "Turn on everything" */ label: 'Listening practice (practice only, not a hearing test)', desc: 'Adds a 4-minute digits-in-noise practice on the Eye and ear symptoms page. Needs headphones. It cannot check hearing and shows no score.' },
  scalpScanner: { default: true, label: 'Scalp scanner: guided hair and scalp photos (prototype)', desc: 'Guided photos of your crown, parting, hairline and temples, taken the same way each time, with a slider to compare months. Photos stay on this phone. Its numbers are photo estimates for your own tracking, not a medical reading.' },
  // js/onescan.js + js/onescan-ui.js (QK, 31 Dec 2026: "Build step 1"): posture, face and hair in one scan. The separate scans stay.
  oneScan: { default: true, label: 'One Scan: posture, face and hair in one go (prototype)', desc: 'Adds a "Full scan" button to Longevity. One start, a voice that leads, and one Save that puts each result in its own section.' },
  libraryGaps: { default: true, label: 'Extra exercises: pullover, glute-ham raise and more (prototype)', desc: 'Adds 10 common gym exercises the library was missing, with voice guidance. Off until the coaching text is reviewed.' },
  // js/twin/ (QK My Body kit, 18 Dec 2026): one "Review my body" button on Progress, a private side-by-side review of the
  // person's own records, plus the six-cue practice in Mind. OFF until QK reviews it and the device checks are done.
  // Turning it on turns nothing else on (3D still follows anatomyViewer). docs/twin/INTEGRATION.md.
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
/** QK Atlas and the skin/scalp cross-section are retired for clients (QK final brief, 19 Dec 2026). Their old switch names
 *  are listed here so start-up can delete them from a phone that saved them; readProtoFlags ignores unknown names anyway. */
export const RETIRED_FLAGS = Object.freeze(['atlasV2', 'skinTissue3D']);
/** Always false: no saved switch, ?atlas=1 link, sessionStorage latch or cached module can bring the retired viewer back.
 *  Kept as a function so an old caller that still imports it gets "off" instead of an error. */
export function atlasOn() { return false; }
/** Start-up clean-up: drops retired switches from saved flags and the old ?atlas=1 tab latch. Never throws. */
export function retireLegacyFlags(storage = globalThis.localStorage, tab = globalThis.sessionStorage) {
  try {
    const raw = storage?.getItem(PROTO_KEY);
    if (raw) {
      const saved = JSON.parse(raw) || {};
      if (RETIRED_FLAGS.some(k => k in saved)) { for (const k of RETIRED_FLAGS) delete saved[k]; storage.setItem(PROTO_KEY, JSON.stringify(saved)); }
    }
  } catch { /* storage blocked or unreadable: readProtoFlags ignores the old names anyway */ }
  try { tab?.removeItem('qk_atlas'); } catch { /* blocked */ }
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
