// Energy days (flag energyTraining, default OFF; product owner, 2026-12-03): Training offers a lighter day from HER OWN
// logs, never from a generic phase calendar.
//
// Why her own logs and not "phase-based training": a meta-analysis of 78 studies found at most a trivial drop in
// performance in the early follicular phase, judged low-quality evidence, and recommended a personalised approach
// instead of general guidelines (McNulty et al. 2020, Sports Med, doi:10.1007/s40279-020-01319-3). An umbrella review
// found no clear effect of cycle phase on strength or on adaptations to resistance training (Colenso-Semple et al.
// 2023, Front Sports Act Living, doi:10.3389/fspor.2023.1054542). phase.js also refuses to guess a phase from dates.
//
// What it does, in order (first match wins, at most one card a day):
//   1. 'logged'  She logged lower energy, moderate or severe pain, or pain that stopped her today: offer a lighter day.
//   2. 'pattern' Her own past cycles show lower energy, pain or training feeling harder around today's cycle day
//                (patterns.js rule: at least 3 observed cycles, 75% of them): offer a lighter day, with her numbers.
//   3. 'ask'     Days 1–3 of a period she logged, energy not logged today: ask "How's your energy today?". Answers go
//                into her cycle log, which is what lets step 2 find her pattern after a few cycles.
// The lighter day is the app's existing "easy" readiness (5% less weight, one set fewer on the extras, main lifts stay:
// personal.js readiness), so no new training numbers are introduced. She can always keep the plan.
// Not shown in pregnancy or after a birth: those have their own training rules. No hormone, phase or performance
// claims; the wording names only what she logged.
import { hasConsent, categoryOn, CATEGORIES } from './model.js';
import { findPatterns, insightForToday } from './patterns.js';
import { diffDays, today as localToday } from './dates.js';
import { readFlags } from './flags.js';

export const ENERGY_VERSION = 'energy-days-0.1.0';
export const ASK_DAYS = 3; // ask on days 1–3 of a logged period (the same UI window as companion.js PERIOD_DAYS)
const PATTERN_CATS = ['energy', 'pain', 'training'];
const PAUSED = ['pregnant', 'postpartum'];

/** The lighter-day adjustment, in the shape personal.combine() takes. Same numbers as readiness 'easy'. */
export const LIGHTER = Object.freeze({ level: 'easy', load: 0.95, setDelta: -1, note: 'You chose a lighter day: 5% less weight on every lift and one set fewer on the extras. Main lifts keep all their sets.' });

const loggedToday = (s, today) => {
  const d = s.days?.[today] || {}, what = [];
  if (d.energy === 'low') what.push('lower energy');
  if (d.pain === 'moderate' || d.pain === 'severe') what.push(`${d.pain} pain`);
  else if (d.painImpact === 'yes') what.push('pain that got in the way');
  return { what, serious: d.pain === 'severe' || d.painImpact === 'yes' };
};

/**
 * Today's energy card, or null. Pure: reads the cycle state, changes nothing.
 * @returns null | { kind: 'logged'|'pattern'|'ask', title, text, offer: boolean, rest?: boolean, evidence? }
 * rest: severe pain or pain that stopped her: resting is offered as well, with a line to check with a doctor
 * (compliance review 2026-12-03: two training options alone would read as "training through this is fine").
 */
export function energyToday(s, today, { patterns } = {}) {
  if (!s || !hasConsent(s)) return null;
  if (PAUSED.some(k => s.situation?.[k])) return null;
  if (s.energyDays?.done?.[today]) return null; // she already chose lighter or kept the plan today
  const { what, serious } = loggedToday(s, today);
  if (serious) return { kind: 'logged', title: 'Lighter session?', text: `You logged ${what.join(' and ')} today. A lighter session is an option, and so is resting today. You can also keep the plan. If this pain is new, very bad, or not like your usual pain, check with a doctor before you train.`, offer: true, rest: true };
  if (what.length) return { kind: 'logged', title: 'Lighter session?', text: `You logged ${what.join(' and ')} today. Want a lighter session? You can also keep the plan.`, offer: true };
  // Her own pattern: only for the categories that matter to training, and only cycle-based when no situation makes
  // cycle-day alignment meaningless (hormonal contraception, perimenopause, other).
  // Decision (2026-12-03): this does not require the patternInsights research flag. The pattern rule can report a
  // repeat that isn't real (about 1 in 4 people in synthetic tests), but here the cost is one optional lighter-session
  // offer she can turn down, and the wording states only her own counts, never a prediction.
  if (!Object.keys(s.situation || {}).some(k => s.situation[k])) {
    const found = (patterns || findPatterns(s)).filter(p => PATTERN_CATS.includes(p.category));
    const w = insightForToday(s, today, found);
    if (w) return { kind: 'pattern', title: 'Lighter session?', text: `You logged ${CATEGORIES[w.category].notableLabel} around this point in ${w.notable} of the ${w.observed} cycles you logged ${CATEGORIES[w.category].label.toLowerCase()} for then. Want a lighter session? You can also keep the plan.`, offer: true, evidence: { category: w.category, notable: w.notable, observed: w.observed, from: w.from, to: w.to } };
  }
  const start = (s.periods || []).map(p => p.start).filter(d => d <= today).sort().at(-1);
  if (start && categoryOn(s, 'energy') && s.days?.[today]?.energy == null) {
    const day = diffDays(start, today) + 1;
    const open = (s.periods || []).find(p => p.start === start);
    if (day >= 1 && day <= ASK_DAYS && !(open?.end && open.end < today)) return { kind: 'ask', title: "How's your energy today?", text: `Day ${day} of the period you logged. Your answer goes into your cycle log. After a few cycles, Training can check for a repeat around these days.`, offer: false };
  }
  return null;
}

/** She chose (lighter, rest or keep) today: the card stays away for the rest of the day. */
export function markEnergyChoice(s, today, choice) {
  if (!['lighter', 'keep', 'rest'].includes(choice)) throw new Error('INVALID_INPUT');
  const e = (s.energyDays ||= { done: {} }); e.done ||= {};
  e.done[today] = choice;
  for (const d of Object.keys(e.done)) if (diffDays(d, today) > 60) delete e.done[d]; // keep two months, nothing more
  return s;
}

/** Undo today's choice: as if she had not been asked. */
export function clearEnergyChoice(s, today) { if (s.energyDays?.done) delete s.energyDays.done[today]; return s; }

/* The lighter-day choice is a date in its own localStorage key, read by app.js todayAdjust(). It lives here (not in
   ui.js) so the Training and Home screens can read it without loading the whole cycle screen (speed, 2026-12-09). */
export const LIGHTER_KEY = 'shred_energy_lighter';
/** Did she choose a lighter day today? Sync, for app.js todayAdjust(). Off when the flag is off. */
export function lighterToday() {
  const f = readFlags(); if (!f.cycleTracking || !f.energyTraining) return false;
  try { return localStorage.getItem(LIGHTER_KEY) === localToday(); } catch { return false; }
}
