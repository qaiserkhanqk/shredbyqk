// Which body tracker each camera screen uses by default (QK, 2026-12-10, "smart default").
// 'arkit'    = Apple ARKit live 3D body tracking (rear camera, A12 or newer; LiDAR leg length on Pro phones).
// 'standard' = the current tracking: MediaPipe 2D on the camera, Apple Vision on a clip, or the phone's motion sensor.
// The person never chooses. js/arlive.js pickTracker() reads this table, then applies the device rules (unsupported
// phone, front camera, hot phone, the Settings switch "Use standard tracking"). Tune a screen by changing ONE line here.
// A screen moves to 'arkit' only after the side-by-side comparison (Settings → App health → compare trackers) has
// been run on it.
//
// Keys, most specific first:  ex:<exercise id>  →  pattern:<movement pattern>  →  rom:<range test id>  →
//                             mode:<camera mode>  →  screen:<screen>
export const TRACKER_TABLE = {
  // Live coach, by movement pattern (js/exercises.js). Standing, full-body lifts → 3D.
  'pattern:squat': 'arkit',        // squats, goblet, front, split-stance variants that use the squat pattern
  'pattern:lunge': 'arkit',        // lunges and split squats
  'pattern:rdl': 'arkit',          // deadlifts, RDLs, good mornings
  'pattern:olyPull': 'arkit',      // cleans, snatches, high pulls (standing)
  'pattern:press': 'arkit-standing', // standing overhead presses → 3D; seated / bench / machine presses → standard
  // Floor, lying, seated, bench or close-up patterns stay standard.
  'pattern:hipThrust': 'standard', 'pattern:legRaise': 'standard', 'pattern:torsoCurl': 'standard', 'pattern:plank': 'standard',
  'pattern:pushUp': 'standard', 'pattern:bench': 'standard', 'pattern:dip': 'standard', 'pattern:fly': 'standard',
  'pattern:vPull': 'standard', 'pattern:row': 'standard', 'pattern:curl': 'standard', 'pattern:triExt': 'standard',
  'pattern:raise': 'standard', 'pattern:calf': 'standard', 'pattern:kneeExt': 'standard', 'pattern:kneeFlex': 'standard',

  // Rehab range-of-motion and clinic tests (js/rom.js): close-up single joints, lying or seated → standard.
  'rom:shoulderER': 'standard', 'rom:shoulderIR': 'standard', 'rom:wristFlexion': 'standard', 'rom:wristExtension': 'standard',
  'rom:shoulderFlexion': 'standard', 'rom:shoulderAbduction': 'standard', 'rom:trunkFlexion': 'standard', 'rom:trunkExtension': 'standard',
  'rom:kneeFlexion': 'standard', 'rom:kneeExtension': 'standard', 'rom:ankleDorsiflexion': 'standard', 'rom:hipFlexion': 'standard',
  'rom:hipExtension': 'standard', 'rom:chairStand30': 'standard', 'rom:calfRaiseEndurance': 'standard',
  'rom:hipInternalRotation': 'standard', 'rom:thoracicRotation': 'standard', // seated / kneeling, close-up
  'rom:hop': 'arkit',              // hop for distance: a jump
  'rom:landingFPPA': 'arkit',      // box drop landing: a jump

  // Test screens (the camera "mode" in js/app.js).
  'mode:jump': 'arkit',            // countermovement jump test
  'mode:land': 'arkit',            // landing test
  'mode:sls': 'arkit',             // single-leg squat knee test
  'mode:sprint': 'arkit',          // sprint through the picture
  'mode:bowl': 'arkit',            // bowling action check (athlete test)
  'mode:gait': 'standard',         // walking / running gait: not in the 3D list yet
  'mode:bodymap': 'standard',      // map my body: includes floor and reach steps
  'mode:rom': 'standard',          // any range test not listed above
  // Athlete Combine (js/combine/): tests and screens.
  'mode:c_cmj': 'arkit', 'mode:c_hops': 'arkit', 'mode:c_slHop': 'arkit',
  'mode:c_fly10': 'standard',      // needs taps on the video picture to place the cones (2D only for now)
  'mode:c_s505': 'standard',       // same: cone tap on the video picture
  'mode:c_nordic': 'standard',     // kneeling, falls to the floor
  'mode:c_chk_bowlSide': 'arkit', 'mode:c_chk_sprint': 'arkit', 'mode:c_chk_landSide': 'arkit', 'mode:c_chk_lunge': 'arkit', 'mode:c_chk_punch': 'arkit',
  'mode:c_': 'arkit',              // any other Combine test (prefix match)

  // Other screens.
  'screen:lab3d': 'arkit',         // 3D Lab: Apple 3D pose on a clip recorded here, LiDAR depth used automatically
  'screen:skin': 'standard', 'screen:hair': 'standard', 'screen:pulse': 'standard', 'screen:food': 'standard',
};

/** The table's answer for one screen: 'arkit' | 'arkit-standing' | 'standard' (unknown screens: 'standard'). */
export function tableEntry({ mode = null, exId = null, pattern = null, romId = null, screen = null } = {}, table = TRACKER_TABLE) {
  if (screen) return table['screen:' + screen] || 'standard';
  if (mode === 'form') return (exId && table['ex:' + exId]) || (pattern && table['pattern:' + pattern]) || 'standard';
  if (mode === 'rom') return (romId && table['rom:' + romId]) || table['mode:rom'] || 'standard';
  if (mode && table['mode:' + mode]) return table['mode:' + mode];
  if (mode && mode.startsWith('c_')) return table['mode:c_'] || 'standard';
  return 'standard';
}
