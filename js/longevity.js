// Longevity: simple tests with published research behind them, a "weakest lever" that adapts the advice to the person,
// and a "Healthspan fitness score" built from the tests.
// The score describes fitness today. It is NOT a prediction of lifespan, a "biological age" or a personal risk figure,
// and the app never shows it as one (docs/research/skin-longevity-bloods-2026-11-29.md).
//
// 14 Dec 2026 5/5 work (longevity): every figure below was checked against the paper's own PubMed record, and each
// item is marked [R] the study says it, [C] convention, or [J] our judgement. Full list, limits and what was not
// found: docs/research/longevity-evidence-2026-12-14.md. Effect sizes come from population studies: they describe
// groups, not one person, and they are associations, not proof that changing the number changes the outcome.
//   cardio fitness   [R] each +1 MET of fitness went with 13% lower mortality, RR 0.87 (Kodama 2009, PMID 19454641).
//   push-ups         [R] men able to do more push-ups had fewer heart events over 10 years (Yang 2019, PMID 30768197;
//                    active adult men only). [J] the age and sex targets in pushupTarget().
//   sitting-rising   [R] each point went with 21% better survival, ages 51–80 (Brito 2014, PMID 23242910).
//   one-leg stance   [R] not holding 10 s went with HR 1.84 for mortality, ages 51–75 (Araújo 2022, PMID 35728834).
//   steps            [R] more daily steps went with lower mortality (Paluch 2022, PMID 35247352; Ding 2025, PMID
//                    40713949). [J] the 2,000 → 8,000 scoring line and the "7,000 before 10,000" advice: the exact
//                    step figures were not in the abstracts read and need a full-text check.
//   strength work    [R] 30–60 min a week went with 10–17% lower mortality (Momma 2022, PMID 35228201).
//   grip strength    [R] each 5 kg lower went with HR 1.16 for mortality (Leong 2015, PMID 25982160). Recorded, not
//                    scored: the app holds no age-and-sex grip table.
//   waist ÷ height   [R] 0.5 as the boundary (Ashwell 2012, PMID 22106927; Jayedi 2020, PMID 32967840). [C] also the
//                    NICE public message "keep your waist under half your height".
//   resting pulse    [R] each +10 beats a minute went with RR 1.09 for mortality (Zhang 2016, PMID 26598376).
//   sleep regularity [R] more regular sleepers had 20–48% lower mortality than the least regular fifth (Windred 2024,
//                    PMID 37738616; measured by wrist accelerometer). [J] the app's stand-in: how much nightly sleep
//                    hours vary.
// [J] ALL scoring bands, the six weights and the "85 = fine" line are our judgement: no study gives them. Age-and-sex
// percentile tables (FRIEND, ACSM) are not in yet. Pure; tests/longevity.test.mjs and tests/longevity-5of5.test.mjs.
import { ageForVo2 } from './fitnessage.js';
import { ratio as waistToHeight, shapeScore } from './whtr.js'; // 23 Dec 2026: one waist-to-height implementation
const DAY = 864e5, FRESH = 90 * DAY;
const clamp = (x, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const lerp = (x, x0, x1) => clamp((x - x0) / (x1 - x0) * 100);

export const TESTS = Object.freeze([
  { id: 'srt', name: 'Sit and rise', unit: 'points (0–10)', min: 0, max: 10, step: 0.5, how: 'Barefoot, cross your legs and sit down on the floor, then stand up again. Start with 10. Take off 1 point for each hand, knee, forearm or side of the leg you use for support, going down or coming up, and half a point if you wobble. Have a chair or a person beside you.' },
  { id: 'oneLeg', name: 'One-leg stand', unit: 'seconds (up to 10), weaker leg', min: 0, max: 10, step: 1, how: 'Stand near a wall. Lift one foot and rest it against the back of the other calf, arms by your sides, eyes ahead. Time how long you hold it, up to 10 seconds. Try both legs and enter the lower time.' },
  { id: 'pushups', name: 'Push-ups', unit: 'in one go', min: 0, max: 120, step: 1, how: 'As many full push-ups as you can without stopping, chest to a fist\'s height from the floor, body straight. Stop when your form breaks. Skip this with a shoulder, elbow or wrist injury.' },
  { id: 'waist', name: 'Waist', unit: 'cm', min: 40, max: 200, step: 0.5, how: 'Tape measure around your bare waist, midway between your lowest rib and the top of your hip bone, after breathing out normally.' },
  { id: 'restHr', name: 'Resting pulse', unit: 'beats a minute', min: 30, max: 130, step: 1, how: 'Sitting quietly for 5 minutes, ideally in the morning. Count your pulse for 60 seconds, or use Body check on this phone.' },
  { id: 'grip', name: 'Grip strength (optional)', unit: 'kg, stronger hand', min: 5, max: 100, step: 0.5, how: 'Only with a hand dynamometer (many gyms and physios have one). Best of three squeezes with your stronger hand.' },
]);
export const test = id => TESTS.find(t => t.id === id) || null;

/** The latest value of a test from the log [{ id, value, at }], or null if none in the last 90 days. */
export function latest(log = [], id, now = Date.now()) {
  const e = log.filter(x => x.id === id && now - x.at <= FRESH).sort((a, b) => b.at - a.at)[0];
  return e ? { value: e.value, at: e.at } : null;
}
// Push-up target by age and sex for a full score (provisional; men: 40 at 20–29 falling to 15; women about 60%).
// [J] every figure in this line is our judgement: the 40 echoes the top group of Yang 2019 (men only, see
// js/fitnessage.js pushupNote); the fall with age (0.5 a year for men, 0.3 for women), the floors (15 and 9) and the
// 60% for women have no published source. It scales a score; it is not a norm, and the screen must not call it one.
export const pushupTarget = (age = 35, sex = 'male') => Math.round(Math.max(sex === 'female' ? 9 : 15, (sex === 'female' ? 24 : 40) - Math.max(0, age - 29) * (sex === 'female' ? 0.3 : 0.5)));

/**
 * The six domains, each 0–100 or null when there is no recent data.
 * @param d { age, sex, heightCm, fitnessAge?, pushups?, strengthPerWeek?, srt?, oneLeg?, steps?, waist?, restHr?, sleepQ? }
 *   sleepQ: average morning sleep rating on the app's 1 (best) to 7 scale
 */
export function domains(d = {}) {
  const have = x => x != null && Number.isFinite(+x), avg = xs => { const v = xs.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  // [J] 60 points at your own age, 4 points per year either way: our own scale, no published source (23 Dec 2026).
  const cardio = have(d.fitnessAge) && have(d.age) ? clamp(60 + 4 * (d.age - d.fitnessAge)) : null;
  const strength = avg([have(d.pushups) ? clamp(d.pushups / pushupTarget(d.age, d.sex) * 100) : null, have(d.strengthPerWeek) ? clamp(d.strengthPerWeek / 2 * 100) : null]);
  const balance = avg([have(d.srt) ? clamp(d.srt * 10) : null, have(d.oneLeg) ? clamp(d.oneLeg * 10) : null]);
  const movement = have(d.steps) ? lerp(d.steps, 2000, 8000) : null;
  const whtr = have(d.waist) ? waistToHeight(d.waist, d.heightCm) : null;
  const shape = shapeScore(whtr);
  const recovery = avg([have(d.restHr) ? clamp(100 - (d.restHr - 60) / 30 * 100) : null, have(d.sleepQ) ? clamp((7 - d.sleepQ) / 6 * 100) : null]);
  const r = x => (x == null ? null : Math.round(x));
  return { cardio: r(cardio), strength: r(strength), balance: r(balance), movement: r(movement), shape: r(shape), recovery: r(recovery), whtr };
}
export const WEIGHTS = Object.freeze({ cardio: 25, strength: 20, balance: 15, movement: 20, shape: 10, recovery: 10 });
export const LABELS = Object.freeze({ cardio: 'Heart and lung fitness', strength: 'Strength', balance: 'Balance and mobility', movement: 'Daily movement', shape: 'Waist to height', recovery: 'Recovery' });
/** The overall score: only when at least 4 of the 6 domains have data; weighted over the domains that do. */
export function score(dom) {
  const keys = Object.keys(WEIGHTS).filter(k => dom[k] != null);
  if (keys.length < 4) return { score: null, lo: null, hi: null, have: keys.length, need: 4 - keys.length, missing: Object.keys(WEIGHTS).filter(k => dom[k] == null) };
  const w = keys.reduce((a, k) => a + WEIGHTS[k], 0), sum = keys.reduce((a, k) => a + dom[k] * WEIGHTS[k], 0);
  // The range (14 Dec 2026): where the score could sit once the missing checks are done, from all of them at 0 to all
  // at 100. With every check done lo = hi = score. It says nothing about measurement error, which is not known.
  const rest = 100 - w;
  return { score: Math.round(sum / w), lo: Math.round(sum / 100), hi: Math.round((sum + rest * 100) / 100), have: keys.length, need: 0, missing: Object.keys(WEIGHTS).filter(k => dom[k] == null) };
}
export const SCORE_NOTE = 'A summary of your own checks, put together by us: the bands and weights are our judgement, not from a study. It is not an age, a life-expectancy figure or a medical test.';
/** One next action: the weakest domain, with what to do about it. */
// 25 Dec 2026 (twin brief 10): { hold, noSteps } come from the one activity gate (js/activity-gate.js): hold = it says
// no exercise today, noSteps = it sets no step challenge. A held domain is never the next action.
const HELD_DOMAINS = Object.freeze({ hold: ['cardio', 'strength', 'balance'], noSteps: ['movement'] });
export function nextAction(dom, { hold = false, noSteps = false } = {}) {
  const off = [...(hold ? HELD_DOMAINS.hold : []), ...(noSteps ? HELD_DOMAINS.noSteps : [])];
  const low = Object.keys(WEIGHTS).filter(k => dom[k] != null && !off.includes(k)).sort((a, b) => dom[a] - dom[b])[0];
  if (!low || dom[low] >= 85) return null;
  return { domain: low, text: {
    cardio: 'Add one session a week that leaves you breathing hard for 20 minutes (brisk hills, cycling, intervals), then retest your Fitness Age in a month.',
    strength: 'Two strength sessions a week is the amount the research keeps finding. Follow your Train plan and retest your push-ups in 4 weeks.',
    balance: 'Practise the one-leg stand while you brush your teeth, and sitting down to the floor and up again daily. Both improve quickly with practice.',
    movement: 'Aim for 7,000 steps a day before 10,000. A 15-minute walk after two meals gets most people there.',
    shape: 'Keep your waist under half your height. Your food targets and steps do most of this; measure again in 4 weeks.',
    recovery: 'A regular bedtime and wake time, within the same hour every day, is the first thing to fix.',
  }[low] };
}
/** Safety notes that send people to a doctor rather than to more training. */
export function cautions(d = {}) {
  const out = [];
  if (d.restHr >= 100) out.push('A resting pulse of 100 or more is worth checking with a doctor, especially if it is new.');
  if (d.restHr && d.restHr < 40) out.push('A resting pulse under 40 is normal for some trained athletes; if you also feel dizzy or faint, see a doctor.');
  if (d.oneLeg != null && d.oneLeg < 5 && d.age >= 60) out.push('If you feel unsteady or have fallen in the last year, ask a doctor or physio about a balance check.');
  return out;
}


/* ---------- Fitness Age: the range around the estimate (14 Dec 2026 5/5 work (longevity)) ---------- */
// The questionnaire model estimates VO2 without an exercise test. The published model of this family reports a
// standard error of 5.70 (men) and 5.14 (women) mL/kg/min (Nes 2011, PMID 21502897, doi:10.1249/MSS.0b013e31821d3f6f).
// [J] The app's waist-based equation is the later version (Nes 2014, PMID 24576863; Nauman 2017, PMID 27866655); its
// own error was not in the abstracts we could read, so the 2011 figures stand in and the range is called "about".
export const VO2_SEE = Object.freeze({ male: 5.70, female: 5.14 });
/**
 * About two in three people's measured fitness would fall inside this range (one standard error either side).
 * @returns { vo2Lo, vo2Hi, ageLo, ageHi, text } or null when the estimate or the sex is missing
 */
export function fitnessAgeRange({ vo2, sex } = {}) {
  const see = VO2_SEE[sex]; if (!see || !Number.isFinite(+vo2)) return null;
  const lo = +vo2 - see, hi = +vo2 + see, a = Math.round(ageForVo2(hi, sex)), b = Math.round(ageForVo2(lo, sex));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const ageLo = Math.min(a, b), ageHi = Math.max(a, b);
  return { vo2Lo: Math.round(lo * 10) / 10, vo2Hi: Math.round(hi * 10) / 10, ageLo, ageHi,
    text: `An estimate from a questionnaire, not a measurement. A lab test could put your fitness age anywhere from about ${ageLo} to about ${ageHi}.` };
}

/* ---------- The weakest lever: advice that adapts to the person ---------- */
const S_ = Object.freeze({
  fitness: 'Kodama 2009, fitness and mortality, meta-analysis (PMID 19454641, doi:10.1001/jama.2009.681); Mandsager 2018 (PMID 30646252, doi:10.1001/jamanetworkopen.2018.3605)',
  strength: 'Momma 2022, muscle-strengthening activity, meta-analysis (PMID 35228201, doi:10.1136/bjsports-2021-105061); Leong 2015, grip strength in 17 countries (PMID 25982160, doi:10.1016/S0140-6736(14)62000-6); Celis-Morales 2018 (PMID 29739772, doi:10.1136/bmj.k1651)',
  sleep: 'Windred 2024, sleep regularity and mortality (PMID 37738616, doi:10.1093/sleep/zsad253)',
  steps: 'Paluch 2022, daily steps, meta-analysis of 15 cohorts (PMID 35247352, doi:10.1016/S2468-2667(21)00302-9); Ding 2025 (PMID 40713949, doi:10.1016/S2468-2667(25)00164-1)',
  waist: 'Ashwell 2012, waist-to-height ratio, meta-analysis (PMID 22106927, doi:10.1111/j.1467-789X.2011.00952.x); Jayedi 2020, central fatness and mortality (PMID 32967840, doi:10.1136/bmj.m3324)',
});
export const LEVER_FINE = 85;      // [J] at or above this a lever is not called weak
export const SLEEP_SD = Object.freeze({ good: 30, poor: 120, minNights: 7 }); // [J] minutes of night-to-night variation
export const LEVERS = Object.freeze([
  { id: 'fitness', label: 'Heart and lung fitness', train: true, source: S_.fitness, basis: 'R', scoring: 'J',
    need: 'Do the Fitness Age check.', text: 'Add one session a week that leaves you breathing hard for 20 minutes (brisk hills, cycling, intervals), then repeat your Fitness Age check in a month.' },
  { id: 'strength', label: 'Strength', train: true, source: S_.strength, basis: 'R', scoring: 'J',
    need: 'Log your training, or do the push-up check.', text: 'Two strength sessions a week is the amount the research keeps finding. Follow your Train plan and repeat your push-up check in 4 weeks.' },
  { id: 'sleep', label: 'Sleep regularity', train: false, source: S_.sleep, basis: 'R', scoring: 'J',
    need: 'Log your sleep hours on 7 mornings.', text: 'Your sleep hours swing a lot from night to night. Keep bedtime and wake time within the same hour every day, weekends too.' },
  { id: 'steps', label: 'Daily steps', train: false, source: S_.steps, basis: 'R', scoring: 'J',
    need: 'Log or sync your steps on 3 days.', text: 'Aim for 7,000 steps a day before 10,000. A 15-minute walk after two meals gets most people there.' },
  { id: 'waist', label: 'Waist to height', train: false, source: S_.waist, basis: 'R', scoring: 'J',
    need: 'Measure your waist.', text: 'Keep your waist under half your height. Your food targets and steps do most of this; measure again in 4 weeks.' },
]);
/**
 * The five levers with the person's own numbers. score is null when the app has no recent data: unknown, never 0.
 * d: the domains() input plus { sleepSdMin (night-to-night variation in sleep, minutes), sleepNights, grip }
 * @returns [{ id, label, score, known, value, source, basis, scoring, note? }]
 */
export function levers(d = {}) {
  const dom = domains(d), have = x => x != null && Number.isFinite(+x);
  const sleep = have(d.sleepSdMin) && (d.sleepNights ?? SLEEP_SD.minNights) >= SLEEP_SD.minNights ? Math.round(clamp((SLEEP_SD.poor - d.sleepSdMin) / (SLEEP_SD.poor - SLEEP_SD.good) * 100)) : null;
  const score = { fitness: dom.cardio, strength: dom.strength, sleep, steps: dom.movement, waist: dom.shape };
  const value = { fitness: have(d.fitnessAge) ? (d.fitnessGroup ? `fitness age group ${d.fitnessGroup}` : 'from your last fitness estimate') : null, strength: [have(d.pushups) ? `${d.pushups} push-ups` : null, have(d.strengthPerWeek) ? `${Math.round(d.strengthPerWeek * 10) / 10} sessions a week` : null].filter(Boolean).join(', ') || null,
    sleep: sleep == null ? null : `sleep varies by about ${Math.round(d.sleepSdMin)} minutes a night`, steps: have(d.steps) ? `${Math.round(d.steps / 100) * 100} steps a day` : null, waist: dom.whtr != null ? `waist ÷ height ${dom.whtr}` : null };
  return LEVERS.map(l => ({ id: l.id, label: l.label, score: score[l.id] ?? null, known: score[l.id] != null, value: value[l.id], source: l.source, basis: l.basis, scoring: l.scoring,
    ...(l.id === 'strength' && have(d.grip) ? { note: `Grip ${d.grip} kg is recorded but not scored: the app has no age-and-sex grip table.` } : {}) }));
}
/**
 * The one lever to work on: the lowest-scoring lever the app has data for. Unknown levers are never picked as
 * "weakest" and never counted as fine: they are listed with what would fill them in.
 * hold: true (injury, illness, an urgent blood result, or the activity gate saying no exercise) → a training lever is
 * never suggested. noSteps: true (the gate sets no step challenge) → the steps lever is not suggested either.
 * @returns { lever: { id, label, score, value, text, source, basis } | null, why, unknown: [{ id, label, need }], all }
 */
export function weakestLever(d = {}, { hold = false, noSteps = false } = {}) {
  const all = levers(d), def = id => LEVERS.find(l => l.id === id);
  const unknown = all.filter(l => !l.known).map(l => ({ id: l.id, label: l.label, need: def(l.id).need }));
  // noSteps (twin brief 10, 25 Dec 2026): the activity gate sets no step challenge today, so "aim for 7,000 steps" is
  // not suggested either. Same wording as a training hold.
  const out = l => (hold && def(l.id).train) || (noSteps && l.id === 'steps');
  const ranked = all.filter(l => l.known && !out(l)).sort((a, b) => a.score - b.score);
  const held = (hold || noSteps) && all.some(l => l.known && out(l) && l.score < LEVER_FINE);
  const low = ranked[0];
  if (!low) return { lever: null, why: all.some(l => l.known) ? 'A safety hold is on, so no training change is suggested. Rest comes first.' : 'Not enough checks yet to say which matters most for you.', unknown, all };
  if (low.score >= LEVER_FINE) return { lever: null, why: `${held ? 'A safety hold is on, so no training change is suggested. ' : ''}Everything measured so far is in a good place. Keep going${unknown.length ? ', and fill in the checks not done yet' : ''}.`, unknown, all };
  return { lever: { id: low.id, label: low.label, score: low.score, value: low.value, text: def(low.id).text, source: low.source, basis: low.basis },
    why: `${held ? 'A safety hold is on, so training levers are left out for now. ' : ''}Of the ${ranked.length} we can measure for you, this one has the most room.${unknown.length ? ` ${unknown.length} not measured yet.` : ''}`, unknown, all };
}
export const LEVER_NOTE = 'These come from studies of large groups. They show what goes together, not what will happen to you, and the app picks the order by our own scoring.';
