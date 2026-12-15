// Frame timing truth for one or two Performance Lab recordings (QK movement brief, scenarios P01 and P02).
// A phone may say "60 fps" while handing over 30 real pictures, drop frames when it warms up, or start two phones at
// slightly different moments. These functions report what the frames actually are, and withhold any metric the
// timing cannot support, one metric at a time, so the rest of the report survives.
// Pure functions: no DOM, storage or clock reads. Timestamps are never altered: every result keeps the caller's arrays.
// Thresholds marked [J] are our judgement; none are taken from a published standard.

const DUP_MS = 0.5;        // [J] two frames closer than half a millisecond are the same picture
const GAP_X = 1.5;         // [J] an interval over 1.5 × the usual one means at least one frame went missing
const VAR_CV = 0.15;       // [J] interval spread (coefficient of variation) above which the frame rate is called variable
const HIGH_SPEED_OK = 0.9; // [J] a high-speed check runs when the real rate is at least 90 % of what it needs
const FPS_RATIO = 0.05;    // [J] two cameras more than 5 % apart in frame rate count as unequal
const DRIFT_FRAMES = 1;    // [J] clocks drifting more than one frame over the clip break alignment
const SYNC_FRAMES = 1;     // [J] a clock sync looser than one frame is not good enough to line frames up
const REPROJ_PX = 3;       // [J] calibration with a mean reprojection error above 3 pixels is not used for 3D
const DROP_3D = 0.05;      // [J] more than 5 % of frames missing in either view withholds 3D joint angles

