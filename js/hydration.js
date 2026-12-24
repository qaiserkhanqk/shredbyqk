// Fluids and electrolytes: what to drink around a session, when salts are needed at all, and a simple sweat test.
// Numbers and sources: docs/research/sport-directory-2026-11-30.md (sections B defaults, C1, D).
//   ACSM/AND/DC 2016 (PMID 26891166); IOC heat consensus (PMID 26069301); NATA fluid replacement 2017 (PMID 28985128).
// Rules of thumb the app keeps to:
//   - everyday life and sessions under 1 hour: water and normal food are enough
//   - salts help when it is hot and over 1 hour, over 2 hours, sweat is heavy or salty, several sweaty sessions in a
//     day, or there is vomiting or diarrhoea
//   - anyone with kidney disease, heart failure or on blood-pressure medicine gets no salt prompt: "ask your doctor"
//   - never a "drink as much as you can" goal: finishing heavier than you started is over-drinking
// Pure, unit tested (tests/hydration.test.mjs).
const r = (v, to) => Math.round(v / to) * to;

/** Measured sweat rates (L per hour) where studies exist; null means none was found for that sport. */
export const SPORT_SWEAT = Object.freeze({ football: 0.94, running: 1.28, basketball: 0.95, hockey: 1.5, squash: 1.11, cricket: null, padel: null, tennis: null, mma: null, boxing: null, bjj: null, wrestling: null, taekwondo: null, muayThai: null, volleyball: null, swimming: null });
export const DAILY_DRINKS = Object.freeze({ female: [1.6, 2.0], male: [2.0, 3.0] }); // litres of fluids a day in mild weather (80% of EFSA/US total water)

/** Should this person take salts with this session, and how much? */
export function electrolytes({ mins = 0, hot = false, sweatLph = null, salty = false, cramps = false, sessionsToday = 1, ill = false, flags = {} } = {}) {
  if (flags.kidney || flags.heart || flags.bp || flags.cardiac || flags.bpMeds) return { need: false, blocked: true, text: 'With a kidney or heart condition, or blood-pressure medicine, do not add salt or potassium drinks without asking your doctor.' };
  const why = [];
  if (ill) why.push('you are losing fluid from vomiting or diarrhoea');
  if (hot && mins > 60) why.push('it is hot and the session is over an hour');
  if (mins > 120) why.push('the session is over two hours');
  if (sweatLph != null && sweatLph > 1.2) why.push('you sweat more than 1.2 litres an hour');
  if (salty) why.push('your sweat leaves salt marks');
  if (sessionsToday >= 2 && (hot || mins > 60)) why.push('you have more than one sweaty session today');
  if (!why.length) return { need: false, text: 'Water is enough for this. Your normal meals replace the salt you lose.' };
  if (ill) return { need: true, why, kind: 'ors', text: 'Use an oral rehydration solution from a pharmacy, mixed exactly as the packet says, in small sips. See a doctor if it lasts more than a day or two, or sooner for a child.' };
  const range = cramps && hot ? [0.5, 1.5] : [0.5, 0.7];
  return { need: true, why, kind: 'sport', sodiumGPerL: range, text: `Add salts because ${why[0]}. Use a drink with ${range[0]}–${range[1]} g of sodium per litre (most sports drinks and electrolyte tablets are in this range; check the label).${cramps && hot ? ' You cramp in the heat, so use the higher end.' : ''}` };
}

/** What to drink before, during and after a session for this body weight. */
export function sessionFluid({ kg, mins = 60, hot = false } = {}) {
  if (!(kg > 0)) return null;
  return {
    before: { ml: [r(kg * 5, 50), r(kg * 10, 50)], when: '2 to 4 hours before' },
    during: mins < 30 ? { text: 'Nothing needed for a session this short.' } : { lPerHour: [0.4, 0.8], text: `Sip to thirst, about 0.4–0.8 litres an hour${hot ? ', more in this heat' : ''}. Do not drink so much that you finish heavier.` },
    limitKg: Math.round(kg * 0.02 * 10) / 10,
    after: 'For every kg you are lighter afterwards, drink 1.25–1.5 litres over the next few hours, with food.',
  };
}

/** Weigh before and after a session to learn your own sweat rate. Weights in kg, drink in litres. */
export function sweatTest({ beforeKg, afterKg, drankL = 0, mins } = {}) {
  if (!(beforeKg > 0) || !(afterKg > 0) || !(mins > 0)) return null;
  const change = afterKg - beforeKg, sweatL = Math.max(0, beforeKg - afterKg + drankL), rate = sweatL / (mins / 60), lossPct = Math.max(0, -change) / beforeKg * 100;
  const out = { sweatL: Math.round(sweatL * 100) / 100, rateLph: Math.round(rate * 100) / 100, lossKg: Math.round(Math.max(0, -change) * 10) / 10, lossPct: Math.round(lossPct * 10) / 10, replaceL: change < 0 ? [Math.round(-change * 1.25 * 10) / 10, Math.round(-change * 1.5 * 10) / 10] : null, heavy: rate > 1.2 };
  out.text = change > 0.05 ? 'You finished heavier than you started: you drank more than you sweated. Drink less next time; over-drinking can dilute the salt in your blood.'
    : lossPct > 2 ? `You lost ${out.lossPct}% of your body weight. Past 2%, performance drops in the heat. Next time drink about ${Math.round((rate - 0.02 * beforeKg / (mins / 60)) * 10) / 10 > 0 ? Math.max(0.4, Math.round((sweatL - 0.02 * beforeKg) / (mins / 60) * 10) / 10) : 0.4} litres an hour. Now drink ${out.replaceL[0]}–${out.replaceL[1]} litres over the next few hours.`
    : `You sweat about ${out.rateLph} litres an hour and stayed within 2% of your weight. That is on track.${out.replaceL ? ` Drink ${out.replaceL[0]}–${out.replaceL[1]} litres over the next few hours.` : ''}`;
  return out;
}

export const HEAT_SIGNS = Object.freeze(['Confused or not making sense', 'Staggering or collapsed', 'Aggressive or acting strangely', 'Passed out']);
/** Any brain sign in the heat: one instruction, nothing else. */
export const HEAT_EMERGENCY = 'Stop. Call emergency services now. Start cooling straight away: shade, cold water over the whole body or into a cold bath up to the neck, and keep cooling until help arrives.';
export const heatAdvice = ({ acclimatised = false } = {}) => [
  acclimatised ? 'You are used to the heat. Keep at least a few hot sessions a week; the benefit fades in about three weeks without them.' : 'Not used to the heat yet: build up over 1 to 2 weeks, with sessions of about 60 minutes in the heat on most days. The first hot days carry the most risk.',
  'Cool before and during: iced towel, cold drink or crushed ice, fan, shade in every break.',
  'Skip hard sessions in the heat when you are ill (especially a stomach bug or fever) or badly slept.',
];
/** Daily drinks for someone who is not training in the heat. */
export const dailyDrinks = sex => { const [a, b] = DAILY_DRINKS[sex === 'female' ? 'female' : 'male']; return { litres: [a, b], text: `About ${a}–${b} litres of drinks a day in mild weather, more in heat or on training days. Tea, milk and lassi count. Thirst is a good guide.` }; };
