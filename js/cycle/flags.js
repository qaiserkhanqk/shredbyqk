// Feature flags. Cycle tracking itself is a real feature for real clients (product owner, 2026-12-06): sign-up turns it
// on for a woman aged 18+ who says yes, and a man never sees it. The product owner switched the prototype extras on by
// default on 2026-12-06 (doctors reviewing the wording); the research flags (pattern findings, symptom forecast,
// ovulation tests, band temperature) stay off until tested on real people. Flags are not health
// data, so they live in plain localStorage under their own key.

// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included). cycleTracking stays per person: it is switched on at sign-up for a woman aged 18+ who says yes.
export const FLAG_DEFS = {
  cycleTracking: { default: false, label: 'Period and cycle tracking', desc: 'For women and anyone with periods: switched on at sign-up if you say yes, or in Profile. Stored on this phone only and encrypted. Not medical advice and not contraception.' },
  phaseEducation: { default: true, label: 'Phase education', desc: 'Shows simplified phase information only when it can be supported, with a "not enough data" state otherwise.' },
  patternInsights: { default: true, label: 'Symptom pattern findings (research)', desc: 'Unvalidated. In synthetic tests, about 1 in 4 people with no real pattern still got one. Off until prospective testing shows it helps more than it misleads.' },
  premenstrualPatterns: { default: true, label: 'Your premenstrual pattern (prototype)', desc: 'After 3 cycles of symptom logs, shows symptoms that were clearly stronger in the week before your period than in the week after (a rule adapted from the C-PASS rule), and a gentle note in the days before your next one. At most 3 quick questions on those days. Checked with synthetic tests only.' },
  learnedSleepTiming: { default: true, label: 'Wind-down offer before your period (research)', desc: 'Only after a repeated sleep observation from your own logs, and only when your estimated range is narrow enough that every likely start date agrees: at most one private offer a cycle, a few days before. You can start a wind-down, skip this cycle or turn it off. Help is available any day without this.' },
  symptomForecast: { default: true, label: 'Symptom forecast (experimental)', desc: 'Off until prospective testing shows it beats each person\'s own simple baseline.' },
  quickSuggestions: { default: true, label: 'One-tap suggestions', desc: 'Pre-fills answers from your own past patterns ("Same as usual around now?"). Nothing is saved unless you tap Yes.' },
  sensorPrompts: { default: true, label: 'Wearable-timed questions', desc: 'Uses your wearable only to decide WHEN to ask "has your period started?" or "how are you feeling?". It never records anything for you.' },
  lhTests: { default: true, label: 'Ovulation test results (research)', desc: 'Lets you record home ovulation test results exactly as you read them, for research comparisons. The app does not interpret them or use them for estimates, and they are not for contraception.' },
  energyTraining: { default: true, label: 'Energy days for training (prototype)', desc: 'When you log lower energy or pain, or you logged lower energy, pain or harder training around this point in at least 3 past cycles, Training offers a lighter session (5% less weight, one set fewer on the extras). You choose; the plan never changes by itself. On the first days of a period you logged, it asks how your energy is, so it can check your own logs for a repeat. Your cycle logs stay on this phone. Wording awaiting clinician review.' },
  companion: { default: true, label: 'Zara check-ins (prototype)', desc: 'On the first days of your period and around your estimated start, your companion Zara (you can rename her) asks how you are feeling. One tap saves only what you choose; nothing is guessed, and your answers stay on this phone. Wording awaiting clinician review.' },
  pregnancyMode: { default: true, label: 'Pregnancy and postpartum mode (prototype)', desc: 'Turn on pregnancy mode in "Situations" with your due date: weeks and trimester from your due date, pregnancy symptoms, urgent warning signs and a weekly check-in. After the birth: recovery, mood, check-ups and when periods return. Never a diagnosis. Wording awaiting clinician review.' },
  midlifeMode: { default: true, label: 'Perimenopause and menopause mode (prototype)', desc: 'When you mark "Perimenopause or menopause": extra symptoms to track, and plain descriptions of your logged bleeding pattern against published research criteria. Never a diagnosis or treatment advice. Wording awaiting clinician review.' },
  comfortSuggestions: { default: true, label: 'Comfort suggestions (prototype)', desc: 'After you log moderate or severe pain: a few low-risk things some people find helpful, then "did it help?", so the list learns what works for you. Not medical advice. Wording awaiting clinician review.' },
  temperatureEstimate: { default: true, label: 'Band-adjusted estimate (research)', desc: 'Once your band has seen a temperature rise in this cycle and in at least 2 past cycles, shows a second estimate from that rise and your own past rise-to-period gaps. Tested on synthetic data only; not validated on real people. Your dates-only estimate is always shown too.' },
  // 22 Dec 2026 (five-star roadmap, docs/roadmap/cycle.md): new, and checked on SIMULATED cycles only, so unlike the switches above it starts OFF until QK decides.
  planAhead: { default: true, label: 'Look further ahead (research)', desc: 'Shows rough windows for the period after next and the one after that, wider the further ahead. Checked on simulated cycles only, not on real ones; they move when your next period is logged. Periods only: not for contraception or for planning a pregnancy.' },
  temperatureResearch: { default: true, label: 'Temperature analysis (research)', desc: 'Looks for a possible retrospective rise in wrist skin temperature. Not used for period estimates.' },
};
const KEY = 'shred_flags_v2', OLD_KEY = 'shred_flags_v1';
const CARRY = ['cycleTracking', 'patternInsights', 'symptomForecast', 'lhTests', 'temperatureEstimate', 'temperatureResearch'];

