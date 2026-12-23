// Decides WHAT the coach says after each rep and WHEN to stay quiet.
// Motor-learning principles applied (references in SCIENCE.md):
//  1. One cue at a time, highest priority (safety > effectiveness > refinement).
//  2. Immediate, like a coach beside you: faults that can be seen mid-rep are called out the
//     moment they appear (interrupting other speech); the rest right after the rep. After two
//     full cues QK switches to the short shout ("Knees out!"), so feedback stays quick and gets
//     less wordy as the lifter learns it (a light form of faded feedback, Winstein & Schmidt 1990).
//  3. Positive feedback after good trials (Chiviacowsky & Wulf 2007): when a cued fault is
//     corrected, praise that specific fix right away — it locks in the new pattern.
//  4. Self-controlled feedback (Chiviacowsky & Wulf 2002): the lifter can tap the coach to ask
//     "how was that?" — learners who choose when to get feedback retain skills better.
//  5. Fatigue/tempo from velocity loss — stop the set on quality, not just a rep number.
//
// When to speak (product owner, 2026-11-30, after a real set: "I was doing it properly and it kept saying it… give
// cues when the person is doing it wrong"). A phone camera can misread a single rep, so a fault is spoken only when:
//   - it showed on 2 reps in a row (a safety fault, priority 1, on the first),
//   - the same cue wasn't given in the last 3 reps, and
//   - it has been said fewer than 3 times this set (after that it stays on screen only).
// Clean reps get a count, and praise now and then. Nothing else.
// Quiet coach (QK, 2026-11-30: "a coach only points out when you do something wrong"): with countAloud false, clean
// reps are silent (the count is on screen), a fixed fault gets a short "that's it", and only corrections are spoken.
import { countWord, praise } from './coach.js';
export const GAP_REPS = 3, MAX_PER_SET = 3;

export class FeedbackCoach {
  constructor({ countAloud = true } = {}) {
    this.countAloud = countAloud;
    this.cuedCount = {}; this.lastCuedRep = {}; this.streak = {}; this.awaitingFix = null;
    this.saidFatigue = 0; this.fastEcc = 0; this.lastSummary = null;
    this.liveTimes = {}; this.reps = 0;
  }

  /** May this fault be spoken now? mid: called mid-rep (the streak doesn't include this rep yet). */
  mayCue(f, mid) {
    const seen = (this.streak[f.id] || 0) + (mid ? 1 : 0);
    if (f.priority !== 1 && seen < 2) return false;
    if ((this.cuedCount[f.id] || 0) >= MAX_PER_SET) return false;
    const last = this.lastCuedRep[f.id];
    return last == null || this.reps - last >= GAP_REPS;
  }

  /**
   * A fault seen mid-rep. Said immediately, interrupting whatever QK is saying, like a coach
   * standing next to you, but only when mayCue() allows it. The first two times use the full cue;
   * after that QK uses the short shout ("Knees out!").
   */
  onLive(f, mid = true) {
    if (!this.mayCue(f, mid)) return null;
    this.lastCuedRep[f.id] = this.reps;
    const n = this.liveTimes[f.id] = (this.liveTimes[f.id] || 0) + 1;
    this.cuedCount[f.id] = (this.cuedCount[f.id] || 0) + 1;
    this.awaitingFix = f; this.lastSummary = f.cue;
    const short = n > 2 && f.tag;
    return { text: short ? f.tag + '!' : f.cue, id: short ? f.id + '_short' : f.id, priority: 'now', live: true };
  }

