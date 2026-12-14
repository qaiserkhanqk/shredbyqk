// study3y: who the simulated people are. Every number here has a row in SOURCES saying where it came from:
//   'abstract'   read from the paper's abstract on PubMed on 14 Dec 2026 (PMID given)
//   'memory'     a published figure quoted from memory of the cited source; NOT re-checked against its tables
//   'assumption' no dataset found: our own choice, written down so it can be argued with
// Nothing in this file imports the app. Invented people only.
import { seq, ST, U, N } from './rng.mjs';

export const DAYS = 1095, START = '2026-12-14';

export const SOURCES = [
  ['Region mix', 'UAE 45%, Pakistan 40%, other 15%', 'assumption', 'The owner coaches in the UAE with a Pakistani/desi audience; no user data exists yet.'],
  ['Sex', '50% women', 'assumption', 'No user data.'],
  ['Age', 'adults: 18 + lognormal(median 14 y, sigma 0.55), capped at 70; 3% are 13-17', 'assumption', 'Fitness-app audiences skew 20s-40s; no dataset for this app.'],
  ['BMI by region', 'log-normal; mean BMI: other 29.5 (US adults), UAE 27.5, Pakistan 24.5; SD about 5', 'memory', 'US: Fryar CD et al. NCHS Vital Health Stat 3(46) 2021 (NHANES 2015-2018 mean BMI men 29.4, women 29.6), https://www.cdc.gov/nchs/data/series/sr_03/sr03-046-508.pdf. UAE: UAE National Health Survey 2017-2018 (WHO STEPS; obesity 27.8%), https://extranet.who.int/ncdsmicrodata/index.php/catalog/872. Pakistan: NCD-RisC country profile, https://www.ncdrisc.org/country-profile.html. The UAE and Pakistan means are approximations from prevalence figures.'],
  ['Height', 'men 175 cm (SD 7), women 161 cm (SD 6.5); Pakistan and UAE 3 cm shorter', 'memory', 'Fryar 2021 (US men 175.3, women 161.3); NCD-RisC height, https://www.ncdrisc.org/data-downloads-height.html'],
  ['Goal mix', 'depends on BMI: BMI 27+ mostly fat loss; else muscle, running, consistency; 6% rehab return', 'assumption', 'No dataset of goal choice for a coach-led app.'],
  ['HRV (SDNN) by age', 'median 62 ms at 20 y, falling 1.37% per year; between-person log SD 0.35', 'abstract', 'Natarajan A et al. Lancet Digit Health 2020;2:e650 (PMID 33328029, doi:10.1016/S2589-7500(20)30246-6): low-frequency power falls 66.5% from age 20 to 60 in men (so amplitude falls about 42%, 1.37% a year). The level (62 ms) and spread are from memory of its benchmark tables.'],
  ['HRV night-to-night', 'log SD 0.14, lag-1 autocorrelation 0.35', 'assumption', 'Consumer-wearable nightly HRV varies 10-20% night to night in published athlete series (Plews DJ et al. Sports Med 2013, PMID 23852425); exact values chosen by us.'],
  ['Resting heart rate', 'mean 62 bpm, women +3, between-person SD 7; night-to-night SD 1.6', 'memory', 'Quer G et al. PLoS One 2020;15:e0227709 (PMID 32023264): 92,457 wearable users, mean daily resting HR 65 bpm, typical week-to-week change about 3 bpm.'],
  ['Sleep length', 'person mean 7.0 h (SD 0.8); night-to-night SD 0.9 h; weekend +0.4 h', 'memory', 'All of Us Fitbit cohort: Zheng NS et al. Nat Med 2024;30:2648 (PMID 39030265), median sleep about 6.7 h. Night-to-night spread is our assumption.'],
  ['HRV / RHR / sleep link to strain', 'one SD of true physical strain: HRV -10% (log), RHR +1.5 bpm; one SD of mental stress: HRV -5%, RHR +0.5 bpm, sleep -0.25 h', 'assumption', 'Direction from the app\'s own evidence note (docs/research/body-load-evidence-2026-12-14.md); sizes are ours. The study reports how results move when these are halved (see sensitivity).'],
  ['Cycle length', 'woman mean 29.3 days minus 0.18 per year of age over 32; between-women SD 2.4; within-woman SD log-normal median 2.2; luteal 12.4 (SD 1.8, min 7)', 'abstract', 'Bull JR et al. NPJ Digit Med 2019;2:83 (PMID 31482137, doi:10.1038/s41746-019-0152-7): 612,613 cycles, mean 29.3, follicular 16.9, luteal 12.4, -0.18 days per year of age. Fehring RJ et al. JOGNN 2006;35:376 (PMID 16700687): mean 28.9, SD 3.4, 42.5% of women vary by more than 7 days. The split into between and within is ours, set to reproduce a pooled SD near 3.5.'],
  ['Luteal body signs', 'resting HR +2 bpm, wrist temperature +0.28 C in the luteal phase (natural cycles only)', 'memory', 'Shilaih M et al. Sci Rep 2017;7:1294 (PMID 28465583) pulse rate; Maijala A et al. BMC Womens Health 2019;19:150 (PMID 31783840) skin temperature. Apple Women\'s Health Study cycle-length paper: Li H et al. NPJ Digit Med 2023;6:100 (PMID 37248288).'],
  ['PCOS-type cycles', '9% of women 18-44: cycle 36-60 days', 'memory', 'Prevalence 8-13%: Bozdag G et al. Hum Reprod 2016;31:2841 (PMID 27664216). Cycle lengths are an assumption.'],
  ['Hormonal contraception', '18% of women 18-44', 'assumption', 'UN contraceptive-use estimates vary widely by country; one value chosen.'],
  ['Perimenopause', 'women 45-54: 60% with cycles 21-60 days (very variable); 55+: no cycles', 'memory', 'STRAW+10: Harlow SD et al. Menopause 2012;19:387 (PMID 22343510). The share and the lengths are assumptions.'],
  ['Pregnancy', '6% a year for women 20-39 not on contraception', 'assumption', 'From total fertility rates (World Bank: UAE about 1.4, Pakistan about 3.4); not a dataset of app users.'],
  ['Strength progression', 'capacity grows towards a personal ceiling; untrained person gains about 1% a week at first, slowing; ceiling 1.6-2.4 times untrained level', 'memory', 'Shape (fast then plateau): Steele J et al. Res Q Exerc Sport 2023;94:913 (PMID 35591809); Latella C et al. J Strength Cond Res 2020;34:2412 (PMID 32865942). Rate constants are ours.'],
  ['Detraining', 'capacity falls 0.1% a day after 14 days without that lift', 'memory', 'Bosquet L et al. Scand J Med Sci Sports 2013;23:e140 (PMID 23347054); the single rate is an assumption.'],
  ['Running improvement', 'fitness number (VDOT) moves towards a ceiling 15-35% above the start; about 5-8% in the first year of regular running', 'assumption', 'Daniels\' tables are a convention; no population dataset of improvement rates was found.'],
  ['Weight change', 'energy density 7,700 kcal per kg; expenditure changes 22 kcal a day per kg of weight change; resting burn differs from the formula by SD 9%', 'abstract', 'Hall KD et al. Lancet 2011;378:826 (PMID 21872751, doi:10.1016/S0140-6736(11)60812-X): slow response with half-times of about a year. This is a one-compartment simplification of that model, not the model itself. Formula error: Mifflin MD et al. Am J Clin Nutr 1990;51:241 (PMID 2305711), from memory.'],
  ['Food under-reporting', 'logged calories are 15% low on average (person SD 9%)', 'abstract', 'Subar AF et al. Am J Epidemiol 2003;158:1 (PMID 12835280, doi:10.1093/aje/kwg092): 24-hour recalls under-report energy by 12-14% (men) and 16-20% (women).'],
  ['Scale noise', 'day-to-day weight noise SD 0.6 kg, +0.5 kg in the 4 days before a period', 'assumption', 'No dataset used.'],
  ['Dropout', 'Weibull time to stopping the app, shape 0.6; half of people gone by about 4 months, about 25% left at 12 months, about 9% at 36 months; 25% come back once', 'memory', 'Meyerowitz-Katz G et al. J Med Internet Res 2020;22:e20283 (PMID 32990635, abstract: pooled dropout 43% in app studies). Gym data: Sperandei S et al. J Sci Med Sport 2016;19:916 (PMID 26874647, from memory: 63% left within 3 months, under 4% stayed past 12). Eysenbach G. J Med Internet Res 2005;7:e11 (PMID 15829473). The curve itself is our choice between those.'],
  ['Logging sparsity', 'daily chance of opening the app, checking in, logging food, weighing: person-specific, falling with time in the app (half-life 200 days, floor 40% of the start)', 'assumption', 'Direction from food-app studies (Helander E et al. J Med Internet Res 2014;16:e109, PMID 24735567: 2.6% of 190,000 downloaders stayed active). Values are ours.'],
  ['Steps', 'person mean about 5,000 steps a day (log SD 0.45), day SD 30%', 'abstract', 'Althoff T et al. Nature 2017;547:336 (PMID 28693034, doi:10.1038/nature23018): 717,527 people in 111 countries; the world mean of about 4,961 steps is from memory of the paper.'],
  ['Illness', 'colds 2.5 a year (more in winter), 7 days; flu-like illness with fever 0.3 a year, 5 days of fever', 'memory', 'Heikkinen T, Jarvinen A. Lancet 2003;361:51 (PMID 12517470): adults have 2-4 colds a year. Fever illness rate is an assumption.'],
  ['Injury', 'lifting 2.5 per 1,000 hours; running 8 (experienced) to 18 (new) per 1,000 hours; multiplied when the session was overloaded or load jumped', 'abstract', 'Keogh JW, Winwood PW. Sports Med 2017;47:479 (PMID 27328853): 0.24-1 (bodybuilding) to 4.5-6.1 (strongman) per 1,000 h. Videbaek S et al. Sports Med 2015;45:1017 (PMID 25951917): 17.8 novice, 7.7 recreational per 1,000 h. The overload multipliers are assumptions (the load-spike idea, Gabbett TJ. Br J Sports Med 2016, PMID 26758673, is disputed).'],
  ['Ramadan', '70% of people fast; dates 8 Feb 2027, 28 Jan 2028, 16 Jan 2029 (30 days)', 'memory', 'Pew Research Center, The World\'s Muslims 2012 (median 93% of Muslims fast), https://www.pewresearch.org/religion/2012/08/09/the-worlds-muslims-unity-and-diversity-executive-summary/. Share of the cohort is an assumption; dates are astronomical estimates.'],
  ['Travel', '3 trips a year, 3-10 days', 'assumption', ''],
  ['Shift work', '12% of adults, alternate weeks', 'assumption', 'Roughly 15-20% of workers in labour surveys; no regional dataset used.'],
  ['Watch', '35% wear an Apple Watch at night (worn 88% of nights), 25% phone only, 40% nothing', 'assumption', 'Pew 2020: 21% of US adults wear a smartwatch or tracker, https://www.pewresearch.org/short-reads/2020/01/09/about-one-in-five-americans-use-a-smart-watch-or-fitness-tracker/. A fitness-app audience will be higher; value is ours.'],
  ['Diet', 'vegan 2%, vegetarian 6%, pescatarian 2%, else everything (halal); desi food preferences for Pakistan and 60% of UAE', 'assumption', ''],
  ['Food allergy', 'shellfish 2.9%, milk 1.9%, peanut 1.8%, tree nut 1.2%, fish 0.9%, egg 0.8%, wheat 0.8%, soy 0.6%, sesame 0.2%', 'abstract', 'Gupta RS et al. JAMA Netw Open 2019;2:e185630 (PMID 30646188, doi:10.1001/jamanetworkopen.2018.5630): first five from the abstract; the rest from memory of the paper. US adults, applied to everyone.'],
  ['Conditions and medicines', 'by age: diabetes 4-18%, blood-pressure medicine 3-25%, beta blocker 1-6%, thyroid 5% of women, kidney disease 1%', 'assumption', 'Order of magnitude from IDF Diabetes Atlas 2021 (UAE 16.4% of adults), https://diabetesatlas.org; app users are younger, so scaled down by us.'],
  ['Hidden links', '40% of people have a real "short night then low energy" link; 30% of naturally cycling women have low mood in the 4 days before a period; nobody has any other link', 'assumption', 'Planted so true and false discoveries can be counted.'],
  ['Reminder experiment', '30% of people really do 25 points more sessions with the trial reminder time; 70% no effect', 'assumption', 'Planted so verdicts can be checked.'],
  ['Behaviour coupling', 'a failed or very hard session raises the chance of skipping the next one; an injury or two failed sessions raises dropout for 2 weeks; a deficit over 25% raises overeating', 'assumption', 'These decide most of the adaptive-versus-fixed difference in goals. Run with --coupling 0 to switch them off.'],
];

