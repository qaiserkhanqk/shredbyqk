// Brain and mood check (Mind > Brain Optimisation, and Longevity): QK 18 Dec 2026, "in the brain section, if we can do
// anything like mental health or brain section, if we can do any scans". Check → Your result → Your plan.
//
// What it is:
//  - Mood: PHQ-4 as the weekly quick check; PHQ-9 (low mood) and GAD-7 (worry) when the person wants the longer one.
//    Pfizer's terms: "no permission required to reproduce, translate, display or distribute" (phqscreeners.com).
//    The item wording below is the published English wording; do not edit it. Kroenke 2001 (PHQ-9,
//    doi:10.1046/j.1525-1497.2001.016009606.x), Spitzer 2006 (GAD-7, doi:10.1001/archinte.166.10.1092), Kroenke 2009
//    (PHQ-4, doi:10.1176/appi.psy.50.6.613). Bands are the authors' published cut-offs.
//  - Brain speed: two short tasks built from public test ideas (no branded test material): a sequence memory span and
//    a symbol-match speed task. Shown ONLY as a trend against the person's own first runs, never as a percentile,
//    because phone versions have no population norms (NIH Mobile Toolbox studies; research note in
//    side-session notes longevity-clinic-benchmark-2026-12-18.md §3b). The first 3 runs are "warming up".
//  - Honest about scans: a phone cannot do brain scans, MRI or EEG; the screen says so and lists what can be tracked.
// What it is not: a medical opinion. It never names a condition. Self-harm answers open the support screen at once.
// Pure (no DOM). Tested by tests/braincheck.test.mjs.

export const OPTIONS = Object.freeze(['Not at all', 'Several days', 'More than half the days', 'Nearly every day']);
export const STEM = 'Over the last 2 weeks, how often have you been bothered by any of the following problems?';
export const PHQ9 = Object.freeze([
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
  'Trouble falling or staying asleep, or sleeping too much',
  'Feeling tired or having little energy',
  'Poor appetite or overeating',
  'Feeling bad about yourself — or that you are a failure or have let yourself or your family down',
  'Trouble concentrating on things, such as reading the newspaper or watching television',
  'Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual',
  'Thoughts that you would be better off dead or of hurting yourself in some way',
]);
export const GAD7 = Object.freeze([
  'Feeling nervous, anxious, or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it is hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid, as if something awful might happen',
]);
// PHQ-4 = the first two GAD-7 items and the first two PHQ-9 items (Kroenke 2009).
export const PHQ4 = Object.freeze([GAD7[0], GAD7[1], PHQ9[0], PHQ9[1]]);
export const FORMS = Object.freeze({
  phq4: { title: 'Quick check (4 questions)', items: PHQ4, max: 12 },
  phq9: { title: 'Mood (9 questions)', items: PHQ9, max: 27 },
  gad7: { title: 'Worry (7 questions)', items: GAD7, max: 21 },
});
export const SAFETY_ITEM = { form: 'phq9', index: 8 };

/** Any answer above 0 on PHQ-9 item 9 (thoughts of self-harm): stop and show support first. */
export const needsSupport = (form, answers = []) => form === 'phq9' && (answers[SAFETY_ITEM.index] ?? 0) > 0;

const sum = a => a.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
/** Score one form. answers: 0–3 per item. Returns { score, band, complete, flag, sub }. Bands are the published ones. */
export function score(form, answers = []) {
  const f = FORMS[form]; if (!f) return null;
  const complete = answers.length === f.items.length && answers.every(v => [0, 1, 2, 3].includes(v)), s = sum(answers);
  if (form === 'phq4') {
    const anx = sum(answers.slice(0, 2)), dep = sum(answers.slice(2, 4));
    return { score: s, complete, band: s >= 9 ? 'severe' : s >= 6 ? 'moderate' : s >= 3 ? 'mild' : 'none', sub: { worry: anx, mood: dep }, flag: anx >= 3 || dep >= 3 };
  }
  const cuts = form === 'phq9' ? [[20, 'severe'], [15, 'moderately severe'], [10, 'moderate'], [5, 'mild']] : [[15, 'severe'], [10, 'moderate'], [5, 'mild']];
  const band = (cuts.find(([c]) => s >= c) || [0, 'none'])[1];
  return { score: s, complete, band, flag: s >= 10 };
}
/** A saved result whose self-harm item was above 0 (21 Dec 2026, QK 4.7 brief Batch 1). */
export const entryNeedsSupport = e => !!e && needsSupport(e.form, e.answers || []);
/** Support-first words: both the urgent and the non-urgent route, without judging which one applies (one answer, or a
 *  total, cannot tell urgency: adult primary-care pathway, PMC9489622). Used in place of any routine reassurance. */
