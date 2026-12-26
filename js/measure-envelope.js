// Measurement envelope (QK brief section D, "Camera quality, anatomy and measurement"): one versioned wrapper for
// every number the movement tools produce, so each value travels with where it came from, how well the frames and
// calibration support it, how its uncertainty was worked out, whether it may be shown or used, and who reviewed it.
// Pure functions: no DOM, storage, clock or network. Missing values stay null, never 0.
//
// Rules this module enforces:
// - Uncertainty is 'uncalibrated' until it has been derived on separate calibration data and its interval coverage
//   tested (Appendix A.8). The Deep server's expected errors are priors from published studies: still uncalibrated.
// - Landmark (keypoint) confidence is a tracking score, not degrees of error. It is kept under visibility and is
//   refused as an uncertainty.
// - 'valid' needs both calibrated uncertainty and validation evidence; nothing in the app has either yet
//   (validation NOT RUN — no physical data), so app numbers are at best 'estimated'.
// - Progression and change claims need 'valid' plus a known detectable change (MDC); both are off until then.
// - A left/right comparison is withheld when either side is not shown.

export const ENVELOPE_VERSION = 'measure-envelope/1';
export const STATES = ['valid', 'estimated', 'withheld', 'unsupported', 'failed'];
export const UNCALIBRATED = 'uncalibrated';
export const REVIEW = ['unreviewed', 'coach-approved', 'coach-rejected'];
export const SOURCES = ['live-camera', 'imported-video', 'two-phone', 'deep-one-phone', 'deep-two-phone', 'deep-combined', 'manual', 'sample'];

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const num = v => (fin(v) ? +v : null);
const str = v => (v == null || v === '' ? null : String(v));
const CONFIDENCE_WORDS = /confidence|keypoint|landmark|visibility|score/i;

/** Uncertainty block. Refuses landmark confidence; anything not proven calibrated is labelled 'uncalibrated'. */
export function uncertainty(u = {}) {
  const basis = str(u.basis);
  if (basis && CONFIDENCE_WORDS.test(basis)) return { method: UNCALIBRATED, sd: null, interval: null, coverage: null, basis: null, note: 'Landmark confidence is a tracking score, not an error in degrees; no uncertainty is given.' };
  // 26 Dec 2026 (audit M14): an empty or back-to-front interval, or a coverage that is not a share between 0 and 1, is not a calibration.
  const iv = u.interval, calibrated = u.method === 'calibrated' && fin(u.coverage) && +u.coverage > 0 && +u.coverage < 1 && Array.isArray(iv) && iv.length === 2 && iv.every(fin) && +iv[0] < +iv[1];
  return {
    method: calibrated ? 'calibrated' : UNCALIBRATED,
    sd: num(u.sd),
    interval: calibrated ? u.interval.map(Number) : null,
    coverage: calibrated ? +u.coverage : null,
    basis,
    note: calibrated ? null : (u.note || 'Not yet calibrated on Shred’s own tests.'),
  };
}

/** "Validated" counts only with the study or record it rests on (audit M14): m.evidence = its id, or { id }. */
const validatedBy = m => m.validated === true && !!str(typeof m.evidence === 'object' ? m.evidence?.id : m.evidence)?.trim();

/** Use permissions follow from the state; nothing here can switch progression or change claims on early. */
export function permissions(state, { mdc = null, validated = false } = {}) {
  const shown = state === 'valid' || state === 'estimated';
  const change = state === 'valid' && validated && fin(mdc) && +mdc > 0; // both need a real detectable change, as the header says
  return { display: shown, rules: shown, trend: shown, progression: change, changeClaim: change };
}

/**
 * Decide the state. f: { value, failed, unsupported, hidden, timingWithheld, reason, uncertainty, validated, evidence }.
 * Returns { state, reason }.
 */
export function validity(f = {}) {
  if (f.failed) return { state: 'failed', reason: f.reason || 'The measurement failed.' };
  if (f.unsupported) return { state: 'unsupported', reason: f.reason || 'This set-up cannot measure this.' };
  if (f.timingWithheld) return { state: 'withheld', reason: f.reason || 'The frames could not support this timing.' };
  if (f.hidden) return { state: 'withheld', reason: f.reason || 'Expected error too large for this view.' };
  if (!fin(f.value)) return { state: 'withheld', reason: f.reason || 'No value was measured.' };
  if (validatedBy(f) && f.uncertainty?.method === 'calibrated') return { state: 'valid', reason: null };
  return { state: 'estimated', reason: f.reason || null };
}