  // Returns { text, id, priority } or null.
  onRep(ev) {
    const { reps, tempo, vl } = ev;
    this.reps = reps;
    // Faults already called out live during this rep aren't repeated at the end of it.
    const faults = ev.faults.filter(f => !(ev.live || []).includes(f.id));
    // Track consecutive occurrences per fault.
    const ids = new Set(ev.faults.map(f => f.id));
    for (const id of Object.keys(this.streak)) if (!ids.has(id)) this.streak[id] = 0;
    for (const id of ids) this.streak[id] = (this.streak[id] || 0) + 1;

    // 3. Corrected a fault we just cued? Specific praise beats a generic count.
    // 23 Dec 2026 (master brief 12E): a rep the camera could not judge is missing evidence, not a fix. The cue stays
    // open until a judged rep shows the fault gone; only then is the fix praised.
    if (this.awaitingFix && !ids.has(this.awaitingFix.id) && ev.judged !== false && !ev.unsure) {
      const r = this.awaitingFix; this.awaitingFix = null;
      this.lastSummary = r.yes;
      return { text: this.countAloud ? `${countWord(reps)}. ${r.yes}` : r.yes, id: `yes_${r.id}`, priority: 'high' };
    }

    // 5. Fatigue first: velocity loss over ~40% = grinding reps, where form breaks down.
    if (vl >= 0.4 && this.saidFatigue < 2) {
      this.saidFatigue = 2;
      return { text: 'Your reps have slowed right down. That\'s a great place to end the set. Quality over quantity.', id: 'vl40', priority: 'high' };
    }
    // 23 Dec 2026 (master brief 12E): "two more" is never said on a rep that carries a fault or while a correction is
    // still open; the correction below comes first. Reproduced: priority-one lean + 31% slowdown said "Two more strong reps".
    const faulty = ev.faults.length > 0 || (ev.always?.length > 0) || !!this.awaitingFix;
    if (vl >= 0.25 && this.saidFatigue < 1 && this.countAloud && !faulty) {
      this.saidFatigue = 1;
      return { text: `${countWord(reps)}. It\'s getting hard now. Two more strong reps.`, id: 'vl25', priority: 'high' };
    }

    // 1. A fault seen on two reps in a row (safety: one) is corrected, highest priority first. A one-off is left
    //    alone: it may be the camera, not the lifter.
    const sayFault = faults.find(f => this.mayCue(f, false));
    if (sayFault) return this.onLive(sayFault, false);

    // Tempo: a dropped eccentric (<0.6 s) twice running loses control and time under tension.
    if (tempo && tempo.ecc > 0 && tempo.ecc < 0.6) {
      if (++this.fastEcc === 2) { this.lastSummary = 'Control the way down.'; return { text: 'Control the way down. Take two seconds.', id: 'tempo_ecc', priority: 'high' }; }
    } else this.fastEcc = 0;

    // Praise only a rep the engine judged clean (ev.clean, 14 Dec 2026). A rep it could not judge is just counted.
    if (!ev.faults.length && ev.clean !== false) {
      this.lastSummary = 'That rep was clean.';
      if (!this.countAloud) return null;
      // Plain counts carry an id (n1…n20) so QK's own recorded voice is used when it exists.
      return reps % 3 === 0 ? { text: `${countWord(reps)}. ${praise()}`, priority: 'low' } : { text: countWord(reps), id: reps <= 20 ? `n${reps}` : undefined, priority: 'low' };
    }
    return this.countAloud ? { text: countWord(reps), id: reps <= 20 ? `n${reps}` : undefined, priority: 'low' } : null;
  }

  // A hold (plank, wall sit) has no reps, so "seen on two reps in a row" can never happen: a fault held for ~0.3 s is
  // said straight away, still at most once every 3 cues and 3 times a set.
  // Faults watched all the time (body swing, elbows drifting) never appear in a rep's own faults, so "two reps in a
  // row" never built up and they were never said (found 2026-11-30). Now: said the second time they show in a set.
  onContinuousFault(f, hold = false) {
    const n = (this.contSeen ||= {})[f.id] = (this.contSeen[f.id] || 0) + 1;
    return this.onLive(hold || n >= 2 || f.priority === 1 ? { ...f, priority: 1 } : f);
  }

  // 4. Learner asked for feedback.
  onRequest() {
    return { text: this.lastSummary || 'Do a couple of reps and ask me again.', id: 'ask_' + Date.now(), priority: 'high' };
  }
}

// Rest between sets from the goal and how hard the set was (Schoenfeld 2016: ≥2 min supports
// hypertrophy for compound lifts; closer to failure → more recovery needed).
export function restSeconds(exKey, vl) {
  const compound = ['squat', 'hipThrust', 'rdl', 'lunge', 'press', 'bench', 'row', 'vPull', 'dip'].includes(exKey);
  let s = compound ? 120 : 75;
  if (vl >= 0.3) s += 45;
  return s;
}
