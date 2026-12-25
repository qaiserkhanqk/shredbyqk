// Cycle care (23 Dec 2026 audit, fixes-mind-cycle.md §3): what the app says and offers on a hard cycle day.
//
// Before this file, cravings, irritability and hard period days were collected in three places (the Cycle log, the
// mood check-in's extra chips and the energy card) and read by nothing. This module reads what she logged TODAY and
// gives one short, kind response: what to ease in training (an offer, never a change), what helps, and when a
// pattern is worth a doctor's check. It also gives the nutrition screens one small data hook.
//
// It adapts to what she reports, not to the calendar. Cycle-phase training has weak evidence: a meta-analysis of 78
// studies found at most a trivial effect and advised an individual approach (McNulty 2020, PMID 32661839), and an
// umbrella review called phase-based training premature (Colenso-Semple 2023, PMID 37033884). So nothing here reads a
// phase, and no plan or diet is set from one.
//
// Privacy: pure functions. The Cycle log stays in its encrypted store (js/cycle/store.js). The caller (js/cycle/ui.js
// careToday) passes in only today's entry; nothing here writes to S, and the snapshot for nutrition lives in memory
// only (never stored, never synced). Wording never names a condition as hers and never says "you have".
//
// Rules and their review status: docs/clinical-review/cycle.md. Tests: tests/cycle-care.test.mjs.

/* ---------- Review register (the pattern of js/bloods-rules.js) ----------
 * A rule that tells her to take or change something waits for a named reviewer. Empty by default; QK fills an entry
 * after a real review. Nothing in this file ever fills `by`. */
export const REVIEWED = Object.freeze({ /* 'cycle.care.pain-relief': { by: '', reg: '', on: '' } */ });
export const RULE_REVIEW = Object.freeze({
  'cycle.care.pain-relief': { needs: 'a doctor or pharmacist', text: 'Names a medicine class (ibuprofen-type pain relief) for period pain.', source: 'Cochrane review, Marjoribanks 2015, PMID 26224322' },
});
export const ruleApproved = id => !RULE_REVIEW[id] || !!(REVIEWED[id] && String(REVIEWED[id].by || '').trim());

/** Where each line comes from. basis: 'cited' (with a PMID or guideline) or 'J' (our judgement, for review). */
export const SOURCES = Object.freeze({
  heat: { basis: 'cited', ref: 'Jo 2018, systematic review of heat for period pain, PMID 30389956 (few, small trials)' },
  movement: { basis: 'cited', ref: 'Cochrane review, Armour 2019, PMID 31538328 (exercise may reduce period pain; low-quality trials)' },
  painRelief: { basis: 'cited', ref: 'Cochrane review, Marjoribanks 2015, PMID 26224322' },
  sleep: { basis: 'J', ref: 'Sleep is more disturbed late in the cycle and during a period (Baker 2022, PMID 35659080). Swapping a session for sleep is our judgement.' },
  appetite: { basis: 'cited', ref: 'Tucker 2025, PMID 39008822 (energy intake is somewhat higher before a period; methods vary)' },
  meal: { basis: 'J', ref: 'A regular meal and a normal portion of the craved food: our judgement, no trial.' },
  breathing: { basis: 'cited', ref: 'Laborde 2022, PMID 35623448 (slow breathing and heart-rate variability); Fincham 2023, PMID 36624160 (self-reported stress)' },
  bloodCount: { basis: 'cited', ref: 'NICE NG88: a full blood count for heavy menstrual bleeding' },
  heavyRest: { basis: 'J', ref: 'Rest on a heavy day: our judgement.' },
  endo: { basis: 'J', ref: 'Pacing with diagnosed endometriosis: our judgement; her own doctor\'s plan comes first (NICE NG73 for when to seek a review).' },
  phase: { basis: 'cited', ref: 'McNulty 2020, PMID 32661839; Colenso-Semple 2023, PMID 37033884' },
  fuel: { basis: 'cited', ref: 'ACOG Committee Opinion 651, PMID 26595586 (no period for 90 days needs a check); IOC consensus 2023, PMID 37752011 (low energy availability and periods)' },
});
export const WHY = 'This follows what you logged today, not the calendar. Training plans built on cycle phases have weak evidence, so the app does not use them.';

const NOTABLE_MOOD = ['low', 'anxious', 'irritable'];
const WORDS = { heavy: 'heavy bleeding', pain: 'pain', lowEnergy: 'low energy', lowMood: 'a low or irritable mood', cravings: 'strong cravings' };
const list = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/**
 * What kind of day she logged. Every input is her own tap; nothing is inferred from dates or sensors.
 * day: today's Cycle log entry ({ flow, flowImpact, pain, painImpact, energy, mood, cravings, appetite }) or {}.
 * extras: the mood check-in's chips ({ cramps, irritability, cravings }, each 0–3) or {}.
 * mood: today's mood face 1–5, or null.  energy: the mood check-in's energy 1–3, or null.
 * @returns string[] of 'heavy' | 'pain' | 'lowEnergy' | 'lowMood' | 'cravings'
 */
