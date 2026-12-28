// Preview of the movement-brief screens with made-up sample data (15 Dec 2026). Not linked from the app and not in the
// service-worker shell: open move-preview.html directly. Nothing here is a real person, recording or result.
import { mountViewer, setReviewCard, planPreviewCard, rehabResultsCard, athleteReceiptCard, coachQueueTable, coachWorkspace, angleCurve, ensureCss, esc } from './move-ui.js';
import { setReview, replayPicks, betweenSets } from './set-coach.js';
import { athletePayload, REVIEWING } from './pair-session.js';
import { turnEvents } from './inspect-turn.js';
import { loadSkeleton } from './skeleton3d.js';

/** A side-view squat drawn from simple trig: 33 points, 30 frames a second, the far arm hidden for a stretch. */
export function sampleSquat({ seconds = 6, hz = 30 } = {}) {
  const frames = [];
  for (let i = 0; i < seconds * hz; i++) {
    const t = i * (1000 / hz), d = (1 - Math.cos((i / hz) * Math.PI * 2 / 2)) / 2; // 0 = standing, 1 = bottom, one rep per 2 s
    const hip = { x: 200 - 40 * d, y: 250 + 90 * d }, knee = { x: 230 + 25 * d, y: 340 + 10 * d }, ankle = { x: 215, y: 440 };
    const sh = { x: 205 + 25 * d, y: 140 + 80 * d }, nose = { x: sh.x + 15, y: sh.y - 55 };
    const px = Array.from({ length: 33 }, () => null);
    const put = (ids, p, v = 0.95) => ids.forEach((k, j) => { px[k] = { x: p.x + j * 4, y: p.y, visibility: v }; });
    put([0], nose); put([7, 8], { x: nose.x - 10, y: nose.y + 5 });
    put([11, 12], sh); put([13, 14], { x: sh.x + 45, y: sh.y + 40 }); put([15, 16], { x: sh.x + 90, y: sh.y + 40 });
    put([17, 18], { x: sh.x + 100, y: sh.y + 42 }); put([19, 20], { x: sh.x + 104, y: sh.y + 40 });
    put([23, 24], hip); put([25, 26], knee); put([27, 28], ankle); put([29, 30], { x: 200, y: 446 }); put([31, 32], { x: 250, y: 448 });
    if (i > 60 && i < 90) { px[14] = { ...px[14], visibility: 0.1 }; px[16] = { ...px[16], visibility: 0.1 }; } // far arm hidden
    frames.push({ t, px });
  }
  return frames;
}

/**
 * A squat with 3D "world" points (metres, hip-centred, y down, z away from the camera: the pose model's convention),
 * filmed side-on with the body facing the picture's right. Made-up kinematics, not a real person.
 */