const fin = v => v != null && Number.isFinite(+v);
const median = a => { const s = a.filter(fin).map(Number).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const round1 = v => Math.round(v * 10) / 10;

/** Accepts plain numbers or { t, dup } objects; returns [{ t, dup }] without touching the input. */
const norm = ts => (Array.isArray(ts) ? ts : []).map(x => (typeof x === 'object' && x !== null ? { t: +x.t, dup: !!x.dup } : { t: +x, dup: false }));

/**
 * What the frames really are. timestampsMs: numbers, or { t, dup } where dup marks a frame the encoder repeated.
 * Returns { assessed, nominalHz, effectiveHz, duplicates, dropped, variable, frames, unique, durationMs, reason? }.
 * effectiveHz counts unique pictures only, so a 30 fps clip padded to "60" reports about 30, never 60.
 */
export function effectiveRate(timestampsMs) {
  const f = norm(timestampsMs), frames = f.length;
  const none = reason => ({ assessed: false, nominalHz: null, effectiveHz: null, duplicates: null, dropped: null, variable: null, frames, unique: null, durationMs: null, reason });
  if (frames < 2 || f.some(x => !fin(x.t))) return none(frames < 2 ? 'Too few frames to read the timing.' : 'Some frames have no time stamp, so the timing was not assessed.');
  // Container intervals (what the file claims) and unique pictures (what the camera saw).
  const raw = []; for (let i = 1; i < frames; i++) raw.push(f[i].t - f[i - 1].t);
  const uniq = [f[0].t]; let duplicates = 0;
  for (let i = 1; i < frames; i++) { if (f[i].dup || Math.abs(f[i].t - uniq[uniq.length - 1]) < DUP_MS) duplicates++; else uniq.push(f[i].t); }
  const nominalInt = median(raw.filter(d => d >= DUP_MS));
  const ui = []; for (let i = 1; i < uniq.length; i++) ui.push(uniq[i] - uniq[i - 1]);
  const usual = median(ui);
  const durationMs = f[frames - 1].t - f[0].t;
  if (!(durationMs > 0) || !usual) return none('All frames share one time stamp, so the timing was not assessed.');
  let dropped = 0; const steady = [];
  for (const d of ui) { if (d > GAP_X * usual) dropped += Math.max(1, Math.round(d / usual) - 1); else steady.push(d); }
  const mean = steady.reduce((s, d) => s + d, 0) / (steady.length || 1);
  const sd = Math.sqrt(steady.reduce((s, d) => s + (d - mean) ** 2, 0) / (steady.length || 1));
  const nominalHz = nominalInt ? 1000 / nominalInt : null;
  // Unique pictures over the clip's length: a repeated frame adds nothing, so padding can never raise this.
  const effectiveHz = (uniq.length - 1) / (durationMs / 1000);
  return { assessed: true, nominalHz: round1(nominalHz), effectiveHz: round1(effectiveHz), duplicates, dropped, variable: mean > 0 ? sd / mean > VAR_CV : false, frames, unique: uniq.length, durationMs };
}

/** May a metric that needs requiredHz run on this recording? { ok, reason } */
export function highSpeedOk(rateInfo, requiredHz) {
  if (!fin(requiredHz) || requiredHz <= 0) return { ok: true, reason: null };
  if (!rateInfo?.assessed || !fin(rateInfo.effectiveHz)) return { ok: false, reason: `The frame timing could not be read, so this check (which needs ${requiredHz} frames a second) was not run.` };
  if (rateInfo.effectiveHz >= requiredHz * HIGH_SPEED_OK) return { ok: true, reason: null };
  return { ok: false, reason: `Recorded at about ${Math.round(rateInfo.effectiveHz)} frames a second; this check needs ${requiredHz}.` };
}

export const FAULT_TEXT = {
  'fps-mismatch': 'The two cameras recorded at different frame rates.',
  'offset-unknown': 'There is no shared clock or sync event, so the two videos cannot be lined up. Starting both at once is not enough on its own.',
  'sync-loose': 'The clock sync between the phones was looser than one frame.',
  'drift': 'The two clocks drifted apart by more than a frame during the clip.',
  'views-same': 'Both videos are labelled as the same camera position.',
  'views-swapped': 'The camera positions look swapped.',
  'views-unexpected': 'The camera positions are not the ones this test expects.',
  'missing-frames-a': 'Frames are missing from the first video.',
  'missing-frames-b': 'Frames are missing from the second video.',
  'calib-invalid': 'The camera calibration is missing or not good enough for 3D.',
  'timing-a': 'The first video’s frame timing could not be read.',
  'timing-b': 'The second video’s frame timing could not be read.',
};
const ALIGN_FAULTS = new Set(['fps-mismatch', 'offset-unknown', 'sync-loose', 'drift', 'views-same', 'views-swapped', 'views-unexpected', 'timing-a', 'timing-b']);

const syncList = v => (Array.isArray(v) ? v : fin(v) ? [v] : []).filter(fin).map(Number);

/**
 * Two views of one movement. a, b: { view, timestampsMs, fps?, syncEventMs? (number or list, in that video's own
 * time), clockOffsetMs? (b's clock minus a's), syncMs? (uncertainty of that offset), calib?: { ok, reprojPx } }.
 * opts.expectedViews: [viewA, viewB]. Returns { aligned, offsetMs, faults, reasons, gates, rates, preservedTimestamps }.
 * A shared start command alone never counts as alignment: a measured clock offset or a sync event is needed.
 */
export function pairSync(a = {}, b = {}, opts = {}) {
  const faults = [];
  const ra = effectiveRate(a.timestampsMs), rb = effectiveRate(b.timestampsMs);
  if (!ra.assessed) faults.push('timing-a');
  if (!rb.assessed) faults.push('timing-b');
  const fa = fin(a.fps) ? +a.fps : ra.effectiveHz, fb = fin(b.fps) ? +b.fps : rb.effectiveHz;
  if (fin(fa) && fin(fb) && Math.abs(fa / fb - 1) > FPS_RATIO) faults.push('fps-mismatch');
  // Real picture rate decides what "one frame" means for drift and sync.
  const slowHz = [ra.effectiveHz, rb.effectiveHz, fa, fb].filter(fin).reduce((m, v) => Math.min(m, v), Infinity);
  const frameMs = Number.isFinite(slowHz) && slowHz > 0 ? 1000 / slowHz : null;
  // Offset: a measured clock offset, or a sync event seen in both videos.
  const clock = [b.clockOffsetMs, a.clockOffsetMs].find(fin);
  const syncMs = [b.syncMs, a.syncMs].find(fin);
  const ea = syncList(a.syncEventMs), eb = syncList(b.syncEventMs);
  let offsetMs = null;
  if (fin(clock) && !(fin(syncMs) && syncMs < 0)) {
    offsetMs = +clock;
    if (fin(syncMs) && frameMs && syncMs > SYNC_FRAMES * frameMs) faults.push('sync-loose');
  } else if (ea.length && eb.length) offsetMs = eb[0] - ea[0];
  if (offsetMs == null) faults.push('offset-unknown');
  if (ea.length >= 2 && eb.length >= 2 && frameMs) {
    const n = Math.min(ea.length, eb.length) - 1, drift = Math.abs((eb[n] - ea[n]) - (eb[0] - ea[0]));
    if (drift > DRIFT_FRAMES * frameMs) faults.push('drift');
  }
  // Views.
  if (a.view && b.view && a.view === b.view) faults.push('views-same');
  else if (Array.isArray(opts.expectedViews) && opts.expectedViews.length === 2) {
    const [x, y] = opts.expectedViews;
    if (a.view === y && b.view === x) faults.push('views-swapped');
    else if (a.view !== x || b.view !== y) faults.push('views-unexpected');
  }
  // Missing frames.
  if (ra.dropped > 0) faults.push('missing-frames-a');
  if (rb.dropped > 0) faults.push('missing-frames-b');
  const heavyDrop = [ra, rb].some(r => r.assessed && r.dropped / Math.max(1, r.unique + r.dropped) > DROP_3D);
  // Calibration.
  const c = opts.calib || a.calib || b.calib;
  if (!c || !c.ok || !(fin(c.reprojPx) && c.reprojPx <= REPROJ_PX)) faults.push('calib-invalid');

  const aligned = !faults.some(f => ALIGN_FAULTS.has(f));
  const missing = faults.includes('missing-frames-a') || faults.includes('missing-frames-b');
  const timing3d = aligned && !missing ? 'ok' : 'withheld';
  const jointAngles3d = aligned && !heavyDrop && !faults.includes('calib-invalid') ? 'ok' : 'withheld';
  const gates = { timing3d, jointAngles3d, singleViewA: ra.assessed ? 'ok' : 'withheld', singleViewB: rb.assessed ? 'ok' : 'withheld' };
  return {
    aligned, offsetMs, faults, reasons: faults.map(f => FAULT_TEXT[f]), gates, rates: { a: ra, b: rb },
    views: { a: a.view || null, b: b.view || null },
    preservedTimestamps: { a: a.timestampsMs, b: b.timestampsMs },
  };
}

/**
 * Decide, metric by metric, what may be shown. metrics: [{ key, needs: '3d'|'single', kind?: 'timing'|'angle',
 * minHz?, view?: 'a'|'b' or a camera position }]. rates: { a, b } from effectiveRate (defaults to syncResult.rates).
 * Returns [{ key, status: 'ok'|'withheld', reason }]. One failing metric never removes another.
 */
export function gateMetrics(metrics = [], syncResult = null, rates = null) {
  const R = rates || syncResult?.rates || {};
  const G = syncResult?.gates || {};
  const why = () => (syncResult?.reasons || []).join(' ');
  const which = m => (m.view === 'a' || m.view === 'b' ? m.view : syncResult?.views?.a === m.view ? 'a' : syncResult?.views?.b === m.view ? 'b' : 'a');
  return metrics.map(m => {
    const out = (status, reason = null) => ({ key: m.key, status, reason });
    if (m.needs === '3d') {
      if (!syncResult) return out('withheld', 'Needs two lined-up cameras; only one was recorded.');
      const gate = m.kind === 'timing' ? G.timing3d : G.jointAngles3d;
      if (gate !== 'ok') return out('withheld', `Not shown: ${why() || 'the two videos could not be lined up.'}`);
      for (const v of ['a', 'b']) { const hs = highSpeedOk(R[v], m.minHz); if (!hs.ok) return out('withheld', hs.reason); }
      return out('ok');
    }
    const v = which(m), gate = v === 'a' ? (G.singleViewA ?? (R.a?.assessed ? 'ok' : 'withheld')) : (G.singleViewB ?? (R.b?.assessed ? 'ok' : 'withheld'));
    if (gate !== 'ok') return out('withheld', 'This video’s frame timing could not be read.');
    const hs = highSpeedOk(R[v], m.minHz); if (!hs.ok) return out('withheld', hs.reason);
    return out('ok');
  });
}
