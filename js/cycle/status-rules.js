// Cycle status rules (QK 2026-12-10): what the cycle features show for each situation she declares at sign-up or in
// cycle settings. Data only; the engine is js/cycle/status.js and the reasoning and sources are in docs/cycle-logic.md.
// EVERY rule here is [J]: needs QK's sign-off. Declared by her, never worked out by the app: the app never names a
// cause, never diagnoses, and is not contraception or fertility advice.

/** "Hormonal contraception?" A copper coil has no hormones, so it counts as a natural cycle. */
export const CONTRACEPTION = Object.freeze({
  no: 'No', pill: 'Pill', implant: 'Implant or injection', hormonalIud: 'Hormonal coil (IUD)',
  copperIud: 'Copper coil (no hormones)', other: 'Other',
});
export const HORMONAL = Object.freeze(['pill', 'implant', 'hormonalIud']);
/** "Anything that affects your cycle right now?" Pick any. */
export const AFFECTS = Object.freeze({
  pregnant: 'Pregnant', breastfeeding: 'Breastfeeding', recentBaby: 'Recently had a baby',
  perimenopause: 'Perimenopause or menopause', pmos: 'PMOS, previously called PCOS (diagnosed)', thyroid: 'Thyroid condition (diagnosed)', none: 'None',
});
/** Older or other names she may know a condition by → the stable id. PCOS was renamed PMOS (polyendocrine metabolic
 *  ovarian syndrome) in 2026; a stored 'pcos' answer reads as 'pmos', and search accepts both names. */
export const ALIASES = Object.freeze({ pcos: 'pmos', pmos: 'pmos', 'polycystic ovary syndrome': 'pmos', 'polyendocrine metabolic ovarian syndrome': 'pmos' });
export const REGULARITY = Object.freeze({ regular: 'Regular', irregular: 'Irregular', none: 'No periods' });

/** Which existing cycle situation (js/cycle/model.js SITUATIONS) each answer sets, so the rest of the cycle code
 *  (reminders, doctor checks, premenstrual and midlife modes) keeps working from one source. */
export const TO_SITUATION = Object.freeze({ hormonal: 'hormonalContraception', pregnant: 'pregnant', breastfeeding: 'postpartum', recentBaby: 'postpartum', perimenopause: 'perimenopause' });

/** Order matters: the first status that applies wins. */
export const ORDER = Object.freeze(['pregnant', 'postpartum', 'hormonal', 'perimenopause', 'pmos', 'thyroid', 'irregular', 'natural']);

// show: periodPrediction | fertileWindow | lhWindow (window from LH strips) | ovulationConfirm (per cycle, from
// temperature or a PdG strip) | phaseCards (phase-based training, food and recovery) | symptoms | bleedPatterns
// (patterns by bleed or pill week instead of by cycle) | tshTrend.
export const RULES = Object.freeze({
  natural: { label: 'Natural cycle',
    show: { periodPrediction: true, fertileWindow: true, lhWindow: true, ovulationConfirm: true, phaseCards: true, symptoms: true },
    lines: [] },
  hormonal: { label: 'Hormonal contraception',
    show: { periodPrediction: 'bleed', symptoms: true, bleedPatterns: true },
    lines: ['No ovulation estimate or window: hormonal contraception usually stops ovulation.', 'Bleeds and symptoms are still tracked, and patterns are shown by bleed or pill week.'] },
  pregnant: { label: 'Pregnant',
    show: { symptoms: true },
    lines: ['Cycle estimates and phase-based training are paused.', 'Talk to your doctor or midwife about training in pregnancy.'] },
  postpartum: { label: 'After a baby or breastfeeding',
    show: { symptoms: true },
    resumeAfterCycles: 2,
    lines: ['Cycle estimates are paused until your periods come back and 2 cycles are logged.', 'Coming back to training after a baby: build up gently, and check with your doctor first.'] },
  perimenopause: { label: 'Perimenopause or menopause',
    show: { symptoms: true, periodPrediction: 'low' },
    lines: ['Irregular cycles are expected now, so any period estimate is low confidence.', 'Symptom tracking carries on as usual.'] },
  pmos: { label: 'PMOS (previously called PCOS)',
    show: { periodPrediction: 'low', ovulationConfirm: true, symptoms: true, phaseCards: true },
    lines: ['With PMOS (previously called PCOS), ovulation (LH) tests can show misleading or several positives, so the app does not estimate from them.', 'The app does not confirm ovulation. It lists the temperature and progesterone (PdG) results you log.', 'If you want certainty, ask your doctor about a mid-luteal progesterone blood test or ultrasound tracking.'] },
  thyroid: { label: 'Thyroid condition',
    show: { periodPrediction: true, fertileWindow: true, lhWindow: true, ovulationConfirm: true, phaseCards: true, symptoms: true, tshTrend: true },
    irregularLine: 'Your cycles look irregular. Talk to your doctor; thyroid levels can affect cycles.',
    lines: ['Tracked as usual. Your TSH results from Bloods are shown here.'] },
  irregular: { label: 'Irregular or no periods',
    show: { periodPrediction: 'low', ovulationConfirm: true, symptoms: true },
    lines: ['Your cycles vary, so any period estimate is low confidence.'] },
});

/** The irregular-periods check (only when nothing above is declared, or a copper coil). [J] */
export const IRREGULAR = Object.freeze({
  noPeriodDays: 90,       // 3 months with no period logged
  trackedDays: 90,        // and at least 3 months of tracking behind any "very irregular" judgement
  spreadDays: 20,         // very irregular: cycle lengths differ by 20 days or more…
  longCycleDays: 45,      // …or any cycle longer than 45 days
  highLoadDaysPerWeek: 5, // high training load: 5 or more training days a week, over 4 weeks
  lowEaKcalPerKgFfm: 30,  // low energy availability (Loucks): under 30 kcal per kg fat-free mass a day
  minFoodDays: 7,         // energy check needs at least 7 logged food days in the last 28
  sessionKcalPerKg: 6,    // estimated training cost: 6 kcal per kg body weight per training day
  fatFreeShare: 0.75,     // fat-free mass ≈ 75% of body weight when no body fat is known
});
export const GAP_UNCONFIRMED_CARD = 'No period has been logged for 3 months. That may only mean one was not logged. If you have not had one, a doctor\'s check is worth it, and let\'s check you\'re eating enough for your training.';
export const IRREGULAR_CARD = 'Your periods have been irregular for 3 months. Talk to a doctor, and let\'s check you\'re eating enough for your training.';