export function kindsOf({ day = {}, extras = {}, mood = null, energy = null } = {}) {
  const d = day || {}, x = extras || {}, out = [];
  if (d.flow === 'heavy' || d.flow === 'very_heavy') out.push('heavy');
  if (d.pain === 'moderate' || d.pain === 'severe' || d.painImpact === 'yes' || +x.cramps >= 2) out.push('pain');
  if (d.energy === 'low' || energy === 1) out.push('lowEnergy');
  if (NOTABLE_MOOD.includes(d.mood) || (Number.isFinite(mood) && mood <= 2) || +x.irritability >= 2) out.push('lowMood');
  if (d.cravings === 'strong' || d.appetite === 'more' || +x.cravings >= 2) out.push('cravings');
  return out;
}

/**
 * The response for today, or null on an ordinary day.
 * flags: Set of declared conditions (js/health-profile.js healthFlagsOf). situation: the Cycle log's situation map.
 * @returns null | { kinds, title, line, helps: [{ id, text, basis }], ease: { offer, rest }, doctorNow, why }
 *   ease.offer  a lighter session may be OFFERED (her tap decides; the existing lighter-day mechanism applies it)
 *   ease.rest   resting today is offered as well (severe pain, pain that stopped her, or heavy bleeding in the way)
 *   doctorNow   a line for today when what she logged is severe; pattern checks live in js/cycle/doctorchecks.js
 */
export function hardDay({ day = {}, extras = {}, mood = null, energy = null, flags = new Set(), situation = {} } = {}) {
  const d = day || {}, kinds = kindsOf({ day: d, extras, mood, energy });
  if (!kinds.length) return null;
  const has = k => kinds.includes(k), f = flags instanceof Set ? flags : new Set(flags || []);
  const paused = !!(situation?.pregnant || situation?.postpartum); // pregnancy and after a birth have their own training rules
  const severe = d.pain === 'severe' || d.painImpact === 'yes' || +extras?.cramps >= 3;
  const heavyInWay = has('heavy') && (d.flowImpact === 'yes' || d.flow === 'very_heavy');
  const helps = [], add = (id, text) => helps.push({ id, text, basis: SOURCES[id].basis });
  if (has('pain')) {
    add('heat', 'Heat on your lower tummy: a heat pad or a warm bath.');
    add('movement', 'Gentle movement if you feel up to it. A walk counts.');
    if (ruleApproved('cycle.care.pain-relief')) add('painRelief', 'Simple pain relief such as ibuprofen works well for period pain for most people who can take it. Check the pack or ask a pharmacist.');
    else helps.push({ id: 'pharmacist', text: 'A pharmacist can tell you which pain relief is safe for you.', basis: 'J' });
    if (f.has('endometriosis')) add('endo', 'You told us about endometriosis. Pace today your way. Your doctor\'s plan comes first.');
  }
  if (has('heavy')) add('heavyRest', 'Rest counts today.');
  if (has('lowEnergy')) add('sleep', 'Sleep helps most. An early night is a fair swap for a session.');
  if (has('cravings')) {
    add('appetite', 'Appetite often rises before a period. Eating a bit more this week is normal.');
    add('meal', 'A proper meal with protein and carbohydrate helps. Have a normal portion of what you fancy.');
  }
  if (has('lowMood')) add('breathing', 'Slow breathing, a short walk or tomorrow\'s list are in Mind, if you want them.');
  const trainingKinds = has('pain') || has('heavy') || has('lowEnergy');
  return {
    kinds, title: 'A harder day',
    line: `You logged ${list(kinds.map(k => WORDS[k]))} today. Pick what fits.`,
    helps,
    ease: { offer: trainingKinds && !paused, rest: (severe || heavyInWay) && !paused },
    doctorNow: severe || heavyInWay ? 'If this is new, very bad, or not like your usual, check with a doctor before you train. Get medical help now if you soak through a pad or tampon every hour, feel faint, or have severe pain that doesn\'t ease.' : null,
    why: WHY,
  };
}

