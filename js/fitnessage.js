// Fitness Age: your estimated aerobic fitness (VO2peak) turned into the age whose healthy average matches it.
// Pure maths, unit tested. Research and exact sources: SCIENCE.md, "Fitness Age".
//
// ONE METHOD (23 Dec 2026, audit 04 finding 8): this file holds the only copy of the equation and the reference means.
// js/lg-core.js (the four results) imports them from here. What a member is shown is the nearest AGE GROUP
// (nearestBand below), on the Longevity row, the Fitness estimate screen and the four results alike. The whole-year
// figure (ageForVo2) is kept in the record for the board and the coach copy. Since 26 Dec 2026 no member screen shows it.
// 1. Estimated fitness (eCRF, mL/kg/min): the HUNT Study non-exercise model (Nauman et al. 2017, Mayo Clinic
//    Proceedings 92(2):218-227, PMID 27866655, doi:10.1016/j.mayocp.2016.10.007; adults 30 to 74). The equations as printed in
//    doi:10.3389/fnbeh.2019.00053, doi:10.1161/JAHA.118.010293 and doi:10.1038/s41598-025-29410-7:
//      men   = 105.91 − 0.334·age − 0.402·waist − 0.144·restingHR + 3.102·PA
//      women =  78.00 − 0.297·age − 0.270·waist − 0.110·restingHR + 2.674·PA
//    PA = 1 when you meet the activity guideline (150 min moderate or 75 min vigorous a week), else 0.
// 2. Fitness Age: the age at which healthy Norwegians of your sex average that VO2max
//    (HUNT 3 fitness study. 14 Dec 2026 citation check: the DOI below is Loe H et al. 2013, PLoS One 8(5):e64319, PMID 23691196,
//    3,816 adults, not Aspenes 2011. All 12 means checked against Table 2 of the full text on 26 Dec 2026; the published
//    correction, PMC3820805, moves a PDF heading and no value.
//    doi:10.1371/journal.pone.0064319, Table 2).
// Estimated fitness predicts mortality: each 1 MET (3.5 mL/kg/min) higher ≈ 15% lower all-cause death risk in men
// (Nes et al. 2014, doi:10.1249/MSS.0000000000000219).

export const EQ = {
  male: { c: 105.91, age: 0.334, waist: 0.402, rhr: 0.144, pa: 3.102 },
  female: { c: 78.0, age: 0.297, waist: 0.27, rhr: 0.11, pa: 2.674 },
};

// Mean VO2max (mL/kg/min) by age group, healthy HUNT 3 participants (Loe 2013, PMID 23691196, Table 2; see the note above). Plotted at group mid-age.
export const REF = {
  male: [[25, 54.4], [35, 49.1], [45, 47.2], [55, 42.6], [65, 39.2], [75, 35.3]],
  female: [[25, 43.0], [35, 40.0], [45, 38.4], [55, 34.4], [65, 31.1], [75, 28.3]],
};
export const MIN_AGE = 18, MAX_AGE = 90;
/** The age groups of the reference table, and the nearest group to an estimate. Ties (within 1e-9) → both groups;
 *  beyond the ends → outside. [Q] showing the nearest group mean is this app's convention, not a personal age. */
export const BANDS = Object.freeze(['20–29', '30–39', '40–49', '50–59', '60–69', '70+']);
export function nearestBand(v, sex) {
  const r = (REF[sex] || []).map(([, m]) => m); if (!r.length || !Number.isFinite(+v)) return null;
  if (v > r[0]) return { kind: 'above-highest', bands: [BANDS[0]], label: 'Above the highest group average' };
  if (v < r[r.length - 1]) return { kind: 'below-lowest', bands: [BANDS[r.length - 1]], label: 'Below the lowest group average' };
  const d = r.map(m => Math.abs(v - m)), min = Math.min(...d);
  const idx = d.map((x, i) => (Math.abs(x - min) <= 1e-9 ? i : -1)).filter(i => i >= 0);
  if (idx.length > 1) return { kind: 'between', bands: idx.map(i => BANDS[i]), label: `Between the ${idx.map(i => BANDS[i]).join(' and ')} groups` };
  return { kind: 'band', bands: [BANDS[idx[0]]], label: `Similar to the ${BANDS[idx[0]]} group average` };
}
/** The group for a saved estimate: from its mL/kg/min when stored, else from its whole-year figure (older records;
 *  the year is a straight-line reading of the same table, so the nearest group mid-age is the nearest group mean). */
