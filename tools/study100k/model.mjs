// study100k: the MODELLED human behaviour layer (brief section 11, layer 2). Every number here is an ASSUMPTION
// unless a source is given. Nothing in this file is read by the app; the app never sees latent traits.
//
// Four assumption sets are run on the same people and the same outside events:
//   neutral       app quality signals (false wins, errors, fit) have ZERO effect on behaviour (the control)
//   conservative  small effects, stronger fatigue from reminders and competition
//   central       the planning case
//   favourable    larger positive effects of good fit and correct recognition
// Adverse responses (reminder fatigue, unwanted competition, false congratulations, errors) exist in all non-neutral
// sets. There is no built-in bonus for the newer build: a build only changes behaviour through what it actually
// does in a touchpoint (see sim.mjs), and the effect sizes are the same for both builds.

export const SETS = ['neutral', 'conservative', 'central', 'favourable'];

// [name, value by set {conservative, central, favourable}, source/kind, note]
export const PARAMS = {
  // Funnel (before activation).
  startByIntent: { v: { conservative: 0.42, central: 0.55, favourable: 0.65 }, src: 'assumption', note: 'Share of intentional first exposures that begin setup. No QK data exists.' },
  startBySource: { v: { video: 1.0, 'partner-qr': 1.1, friend: 1.25, direct: 1.15, search: 0.9, 'coach-invite': 1.4, 'invalid-link': 0.35 }, src: 'assumption', note: 'Relative start rate by entry source; invalid links lose most people unless the app recovers them.' },
  setupFinish: { v: { conservative: 0.70, central: 0.80, favourable: 0.88 }, src: 'assumption', note: 'Chance a starter finishes setup when nothing goes wrong.' },
  setupErrorLoss: { v: { conservative: 0.55, central: 0.45, favourable: 0.35 }, src: 'assumption', note: 'Chance of abandoning when setup misbehaves (lost plan, fall-through, error).' },
  firstAction24h: { v: { conservative: 0.45, central: 0.58, favourable: 0.70 }, src: 'assumption', note: 'Chance of a first meaningful action within 24 h after accepting a plan.' },
  // Ongoing behaviour.
  adherenceBase: { v: { conservative: 0.52, central: 0.62, favourable: 0.70 }, src: 'memory', note: 'Typical early adherence to planned exercise sessions in app/coaching studies is roughly 50-70% (order of magnitude; no single source re-checked).' },
  dropHalfLifeDays: { v: { conservative: 75, central: 110, favourable: 150 }, src: 'memory', note: 'Meyerowitz-Katz G et al. J Med Internet Res 2020;22:e20283 (PMID 32990635): health-app dropout is high and early. Half-lives are assumptions shaped to it.' },
  returnPerDay: { v: { conservative: 0.004, central: 0.007, favourable: 0.010 }, src: 'assumption', note: 'Daily chance a lapsed person returns, before reminder effects.' },
  // Effects of what the app actually did (zero in the neutral set).
  falseWinPenalty: { v: { conservative: 0.06, central: 0.04, favourable: 0.03 }, src: 'assumption', note: 'Trust loss when the app congratulates something that did not happen (or misses a real win).' },
  correctWinBoost: { v: { conservative: 0.005, central: 0.01, favourable: 0.02 }, src: 'assumption', note: 'Small adherence gain from correct recognition of a real action.' },
  errorPenalty: { v: { conservative: 0.10, central: 0.07, favourable: 0.05 }, src: 'assumption', note: 'Dropout hazard multiplier added per visible app error in a week.' },
  fitBoost: { v: { conservative: 0.02, central: 0.05, favourable: 0.08 }, src: 'assumption', note: 'Adherence gain when the offered session fits the stated minutes and constraints.' },
  reminderReturn: { v: { conservative: 1.2, central: 1.5, favourable: 1.9 }, src: 'assumption', note: 'Return-rate multiplier while reminders are consented and not yet ignored 3 times.' },
  reminderFatigue: { v: { conservative: 0.10, central: 0.06, favourable: 0.04 }, src: 'assumption', note: 'Dropout hazard added after reminders are ignored 3+ times in a row.' },
  competitionBottomHalf: { v: { conservative: 0.08, central: 0.05, favourable: 0.03 }, src: 'assumption', note: 'Adverse: added dropout hazard for opted-in people in the bottom half of a ranking.' },
  privacyBreachExit: { v: { conservative: 0.5, central: 0.35, favourable: 0.25 }, src: 'assumption', note: 'Chance someone leaves after seeing their private data exposed (e.g. a stale rank after opting out).' },
  // Life and outside events (same for both builds).
  graduateWhenAchieved: { v: { conservative: 0.25, central: 0.30, favourable: 0.35 }, src: 'assumption', note: 'Chance a goal achiever chooses to finish rather than maintain or set a new goal.' },
  maintainAfterGoal: { v: { conservative: 0.45, central: 0.55, favourable: 0.65 }, src: 'assumption', note: 'Chance an achiever keeps a maintenance routine (of those who do not graduate).' },
  priceExitPerMonth: { v: { conservative: 0.05, central: 0.035, favourable: 0.025 }, src: 'assumption', note: 'Monthly chance a high-price-sensitivity person cancels for cost (synthetic billing adapter).' },
  // 2.1.0 (18 Dec 2026): goal evidence and explicit goal events.
  weighInPerDay: { v: { conservative: 0.45, central: 0.45, favourable: 0.45 }, src: 'assumption', note: 'Daily chance a person with a weight goal weighs in while active (about 3 a week, the minimum js/goalrecord.js needs in 7 days). Same in every set.' },
  goalWithdrawAfterMiss: { v: { conservative: 0.2, central: 0.15, favourable: 0.1 }, src: 'assumption', note: 'Chance an active person explicitly withdraws a goal the first time the app shows its date has passed. Silence is never a withdrawal.' },
  surveyResponse: { v: { conservative: 0.12, central: 0.18, favourable: 0.25 }, src: 'assumption', note: 'Chance a person answers a "Was this useful?" prompt; independent of satisfaction except as set below.' },
};
export const p = (name, set) => { const x = PARAMS[name].v; return typeof x[set] === 'number' ? x[set] : x.central ?? x; };
/** In the neutral set every app-quality effect is zero; outside-world parameters keep their central values. */
export const APP_EFFECTS = new Set(['falseWinPenalty', 'correctWinBoost', 'errorPenalty', 'fitBoost', 'reminderReturn', 'reminderFatigue', 'competitionBottomHalf', 'privacyBreachExit']);
export function param(name, set) {
  if (set === 'neutral') return APP_EFFECTS.has(name) ? (name === 'reminderReturn' ? 1 : 0) : p(name, 'central');
  return p(name, set);
}
