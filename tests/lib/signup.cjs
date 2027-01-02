// Walks the nine-stage sign-up (QK complete brief, 13 Dec 2026, section 2) with real taps.
// Welcome → About you → Primary goal → Lifestyle → route questions → Nutrition → Optional health → Plan → Home.
// Shared by the UI tests so a change to the flow is made once. Every step is optional except the route choice.
//
// opts: route ('physical'|'sport'|'hybrid'|'rehab'|'wellbeing'; default physical), gender ('man'|'woman'|'other'),
// age (number), name, heightCm, weightKg, goal (physical goal id), sport, role, level, season, injury (area label),
// days (days a week on the training screen), well (wellbeing priority), finish (false: stop on the plan review),
// accept ('use'|'later'), cycle ('explore'|'sleep'|'later': answers the private Cycle offer at stage 7), tap ('click' default, or 'tap' for touch contexts),
// short (19 Dec 2026: the "Build my plan" short path behind the shortPlan launch switch: no body, food, extras or bloods
// screens). Returns the number of taps it made (fills are not taps), so tests can report real tap counts.
// 20 Dec 2026 (pre-launch simplicity pass): in the short path the safety question "Any limits on exercise?" must be
// answered. Physical and sport routes ask it on the week screen (no Lifestyle screen); hybrid, rehab and wellbeing on a
// one-question Lifestyle screen that moves on by itself. limit: 'none' (default) or a place, e.g. 'Knee'.
// 23 Dec 2026 (audit fixes, docs/audit/2026-12-22/fixes-journey.md), deliberate changes:
//   • gender and age are needed on About you, so the helper answers them when the caller does not: "Other or prefer
//     not to say" and 30. That is the closest to what these tests had before (no gender given: Cycle is not ruled
//     out, and no sex is assumed);
//   • one new step before the plan on every path: the health question, then the safety check (js/health-intake-ui.js).
//     health: 'none' (default: "None", then "None of these"; each moves on by itself, 2 taps), 'skip' (2 taps), or
//     { ids: ['diabetes', …], meds: 'text', safety: ['doctorNo' | 'exertional' | 'fever', …] }.
// 27 Dec 2026 (QK approved the new flow, js/signup-flow.js), deliberate change to the SHORT path only: one main goal, then
// "Anything else?", then the week. "Any limits on exercise?" became "Something hurts", which asks where and then the
// safety questions before the first workout. The full path is as it was.
//     limit: 'none' (default) or a place, e.g. 'Knee' (answers "None of these", then Keep training); hybrid = Running.
const AREA = { physical: 'physical', sport: 'performance', hybrid: 'hybrid', rehab: 'rehab', wellbeing: 'mental' };
async function signUp(p, o = {}) {
  const route = o.route || 'physical', how = o.tap || 'click'; let taps = 0;
  const tap = async sel => { await p[how](sel); taps++; await p.waitForTimeout(60); };
  await tap('#obMake');
  // Stage 2 · About you
  if (o.name) await p.fill('#aboutName', o.name);
  await tap(`#aboutYou [data-about=gender][data-val=${o.gender || 'other'}]`);
  await p.fill('#aboutYears', String(o.age || 30));
  await tap('#aboutNext');
  if (o.short) { /* body data is asked later */ }
  else if (o.heightCm) { await p.fill('#obHeightCm', String(o.heightCm)); if (o.weightKg) await p.fill('#obWeight', String(o.weightKg)); await tap('#obBodyNext'); }
  else await tap('#obBodySkip');
  if (o.short) await shortFlow(p, o, route, tap); else {
  // Stage 3 · Primary goal
  await tap(`#obAreas [data-area=${AREA[route]}]`);
  // Stage 4 · Lifestyle
  const trainScreen = route === 'physical' || route === 'sport';
  const answerLimit = async () => { if (o.limit && o.limit !== 'none') { await tap('#obLimit [data-limit=yes]'); await tap(`#obLimitWhere [data-limwhere="${o.limit}"]`); } else await tap('#obLimit [data-limit=none]'); };
  if (o.short) { if (!trainScreen) await answerLimit(); }
  else { if (o.work) await tap(`#obWork [data-work=${o.work}]`); await tap('#obLifeSkip'); }
  // Stage 5 · route questions
  if (route === 'physical') { await tap(o.goal ? `#obGoals [data-goal=${o.goal}]` : '#obGoals [data-goal]'); if (o.days) await tap(`#obDaysN [data-daysn="${o.days}"]`); if (o.short) await answerLimit(); await tap('#obTrainNext'); }
  if (route === 'sport') {
    await tap(o.sport ? `#obSports [data-obsport=${o.sport}]` : '#obSports [data-obsport]');
    await tap(o.role ? `#obRoles [data-obrole=${o.role}]` : '#obRoles [data-obrole]');
    if (o.level) await tap(`#obLevels [data-level=${o.level}]`);
    if (o.season) await tap(`#obSeason [data-season=${o.season}]`);
    if (o.days) await tap(`#obDaysN [data-daysn="${o.days}"]`);
    if (o.short) await answerLimit();
    await tap('#obTrainNext');
  }
  if (route === 'hybrid') await tap('#obHybridNext');
  if (route === 'rehab') await tap(o.injury ? `#obInjuries [data-obinjury="${o.injury}"]` : '#obInjuries [data-obinjury]');
  if (route === 'wellbeing') { if (o.well) await tap(`#obWellPick [data-well=${o.well}]`); await tap('#obWellNext'); }
  // Stage 6 · Nutrition (not shown for rehab and wellbeing)
  if (route !== 'rehab' && route !== 'wellbeing' && !o.short) await tap('#obFoodSkip');
  } // the full path's own steps
  // Stage 7 · Optional health
  if (o.short) { /* health extras and bloods are asked later */ }
  else if (o.cycle) { await tap(`#obCycleOffer [data-cyoffer=${o.cycle}]`); await tap('#obMindNext'); } // private Cycle offer (adult women only)
  else await tap('#obMindSkip');
  // 23 Dec 2026 (female brief, deliberate change of order): the health step now comes BEFORE the bloods step, and for
  // an adult who chose Female it opens with the optional "Cycle & life stage" card. o.life: 'skip' (default) |
  // 'none' | { picks: ['pregnant', ...], use: true | false } (the follow-up question, if one is asked, is skipped).
  if (o.stopAt === 'health') return taps; // the caller answers the health step itself (tests/female-signup-ui.cjs)
  await passLife(p, o.life, tap);
  await passHealth(p, o.health, tap);
  if (!o.short) await tap('#obBloodsLater');
  // Stage 8 · Personalised plan
  if (o.finish === false) return taps;
  await tap(o.accept === 'later' ? '#obLater' : '#obDone');
  await p.waitForTimeout(300);
  return taps;
}
/** The short path between About you and the health step: main goal → (sport) → anything else → (where it hurts) → week. */
async function shortFlow(p, o, route, tap) {
  const main = { physical: o.goal || 'lose', sport: 'sport', hybrid: 'sport', rehab: 'rehab', wellbeing: 'well' }[route];
  if (main === 'rehab' || main === 'recomp') await tap('#obAreas details summary');
  await tap(`#obAreas [data-main=${main}]`);
  if (route === 'rehab') { await tap(o.injury ? `#obHurtBox [data-fhurt="${o.injury}"]` : '#obHurtBox [data-fhurt]'); return; }
  if (route === 'hybrid') { await tap('#obSportPick [data-fsport=running]'); await tap('#obRaceNext'); }
  if (route === 'sport') {
    if (o.sport === 'football') await tap('#obSportPick [data-fsport=football]');
    else { await tap('#obSportPick [data-fsport=more]'); await tap(o.sport ? `#obSports [data-obsport=${o.sport}]` : '#obSports [data-obsport]'); }
    await tap(o.role ? `#obRoles [data-obrole=${o.role}]` : '#obRoles [data-obrole]');
  }
  const hurts = o.limit && o.limit !== 'none';
  if (hurts) await tap('#obAddsBox [data-fadd=hurts]');
  await tap('#obAddsBox [data-faddgo]');
  if (hurts) { await tap(`#obHurtBox [data-fhurt="${o.limit}"]`); await tap('#obHurtBox [data-pcnone]'); await tap('#obHurtBox [data-fkeep]'); }
  if (route === 'wellbeing') { if (o.well) await tap(`#obWellPick [data-well=${o.well}]`); await tap('#obWellNext'); return; }
  if (route === 'sport' && o.level) await tap(`#obLevels [data-level=${o.level}]`);
  if (route === 'sport' && o.season) await tap(`#obSeason [data-season=${o.season}]`);
  if (o.days) await tap(`#obDaysN [data-daysn="${o.days}"]`);
  // 1 Jan 2027 (QK: "Yes, add it"): the simple layout asks how long they have been training and waits for it. o.exp: 'starting' | 'returning' | 'regular' | 'advanced'.
  if (o.exp || await p.evaluate(() => document.documentElement.dataset.homesimple === '1')) await tap(`#obLen [data-exp=${o.exp || 'regular'}]`);
  await tap('#obTrainNext');
}
/** Answers the "Cycle & life stage" card when sign-up shows it (adult, Female); does nothing when it is not shown. */
async function passLife(p, life = 'skip', tap = async sel => { await p.click(sel); await p.waitForTimeout(60); }) {
  await p.waitForSelector('#obHealth:not([hidden]) :is(#hpNext, [data-lcp])', { timeout: 5000 });
  if (!(await p.$('#obHealth [data-lcp]'))) return false;
  if (life === 'skip') { await tap('#obHealth [data-lc=skip]'); return true; }
  for (const id of life === 'none' ? ['none'] : life.picks || []) await tap(`#obHealth [data-lcp=${id}]`);
  if (await p.$('#obHealth [data-lc=continue]')) await tap('#obHealth [data-lc=continue]'); // the members' one-page card has no Continue (1 Jan 2027)
  if (await p.$('#obHealth [data-lc=use]')) await tap(`#obHealth [data-lc=${life.use === false ? 'dont' : 'use'}]`);
  if (await p.$('#obHealth [data-lc=fuSkip]')) await tap('#obHealth [data-lc=fuSkip]');
  return true;
}
/** Answers the health step. tap: the caller's tap function (counts taps), or omitted. */
async function passHealth(p, health = 'none', tap = async sel => { await p.click(sel); await p.waitForTimeout(60); }) {
  await p.waitForSelector('#obHealth:not([hidden]) #hpNext', { timeout: 5000 });
  if (health === 'skip') { await tap('#obHealth #hpSkip'); await tap('#obHealth #hpSkip'); return; }
  if (health === 'none') { await tap('#obHealth [data-hpc=none]'); await tap('#obHealth [data-hps=none]'); return; }
  for (const id of health.ids || []) await tap(`#obHealth [data-hpc=${id}]`);
  if (health.meds) await p.fill('#hpMeds', health.meds);
  if (!(health.ids || []).length && !health.meds) await tap('#obHealth [data-hpc=none]'); else await tap('#obHealth #hpNext');
  if ((health.safety || []).length) { for (const id of health.safety) await tap(`#obHealth [data-hps=${id}]`); await tap('#obHealth #hpNext'); }
  else await tap('#obHealth [data-hps=none]');
}
module.exports = { signUp, AREA, passHealth, passLife };