export function bandOf(test) {
  if (!test) return null;
  // 26 Dec 2026: the group comes from the unrounded estimate when it was kept; rounding for display never moves a group.
  if (Number.isFinite(test.raw) && (test.sex === 'male' || test.sex === 'female')) return nearestBand(test.raw, test.sex);
  if (Number.isFinite(+test.vo2) && (test.sex === 'male' || test.sex === 'female')) return nearestBand(+test.vo2, test.sex);
  const y = +test.fitnessAge; if (!Number.isFinite(y)) return null;
  const i = Math.max(0, Math.min(BANDS.length - 1, Math.round((y - 25) / 10)));
  return { kind: 'band', bands: [BANDS[i]], label: `Similar to the ${BANDS[i]} group average` };
}
/** For any member screen outside Longevity (26 Dec 2026): the group in words, whether it is an older estimate made with the
 *  earlier Yes/No activity question, and whether a confirmed one sits in a younger group than the member's own age. */
export function memberGroup(t) {
  const b = bandOf(t); if (!b) return null;
  const previous = !(t.activity && typeof t.activity === 'object'), top = { '20–29': 29, '30–39': 39, '40–49': 49, '50–59': 59, '60–69': 69 }[b.bands.at(-1)] ?? 200;
  return { group: b.kind === 'above-highest' ? 'above 20–29' : b.kind === 'below-lowest' ? 'below 70+' : b.bands.join(' / '), previous, younger: !previous && Number.isFinite(+t.age) && top < +t.age };
}
/** A check is saved on the private Longevity screen only: a date to look again and nothing else (js/lg-history.js). */
export const privateCheckOnly = (S, now = Date.now()) => S?.longevity?.due?.fitage != null && !visibleTests(S, now).length;
/** Short text for a row: "40–49", or "30–39 / 40–49" on a tie. */
export const bandShort = b => (b ? b.bands.join(' / ') : null);
const sexOf = s => (s === 'female' ? 'female' : 'male');

/** Is this complete enough to calculate? Returns the missing pieces (empty = ready). */
export function missing({ sex, age, waistCm, rhr } = {}) {
  const m = [];
  // The model has male and female equations only. Any other value ('unknown', a typo, a legacy import) abstains like a
  // blank answer, instead of quietly using the male equation (13 Dec 2026 review, skin-genetics.md P1 longevity).
  if (sex !== 'male' && sex !== 'female') m.push('sex');
  if (!(age >= MIN_AGE && age <= MAX_AGE)) m.push('age');
  if (!(waistCm >= 50 && waistCm <= 200)) m.push('waist');
  if (!(rhr >= 30 && rhr <= 130)) m.push('rhr');
  return m;
}

/** Estimated VO2peak (mL/kg/min) from the HUNT non-exercise model. */
export function ecrf({ sex, age, waistCm, rhr, active }) {
  const e = EQ[sexOf(sex)];
  return e.c - e.age * age - e.waist * waistCm - e.rhr * rhr + e.pa * (active ? 1 : 0);
}

/** Average VO2max of healthy people this age (linear between age groups, end slopes carried beyond). */
export function refVo2(age, sex) {
  const r = REF[sexOf(sex)];
  let i = r.findIndex(([a]) => a >= age);
  if (i <= 0) i = i === 0 ? 1 : r.length - 1; // before first point → first segment; after last → last segment
  const [a0, v0] = r[i - 1], [a1, v1] = r[i];
  return v0 + (v1 - v0) * (age - a0) / (a1 - a0);
}

/** The age whose healthy average matches this VO2, rounded to a whole year and kept within 18–90. */
export function ageForVo2(vo2, sex) {
  const r = REF[sexOf(sex)];
  let i = r.findIndex(([, v]) => v <= vo2); // reference falls with age
  if (i <= 0) i = i === 0 ? 1 : r.length - 1;
  const [a0, v0] = r[i - 1], [a1, v1] = r[i];
  const a = a0 + (a1 - a0) * (vo2 - v0) / (v1 - v0);
  return Math.round(Math.min(MAX_AGE, Math.max(MIN_AGE, a)));
}