// Made-up (synthetic) squat with world points. thigh/shin: segment lengths in metres. When either is given, the trunk
// lean is chosen so the hips and shoulders balance over the feet (a long thigh pushes the hips back, so the trunk
// leans further forward); otherwise the original fixed 42° lean is kept.
export function sampleSquat3d({ seconds = 4, hz = 30, yawDeg = 90, thigh: TH, shin: SH } = {}) {
  const thighLen = TH || 0.43, shinLen = SH || 0.42, balance = !!(TH || SH);
  const frames = [], R = Math.PI / 180, ya = yawDeg * R;
  for (let i = 0; i < seconds * hz; i++) {
    const t = i * (1000 / hz), d = (1 - Math.cos((i / hz) * Math.PI)) / 2; // one rep per 2 s
    const B = {}; // body axes: x = body left, y = up, z = front
    for (const [s, x] of [['L', 1], ['R', -1]]) {
      const ank = [0.1 * x, 0.08, 0], shin = 38 * d * R, thigh = 108 * d * R;
      const knee = [0.11 * x, ank[1] + shinLen * Math.cos(shin), shinLen * Math.sin(shin)];
      B['ankle' + s] = ank; B['heel' + s] = [0.1 * x, 0.03, -0.06]; B['toe' + s] = [0.13 * x, 0.02, 0.17]; B['knee' + s] = knee;
      B['hip' + s] = [0.09 * x, knee[1] + thighLen * Math.cos(thigh), knee[2] - thighLen * Math.sin(thigh)];
    }
    const hipMid = [0, B.hipL[1], B.hipL[2]], lean = balance ? Math.asin(Math.min(0.85, Math.max(0, ((0.03 * d - 0.45 * hipMid[2]) / 0.55 - hipMid[2]) / 0.5))) : 42 * d * R, /* mass at hips 0.45, at shoulders 0.55 [J] */ tr = [0, Math.cos(lean), Math.sin(lean)];
    const shMid = [0, hipMid[1] + 0.5 * tr[1], hipMid[2] + 0.5 * tr[2]], arm = (15 + 70 * d) * R, ad = [0, -Math.cos(arm), Math.sin(arm)];
    for (const [s, x] of [['L', 1], ['R', -1]]) {
      const sh = [0.18 * x, shMid[1], shMid[2]], el = [0.2 * x, sh[1] + 0.29 * ad[1], sh[2] + 0.29 * ad[2]], wr = [0.2 * x, el[1] + 0.25 * ad[1], el[2] + 0.25 * ad[2]];
      Object.assign(B, { ['shoulder' + s]: sh, ['elbow' + s]: el, ['wrist' + s]: wr, ['index' + s]: [0.17 * x, wr[1] + 0.08 * ad[1], wr[2] + 0.08 * ad[2]], ['pinky' + s]: [0.23 * x, wr[1] + 0.07 * ad[1], wr[2] + 0.07 * ad[2]] });
      B['ear' + s] = [0.075 * x, shMid[1] + 0.21 * tr[1], shMid[2] + 0.21 * tr[2] - 0.01];
    }
    B.nose = [0, shMid[1] + 0.23 * tr[1], shMid[2] + 0.23 * tr[2] + 0.1];
    const ID = { nose: 0, earL: 7, earR: 8, shoulderL: 11, shoulderR: 12, elbowL: 13, elbowR: 14, wristL: 15, wristR: 16, pinkyL: 17, pinkyR: 18, indexL: 19, indexR: 20,
      hipL: 23, hipR: 24, kneeL: 25, kneeR: 26, ankleL: 27, ankleR: 28, heelL: 29, heelR: 30, toeL: 31, toeR: 32 };
    const w = Array.from({ length: 33 }, () => null), px = Array.from({ length: 33 }, () => null);
    for (const [k, id] of Object.entries(ID)) {
      const [x, y, z] = B[k], cx = x * Math.cos(ya) + z * Math.sin(ya), cz = -x * Math.sin(ya) + z * Math.cos(ya); // turn the body to face the picture's right
      w[id] = [Math.round((cx) * 1000) / 1000, Math.round(-(y - hipMid[1]) * 1000) / 1000, Math.round(-cz * 1000) / 1000];
      px[id] = { x: 180 + cx * 220, y: 450 - y * 220, visibility: cz < -0.05 && /L$/.test(k) ? 0.85 : 0.97 };
    }
    frames.push({ t, px, w });
  }
  return frames;
}

/** A 90° cut for "Inspect turn": heading swings, the right foot plants, one stretch where the left foot is unclear. */
export function sampleCut({ hz = 30 } = {}) {
  const out = [];
  for (let i = 0; i < 60; i++) {
    const heading = i < 22 ? 0 : i > 38 ? 90 : (i - 22) / 16 * 90;
    const R = i >= 24 && i < 36, L = i < 14 ? (i % 8 < 4) : i >= 16 && i < 21 ? true : i >= 40 ? (i % 8 < 4) : false;
    out.push({ t: Math.round(i * 1000 / hz), heading, comSpeed: i < 2 ? 0 : 3, footContact: { L: i === 18 ? null : L, R }, kneeBend: { L: 20, R: R ? 30 + 25 * Math.sin((i - 24) / 12 * Math.PI) : 10 }, vis: { L: 0.8, R: 0.9 } });
  }
  return out;
}

const $ = (s, r = document) => r.querySelector(s);

