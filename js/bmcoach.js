// "Map my body", live. The minute-long map used to be a fixed script that never looked at the person: on a real phone
// (QK, 2026-11-30) he lifted his head and hips on purpose and the app didn't notice, didn't count his squats, and
// didn't tell him to get back into position. This watches each step and speaks only when something is off, or to
// count the reps it asked for.
import { angle, fromVertical, bestSide, mid, dist } from './angles.js';

const STANDING = new Set(['stand', 'toes', 'reach', 'face', 'arms']);
const TARGET = { squat: 3, fsquat: 2, hinge: 2 };
const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five'];
export const BM = { SETTLE_S: 1.5, HOLD_S: 1.0, GAP_S: 4, KNEE_BENT: 150, KNEE_DOWN: 125, KNEE_UP: 158, LEAN_OFF: 22, HINGE_DOWN: 35, HINGE_UP: 15, HEAD_OFF: 15, DROP_DOWN: 0.18, DROP_UP: 0.08, IDLE_S: 5 };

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
  constructor() { this.step = null; this.t0 = 0; this.lastSaid = -99; this.off = null; this.reps = 0; this.down = false; this.base = null; this.lastMove = 0; this.missing = null; }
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
    // Learn how they hold their head while standing still at the start: that is "level" for this person.
    if (step === 'stand' && since > 1 && m.knee > BM.KNEE_BENT && m.lean < BM.LEAN_OFF) this.base = this.base == null ? m.head : this.base * 0.9 + m.head * 0.1;
    // Standing hip height, for squats seen from the front.
    if (STANDING.has(step) && m.knee > BM.KNEE_BENT && step !== 'toes') this.hipH = Math.max(this.hipH ?? 0, m.hipH) * 0.999 + m.hipH * 0.001;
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