/** Weekly activity from the training log: does it meet 150 min moderate / 75 min vigorous? */
export function meetsGuideline({ weeks = [], minsPerSession = 50 } = {}) {
  // weeks: sessions per week for recent full weeks (most recent last). Needs 2+ weeks so one good week isn't enough.
  if (weeks.length < 2) return null;
  const avg = weeks.reduce((a, b) => a + b, 0) / weeks.length;
  return avg * minsPerSession >= 150;
}

/** Full result. */
export function fitnessAge(input) {
  if (missing(input).length) return null;
  const vo2 = ecrf(input), fa = ageForVo2(vo2, input.sex);
  return { vo2: Math.round(vo2 * 10) / 10, met: Math.round(vo2 / 3.5 * 10) / 10, fitnessAge: fa, diff: fa - Math.round(input.age), pct: Math.round(vo2 / refVo2(input.age, input.sex) * 100) };
}

// WHO waist cut-offs for raised risk: 94 cm men, 80 cm women.
export const WAIST_LINE = Object.freeze({ male: 94, female: 80 }), PULSE_LINE = 60;
/** 31 Dec 2026: the member's weakest part, for the one next step: 'activity', 'waist', 'rhr' or null. Each part's distance
 *  from its line (the same lines levers() uses) goes through the study's own equation, so the three can be compared. No years.
 *  'recheck': a resting pulse of 100 or more, the line js/longevity.js already uses; it is measured again before anything else.
 *  [J] choosing the largest shortfall is our judgement. noWaist: the waist is never named to this member. */
