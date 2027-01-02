// "Map my body", live. The minute-long map used to be a fixed script that never looked at the person: on a real phone
// (QK, 2026-11-30) he lifted his head and hips on purpose and the app didn't notice, didn't count his squats, and
// didn't tell him to get back into position. This watches each step and speaks only when something is off, or to
// count the reps it asked for.
import { angle, fromVertical, bestSide, mid, dist, viewOf } from './angles.js';

// What QK says and shows for each body-map step, and when each one starts ([seconds of seen time, step]). Here since
// 1 Jan 2027: the Biomechanics Scan (js/app.js) and One Scan (js/onescan-ui.js) run the very same moves.
export const BM_STEP = {
  stand: ['', 'Stand still, side-on'],
  toes: ['Rise up onto your toes as high as you can, and hold.', 'Up on your toes'],
  squat: ['Now three slow squats. As deep as is comfortable, heels down.', '3 slow squats'],
  reach: ['Stand tall and reach both arms straight up, as high as you can.', 'Arms overhead'],
  hinge: ['Soft knees. Slide your hands down your thighs as far as you can with a flat back, then stand. Twice.', '2 slow hinges'],
  face: ['Now turn and face me. Stand still.', 'Face the camera'],
  arms: ['Raise your arms out to the sides and up, as high as you can.', 'Arms out and up'],
  fsquat: ['Two more slow squats, facing me.', '2 slow squats, facing me'],
};
export const BM_TIMES = [[0, 'stand'], [5, 'toes'], [10, 'squat'], [25, 'reach'], [31, 'hinge'], [41, 'face'], [45, 'arms'], [51, 'fsquat']];
export const BM_SECS = 62;

const STANDING = new Set(['stand', 'toes', 'reach', 'face', 'arms']);
/** Read side-on only: js/bodymap.js drops every frame here that isn't, so these are neither counted nor corrected either (1 Jan 2027: three squats were counted aloud, then "do three slow squats side-on"). */
const SIDE_ON = new Set(['stand', 'toes', 'squat', 'reach', 'hinge']);
const TARGET = { squat: 3, fsquat: 2, hinge: 2 };
const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five'];
export const BM = { SETTLE_S: 1.5, HOLD_S: 1.0, GAP_S: 4, KNEE_BENT: 150, KNEE_DOWN: 125, KNEE_UP: 158, LEAN_OFF: 22, HINGE_DOWN: 35, HINGE_UP: 15, HEAD_OFF: 15, DROP_DOWN: 0.18, DROP_UP: 0.08, IDLE_S: 5, TALL_S: 3, TALL_AT: 0.8 };

/** Measures one frame (pixels). Returns null when the body can't be read. */
export function bmMeasure(px, w = 1, h = 1) {
  if (!px?.[0]) return null;
  const s = bestSide(px), need = [px[0], s.sh, s.hip, s.kn, s.an];
  const inFrame = need.every(p => p && p.v >= 0.5 && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h);
  const sh = mid(px[11], px[12]), hip = mid(px[23], px[24]), torso = dist(sh, hip) || 1;
  return {
    inView: inFrame,
    knee: angle(s.hip, s.kn, s.an),
    lean: fromVertical(hip, sh),
    // Head: the nose's height above the shoulders, in torso lengths. Looking up or tipping the head back changes it.
    head: (sh.y - px[0].y) / torso,
    // Hip height above the ankles (pixels): facing the camera the knee angle hardly changes in a squat, the hips drop.
    hipH: mid(px[27], px[28]).y - hip.y,
  };
}

