// "Map my body" clock: the one-minute map runs on time the camera could actually SEE the person, not the wall clock.
// QK's phone (2026-12-10): the map "stopped midway and never completed". The old map timed its steps from the start
// and only moved on when a body was found in a frame: when he stepped out of view, the phone locked or the app went to
// the background, it froze on a step (or skipped steps on return), and it could only finish while he was in view.
// Now: time out of view pauses the map ("Paused · step back into view"), and it carries on from the same step;
// gaps (the app in the background, a frozen camera) never count; and it finishes with what it has if the person is
// gone for good (a few seconds on the last step, as people walk to the phone; 30 s otherwise). Pure: unit tested in
// tests/bmclock.test.mjs.

export const BMC = { MAX_GAP_MS: 1000, PAUSE_S: 1.2, GIVE_UP_S: 30, LAST_STEP_S: 4 };

export class BodyMapClock {
  constructor() { this.activeMs = 0; this.last = null; this.lostSince = null; this.paused = false; }
  /** One reading. now: ms; seen: a body was found in this frame. */
  tick(now, seen) {
    if (seen) {
      if (this.last != null) { const dt = now - this.last; if (dt > 0 && dt <= BMC.MAX_GAP_MS) this.activeMs += dt; }
      this.last = now; this.lostSince = null;
    } else { this.lostSince ??= now; this.last = null; }
    return this.state(now);
  }
  /**
   * @returns { el: seconds of seen time, lostFor: seconds out of view, pause: true when it should show paused,
   *   resume: true on the first seen frame after a pause }
   */
  state(now) {
    const lostFor = this.lostSince == null ? 0 : (now - this.lostSince) / 1000;
    const wasPaused = this.paused;
    this.paused = lostFor > BMC.PAUSE_S;
    return { el: this.activeMs / 1000, lostFor, pause: this.paused && !wasPaused, resume: wasPaused && !this.paused, paused: this.paused };
  }
  /** Should the map end now with what it has? lastStep: the final step is under way. */
  giveUp(now, lastStep) {
    const lostFor = this.lostSince == null ? 0 : (now - this.lostSince) / 1000;
    return lostFor > (lastStep ? BMC.LAST_STEP_S : BMC.GIVE_UP_S);
  }
}
