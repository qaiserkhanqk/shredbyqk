// What lifting, cardio, steps and protein do in each diet phase (QK, 26 Dec 2026: "all these intelligences should be
// connected... depending on what the research says"). Pure: no DOM, no storage, no clock. The phase itself is decided by
// the nutrition side; this file only answers "and what does training do about it?".
//
// What the evidence says, and what it does not (docs/clinical-review/phase-training.md has the full table):
//  • Cut: keep the sets and keep the weights heavy. 5 against 3 sets per exercise made no difference to lean mass over
//    6 weeks in a deficit (Roth 2023, PMID 36114738), and a review found no case for cutting volume because of a deficit
//    (Roth 2022, PMID 35146569). A deficit does blunt gains in lean mass (Murphy & Koehler 2022, PMID 34623696), so the
//    app adds no set BY ITSELF in a cut [J]. The member's own "that was easy" still adds one.
//  • Diet break: training carries on as planned. In the break trials lifting continued (Peos 2021, PMID 33587549;
//    Siedler 2023, PMID 37181269). No trial has compared less volume with the same volume in a break, so "no change" is
//    a default and not a finding. A light week belongs to tiredness or the schedule, not to the break.
//  • Coming back up after a cut: hold two weeks, then normal progress [J]. No trial of the pace was found.
//  • Tired in a cut: take sets off before weight comes off the bar. Keeping the load is what holds strength when the
//    dose is small (Spiering 2021, PMID 33629972; not studied in a deficit). Always an offer, never automatic.
export const TRAIN_V = 1;
export const REVERSE_HOLD_WEEKS = 2;  // [J]
export const TIRED_SIGNS = 2;         // [J] two different signs, so one bad night never trims a plan
export const LIFTS_DOWN_PCT = -5;     // the same line js/adapt.js already uses for "your lifts are dipping"

/** The signs of falling behind on recovery, from js/signals.js readSignals. Unknown is never a sign. */
export function tiredSigns(s = {}) {
  const out = [], w = s.wellbeing || {}, n = w.days >= 3;
  if (Number.isFinite(s.strength?.change) && s.strength.change <= LIFTS_DOWN_PCT) out.push('lifts');
  // Short nights and rough mornings are usually the same thing seen twice, so together they are one sign.
  if (n && ((Number.isFinite(w.sleepH) && w.sleepH < 6) || w.rough >= 3)) out.push('sleep');
  if (n && w.stressed >= 3) out.push('stress');
  return out;
}

const PLAN = Object.freeze({
  cut: { autoAdd: false, line: 'Keep your weights heavy. Same sets.' },
  break: { autoAdd: false, line: 'Train as planned.' },
  reverse: { autoAdd: false, line: 'Same sets while food comes up.' },
  hold: { autoAdd: true, line: 'Train and progress as normal.' },
  build: { autoAdd: true, line: 'Good time to add weight and sets.' },
});

/**
 * o: { phase: 'cut' | 'break' | 'reverse' | 'hold' | 'build' | null, weeksIn, signals, lightWeek }
 * Returns { phase, autoAdd, offerTrim, signs, line }.
 *  autoAdd   may the app add a set by itself? (the member's own rating is not stopped by this)
 *  offerTrim offer one set fewer on the extras, same weights. Needs a tap. Never during a light week.
 * An unknown phase changes nothing: training then runs on its own rules, as before.
 */
export function trainFor(o = {}) {
  const p = PLAN[o.phase]; if (!p) return { phase: null, autoAdd: true, offerTrim: false, signs: [], line: '' };
  const signs = tiredSigns(o.signals), tired = signs.length >= TIRED_SIGNS;
  const back = o.phase === 'reverse' && +o.weeksIn >= REVERSE_HOLD_WEEKS && !tired;
  const offerTrim = (o.phase === 'cut' || o.phase === 'reverse') && tired && !o.lightWeek;
  return { phase: o.phase, autoAdd: back || (p.autoAdd && !tired), offerTrim, signs,
    line: offerTrim ? 'You look tired. One set less on the extras, same weights.' : back ? 'Sets can go up again.' : p.line };
}