const RAMADAN = ['2027-02-08', '2028-01-28', '2029-01-16'];
const dayIndex = k => Math.round((Date.parse(k + 'T12:00:00Z') - Date.parse(START + 'T12:00:00Z')) / 864e5);
export const RAMADAN_DAYS = RAMADAN.map(dayIndex);
const ALLERGY = [['shellfish', 0.029], ['dairy', 0.019], ['peanut', 0.018], ['nuts', 0.012], ['fish', 0.009], ['egg', 0.008], ['gluten', 0.008], ['soy', 0.006], ['sesame', 0.002]];

/** One invented person. Pure: the same (seed) always gives the same person. */
export function makePerson(id, seed) {
  const r = seq(seed, ST.setup), p = { id, seed };
  p.region = r.u() < 0.45 ? 'uae' : r.u() < 0.727 ? 'pk' : 'other';
  p.sex = r.chance(0.5) ? 'female' : 'male';
  p.minor = r.chance(0.03);
  p.age = p.minor ? r.int(13, 17) : Math.min(70, Math.round(18 + r.lognorm(14, 0.55)));
  p.consent = p.minor ? r.chance(0.8) : true;
  const short = p.region === 'other' ? 0 : 3;
  p.heightCm = Math.round(p.sex === 'male' ? r.clampN(175 - short, 7, 152, 200) : r.clampN(161 - short, 6.5, 142, 185));
  const bmiMean = { other: 29.5, uae: 27.5, pk: 24.5 }[p.region] - (p.minor ? 5 : 0);
  p.bmi = Math.min(48, Math.max(16.5, r.lognorm(bmiMean * 0.985, 0.18)));
  p.weightKg = +(p.bmi * (p.heightCm / 100) ** 2).toFixed(1);
  // Goal.
  const g = r.u();
  p.goal = p.minor ? (g < 0.5 ? 'consistency' : g < 0.8 ? 'muscle' : 'run')
    : g < 0.06 ? 'rehab' : p.bmi >= 27 ? (g < 0.7 ? 'fatloss' : g < 0.85 ? 'consistency' : g < 0.93 ? 'muscle' : 'run')
      : p.bmi < 21 ? (g < 0.55 ? 'muscle' : g < 0.8 ? 'consistency' : 'run') : (g < 0.3 ? 'fatloss' : g < 0.6 ? 'muscle' : g < 0.82 ? 'consistency' : 'run');
  p.trainAge = Math.max(0, r.lognorm(0.8, 1.0) - 0.3) * (p.goal === 'muscle' ? 1.5 : 1); // years of lifting
  p.trainDays = p.goal === 'consistency' ? r.int(2, 3) : r.int(3, 5);
  p.runner = p.goal === 'run' || r.chance(0.12);
  const dv = r.u(); p.device = dv < 0.35 ? 'watch' : dv < 0.6 ? 'phone' : 'none'; p.wear = r.clampN(0.88, 0.08, 0.5, 0.99);
  // Body signs (hidden).
  p.hrv = r.lognorm(62 * Math.exp(-0.0137 * (p.age - 20)), 0.35); p.rhr = r.clampN(62 + (p.sex === 'female' ? 3 : 0), 7, 42, 90);
  p.temp = r.clampN(34.6, 0.5, 33, 36); p.sleep = r.clampN(7.0, 0.8, 5, 9); p.steps = r.lognorm(5000, 0.45);
  p.sens = { phys: r.clampN(1, 0.3, 0.3, 2), mental: r.clampN(1, 0.4, 0.1, 2.2) }; // how strongly this body shows strain / stress
  p.stressy = r.clampN(1, 0.35, 0.3, 2);
  // Cycle.
  p.cycle = null;
  if (p.sex === 'female' && p.age >= 13) {
    const u = r.u(), c = { tracking: r.chance(0.7), logDelay: r.chance(0.25), missLog: r.clampN(0.06, 0.05, 0, 0.3) };
    if (p.age >= 55) c.kind = 'none';
    else if (p.age >= 45) c.kind = u < 0.6 ? 'peri' : u < 0.75 ? 'none' : 'natural';
    else c.kind = u < 0.18 && !p.minor ? 'hormonal' : u < 0.27 ? 'pmos' : 'natural';
    c.mean = Math.min(38, Math.max(22, 29.3 - 0.18 * (Math.min(45, Math.max(25, p.age)) - 32.5) + 2.4 * r.n())); c.sd = Math.min(8, r.lognorm(2.2, 0.45));
    c.plantPre = c.kind === 'natural' && r.chance(0.3);
    c.pregAt = c.kind === 'natural' && p.age >= 20 && p.age <= 39 ? (() => { for (let y = 0; y < 3; y++) if (r.chance(0.06)) return 60 + y * 365 + r.int(0, 300); return null; })() : null;
    p.cycle = c;
  }
  p.ramadan = !p.minor && r.chance(0.7); p.shift = !p.minor && r.chance(0.12);
  const du = r.u(); p.diet = { diet: du < 0.02 ? 'vegan' : du < 0.08 ? 'vegetarian' : du < 0.10 ? 'pescatarian' : 'all', avoid: ALLERGY.filter(([, q]) => r.chance(q)).map(([a]) => a), desi: p.region === 'pk' || (p.region === 'uae' && r.chance(0.6)) };
  const older = Math.min(1, Math.max(0, (p.age - 25) / 35));
  p.flags = []; p.meds = {};
  if (!p.minor) {
    if (r.chance(0.04 + 0.14 * older)) p.flags.push('diabetes');
    if (r.chance(0.03 + 0.22 * older)) p.meds.bpMeds = true;
    if (r.chance(0.01 + 0.05 * older)) p.meds.betaBlockers = true;
    if (p.sex === 'female' && r.chance(0.05)) p.flags.push('thyroid');
    if (r.chance(0.01)) p.flags.push('kidney');
  }
  // Hidden energy facts.
  p.rmrErr = r.clampN(0, 0.09, -0.22, 0.22); p.underreport = r.clampN(0.15, 0.09, 0, 0.4); p.eatDrift = r.clampN(150, 200, -150, 600);
  p.bodyFat = Math.min(50, Math.max(6, (p.sex === 'male' ? 1.2 * p.bmi + 0.23 * p.age - 16.2 : 1.2 * p.bmi + 0.23 * p.age - 5.4))); // Deurenberg 1991 (PMID 2043597), from memory
  // Strength (true one-rep maxes, kg) and its ceiling.
  const lean = p.weightKg * (1 - p.bodyFat / 100), lvl = 1 + 0.45 * (1 - Math.exp(-p.trainAge / 1.5)) + 0.08 * r.n();
  const ceil = r.clampN(2.0, 0.2, 1.6, 2.4), sexF = p.sex === 'male' ? 1 : 0.72, ageF = p.age > 40 ? 1 - 0.008 * (p.age - 40) : p.minor ? 0.8 : 1;
  const base = { squat: 1.15, deadlift: 1.4, benchPress: 0.85, latPulldown: 0.8, curl: 0.3 };
  p.lifts = Object.fromEntries(Object.entries(base).map(([ex, f]) => { const u0 = lean * f * sexF * ageF * (ex === 'benchPress' && p.sex === 'female' ? 0.75 : 1); return [ex, { c: Math.max(8, u0 * Math.max(0.8, lvl)), max: u0 * ceil }]; }));
  // Running.
  p.vdot = Math.min(62, Math.max(22, (p.sex === 'male' ? 40 : 35) - 0.25 * (p.age - 30) - 0.5 * (p.bmi - 24) + 4 * r.n() + (p.goal === 'run' ? 3 : 0)));
  p.vdotMax = p.vdot * r.clampN(1.25, 0.06, 1.12, 1.4); p.runNovice = r.chance(p.goal === 'run' ? 0.45 : 0.75);
  // Engagement.
  p.eng = { scale: r.lognorm(170, 0.9), open: r.clampN(0.85, 0.1, 0.4, 0.99), checkin: r.clampN(0.6, 0.22, 0.05, 0.98), food: r.clampN(0.5, 0.28, 0.02, 0.97), weigh: r.clampN(0.22, 0.12, 0.02, 0.9), mood: r.clampN(0.55, 0.25, 0.03, 0.98), obey: r.clampN(0.75, 0.15, 0.2, 1), attend: r.clampN(0.8, 0.1, 0.4, 0.98), comeback: r.chance(0.25), oneTap: r.chance(0.3) };
  p.plant = { sleepEnergy: r.chance(0.4) }; p.exptEffect = r.chance(0.3) ? 0.25 : 0;
  p.camera = r.chance(0.2); p.coached = r.chance(0.7); p.bloods = !p.minor && r.chance(0.3); p.chatty = r.clampN(0.05, 0.04, 0, 0.3);
  p.goalPct = p.goal === 'muscle' ? (p.trainAge < 1 ? 0.25 : p.trainAge < 3 ? 0.12 : 0.06) : p.goal === 'run' ? 0.05 : p.goal === 'fatloss' ? 0.05 : null;
  return p;
}

