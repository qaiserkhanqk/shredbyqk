import { SPIKE } from './loadone.js';
// Daily brain, step 2: the rule table. Data, not code: QK can tune every threshold here, and each rule is written up
// in docs/brain-rules.md ("[J] needs QK sign-off"). js/brain-today.js runs the table.
// Fixed priority (a lower tier always wins a conflict over the same setting):
//   1 safety (illness, doctor flags, urgent bloods, pregnancy, low energy availability, extreme heat)
//   1.5 rehab (its restrictions override everything except safety)
//   2 recovery (HRV, sleep, soreness, load, mood and stress, illness return, travel, Ramadan, heat)
//   3 bloods   4 cycle (natural cycles only)   5 weekly trend (progress, deload, protein)
//   6 low priority: skin, hair, habits, Mind suggestions, DNA. Cards only: they never change the plan.
// Conditions: { s, f?, op?, v? } reads signal s (field f, default 'value'); { all }, { any }, { not }, { ctx }.
// A bare { s } means "the signal exists". Missing signals never match, so no data → no action.

export const TIER = Object.freeze({ safety: 1, rehab: 1.5, recovery: 2, bloods: 3, cycle: 4, trend: 5, low: 6 });
export const CAP = Object.freeze({ changesPerDay: 2, cardsPerDay: 3, noFlipDays: 3 });
// Setting values, worst-to-best; lower = easier. Used for "never raise" and "no flip-flopping".
export const RANK = Object.freeze({ intensity: { rest: -2, lighter: -1, harder: 1 }, volume: { less: -1, more: 1 }, session: { 'rest-day': -2, 'no-hiit': -1, 'indoor-or-early': -1, 'earlier-shorter': -1, 'after-iftar': 0 } });
// Cycle evidence levels strong enough to use (the cycle branch's names; numbers 2+ also accepted) [J].
export const CYCLE_EVIDENCE_OK = Object.freeze(['observed', 'logged', 'confirmed', 'personal', 'high', 'moderate']);

/** What each setting value means for the person (the card) and for the plan (js/personal.js combine shape). */
export const SETTINGS = Object.freeze({
  intensity: { rest: { text: 'Rest today: no weights', load: 0.9, setDelta: -1 }, lighter: { text: 'Lighter session: 5% less weight', load: 0.95 }, harder: { text: 'Push a little harder' } },
  volume: { less: { text: 'One set fewer on the extras', setDelta: -1 }, more: { text: 'One extra set on the extras', setDelta: 1 } },
  session: {
    'rest-day': { text: 'Rest day: no workout today', load: 0.9, setDelta: -1 },
    'no-hiit': { text: 'No hard intervals today: keep cardio easy' },
    'indoor-or-early': { text: 'Train indoors, or early before the heat', load: 0.95 },
    'earlier-shorter': { text: 'Go earlier and keep intervals shorter' },
    'after-iftar': { text: 'Train after iftar, or in the hour before it' },
  },
  food: {
    iron: { text: 'Iron-rich food today: meat, lentils or spinach, with some vitamin C' },
    'eat-enough': { text: 'Eat enough today: add a snack around training' },
    protein: { text: 'A protein-rich snack after training' },
    'vitamin-d': { text: 'Vitamin D foods: eggs and oily fish, plus some daylight' },
    b12: { text: 'B12 foods: eggs, dairy, meat or fish' },
    'suhoor-iftar': { text: 'Split water and protein between suhoor and iftar' },
    portion: { text: 'Keep portions to your target today' },
    'less-sweet': { text: 'Swap one sweet drink or white-flour item today' }, // js/beauty/focus.js 'gl', the same words
  },
  recovery: { 'sleep-early': { text: 'Aim for bed 30 minutes earlier tonight' }, fluids: { text: 'Drink before, during and after: pale-yellow urine is the aim' } },
});