export class BodyMapCoach {
  constructor() { this.step = null; this.t0 = 0; this.lastSaid = -99; this.off = null; this.reps = 0; this.down = false; this.base = null; this.lastMove = 0; this.missing = null; this.turned = null; this.tall = []; }
  /** One frame. step = 'stand' | 'toes' | …; t in seconds. Returns { say, id } or null. */
  frame(px, step, t, w, h) {
    if (step !== this.step) { this.step = step; this.t0 = t; this.off = null; this.reps = 0; this.down = false; this.lastMove = t; }
    const m = bmMeasure(px, w, h), since = t - this.t0;
    const speak = (say, id) => { if (t - this.lastSaid < BM.GAP_S) return null; this.lastSaid = t; return { say, id }; };
    if (!m || !m.inView) {
      this.missing ??= t;
      return t - this.missing > BM.HOLD_S ? speak('Step back a little. I need your whole body in view.', 'bm_view') : null;
    }
    this.missing = null;
    if (SIDE_ON.has(step) && viewOf(px) !== 'side') { this.turned ??= t; this.lastMove = t; return t - this.turned > BM.HOLD_S ? speak('Turn side-on.', 'bm_side') : null; }
    this.turned = null;
    // Learn how they hold their head while standing still at the start: that is "level" for this person.
    if (step === 'stand' && since > 1 && m.knee > BM.KNEE_BENT && m.lean < BM.LEAN_OFF) this.base = this.base == null ? m.head : this.base * 0.9 + m.head * 0.1;
    // Standing hip height, for squats seen from the front.
    // The height most of the last 3 seconds of standing agree on, not the tallest ever seen [J]: until 1 Jan 2027 one taller
    // reading (a stray picture, or a person who then stepped back) looked like a squat that never ended, and none was counted.
    // The moment after a squat is asked for still counts as standing, so a step back on the toes is caught too.
    if (m.knee > BM.KNEE_BENT && step !== 'toes' && (STANDING.has(step) || (step !== 'hinge' && since < BM.SETTLE_S && !this.down))) {
      this.tall = this.tall.filter(x => t - x.t < BM.TALL_S); this.tall.push({ t, h: m.hipH });
      const hs = this.tall.map(x => x.h).sort((a, b) => a - b); this.hipH = hs[Math.floor((hs.length - 1) * BM.TALL_AT)];
    }
    if (since < BM.SETTLE_S) return null; // give them time to do what was just asked

    if (TARGET[step]) {
      const hinge = step === 'hinge';
      const drop = this.hipH ? 1 - m.hipH / this.hipH : 0;
      const isDown = hinge ? m.lean > BM.HINGE_DOWN : m.knee < BM.KNEE_DOWN || drop > BM.DROP_DOWN;
      const isUp = hinge ? m.lean < BM.HINGE_UP : m.knee > BM.KNEE_UP && drop < BM.DROP_UP;
      if (isDown && !this.down) { this.down = true; this.lastMove = t; }
      if (isUp && this.down) {
        this.down = false; this.lastMove = t; this.reps++;
        if (this.reps <= TARGET[step]) return { say: this.reps === TARGET[step] ? `${NUMBERS[this.reps - 1]}. That's it, stand still.` : NUMBERS[this.reps - 1], id: `bm_rep_${step}_${this.reps}`, count: this.reps };
      }
      if (this.reps < TARGET[step] && !this.down && t - this.lastMove > BM.IDLE_S)
        return speak(hinge ? 'Slide your hands down your thighs, back flat, then stand.' : 'Squat down slowly, as deep as is comfortable.', `bm_idle_${step}`);
      return null;
    }

    if (STANDING.has(step)) {
      const bent = m.knee < BM.KNEE_BENT, leaning = m.lean > BM.LEAN_OFF;
      const head = this.base != null && (step === 'stand' || step === 'toes') && Math.abs(m.head - this.base) > BM.HEAD_OFF / 100;
      const fault = leaning ? 'hips' : bent ? 'knees' : head ? 'head' : null;
      if (!fault) { this.off = null; return null; }
      if (!this.off || this.off.fault !== fault) this.off = { fault, at: t };
      if (t - this.off.at < BM.HOLD_S) return null;
      return speak({ hips: 'Back into position: stand up tall, hips under your shoulders.',
        knees: 'Back into position: stand tall, legs straight.',
        head: 'Keep your head level, eyes straight ahead.' }[fault], `bm_off_${fault}`);
    }
    return null;
  }
}
