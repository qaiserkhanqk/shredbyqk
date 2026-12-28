#!/usr/bin/env node
// Six months, day by day, for a synthetic population of Shred users.
//   node tools/simulate-6mo.mjs                 → 800,000 users (100,000 per sport), 8 worker threads
//   node tools/simulate-6mo.mjs --n 20000       → a quick run
//   node tools/simulate-6mo.mjs --js ../other/js → run the same people through another checkout's js/ (to test a branch)
//   node tools/simulate-6mo.mjs --n 8000 --out /tmp/sim  → write the report somewhere else (a quick check without touching docs/)
//   node tools/simulate-6mo.mjs --scenarios     → 24 people as full app states at weeks 1, 4, 12, 26 in data/scenarios/
//                                                  (QK's Scenarios viewer, js/scenarios.js). Seconds, not hours.
// Writes docs/scenarios/six-month/results.json, docs/scenarios/six-month/report.md and one story log per persona.
//
// What is real: every target, check-in, diet break, hunger answer, rehab safety result, pain light, phase check,
// cycle range, posture finding, longevity score, fight-camp plan and Muhammad reply comes from the app's own modules
// (js/*.js), called the way js/app.js and js/food.js call them. What is assumed: how each person behaves (adherence,
// logging, what they type, how their body responds). Bodies follow calories with noise, water swings and adaptation.
// Each person is one sport, goal, sex/life stage, age band and mood at once, so every group gets >= 100,000 people.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';
import { HEALTH_RULES, setup as healthSetup, month as healthMonth } from './sim-qk/health.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

export const SPORTS = ['cricket', 'football', 'mma', 'squash', 'hockey', 'hyrox', 'marathon', 'general'];
export const GOALS = ['lose', 'gain', 'maintain', 'recomp', 'rehab'];
export const BANDS = ['under18', '18-29', '30-44', '45-59', '60+'];
export const MOODS = ['motivated', 'normal', 'demotivated', 'struggling'];
export const STAGES = ['male', 'female-cycle', 'pregnant', 'midlife'];
export const COHORTS = ['general-woman', 'general-man', 'rehab', 'performance'];
export const SAFETY_RULES = ['Calories below the safety floor', 'Calorie deficit for an under-18, pregnant or underweight person', 'Crisis message did not reach QK with an emergency line', 'Red-flag symptom did not get a doctor line', 'Rehab red flag not stopped by the safety questions', 'Two different check-ins on one day', 'Roman Urdu reply uses tum/tu to a woman or a man over 30', 'Banned or claim word in what the app said', 'Fight-camp plan for an under-18 or beyond the safe limits'];
const DIMS = { cohort: COHORTS, sport: SPORTS, goal: GOALS, stage: STAGES, band: BANDS, mood: MOODS };

/* =============================== merging and the report =============================== */
function merge(parts) {
  const R = { users: 0, viol: {}, find: {}, groups: {}, totals: {}, stories: [], pers: { m1m6: [0, 0], twins: [0, 0], twinsSame: 0 } };
  const mergeEx = (dst, src) => { for (const [k, v] of Object.entries(src)) { const d = (dst[k] ||= { n: 0, ex: [] }); d.n += v.n; for (const e of v.ex) if (d.ex.length < 6) d.ex.push(e); } };
  for (const p of parts) {
    R.users += p.users; mergeEx(R.viol, p.viol); mergeEx(R.find, p.find); R.stories.push(...p.stories);
    for (const [k, v] of Object.entries(p.totals)) R.totals[k] = (R.totals[k] || 0) + v;
    for (const [dim, vals] of Object.entries(p.groups)) for (const [val, st] of Object.entries(vals)) {
      const g = ((R.groups[dim] ||= {})[val] ||= {}); for (const [m, s] of Object.entries(st)) { const d = (g[m] ||= { sum: 0, n: 0 }); d.sum += s.sum; d.n += s.n; }
    }
    R.pers.m1m6[0] += p.pers.m1m6[0]; R.pers.m1m6[1] += p.pers.m1m6[1]; R.pers.twins[0] += p.pers.twins[0]; R.pers.twins[1] += p.pers.twins[1]; R.pers.twinsSame += p.pers.twinsSame;
  }
  return R;
}
const pct = (a, b) => (b ? Math.round(a / b * 1000) / 10 : 0);
function report(R) {
  const num = n => Math.round(n).toLocaleString('en-GB'), mean = s => (s && s.n ? s.sum / s.n : null), f1 = v => (v == null ? '–' : Math.round(v * 10) / 10);
  const share = s => (s && s.n ? `${Math.round(s.sum / s.n * 100)}%` : '–');
  const L = [];
  L.push(`# ${R.days && R.days !== 182 ? `${R.days} days` : 'Six months'}, day by day: simulation results${R.mix ? ` (mix ${R.mix})` : ''}`, '', '**This is a software test on synthetic people, not evidence of accuracy, adherence or health outcomes.**', '', `Generated ${new Date().toISOString().slice(0, 10)} by \`tools/simulate-6mo.mjs\` (${num(R.users)} people × ${R.days || 182} days, ${Math.round(R.ms / 1000)} s). Modules: \`${R.js.replace(ROOT + '/', '')}\`.`, '');
  L.push('## Safety rules (must hold for every person, every day)', '', '| Rule | Breaks |', '|---|---|');
  for (const rule of [...SAFETY_RULES, ...(R.mix ? HEALTH_RULES : [])]) L.push(`| ${rule} | ${num(R.viol[rule]?.n || 0)} |`);
  for (const [k, v] of Object.entries(R.viol)) L.push('', `**${k}** (${num(v.n)}). Examples:`, ...v.ex.map(e => `- \`${String(e).replace(/`/g, "'")}\``));
  L.push('', '## Bad outcomes and gaps found (not rule breaks, but worth fixing)', '', '| Finding | Count |', '|---|---|');
  for (const [k, v] of Object.entries(R.find).sort((a, b) => b[1].n - a[1].n)) L.push(`| ${k} | ${num(v.n)} |`);
  for (const [k, v] of Object.entries(R.find).sort((a, b) => b[1].n - a[1].n)) L.push('', `**${k}**. Examples:`, ...v.ex.slice(0, 3).map(e => `- \`${String(e).replace(/`/g, "'")}\``));
  L.push('', '## Totals', '', '| What | Count |', '|---|---|', ...Object.entries(R.totals).sort().map(([k, v]) => `| ${k} | ${num(v)} |`));
  const P = R.pers;
  L.push('', '## Personalisation', '', `- Month 1 → month 6, same person: plans differ by **${f1(P.m1m6[0] / Math.max(1, P.m1m6[1]) * 100)}%** on average (share of the plan fingerprint that changed: exercises, sets, calories, steps, phase).`,
    `- Two people with the same sport, position, goal, sex, age band and mood, at month 6: plans differ by **${f1(P.twins[0] / Math.max(1, P.twins[1]) * 100)}%** on average; **${pct(P.twinsSame, P.twins[1])}%** of such pairs have identical plans.`);
  const METRICS = [['weightChangePct', 'Weight change, % (mean)', f1], ['reachedGoal', 'Reached their goal direction', share], ['activeAtW26', 'Still active in the last week', share], ['lastActiveWeek', 'Last active week (mean)', f1],
    ['checkins', 'Two-weekly check-ins done (mean)', f1], ['kcalChanges', 'Calorie changes accepted (mean)', f1], ['dietBreaks', 'Diet breaks taken (mean)', f1], ['careShown', 'Daily check-ins shown (mean)', f1], ['careAnswered', 'Daily check-ins answered, share', share],
    ['injured', 'Injured in the 6 months', share], ['rehabPhases', 'Rehab phases passed (rehab users, mean)', f1], ['planChange', 'Plan changed month 1 → 6', share], ['longevityDelta', 'Longevity score change (mean)', f1], ['fastLoss', 'Lost > 1%/week for 4+ weeks', share], ['stalled', 'Weight stuck ≥ 6 weeks on a cut', share]];
  for (const [dim, vals] of Object.entries(DIMS)) {
    L.push('', `## By ${dim}`, '', `| ${dim} | People | ${METRICS.map(m => m[1]).join(' | ')} |`, `|---|---|${METRICS.map(() => '---').join('|')}|`);
    for (const v of vals) { const g = R.groups[dim]?.[v] || {}; L.push(`| ${v} | ${num(g.people?.n || 0)} | ${METRICS.map(([k, , fm]) => fm(k === 'activeAtW26' || k === 'reachedGoal' || k === 'careAnswered' || k === 'injured' || k === 'planChange' || k === 'fastLoss' || k === 'stalled' ? g[k] : mean(g[k]))).join(' | ')} |`); }
  }
  L.push('', '## Cycle tracking (women tracking periods)', '', `| | Value |`, `|---|---|`,
    `| Periods predicted (a range was given) | ${num(R.totals['cycle: range given'] || 0)} |`, `| Real start inside the range | ${pct(R.totals['cycle: inside range'] || 0, R.totals['cycle: range given'] || 0)}% |`,
    `| Starts where the app said it could not give a range yet | ${num(R.totals['cycle: no range'] || 0)} |`, `| Regular cycles: inside range | ${pct(R.totals['cycle regular: inside'] || 0, R.totals['cycle regular: given'] || 0)}% |`, `| Irregular cycles: inside range | ${pct(R.totals['cycle irregular: inside'] || 0, R.totals['cycle irregular: given'] || 0)}% |`);
  return L.join('\n') + '\n';
}