const lowBlood = id => ({ all: [{ s: `blood.${id}`, op: 'in', v: ['out', 'borderline'] }, { s: `blood.${id}`, f: 'dir', op: '==', v: 'low' }, { s: `blood.${id}`, f: 'stale', op: '!=', v: true }] });
const C = (text, kind = 'tip', extra = {}) => ({ kind, text, ...extra });
// Not fasting today: no Ramadan signal, or Ramadan mode on but not fasting today. Clock-time caffeine advice needs this.
const NOT_FASTING = { not: { s: 'ramadan', f: 'fasting', op: '==', v: true } };

export const RULES = Object.freeze([
  /* ---- 1 Safety ---- */
  { id: 'safety.illness', tier: 1, area: 'recovery', ill: true, blocksIncrease: true, why: ['wristTemp', 'rhr'],
    when: { all: [{ s: 'wristTemp', f: 'dev', op: '>=', v: 0.5 }, { s: 'rhr', f: 'dev', op: '>=', v: 5 }, { s: 'rhr', f: 'z', op: '>=', v: 2 }] },
    set: { intensity: 'rest', session: 'rest-day' } },
  { id: 'safety.ill-checkin', tier: 1, area: 'recovery', ill: true, blocksIncrease: true, why: ['ill'], when: { s: 'ill' }, set: { intensity: 'rest', session: 'rest-day' } },
  { id: 'safety.urgent-bloods', tier: 1, area: 'bloods', blocksIncrease: true, why: ['bloodUrgent'], when: { s: 'bloodUrgent' }, set: { intensity: 'rest' },
    card: C('One of your blood results needs a doctor soon. Please book an appointment before hard training.', 'doctor') },
  { id: 'safety.doctor-flag', tier: 1, area: 'bloods', blocksIncrease: true, why: ['doctorFlag'], when: { s: 'doctorFlag' }, set: { session: 'no-hiit' } },
  // 23 Dec 2026 (audit §6): `set: {}` is deliberate for this rule and rehab.protect. They change nothing by themselves;
  // they HOLD: no rule, coach override or learned adjustment may add weight or a set while they fire. Inside the brain
  // that was already true (a tier ≤ 2 rule makes a "flag day"). Outside it, it was not: with no change to report,
  // planAdjust() returned null and the learned layer could still add a set. planAdjust() now carries `noIncrease`
  // for every fired rule marked blocksIncrease, and js/personal.js combine() honours it.
  { id: 'safety.pregnancy', tier: 1, area: 'cycle', blocksIncrease: true, why: ['pregnant'], when: { s: 'pregnant' }, set: {} },
  { id: 'safety.low-energy', tier: 1, area: 'nutrition', blocksIncrease: true, why: ['ea', 'kcal'], when: { s: 'ea', f: 'low', op: '==', v: true }, set: { food: 'eat-enough', volume: 'less' } },
  // 25 Dec 2026 (twin brief 14): the figure is under the line but the food log is thin or looks half-logged
  // (js/brain-signals.js EA_QUALITY). The app cannot tell, so it changes nothing and says so. `set: {}` with
  // blocksIncrease is a HOLD, as for pregnancy above: nothing is added while this is unresolved, and the calorie-cutting
  // nudge (trend.portion) is switched off by applies() below. The card names no condition. Wording: clinician list.
  { id: 'safety.energy-unsure', tier: 1, area: 'nutrition', blocksIncrease: true, why: ['ea'], when: { s: 'ea', f: 'unsure', op: '==', v: true }, set: {},
    card: C('Your food and training logs suggest you may be eating little for the training you do, but some days look incomplete, so the app cannot tell. Nothing in your plan has been cut and no calorie target is being pushed. If tiredness, being ill more often or a change in your periods has been going on, a doctor or dietitian can check properly.', 'tip', { go: 'food' }) },
  { id: 'safety.extreme-heat', tier: 1, area: 'heat', blocksIncrease: true, why: ['heat'], when: { s: 'heat', op: '==', v: 'extreme' }, set: { intensity: 'lighter', session: 'indoor-or-early', recovery: 'fluids' } },
  /* ---- 1.5 Rehab ---- */
  { id: 'rehab.protect', tier: 1.5, area: 'rehab', blocksIncrease: true, why: ['rehab'], when: { s: 'rehab' }, set: {} },
  /* ---- 2 Recovery, mood and stress ---- */
  // 14 Dec 2026 5/5 work (brain): HRV changes the plan only when it is low for more than one night: the 7-night average
  // below the person's normal by more than her own usual week-to-week spread, or two very low nights running
  // (js/brain-signals.js hrvTrend, which cites the HRV-guided training studies). One low night alone was mostly noise.
  // 23 Dec 2026 (audit §10): the sleep lines below are judgement [J], not cited cut-offs. Under 6 h is "short" and
  // under 5 h "very short" in this app; the personal rule (1.5 of her own spreads and at least 1 h under her usual) is
  // also [J]. They only ease a day or suggest an earlier night. Listed for a sleep clinician in docs/clinical-review/mind.md.
  { id: 'recovery.hrv-and-sleep', tier: 2, area: 'recovery', why: ['hrv', 'sleep'], when: { all: [{ s: 'hrv', f: 'steadyLow', op: '==', v: true }, { s: 'sleep', op: '<', v: 6 }] }, set: { intensity: 'lighter', volume: 'less' } },
  { id: 'recovery.hrv-low', tier: 2, area: 'recovery', why: ['hrv'], when: { s: 'hrv', f: 'steadyLow', op: '==', v: true }, set: { intensity: 'lighter' } },
  { id: 'recovery.rhr-high', tier: 2, area: 'recovery', why: ['rhr'], when: { all: [{ s: 'rhr', f: 'dev', op: '>=', v: 5 }, { s: 'rhr', f: 'z', op: '>=', v: 2 }] }, set: { intensity: 'lighter' } },
  { id: 'recovery.very-short-sleep', tier: 2, area: 'recovery', why: ['sleep'], when: { s: 'sleep', op: '<', v: 5 }, set: { intensity: 'lighter', recovery: 'sleep-early' } },
  { id: 'recovery.short-sleep', tier: 2, area: 'recovery', why: ['sleep'], when: { s: 'sleep', op: '<', v: 6 }, set: { recovery: 'sleep-early' } },
  { id: 'recovery.soreness', tier: 2, area: 'recovery', why: ['soreness'], when: { s: 'soreness', op: '>=', v: 6 }, set: { volume: 'less' } },
  // 23 Dec 2026: the ONE threshold (js/loadone.js SPIKE, 1.3; was 1.5 here). [J] prompt, not an injury gauge; it also holds increases.
  { id: 'recovery.load-spike', tier: 2, area: 'load', blocksIncrease: true, why: ['acwr'], when: { s: 'acwr', op: '>', v: SPIKE }, set: { volume: 'less' } },
  { id: 'recovery.ill-return-1', tier: 2, area: 'recovery', why: ['illReturn'], when: { s: 'illReturn', op: '==', v: 1 }, set: { intensity: 'lighter', volume: 'less' } },
  { id: 'recovery.ill-return-2', tier: 2, area: 'recovery', why: ['illReturn'], when: { s: 'illReturn', op: '==', v: 2 }, set: { intensity: 'lighter' } },
  { id: 'recovery.stress-very-high', tier: 2, area: 'mind', why: ['stress'], when: { s: 'stress', op: '>=', v: 6 }, set: { intensity: 'lighter' },
    card: C('A stressful day. Five minutes of slow breathing in Sukoon can help you settle before training.', 'mind', { go: 'calm' }) },
  // Shift workers' wake times move with every rota change, so a moved wake time alone isn't jet lag for them [J] (domaintrain, 2026-12-10).
  { id: 'recovery.travel', tier: 2, area: 'habits', why: ['wakeShift', 'travel'], when: { any: [{ all: [{ s: 'wakeShift' }, { not: { ctx: 'shift' } }] }, { s: 'travel' }] }, set: { intensity: 'lighter' },
    card: C('Your body clock is off its usual time. Get outdoor light soon after you wake in the new time zone, and keep naps under 30 minutes.', 'habit') },
  { id: 'recovery.ramadan', tier: 2, area: 'ramadan', why: ['ramadan'], when: { s: 'ramadan', f: 'fasting', op: '==', v: true }, set: { session: 'after-iftar', food: 'suhoor-iftar' } },
  { id: 'recovery.heat', tier: 2, area: 'heat', why: ['heat'], when: { s: 'heat', op: '==', v: 'hot' }, set: { session: 'earlier-shorter', recovery: 'fluids' } },
  { id: 'recovery.outdoor', tier: 2, area: 'heat', why: ['heat'], when: { s: 'heat', op: '==', v: 'outdoor' }, set: { recovery: 'fluids' } },
  { id: 'mind.low-mood', tier: 2, area: 'mind', why: ['mood'], when: { s: 'mood', op: '<=', v: 2 }, set: {},
    card: C('A low day. A short Mind session, like three good things or a few minutes of breathing, is there if you want it.', 'mind', { go: 'brain' }) },
  // Without a watch (14 Dec 2026 5/5 work, brain): once 7 or more real check-ins exist, answers are also read against the
  // person's own 28-day normal, not only the fixed cut-offs above. "Well above your normal" is 1.5 SD (SD floored so a
  // very steady answerer needs a real change) and at least a set number of points [J]: PERSONAL in js/brain-signals.js.
  // One-tap answers are estimates: they never build the normal and never fire these (they still meet the fixed rules).
  { id: 'recovery.checkin-personal', tier: 2, area: 'recovery', needs: ['noWatch'], why: ['wellness'], when: { all: [{ s: 'wellness', f: 'pz', op: '>=', v: 1.5 }, { s: 'wellness', f: 'dev', op: '>=', v: 3 }] }, set: { intensity: 'lighter' } },
  { id: 'recovery.soreness-personal', tier: 2, area: 'recovery', needs: ['noWatch'], why: ['soreness'], when: { all: [{ s: 'soreness', f: 'pz', op: '>=', v: 1.5 }, { s: 'soreness', f: 'dev', op: '>=', v: 2 }, { s: 'soreness', op: '>=', v: 4 }] }, set: { volume: 'less' } },
  { id: 'recovery.sleep-personal', tier: 2, area: 'recovery', needs: ['noWatch'], why: ['sleep'], when: { all: [{ s: 'sleep', f: 'personal', op: '==', v: true }, { s: 'sleep', f: 'pz', op: '<=', v: -1.5 }, { s: 'sleep', f: 'dev', op: '<=', v: -1 }] }, set: { recovery: 'sleep-early' } },
  { id: 'mind.low-mood-personal', tier: 2, area: 'mind', needs: ['noWatch'], why: ['mood'], when: { all: [{ s: 'mood', f: 'pz', op: '<=', v: -1.5 }, { s: 'mood', f: 'dev', op: '<=', v: -1 }, { s: 'mood', op: '>', v: 2 }] }, set: {},
    card: C('A lower day than usual for you. A short Mind session, like three good things or a few minutes of breathing, is there if you want it.', 'mind', { go: 'brain' }) },
  // Body stress (14 Dec 2026, js/bodyload.js): the daily score is a SUMMARY of the HRV, heart-rate, sleep and temperature
  // signals the rules above already read, so it never lightens a session by itself (that would count them twice). The one
  // rule: high on 3 of the last 5 days, today included → an earlier night, plus an offer of an easier session that only
  // her own tap applies (today only, with Undo). Several days matter more than one [R: Plews 2012, 2013; Kiviniemi 2007];
  // "3 of 5" is ours [J]. docs/research/body-load-evidence-2026-12-14.md.
  { id: 'recovery.body-stress-run', tier: 2, area: 'recovery', why: ['bodyLoad'], when: { s: 'bodyLoad', f: 'run', op: '==', v: true }, set: { recovery: 'sleep-early' },
    card: C('Your body stress has been high on 3 of the last 5 days. Your plan stays as written. You can keep it, or choose an easier session for today only.', 'tip', { offer: ['keep', 'easier', 'skip'] }) },
  // The early signal (1 Jan 2027, js/early-signal.js): an offer only. decideToday adds it after today's plan is settled,
  // so it never changes, holds or blocks anything by itself. Clinician list: docs/clinical-review/early-signal.md.
  { id: 'recovery.early-signal', tier: 2, area: 'recovery', why: ['early'], when: { s: 'early' }, set: {},
    card: C('Two of your night signs have been off your normal two nights running. Want an easier day? Ask a doctor about anything that worries you.', 'tip', { offer: ['keep', 'easier', 'skip'], private: true }) },
  // Without a device (22 Dec 2026, QK one-phone brief §5: "a poor full check-in may offer a lighter workout with
  // confirmation"). When the ONLY evidence for a lighter or shorter session is the person's own check-in answers, the
  // rules above do not change the session by themselves (js/brain-today.js holds them back). This card offers it
  // instead: the plan stays as written until her own tap, for today only, with Undo. `checkinOffer` is set by
  // decideToday when something was held back; no threshold is added here, the same rules above decide when.
  { id: 'recovery.checkin-offer', tier: 2, area: 'recovery', why: ['checkinOffer'], when: { s: 'checkinOffer' }, set: {},
    card: C('Your check-in today points to an easier day. Your plan stays as written. You can keep it, or choose an easier session for today only.', 'tip', { offer: ['keep', 'easier', 'skip'] }) },
  /* ---- 3 Bloods (bands come from the bloods module; results over 6 months old never change the plan) ---- */
  { id: 'bloods.vitd-low', tier: 3, area: 'bloods', why: ['blood.vitd'], when: lowBlood('vitd'), set: { food: 'vitamin-d' } },
  { id: 'bloods.b12-low', tier: 3, area: 'bloods', why: ['blood.b12'], when: lowBlood('b12'), set: { food: 'b12' } },
  /* ---- 4 Cycle (natural cycles only, with enough evidence) ---- */
  // 13 Dec 2026 review (recovery.md R1): a logged period with cramps no longer lightens the session or adds an iron food tip
  // by itself. A symptom never implies an iron need, and the choice is hers: the plan stays as written and a private,
  // optional offer is shown (Keep plan / Review an easier option / Skip). Any easier session is her own tap, for today
  // only, and can be undone (js/brain-today.js undo). CYCLE_AUTO_LIGHTER stays false.
  { id: 'cycle.period-cramps', tier: 4, area: 'cycle', needs: ['natural', 'cycleEvidence'], why: ['cycle', 'cramps'], when: { all: [{ s: 'cycle', op: 'in', v: ['menstrual', 'period', 'bleeding'] }, { s: 'cramps', op: '>=', v: 2 }] }, set: {},
    card: C('How does today feel? Your plan stays as written. You can keep it, or choose an easier session for today only.', 'tip', { offer: ['keep', 'easier', 'skip'], private: true }) },
  { id: 'cycle.pattern-planned', tier: 4, area: 'cycle', needs: ['natural'], why: ['planned'], when: { s: 'planned' }, set: { intensity: 'lighter' } },
  // (pattern.planned was removed on 2026-12-10, sim100 B13: forecast() only ever plans cycle days, so it could never fire.)
  /* ---- 5 Weekly trend ---- */
  { id: 'trend.deload', tier: 5, area: 'training', why: ['stall', 'rpe'], when: { all: [{ s: 'stall', op: '>=', v: 2 }, { s: 'rpe', f: 'dev', op: '>=', v: 1 }] }, set: { volume: 'less' } },
  { id: 'trend.progress', tier: 5, area: 'training', why: ['adherence', 'hrv', 'sleep'], when: { all: [{ s: 'adherence', f: 'onTarget', op: '==', v: true }, { s: 'stall', op: '==', v: 0 }, { s: 'hrv', f: 'z', op: '>=', v: 0 }, { s: 'sleep', op: '>=', v: 7 }] }, set: { volume: 'more' } },
  // 26 Dec 2026: falling lifts plus poor sleep or stress in a cut. Sets come off before weight does (js/phase-train.js).
  // An offer only, for today; "Keep plan" rests it for a week (js/brain-today.js chooseOffer).
  { id: 'trend.phase-trim', tier: 5, area: 'training', why: ['phaseTrim'], when: { s: 'phaseTrim' }, set: {},
    card: C('You look tired from eating less. Do one set less on the extras today? Same weights.', 'tip', { offer: ['keep', 'easier'] }) },
  { id: 'trend.protein', tier: 5, area: 'nutrition', why: ['protein'], when: { s: 'protein', op: '<', v: 60 }, set: { food: 'protein' } },
  { id: 'trend.portion', tier: 5, area: 'nutrition', deficit: true, needs: ['weightGoal'], why: ['kcal'], when: { s: 'kcal', f: 'pct', op: '>', v: 15 }, set: { food: 'portion' } },
  // 31 Dec 2026 (every department linked): Skin's own card 'gl', said where she eats. One swap, never less food: it is not a
  // deficit rule, no target moves, and any other food line that day (eat enough, protein, iron, portions) comes first, so this is the last trend rule.
  { id: 'skin.less-sweet', tier: 5, area: 'skin', why: ['sweetSpots'], when: { all: [{ s: 'sweetSpots' }, { not: { s: 'ea', f: 'concern', op: '==', v: true } }] }, set: { food: 'less-sweet' } },
  /* ---- 6 Low priority: cards only ---- */
  { id: 'trend.recheck', tier: 6, area: 'training', why: ['weakLinks'], when: { s: 'weakLinks', f: 'due', op: '>', v: 0 }, card: C('A corrective re-check is due: film one set of the movement and the app checks it again.', 'tip', { go: 'train' }) },
  // Habit cards (evidence: docs/brain-rules.md "Habit evidence, 10 Dec 2026"). The caffeine card has one wording per
  // situation, first match wins: fasting in Ramadan, shift work, pregnancy, under 18, everyone else [J] (domaintrain, 2026-12-10).
  { id: 'habits.morning-light', tier: 6, area: 'habits', why: ['sleep'], when: { s: 'sleep', op: '<', v: 6.5 }, card: C('Get 10 minutes of outdoor light within an hour of waking. It helps set your body clock for tonight.', 'habit', { habit: 'light' }) },
  { id: 'habits.caffeine', tier: 6, area: 'habits', why: ['sleep'], when: { all: [{ s: 'sleep', op: '<', v: 6.5 }, NOT_FASTING, { not: { ctx: 'shift' } }, { not: { ctx: 'pregnant' } }, { not: { ctx: 'minor' } }] }, card: C('Last coffee or tea before 1 p.m. today. Caffeine stays in the body for hours.', 'habit', { habit: 'caffeine' }) },
  { id: 'habits.caffeine-ramadan', tier: 6, area: 'habits', why: ['sleep', 'ramadan'], when: { all: [{ s: 'sleep', op: '<', v: 6.5 }, { not: NOT_FASTING }] }, card: C('Have tea or coffee soon after iftar, not late at night or at suhoor, so it is out of your system by the time you sleep.', 'habit', { habit: 'caffeine' }) },
  { id: 'habits.caffeine-shift', tier: 6, area: 'habits', why: ['sleep', 'wakeSpread'], when: { all: [{ s: 'sleep', op: '<', v: 6.5 }, NOT_FASTING, { ctx: 'shift' }] }, card: C('Last coffee or tea about 9 hours before you plan to sleep, whatever time of day that is.', 'habit', { habit: 'caffeine' }) },
  { id: 'habits.caffeine-pregnant', tier: 6, area: 'habits', why: ['sleep'], when: { all: [{ s: 'sleep', op: '<', v: 6.5 }, NOT_FASTING, { not: { ctx: 'shift' } }, { ctx: 'pregnant' }] }, card: C('Last coffee or tea before 1 p.m. In pregnancy the usual advice is under 200 mg of caffeine a day, about two mugs of instant coffee.', 'habit', { habit: 'caffeine' }) },
  { id: 'habits.caffeine-young', tier: 6, area: 'habits', why: ['sleep'], when: { all: [{ s: 'sleep', op: '<', v: 6.5 }, NOT_FASTING, { not: { ctx: 'shift' } }, { not: { ctx: 'pregnant' } }, { ctx: 'minor' }] }, card: C('Keep tea, coffee and cola small and before lunch, and skip energy drinks: under 18, caffeine affects sleep more.', 'habit', { habit: 'caffeine' }) },
  { id: 'habits.wind-down', tier: 6, area: 'habits', why: ['sleepQ'], when: { s: 'sleepQ', op: '>=', v: 5 }, card: C('Try a 20-minute wind-down tonight: screens away, lights low, the same steps each night.', 'habit', { habit: 'winddown' }) },
  // Wake-time spread of 1–3 hours: a fixed wake time. Over 3 hours is a rota, not a habit to fix: a shift-sleep card instead [J].
  { id: 'habits.wake-time', tier: 6, area: 'habits', why: ['wakeSpread'], when: { all: [{ s: 'wakeSpread', op: '>=', v: 60 }, { not: { ctx: 'shift' } }] }, card: C('Your wake time moves around a lot. The same wake time every day, weekends too, is the simplest sleep habit there is.', 'habit', { habit: 'wake' }) },
  { id: 'habits.shift-sleep', tier: 6, area: 'habits', why: ['wakeSpread'], when: { ctx: 'shift' }, card: C('Your sleep times move a lot, as with shift work. Keep the room dark and quiet for daytime sleep, and use the same short routine before every sleep.', 'habit', { habit: 'wake' }) },
  { id: 'habits.stacking', tier: 6, area: 'habits', why: ['adherence'], when: { s: 'adherence', f: 'onTarget', op: '==', v: false }, card: C('Tie training to something you already do every day: "after I drop the kids at school, I go to the gym".', 'habit') },
  { id: 'skin.routine', tier: 6, area: 'skin', why: ['skinRoutine'], when: { s: 'skinRoutine', f: 'todayDone', op: '==', v: false }, card: C('Your skin routine for today is still open. Two minutes, morning or evening.', 'skin', { go: 'skinroutine' }) },
  { id: 'skin.persistent', tier: 6, area: 'skin', why: ['breakouts'], when: { any: [{ s: 'breakouts', op: '>=', v: 10 }, { s: 'breakouts', f: 'severe', op: '==', v: true }] }, card: C('Breakouts on most days for two weeks. Worth seeing a dermatologist: they can look at it properly.', 'doctor') },
  { id: 'hair.persistent', tier: 6, area: 'hair', why: ['shedding'], when: { s: 'shedding', f: 'persistent', op: '==', v: true }, card: C('Your comb counts have stayed high for weeks. Worth seeing a dermatologist early: they can check what is behind it.', 'doctor') },
  { id: 'hair.link', tier: 6, area: 'hair', why: ['shedding', 'blood.vitd', 'blood.tsh', 'protein', 'stress'],
    when: { all: [{ s: 'shedding', f: 'pct', op: '>=', v: 50 }, { any: [lowBlood('vitd'), { all: [{ s: 'blood.tsh', op: 'in', v: ['out', 'borderline'] }, { s: 'blood.tsh', f: 'stale', op: '!=', v: true }] }, { s: 'protein', op: '<', v: 60 }, { s: 'stress', op: '>=', v: 5 }] }] },
    card: C('Pattern noticed: your comb counts went up in the same weeks as other changes in your logs. Worth mentioning to a dermatologist or your doctor.', 'pattern') },
  { id: 'dna.test-first', tier: 6, area: 'dna', why: ['dna.vitaminD'], when: { all: [{ s: 'dna.vitaminD', op: '==', v: 'low' }, { not: { s: 'blood.vitd' } }] }, card: C('Your DNA report mentions vitamin D. A DNA tendency is not a blood result and says nothing about your level today. Questions about it are best taken to your doctor.', 'tip') },
  // 13 Dec 2026 review (skin-genetics.md Genetics): a trait alone never suggests a test, a nutrient or a training change.
  // The rule stays dormant (DNA flag off, Genes tile "Coming soon") and only ever gives this neutral line.
  { id: 'dna.caffeine', tier: 6, area: 'dna', why: ['dna.caffeine'], when: { all: [{ s: 'dna.caffeine', op: '==', v: 'slow' }, { not: { ctx: 'caffeineMeasured' } }, NOT_FASTING, { not: { ctx: 'shift' } }, { not: { ctx: 'minor' } }] }, card: C('Try your last coffee before noon for a couple of weeks and see how you sleep.', 'habit', { habit: 'caffeine' }) },
  { id: 'ramadan.suggest', tier: 6, area: 'ramadan', why: [], when: { ctx: 'ramadanSuggest' }, card: C('Ramadan is close. Switch on Ramadan mode in your profile and training moves around iftar.', 'tip', { go: 'profile' }) },
]);
export const RULE = Object.freeze(Object.fromEntries(RULES.map(r => [r.id, r])));

