// Heart: Check (fingertip camera, js/vitals.js) → Your result → Your plan (js/longevity-plan.js). QK 18 Dec 2026.
// Pure: reads S.vitals entries ({ kind: 'hr'|'hrv'|'pvt', at, bpm, rmssd, ln, ... }) and returns tiles and a plan.
// The resting heart rate here is the camera reading taken sitting still; HRV is compared only with the person's own
// normal (js/hr.js vsBaseline), never with other people. No medicine is suggested; warning signs go to a doctor.
import { vsBaseline, rollingHrv } from './hr.js';

export const SRC = Object.freeze({
  ahaRhr: 'American Heart Association: "All about heart rate (pulse)": a normal resting rate for adults is 60 to 100 beats a minute (heart.org)',
  zhang: 'Zhang 2016, meta-analysis: each 10 beats a minute higher resting rate went with higher risk of death (CMAJ 188:E53, doi:10.1503/cmaj.150535)',
  reimers: 'Reimers 2018, meta-analysis of 191 studies: regular endurance training lowered resting heart rate (J Clin Med 7:503, doi:10.3390/jcm7120503)',
  who: 'WHO 2020 physical activity guidelines: 150–300 minutes of moderate or 75–150 of vigorous activity a week, plus strength twice a week (Bull 2020, doi:10.1136/bjsports-2020-102955)',
  predimed: 'Estruch 2018, PREDIMED trial: a Mediterranean diet with olive oil or nuts had fewer heart attacks and strokes (NEJM 378:e34, doi:10.1056/NEJMoa1800389)',
  salt: 'WHO: less than 5 g of salt a day for adults (who.int, salt reduction fact sheet)',
  alcohol: 'Pietilä 2018: alcohol lowered night-time HRV in a dose-related way in 4,098 people (JMIR Ment Health 5:e23, doi:10.2196/mental.9519)',
  sleep: 'Watson 2015, American Academy of Sleep Medicine and Sleep Research Society consensus: 7 hours or more (doi:10.5665/sleep.4716)',
  breath: 'Lehrer 2020, meta-analysis of HRV biofeedback (slow breathing near 6 breaths a minute) (Appl Psychophysiol Biofeedback 45:109, doi:10.1007/s10484-020-09466-z)',
  fibre: 'Reynolds 2019, Lancet meta-analysis: 25–29 g of fibre a day went with less heart disease (doi:10.1016/S0140-6736(18)31809-9)',
  nhsPalp: 'NHS: heart palpitations and when to get help; a resting rate over 100 or under 40 with symptoms (nhs.uk)',
  strength: 'Momma 2022, meta-analysis: 30–60 minutes a week of muscle-strengthening went with lower heart disease risk (Br J Sports Med 56:755, doi:10.1136/bjsports-2021-105061)',
});
export const CUT = Object.freeze({
  rhrHigh: 80,    // [J] resting readings at or above this, on most of the last 5, earn the "bring it down" cards; the AHA range runs to 100, and Zhang 2016 shows risk rising across it
  rhrDoctor: 100, // AHA: above 100 at rest is above the normal range
  rhrLow: 40,     // NHS: under 40 with symptoms needs a doctor (well-trained people can sit lower without symptoms)
  lastN: 5,       // [J] readings looked at for "most of the time"
});
const card = (id, title, body, level, src, why) => ({ id, title, body, level, sources: [].concat(src).map(text => ({ text })), why: [].concat(why || []) });

/** The person's recent picture: last resting rate, how many of the last 5 were high, HRV status vs their own normal. */
export function heartState(vitals = [], now = Date.now()) {
  const hr = vitals.filter(v => v.kind === 'hr' && v.bpm > 0).sort((a, b) => a.at - b.at), hrv = vitals.filter(v => v.kind === 'hrv' && v.ln != null).sort((a, b) => a.at - b.at);
  const lastN = hr.slice(-CUT.lastN), high = lastN.filter(v => v.bpm >= CUT.rhrHigh).length, veryHigh = lastN.filter(v => v.bpm > CUT.rhrDoctor).length;
  const lastHrv = hrv.at(-1), b = lastHrv ? vsBaseline(lastHrv.ln, hrv.slice(0, -1).map(v => ({ at: v.at, value: v.ln })), { now: lastHrv.at + 1 }) : null;
  const avg = rollingHrv(vitals, now);
  return { rhr: hr.at(-1)?.bpm ?? null, rhrN: hr.length, high: lastN.length >= 3 && high > lastN.length / 2, veryHigh: lastN.length >= 2 && veryHigh >= 2,
    low: hr.at(-1)?.bpm != null && hr.at(-1).bpm < CUT.rhrLow, hrvStatus: b?.status ?? null, hrvAvg: avg?.rmssd ?? null, hrvLast: lastHrv?.rmssd ?? null };
}