/** Everything that happens TO the person whatever plan they follow: one value per day, shared by both arms. */
export function makeExo(p) {
  const s = p.seed, n = DAYS, E = { mental: new Float32Array(n), ill: new Uint8Array(n), travel: new Uint8Array(n), heat: new Uint8Array(n), ramadan: new Uint8Array(n), shift: new Uint8Array(n), alcohol: new Uint8Array(n),
    zSleep: new Float32Array(n), zHrv: new Float32Array(n), zRhr: new Float32Array(n), zTemp: new Float32Array(n), luteal: new Uint8Array(n), period: new Uint8Array(n), pre: new Uint8Array(n), pregnant: new Uint8Array(n), starts: [], ovul: [] };
  // Mental stress: slow background (AR 0.85) plus episodes (work, family) of 4-21 days, about 5 a year.
  let m = 0, ep = 0, epSize = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, illLeft = 0, illKind = 0, trip = 0;
  for (let d = 0; d < n; d++) {
    m = 0.85 * m + 0.53 * N(s, ST.mental, d);
    if (ep <= 0 && U(s, ST.mentalEv, d) < 5 / 365 * p.stressy) { ep = 4 + Math.floor(U(s, ST.mentalEv, d + 5000) * 18); epSize = 1.2 + 1.3 * U(s, ST.mentalEv, d + 9000); }
    E.mental[d] = 0.6 * m + (ep > 0 ? epSize : 0); if (ep > 0) ep--;
    a1 = 0.3 * a1 + 0.954 * N(s, ST.sleep, d); E.zSleep[d] = a1; a2 = 0.35 * a2 + 0.937 * N(s, ST.hrv, d); E.zHrv[d] = a2;
    a3 = 0.3 * a3 + 0.954 * N(s, ST.rhr, d); E.zRhr[d] = a3; a4 = 0.2 * a4 + 0.98 * N(s, ST.temp, d); E.zTemp[d] = a4;
    const doy = (d + 348) % 365, winter = 1 + 0.6 * Math.cos(2 * Math.PI * (doy - 15) / 365);
    if (illLeft <= 0) { const u = U(s, ST.ill, d); if (u < 0.3 / 365 * winter) { illKind = 2; illLeft = 7; } else if (u < (0.3 + 2.5) / 365 * winter) { illKind = 1; illLeft = 5 + Math.floor(U(s, ST.ill, d + 7000) * 5); } }
    if (illLeft > 0) { E.ill[d] = illKind === 2 && illLeft <= 2 ? 1 : illKind; illLeft--; } // flu: 5 days of fever then 2 like a cold
    if (trip <= 0 && U(s, ST.travel, d) < 3 / 365) trip = 3 + Math.floor(U(s, ST.travel, d + 3000) * 8);
    if (trip > 0) { E.travel[d] = 1; trip--; }
    const summer = doy > 135 && doy < 275; E.heat[d] = p.region !== 'other' && summer ? (U(s, ST.heat, d) < 0.25 ? 2 : 1) : 0; // Gulf / Punjab summers
    E.ramadan[d] = p.ramadan && RAMADAN_DAYS.some(r0 => d >= r0 && d < r0 + 30) ? 1 : 0;
    E.shift[d] = p.shift && Math.floor(d / 7) % 2 === 1 ? 1 : 0;
    E.alcohol[d] = p.region === 'other' && !p.minor && U(s, ST.alcohol, d) < 0.12 ? 1 : 0;
  }
  // Cycle truth: period starts from 120 days before the study, ovulation = next start minus luteal length.
  const c = p.cycle;
  if (c && c.kind !== 'none') {
    let t = -120 + Math.floor(U(s, ST.cycle, 0) * 28), k = 1, pregEnd = -1;
    while (t < n + 60) {
      if (c.pregAt != null && pregEnd < 0 && t >= c.pregAt) { // conception: no periods for pregnancy + early postpartum
        const birth = t + 252 + Math.floor(U(s, ST.cycle, 9000) * 14); pregEnd = birth; for (let d = Math.max(0, t - 14); d < Math.min(n, birth); d++) E.pregnant[d] = 1;
        t = birth + 60 + Math.floor(U(s, ST.cycle, 9001) * 120); continue; // the period that never came; cycles return 2-6 months after the birth
      }
      E.starts.push(t);
      const z = N(s, ST.cycle, k), u = U(s, ST.cycle, k + 4000);
      const len = c.kind === 'pmos' ? 36 + Math.floor(u * 25) : c.kind === 'peri' ? 21 + Math.floor(u * u * 40) : c.kind === 'hormonal' ? 28 : Math.round(Math.min(60, Math.max(20, c.mean + c.sd * z + (u < 0.03 ? 12 : 0))));
      const lut = Math.round(Math.min(17, Math.max(7, 12.4 + 1.8 * N(s, ST.cycle, k + 8000))));
      E.ovul.push(c.kind === 'hormonal' ? null : t + len - lut); t += len; k++;
    }
    for (let i = 0; i < E.starts.length - 1; i++) {
      const st = E.starts[i], nx = E.starts[i + 1], ov = E.ovul[i];
      for (let d = Math.max(0, st); d < Math.min(n, nx); d++) {
        if (E.pregnant[d]) continue;
        if (d - st < 5) E.period[d] = 1; if (nx - d <= 4) E.pre[d] = 1;
        if (ov != null && c.kind !== 'hormonal' && d > ov) E.luteal[d] = 1;
      }
    }
  }
  return E;
}
