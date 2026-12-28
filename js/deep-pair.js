// Two-phone Performance Lab → the live Deep server (server/deep, Modal app shred-deep). Movement brief, 15 Dec 2026.
// Behind the `pairCapture` switch (ships off). It reuses the existing Deep client (js/deep.js: consent, uploads, job,
// polling) and adds the paired-assessment contract the server checks (server/deep/deep/pairing.py):
//   1. the server issues a pairing code for one assessment and one athlete (POST /pairing, signed with the Modal
//      secret `shred-pairing` that QK creates; without it the server answers 503 and nothing is sent);
//   2. the job carries that code, both views and the timing summary from js/capture-timing.js pairSync;
//   3. the server re-checks the timing gates and drops 3D angle rows that the gates don't allow; whatever 3D it keeps
//      is labelled as a two-camera estimate, tested with fixtures only.
// Pure apart from the fetch you pass in.
import { DEEP_CONFIG, accessKey, jobRequest, startJob } from './deep.js';
import { moveFlag } from './move-contract.js';

export const PAIRED_ERRORS = {
  503: 'Two-phone pairing isn’t set up on the server yet.',
  400: null, // the server's own message (wrong code, same view twice, …)
  401: 'The Deep analysis key is missing or wrong (Settings).',
};
const fin = v => v != null && Number.isFinite(+v);
const head = key => ({ 'x-shred-key': key, 'content-type': 'application/json' });
const base = config => config.endpoint.replace(/\/$/, '');
async function errorFrom(r) { let m = null; try { m = (await r.json())?.detail; } catch {} return new Error(PAIRED_ERRORS[r.status] || m || `The server answered ${r.status}.`); }

/** Is the two-phone server path offered on this device? Switch on, Deep configured, key present. */
export function pairedOffered({ storage = globalThis.localStorage, config = DEEP_CONFIG, key = accessKey(storage, config) } = {}) {
  return moveFlag('pairCapture', storage) && !!(config.feature && config.endpoint && key);
}

/** The timing summary the server checks, from a js/capture-timing.js pairSync result. */
export function timingSummary(sync, { syncMs = null } = {}) {
  const ra = sync?.rates?.a || {}, rb = sync?.rates?.b || {};
  const hz = [ra.effectiveHz, rb.effectiveHz].filter(fin);
  const frameMs = hz.length ? 1000 / Math.min(...hz) : null;
  const frac = r => (fin(r.dropped) && fin(r.unique) ? r.dropped / Math.max(1, r.unique + r.dropped) : null);
  return {
    fpsA: fin(ra.effectiveHz) ? +ra.effectiveHz : null,
    fpsB: fin(rb.effectiveHz) ? +rb.effectiveHz : null,
    offsetKnown: fin(sync?.offsetMs),
    // How closely the clocks were lined up, in frames. Sync from a shared event in both videos counts as 0.
    syncFrames: fin(syncMs) && frameMs ? +syncMs / frameMs : fin(sync?.offsetMs) && !sync.faults?.includes('sync-loose') ? 0 : null,
    droppedA: frac(ra),
    droppedB: frac(rb),
  };
}

/** Ask the server for a pairing code tied to this assessment and athlete. Resolves to { code, expiresInS }. */
export async function requestPairCode(assessment, { config = DEEP_CONFIG, key = accessKey(undefined, config), fetchFn = globalThis.fetch } = {}) {
  if (!assessment?.id || !assessment?.athleteId) throw new Error('The assessment or athlete is missing.');
  const r = await fetchFn(`${base(config)}/pairing`, { method: 'POST', headers: head(key), body: JSON.stringify({ assessmentId: assessment.id, athleteId: assessment.athleteId }) });
  if (!r.ok) throw await errorFrom(r);
  return r.json();
}

/**
 * The paired job body: the normal Deep job (two videos, side first) plus the pairing block.
 * videos: [{ uploadId, role: 'side'|'front', view }] for phone A and B.
 */
export function pairedJobRequest({ assessment, code, videos, sync, syncMs = null, consent, preset = 'squat', heightCm, massKg, board = false }) {
  if (!code) throw new Error('Pair the phones first.');
  if (!Array.isArray(videos) || videos.length !== 2) throw new Error('A paired assessment needs exactly two videos.');
  const req = jobRequest({ videos, preset, heightCm, massKg, board, consent, offsetPriorS: fin(sync?.offsetMs) ? sync.offsetMs / 1000 : null });
  req.pairing = {
    assessmentId: assessment.id, athleteId: assessment.athleteId, code,
    views: [...videos].sort((a, b) => (a.role === 'side' ? -1 : b.role === 'side' ? 1 : 0)).map(v => v.view || v.role),
    timing: timingSummary(sync, { syncMs }),
  };
  return req;
}

/** Send a paired job (uploads already finished). Resolves to the job id; poll with js/deep.js waitJob. */
export async function startPairedJob(args, opts = {}) {
  return startJob(pairedJobRequest(args), opts);
}

/** What the coach sees about a paired result's 3D: the evidence label, or why 3D was withheld. */
export function pairedEvidence(result) {
  const p = result?.pairing;
  if (!p) return null;
  if (p.evidence3d) return { show3d: true, label: 'Two-camera 3D estimate. Checked with test recordings only, not against a lab system.' };
  return { show3d: false, label: result?.deep?.withheld3d || 'Two-camera 3D was withheld for this recording.' };
}