export function readFlags(storage = globalThis.localStorage) {
  let saved = {};
  try {
    const v2 = storage?.getItem(KEY);
    if (v2) saved = JSON.parse(v2);
    else { const old = JSON.parse(storage?.getItem(OLD_KEY) || '{}'); for (const k of CARRY) if (typeof old[k] === 'boolean') saved[k] = old[k]; }
  } catch { saved = {}; }
  return Object.fromEntries(Object.entries(FLAG_DEFS).map(([k, d]) => [k, typeof saved[k] === 'boolean' ? saved[k] : d.default]));
}
export function setFlag(name, on, storage = globalThis.localStorage) {
  if (!(name in FLAG_DEFS)) throw new Error('unknown flag');
  const f = readFlags(storage); f[name] = !!on;
  try { storage.setItem(KEY, JSON.stringify(f)); } catch { /* storage blocked: flag stays in memory only */ }
  return f;
}

/* ---------- Research permission (21 Dec 2026, QK 4.7 brief Batch 1 item 2) ----------
   The switches above say a feature EXISTS in this build. A research feature also needs the person's own research
   permission, recorded in her cycle consent (s.consent.research, js/cycle/model.js setResearchPermission). Logging
   periods, a default switch or an earlier "yes" to tracking is NOT research permission. States:
   'new' (never asked: off, offered once), 'yes', 'declined' (never on: off, not nagged), 'withdrawn' (was on: off).
   Withdrawing turns the features off; her own period and symptom records are kept (deleting them is a separate choice). */
export const RESEARCH_FLAGS = Object.freeze(['patternInsights', 'symptomForecast', 'lhTests', 'temperatureEstimate', 'temperatureResearch', 'learnedSleepTiming', 'planAhead', 'premenstrualPatterns']); // planAhead (22 Dec 2026): research-labelled, so it needs the research agreement like the rest. premenstrualPatterns (23 Dec 2026, master brief 12 C, tests/master12-c-cycle.test.mjs C23, C24): its card is headed "research" but it ran before she was asked, after she declined and after she withdrew. It now follows the same rule; her diary is untouched.
export function researchState(s) {
  if (s?.consent?.research) return 'yes';
  const last = (s?.consent?.log || []).filter(l => /^research:/.test(l.change)).at(-1);
  return !last ? 'new' : last.change === 'research:withdrawn' ? 'withdrawn' : 'declined';
}
/** The flags as they apply to this person: research features off unless her research permission is 'yes'. */
export function forPerson(f, s) {
  if (researchState(s) === 'yes') return f;
  const out = { ...f }; for (const k of RESEARCH_FLAGS) out[k] = false; return out;
}
