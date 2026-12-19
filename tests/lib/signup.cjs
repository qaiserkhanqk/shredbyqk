// Walks the nine-stage sign-up (QK complete brief, 13 Dec 2026, section 2) with real taps.
// Welcome → About you → Primary goal → Lifestyle → route questions → Nutrition → Optional health → Plan → Home.
// Shared by the UI tests so a change to the flow is made once. Every step is optional except the route choice.
//
// opts: route ('physical'|'sport'|'hybrid'|'rehab'|'wellbeing'; default physical), gender ('man'|'woman'|'other'),
// age (number), name, heightCm, weightKg, goal (physical goal id), sport, role, level, season, injury (area label),
// days (days a week on the training screen), well (wellbeing priority), finish (false: stop on the plan review),
// accept ('use'|'later'), cycle ('explore'|'sleep'|'later': answers the private Cycle offer at stage 7), tap ('click' default, or 'tap' for touch contexts). Returns nothing; the caller checks state.
const AREA = { physical: 'physical', sport: 'performance', hybrid: 'hybrid', rehab: 'rehab', wellbeing: 'mental' };
async function signUp(p, o = {}) {
  const route = o.route || 'physical', how = o.tap || 'click', tap = async sel => { await p[how](sel); await p.waitForTimeout(60); };
  await tap('#obMake');
  // Stage 2 · About you
  if (o.name) await p.fill('#aboutName', o.name);
  if (o.gender) await tap(`#aboutYou [data-about=gender][data-val=${o.gender}]`);
  if (o.age) await p.fill('#aboutYears', String(o.age));
  await tap('#aboutNext');
  if (o.heightCm) { await p.fill('#obHeightCm', String(o.heightCm)); if (o.weightKg) await p.fill('#obWeight', String(o.weightKg)); await tap('#obBodyNext'); }
  else await tap('#obBodySkip');
  // Stage 3 · Primary goal
  await tap(`#obAreas [data-area=${AREA[route]}]`);
  // Stage 4 · Lifestyle
  if (o.work) await tap(`#obWork [data-work=${o.work}]`);
  await tap('#obLifeSkip');
  // Stage 5 · route questions
  if (route === 'physical') { await tap(o.goal ? `#obGoals [data-goal=${o.goal}]` : '#obGoals [data-goal]'); if (o.days) await tap(`#obDaysN [data-daysn="${o.days}"]`); await tap('#obTrainNext'); }
  if (route === 'sport') {
    await tap(o.sport ? `#obSports [data-obsport=${o.sport}]` : '#obSports [data-obsport]');
    await tap(o.role ? `#obRoles [data-obrole=${o.role}]` : '#obRoles [data-obrole]');
    if (o.level) await tap(`#obLevels [data-level=${o.level}]`);
    if (o.season) await tap(`#obSeason [data-season=${o.season}]`);
    if (o.days) await tap(`#obDaysN [data-daysn="${o.days}"]`);
    await tap('#obTrainNext');
  }
  if (route === 'hybrid') await tap('#obHybridNext');
  if (route === 'rehab') await tap(o.injury ? `#obInjuries [data-obinjury="${o.injury}"]` : '#obInjuries [data-obinjury]');
  if (route === 'wellbeing') { if (o.well) await tap(`#obWellPick [data-well=${o.well}]`); await tap('#obWellNext'); }
  // Stage 6 · Nutrition (not shown for rehab and wellbeing)
  if (route !== 'rehab' && route !== 'wellbeing') await tap('#obFoodSkip');
  // Stage 7 · Optional health
  if (o.cycle) { await tap(`#obCycleOffer [data-cyoffer=${o.cycle}]`); await tap('#obMindNext'); } // private Cycle offer (adult women only)
  else await tap('#obMindSkip');
  await tap('#obBloodsLater');
  // Stage 8 · Personalised plan
  if (o.finish === false) return;
  await tap(o.accept === 'later' ? '#obLater' : '#obDone');
  await p.waitForTimeout(300);
}
module.exports = { signUp, AREA };
