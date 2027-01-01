// Each athlete's own movement signature.
// Two people run, bowl and lift differently, and both can be right. So the app does not judge an athlete against a
// textbook body. It learns that athlete's own numbers for each movement (their step rate, their front-knee angle at
// release, their squat depth), how much those numbers wobble from one recording to the next, and then flags only a
// change that is bigger than the wobble. This is how a performance lab works: track the athlete against themselves.
//
// The numbers:
//   - baseline: the median of their earlier recordings of that metric (at least 3)
//   - noise: how much the metric varies between recordings when nothing has changed (typical error). It comes from
//     the athlete's own repeat recordings, with a floor from the camera's known error (CAMERA_FLOOR below).
//   - a real change: a new value further from the baseline than 2 x noise x 1.4 (the "minimal detectable change"
//     at 95%: 1.96 x sqrt(2) x typical error, Weir 2005). Smaller differences are reported as "no real change".
// Phone-camera angles are good to a few degrees in the plane the camera faces, and worse for twisting and for
// front-on angles; the floors below say so per kind of measure. Pure, unit tested (tests/signature.test.mjs).

/** The smallest error the camera itself brings, by kind of measure (so a lucky quiet week can't make noise look like zero). */
// Side-view angles from phone video carry about 4–8° of error in validation studies (PMIDs 42936283, 36680411), so the
// floor is 5°. Front-view hip and pelvis angles from one camera have poor validity (PMID 32066107), so their floor is
// wide and the app calls them a rough guide.
export const CAMERA_FLOOR = Object.freeze({ angleSide: 5, angleFront: 8, angle3d: 5, cadence: 2, timeMs: 17, pct: 3, cm: 2, speed: 0.15, ratio: 0.03 });
export const MIN_BASELINE = 3;
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// Spread that ignores a few odd readings: 1.4826 x the median distance from the median (equals the SD for bell-shaped data).
const sd = a => { if (a.length < 2) return 0; const m = median(a); return 1.4826 * median(a.map(v => Math.abs(v - m))); };
const r1 = v => Math.round(v * 10) / 10;

/**
 * What the app tracks for each movement. better: 'higher' | 'lower' | null (null = neither is better: it is their style).
 * watch: a change in this direction is worth a look (tiredness or a niggle often shows here first).
 */
export const METRICS = Object.freeze({
  run: [
    { id: 'cadence', label: 'Step rate', unit: 'steps/min', kind: 'cadence', better: null, watch: 'down' },
    { id: 'overstride', label: 'Foot landing ahead of the hips', unit: 'cm', kind: 'cm', better: null, watch: 'up' },
    { id: 'kneeContact', label: 'Knee bend at landing', unit: '°', kind: 'angleSide', better: null, watch: 'down' },
    { id: 'trunkLean', label: 'Forward lean', unit: '°', kind: 'angleSide', better: null, watch: 'up' },
    { id: 'pelvicDrop', label: 'Hip drop', unit: '°', kind: 'angleFront', better: 'lower', watch: 'up' },
    { id: 'asymmetry', label: 'Left–right difference', unit: '%', kind: 'pct', better: 'lower', watch: 'up' },
  ],
  bowl: [
    { id: 'kneeFFC', label: 'Front knee at landing', unit: '°', kind: 'angleSide', better: null, watch: 'down' },
    { id: 'kneeRelease', label: 'Front knee at release', unit: '°', kind: 'angleSide', better: null, watch: 'down' },
    { id: 'trunkSide', label: 'Side bend at release', unit: '°', kind: 'angleFront', better: 'lower', watch: 'up' },
  ],
  jump: [{ id: 'height', label: 'Jump height', unit: 'cm', kind: 'cm', better: 'higher', watch: 'down' }],
  land: [{ id: 'kneeIn', label: 'Knee moving inwards on landing', unit: '°', kind: 'angleFront', better: 'lower', watch: 'up' }, { id: 'asymmetry', label: 'Left–right difference', unit: '°', kind: 'angleFront', better: 'lower', watch: 'up' }],
  squat: [{ id: 'depth', label: 'Depth', unit: '°', kind: 'angleSide', better: null, watch: 'down' }, { id: 'barDrift', label: 'Bar path drift', unit: 'cm', kind: 'cm', better: 'lower', watch: 'up' }],
});

/** Add one recording: values = { metricId: number }. Keeps the last 60 per movement. */
export function record(sig, movement, values, { at = Date.now(), setup = null } = {}) {
  const clean = Object.fromEntries(Object.entries(values || {}).filter(([, v]) => Number.isFinite(v)));
  if (!Object.keys(clean).length) return sig || {};
  const s = { ...(sig || {}) }; s[movement] = [...(s[movement] || []), { at, setup, v: clean }].slice(-60);
  return s;
}