export const SUPPORT_LINE = 'Thank you for answering. You said you have had thoughts of being better off dead or of hurting yourself. Please talk to someone: if you might act on these thoughts, open Help now and call; if you are safe right now, talk to someone you trust, your doctor or a counsellor today.';
/** What the result means, in plain words that never name a condition. answers: when given and the self-harm item is
 *  above 0, the support words replace every routine line (no "little low mood" next to a support prompt). */
export function meaning(form, r, answers) {
  if (!r) return '';
  if (answers && needsSupport(form, answers)) return SUPPORT_LINE;
  if (form === 'phq4') return r.flag ? 'Your answers suggest it is worth taking the longer mood or worry check, and talking to a doctor or counsellor.' : 'Your answers are in the low range this week.';
  const what = form === 'phq9' ? 'low mood' : 'worry';
  if (r.flag) return `Your answers show a lot of ${what} over the last 2 weeks. Please talk to a doctor or counsellor about it: that is what they are there for.`;
  if (r.band === 'mild') return `Your answers show some ${what}. Keep an eye on it; the plan below can help, and talk to someone if it stays or grows.`;
  return `Your answers show little ${what} over the last 2 weeks.`;
}
export const BAND_WORDS = Object.freeze({ none: 'Low range', mild: 'Mild range', moderate: 'Moderate range', 'moderately severe': 'Moderately high range', severe: 'High range' });
/** The words on a saved result's tile: the published band, except that a self-harm answer above 0 says so instead of
 *  a reassuring "Low range" (the score itself is unchanged). */
export const tileState = e => entryNeedsSupport(e) ? 'Support offered: see Help now' : BAND_WORDS[e?.band] || '';

/** Save a result. log: S.brainCheck.mood. Keeps the item answers only for the person's own record on this phone. */
export function addMood(log = [], form, answers, at = Date.now()) {
  const r = score(form, answers); if (!r?.complete) throw new Error('Answer every question first.');
  return [...log, { at, form, answers: [...answers], score: r.score, band: r.band, flag: r.flag }].slice(-200);
}
/** A weekly quick check is due when there is none in the last 7 days. */
export const moodDue = (log = [], now = Date.now()) => !log.some(e => now - e.at < 7 * 864e5);

/* ---------- Brain speed ---------- */
export const WARMUP = 3; // [J] practice effects lift the first runs (MTB studies); only later runs are compared
/** A random sequence of n digits 1–9 with no digit twice in a row. rnd: () => [0,1). */
export function sequence(n, rnd = Math.random) {
  const out = []; while (out.length < n) { let d = 1 + Math.floor(rnd() * 9); if (d === out[out.length - 1]) d = (d % 9) + 1; out.push(d); } return out;
}
/** Span rule: start at 3; each right answer adds 1, two wrong at the same length ends. Returns { next, done, span }. */
export function spanStep(state = { len: 3, misses: 0, best: 0 }, correct) {
  if (correct) return { len: state.len + 1, misses: 0, best: Math.max(state.best, state.len), done: state.len + 1 > 12 };
  const misses = state.misses + 1; return { len: state.len, misses, best: state.best, done: misses >= 2 };
}
export const SYMBOLS = Object.freeze(['◆', '●', '▲', '■', '✚', '★', '◐', '⬟', '✦']); // our own set, digits 1–9
/** A symbol-match trial: show a symbol, the answer is its digit from the key. */
export function symbolTrial(rnd = Math.random) { const d = 1 + Math.floor(rnd() * 9); return { symbol: SYMBOLS[d - 1], digit: d }; }
/** Symbol-match result: correct answers in 60 s, minus nothing; wrong answers counted apart. */
export const symbolScore = (answers = []) => ({ correct: answers.filter(a => a.ok).length, wrong: answers.filter(a => !a.ok).length });

