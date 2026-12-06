// Longevity: simple tests with strong research behind them, and a "Healthspan fitness score" built from them.
// The score describes fitness today. It is NOT a prediction of lifespan, a "biological age" or a personal risk figure,
// and the app never shows it as one (docs/research/skin-longevity-bloods-2026-11-29.md).
//
// What each marker is based on (effect sizes are from population studies: they describe groups, not one person):
//   cardio fitness   each +1 MET of fitness went with ~13% lower mortality (Kodama 2009, JAMA). Uses Fitness Age.
//   push-ups         men who could do 40+ had far fewer heart events than under 10 (Yang 2019; men only, small).
//   sitting-rising   each point (0–10) went with ~21% lower mortality (Brito/Araújo 2014).
//   one-leg stance   unable to hold 10 s went with ~1.8× mortality in ages 51–75 (Araújo 2022, BJSM).
//   steps            about 7,000 a day vs 2,000 went with about half the mortality (Paluch 2022; Ding 2025).
//   strength work    30–60 min a week went with 10–17% lower mortality (Momma 2022).
//   waist ÷ height   under 0.5 is the usual boundary (Ashwell 2012; NICE NG246).
//   resting pulse    each +10 bpm went with ~9% higher mortality (Zhang 2016).
// Scoring bands and weights are PROVISIONAL (set by Claude from these sources) until the owner and coach approve
// them; age-and-sex percentile tables (FRIEND, ACSM) are not in yet. Pure; tested by tests/longevity.test.mjs.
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
export const pushupTarget = (age = 35, sex = 'male') => Math.round(Math.max(sex === 'female' ? 9 : 15, (sex === 'female' ? 24 : 40) - Math.max(0, age - 29) * (sex === 'female' ? 0.3 : 0.5)));

/**
 * The six domains, each 0–100 or null when there is no recent data.
 * @param d { age, sex, heightCm, fitnessAge?, pushups?, strengthPerWeek?, srt?, oneLeg?, steps?, waist?, restHr?, sleepQ? }
 *   sleepQ: average morning sleep rating on the app's 1 (best) to 7 scale
 */
export function domains(d = {}) {
  const have = x => x != null && Number.isFinite(+x), avg = xs => { const v = xs.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const cardio = have(d.fitnessAge) && have(d.age) ? clamp(60 + 4 * (d.age - d.fitnessAge)) : null;
  const strength = avg([have(d.pushups) ? clamp(d.pushups / pushupTarget(d.age, d.sex) * 100) : null, have(d.strengthPerWeek) ? clamp(d.strengthPerWeek / 2 * 100) : null]);
  const balance = avg([have(d.srt) ? clamp(d.srt * 10) : null, have(d.oneLeg) ? clamp(d.oneLeg * 10) : null]);
  const movement = have(d.steps) ? lerp(d.steps, 2000, 8000) : null;
  const whtr = have(d.waist) && d.heightCm > 100 ? d.waist / d.heightCm : null;
  const shape = whtr == null ? null : whtr < 0.4 ? 80 : whtr <= 0.5 ? 100 : clamp(100 - (whtr - 0.5) / 0.1 * 100);
  const recovery = avg([have(d.restHr) ? clamp(100 - (d.restHr - 60) / 30 * 100) : null, have(d.sleepQ) ? clamp((7 - d.sleepQ) / 6 * 100) : null]);
  const r = x => (x == null ? null : Math.round(x));
  return { cardio: r(cardio), strength: r(strength), balance: r(balance), movement: r(movement), shape: r(shape), recovery: r(recovery), whtr: whtr == null ? null : Math.round(whtr * 100) / 100 };
}
export const WEIGHTS = Object.freeze({ cardio: 25, strength: 20, balance: 15, movement: 20, shape: 10, recovery: 10 });
export const LABELS = Object.freeze({ cardio: 'Heart and lung fitness', strength: 'Strength', balance: 'Balance and mobility', movement: 'Daily movement', shape: 'Waist to height', recovery: 'Recovery' });
/** The overall score: only when at least 4 of the 6 domains have data; weighted over the domains that do. */
export function score(dom) {
  const keys = Object.keys(WEIGHTS).filter(k => dom[k] != null);
  if (keys.length < 4) return { score: null, have: keys.length, need: 4 - keys.length, missing: Object.keys(WEIGHTS).filter(k => dom[k] == null) };
  const w = keys.reduce((a, k) => a + WEIGHTS[k], 0);
  return { score: Math.round(keys.reduce((a, k) => a + dom[k] * WEIGHTS[k], 0) / w), have: keys.length, need: 0, missing: Object.keys(WEIGHTS).filter(k => dom[k] == null) };
}
/** One next action: the weakest domain, with what to do about it. */
export function nextAction(dom) {
  const low = Object.keys(WEIGHTS).filter(k => dom[k] != null).sort((a, b) => dom[a] - dom[b])[0];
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