/** The athlete's own baseline and noise for one metric, from the recordings before `upTo` (default: all but the last). */
export function baseline(sig, movement, metricId, { exclude = 1 } = {}) {
  const def = (METRICS[movement] || []).find(m => m.id === metricId), all = (sig?.[movement] || []).map(r => r.v[metricId]).filter(Number.isFinite);
  const prior = exclude ? all.slice(0, -exclude) : all;
  if (prior.length < MIN_BASELINE) return { ready: false, n: prior.length, need: MIN_BASELINE - prior.length };
  const recent = prior.slice(-8), floor = CAMERA_FLOOR[def?.kind] ?? 0, noise = Math.max(floor, sd(recent));
  return { ready: true, n: prior.length, value: r1(median(recent)), noise: r1(noise), mdc: r1(1.96 * Math.SQRT2 * noise), floor };
}

/**
 * Compare the newest recording with the athlete's own baseline.
 * @returns [{ id, label, unit, value, baseline, diff, real, direction, verdict, text }]
 */
export function compare(sig, movement) {
  const recs = sig?.[movement] || [], last = recs[recs.length - 1]; if (!last) return [];
  return (METRICS[movement] || []).filter(m => Number.isFinite(last.v[m.id])).map(m => {
    const b = baseline(sig, movement, m.id), value = r1(last.v[m.id]);
    if (!b.ready) return { id: m.id, label: m.label, unit: m.unit, value, real: false, learning: true, text: `${m.label}: ${value} ${m.unit}. Learning your normal: ${b.need} more recording${b.need === 1 ? '' : 's'}.` };
    const diff = r1(value - b.value), real = Math.abs(diff) > b.mdc, dir = diff > 0 ? 'up' : 'down';
    let verdict = 'same';
    if (real) verdict = m.better ? ((m.better === 'higher') === (diff > 0) ? 'better' : 'worse') : (m.watch === dir ? 'watch' : 'changed');
    const text = !real ? `${m.label}: ${value} ${m.unit}. Your normal is ${b.value}; a difference of ${Math.abs(diff)} is within the camera's and your own variation (±${b.mdc}).`
      : `${m.label}: ${value} ${m.unit}, ${Math.abs(diff)} ${dir === 'up' ? 'above' : 'below'} your normal of ${b.value}. That is more than your usual variation (±${b.mdc})${verdict === 'better' ? ': a real improvement.' : verdict === 'worse' || verdict === 'watch' ? '. Worth a look: tiredness, a niggle or a changed technique often shows here first.' : '. Your technique has changed here.'}`;
    return { id: m.id, label: m.label, unit: m.unit, value, baseline: b.value, mdc: b.mdc, diff, real, direction: dir, verdict, text };
  });
}

/** A change that keeps showing: the same metric outside its range, in the same direction, in 2 of the last 3 recordings. */
export function trends(sig, movement) {
  const recs = sig?.[movement] || []; if (recs.length < MIN_BASELINE + 3) return [];
  const out = [];
  for (const m of METRICS[movement] || []) {
    const vals = recs.map(r => r.v[m.id]).filter(Number.isFinite); if (vals.length < MIN_BASELINE + 3) continue;
    const base = vals.slice(0, -3).slice(-8), b = median(base), noise = Math.max(CAMERA_FLOOR[m.kind] ?? 0, sd(base)), mdc = 1.96 * Math.SQRT2 * noise;
    const last3 = vals.slice(-3), up = last3.filter(v => v - b > mdc).length, down = last3.filter(v => b - v > mdc).length;
    if (up >= 2 || down >= 2) out.push({ id: m.id, label: m.label, direction: up >= 2 ? 'up' : 'down', from: r1(b), to: r1(median(last3)), unit: m.unit, better: m.better ? (m.better === 'higher') === (up >= 2) : null });
  }
  return out;
}

/** How sure the camera can be about one kind of measure, in plain words. */
export const confidence = kind => ({ angleSide: 'Side-on angles: about ±5° on a phone, so small differences mean nothing.', angleFront: 'Front-on hip and knee angles from one camera are a rough guide only: about ±8°, and they shift if the camera is not square to you.', angle3d: 'Two-camera 3D angles: about ±5°.', cadence: 'Step rate: within about 2 steps a minute.', timeMs: 'Timing: one video frame, about 17 ms at 60 frames a second and 4 ms in 240 slow motion.', cm: 'Distances: about ±2 cm once your height is set.', pct: 'Left–right difference: about ±3 points.' }[kind] || '');

/** Recording advice that actually reduces error (resolution matters less than these). */
export const RECORD_WELL = Object.freeze([
  'Frame rate first: use slow motion (120 or 240 frames a second) for bowling, sprinting, kicking and striking.',
  'Camera still, on a tripod or leaning on something, at hip height, 3 to 5 metres away, square to you.',
  'Whole body in the frame for the whole movement. Good light, plain background, fitted clothes.',
  'Two angles at once (side and front) for 3D. Same frame rate on both phones.',
  'Same spot, same camera, same shoes each time: your numbers are compared with your own.',
  'Film 3 or more good attempts. One attempt is a snapshot; several show your normal.',
]);