/* 26 Dec 2026 (Mind and Twin brief, item 3). The 60 seconds are read from the clock on every tap, not counted in timer
 * callbacks: a phone delays those when it is busy, and a tap at 92 s used to earn credit. SYMBOL_V is the version stored
 * with a run; runs timed the old way (no version) are kept and count as practice, but are not compared with new ones. */
export const SYMBOL_MS = 60000, SYMBOL_V = 2;
/** Start a run. t: a clock that only moves forward (performance.now()). */
export const symbolRun = (t, rnd = Math.random) => ({ endAt: t + SYMBOL_MS, answers: [], trial: symbolTrial(rnd) });
/** One tap. Returns false, and counts nothing, once the 60 seconds are up. */
export function symbolTap(run, digit, t, rnd = Math.random) {
  if (!(t < run.endAt)) return false;
  run.answers.push({ ok: digit === run.trial.digit }); run.trial = symbolTrial(rnd); return true;
}
export const symbolLeft = (run, t) => Math.max(0, Math.ceil((run.endAt - t) / 1000));
/** The finished run, or null when nothing was tapped: that is an unfinished run, not a score of 0. */
export function symbolResult(run) { const s = symbolScore(run.answers), attempted = run.answers.length; return attempted ? { symbol: s.correct, wrong: s.wrong, attempted, v: SYMBOL_V } : null; }
/** Sequence Memory: true or false for typed digits, null for an empty box (not an answer, so never a miss). */
export function spanAnswer(text, seq) { const v = String(text ?? '').replace(/\D/g, ''); return v ? v === seq.join('') : null; }

/** A saved run that is a real result for this task. An old Symbol Match run with no right and no wrong was never played. */
export const realRun = (r, key) => Number.isFinite(r?.[key]) && !r.interrupted && !(key === 'symbol' && r.symbol === 0 && r.wrong === 0);
/** Trend of one task against the person's own runs after warm-up: { status: 'warmup'|'building'|'same'|'up'|'down', base, last }.
 *  Practice is counted in runs; comparing is done in days (the latest run of each local day), same version only. */
export function speedTrend(runs = [], key) {
  const all = runs.filter(r => realRun(r, key)), v = all.at(-1)?.v, mine = all.filter(r => r.v === v), skip = Math.max(0, WARMUP - (all.length - mine.length));
  const last = mine.at(-1)?.[key] ?? null;
  if (mine.length <= skip) return { status: 'warmup', left: skip + 1 - mine.length, last };
  const days = new Map(); mine.slice(skip).forEach((r, i) => days.set(Number.isFinite(r.at) ? r.day || localDay(r.at) : `run${i}`, r[key]));
  const after = [...days.values()]; if (after.length < 2) return { status: 'building', last, base: after[0] };
  const m = Math.min(3, after.length - 1), base = after.slice(0, m).reduce((s, x) => s + x, 0) / m;
  // [J] within 10% of the person's own base: about the same. A base of 0 has no percentage: anything above it is up.
  const rel = base ? (last - base) / base : last > 0 ? 1 : 0;
  return { status: Math.abs(rel) <= 0.1 ? 'same' : rel > 0 ? 'up' : 'down', base: Math.round(base * 10) / 10, last };
}

/* ---------- Honest about scans ---------- */
export const NO_SCAN = 'A phone cannot scan your brain: no MRI, no EEG, no brain waves. The camera and sensors do not measure brain structure or activity. What you can track here are things clinics look at for brain health: how quick your thinking is over months, mood, sleep, activity, blood pressure, hearing and how connected you feel.';
export const ASK_CLINIC = Object.freeze([
  'A memory or thinking assessment with a doctor, if you or your family notice changes.',
  'A brain scan only if a doctor advises it for a reason.',
  'A hearing test: hearing loss is one of the risks for memory problems later in life that can be changed.',
  'Blood pressure checks: high blood pressure in mid-life is another one.',
]);

