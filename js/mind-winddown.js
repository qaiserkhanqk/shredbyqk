// Mind: a short wind-down for the end of the day. 22 Dec 2026 (five-star, Mind).
// The app already suggests "a 20-minute wind-down tonight: screens away, lights low, the same steps each night"
// (js/brain-rules.js habits.wind-down) and says "Time to wind down" on Home at night (js/todaycard.js), but there was
// no routine to follow. This is that routine: five plain steps that open tools the app already has. It adds no audio,
// no sleep story and no sleep advice of its own. It is not treatment for a sleep problem and never says it is.
// What is kept, on the phone only: which steps were ticked on which night (S.mindPlus.wind.nights). No run of nights is
// counted or shown, so a night without it costs nothing. Pure; tests/mind-winddown.test.mjs.

/** Sources. Looked up on PubMed on 22 Dec 2026. */
export const SOURCES = Object.freeze({
  scullin2018: { cite: 'Scullin et al. 2018, J Exp Psychol Gen 147(1):139-146', doi: '10.1037/xge0000374', pmid: '29058942',
    found: '57 healthy adults aged 18 to 30 in a sleep laboratory: five minutes writing a specific to-do list at bedtime was followed by falling asleep sooner than five minutes writing about finished tasks. One study, one night.' },
});

/** Numbers and where each comes from.
 *  nightFrom / nightTo: the hours Home already calls "tonight" (js/todaycard.js: hour >= 21 || hour < 4). Not new.
 *  listMin: 5 minutes of writing, as in Scullin 2018.
 *  breatheMin: 5 minutes, the Peace timer's own default (SCIENCE.md §10). Not new.
 *  goodMin: 2 minutes, as the "Three good things" tile already says (js/reflect.js summary). Not new.
 *  keepNights: 60 nights of ticks kept [J]: storage housekeeping only, nothing is shown from it beyond the week view. */
export const WIND = Object.freeze({ nightFrom: 21, nightTo: 4, listMin: 5, breatheMin: 5, goodMin: 2, keepNights: 60 });

/** The steps, in order. The order is a [J] judgement: the list first (so the day is put down), the breathing next,
 *  the phone last because every earlier step uses it. `open` names an existing tool; `optional` steps do not count
 *  towards "done for tonight". */
export const STEPS = Object.freeze([
  { id: 'lights', label: 'Lights low', hint: 'Dim the room, and put the phone on Do Not Disturb.' },
  { id: 'list', label: "Write tomorrow's list", hint: `About ${WIND.listMin} minutes. Be specific: each thing, and its first small step.`, open: 'journal', openLabel: 'Open the journal', minutes: WIND.listMin, source: 'scullin2018' },
  { id: 'breathe', label: `Slow breathing, ${WIND.breatheMin} minutes`, hint: 'The Peace timer, dimmed for the night.', open: 'breathe', openLabel: 'Start breathing', minutes: WIND.breatheMin },
  { id: 'good', label: 'Three good things', hint: `Optional. About ${WIND.goodMin} minutes.`, open: 'gratitude', openLabel: 'Open', minutes: WIND.goodMin, optional: true },
  { id: 'down', label: 'Phone down', hint: 'On charge, away from the bed if you can.' },
]);
const IDS = STEPS.map(s => s.id), REQUIRED = STEPS.filter(s => !s.optional).map(s => s.id);
/** Minutes the timed steps add up to, for the "about N minutes" line (computed, not typed). */
export const minutes = () => STEPS.reduce((a, s) => a + (s.minutes || 0), 0);

const pad = n => String(n).padStart(2, '0');
/** The night a moment belongs to: before 04:00 it is still the evening before. */
export function nightKey(now = Date.now()) {
  const d = new Date(now); if (d.getHours() < WIND.nightTo) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** Is it "tonight" by the clock (21:00 to 04:00)? */
export const isNight = (now = Date.now()) => { const h = new Date(now).getHours(); return h >= WIND.nightFrom || h < WIND.nightTo; };

const listOf = v => (Array.isArray(v) ? v.filter(id => IDS.includes(id)) : []); // a damaged record reads as empty
const tidy = mp => { const o = { ...(mp || {}) }; o.wind = { ...(o.wind || {}), nights: { ...(o.wind?.nights || {}) } }; return o; };
/** Did this night's ticks cover every step that counts? */
export const nightDone = ids => Array.isArray(ids) && REQUIRED.every(id => ids.includes(id));

/** Tonight: { key, steps: [{ ...step, done }], ticked, done (every required step), started }. */
export function tonight(mp, now = Date.now()) {
  const key = nightKey(now), ids = listOf(mp?.wind?.nights?.[key]);
  return { key, steps: STEPS.map(s => ({ ...s, done: ids.includes(s.id) })), ticked: ids.length, done: nightDone(ids), started: ids.length > 0 };
}

/** Tick or untick a step for tonight. Returns a new S.mindPlus; an unknown step changes nothing. Old nights drop off. */
export function tick(mp, id, on = true, now = Date.now()) {
  const out = tidy(mp); if (!IDS.includes(id)) return out;
  const key = nightKey(now), cur = new Set(listOf(out.wind.nights[key]));
  on ? cur.add(id) : cur.delete(id);
  if (cur.size) out.wind.nights[key] = IDS.filter(x => cur.has(x)); else delete out.wind.nights[key];
  const keys = Object.keys(out.wind.nights).sort(); for (const k of keys.slice(0, Math.max(0, keys.length - WIND.keepNights))) delete out.wind.nights[k];
  return out;
}

/** The lines the card shows. No count of nights, no "in a row". */
export function copy(mp, now = Date.now()) {
  const t = tonight(mp, now);
  return {
    title: 'Wind down for sleep', sub: `Five short steps, about ${minutes()} minutes`,
    status: t.done ? 'Done for tonight. Sleep well.' : t.started ? `${t.ticked} of ${STEPS.length} ticked tonight.` : isNight(now) ? 'Ready when you are.' : 'For the end of the day. It will be here tonight.',
    about: `Writing a specific list for tomorrow was followed by falling asleep sooner in one small sleep-laboratory study (${SOURCES.scullin2018.cite}). The rest is a routine many people find settling; it is not treatment for a sleep problem. If poor sleep keeps going and affects your days, talk to a doctor.`,
  };
}
