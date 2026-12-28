// Listening practice: a digits-in-noise (DIN) exercise for Longevity → Eye and ear symptoms (prototype flag
// listeningPractice, ON by default since 20 Dec 2026, QK: "Turn on everything"; it was off for clients on 19 Dec).
// Pure logic only: the screen and the sound are in js/hearing-ui.js. It is practice, never a clinical hearing test: a
// hearing test is done by an audiologist or doctor (js/senses.js sensesPlan 'hearingTest'), and no run here counts as one.
//
// 19 Dec 2026 (QK final brief §3): no clinical meaning is given to any run. Removed: the 0 dB "far outside" cut-off,
// the 2 dB "worse/better than your starting point" rule, the personal baseline and every "book a hearing test" that
// came from a number. Those borrowed published DIN norms that do not transfer to these recordings. A complete run is
// stored for internal validation only (docs/validation/hearing-plan.md); the person sees no score. Sudden hearing
// loss advice lives in js/senses.js and never depends on this exercise.
//
// How it works (Smits, Goverts & Festen 2013, doi:10.1121/1.4789933): three spoken digits in steady speech-shaped
// noise; the person types what they heard. One up, one down, 2 dB steps: a right answer makes the next triplet harder
// (digits 2 dB softer against the noise), a wrong one easier. After 24 triplets the score (speech reception
// threshold, SRT) is the mean signal-to-noise ratio of triplets 5 to 24 plus the level the 25th would have had.
// Published accuracy, measurement error and referral thresholds do not apply to these recordings or this app.
//
// Antiphasic: the digits are played out of phase between the ears (noise in phase). This finds more kinds of hearing
// loss than the same sound in both ears, and needs headphones (De Sousa et al. 2020, doi:10.1097/AUD.0000000000000775).
//
// Honest limit: published DIN tests correct each digit's loudness from listening data in normal-hearing people, so
// their scores have norms. Ours uses openly licensed recordings with equal loudness only [J], so a run has no norm,
// no cut-off and no reliable change size. It is practice, not a hearing test.

export const DIGITS = Object.freeze([0, 1, 2, 3, 4, 5, 6, 8, 9]); // 7 left out: its two syllables make it easier [J]
export const TEST = Object.freeze({
  triplets: 24,      // Smits 2013
  step: 2,           // dB, Smits 2013
  start: 0,          // dB SNR for the first triplet [J] (Smits 2013 start near the expected SRT)
  firstUpTo: 10,     // dB: the first triplet is repeated 2 dB easier until right, up to this level [J]
  minSnr: -24, maxSnr: 12, // dB: the range the sound can be set to [J]
  avgFrom: 5,        // first triplet counted in the score (Smits 2013; Watson et al. 2012, doi:10.3766/jaaa.23.10.2)
});
export const SRC = Object.freeze({
  method: 'Smits C, Goverts ST, Festen JM. The digits-in-noise test. J Acoust Soc Am 2013;133:1693-706. doi:10.1121/1.4789933',
  antiphasic: 'De Sousa KC et al. Improving sensitivity of the digits-in-noise test using antiphasic stimuli. Ear Hear 2020;41:442-50. doi:10.1097/AUD.0000000000000775',
  phone: 'Brown L et al. Performance and reliability of a smartphone digits-in-noise test in the sound field. Am J Audiol 2019;28:736-41. doi:10.1044/2019_AJA-HEAL18-18-0161',
  french: 'Ceccato JC et al. French version of the antiphasic digits-in-noise test for smartphone hearing screening. Front Public Health 2021;9:725080. doi:10.3389/fpubh.2021.725080',
  telephone: 'Watson CS et al. Telephone screening tests for functionally impaired hearing. J Am Acad Audiol 2012;23:757-67. doi:10.3766/jaaa.23.10.2',
  audio: 'Digits: Speech Commands dataset v0.02, Warden P, Google, 2018, CC BY 4.0 (arXiv:1804.03209). Loudness evened out and noise made from their sound by Shred.',
});

/** A triplet of three different digits, not the same set as the previous triplet. rand: () => [0,1). */
export function triplet(rand = Math.random, prev = null) {
  for (let tries = 0; tries < 50; tries++) {
    const pool = [...DIGITS], out = [];
    while (out.length < 3) out.push(pool.splice(Math.floor(rand() * pool.length) % pool.length, 1)[0]);
    if (!prev || out.join('') !== prev.join('')) return out;
  }
  return [1, 2, 3];
}
/** Scored as a whole: all three digits right, in order. */
export const isRight = (shown, typed) => Array.isArray(typed) && typed.length === 3 && typed.every((d, i) => +d === shown[i]);
const clamp = v => Math.max(TEST.minSnr, Math.min(TEST.maxSnr, v));

/** A new run. practice: true for the first ever run (not counted in the baseline). */
export function newRun({ practice = false, rand = Math.random } = {}) {
  return { practice, snr: TEST.start, i: 0, firstDone: false, trials: [], current: triplet(rand), done: false };
}
/**
 * Record an answer and move on. Returns the updated run (a new object). The first triplet is repeated 2 dB easier
 * until it is heard right (or the top of the range), and only then does the 24-triplet count start.
 */
export function answer(run, typed, rand = Math.random) {
  if (run.done) return run;
  const ok = isRight(run.current, typed), r = { ...run, trials: [...run.trials] };
  if (!r.firstDone) {
    if (!ok && r.snr < TEST.firstUpTo) { r.snr = clamp(r.snr + TEST.step); r.current = triplet(rand, r.current); return r; }
    r.firstDone = true;
  }
  r.trials.push({ snr: r.snr, digits: run.current, typed: [...typed].map(Number), ok });
  r.snr = clamp(r.snr + (ok ? -TEST.step : TEST.step));
  r.i = r.trials.length;
  if (r.i >= TEST.triplets) { r.done = true; r.srt = srt(r.trials, r.snr); }
  else r.current = triplet(rand, run.current);
  return r;
}
/** Score: mean SNR of triplets avgFrom..24 and the level the 25th would have had (Smits 2013). Rounded to 0.1 dB. */
export function srt(trials, next) {
  const xs = trials.slice(TEST.avgFrom - 1).map(t => t.snr).concat(next);
  return Math.round(10 * xs.reduce((a, b) => a + b, 0) / xs.length) / 10;
}

/** A run that may be stored: exactly 24 scored triplets, finished, with a finite level. Anything else (stopped,
 *  interrupted, failed sound, a stale callback) is never stored. */
export const isComplete = run => !!run && run.done === true && Array.isArray(run.trials) && run.trials.length === TEST.triplets && Number.isFinite(run.srt);

/** What the person reads after a complete run. The same words whatever the level: no score, no change, no referral. */
export function meaning(run) {
  if (run?.practice) return 'Practice finished. Nothing from this exercise describes your hearing.';
  return 'Session finished. This exercise cannot tell you how well you hear or whether your hearing has changed.';
}
export const NOTE = 'Practice only, not a hearing test. If hearing suddenly drops or goes muffled, get medical help immediately. For ongoing hearing worries, see an audiologist or your doctor.';