export const PULSE_RECHECK = 100;
export function weakestPart({ sex, waistCm, rhr, active } = {}, { noWaist = false } = {}) {
  const e = EQ[sex]; if (!e) return null;
  if (rhr >= PULSE_RECHECK) return 'recheck';
  const short = [['activity', active ? 0 : e.pa], ['waist', noWaist ? 0 : (waistCm - WAIST_LINE[sex]) * e.waist], ['rhr', (rhr - PULSE_LINE) * e.rhr]].filter(([, v]) => v > 0);
  return short.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** What would make you younger: the changes in your control, each with the years it's worth. Biggest first. */
export function levers(input) {
  const base = fitnessAge(input); if (!base) return [];
  const male = sexOf(input.sex) === 'male', out = [];
  const gain = (id, text, change) => {
    const r = fitnessAge({ ...input, ...change });
    const years = base.fitnessAge - r.fitnessAge;
    if (years >= 1) out.push({ id, text, years });
  };
  if (!input.active) gain('active', 'Train or move briskly 150 minutes a week (3 sessions of 50 minutes counts)', { active: true });
  if (input.waistCm > (male ? WAIST_LINE.male : WAIST_LINE.female)) gain('waist', 'Bring your waist down 5 cm', { waistCm: input.waistCm - 5 });
  if (input.rhr > PULSE_LINE) gain('rhr', 'Lower your resting heart rate by 5 beats (regular cardio often does this over months)', { rhr: input.rhr - 5 });
  return out.sort((a, b) => b.years - a.years);
}

/** Retest due? Monthly, so changes have time to show. [Q] 30 days is QK's coaching choice for how often to re-estimate;
 *  it is not from a study and decides nothing about health. */
export const RETEST_DAYS = 30;
export const retestDue = (tests = [], now = Date.now()) => tests.length > 0 && now - tests[tests.length - 1].at >= RETEST_DAYS * 864e5;

/* ---------- Extra body markers: each compared with what the research found, not part of the number ---------- */

/** Push-ups in one go (men, Yang et al. 2019, doi:10.1001/jamanetworkopen.2018.8341). The groups (over 40, 11 to 40,
 *  10 or fewer) and the 96% figure are the paper's as recorded in SCIENCE.md "Fitness Age"; that DOI was not re-opened
 *  on 25 Dec 2026, so treat the figure as cited, not re-checked. The study was of male firefighters. */
export function pushupNote(n) {
  if (!(n >= 0)) return null;
  if (n > 40) return { level: 'great', text: 'Over 40. In one study of male firefighters, this group had far fewer heart events over 10 years. It shows a link, not a promise.' };
  if (n >= 11) return { level: 'ok', text: `${n}: every step towards 40 counts.` };
  return { level: 'low', text: `${n}: a good one to build.` };
}

/** Sit-and-rise score, 0–10 (Brito et al. 2012, doi:10.1177/2047487312471759; the bands 8 to 10, 4 to 7.5 and under 4
 *  and the 21% figure are the paper's as recorded in SCIENCE.md, not re-opened on 25 Dec 2026). Start at 10, minus 1 per hand, knee,
 *  forearm or leg-side used for support (down and up), minus 0.5 for a wobble. */
export function sitRiseNote(score) {
  if (!(score >= 0 && score <= 10)) return null;
  if (score >= 8) return { level: 'great', text: `${score}/10: the top group in the study, with the lowest death rate.` };
  if (score >= 4) return { level: 'ok', text: `${score}/10: each extra point was linked to 21% lower mortality. Mobility and leg strength move it.` };
  return { level: 'low', text: `${score}/10: the group with the highest risk in the study. Squats, lunges and hip mobility work help most.` };
}

/** Resting heart rate note.
 *  [P] The figure: Zhang D, Shen X, Qi X. CMAJ 2016;188(3):E53-E63, PMID 26598376, doi:10.1503/cmaj.150535 (46 cohort
 *      studies; record opened in PubMed on 25 Dec 2026): each 10 beats a minute HIGHER went with a relative risk of
 *      1.09 for death from any cause. The paper reports the higher direction, so the text says it that way round.
 *  [J] The two lines that choose the wording, under 60 and over 75 beats a minute, are OUR JUDGEMENT for tone only
 *      (the paper's own groups were under 60, 60 to 80 and over 80). They are not clinical limits and flag nothing.
 *  Wording (25 Dec 2026): a link across many people, never a promise for one person, and no "strong heart" claim:
 *  a low resting rate has other causes too. */
export function rhrNote(rhr) {
  if (!(rhr >= 30)) return null;
  const LINK = 'Across many studies, each 10 beats higher was linked to about 9% higher mortality. That is a link across large groups, not a forecast for you.';
  if (rhr < 60) return { level: 'great', text: `${rhr} bpm: a low resting rate. ${LINK}` };
  if (rhr <= 75) return { level: 'ok', text: `${rhr} bpm: a common resting rate. ${LINK}` };
  return { level: 'low', text: `${rhr} bpm: on the high side. ${LINK} Regular aerobic exercise is linked to a lower resting rate over months; if yours stays high at rest, mention it to your doctor.` };
}

/* A gap in logging can prompt a review. Only a confirmed reassessment changes the result.
   [J] 14 days is our judgement for when to ask "has anything changed?"; it changes no number. */
export const LAPSE_DAYS = 14;
export function daysSinceTraining(sessions = [], now = Date.now()) {
  const real = sessions.filter(s => !s.demo && Number.isFinite(s.at) && s.at <= now).map(s => s.at);
  return real.length ? Math.floor((now - Math.max(...real)) / 864e5) : null;
}
// A legacy estimate is a historical record. An explicit projection, a corrupt
// timestamp or a later record cannot substitute for the assessment in this view.
export function validTest(t, now) {
  return t && Number.isFinite(t.at) && t.at > 0 && t.at <= now &&
    Number.isFinite(t.fitnessAge) && t.fitnessAge >= 18 && t.fitnessAge <= 90 &&
    !t.lapsed && !t.projection && !t.deleted;
}
export function visibleTests(S, now=Date.now()) {
  return S?.prefs?.hideFitnessAge ? [] : (S?.fitage || []).filter(t=>validTest(t,now)).sort((a,b)=>a.at-b.at);
}
export function liveFitAge(tests = [], sessions = [], now = Date.now()) {
  const t = tests.filter(t => validTest(t,now))
    .reduce((latest, item) => !latest || item.at >= latest.at ? item : latest, null);
  if (!t) return null;
  const off = daysSinceTraining(sessions, now);
  const ageDays = Math.floor((now - t.at) / 864e5);
  const gap = ageDays >= LAPSE_DAYS && off !== null && off >= LAPSE_DAYS;
  return { ...t, daysOff: off, lapsed: false, needsUpdate: gap || ageDays >= RETEST_DAYS };
}
// Backward compatible for clients with an old import. No counterfactual score goes to another device.
export function ifStopped() { return null; }