const OPS = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '==': (a, b) => a === b, '!=': (a, b) => a !== b, in: (a, b) => b.includes(a) };
/** Does a condition hold for these signals and this context? Missing signals never match. */
export function test(c, sig, ctx = {}) {
  if (!c) return false;
  if (c.all) return c.all.every(x => test(x, sig, ctx));
  if (c.any) return c.any.some(x => test(x, sig, ctx));
  if (c.not) return !test(c.not, sig, ctx);
  if (c.ctx) return !!ctx[c.ctx];
  const s = sig[c.s]; if (!s) return false;
  if (!c.op) return true;
  const v = s[c.f || 'value'];
  if (c.op === '!=') return v !== c.v;
  return v != null && OPS[c.op](v, c.v);
}
/** The rule's own preconditions about the person (natural cycle, enough evidence, weight goal). */
export function applies(rule, ctx = {}, sig = {}) {
  if (rule.set?.volume === 'more' && ctx.noAutoAdd) return false; // the diet phase holds the sets (js/phase-train.js, 26 Dec 2026)
  if (rule.deficit && ctx.minor) return false; // under-18s: no calorie-cutting nudges, ever
  // 25 Dec 2026 (twin brief 14): no calorie pressure while a low-energy concern is open, whether the figure is trusted
  // (ea.low) or the log is too thin to say (ea.unsure). "Keep portions to your target" never shows beside it.
  if (rule.deficit && sig.ea?.concern) return false;
  for (const n of rule.needs || []) {
    if (n === 'cycleEvidence') { const e = sig.cycle?.evidence; if (!(CYCLE_EVIDENCE_OK.includes(e) || (typeof e === 'number' && e >= 2))) return false; }
    else if (!ctx[n]) return false;
  }
  return true;
}
