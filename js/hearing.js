// Hearing in noise: a digits-in-noise (DIN) check for Longevity → Mouth, eyes and ears (prototype flag hearingCheck,
// off by default). Pure logic only: the screen and the sound are in js/hearing-ui.js.
//
// How it works (Smits, Goverts & Festen 2013, doi:10.1121/1.4789933): three spoken digits in steady speech-shaped
// noise; the person types what they heard. One up, one down, 2 dB steps: a right answer makes the next triplet harder
// (digits 2 dB softer against the noise), a wrong one easier. After 24 triplets the score (speech reception
// threshold, SRT) is the mean signal-to-noise ratio of triplets 5 to 24 plus the level the 25th would have had.
// Lower (more negative) is better. Measurement error 0.7 dB; a first-time listener needs one practice run (same paper).
//
// Antiphasic: the digits are played out of phase between the ears (noise in phase). This finds more kinds of hearing
// loss than the same sound in both ears, and needs headphones (De Sousa et al. 2020, doi:10.1097/AUD.0000000000000775).
//
// Honest limit: published DIN tests correct each digit's loudness from listening data in normal-hearing people, so
// their scores have norms. Ours uses openly licensed recordings with equal loudness only [J], so a score is compared
// with the person's own earlier scores, not with a clinic cut-off. It is a self-check for tracking, not a hearing test.

export const DIGITS = Object.freeze([0, 1, 2, 3, 4, 5, 6, 8, 9]); // 7 left out: its two syllables make it easier [J]
export const TEST = Object.freeze({
  triplets: 24,      // Smits 2013
  step: 2,           // dB, Smits 2013
  start: 0,          // dB SNR for the first triplet [J] (Smits 2013 start near the expected SRT)
  firstUpTo: 10,     // dB: the first triplet is repeated 2 dB easier until right, up to this level [J]
  minSnr: -24, maxSnr: 12, // dB: the range the sound can be set to [J]
  avgFrom: 5,        // first triplet counted in the score (Smits 2013; Watson et al. 2012, doi:10.3766/jaaa.23.10.2)
});
export const CUT = Object.freeze({
  // Two runs differ by about 0.7 × √2 ≈ 1 dB by chance (Smits 2013 error); 2 dB is about two of those [J from Smits].
  worse: 2,
  // The digits need to be as loud as the noise to get half right. Published phone DIN tests put people with normal
  // hearing near −11 dB (Brown et al. 2019, doi:10.1044/2019_AJA-HEAL18-18-0161) and about −15 dB with
  // out-of-phase digits (Ceccato et al. 2021, doi:10.3389/fpubh.2021.725080), so 0 dB or above is far outside that [J].
  far: 0,
  baselineRuns: 2,   // the average of the first 2 counted runs is the person's own starting point [J]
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

/** The person's own starting point: mean of the first counted (non-practice) runs, or null if not enough yet. */
export function baseline(runs = []) {
  const xs = runs.filter(r => !r.practice && Number.isFinite(r.srt)).sort((a, b) => a.at - b.at).slice(0, CUT.baselineRuns);
  return xs.length < CUT.baselineRuns ? null : Math.round(10 * xs.reduce((a, r) => a + r.srt, 0) / xs.length) / 10;
}

/**
 * What a result means, in plain words. Never names a condition.
 * Returns { level: 'practice'|'first'|'same'|'better'|'worse'|'far', text, book: boolean }.
 */
export function meaning(run, runs = []) {
  if (run.practice) return { level: 'practice', book: false, text: 'Practice run done. Everyone does better on the second go, so this one is not kept as your score. Do one more now or another day.' };
  if (run.srt >= CUT.far) return { level: 'far', book: true, text: 'You needed the digits about as loud as the noise, or louder, to hear half of them. Most people hear them when they are well below the noise. Please book a hearing test with an audiologist or your doctor.' };
  const base = baseline(runs.filter(r => r !== run && r.at !== run.at));
  if (base == null) return { level: 'first', book: false, text: 'Score saved. After one more run the app has your own starting point, and later runs are compared with it.' };
  const d = Math.round(10 * (run.srt - base)) / 10;
  if (d >= CUT.worse) {
    const last = runs.filter(r => !r.practice && r.at !== run.at && Number.isFinite(r.srt)).sort((a, b) => b.at - a.at)[0];
    const twice = last && last.srt - base >= CUT.worse;
    return { level: 'worse', book: !!twice, text: twice
      ? `Worse than your starting point by ${d} dB, for the second run in a row. That is more than the test's normal wobble. Please book a hearing test.`
      : `Worse than your starting point by ${d} dB. One run can be off (a noisy room, tiredness, different earphones). Do it again in the next few days with the same earphones in a quiet room.` };
  }
  if (d <= -CUT.worse) return { level: 'better', book: false, text: `Better than your starting point by ${-d} dB.` };
  return { level: 'same', book: false, text: 'About the same as your starting point (within the test\'s normal wobble of about 2 dB).' };
}
export const NOTE = 'A self-check for tracking your own hearing in noise over time. It is not a hearing test and cannot say why hearing changes. If hearing in one ear suddenly drops or goes muffled, that is urgent: see a doctor the same day.';