/* ---------- Heavy bleeding with tiredness → ask about a blood count ---------- */
export const BLOOD_PROMPT = Object.freeze({ days: 35, heavyDays: 2, lowEnergyDays: 3 }); // [J]: NICE NG88 gives the principle (a blood count for heavy bleeding), not these counts
export const BLOOD_PROMPT_TEXT = 'Heavy bleeding with tiredness is worth a blood count and a ferritin test. Ask a doctor about both.';
/** days: { 'YYYY-MM-DD': entry } from the Cycle log. True when the last 5 weeks hold heavy days and low-energy days. */
export function bloodTestPrompt(days = {}, today) {
  const from = new Date(Date.parse(today + 'T12:00:00Z') - BLOOD_PROMPT.days * 864e5).toISOString().slice(0, 10);
  const xs = Object.entries(days || {}).filter(([k]) => k > from && k <= today).map(([, v]) => v || {});
  const heavy = xs.filter(v => v.flow === 'heavy' || v.flow === 'very_heavy').length, low = xs.filter(v => v.energy === 'low').length;
  return heavy >= BLOOD_PROMPT.heavyDays && low >= BLOOD_PROMPT.lowEnergyDays ? { text: BLOOD_PROMPT_TEXT, heavy, low } : null;
}

/* ---------- Missed periods with a calorie deficit or hard training ---------- */
// 25 Dec 2026 (Twin brief 08): noPeriodDays reaches this file only after she has answered in Cycle that she had no
// period in that time AND given the named permission to use it for her calorie target (js/cycle/ui.js careToday).
export const FUEL = Object.freeze({ noPeriodDays: 90 }); // ACOG CO 651 (PMID 26595586); the same 90 days js/cycle/doctorchecks.js uses
export const FUEL_TEXT = 'You said no period has come for 3 months, and you are training hard or eating under your needs. Please talk to a doctor. Until then, eating at your everyday level is the safer choice.';
/**
 * @param o { noPeriodDays (from the Cycle log's own doctor check, which already leaves out pregnancy, after a birth,
 *            hormonal contraception and perimenopause), deficit: boolean, loadHigh: boolean, energyLow: boolean }
 * @returns null | { id, text, endDeficit: true, why: string[] }   No cause is named. Safer by default: it only ever
 *          asks for MORE food and a doctor's check, so it applies without waiting for review (listed in cycle.md).
 */
export function fuelCheck({ noPeriodDays = null, deficit = false, loadHigh = false, energyLow = false } = {}) {
  if (!(noPeriodDays >= FUEL.noPeriodDays) || !(deficit || loadHigh || energyLow)) return null;
  return { id: 'cycle.care.fuel', text: FUEL_TEXT, endDeficit: !!deficit, why: [deficit ? 'your calorie target is below your everyday level' : null, loadHigh ? 'you train on most days' : null, energyLow ? 'the food logged looks low for your training' : null].filter(Boolean) };
}

/* ---------- One offer a day (the energy card and the daily brain's cramps offer were two engines) ----------
 * Owner: when Cycle tracking and energy days are on, Training's card owns the offer (it has her fuller log) and the
 * brain's cramps card on Home stands down. Otherwise the brain's card is the only one. An answer to either closes
 * both for the day. DONE_KEY is a date in its own localStorage key, like the lighter-day key: no cycle data in S. */
export const DONE_KEY = 'shred_cycle_offer_done';
export const BRAIN_OFFER_ID = 'cycle.period-cramps';
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export function markOfferDone(todayKey) { try { store()?.setItem(DONE_KEY, todayKey); } catch { /* blocked storage: the cards simply both stay */ } }
export function offerDoneToday(todayKey) { try { return store()?.getItem(DONE_KEY) === todayKey; } catch { return false; } }
/**
 * @param o { energyOffer: boolean (Training's card would offer today), energyDone: boolean (she answered it today),
 *            brainAnswered: boolean (she answered the brain's cramps card today) }
 * @returns { training: boolean, brain: boolean } which surface may show an offer
 */
export function oneOffer({ energyOffer = false, energyDone = false, brainAnswered = false } = {}) {
  if (energyDone || brainAnswered) return { training: false, brain: false };
  return energyOffer ? { training: true, brain: false } : { training: false, brain: true };
}

/* ---------- The card Training shows (one card: the energy card and the hard-day response together) ---------- */
/**
 * @param o { energy: js/cycle/energy.js energyToday() result or null, hard: hardDay() result or null,
 *            blood: bloodTestPrompt() or null, fuel: fuelCheck() or null, doctorChecks: number (pattern checks open on
 *            the Cycle screen), brainAnswered: boolean }
 * @returns null | { title, text, helps, offer, rest, ask, doctor: string[], why, fuel }
 */