/** Result tiles for js/longevity-plan.js resultHTML. */
export function heartTiles(st) {
  return [
    st.rhr != null && { id: 'rhr', label: 'Resting heart rate', value: st.rhr, unit: 'bpm', state: st.high ? 'Higher than 80 on most recent readings' : 'Last reading' },
    st.hrvAvg != null && { id: 'hrv', label: 'HRV, 7-day average', value: st.hrvAvg, unit: 'ms', state: st.hrvStatus === 'low' ? 'Below your own normal' : st.hrvStatus === 'high' ? 'Above your own normal' : st.hrvStatus === 'normal' ? 'In your own normal range' : 'Building your normal' },
  ].filter(Boolean);
}

/** The heart plan. opts: { minor }. Returns { care, food, habits, moves, doctor }. */
export function heartPlan(st = {}, { minor = false } = {}) {
  const care = [], food = [], habits = [], moves = [], doctor = [];
  const why = st.high ? `your resting rate was ${CUT.rhrHigh} or more on most recent readings` : st.hrvStatus === 'low' ? 'your HRV is below your own normal' : 'a base for every heart';
  care.push(card('measureSame', 'Measure the same way each time', 'Sit for 2 minutes first, same time of day (mornings are best), before coffee. Then your numbers can be compared.', 'guidance', SRC.ahaRhr, 'Heart rate moves with posture, caffeine, food and time of day.'));
  moves.push(card('cardio', minor ? 'Move for 60 minutes a day' : 'Easy cardio, 150 minutes a week', minor ? 'Children and teenagers: an hour of activity a day, some of it hard enough to puff.' : 'Brisk walking, cycling or swimming at a pace where you can still talk (zone 2), 30 minutes on 5 days. Build up over a few weeks.', 'strong', [SRC.who, SRC.reimers], why));
  if (!minor) moves.push(card('intervals', 'Once a week: harder intervals', 'After a few weeks of easy cardio: 4 rounds of 4 minutes hard (can only say a few words) with 3 minutes easy between.', 'moderate', SRC.reimers, 'Harder training also lowers resting heart rate; build the easy base first.'));
  moves.push(card('strengthH', 'Strength training twice a week', 'Whole-body strength work, 30 to 60 minutes a week in total.', 'moderate', [SRC.who, SRC.strength], 'Muscle-strengthening is linked with lower heart disease risk on its own.'));
  if (st.hrvStatus === 'low' || st.high) moves.push(card('breathHrv', 'Slow breathing, 6 breaths a minute', 'Breathe in for 4 seconds and out for 6, for 5 to 10 minutes. The Calm page has a timer.', 'moderate', SRC.breath, 'Slow breathing raised HRV in trials of HRV biofeedback.'));
  food.push(card('medFood', 'Mediterranean-style eating', 'Olive oil, nuts, beans and daal, fish, vegetables, fruit and wholegrains; less red and processed meat and fewer sweets.', 'strong', SRC.predimed, 'The strongest trial of diet and heart events.'));
  food.push(card('fibre', 'Fibre, 25 to 30 g a day', 'Daal, chana, oats, vegetables, fruit and wholegrain roti or rice.', 'moderate', SRC.fibre, 'More fibre went with less heart disease across many studies.'));
  food.push(card('salt', 'Less salt: under 5 g a day', 'About one teaspoon in all, including what is already in bread, pickles, crisps and sauces.', 'strong', SRC.salt, 'Salt raises blood pressure.'));
  habits.push(card('sleepH', 'Sleep 7 hours or more', 'Same bedtime and wake time every day.', 'guidance', SRC.sleep, st.hrvStatus === 'low' ? 'Short sleep lowers next-morning HRV.' : 'Sleep is part of heart health.'));
  if (!minor) habits.push(card('alcohol', 'No alcohol, or as little as you can', 'Alcohol lowered night-time HRV, more with more drinks.', 'moderate', SRC.alcohol, 'Alcohol is one of the clearest everyday drags on HRV.'));
  if (st.hrvStatus === 'low') habits.push(card('easyDay', 'Below your normal today: an easier day', 'Keep training light today, drink water, get outside in daylight and go to bed earlier. One low morning is common; a week of them is worth noting.', 'guidance', 'Our judgement [J]: no study sets a rule for one low morning.', 'A single low morning means little on its own; a lighter day lets it come back.'));
  if (st.veryHigh) doctor.push('Your resting heart rate has been over 100 on more than one reading. Show these readings to your doctor.');
  if (st.low) doctor.push('Your resting heart rate read under 40. If you feel dizzy, faint or breathless, see a doctor; very fit people can sit this low without symptoms.');
  doctor.push('Chest pain, fainting, a racing or fluttering heartbeat that does not settle, or breathlessness at rest: get help straight away: call your emergency number (998 in the UAE, 1122 in Pakistan).');
  return { care, food, habits, moves, doctor };
}