/* ---------- The brain plan (js/longevity-plan.js) ---------- */
import { localDay } from './local-day.js';
import { sleepNeed } from './health.js'; // the one sleep-by-age table (CDC 2024, sources.csv 14)
export const SRC = Object.freeze({
  northey: 'Northey 2018, meta-analysis: exercise improved thinking in adults over 50, best with aerobic plus strength, 45–60 minutes a session (Br J Sports Med 52:154, doi:10.1136/bjsports-2016-096587)',
  lancet: 'Livingston 2024, Lancet Commission: 14 changeable risks for dementia, including hearing loss, high blood pressure, inactivity, social isolation, depression and high LDL cholesterol (doi:10.1016/S0140-6736(24)01296-0)',
  sleep: 'Watson 2015, American Academy of Sleep Medicine and Sleep Research Society consensus: 7 hours or more (doi:10.5665/sleep.4716)',
  breath: 'Zaccaro 2018, systematic review: slow breathing lowered stress and raised calm (Front Hum Neurosci 12:353, doi:10.3389/fnhum.2018.00353)',
  behav: 'Ekers 2014, meta-analysis: planning small enjoyable and meaningful activities helped low mood (PLoS One 9:e100100, doi:10.1371/journal.pone.0100100)',
  social: 'Holt-Lunstad 2010, meta-analysis: stronger social ties went with longer life (PLoS Med 7:e1000316, doi:10.1371/journal.pmed.1000316)',
  learn: 'Park 2014, trial: learning a demanding new skill (photography, quilting) for 3 months improved memory in older adults (Psychol Sci 25:103, doi:10.1177/0956797613499592)',
  // 25 Dec 2026 (twin brief 10): guidance for under-18s is never justified with a trial in older adults.
  sleepAge: 'CDC, recommended sleep duration by age (2024): 6 to 12 years 9 to 12 hours, 13 to 17 years 8 to 10 hours (cdc.gov/sleep)',
  // The same WHO 2020 guideline the Heart plan cites (js/heartplan.js). It is not in the twin brief's source list, so
  // its use on this card is on the clinician list. [J] for the wording.
  whoYoung: 'WHO 2020 physical activity guidelines: ages 5 to 17, an average of 60 minutes a day of moderate to vigorous activity (Bull 2020, doi:10.1136/bjsports-2020-102955)',
  // A plan card needs a source to be shown (js/longevity-plan.js ok). The hold card's words are the gate's own.
  screen: 'American College of Sports Medicine guidance on preparticipation screening: symptoms and medical clearance before exercise (pmc.ncbi.nlm.nih.gov/articles/PMC6411298; sources.csv 42)',
  holdRule: 'Our own rule: while a rest day, an ill day, a pause or a safety hold is on, the app suggests no exercise.',
  nice: 'NICE NG222, depression in adults: talking therapies and guided self-help are first steps; see a GP if low mood lasts 2 weeks or more (nice.org.uk)',
});
const bc = (id, title, body, level, src, why) => ({ id, title, body, level, sources: [].concat(src).map(text => ({ text })), why: [].concat(why || []) });
/**
 * The brain plan. last: { phq4?, phq9?, gad7? } latest results ({ band, flag }); speed: { symbol, span } speedTrend
 * statuses; opts: { minor, faith } (faith: the person turned on faith features). Returns { care, food, habits, moves, doctor }.
 */