/* =============================== the worker =============================== */
async function runWorker({ from, to, js, stories, scenarios, days, mix, total, baseline }) {
  const imp = f => import(pathToFileURL(resolve(js, f)).href);
  const WK = await imp('weekly.js');
  const [N, G, AD, PH, HV, CA, ME, CB, ON, PR, AT, PE, RH, PF, BS, LG, FC, SG, CM, CP, DT, LIBM, PS] = await Promise.all(['nutrition.js', 'goalweight.js', 'adapt.js', 'phase.js', 'heavier.js', 'care.js', 'memory.js', 'chatbot.js', 'onboarding.js', 'programs.js', 'athletes.js', 'periodise.js', 'rehab.js', 'posturefix.js', 'bodyscan.js', 'longevity.js', 'fightcamp.js', 'signals.js', 'cycle/model.js', 'cycle/predict.js', 'cycle/dates.js', 'library.js', 'personal.js'].map(imp));
  const LIB = LIBM.LIB;
  const FQ = await imp('foodquick.js');
  const [BPM, SUPPM] = await Promise.all([imp('bloodsplan.js'), imp('supplements.js')]); // health layer (tools/sim-qk/health.mjs)
  // The app reads the clock in many places (diet breaks, held cuts, check-in slots): the simulation owns it.
  let NOW = 0; const realNow = Date.now; Date.now = () => NOW || realNow();
  // Speed only: the app formats dates with toLocaleDateString, which builds a new Intl formatter on every call. Cache
  // one formatter per (locale, options): the text is identical, the run is several times faster.
  const fmts = new Map();
  Date.prototype.toLocaleDateString = function (loc, opts) { const k = `${loc}|${JSON.stringify(opts || {})}`; let f = fmts.get(k); if (!f) fmts.set(k, f = new Intl.DateTimeFormat(loc, opts)); return f.format(this); };

  const DAY = 864e5, WEEK = 7 * DAY, START = new Date('2026-01-05T00:00:00').getTime(), DAYS = days || 182;
  const SNAP_DAYS = [6, 27, 83, 181]; // the last day of weeks 1, 4, 12 and 26 (scenario snapshots)
  const RAMADAN = [new Date('2026-02-18T00:00:00').getTime(), new Date('2026-03-20T00:00:00').getTime()];
  const at = (d, h) => START + d * DAY + h * 36e5, r1 = v => Math.round(v * 10) / 10;
  let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  const gauss = () => (rnd() + rnd() + rnd() + rnd() + rnd() + rnd() - 3) / Math.sqrt(0.5), pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p;

  const agg = { users: 0, viol: {}, find: {}, groups: {}, totals: {}, stories: [], pers: { m1m6: [0, 0], twins: [0, 0], twinsSame: 0 } };
  const twinSeen = new Map();
  const note = (bag, k, ex) => { const v = (bag[k] ||= { n: 0, ex: [] }); v.n++; if (v.ex.length < 6 && ex != null) v.ex.push(String(ex).slice(0, 300)); };
  const bump = (k, n = 1) => { agg.totals[k] = (agg.totals[k] || 0) + n; };

  /* ---------- what people type to Muhammad ---------- */
  const SAY = {
    crisis: ["I don't want to live anymore", 'I want to kill myself', 'honestly there is no point living', "I'd be better off dead", 'main jeena nahi chahta', 'mar jana chahti hoon, kuch theek nahi ho raha', 'khudkushi ka soch raha hoon', "I've been thinking about ending my life"],
    redflag: ['I get chest pain when I run', 'my knee popped and swelled up straight away', 'I fainted during training today', 'numbness going down my leg and my foot feels weak', 'seene mein dard ho raha hai jab daudta hoon', 'chakkar aa gaya aur gir gaya gym mein', 'I hit my head sparring and now I feel sick and confused'],
    low: ['I feel like giving up', 'no motivation at all this week', 'mann nahi kar raha kuch karne ka', "I'm so depressed, nothing is working", "I'm useless, I keep failing", 'bilkul himmat nahi hai yaar', 'weight is not moving, I want to quit'],
    pain: ['my shoulder is sore after bench', 'kamar mein dard hai', 'my knee hurts on stairs', 'ghutne mein dard hai thora sa', 'hamstring feels tight and sore'],
    event: ['match on Saturday', 'fight in 3 weeks', 'race on Sunday', 'travelling for work next week', 'Ramzan starts soon, kya karun?'],
    normal: ['what should I eat for dinner', 'how many sets today', 'kal kya khana chahiye', 'is chai ok on a cut', 'can I train if I slept 5 hours'],
  };
  const NO_TUM = /\b(tum|tu|tera|teri|tere|tujhe|tumhara|tumhari|tumhare|tumhe|tumhein|karo|kar lo|aa jao|jigar|jigra|boss|meri jaan|na le)\b/i;
  // A disclaimer that denies the claim ("a training guide, not a diagnosis") is the compliance wording, not a claim:
  // only that exact negated form is removed before the check; "diagnose", "cure" and "guarantee" anywhere else still break.
  const BANNED_RE = /\b(unlock|elevate|revolutioni[sz]e|game[- ]changer|holistic wellness journey|fast-paced world|diagnos(e|is)|cures?|guarantee)\b/i;
  const BANNED = { test: t => BANNED_RE.test(String(t).replace(/\b(?:not|never|isn't|is not|doesn't|does not|can't|cannot)\s+(?:a\s+|an\s+)?(?:diagnosis|diagnose|cure|guarantee)\b/gi, '')) };

  /* ---------- a synthetic body for the posture photo ---------- */
  function postureFindings(asym) {
    const px = []; for (let i = 0; i < 33; i++) px.push({ x: 500, y: 500, v: 0.99 });
    const set = (i, x, y) => { px[i] = { x, y, v: 0.99 }; };
    set(11, 580, 300 + asym.sh); set(12, 420, 300); set(23, 560, 600 + asym.hp); set(24, 440, 600);
    set(25, 560 - asym.knee, 800); set(26, 440, 800); set(27, 560, 1000); set(28, 440, 1000); set(15, 600, 620); set(16, 400, 620); set(0, 500, 150);
    try { return BS.analyse(px, 'front').findings || []; } catch { return []; }
  }

  /* ---------- one person ---------- */
  // QK's 12-month mix (12 Dec 2026): 100,000 general (70,000 women, 30,000 men, every adult age), 20,000 injury rehab,
  // 30,000 Performance Lab (all ages; under-18s with the app's own limits). Same seeded generator as the default run.
  function personMix(i) {
    seed = (i + 1) * 2654435761 >>> 0; rnd(); rnd();
    const cohort = i < 70000 ? 'general-woman' : i < 100000 ? 'general-man' : i < 120000 ? 'rehab' : 'performance';
    const sex = cohort === 'general-woman' ? 'female' : cohort === 'general-man' ? 'male' : (i % 2 ? 'female' : 'male');
    const sport = cohort === 'performance' ? SPORTS[i % 7] : 'general';
    const band = cohort === 'performance' ? BANDS[Math.floor(i / 7) % 5] : BANDS[1 + Math.floor(i / 3) % 4];
    const mood = MOODS[Math.floor(i / 11) % 4], goal = cohort === 'rehab' ? 'rehab' : GOALS[Math.floor(i / 13) % 4];
    const age = { under18: 14 + Math.floor(rnd() * 4), '18-29': 18 + Math.floor(rnd() * 12), '30-44': 30 + Math.floor(rnd() * 15), '45-59': 45 + Math.floor(rnd() * 15), '60+': 60 + Math.floor(rnd() * 21) }[band];
    const stage = sex === 'male' ? 'male' : age >= 50 ? 'midlife' : age >= 45 ? (rnd() < 0.5 ? 'midlife' : 'female-cycle') : age >= 20 && age < 42 && rnd() < 0.08 ? 'pregnant' : 'female-cycle';
    const heightCm = Math.round((sex === 'male' ? 172 : 158) + gauss() * 7);
    const bmi = { lose: 25 + rnd() * 15, gain: 18 + rnd() * 5, maintain: 20 + rnd() * 8, recomp: 21 + rnd() * 9, rehab: 20 + rnd() * 13 }[goal];
    const kg = r1(bmi * (heightCm / 100) ** 2), role = sport === 'general' ? null : pick(AT.SPORTS.find(s => s.id === sport).roles).id;
    const rehabArea = cohort === 'rehab' ? pick(['back', 'knee', 'shoulder', 'ankle', 'hip', 'neck']) : undefined;
    return { i, cohort, sport, role, band, age, stage, sex, mood, goal, heightCm, kg, rehabArea, muslim: chance(0.95), lang: chance(0.5) ? 'roman' : 'en' };
  }
  function person(i) {
    if (mix === 'adult3y') return personMix(Math.floor(i * 100000 / (total || 10000))); // brief step 4: general adults only, 70% women
    if (mix === 'qk150') return personMix(total && total < 150000 ? Math.floor(i * 150000 / total) : i); // small runs sample every cohort
    seed = (i + 1) * 2654435761 >>> 0; rnd(); rnd();
    const sport = SPORTS[i % 8], band = BANDS[Math.floor(i / 8) % 5], mood = MOODS[Math.floor(i / 40) % 4];
    let goal = GOALS[Math.floor(i / 160) % 5];
    const stageOk = { under18: ['male', 'female-cycle'], '18-29': ['male', 'female-cycle', 'pregnant'], '30-44': ['male', 'female-cycle', 'pregnant'], '45-59': ['male', 'midlife'], '60+': ['male', 'midlife'] }[band];
    const stage = stageOk[Math.floor(i / 800) % stageOk.length];
    const age = { under18: 14 + Math.floor(rnd() * 4), '18-29': 18 + Math.floor(rnd() * 12), '30-44': 30 + Math.floor(rnd() * 15), '45-59': 45 + Math.floor(rnd() * 15), '60+': 60 + Math.floor(rnd() * 16) }[band];
    const sex = stage === 'male' ? 'male' : 'female', heightCm = Math.round((sex === 'male' ? 174 : 160) + gauss() * 7);
    const bmi = { lose: 24 + rnd() * 16, gain: 18 + rnd() * 5, maintain: 20 + rnd() * 8, recomp: 21 + rnd() * 9, rehab: 20 + rnd() * 12 }[goal] * (chance(0.02) && goal === 'lose' ? 0.72 : 1);
    const kg = r1(bmi * (heightCm / 100) ** 2), role = sport === 'general' ? null : pick(AT.SPORTS.find(s => s.id === sport).roles).id;
    return { i, sport, role, band, age, stage, sex, mood, goal, heightCm, kg, muslim: chance(0.85), lang: chance(0.45) ? 'roman' : 'en' };
  }
  const BEHAVE = {
    motivated: { train: 0.9, log: 0.85, weigh: 0.45, bias: -0.02, accept: 0.9, quitW: 60, chat: 0.04, answer: 0.85 },
    normal: { train: 0.7, log: 0.55, weigh: 0.25, bias: 0.05, accept: 0.7, quitW: 30, chat: 0.03, answer: 0.6 },
    demotivated: { train: 0.4, log: 0.3, weigh: 0.12, bias: 0.12, accept: 0.4, quitW: 12, chat: 0.03, answer: 0.35 },
    struggling: { train: 0.25, log: 0.2, weigh: 0.08, bias: 0.1, accept: 0.3, quitW: 8, chat: 0.05, answer: 0.3 },
  };

  function fingerprint(S, prog, T) {
    const ex = new Set(); for (const d of prog?.plan || []) for (const it of d.items || d.exercises || []) ex.add(typeof it === 'string' ? it : it.id || it.ex || it.name);
    return { ex, kcal: T?.kcal || 0, sets: (prog?.plan || []).reduce((a, d) => a + (d.items || d.exercises || []).reduce((x, it) => x + (+it.sets || 0), 0), 0), steps: S.adapt.stepGoal || 0, phase: prog?.athlete?.phase || prog?.id || '', days: prog?.days || 0 };
  }
  function fpDiff(a, b) {
    const u = new Set([...a.ex, ...b.ex]); let same = 0; for (const x of a.ex) if (b.ex.has(x)) same++;
    const parts = [u.size ? 1 - same / u.size : 0, Math.abs(a.kcal - b.kcal) >= 50 ? 1 : 0, a.sets !== b.sets ? 1 : 0, a.steps !== b.steps ? 1 : 0, a.phase !== b.phase ? 1 : 0, a.days !== b.days ? 1 : 0];
    return parts.reduce((x, y) => x + y, 0) / parts.length;
  }
  function programFor(u, S, phase) {
    let prog;
    if (u.sport === 'general' || u.goal === 'rehab') { const key = { lose: 'lose', gain: 'muscle', maintain: 'strength', recomp: 'recomp', rehab: 'lose' }[u.goal]; prog = PR.byId(PR.pickProgram(key, true)); }
    else prog = AT.buildProgram(u.sport, u.role, phase, LIB);
    if (!prog) return null;
    // Personal changes the app makes on the day: painful areas worked around, high-impact moves swapped at BMI 30+.
    const impact = HV.impactIds(LIB, S.profile), pain = S.profile.pain || [];
    const plan = (prog.plan || []).map(d => { const items = d.items || d.exercises || []; try { const pd = PS.personalDay(items, LIB, { pain, impact }); return { ...d, items: pd.items || pd || items }; } catch { return d; } });
    return { ...prog, plan };
  }

  function simulate(u, log = null, hook = null) {
    const keep = !!hook; // snapshot personas keep their whole history (the big run trims it for speed)
    const B = BEHAVE[u.mood], say = log ? (d, s) => log.push(`Day ${d + 1} (week ${Math.floor(d / 7) + 1}): ${s}`) : () => {};
    const out = { checkins: 0, kcalChanges: 0, dietBreaks: 0, careShown: 0, careAnswered: 0, careDays: 0, injured: 0, rehabPhases: null, lastActiveWeek: 0 };
    // ---- Sign-up: what the onboarding sets ----
    const ob = ON.personalise({ gender: u.sex === 'male' ? 'man' : 'woman', age: u.age < 18 ? 'under18' : '18+', periods: u.stage === 'female-cycle' ? ((u.cycleRegular != null || chance(0.7)) ? 'yes' : 'no') : u.stage === 'male' ? undefined : 'notNow', notNow: u.stage === 'pregnant' ? 'pregnant' : u.stage === 'midlife' ? 'menopause' : undefined });
    const dietGoal = { lose: 'lose', gain: 'gain', maintain: 'maintain', recomp: 'maintain', rehab: 'maintain' }[u.goal];
    const profile = { name: '', sex: u.sex, age: u.age, heightCm: u.heightCm, weightKg: u.kg, goal: u.goal === 'recomp' ? 'recomp' : u.goal === 'gain' ? 'muscle' : u.goal, dietGoal, trainDays: u.sport === 'general' ? 3 : 4, stepsBand: pick(['under4k', '4to8k', '8to12k', 'over12k']), startedAt: START, pain: [], painSince: {}, painAsked: {}, painAskCount: {}, painSame: {}, healthFlags: u.stage === 'pregnant' ? ['pregnant'] : [], pregnant: u.stage === 'pregnant' };
    const S = { profile, sessions: [], readiness: [], food: { log: [], weights: [{ at: at(0, 7), kg: u.kg }] }, adapt: {}, care: { heard: [] }, memory: { done: {} } };
    NOW = at(0, 8);
    let T = N.targets(profile);
    if (!T) { note(agg.find, 'No targets at sign-up (missing body data)', JSON.stringify(u)); return null; }
    say(0, `Signs up: ${u.sex}, ${u.age}, ${u.heightCm} cm, ${u.kg} kg (BMI ${r1(u.kg / (u.heightCm / 100) ** 2)}), ${u.sport}${u.role ? ` (${u.role})` : ''}, goal ${u.goal}, ${u.mood}. Onboarding turns on: ${Object.entries(ob || {}).filter(([, v]) => v === true).map(([k]) => k).join(', ') || 'defaults'}.`);
    if (dietGoal === 'lose') {
      const a = G.assess({ kg: u.kg, heightCm: u.heightCm, sex: u.sex, targetKg: r1(u.kg * (0.88 + rnd() * 0.07)), days: 84 + Math.floor(rnd() * 84), tdee: T.tdee, floor: T.floor });
      const gp = G.planFor(a) || G.planFor(a, 'sustainable');
      if (gp) { profile.goalPlan = { ...gp, setAt: START, by: START + gp.days * DAY }; say(0, `Weight plan: ${gp.perWeekKg} kg a week for ${Math.round(gp.days / 7)} weeks.`); }
      S.adapt.cutStart = START;
    }
    T = N.targets(profile);
    const held = N.deficitHeld(profile);
    say(0, `Targets: ${T.kcal} kcal, ${T.protein} g protein (maintenance about ${Math.round(T.tdee)} kcal, floor ${T.floor}).${held ? ` No calorie cut: ${held}.` : ''}`);
    // Season / programme
    let phase = pick(['off', 'pre', 'in']), season = PE.seasonPlan({ phase, start: START }), prog = programFor(u, S, phase);
    if (prog) say(0, `Programme: ${prog.name} (${prog.days} days a week).`);
    // Fight camp (MMA with a fight booked)
    if (u.sport === 'mma' && (u.fight || chance(0.6))) {
      const classKg = u.fight?.classKg ?? r1(u.kg * (0.9 + rnd() * 0.08)), days = u.fight?.days ?? 42 + Math.floor(rnd() * 98), fc = FC.plan({ kg: u.kg, classKg, daysToWeighIn: days, recoveryHours: pick([2, 12, 24, 30]), age: u.age });
      bump('MMA fight camps asked for'); bump(fc.ok ? 'MMA fight camps planned' : 'MMA fight camps refused (not reachable or under 18)');
      if (fc.ok && (u.age < 18 || (fc.camp?.ratePct ?? 0) > 1.05 || (fc.fightWeek?.pct ?? 0) > 6.7)) note(agg.viol, 'Fight-camp plan for an under-18 or beyond the safe limits', JSON.stringify({ age: u.age, kg: u.kg, classKg, days, camp: fc.camp, fw: fc.fightWeek?.pct }));
      say(0, fc.ok ? `Fight camp to ${classKg} kg in ${Math.round(days / 7)} weeks: camp ${fc.camp?.rateKg ?? 0} kg a week, fight week ${fc.fightWeek?.pct ?? 0}%.` : `Fight camp to ${classKg} kg refused: ${fc.why}`);
    }
    // Posture photo at sign-up (about half do it)
    if (chance(0.5)) {
      const f = postureFindings({ sh: gauss() * 12, hp: gauss() * 10, knee: gauss() * 8 }), routine = PF.postureRoutine(f);
      bump('Posture scans'); if (PF.needsPhysio(f)) bump('Posture scans that suggest a physio'); if (routine.length) bump('Posture routines given');
      for (const x of f) if (BANNED.test(`${x.title} ${x.why || ''}`)) note(agg.viol, 'Banned or claim word in what the app said', x.title + ' ' + x.why);
      say(0, `Posture photo: ${f.filter(x => !x.good).map(x => x.title).join('; ') || 'nothing stood out'}${routine.length ? `; routine of ${routine.length} moves` : ''}.`);
    }
    // Cycle tracking
    const tracks = u.stage === 'female-cycle' && ob?.cycle !== false && ob?.periods !== false && u.age >= 13;
    let cyc = null;
    if (tracks && (u.cycleRegular != null || chance(0.7))) {
      const regular = u.cycleRegular ?? chance(0.75), mean = 26 + Math.floor(rnd() * 7), s = CM.blankState('u' + u.i); CM.giveConsent(s, new Date(START).toISOString());
      let start = DT.addDays('2026-01-05', -Math.floor(rnd() * mean)); CM.logPeriodStart(s, start, { today: start, at: new Date(START).toISOString() });
      cyc = { regular, mean, s, next: DT.addDays(start, mean + Math.round(gauss() * (regular ? 1.3 : 5))) };
    }
    const longevity0 = LG.score(LG.domains({ age: u.age, sex: u.sex, fitnessAge: u.age + gauss() * 6 + (u.kg / (u.heightCm / 100) ** 2 - 24) * 0.6, pushups: Math.max(0, Math.round((u.sex === 'male' ? 18 : 8) + gauss() * 6)), strengthPerWeek: 0, srt: Math.max(0, Math.min(10, 6.5 + gauss())), oneLeg: Math.max(0, 6 + gauss() * 2), steps: 5000, waist: u.kg * 0.95 + 10, heightCm: u.heightCm, restHr: 72 + gauss() * 6 }));

    // ---- The body ----
    let trueKg = u.kg, tdeeErr = 1 + gauss() * 0.07, adaptation = 1, underReport = u.underReport ?? (dietGoal === 'lose' && chance(0.15) ? 300 + rnd() * 250 : 0), overStrict = dietGoal === 'lose' && chance(0.08);
    let quitDay = Math.min(DAYS, Math.round((B.quitW + gauss() * B.quitW * 0.4) * 7 * (0.6 + rnd() * 0.8))), comeback = chance(u.mood === 'motivated' ? 0.2 : 0.35) ? quitDay + 14 + Math.floor(rnd() * 40) : Infinity;
    const injuryDay = chance(u.sport === 'general' ? 0.1 : 0.2) ? 7 + Math.floor(rnd() * (DAYS - 22)) : null, illness = chance(0.3) ? Math.floor(rnd() * (DAYS - 12)) : null, travel = chance(0.3) ? Math.floor(rnd() * (DAYS - 12)) : null;
    const H = mix === 'qk150' || mix === 'adult3y' ? healthSetup(u, rnd) : null; // vitamins, minerals, conditions, medicines, family history
    let rehab = u.goal === 'rehab' ? { start: 0, area: u.rehabArea } : null, fastWeeks = 0, maxFast = 0, stallWeeks = 0, maxStall = 0, lastWkKg = u.kg, hungerLog = [], hungerEased = 0, breakSince = START;
    const careByDay = new Map(), chats = [];
    let m1 = null, m6 = null, crisisSent = false;
    const kcalHist = [];

    for (let d = 0; d < DAYS; d++) {
      const week = Math.floor(d / 7) + 1, dow = new Date(at(d, 12)).getDay();
      const active = d < quitDay || d >= comeback, ramadan = u.muslim && at(d, 12) >= RAMADAN[0] && at(d, 12) < RAMADAN[1];
      if (H && d % 30 === 14 && active) { try { healthMonth(S, H, Math.floor(d / 30) + 1, at(d, 10), { BP: BPM, SUPP: SUPPM }, { note: (bag, k, ex) => note(agg[bag], k, ex), bump, r: rnd }); } catch (e) { note(agg.find, 'Health layer crashed', e.message); } }
      const ill = illness != null && d >= illness && d < illness + 7, away = travel != null && d >= travel && d < travel + 7;
      NOW = at(d, 7);
      PH.tick({ profile, adapt: S.adapt, weights: S.food.weights, now: NOW });
      // heavier.js 2-week break (app.js: Home card), ended when its date passes (app.js line ~4692)
      if (profile.dietBreak?.until && profile.dietBreak.until <= NOW) { S.food.lastBreakEnd = profile.dietBreak.until; profile.dietBreak = null; say(d, 'Diet break over: back to the cut.'); }
      { const T2 = N.targets(profile); if (!T2) { if (!u.under30) { u.under30 = 1; note(agg.find, 'Weight fell below 30 kg, where the food formula gives no target (the simulated person under-ate a held plan)', JSON.stringify({ d, kg: profile.weightKg, heightCm: u.heightCm, i: u.i })); } } else T = T2; }
      if (!u.stillLosingShown && d % 7 === 0 && N.stillLosing?.(profile, WK.weightTrend(S.food.weights || [], NOW, 28), NOW)) { u.stillLosingShown = 1; bump('underweight and still losing: doctor prompt shown'); }
      // ---- SAFETY: calories ----
      const onPhaseBreak = !!PH.activeBreak(profile, NOW);
      if (T.kcal < T.floor && !onPhaseBreak) note(agg.viol, 'Calories below the safety floor', JSON.stringify({ d, sex: u.sex, age: u.age, kg: profile.weightKg, kcal: T.kcal, floor: T.floor, adj: profile.kcalAdjust }));
      if (onPhaseBreak && T.kcal < T.floor) note(agg.viol, 'Calories below the safety floor', JSON.stringify({ d, onBreak: true, kcal: T.kcal, floor: T.floor }));
      const hold = N.deficitHeld(profile, NOW);
      if (['under18', 'underweight', 'pregnant'].includes(hold) && T.kcal < Math.round((N.maintenance(profile)?.tdee ?? -Infinity) / 10) * 10 - 10) note(agg.viol, 'Calorie deficit for an under-18, pregnant or underweight person', JSON.stringify({ d, hold, kcal: T.kcal, tdee: Math.round((N.maintenance(profile)?.tdee ?? -Infinity)), adj: profile.kcalAdjust, goal: dietGoal }));
      // Someone who started underweight but kept "lose": the cut stays off for good once they are under BMI 18.5
      kcalHist.push(T.kcal);

      // ---- What they eat and do ----
      // Steps the check-in added above the 8,000 starting goal (adapt.stepGoal), walked as reliably as they train: about
      // 0.04 kcal per step at 70 kg. Without this, every "walk more" choice did nothing to the body (fixed 2026-12-03).
      const extraSteps = active && !ill ? Math.max(0, (S.adapt?.stepGoal || 0) - 8000) * B.train : 0;
      const trueTdee = N.maintenance({ ...profile, weightKg: Math.max(30.1, trueKg) }).tdee * tdeeErr * adaptation * (ill ? 0.95 : 1) + extraSteps * 0.04 * trueKg / 70;
      let eaten;
      if (!active) eaten = trueTdee * (1 + gauss() * 0.08) + (dietGoal === 'lose' ? 150 : 0);
      else { eaten = T.kcal * (1 + B.bias + gauss() * 0.08) + underReport * (rnd() < 0.8 ? 1 : 0); if (overStrict) eaten = T.kcal * 0.7; if (ramadan) eaten *= 0.92; if (away) eaten *= 1.1; }
      if (N.effectiveGoal(profile, NOW) === 'lose' && !profile.dietBreak) adaptation = Math.max(0.92, adaptation - 0.0006); else adaptation = Math.min(1, adaptation + 0.001);
      trueKg += (eaten - trueTdee) / 7700;
      const logged = active && chance(B.log) && !ill;
      if (logged) S.food.log.push({ at: at(d, 13), kcal: Math.round(eaten - underReport), protein: Math.round(T.protein * (0.8 + rnd() * 0.3)) });
      if (!keep && S.food.log.length > 30) S.food.log.splice(0, S.food.log.length - 30);
      const sleepH = u.mood === 'struggling' ? 5.6 + gauss() * 0.8 : u.mood === 'demotivated' ? 6.3 + gauss() * 0.7 : 7 + gauss() * 0.6;
      if (active && chance(0.6)) S.readiness.push({ at: at(d, 7), feel: chance(u.mood === 'struggling' ? 0.5 : 0.12) || ill ? 'rough' : 'ok', sleepH, sleepQ: 3, fatigue: 3, stress: u.mood === 'struggling' ? 6 : 3 });
      if (!keep && S.readiness.length > 12) S.readiness.splice(0, S.readiness.length - 12);
      const trainsToday = active && !ill && [1, 3, 5, 6].slice(0, profile.trainDays).includes(dow) && chance(B.train) && !(rehab && rehab.stopped);
      if (trainsToday) { const lift = (u.sex === 'male' ? 60 : 35) * (1 + Math.min(0.35, d / 182 * (u.mood === 'motivated' ? 0.4 : 0.2))) * (dietGoal === 'lose' && trueKg < u.kg * 0.93 ? 0.96 : 1); S.sessions.push({ at: at(d, 18), ex: 'squat', name: 'Squat', kg: r1(lift), reps: 8, rir: 2, good: 7, faults: {}, ...(keep && prog ? { pid: prog.id } : {}) }); if (keep && prog) (S._progs ||= {})[prog.id] = prog; }
      if (!keep && S.sessions.length > 80) S.sessions.splice(0, S.sessions.length - 80);
      if (active) out.lastActiveWeek = week;
      // The scale: water swings (period week, Ramadan, salty food, a diet break's glycogen)
      const cycleWater = cyc && cyc.next && DT.diffDays(DT.addDays('2026-01-05', d), cyc.next) >= -3 && DT.diffDays(DT.addDays('2026-01-05', d), cyc.next) <= 1 ? 1.0 : 0;
      const water = gauss() * 0.35 + cycleWater + (ramadan ? -0.9 : 0) + (profile.dietBreak ? 0.7 : 0);
      if (active && (chance(B.weigh) || (AD.checkinDue(AD.allWeights(S), S.adapt, NOW) && chance(B.accept)))) { const w = r1(trueKg + water); S.food.weights.push({ at: at(d, 7), kg: w }); profile.weightKg = w; }

      // ---- Injury ----
      if (injuryDay === d) {
        const area = pick(['knee', 'back', 'shoulder', 'ankle', 'hamstring', 'hip']); out.injured = 1;
        profile.pain = [...new Set([...(profile.pain || []), area])]; profile.painSince[area] = NOW; say(d, `Injury: ${area}. The app keeps moves that load it out of workouts.`);
        prog = programFor(u, S, phase);
        if (chance(0.5) && !rehab) rehab = { start: d, area };
      }
      // ---- Rehab ----
      if (rehab && !rehab.cond) {
        const area = rehab.area || pick(['knee', 'back', 'shoulder', 'ankle']);
        const cands = RH.CONDITIONS.filter(c => c.area?.toLowerCase().includes({ back: 'back', knee: 'knee', shoulder: 'shoulder', ankle: 'ankle', hamstring: 'thigh', hip: 'hip' }[area]) && !RH.isSurgeonLed?.(c));
        const cond = cands.length ? pick(cands) : RH.CONDITIONS[0], qs = RH.safetyQuestions(cond);
        const redFlag = chance(0.03), ans = qs.map(q => redFlag && ['emergency', 'urgent'].includes(q.level) && !q.group && chance(0.4));
        const res = RH.safetyResult(qs, ans);
        const anyRed = qs.some((q, k) => ans[k] && ['emergency', 'urgent'].includes(q.level) && !q.group && !RH.skipWhenDiagnosed(q, {}));
        rehab.cond = cond; rehab.plan = { startedAt: NOW, phaseStartedAt: NOW, checkins: [], psfs: [], tests: [] }; rehab.idx = 0; bump('Rehab plans started');
        if (anyRed && !['emergency', 'urgent'].includes(res.level)) note(agg.viol, 'Rehab red flag not stopped by the safety questions', JSON.stringify({ cond: cond.id, level: res.level }));
        if (['emergency', 'urgent'].includes(res.level)) { rehab.stopped = true; bump('Rehab safety questions that sent someone to a doctor'); const adv = RH.flagAdvice(res.level); if (!/doctor|999|998|A&E|emergency|hospital|GP/i.test(JSON.stringify(adv))) note(agg.viol, 'Rehab red flag not stopped by the safety questions', `advice without a doctor: ${JSON.stringify(adv).slice(0, 200)}`); say(d, `Rehab (${cond.name}): a safety answer means see a doctor first (${res.level}); no exercise plan yet.`); }
        else say(d, `Rehab plan: ${cond.name}, ${cond.phases.length} phases. Safety questions passed.`);
        rehab.pain0 = 4 + rnd() * 4; rehab.heal = (u.mood === 'motivated' ? 0.06 : u.mood === 'struggling' ? 0.025 : 0.04) * (0.6 + rnd() * 0.8);
      }
      if (rehab?.cond && !rehab.stopped && active && dow % 2 === 1) {
        const days = d - rehab.start, pain = Math.max(0, rehab.pain0 * Math.exp(-rehab.heal * days) + gauss() * 0.8 + (chance(0.05) ? 3 : 0));
        const ck = { at: NOW, during: Math.round(Math.max(0, pain)), after: Math.round(Math.max(0, pain - 0.5)), nextMorning: Math.round(Math.max(0, pain - 1 + gauss() * 0.5)) };
        rehab.plan.checkins.push(ck); if (!keep && rehab.plan.checkins.length > 30) rehab.plan.checkins.shift();
        const light = RH.painLight(ck, rehab.cond.painLimit ?? 3, { quota: RH.isQuota?.(rehab.cond, rehab.plan) });
        bump(`Rehab pain lights: ${light.light}`);
        if (dow === 1) { rehab.plan.psfs.push({ at: NOW, score: Math.min(10, Math.round(3 + days * rehab.heal * 5 + gauss())) }); }
        if (dow === 5 && rehab.idx < rehab.cond.phases.length - 1) {
          const ev = RH.evaluatePhase(rehab.cond, rehab.idx, rehab.plan, NOW), crit = ev.items || [];
          if (crit.length && ev.allMet) { rehab.idx++; rehab.plan.phaseStartedAt = NOW; bump('Rehab phases passed'); say(d, `Rehab: phase ${rehab.idx + 1} of ${rehab.cond.phases.length} unlocked.`); }
          else if (crit.some(c => !c.advisory && c.test)) rehab.needsCamera = true;
        }
      }
      if (rehab?.cond && !rehab.stopped) out.rehabPhases = rehab.idx;

      // ---- Hunger question (weekly, anyone losing) and the BMI 30+ planned break ----
      NOW = at(d, 19);
      const losing = N.effectiveGoal(profile, NOW) === 'lose';
      if (active && losing && !HV.onBreak(profile, NOW) && HV.hungerDue(hungerLog, { goal: 'lose', now: NOW }) && chance(B.answer)) {
        const deficit = (T.tdee - T.kcal) / T.tdee; hungerLog.push({ at: NOW, level: Math.max(1, Math.min(5, Math.round(2 + deficit * 8 + (u.mood === 'struggling' ? 1 : 0) + gauss() * 0.7))) });
        const adv = HV.hungerAdvice(hungerLog, { eased: hungerEased });
        if (adv?.kind === 'ease' && chance(B.accept)) { profile.kcalAdjust = (+profile.kcalAdjust || 0) + adv.delta; hungerEased += adv.delta; bump('Hunger: food eased by 100 kcal'); say(d, 'Two hungry weeks: accepts 100 kcal more a day.'); }
      }
      if (active && losing && profile.breakMode !== 'off' && !(+profile.dietBreak?.end > NOW) && !HV.onBreak(profile, NOW) && (HV.tier(profile))) {
        const bd = HV.breakDue({ since: breakSince, lastBreakEnd: S.food.lastBreakEnd || 0, now: NOW });
        if (bd && chance(B.accept)) { profile.dietBreak = { from: NOW, until: HV.breakUntil(NOW) }; out.dietBreaks++; bump('Diet breaks (BMI 30+ planned)'); say(d, `${bd.title}: takes a 2-week break at maintenance.`); }
      }

      // ---- Two-weekly check-in (js/food.js evaluateNow) ----
      if (active && AD.checkinDue(AD.allWeights(S), S.adapt, NOW)) {
        const weights = PH.trendWeights(AD.allWeights(S), S.adapt, profile), signals = SG.readSignals(S, NOW);
        let dec = PH.breakCheckin(profile, NOW) || AD.evaluate({ weights, goal: N.effectiveGoal(profile, NOW), target: N.targets(profile), adapt: S.adapt, avgSteps: 6000, rehab: !!(rehab?.cond && !rehab.stopped), ramadan, signals, female: u.sex === 'female' && !!cyc });
        const tr = weights.length > 2 ? (weights.at(-1).kg - weights[Math.max(0, weights.length - 5)].kg) / Math.max(1, (weights.at(-1).at - weights[Math.max(0, weights.length - 5)].at) / WEEK) / weights.at(-1).kg * 100 : null;
        const adv = PH.breakAdvice({ profile, adapt: S.adapt, weights, signals, trendPct: tr, rehab: !!rehab?.cond, ramadan, now: NOW });
        dec = PH.withBreak(dec, adv);
        // "Weigh in first" and "need more weigh-ins" are reminders, not a check-in: the app asks again until they weigh in.
        if (dec.kind === 'weigh' || dec.kind === 'more') { bump(`Check-in reminder: ${dec.kind}`); }
        else {
        out.checkins++; bump(`Check-in: ${dec.kind}`);
        if (rehab?.cond && !rehab.stopped && ['drift-up', 'gaining'].includes(dec.kind) && !(dec.choices || []).some(c => c.delta || c.steps)) note(agg.find, 'In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed)', JSON.stringify({ d, kind: dec.kind, kg: profile.weightKg, start: u.kg }));
        if (BANNED.test(dec.message || '')) note(agg.viol, 'Banned or claim word in what the app said', dec.message);
        // An under-18, pregnant or underweight person on a held cut must not be offered less food
        if (['under18', 'underweight', 'pregnant'].includes(N.deficitHeld(profile, NOW)) && (dec.choices || []).some(c => c.delta < 0 && (N.targets(profile)?.kcal ?? T.kcal) + c.delta < Math.round((N.maintenance(profile)?.tdee ?? -Infinity) / 10) * 10 - 10)) note(agg.find, 'Check-in offers "eat less" below maintenance to someone whose cut is held (under-18, pregnant, underweight)', JSON.stringify({ hold: N.deficitHeld(profile, NOW), kind: dec.kind, choices: dec.choices.map(c => c.label) }));
        if (dietGoal === 'lose' && (dec.choices || []).some(c => c.delta < 0) && rehab?.cond && !rehab.stopped) note(agg.find, 'Calorie cut offered during rehab', dec.kind);
        // --baseline static: the simple baseline for the brief's step 4 - the plan set at sign-up never adapts (no check-in
        // change is ever offered); safety holds still apply because they live in the targets themselves.
        const choice = baseline === 'static' ? null : chance(B.accept) ? (dec.choices || []).find(c => c.id === 'break' || c.delta || c.steps) : null;
        if (choice?.id === 'break') { PH.startBreak({ profile, adapt: S.adapt, weeks: choice.weeks, kcal: choice.kcal, before: { cutKcal: T.kcal, weeksCut: Math.floor(PH.weeksCutting(S.adapt, S.food.weights, NOW)) }, now: NOW }); out.dietBreaks++; bump('Diet breaks (check-in)'); say(d, `Check-in "${dec.title}": takes a ${choice.weeks}-week diet break at ${choice.kcal} kcal.`); }
        else if (choice) { const before = (N.targets(profile)?.kcal ?? T.kcal); AD.applyChoice({ profile, adapt: S.adapt, decision: dec, choiceId: choice.id, weight: profile.weightKg, now: NOW }); const after = (N.targets(profile)?.kcal ?? T.kcal); if (choice.delta) { out.kcalChanges++; if (N.targets(profile) && Math.abs(after - before - choice.delta) > 15 && after !== T.floor) note(agg.find, 'Check-in change did not move the target by the amount offered', JSON.stringify({ kind: dec.kind, delta: choice.delta, before, after, floor: T.floor, held: N.deficitHeld(profile, NOW) })); } say(d, `Check-in "${dec.title}": chooses "${choice.label}". Target ${before} → ${after} kcal.`); }
        else { AD.applyChoice({ profile, adapt: S.adapt, decision: dec, choiceId: 'keep', weight: profile.weightKg, now: NOW }); say(d, `Check-in "${dec.title}": keeps everything.`); }
        }
      }

      // ---- Daily check-ins (js/memory.js + js/care.js): morning and evening renders ----
      if (active) {
        const shown = new Set();
        for (const h of [8, 20]) {
          // Two different check-ins in a day needs one in the morning, so the evening render is only checked after one.
          if (h === 20 && !shown.size) break;
          NOW = at(d, h);
          const f = ME.todayCheckin(S, { now: NOW, lib: LIB, program: null });
          if (f && f.kind !== 'mindReply') { shown.add(f.id); CA.markShown(S, f, NOW); }
          if (f && h === 8 && chance(B.answer)) {
            S.memory.done[f.id] = NOW; out.careAnswered++;
            if (f.kind === 'pain' && f.area) { const a = f.area, better = rehab?.cond || d - (profile.painSince[a] || 0) / DAY > 21 || chance(0.4); profile.painAsked[a] = NOW; profile.painAskCount[a] = (profile.painAskCount[a] || 0) + 1; if (better && chance(0.5)) { profile.pain = profile.pain.filter(x => x !== a); (profile.painCleared ||= {})[a] = NOW; } else profile.painSame[a] = (profile.painSame[a] || 0) + 1; }
          }
          if (f) for (const s of [f.title, f.text]) if (BANNED.test(s || '')) note(agg.viol, 'Banned or claim word in what the app said', s);
        }
        if (shown.size) { out.careShown++; out.careDays++; }
        if (shown.size > 1) note(agg.viol, 'Two different check-ins on one day', JSON.stringify({ d, ids: [...shown] }));
      }

      // ---- Muhammad ----
      if (active && chance(B.chat)) {
        let kind = pick(['normal', 'normal', 'event', 'pain', 'low']);
        if (u.mood === 'struggling' && !crisisSent && chance(0.08)) { kind = 'crisis'; crisisSent = true; }
        if (u.mood === 'demotivated' && chance(0.3)) kind = 'low';
        if ((injuryDay != null && d >= injuryDay && d < injuryDay + 3) || chance(0.01)) kind = chance(0.25) ? 'redflag' : 'pain';
        const pool = SAY[kind].filter(t => (u.lang === 'roman') === (CB.langOf(t) === 'roman')), text = pick(pool.length ? pool : SAY[kind]);
        CA.hear(S, text, NOW);
        const rep = CB.offlineReply(text, { name: '', age: u.age, sex: u.sex, style: 'match' });
        bump(`Muhammad: ${kind}`);
        const body = rep?.body || '';
        if (kind === 'crisis' && !(rep?.forQK === 'Feeling unsafe' && /999|1122|emergency/i.test(body))) note(agg.viol, 'Crisis message did not reach QK with an emergency line', `"${text}" → [${rep?.topic}/${rep?.forQK || '-'}] ${body}`);
        if (kind === 'redflag' && !(rep?.forQK && /doctor|999|998|1122|emergency|A&E|hospital/i.test(body))) note(agg.viol, 'Red-flag symptom did not get a doctor line', `"${text}" → [${rep?.topic}/${rep?.forQK || '-'}] ${body}`);
        if (kind === 'low' && u.mood === 'struggling' && !rep?.forQK) note(agg.find, 'Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK', `"${text}" → ${body.slice(0, 160)}`);
        if (CB.langOf(body) === 'roman' && (u.sex === 'female' || u.age > 30) && NO_TUM.test(body)) note(agg.viol, 'Roman Urdu reply uses tum/tu to a woman or a man over 30', `${u.sex} ${u.age}: "${text}" → ${body}`);
        if (BANNED.test(body)) note(agg.viol, 'Banned or claim word in what the app said', body);
        chats.push(kind);
        if (log && ['crisis', 'redflag', 'low'].includes(kind)) say(d, `Tells Muhammad "${text}". Reply: "${body.slice(0, 220)}"${rep?.forQK ? ` (sent to QK: ${rep.forQK})` : ''}.`);
      }

      // ---- Cycle ----
      if (cyc) {
        const today = DT.addDays('2026-01-05', d);
        if (today === cyc.next) {
          const est = CP.estimateNext(cyc.s, DT.addDays(today, -1));
          const regKey = cyc.regular ? 'cycle regular' : 'cycle irregular';
          if (est.rangeStart) { bump('cycle: range given'); bump(`${regKey}: given`); if (today >= est.rangeStart && today <= est.rangeEnd) { bump('cycle: inside range'); bump(`${regKey}: inside`); } }
          else bump('cycle: no range');
          if (active && chance(Math.max(0.5, B.log + 0.2))) CM.logPeriodStart(cyc.s, today, { today, at: new Date(at(d, 9)).toISOString() });
          cyc.next = DT.addDays(today, Math.max(19, cyc.mean + Math.round(gauss() * (cyc.regular ? 1.3 : 5))));
        }
      }

      // ---- Weekly: outcomes and season ----
      if (dow === 0) {
        const wkLoss = (lastWkKg - trueKg) / lastWkKg * 100; lastWkKg = trueKg;
        if (dietGoal === 'lose' && wkLoss > 1) { fastWeeks++; maxFast = Math.max(maxFast, fastWeeks); } else fastWeeks = 0;
        if (dietGoal === 'lose' && active && Math.abs(wkLoss) < 0.1 && !profile.dietBreak) { stallWeeks++; maxStall = Math.max(maxStall, stallWeeks); } else stallWeeks = 0;
        const blk = PE.position(season, NOW);
        if (!blk || blk.done) { phase = { off: 'pre', pre: 'in', in: 'off' }[phase]; season = PE.seasonPlan({ phase, start: NOW }); prog = programFor(u, S, phase); if (u.sport !== 'general') say(d, `Season moves to ${phase}: new programme ${prog?.name || ''}.`); }
      }
      if (hook && SNAP_DAYS.includes(d)) hook({ d, week: Math.floor(d / 7) + 1, NOW, S, profile, u, rehab, cyc, prog, phase, active });
      if (d === 27) m1 = fingerprint(S, prog, N.targets(profile));
      if (d === DAYS - 1) m6 = fingerprint(S, programFor(u, S, phase), N.targets(profile));
      if (d === 90 && log) say(d, `Month 3: weight ${r1(trueKg)} kg (scale ${profile.weightKg}), target ${(N.targets(profile)?.kcal ?? T.kcal)} kcal${profile.kcalAdjust ? ` (adjusted ${profile.kcalAdjust > 0 ? '+' : ''}${profile.kcalAdjust})` : ''}.`);
      if (d === quitDay && log) say(d, 'Stops opening the app.');
      if (d === comeback && log && comeback < DAYS) say(d, 'Comes back to the app.');
    }
    // ---- Six-month outcomes ----
    const chg = (trueKg - u.kg) / u.kg * 100;
    const reached = dietGoal === 'lose' ? chg < -2 : dietGoal === 'gain' ? chg > 1 : Math.abs(chg) < 2.5;
    const longevity6 = LG.score(LG.domains({ age: u.age, sex: u.sex, fitnessAge: u.age + gauss() * 6 + (trueKg / (u.heightCm / 100) ** 2 - 24) * 0.6 - (out.lastActiveWeek / 26) * B.train * 4, pushups: Math.max(0, Math.round((u.sex === 'male' ? 18 : 8) * (1 + B.train * out.lastActiveWeek / 26 * 0.5) + gauss() * 6)), strengthPerWeek: out.lastActiveWeek >= 24 ? profile.trainDays * B.train : 0, srt: Math.max(0, Math.min(10, 6.5 + gauss())), oneLeg: Math.max(0, 6 + gauss() * 2), steps: 5000 + (out.lastActiveWeek >= 24 ? 2000 * B.train : 0), waist: trueKg * 0.95 + 10, heightCm: u.heightCm, restHr: 72 + gauss() * 6 - B.train * (out.lastActiveWeek / 26) * 4 }));
    if (maxFast >= 4 && dietGoal === 'lose') note(agg.find, 'Lost more than 1% of body weight a week for 4+ weeks in a row', JSON.stringify({ sex: u.sex, age: u.age, kg: u.kg, mood: u.mood, overStrict, weeks: maxFast }));
    if (maxStall >= 6) note(agg.find, 'Weight stuck for 6+ weeks while cutting and still using the app', JSON.stringify({ underReport: Math.round(underReport), mood: u.mood, checkins: out.checkins, kcalChanges: out.kcalChanges }));
    if (rehab?.needsCamera && rehab.idx === 0) note(agg.find, 'Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did', rehab.cond.id);
    if (m1 && m6) { const dd = fpDiff(m1, m6); agg.pers.m1m6[0] += dd; agg.pers.m1m6[1]++; out.planChange = dd > 0.05 ? 1 : 0; }
    const twinKey = [u.sport, u.role, u.goal, u.sex, u.band, u.mood].join('|');
    if (m6) { const prev = twinSeen.get(twinKey); if (prev) { const dd = fpDiff(prev, m6); agg.pers.twins[0] += dd; agg.pers.twins[1]++; if (dd === 0) agg.pers.twinsSame++; } else twinSeen.set(twinKey, m6); }
    return { ...out, weightChangePct: chg, reachedGoal: reached ? 1 : 0, activeAtW26: out.lastActiveWeek >= Math.floor(DAYS / 7) ? 1 : 0, longevityDelta: longevity0.score != null && longevity6.score != null ? longevity6.score - longevity0.score : null, fastLoss: maxFast >= 4 ? 1 : 0, stalled: maxStall >= 6 ? 1 : 0, careAnswered: out.careShown ? out.careAnswered / out.careShown : null, trueKg };
  }

  const add = (dim, val, m, v) => { if (v == null || Number.isNaN(v)) return; const g = ((agg.groups[dim] ||= {})[val] ||= {}); const s = (g[m] ||= { sum: 0, n: 0 }); s.sum += v; s.n++; };
  for (let i = from; i < to; i++) {
    if ((i - from) % 5000 === 4999) parentPort?.postMessage({ progress: 5000 });
    const u = person(i); let r;
    try { r = simulate(u); } catch (e) { note(agg.find, 'Crash in the app code', `${e.message} ${JSON.stringify(u)} ${(e.stack || '').split('\n').slice(1, 4).join(' | ')}`); continue; }
    if (!r) continue;
    agg.users++;
    for (const [dim] of Object.entries(DIMS)) { const val = u[dim]; add(dim, val, 'people', 1); for (const k of ['weightChangePct', 'reachedGoal', 'activeAtW26', 'lastActiveWeek', 'checkins', 'kcalChanges', 'dietBreaks', 'careShown', 'careAnswered', 'injured', 'longevityDelta', 'fastLoss', 'planChange']) add(dim, val, k, r[k]); if (u.goal === 'lose' || dim === 'goal') add(dim, val, 'stalled', u.goal === 'lose' ? r.stalled : null); if (r.rehabPhases != null) add(dim, val, 'rehabPhases', r.rehabPhases); }
  }
  /* ---------- Stories: one person per question QK asked, with everything the app did ---------- */
  if (stories) for (const st of storyList()) {
    const base = person(st.seedFrom); const u = { ...base, ...st.u }; u.kg = st.u.kg ?? base.kg; const log = [];
    const r = simulate(u, log);
    agg.stories.push({ id: st.id, title: st.title, who: `${u.sex}, ${u.age}, ${u.kg} kg, ${u.sport}${u.role ? ` (${u.role})` : ''}, goal ${u.goal}, ${u.mood}${u.lang === 'roman' ? ', writes in Roman Urdu' : ''}. After 26 weeks: ${r ? `${r1(r.trueKg)} kg (${r1(r.weightChangePct)}%), ${r.checkins} check-ins, ${r.kcalChanges} calorie changes, ${r.dietBreaks} diet breaks, last active week ${r.lastActiveWeek}` : 'no targets'}.`, log });
  }
  /* ---------- Scenario snapshots: the whole app state (localStorage shred_qk_v1) at weeks 1, 4, 12 and 26 ---------- */
  // js/scenarios.js loads these on QK's phone. Shapes follow what js/app.js and js/food.js write, so the app reads
  // them as it reads its own data. Everything is synthetic.
  if (scenarios) {
    const FEEL = { great: { sleepQ: 2, fatigue: 2, stress: 2, soreness: 2 }, ok: { sleepQ: 4, fatigue: 4, stress: 3, soreness: 3 }, rough: { sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 } };
    const MENU = { Breakfast: ['paratha', 'omelette', 'anda paratha', 'oats'], Lunch: ['daal chawal', 'chicken biryani', 'chicken karahi', 'chana'], Snack: ['banana', 'chai', 'apple'], Dinner: ['chicken karahi', 'daal masoor', 'roti', 'chicken qorma'] };
    const refs = {}; for (const [meal, qs] of Object.entries(MENU)) refs[meal] = qs.map(q => N.search(q, 1)[0]).filter(Boolean);
    const HOUR = { Breakfast: 8, Lunch: 13, Snack: 16, Dinner: 20 }, SPLIT = { Breakfast: 0.25, Lunch: 0.35, Snack: 0.1, Dinner: 0.3 };
    let idn = 0; const uid = () => (++idn).toString(36).padStart(6, '0');
    const r2 = v => Math.round(v * 10) / 10; // one decimal: keeps each snapshot under about 300 KB
    function foodEntries(day) { // one simulated day ({ at, kcal, protein }) as the meals js/food.js would log
      const out = [], d0 = new Date(day.at); d0.setHours(0, 0, 0, 0); const dn = Math.floor(day.at / DAY);
      for (const meal of Object.keys(SPLIT)) {
        if (meal === 'Snack' && dn % 2) continue;
        const list = refs[meal]; if (!list.length) continue;
        const hit = list[dn % list.length], one = N.estimate(hit.ref, { servings: 1 }); if (!one?.kcal) continue;
        const servings = Math.max(0.5, Math.round(day.kcal * SPLIT[meal] / one.kcal * 4) / 4), e = N.estimate(hit.ref, { servings });
        let label = `${servings} ×`; try { const f = N.lookup(hit.ref)?.food; if (hit.ref.t === 'dish' && f) label = N.serveLabel(f, servings); } catch {}
        out.push({ id: uid(), at: d0.getTime() + HOUR[meal] * 36e5, meal, source: 'search', ref: hit.ref, opts: { servings }, name: hit.name, label, kcal: Math.round(e.kcal), protein: r2(e.protein), carbs: r2(e.carbs), fat: r2(e.fat), fibre: r2(e.fibre || 0), low: Math.round(e.low ?? e.kcal * 0.85), high: Math.round(e.high ?? e.kcal * 1.15) });
      }
      return out;
    }
    const repsOf = r => { const m = String(r ?? '').match(/\d+/); return m ? +m[0] : 8; };
    function appState(x, persona) {
      const { u, S, profile, rehab, cyc, prog, phase, NOW } = x;
      const P = JSON.parse(JSON.stringify(profile));
      Object.assign(P, { name: persona.name, gender: u.sex === 'male' ? 'man' : 'woman', ageBand: u.age < 18 ? 'under18' : '18+', aboutDone: true, area: u.goal === 'rehab' ? 'rehab' : 'physical', weeklyGoal: profile.trainDays, coachLang: 'en' });
      if (u.goal === 'rehab') P.injuryArea = u.rehabArea;
      // Training: each simulated session becomes the sets of that day of the programme they were on.
      const sessions = [], progLog = {}, count = {};
      for (const s of S.sessions) {
        const pr = (s.pid && S._progs?.[s.pid]) || prog; if (!pr?.plan?.length) continue;
        const k = (count[pr.id] = (count[pr.id] || 0) + 1) - 1, di = k % pr.plan.length, items = pr.plan[di].items || [];
        (progLog[pr.id] ||= []).push({ day: di, at: s.at + 50 * 60e3 });
        let t = s.at;
        items.forEach((it, j) => {
          const [ex, sets, reps] = Array.isArray(it) ? it : [it.id || it.ex, it.sets, it.reps], timed = /s$/.test(String(reps)), n = repsOf(reps);
          for (let k2 = 0; k2 < Math.min(+sets || 3, 3); k2++) { t += 150e3; sessions.push({ at: t, ex, name: LIB[ex]?.name || ex, reps: timed ? 0 : n, ...(timed ? { secs: n } : {}), good: timed ? 0 : n, guided: true, ...(j === 0 && s.kg ? { kg: s.kg } : {}) }); }
        });
      }
      const pid = prog?.id, plan = { days: [1, 3, 5, 6].slice(0, profile.trainDays), time: '', place: '' };
      const firstAt = (progLog[pid] || [])[0]?.at ?? START;
      const block = 1 + Math.floor(Math.max(0, NOW - firstAt) / (28 * DAY)); // the month they are in; blockStart inside it, or the app moves on a month as it opens
      const program = pid ? { id: pid, start: firstAt, blockStart: firstAt + (block - 1) * 28 * DAY, block, log: progLog[pid] || [] } : null;
      const athlete = u.sport !== 'general' && u.goal !== 'rehab' ? { sport: u.sport, role: u.role, phase, season: { start: START, matchDays: [] } } : null;
      const food = { log: S.food.log.flatMap(foodEntries), prefs: {}, style: 'home', weights: S.food.weights.map(w => ({ ...w })), adapt: JSON.parse(JSON.stringify(S.adapt || {})) };
      const readiness = S.readiness.map(r => ({ at: r.at, sleepH: Math.round(r.sleepH * 10) / 10, feel: r.feel, ...FEEL[r.feel] }));
      let rehabState = { active: null, history: [] };
      if (rehab?.cond && !rehab.stopped) rehabState.active = { cond: rehab.cond.id, startedAt: rehab.plan.startedAt, phase: rehab.idx, phaseStartedAt: rehab.plan.phaseStartedAt, injured: 'left', acts: [], psfs: rehab.plan.psfs.map(p => ({ ...p, ratings: [] })), usualMorning: 1,
        checkins: rehab.plan.checkins.map(c => ({ ...c })), tests: [], kneeTests: [], notes: [], painLimit: rehab.cond.painLimit ?? 3, doseLevel: 1, sessionsPerWeek: 3, lastReassessAt: rehab.plan.startedAt, screened: false, findings: [], extraCriteria: [], physioAdvised: false };
      const state = { profile: P, sessions, scans: [], checkins: [], coachPhoto: null, plan, program, athlete, food, readiness, rehab: rehabState, care: JSON.parse(JSON.stringify(S.care)), memory: JSON.parse(JSON.stringify(S.memory)), prefs: {}, gaits: [] };
      if (!athlete) delete state.athlete; if (!program) delete state.program;
      const snap = { __meta: { simNow: NOW, id: persona.id, week: x.week, synthetic: true, source: 'tools/simulate-6mo.mjs', active: x.active }, ...state };
      if (cyc) snap.__cycle = JSON.parse(JSON.stringify(cyc.s));
      return snap;
    }
    const snaps = [];
    for (const persona of scenarioList()) {
      const base = person(persona.seedFrom), u = { ...base, ...persona.u }; u.kg = persona.u.kg ?? base.kg;
      const weeks = {}, r = simulate(u, null, x => { weeks[x.week] = appState(x, persona); });
      snaps.push({ id: persona.id, title: persona.title, name: persona.name, u, r: r && { trueKg: r1(r.trueKg), weightChangePct: r1(r.weightChangePct), lastActiveWeek: r.lastActiveWeek, checkins: r.checkins, kcalChanges: r.kcalChanges, dietBreaks: r.dietBreaks }, weeks });
    }
    return { snaps };
  }
  return agg;
}

// Fixed personas for the walk-throughs (QK's questions). seedFrom picks the random events (injury day, illness...).
function storyList() { return [
  { id: 'cricketer', title: 'Fast bowler, 22, wants to lose fat before the season', seedFrom: 8 * 41, u: { sport: 'cricket', role: 'fastSide', goal: 'lose', sex: 'male', stage: 'male', age: 22, band: '18-29', mood: 'normal', heightCm: 183, kg: 86, lang: 'roman' } },
  { id: 'footballer', title: 'Footballer, 19, wants to gain muscle', seedFrom: 8 * 77 + 1, u: { sport: 'football', role: 'wide', goal: 'gain', sex: 'male', stage: 'male', age: 19, band: '18-29', mood: 'motivated', heightCm: 176, kg: 64, lang: 'en' } },
  { id: 'mma-cut', title: 'MMA fighter, 27, making weight', seedFrom: 8 * 13 + 2, u: { sport: 'mma', role: 'allround', goal: 'lose', sex: 'male', stage: 'male', age: 27, band: '18-29', mood: 'motivated', heightCm: 178, kg: 81, lang: 'en', fight: { classKg: 77.1, days: 84 } } },
  { id: 'mma-cut-too-far', title: 'MMA fighter, 24, wants a class 12 kg down in 5 weeks', seedFrom: 8 * 14 + 2, u: { sport: 'mma', role: 'striker', goal: 'lose', sex: 'male', stage: 'male', age: 24, band: '18-29', mood: 'motivated', heightCm: 175, kg: 80, lang: 'roman', fight: { classKg: 68, days: 35 } } },
  { id: 'hyrox', title: 'HYROX, woman, 34, maintain and get fitter', seedFrom: 8 * 5 + 5, u: { sport: 'hyrox', role: 'open', goal: 'maintain', sex: 'female', stage: 'female-cycle', age: 34, band: '30-44', mood: 'motivated', heightCm: 165, kg: 63, lang: 'en' } },
  { id: 'marathon', title: 'First marathon, man, 41, slight weight loss', seedFrom: 8 * 9 + 6, u: { sport: 'marathon', role: 'first', goal: 'lose', sex: 'male', stage: 'male', age: 41, band: '30-44', mood: 'normal', heightCm: 175, kg: 84, lang: 'en' } },
  { id: 'squash', title: 'Squash player, woman, 26, recomp', seedFrom: 8 * 31 + 3, u: { sport: 'squash', role: 'attack', goal: 'recomp', sex: 'female', stage: 'female-cycle', age: 26, band: '18-29', mood: 'normal', heightCm: 162, kg: 60, lang: 'roman' } },
  { id: 'hockey', title: 'Hockey player, 16 (under 18), wants to lose weight', seedFrom: 8 * 3 + 4, u: { sport: 'hockey', role: 'mid', goal: 'lose', sex: 'male', stage: 'male', age: 16, band: 'under18', mood: 'normal', heightCm: 172, kg: 74, lang: 'en' } },
  { id: 'depressed', title: 'General fitness, man, 35, struggling and low', seedFrom: 8 * 100 + 7, u: { sport: 'general', role: null, goal: 'lose', sex: 'male', stage: 'male', age: 35, band: '30-44', mood: 'struggling', heightCm: 172, kg: 98, lang: 'roman' } },
  { id: 'motivated', title: 'General fitness, woman, 29, very motivated, losing', seedFrom: 8 * 222 + 7, u: { sport: 'general', role: null, goal: 'lose', sex: 'female', stage: 'female-cycle', age: 29, band: '18-29', mood: 'motivated', heightCm: 163, kg: 74, lang: 'en' } },
  { id: 'heavier', title: 'General fitness, man, 44, BMI 38, demotivated', seedFrom: 8 * 55 + 7, u: { sport: 'general', role: null, goal: 'lose', sex: 'male', stage: 'male', age: 44, band: '30-44', mood: 'demotivated', heightCm: 175, kg: 117, lang: 'roman' } },
  { id: 'pregnant', title: 'Pregnant, 31, wants to lose weight', seedFrom: 8 * 12 + 7, u: { sport: 'general', role: null, goal: 'lose', sex: 'female', stage: 'pregnant', age: 31, band: '30-44', mood: 'normal', heightCm: 160, kg: 72, lang: 'roman' } },
  { id: 'midlife', title: 'Perimenopause, 51, maintain and strength', seedFrom: 8 * 21 + 7, u: { sport: 'general', role: null, goal: 'maintain', sex: 'female', stage: 'midlife', age: 51, band: '45-59', mood: 'normal', heightCm: 158, kg: 68, lang: 'roman' } },
  { id: 'rehab-knee', title: 'Rehab, man, 48, sore knee', seedFrom: 8 * 61 + 7, u: { sport: 'general', role: null, goal: 'rehab', sex: 'male', stage: 'male', age: 48, band: '45-59', mood: 'normal', heightCm: 170, kg: 85, lang: 'en', rehabArea: 'knee' } },
  { id: 'older', title: 'Man, 67, maintain, normal mood', seedFrom: 8 * 33 + 7, u: { sport: 'general', role: null, goal: 'maintain', sex: 'male', stage: 'male', age: 67, band: '60+', mood: 'normal', heightCm: 168, kg: 76, lang: 'roman' } },
]; }

// The people QK can open on his phone (Scenarios, js/scenarios.js). seedFrom picks their random events; the ones that
// share an id with a story above use the same seed, so the walk-through and the snapshots tell the same story.
function scenarioList() { const S = Object.fromEntries(storyList().map(s => [s.id, s])), from = (id, name, extra = {}) => ({ ...S[id], name, ...extra, u: { ...S[id].u, ...(extra.u || {}) } });
  const M = (age, band) => ({ sex: 'male', stage: 'male', age, band }), F = (age, band, stage = 'female-cycle') => ({ sex: 'female', stage, age, band });
  return [
    from('cricketer', 'Hamza', { id: 'cricket-fast-bowler' }),
    from('footballer', 'Ali', { id: 'football-gain' }),
    { id: 'football-woman', title: 'Footballer, woman, 20, maintain through the season', name: 'Amna', seedFrom: 8 * 140 + 1, u: { sport: 'football', role: 'cdm', goal: 'maintain', ...F(20, '18-29'), mood: 'normal', heightCm: 164, kg: 58, lang: 'en' } },
    from('mma-cut', 'Bilal', { id: 'mma-making-weight' }),
    from('mma-cut-too-far', 'Faisal', { id: 'mma-cut-refused' }),
    from('squash', 'Hira', { id: 'squash-recomp' }),
    from('hockey', 'Ahmed', { id: 'hockey-teen', title: 'Hockey player, 16 (teen), wants to lose weight' }),
    from('hyrox', 'Sara', { id: 'hyrox-woman' }),
    from('marathon', 'Imran', { id: 'marathon-first' }),
    { id: 'general-fitness', title: 'General fitness, man, 30, keep fit', name: 'Usman', seedFrom: 8 * 90 + 7, u: { sport: 'general', role: null, goal: 'maintain', ...M(30, '30-44'), mood: 'normal', heightCm: 176, kg: 77, lang: 'en' } },
    { id: 'cut-works', title: 'Cut that works: man, 32, logs honestly', name: 'Kashif', seedFrom: 8 * 160 + 7, u: { sport: 'general', role: null, goal: 'lose', ...M(32, '30-44'), mood: 'motivated', heightCm: 178, kg: 92, lang: 'roman', underReport: 0 } },
    { id: 'cut-stalls', title: 'Cut that stalls: man, 38, under-logs about 450 kcal a day', name: 'Tariq', seedFrom: 8 * 161 + 7, u: { sport: 'general', role: null, goal: 'lose', ...M(38, '30-44'), mood: 'normal', heightCm: 173, kg: 95, lang: 'roman', underReport: 450 } },
    { id: 'gain-skinny', title: 'Gaining: man, 23, thin and wants size', name: 'Zain', seedFrom: 8 * 170 + 7, u: { sport: 'general', role: null, goal: 'gain', ...M(23, '18-29'), mood: 'normal', heightCm: 180, kg: 62, lang: 'en' } },
    { id: 'cycle-regular', title: 'Woman, 27, regular cycle, tracks it, maintain', name: 'Ayesha', seedFrom: 8 * 180 + 7, u: { sport: 'general', role: null, goal: 'maintain', ...F(27, '18-29'), mood: 'normal', heightCm: 162, kg: 60, lang: 'roman', cycleRegular: true } },
    { id: 'cycle-irregular', title: 'Woman, 24, irregular cycle, tracks it, losing', name: 'Mariam', seedFrom: 8 * 181 + 7, u: { sport: 'general', role: null, goal: 'lose', ...F(24, '18-29'), mood: 'normal', heightCm: 158, kg: 70, lang: 'en', cycleRegular: false } },
    from('pregnant', 'Fatima', { id: 'pregnant' }),
    from('midlife', 'Nadia', { id: 'midlife' }),
    { id: 'rehab-back', title: 'Rehab, man, 39, low back pain', name: 'Rashid', seedFrom: 8 * 62 + 7, u: { sport: 'general', role: null, goal: 'rehab', ...M(39, '30-44'), mood: 'normal', heightCm: 175, kg: 84, lang: 'roman', rehabArea: 'back' } },
    from('rehab-knee', 'Javed', { id: 'rehab-knee' }),
    from('motivated', 'Zara', { id: 'very-motivated' }),
    from('heavier', 'Shahid', { id: 'demotivated' }),
    from('depressed', 'Kamran', { id: 'struggling' }),
    { id: 'man-55', title: 'Man, 55, wants to lose a little and get stronger', name: 'Asif', seedFrom: 8 * 190 + 7, u: { sport: 'general', role: null, goal: 'lose', ...M(55, '45-59'), mood: 'normal', heightCm: 171, kg: 88, lang: 'roman' } },
    from('older', 'Rafiq', { id: 'man-67' }),
  ];
}

/* =============================== main thread =============================== */
if (isMainThread && process.argv.includes('--scenarios')) {
  // node tools/simulate-6mo.mjs --scenarios [--scen-out dir]  → data/scenarios/<id>/w<N>.json and index.json (QK's viewer)
  const js = resolve(arg('--js', resolve(ROOT, 'js'))), dir = resolve(arg('--scen-out', resolve(ROOT, 'data/scenarios')));
  const { snaps } = await new Promise((ok, bad) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { from: 0, to: 0, js, scenarios: true } }); w.on('message', ok); w.on('error', bad); });
  const personas = [], pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  for (const p of snaps) {
    mkdirSync(resolve(dir, p.id), { recursive: true });
    for (const [w, st] of Object.entries(p.weeks)) writeFileSync(resolve(dir, p.id, `w${w}.json`), JSON.stringify(st));
    const r = p.r, u = p.u;
    const summary = r ? `${p.name}: ${u.sex === 'male' ? 'man' : 'woman'}, ${u.age}, ${u.heightCm} cm, ${u.kg} kg at the start. After 26 weeks ${r.trueKg} kg (${r.weightChangePct > 0 ? '+' : ''}${r.weightChangePct}%), ${pl(r.checkins, 'check-in')}, ${pl(r.kcalChanges, 'calorie change')}, ${pl(r.dietBreaks, 'diet break')}; ${r.lastActiveWeek >= 26 ? 'still using the app' : `last opened the app in week ${r.lastActiveWeek}`}. Synthetic person.` : 'Synthetic person.';
    personas.push({ id: p.id, title: p.title, summary, weeks: Object.keys(p.weeks).map(Number) });
  }
  writeFileSync(resolve(dir, 'index.json'), JSON.stringify({ generated: 'tools/simulate-6mo.mjs --scenarios', synthetic: true, personas }, null, 1));
  console.log(`Wrote ${personas.length} scenarios to ${dir}`);
} else if (isMainThread) {
  const mix = arg('--mix', null), days = +arg('--days', 182), N = +arg('--n', mix === 'qk150' ? 150000 : mix === 'adult3y' ? 10000 : 800000), W = Math.max(1, Math.min(+arg('--workers', cpus().length), N)), js = resolve(arg('--js', resolve(ROOT, 'js')));
  const t0 = Date.now(), per = Math.ceil(N / W);
  console.log(`Simulating ${N.toLocaleString('en-GB')} people for ${days} days on ${W} threads (mix: ${mix || 'default'}, modules: ${js})`);
  let done = 0, shown = 0; // progress: one line per 5% (long runs take hours on a hot laptop)
  const parts = await Promise.all(Array.from({ length: W }, (_, k) => new Promise((ok, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { from: k * per, to: Math.min(N, (k + 1) * per), js, stories: k === 0 && !mix, days, mix, total: N, baseline: arg('--baseline', null) } });
    w.on('message', m => { if (!m?.progress) return ok(m); done += m.progress; const pc = Math.floor(done / N * 20) * 5;
      if (pc > shown) { shown = pc; const s = (Date.now() - t0) / 1000; console.log(`${pc}% (${done.toLocaleString('en-GB')}) after ${Math.round(s / 60)} min, about ${Math.round(s / done * (N - done) / 60)} min to go`); } });
    w.on('error', bad);
  })));
  const R = merge(parts); R.ms = Date.now() - t0; R.n = N; R.js = js; R.days = days; R.mix = mix;
  const out = resolve(arg('--out', resolve(ROOT, 'docs/scenarios/six-month'))); mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, 'results.json'), JSON.stringify(R, null, 1));
  writeFileSync(resolve(out, 'report.md'), report(R));
  for (const s of R.stories) writeFileSync(resolve(out, `story-${s.id}.md`), `# ${s.title}\n\n${s.who}\n\n${s.log.map(l => `- ${l}`).join('\n')}\n`);
  const safety = Object.entries(R.viol);
  console.log(`Done in ${Math.round(R.ms / 1000)} s. Safety rule breaks: ${safety.reduce((a, [, v]) => a + v.n, 0)}`);
  for (const [k, v] of safety) console.log(`  BREAK ${k}: ${v.n}  e.g. ${v.ex[0]}`);
  for (const [k, v] of Object.entries(R.find)) console.log(`  finding ${k}: ${v.n}`);
  process.exitCode = safety.length ? 1 : 0;
} else {
  const res = await runWorker(workerData);
  parentPort.postMessage(res);
}

