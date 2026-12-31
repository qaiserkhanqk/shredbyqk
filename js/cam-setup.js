// Set-up check before a camera TEST (31 Dec 2026, camera accuracy step 2). Exercise sets already had one, a second into
// the set (js/accuracy.js setupCheck); tests had none, so a bad set-up was only found after the recording.
//
// It says ONE thing at a time, in a few words, and lets the test start once the picture has been right for a moment.
// A stuck check never traps anybody: after STUCK_MS a "Start anyway" button appears, and a result taken that way is a
// guide only: shown, never saved, in every test (js/app.js finishTest, js/combine/ui.js finishCombineTrial).
// On the iPhone, jumps, landings and the Combine films open the phone's own slow-motion camera, which has no such check
// yet: those recordings are judged afterwards (js/measure.js assessQuality).
//
// Each test keeps its own view and distance (js/rom.js, js/app.js TEST): nothing here moves a phone to the floor.
// The phone's lean and stillness are read from the picture, not the motion sensor, so no permission is asked for.
// Every limit is [J]: a judgement, not from a study. Pure: no DOM. Tests: tests/cam-setup.test.mjs.

export const SETUP = Object.freeze({
  vis: 0.6,          // the joint gate the measurements use (js/rom.js, js/measure-quality.js VIS.fair)
  edge: 0.02,        // [J] a needed joint this close to the edge of the picture counts as cut off
  small: 0.35,       // [J] a standing body shorter than this share of the picture is too far away (js/accuracy.js uses the same)
  leanDeg: 12,       // [J] a person standing still who looks tilted by more than this: the phone is leaning
  moveCells: 0.35,   // [J] share of the picture's outer cells that changed at once: the phone moved, not the person
  moveBy: 14,        // [J] brightness change (0–255) that counts as "changed" for one cell
  backBy: 70,        // [J] outer picture brighter than the middle by this much (0–255), and bright: light behind the person
  backBright: 150,   // [J]
  okMs: 900,         // [J] everything right for this long, then go
  stuckMs: 9000,     // [J] after this, offer "Start anyway"
});

/** The words for each problem. Short on purpose: they are read from across a room, and spoken. */
export const SAY = Object.freeze({
  nobody: 'Step into the picture', dark: 'Turn on a light', behind: 'Light is behind you. Turn the phone round.',
  move: 'Keep the phone still', lean: 'Stand the phone up straight', side: 'Turn side-on', front: 'Face the phone', other: 'Turn your other side to the phone',
  back: 'Move back a little', middle: 'Move to the middle', close: 'Come closer', joints: 'I need to see your joints clearly',
  ok: 'Good. Hold still.',
});

/** Tests where the person moves through the picture or starts out of it: no still pose to check first. */
export const NO_SETUP = new Set(['gait', 'sprint', 'bowl', 'bodymap', 'form']);
export const wantsSetup = (mode, { source = 'camera', moving = false } = {}) => source === 'camera' && !NO_SETUP.has(mode) && !moving;

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Brightness per cell of a small RGBA frame. */
export function cells(rgba) {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = 0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2];
  return out;
}
/** Outer cells (left and right quarter): mostly room, not person. */
const outer = (i, w) => { const x = i % w; return x < w / 4 || x >= w * 3 / 4; };
/** Did the phone move between two small frames? The room behind the person changes everywhere at once. */
export function phoneMoved(a, b, w) {
  if (!a || !b || a.length !== b.length) return false;
  let n = 0, ch = 0;
  for (let i = 0; i < a.length; i++) if (outer(i, w)) { n++; if (Math.abs(a[i] - b[i]) > SETUP.moveBy) ch++; }
  return n > 0 && ch / n > SETUP.moveCells;
}
/** Is the light behind the person? The sides of the picture are bright and the middle is much darker. */
export function lightBehind(c, w) {
  if (!c?.length) return false;
  let so = 0, no = 0, sm = 0, nm = 0;
  for (let i = 0; i < c.length; i++) if (outer(i, w)) { so += c[i]; no++; } else { sm += c[i]; nm++; }
  return no > 0 && nm > 0 && so / no > SETUP.backBright && so / no - sm / nm > SETUP.backBy;
}

/**
 * The first thing to put right in this frame, or null when all is well.
 * @param o { px, w, h, view: 'side'|'front'|null, seenView, joints: ids needed, standing: starts upright, light: 'dark'|null, behind, moved }
 */
export function setupIssue({ px, w, h, view = null, seenView = null, joints = [11, 12, 23, 24, 25, 26, 27, 28], standing = true, light = null, behind = false, moved = false, wrongSide = false }) {
  if (light === 'dark') return 'dark';
  if (moved) return 'move';
  if (!px) return behind ? 'behind' : 'nobody';
  const need = joints.map(i => px[i]), seen = need.filter(p => p && p.v >= SETUP.vis);
  if (behind && seen.length < need.length) return 'behind'; // only a problem when it hides the person
  if (view && view !== 'either' && seenView && seenView !== view) return view === 'side' ? 'side' : 'front';
  if (wrongSide) return 'other';
  const out = need.filter(Boolean);
  if (out.some(p => p.y < h * SETUP.edge || p.y > h * (1 - SETUP.edge))) return 'back';
  if (out.some(p => p.x < w * SETUP.edge || p.x > w * (1 - SETUP.edge))) return 'middle';
  if (seen.length < need.length) return 'joints';
  if (standing && [11, 12, 23, 24, 27, 28].every(i => px[i])) {
    const sh = mid(px[11], px[12]), an = mid(px[27], px[28]), legsSeen = Math.max(px[27].v, px[28].v) >= SETUP.vis;
    if (legsSeen) {
      if (Math.abs(an.y - sh.y) < h * SETUP.small * 0.8) return 'close'; // shoulders to ankles is about 0.8 of standing height
      if (Math.abs(Math.atan2(sh.x - an.x, an.y - sh.y)) * 180 / Math.PI > SETUP.leanDeg) return 'lean';
    }
  }
  return null;
}

/** Follows the frames: { issue, say, ready, stuck }. `ready` once everything has been right for okMs. */
export class SetupGate {
  constructor() { this.t0 = null; this.okSince = null; this.issue = null; this.pend = null; this.n = 0; }
  push(issue, t) {
    this.t0 ??= t;
    if (issue) this.okSince = null; else this.okSince ??= t;
    // A new instruction must hold for 3 frames before it replaces the one on screen, so the words don't flicker.
    if (issue !== this.issue) { if (issue === this.pend) this.n++; else { this.pend = issue; this.n = 1; } if (this.n >= 3 || this.t0 === t) this.issue = issue; } else { this.pend = null; this.n = 0; }
    const ready = this.okSince != null && t - this.okSince >= SETUP.okMs;
    return { issue: this.issue, say: SAY[this.issue || 'ok'], ready, stuck: !ready && t - this.t0 >= SETUP.stuckMs };
  }
}

/** A result taken with "Start anyway" is a guide at best, however clear the recording looked. */
export function levelCap(quality, skipped) {
  if (!skipped || !quality) return quality;
  const why = 'the set-up check was skipped';
  return { ...quality, level: quality.level === 'poor' ? 'poor' : 'fair', reasons: [...new Set([...(quality.reasons || []), why])] };
}
/** Does this range test start with the person standing upright? (the lean and distance checks need that) */
export const STANDS = new Set(['shoulderFlexion', 'trunkFlexion', 'trunkExtension', 'hipFlexion', 'hipExtension', 'calfRaiseEndurance', 'hop', 'landingFPPA']);