export function brainPlan(last = {}, speed = {}, { minor = false, faith = false, age = null, gate = null } = {}) {
  // 25 Dec 2026 (twin brief 10). age: the profile age (sleep band). gate: today's js/activity-gate.js activityGate()
  // result. While it says no exercise, the exercise card is replaced by the gate's own words for every age: this file
  // asks the one gate and writes no rule of its own. Called without a gate, it shows no exercise card at all.
  const young = minor || (+age > 0 && +age < 18), need = sleepNeed(age, { minor: young }), held = !gate || gate.exercise !== true; // no gate answer is not permission: the exercise card needs a gate that says yes
  const harm = entryNeedsSupport(last.phq9);
  const low = harm || [last.phq4, last.phq9, last.gad7].some(r => r?.flag), some = [last.phq4, last.phq9, last.gad7].some(r => r && r.band !== 'none');
  const care = [], food = [], habits = [], moves = [], doctor = [];
  if (low || some) care.push(bc('talk', 'Talk to someone', 'Tell someone you trust how you have been. A doctor, counsellor or psychologist can help, and talking therapies work for many people.', 'strong', SRC.nice, harm ? 'You answered that you have had thoughts of hurting yourself.' : low ? 'Your answers showed a lot of low mood or worry.' : 'Your answers showed some low mood or worry.'));
  if (low || some) care.push(bc('activities', 'Plan one good thing a day', 'Each day, plan one small thing you enjoy or that matters to you, and do it even if you do not feel like it.', 'strong', SRC.behav, 'Doing comes before feeling better, not after.'));
  care.push(bc('learnNew', 'Learn something new and hard', 'A language, an instrument, Quran memorisation, a craft: something that stretches you, a few hours a week.', 'limited', SRC.learn, 'New, demanding skills kept memory sharper in a 3-month trial.'));
  food.push(bc('heartFood', 'What is good for your heart is good for your brain', 'Vegetables, beans and daal, fish, nuts, olive oil; less salt, sugar and processed meat. The Heart plan has the details.', 'guidance', SRC.lancet, 'High blood pressure and high LDL cholesterol are changeable risks for later memory problems.'));
  habits.push(bc('sleepB', `Sleep ${need.text}`, need.teen ? 'At your age the advice is more sleep than for adults. Same bedtime and wake time; no phone in bed.' : 'Same bedtime and wake time; no phone in bed.', 'guidance', need.teen ? SRC.sleepAge : SRC.sleep, 'Sleep affects mood and how quick your thinking is the next day.')); // 26 Dec 2026: no cause is drawn from a brain-speed run
  habits.push(bc('hearing', 'Protect your hearing', 'Keep headphones under about 60% volume, wear ear protection in loud places, and have a hearing test if conversations get hard to follow.', 'moderate', SRC.lancet, 'Hearing loss is one of the largest changeable risks for later memory problems.'));
  habits.push(bc('people', 'Time with people', 'Regular time with family and friends, a class, a mosque or a team.', 'moderate', [SRC.social, SRC.lancet], 'Social contact protects mood and long-term brain health.'));
  if (held) { if (gate?.text) moves.push(bc('activityHold', 'Activity is on hold', gate.text, 'guidance', gate.reason === 'doctor' ? SRC.screen : SRC.holdRule, 'The app suggests no exercise while this is open.')); }
  else if (young) moves.push(bc('exerciseB', 'An hour of activity a day', 'Sport, play or brisk walking every day.', 'guidance', SRC.whoYoung, 'This is general health guidance for ages 5 to 17. The app does not measure what it does for your thinking.'));
  else moves.push(bc('exerciseB', 'Exercise most days: cardio and strength', '45 to 60 minutes, mixing brisk cardio and strength, most days of the week.', 'strong', SRC.northey, 'Exercise improved thinking speed and memory in trials.'));
  moves.push(bc('breathB', faith ? 'Slow breathing or dhikr, 5 minutes' : 'Slow breathing, 5 minutes', 'Breathe in for 4 seconds and out for 6. The Peace page has a timer.', 'moderate', SRC.breath, 'Slow breathing lowers how stressed people feel.'));
  doctor.push('Any thoughts of harming yourself: open Help now in Mind, or call your emergency number (998 in the UAE, 1122 in Pakistan).');
  if (harm) doctor.push('You answered that you have had thoughts of hurting yourself: please talk to a doctor or counsellor soon, and use Help now if you might act on them.');
  else if (low) doctor.push('Your answers show a lot of low mood or worry: please see a doctor or counsellor in the next couple of weeks.');
  doctor.push('Low mood or worry most days for 2 weeks or more, or it stops you working, studying or looking after yourself.');
  doctor.push('You or your family notice changes in memory, getting lost or confused, or speech: see a doctor.');
  return { care, food, habits, moves, doctor };
}