/** One envelope. Every field is present; unknowns are null. */
export function envelope(m = {}) {
  const unc = uncertainty(m.uncertainty || {});
  const v = validity({ ...m, value: m.value, uncertainty: unc });
  const t = m.timing || {};
  return {
    version: ENVELOPE_VERSION,
    metric: { key: str(m.key), name: str(m.name), unit: str(m.unit), side: str(m.side), plane: str(m.plane), definition: str(m.definition) },
    source: { kind: SOURCES.includes(m.source) ? m.source : null, engine: str(m.engine) },
    trial: { id: str(m.trialId), assessmentId: str(m.assessmentId), at: num(m.at) },
    versions: { plan: str(m.versions?.plan), model: str(m.versions?.model), server: str(m.versions?.server), timing: str(m.versions?.timing), app: str(m.versions?.app) },
    visibility: { tracked: num(m.visibility?.tracked), bothSides: m.visibility?.bothSides == null ? null : !!m.visibility.bothSides, landmarkConfidence: num(m.visibility?.landmarkConfidence) },
    timing: { quality: ['fine', 'coarse', 'withheld', 'unknown'].includes(t.quality) ? t.quality : 'unknown', effectiveHz: num(t.effectiveHz), nominalHz: num(t.nominalHz), frameMs: num(t.frameMs), truncated: t.truncated == null ? null : !!t.truncated, reason: str(t.reason) },
    effectiveRate: num(t.effectiveHz),
    calibration: { kind: str(m.calibration?.kind), reprojectionPx: num(m.calibration?.reprojectionPx), scaleKnown: m.calibration?.scaleKnown == null ? null : !!m.calibration.scaleKnown },
    estimate: { value: v.state === 'withheld' || v.state === 'unsupported' || v.state === 'failed' ? null : num(m.value), unit: str(m.unit) },
    uncertainty: unc,
    validity: v,
    use: permissions(v.state, { mdc: m.mdc, validated: validatedBy(m) }),
    review: { status: REVIEW.includes(m.review?.status) ? m.review.status : 'unreviewed', by: str(m.review?.by), at: num(m.review?.at) },
  };
}

/** Left/right comparison: withheld unless both sides are shown ("no balanced result with one leg unseen"). */
export function bilateral(left, right, name = 'Left/right difference') {
  const ok = left?.use?.display && right?.use?.display && fin(left?.estimate?.value) && fin(right?.estimate?.value);
  return envelope({
    key: `${left?.metric?.key || 'L'}-${right?.metric?.key || 'R'}`, name, unit: left?.metric?.unit, source: left?.source?.kind, engine: left?.source?.engine,
    value: ok ? left.estimate.value - right.estimate.value : null,
    hidden: !ok, reason: ok ? null : 'One side was not seen clearly enough, so no left/right comparison is given.',
    uncertainty: { basis: 'difference of two uncalibrated estimates' }, timing: left?.timing,
  });
}

/* ---------- Deep server results (server/deep, result.info.timing = deep-timing/2) ---------- */

const METHOD_SOURCE = { 'two-camera': 'deep-two-phone', 'one-camera': 'deep-one-phone', combined: 'deep-combined' };

/** The clip-level timing summary from result.info.timing (null-safe; older servers send none). */
export function deepTiming(result) {
  const tm = result?.info?.timing; if (!tm || typeof tm !== 'object') return { quality: 'unknown', effectiveHz: null, nominalHz: null, frameMs: null, truncated: null, reason: null, version: null };
  const views = Array.isArray(tm.views) ? tm.views : [];
  const hz = views.map(v => v?.verifiedHz).filter(fin).map(Number);
  const eff = hz.length ? Math.min(...hz) : null;
  const nom = views.map(v => v?.nominalHz).filter(fin).map(Number);
  const bad = views.find(v => v?.fineTiming && v.fineTiming.ok === false);
  return {
    version: str(tm.version), quality: tm.fineTiming === false ? (bad?.fineTiming?.requiredHz ? 'coarse' : 'withheld') : tm.fineTiming === true ? 'fine' : 'unknown',
    effectiveHz: eff, nominalHz: nom.length ? Math.min(...nom) : null, frameMs: eff ? Math.round(10000 / eff) / 10 : null,
    truncated: tm.truncated == null ? null : !!tm.truncated, reason: str(bad?.fineTiming?.reason) || str(views.find(v => v?.truncated)?.truncationReason),
  };
}

