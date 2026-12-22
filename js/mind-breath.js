// Paced breathing: three more standard patterns for the Peace timer, and the pacer for patterns that hold the breath.
// 22 Dec 2026 (five-star, Mind). The timer itself, its lengths (2, 3, 5, 10 minutes), the reduced-motion circle, the
// tension rating and the support sheet are all in js/calm.js and js/sukoon.js and are not changed here.
// Why these three:
//   calm46  The app already tells people "breathe in for 4 seconds and out for 6 … the Peace page has a timer"
//           (js/braincheck.js breathB, js/heartplan.js breathHrv) and the timer had no such pattern.
//   box     The best-known pattern with holds; one of the three practices in the Balban 2023 trial.
//   b478    Widely taught for settling before sleep; evidence is thin and the app says so.
// Nothing here is treatment and no pattern is described as one. Pure; tests/mind-breath.test.mjs.

/** Published sources. Every one was looked up on PubMed on 22 Dec 2026 (title, journal and DOI as listed there). */
export const SOURCES = Object.freeze({
  balban2023: { cite: 'Balban et al. 2023, Cell Rep Med 4(1):100895', doi: '10.1016/j.xcrm.2022.100895', pmid: '36630953',
    found: 'Randomised trial, one month, five minutes a day: cyclic sighing, box breathing and one faster practice each improved mood; cyclic sighing most.' },
  vandiest2014: { cite: 'Van Diest et al. 2014, Appl Psychophysiol Biofeedback 39:171-80', doi: '10.1007/s10484-014-9253-x', pmid: '25156003',
    found: '30 adults: at 6 breaths a minute, a longer breath out than in gave more self-reported relaxation and more high-frequency heart-rate variability than the reverse.' },
  vierra2022: { cite: 'Vierra, Boonla & Prasertsri 2022, Physiol Rep 10(13):e15389', doi: '10.14814/phy2.15389', pmid: '35822447',
    found: '43 healthy adults aged 19 to 25: heart rate and systolic blood pressure were lower straight after three sets of six 4-7-8 cycles. No longer-term data.' },
});

/** Seconds per phase. 'hold' keeps the lungs where the phase before left them.
 *  calm46: 4 + 6 = 10 s = 6 breaths a minute, the rate the Peace timer already uses (SCIENCE.md §10); the 4:6 split is
 *          the one the app's own advice cards name. The study above used a stronger split (about 3:7); 4:6 is [J].
 *  box:    equal in, hold, out, hold (Balban 2023). The trial set the count per person; 4 s is the usual count [J].
 *  b478:   the counts are the pattern's definition (Vierra 2022 used them as written). */
export const EXTRA_PATTERNS = Object.freeze({
  calm46: Object.freeze({ name: 'Longer breath out: 4 s in, 6 s out', short: 'slow breathing with a longer breath out', steps: [['in', 4], ['out', 6]], source: 'vandiest2014',
    why: 'Six breaths a minute with a longer breath out. In one small study a longer breath out felt more relaxing than a longer breath in.' }),
  box: Object.freeze({ name: 'Box breathing: 4 s in, hold 4, 4 s out, hold 4', short: 'box breathing', steps: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]], source: 'balban2023',
    why: 'Equal in, hold, out, hold. In one month-long trial, daily five-minute breathing practices, this one included, improved mood; cyclic sighing did most.' }),
  b478: Object.freeze({ name: '4-7-8: 4 s in, hold 7, 8 s out', short: '4-7-8 breathing', steps: [['in', 4], ['hold', 7], ['out', 8]], source: 'vierra2022',
    why: 'A slow pattern with a long hold, often used before sleep. One small study found a lower heart rate straight afterwards; there is little other evidence.' }),
});

/** Does this pattern hold the breath? */
export const hasHold = pat => !!pat?.steps?.some(([ph]) => ph === 'hold');

/** Shown under the pattern choice whenever a pattern holds the breath. Wording is a [J] judgement, not from a trial;
 *  it is on the clinician's review list in docs/roadmap/mind.md. */
export const HOLD_CAUTION = 'This pattern holds the breath. If you feel dizzy, tingly or short of breath, stop and breathe normally. If you are pregnant or have a heart or lung condition, choose a pattern without holds.';

/** The line under the pattern choice: what it is and what the evidence is, or '' for the two older patterns. */
export function patternNote(id) {
  const p = EXTRA_PATTERNS[id]; if (!p) return '';
  return `${p.why} (${SOURCES[p.source].cite}.)`;
}

const ease = p => 0.5 - Math.cos(Math.PI * p) / 2;
/**
 * Where a pattern is at t seconds: { phase, progress 0–1, scale 0–1 (how full the circle is), left (whole seconds left
 * in this phase, counting down to 1) }. Handles 'in', 'out' and 'hold'. A hold keeps the level the phase before it
 * reached: full after a breath in, empty after a breath out.
 */
export function phaseAt(t, steps) {
  const cyc = steps.reduce((a, [, d]) => a + d, 0), x = ((t % cyc) + cyc) % cyc;
  let acc = 0, level = levelAfter(steps, 0);
  for (const [phase, d] of steps) {
    if (x < acc + d) {
      const p = (x - acc) / d;
      const scale = phase === 'in' ? level + (1 - level) * ease(p) : phase === 'out' ? level * (1 - ease(p)) : level;
      return { phase, progress: p, scale, left: Math.max(1, Math.ceil(d - (x - acc))) };
    }
    acc += d; level = phase === 'in' ? 1 : phase === 'out' ? 0 : level;
  }
  return { phase: steps[0][0], progress: 0, scale: 0, left: steps[0][1] };
}
// The level a hold at index i carries: that of the nearest breath before it (wrapping round the cycle).
function levelAfter(steps, i) {
  for (let k = 1; k <= steps.length; k++) { const ph = steps[(i - k + steps.length) % steps.length][0]; if (ph === 'in') return 1; if (ph === 'out') return 0; }
  return 0;
}

/** Whole cycles that fit in a session of this many minutes (for the "about N rounds" line). */
export const roundsIn = (pat, minutes) => Math.floor(minutes * 60 / pat.steps.reduce((a, [, d]) => a + d, 0));
