// One Scan: the order of the parts and what happens to each result (31 Dec 2026, QK: "one scan ... then automatically
// each and everything should be added in their respective sections"). Rules only: no camera, no screen, nothing stored.
// Each part is one of the app's existing scans with its own checks and refusals (posture js/bodyscan.js, face
// js/skinscan.js, hair js/scalplive.js); nothing here loosens them. A part that fails never touches another one, and only
// that part is offered again. Nothing is saved until the person taps Save. Tests: tests/onescan.test.mjs.
import { isMinor } from './beauty/profile.js';
import { bestSide, dist, mid } from './angles.js';

export const PARTS = Object.freeze([
  // 1 Jan 2027 (QK: "with one scan, you get to know about your heart"). First, sitting and rested: the app reads saved pulses as resting ones (js/scores.js fitnessInputs), so never after the squats.
  { id: 'heart', name: 'Pulse', go: 'vitals' },
  { id: 'stand', name: 'Posture', go: 'scan' },
  { id: 'moves', name: 'Movement check' }, // the monthly Biomechanics Scan moves, when due and nothing holds them (js/app.js scanMovesOpen)
  { id: 'face', name: 'Face', go: 'skincheck' },
  { id: 'hair', name: 'Hair', go: 'scalp' },
]);
/** The hair stops used here: the only two that give a reading (js/scalplive.js has five; all five stay on the Hair page). */
export const HAIR_STOPS = Object.freeze(['parting', 'crown']);
/** [J] judgements, not from a study: nobody has timed this on real people yet. */
export const STAND = Object.freeze({
  frames: 5, gapMs: 120, // pictures read per view; the middle value of each joint is used
  tries: 3,              // readings refused by the posture check before the part is offered again later
  viewMs: 60000,         // longest wait for one view
  lookMs: 3500, lookHoldMs: 1000, // longest wait for the bones on somebody already in position; how long they are then seen
  turnedTo: 0.6,         // side-on once the shoulders look this much narrower than the same person's own front view
  sayGapMs: 2600, sayAgainMs: 7000, // same rhythm as the hair scan's voice
});

/** Adults only, and only while the switch is on. */
export const allowed = (S, on = true) => on === true && !isMinor(S || {});

/** A new scan. hair: false when the scalp scanner is switched off on this phone. moves: true only when the monthly moves are due and allowed. heart: true only when it is the phone's own member being scanned. */
export const create = ({ hair = true, moves = false, heart = false } = {}) => PARTS.filter(p => (hair || p.id !== 'hair') && (heart === true || p.id !== 'heart') && (moves === true || p.id !== 'moves')).map(p => ({ id: p.id, state: 'todo', why: '' }));
const part = (scan, id) => scan.find(p => p.id === id);
/** The next part to run, or null when there is only the result left to show. */
export const next = scan => scan.find(p => p.state === 'todo')?.id || null;
/**
 * One part has ended. r: { ok } read and waiting for Save | { ok: false, why } not read | { closed } the person tapped × | { skipped } they tapped Skip: only this part is left out.
 * Closing, losing the camera or leaving the app (halt) ends the run: parts not reached yet are offered on the result
 * instead of opening another camera.
 */
export function settle(scan, id, r = {}) {
  const p = part(scan, id); if (!p || p.state !== 'todo') return scan; // it has already ended: a late tap or answer changes nothing
  p.state = r.ok ? 'ready' : 'again'; p.why = r.ok || r.closed || r.skipped ? '' : String(r.why || 'This part wasn\'t clear enough.'); p.refused = r.refused === true; // refused: the scan looked and said no, not a camera that failed
  if (r.closed || r.noCamera || r.halt) for (const q of scan) if (q.state === 'todo') { q.state = 'again'; q.why = r.noCamera ? p.why : ''; }
  if (id === 'stand' && !r.ok) { const m = part(scan, 'moves'); if (m?.state === 'todo') m.state = 'again'; } // they could not be seen: not another minute from the same spot
  return scan;
}
/** Take a part out that has not been read (the moves, when a hold arrives before they start). */
export function leaveOut(scan, id) { const i = scan.findIndex(p => p.id === id && p.state === 'todo'); if (i >= 0) scan.splice(i, 1); return scan; }
/** Scan one part again. The others keep what they have. A saved part starts a new scan instead. */
export function again(scan, id) { const p = part(scan, id); if (p?.state !== 'again') return false; p.state = 'todo'; p.why = ''; p.refused = false; return true; }
/** May the heart be measured now? Not in a scan whose moves have been reached: the pulse would not be a resting one. [J] */
export const rested = scan => !scan.some(p => p.id === 'moves' && p.state !== 'todo');
export const ready = scan => scan.filter(p => p.state === 'ready').map(p => p.id);
/**
 * Saves every part that is ready, one after another. savers: { id: async () => { ok, why } }. A part is saved once however
 * often this runs, and one that cannot be saved stays ready, with the reason, while the rest go through.
 */
export async function saveAll(scan, savers) {
  for (const p of scan) {
    if (p.state !== 'ready') continue;
    p.state = 'saving';
    let r; try { r = await savers[p.id](); } catch (e) { r = { ok: false, why: '' }; globalThis.console?.warn?.('one scan save', p.id, e); }
    p.state = r?.ok ? 'saved' : 'ready'; p.why = r?.ok ? '' : r?.why || 'Couldn\'t be saved. Try again.';
  }
  return { saved: scan.filter(p => p.state === 'saved').length, left: ready(scan).length };
}

/** The joints that must be clear for this view: both sides facing, the near side only when side-on. */
export function jointsFor(view, px) {
  if (view !== 'side' || !px) return [11, 12, 23, 24, 25, 26, 27, 28];
  return [11, 23, 25, 27].map(i => (bestSide(px).side === 'left' ? i : i + 1));
}
/** Shoulder width against torso length, as seen from here. */
export const breadth = px => dist(px[11], px[12]) / (dist(mid(px[11], px[12]), mid(px[23], px[24])) || 1);
/**
 * Has the person turned side-on? Judged against their own front view, never a fixed cut: on 2 Dec 2026 the fixed guess
 * (viewOf) took a side photo for the front and refused the real front one on QK's phone. The first view is not guessed at.
 */
export const seenAs = (view, px, front) => (view !== 'side' || !px || !front ? null : breadth(px) <= front * STAND.turnedTo ? 'side' : 'front');
/** Read this view now? The person is in position; the bones get a moment to settle and be seen first, never longer than
 *  lookMs in all. shown: how long they have been on screen. */
export const lookReady = (look, waited, shown = 0) => !!look.noBones || !!look.bones?.failed || (!!look.bones?.active && shown >= STAND.lookHoldMs) || waited >= STAND.lookMs;
/** Say this line now? last: { text, at } of the line spoken before. */
export const speakNow = (text, last, now) => !last || (text !== last.text ? now - last.at >= STAND.sayGapMs : now - last.at >= STAND.sayAgainMs);