/**
 * Envelopes for one Deep analysis result: one per summary row (shown) and per hidden angle, plus the event timings.
 * ctx: { trialId, assessmentId, at, preset }. Returns { version, timing, metrics: [envelope] }.
 */
export function fromDeepResult(result, ctx = {}) {
  const d = result?.deep; if (!d || typeof d !== 'object') return null;
  const source = METHOD_SOURCE[d.method] || null, engine = result?.engine?.name || null, timing = deepTiming(result);
  const versions = { model: result?.engine?.version || result?.engine?.model || null, server: result?.engine?.build || null, timing: timing.version };
  const rel = d.reliability || {}, hidden = new Set(d.hidden || []), metrics = [];
  const base = { source, engine, trialId: ctx.trialId, assessmentId: ctx.assessmentId, at: ctx.at, versions, visibility: { tracked: result?.info?.trackedFraction } };
  for (const r of result?.summary?.rows || []) {
    const x = rel[r.k] || {};
    metrics.push(envelope({ ...base, key: r.k, name: r.name || x.name, unit: 'deg', plane: x.plane, side: /L$/.test(r.k) ? 'L' : /R$/.test(r.k) ? 'R' : null,
      value: r.at ?? r.max, hidden: hidden.has(r.k) || x.shown === false || r.measured === false, reason: x.note,
      uncertainty: { sd: r.sd ?? x.sd, basis: 'published-study prior (Deep server)' }, timing: { ...timing, quality: timing.quality === 'unknown' ? 'unknown' : timing.quality } }));
  }
  for (const k of hidden) {
    if (metrics.some(m => m.metric.key === k)) continue;
    const x = rel[k] || {};
    const oneCamTurn = x.plane === 'transverse' && (x.sources || []).join() === 'B';
    metrics.push(envelope({ ...base, key: k, name: x.name, unit: 'deg', plane: x.plane, value: null, unsupported: oneCamTurn, hidden: true,
      reason: oneCamTurn ? 'Turning angles can’t be judged from one camera.' : x.note || 'Expected error too large for this view.', uncertainty: { sd: x.sd, basis: 'published-study prior (Deep server)' }, timing }));
  }
  const ev = d.events || {};
  if (ev.running) {
    const r = ev.running, held = !r.available;
    for (const [key, name, unit, src] of [['contactMs', 'Ground contact time', 'ms', 'contactMs'], ['overstrideCm', 'Overstride at foot strike', 'cm', 'overstrideCm'], ['shinStrikeDeg', 'Shin angle at foot strike', 'deg', 'shinDeg']]) {
      metrics.push(envelope({ ...base, key, name, unit, value: held ? null : r[src], timingWithheld: held, reason: held ? r.reason : null, uncertainty: {},
        timing: { ...timing, quality: held ? 'withheld' : timing.quality }, calibration: unit === 'cm' ? { kind: d.method === 'two-camera' ? null : 'body-height', scaleKnown: false } : null }));
    }
  }
  if (ev.jump || ev.jumpWithheld) {
    const j = ev.jump;
    metrics.push(envelope({ ...base, key: 'flightMs', name: 'Flight time', unit: 'ms', value: j ? Math.round(j.flightS * 1000) : null, timingWithheld: !j, reason: j ? null : ev.jumpWithheld?.reason,
      definition: 'feet leave to feet meet the ground (video)', uncertainty: {}, timing: { ...timing, frameMs: j?.frameMs ?? timing.frameMs, quality: j ? timing.quality : 'withheld' } }));
    metrics.push(envelope({ ...base, key: 'jumpHeightCm', name: 'Jump height (flight time)', unit: 'cm', value: j ? j.jumpHeightCm : null, timingWithheld: !j, reason: j ? null : ev.jumpWithheld?.reason,
      definition: 'flight-time height h = g t² / 8; not standing-to-apex', uncertainty: {}, timing: { ...timing, frameMs: j?.frameMs ?? timing.frameMs, quality: j ? timing.quality : 'withheld' } }));
  }
  return { version: ENVELOPE_VERSION, timing, metrics };
}

/** Plain-English line for a withheld or truncated timing, or '' when there's nothing to say. */
export function timingNote(t) {
  if (!t) return '';
  if (t.truncated) return 'Only part of the clip was analysed (frame limit). Trim the video to the movement and send it again.';
  if (t.quality === 'coarse' || t.quality === 'withheld') return t.reason || 'The video’s frames could not support fine timing.';
  return '';
}