export function careCard({ energy = null, hard = null, blood = null, fuel = null, doctorChecks = 0, brainAnswered = false } = {}) {
  const doctor = [];
  if (fuel) doctor.push(fuel.text);
  if (hard?.doctorNow) doctor.push(hard.doctorNow);
  if (blood) doctor.push(blood.text);
  if (doctorChecks > 0) doctor.push('Your Cycle log has something worth a doctor\'s check. Open Cycle to see it.');
  const ask = energy?.kind === 'ask' && !hard;
  const offer = !brainAnswered && !!(energy?.offer || hard?.ease.offer);
  if (!energy && !hard && !doctor.length) return null;
  if (!hard && !energy && doctor.length) return { title: 'Worth a check', text: doctor[0], helps: [], offer: false, rest: false, ask: false, doctor: doctor.slice(1), why: null, fuel: !!fuel };
  return {
    title: hard ? hard.title : energy.title,
    text: hard ? hard.line : energy.text,
    helps: hard?.helps || [],
    offer, rest: offer && !!(energy?.rest || hard?.ease.rest), ask,
    doctor, why: hard ? hard.why : energy?.kind === 'pattern' ? WHY : null, fuel: !!fuel,
  };
}

/* ---------- The hook for nutrition (memory only) ----------
 * js/app.js sets this after reading today's Cycle entry; the Food screens may read it. It is never stored or synced.
 * Without Cycle tracking, the mood check-in's own cravings chip still feeds it (foodHook reads S.moodLog). */
let snap = null;
const fuelPaused = S => S?.profile?.fuelPause?.v === 1; // the same record as js/nutrition-targets.js fuelPaused (this file stays import-free)
export function setSnapshot(x) { snap = x && typeof x === 'object' ? { day: x.day || null, kinds: [...(x.kinds || [])], fuel: x.fuel || null, blood: !!x.blood } : null; }
export const clearSnapshot = () => { snap = null; };
/** The fuel signal alone is withdrawn (her permission or answer changed); the rest of today's snapshot stays. */
export const clearFuel = () => { if (snap) snap = { ...snap, fuel: null }; };
const pad = n => String(n).padStart(2, '0');
const localDay = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/**
 * For food suggestions and the calorie check-in. Sync and pure apart from reading the in-memory snapshot.
 * @returns { cravings: boolean, hardDay: boolean, kinds: string[], noRedFlag: boolean, line: string|null,
 *            holdDeficit: boolean, holdReason: string|null, askBloodCount: boolean }
 *   noRedFlag    do not mark today "over target" (appetite runs higher before a period: Tucker 2025, PMID 39008822)
 *   holdDeficit  no period for 3 months while in a deficit or hard training: do not cut calories further, and offer
 *                the everyday (maintenance) level. Nutrition decides how; this is only the signal.
 *   askBloodCount heavy bleeding with tiredness: suggest a blood count and ferritin with a doctor. Never an iron dose.
 */
export function foodHook(S, now = Date.now()) {
  const today = localDay(now), fromSnap = snap && snap.day === today ? snap : null;
  const x = (S?.moodLog || []).find(e => e.day === today)?.x || {};
  const kinds = new Set(fromSnap?.kinds || []);
  if (+x.cravings >= 2) kinds.add('cravings');
  if (+x.cramps >= 2) kinds.add('pain');
  const cravings = kinds.has('cravings');
  return {
    cravings, hardDay: kinds.size > 0, kinds: [...kinds], noRedFlag: cravings,
    line: cravings ? 'Appetite often rises before a period. Eating a bit more this week is normal.' : null,
    // Before today's Cycle read has finished (a cold start), the pause she authorised and the app recorded stands
    // (js/nutrition-targets.js fuelPaused): the first number shown is the settled one, with no wait and no swap.
    holdDeficit: fromSnap ? !!fromSnap.fuel : fuelPaused(S), holdReason: (fromSnap ? !!fromSnap.fuel : fuelPaused(S)) ? FUEL_TEXT : null, askBloodCount: !!fromSnap?.blood,
  };
}

/** One line under the mood check-in's extra chips (js/moodui.js), for anyone: what she just tapped gets an answer.
 *  female: only then is a period mentioned. Returns a string or null. */
export function checkinLine(extras = {}, { female = false, paused = false } = {}) {
  const x = extras || {};
  if (+x.cravings >= 2) return female && !paused ? 'Appetite often rises before a period. Eating a bit more this week is normal. A proper meal helps, with a normal portion of what you fancy.' : 'Strong cravings today. A proper meal with protein and carbohydrate helps. Have a normal portion of what you fancy.';
  if (+x.irritability >= 2) return 'A short fuse today. Slow breathing or a short walk are in Mind, if you want them.';
  if (+x.cramps >= 2) return 'Cramps today. Heat on your lower tummy and gentle movement help some people. Training has an easier option for today.';
  return null;
}