export function render(doc = document) {
  ensureCss(doc);
  const reduce = doc.defaultView.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // 1. Viewer + replay
  // The anatomical 3D skeleton loads after the page (about 4.7 MB, local); until then, and with ?flat, the 2D drawing.
  const flat = /[?&]flat\b/.test(doc.defaultView.location?.search || '');
  const q = new URLSearchParams(doc.defaultView.location?.search || ''), num = k => (q.get(k) ? Number(q.get(k)) : undefined);
  const frames = flat ? sampleSquat() : sampleSquat3d({ thigh: num('thigh'), shin: num('shin') }); // e.g. ?thigh=0.49&shin=0.40 (made-up long femur)
  // Joint inspection demo: the made-up squat's own left-knee range (hip–knee–ankle angle over its frames).
  const kneeAt = f => { const [h, k, a] = [23, 25, 27].map(i => f.w?.[i]); if (!h || !k || !a) return null;
    const u = h.map((v, i) => v - k[i]), v = a.map((x, i) => x - k[i]), d = u.reduce((s, x, i) => s + x * v[i], 0);
    return Math.acos(Math.max(-1, Math.min(1, d / (Math.hypot(...u) * Math.hypot(...v))))) * 180 / Math.PI; };
  const knees = frames.map(kneeAt).filter(Number.isFinite);
  const inspect = knees.length ? { joint: 'knee', side: 'L', lo: Math.min(...knees), hi: Math.max(...knees) } : null;
  // Muscle overlay demo: the library's Back Squat list (tests/muscles3d.test.mjs checks it matches js/library.js).
  // 17 Dec 2026: movement paths, a matched comparison (a second made-up squat with a longer thigh) and the selfie mirror.
  // 17 Dec 2026 (QK master brief rev 3): no highlight and no measurement by default; labelled as a demo; squat phases.
  const opts = { recordedView: 'side', reduceMotion: reduce, inspect, muscles: ['Quads', 'Glutes', 'Core'], dataType: 'demo', movement: 'squat',
    paths: ['kneeL', 'ankleL', 'wristL'], mirrored: false, compare: flat ? null : { frames: sampleSquat3d({ thigh: 0.49 }), label: 'a made-up earlier squat' } };
  const viewer = mountViewer($('#viewer', doc), frames, opts);
  doc.defaultView.__mv = { viewer, frames };
  if (!flat) doc.defaultView.__mv.ready = loadSkeleton().then(skeleton => {
    doc.defaultView.__mv.viewer.destroy();
    doc.defaultView.__mv.viewer = mountViewer($('#viewer', doc), frames, { ...opts, skeleton });
    return doc.defaultView.__mv.viewer.is3d;
  }).catch(() => false);

  // 2. Rest-timer review line (set coach output, fixture reps: 10 done, 8 checked, last two shallower)
  const reps = [92, 90, 91, 89, 90, 92, 104, 106].map((minAngle, i) => ({ rep: i + 1, assessed: true, minAngle }));
  const review = setReview({ completed: 10, reps, deeperIsLower: true });
  const picks = replayPicks(reps.map(r => ({ ...r, depth: r.minAngle })));
  $('#review', doc).innerHTML = setReviewCard(review, picks.map(p => ({ rep: p.rep ?? p.index ?? p, why: p.why || 'this' })));

  // 3. Plan-change preview: 6 of 8 reps at 60 kg, "1 left in the tank" -> load proposal.
  const out = betweenSets({ target: { kg: 60, reps: 8 }, done: { reps: 6, rir: 1 }, item: { name: 'Back squat', primary: ['quads'] }, rest: 120 });
  const proposal = out.proposals[0];
  let state = { accepted: false, current: { ...proposal.from }, history: [] };
  const plan = $('#plan', doc);
  const drawPlan = msg => {
    plan.innerHTML = planPreviewCard({ ...proposal, from: state.accepted ? state.history.at(-1) : proposal.from, to: state.accepted ? state.current : proposal.to }, { accepted: state.accepted })
      + (msg ? `<p class="mv-why" role="status">${esc(msg)}</p>` : '')
      + (out.explain.length ? `<p class="mv-why">${esc(out.explain.join(' '))}</p>` : '');
  };
  plan.addEventListener('click', e => {
    const a = e.target.closest('[data-plan]')?.dataset.plan; if (!a) return;
    if (a === 'accept') { state = { accepted: true, history: [state.current], current: { ...proposal.to } }; drawPlan('Next set changed. You can undo it.'); }
    else if (a === 'keep') drawPlan(`Kept your plan: ${proposal.from.kg} kg × ${proposal.from.reps}.`);
    else if (a === 'undo') { state = { accepted: false, current: state.history.at(-1), history: [] }; drawPlan('Back to your plan.'); }
    else if (a === 'edit') {
      plan.insertAdjacentHTML('beforeend', `<form class="mv-actions" data-edit><label>Weight (kg) <input type="number" inputmode="decimal" step="0.5" min="0" value="${proposal.to.kg}" name="kg"></label><button type="submit">Save</button></form>`);
      $('[data-edit] input', plan).focus();
    }
  });
  plan.addEventListener('submit', e => {
    e.preventDefault(); const kg = +new FormData(e.target).get('kg');
    if (!(kg >= 0)) return;
    state = { accepted: true, history: [state.current], current: { kg, reps: proposal.to.reps } }; drawPlan(`Next set: ${kg} kg × ${proposal.to.reps}. You can undo it.`);
  });
  drawPlan();

  // 4. Rehab results (sample)
  $('#rehab', doc).innerHTML = rehabResultsCard({
    checks: [
      { name: 'Knee bend', side: 'left', status: 'checked', words: 'About the same as your last check.' },
      { name: 'Single-leg balance', side: 'left', status: 'not-checked', reason: 'Your feet were out of the picture.', retry: 'balance-left' },
      { name: 'Sit to stand', status: 'checked', words: 'Done smoothly, five times.' },
    ],
    next: 'Keep this week\'s exercises as they are. Stop and tell your physio if pain is worse the next morning.',
    recheckOn: 'Monday 21 December',
  });

  // 5. Coach queue + workspace (MacBook view)
  $('#queue', doc).innerHTML = coachQueueTable([
    { id: 'a1', athlete: 'Sample athlete A', team: 'U18', position: 'Winger', test: '90° cut', date: '15 Dec', status: 'ready-for-review', quality: 'partial', retestDue: '12 Jan' },
    { id: 'a2', athlete: 'Sample athlete B', team: 'First team', position: 'Centre back', test: 'Drop jump', date: '14 Dec', status: 'needs-retake', quality: 'missing' },
    { id: 'a3', athlete: 'Sample athlete C', team: 'First team', position: 'Midfield', test: 'Single-leg squat', date: '12 Dec', status: 'approved', quality: 'complete', retestDue: '9 Jan' },
  ]);
  const cut = sampleCut(), events = turnEvents(cut, { fps: 30 });
  const kb = cut.map(f => ({ t: f.t, v: f.footContact.R ? f.kneeBend.R : null }));
  $('#workspace', doc).innerHTML = coachWorkspace({
    athlete: 'Sample athlete A', test: '90° cut, right plant',
    gates: [{ key: 'Hip rotation', reason: 'one camera; needs the second view' }],
    findings: [{ text: 'Knee travels inward at plant (side-by-side video).', t: events.find(e => e.name === 'plant')?.t ?? 0, quality: 'two views, synced' }],
    events, cannot: ['Whether a ligament is injured.', 'Forces through the knee: there is no force plate.'],
  }) + angleCurve(kb, { label: 'Right knee bend while planted', events });

  // 6. Athlete receipt: before approval vs after
  const asm = { id: 'x1', athleteId: 'ath-A', status: 'ready-for-review' };
  const report = { assessmentId: 'x1', lines: [{ audience: 'athlete', text: 'Your plant leg held steady through the turn.' }, { audience: 'athlete', text: 'Work on landing softer on the step before the turn.' }, { audience: 'staff', text: 'Valgus 14° at plant' }] };
  $('#receipt-before', doc).innerHTML = athleteReceiptCard(athletePayload(asm, report, { viewer: { athleteId: 'ath-A' } }));
  $('#receipt-after', doc).innerHTML = athleteReceiptCard(athletePayload({ ...asm, status: 'delivered' }, report, { viewer: { athleteId: 'ath-A' } }), { retest: 'In four weeks', coachMessage: 'Good session. Two drills added for the turn.' });
  return { viewer, REVIEWING };
}

if (typeof document !== 'undefined' && document.getElementById('viewer')) render(document);
