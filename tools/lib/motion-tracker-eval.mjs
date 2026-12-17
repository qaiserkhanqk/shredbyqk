// Tracker switching (js/arlive.js pickTracker + js/tracker-table.js) against an expected policy written out
// separately here, so a table edit that breaks the policy shows up as a mismatch.
//
// Expected policy (QK, 2026-12-10 "smart default", restated):
//  - ARKit 3D only for standing, whole-body movements filmed with the rear camera, live, on a supported phone that is
//    not hot and with the Settings switch off: squat, lunge, hinge (rdl) and Olympic pull patterns, standing presses;
//    jump, landing, single-leg squat, sprint and bowling screens; the 3D Lab screen; hop and drop-landing range tests.
//  - Standard for everything else: floor, bench, seated, close-up and single-joint work, every other range test,
//    and any device rule (unsupported phone, selfie camera, a clip or demo, a hot phone, the Settings switch).
import { pickTracker, fallbackReason } from '../../js/arlive.js';
import { TRACKER_TABLE } from '../../js/tracker-table.js';
import { LIBRARY, exFor } from '../../js/library.js';
import { standingFor, EXERCISES } from '../../js/exercises.js';
import { ROM_TESTS } from '../../js/rom.js';

const ARKIT_PATTERNS = new Set(['squat', 'lunge', 'rdl', 'olyPull']);
const ARKIT_MODES = new Set(['jump', 'land', 'sls', 'sprint', 'bowl', 'c_cmj', 'c_hops', 'c_slHop', 'c_chk_bowlSide', 'c_chk_sprint', 'c_chk_landSide', 'c_chk_lunge', 'c_chk_punch']);
const ARKIT_ROM = new Set(['hop', 'landingFPPA']);
const DEVICES = [
  { name: 'supported', o: { support: { supported: true, thermal: 'nominal' } }, ok: true },
  { name: 'unsupported', o: { support: { supported: false } }, ok: false },
  { name: 'no plugin', o: { support: null }, ok: false },
  { name: 'selfie camera', o: { support: { supported: true }, facing: 'user' }, ok: false },
  { name: 'clip', o: { support: { supported: true }, source: 'file' }, ok: false },
  { name: 'hot', o: { support: { supported: true, thermal: 'serious' } }, ok: false },
  { name: 'warm', o: { support: { supported: true, thermal: 'fair' } }, ok: true },
  { name: 'setting on', o: { support: { supported: true }, prefs: { standardTracking: true } }, ok: false },
];

export function evalTracker() {
  const cases = [];
  const add = (name, want, got) => cases.push({ case: name, want, got, ok: want === got });
  // Live coach, every library exercise with a camera pattern.
  for (const item of LIBRARY.filter(x => x.pattern)) {
    const ex = exFor(item.id); if (!ex) continue;
    const press = ex.patternKey === 'press';
    const body = ARKIT_PATTERNS.has(ex.patternKey) || (press && standingFor(ex));
    for (const d of DEVICES) add(`form ${item.id} / ${d.name}`, body && d.ok ? 'arkit' : 'standard', pickTracker({ mode: 'form', ex, ...d.o }).tracker);
  }
  for (const m of [...ARKIT_MODES, 'gait', 'bodymap', 'c_fly10', 'c_s505', 'c_nordic']) for (const d of DEVICES)
    add(`mode ${m} / ${d.name}`, ARKIT_MODES.has(m) && d.ok ? 'arkit' : 'standard', pickTracker({ mode: m, ...d.o }).tracker);
  for (const id of Object.keys(ROM_TESTS)) for (const d of DEVICES)
    add(`rom ${id} / ${d.name}`, ARKIT_ROM.has(id) && d.ok ? 'arkit' : 'standard', pickTracker({ mode: 'rom', romId: id, ...d.o }).tracker);
  // Coverage: every camera pattern and range test has its own line in the table (no silent default).
  const gaps = [...Object.keys(EXERCISES).filter(k => !TRACKER_TABLE['pattern:' + k]).map(k => 'pattern:' + k),
    ...Object.keys(ROM_TESTS).filter(k => !TRACKER_TABLE['rom:' + k]).map(k => 'rom:' + k)];
  // Fallback: lost body, nothing found, errors, heat.
  const fb = [
    ['body lost 1.2 s', fallbackReason({ startedAt: 0, lastFrameAt: 3800 }, 5000), 'lost'],
    ['body lost 0.5 s', fallbackReason({ startedAt: 0, lastFrameAt: 4500 }, 5000), null],
    ['nobody 9 s', fallbackReason({ startedAt: 0, lastFrameAt: null }, 9000), 'nobody'],
    ['nobody 3 s', fallbackReason({ startedAt: 0, lastFrameAt: null }, 3000), null],
    ['session error', fallbackReason({ startedAt: 0, lastFrameAt: 900, failed: true }, 1000), 'failed'],
    ['hot', fallbackReason({ startedAt: 0, lastFrameAt: 900, thermal: 'critical' }, 1000), 'hot'],
    ['app hidden', fallbackReason({ startedAt: 0, lastFrameAt: 100, hidden: true }, 9000), null],
  ];
  for (const [name, got, want] of fb) add(`fallback ${name}`, want, got);
  const bad = cases.filter(c => !c.ok);
  return { total: cases.length, ok: cases.length - bad.length, bad, gaps };
}
