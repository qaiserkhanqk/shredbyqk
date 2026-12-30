// What each department hands to today's decision (Digital Twin brief, 25 Dec 2026, section 03, contract A). Pure:
// no DOM, no storage, no clock. js/app.js gathers the plain facts (it already has them for Home); this file only puts
// them into the one contract (js/twin-coord.js contribution). Nothing is worked out here and no rule lives here.
//
// A department that this build does not have, or that keeps its records to itself, sends nothing or says so:
//   • Cycle sends two plain facts about today, only with her own yes on the Cycle page (29 Dec 2026, QK): food is held
//     at her everyday level, a harder day was logged. No date, no symptom, no value.
//   • Blood results, Longevity, genes, skin and supplements never send a value. They are private to their own
//     screens (js/twin-consent.js NEVER_JOINED). If one of them needs activity held back, it does that through
//     js/exercise-safety.js setUrgent and the one activity gate, with a line that names nothing.
//   • Missing is said as missing ('unavailable'), never as zero.
//
// f: { now, day, member, session, also, checkin, brain, timeChosen, sleep: { hours, source: 'recorded' | 'reported' | 'corrected', at (ms, or null when unknown) } | null | undefined,
//      exerciseOff: true when the activity gate has training off today (or did not answer),
//      meals: number | null, water: { units (250 ml each) or ml, at? } | null, mood: { score, at (ms, or null when unknown), changedAt? } | null, coach: { locked } | null }
// `undefined` for a department means "this caller did not look", and nothing is sent for it.
// 26 Dec 2026 (launch audit T10, T19): each figure keeps where it came from and when. A time nobody recorded is marked
// atKnown: false, so no screen says "just now" about it.
export const WATER_UNIT_ML = 250; // the same unit as js/weekly.js WATER_UNIT_L
const SLEEP_SAID = { recorded: 'from your watch or phone', corrected: 'as you corrected it', reported: 'as you entered it' };
const timed = (at, now) => (Number.isFinite(at) ? { at } : { at: now, atKnown: false });
const hrs = h => `${Math.round(h * 10) / 10} hours`;

export function contributions(f = {}) {
  const { now, member: subject, session, also = [], checkin, brain } = f, out = [];
  const add = c => out.push({ subject, rev: '1', at: now, purposes: ['today-plan', 'explain'], ...c });

  // Training: its own basic facts. No cross-department permission is needed for Training to say what is planned.
  if (session?.planned) {
    add({ dept: 'training', id: `session:${session.id}`, kind: 'proposal', own: true, action: 'start-workout', rev: `${session.fullMinutes || session.minutes || 0}|${session.started ? 's' : ''}${session.done ? 'd' : ''}`,
      label: session.done ? 'Today\'s gym session is done' : session.started ? 'A workout is in progress' : `Gym session planned, about ${session.minutes || session.fullMinutes || '?'} min`,
      task: { op: 'open-training', args: {}, minutes: session.minutes || session.fullMinutes || null, need: 'timed', expect: 'a saved workout', done: session.done ? `session:${session.id}` : null } });
  } else if (session !== undefined) add({ dept: 'training', id: 'no-session', kind: 'observation', own: true, status: 'not-applicable', label: 'No gym session planned today' });
  for (const a of also) {
    if (!a?.title) continue;
    const dept = a.kind === 'run' ? 'running' : 'rehab';
    add({ dept, id: `${a.kind}:${a.title}`, kind: 'proposal', own: true, action: a.kind === 'run' ? 'start-workout' : 'start-rehab', rev: a.done ? 'd' : 'p',
      label: a.done ? `${a.kind === 'run' ? 'Run' : 'Rehab'} done: ${a.title}` : `${a.kind === 'run' ? 'Run' : 'Rehab'} planned: ${a.title}`,
      task: { op: a.kind === 'run' ? 'open-run' : 'open-rehab', args: {}, need: 'timed', expect: a.kind === 'run' ? 'a saved run' : 'a saved rehab session', done: a.done ? `${a.kind}:${a.title}` : null } });
  }
  // Check-in: answered, or one short question, asked only while it can still shape a session that has not started.
  if (checkin) add({ dept: 'checkin', id: 'today', kind: 'observation', own: true, at: checkin.at, rev: String(checkin.at), value: checkin.level || 'answered', quality: 'reported', label: 'You answered today\'s check-in' });
  // Not asked while training is off: the answer could not change anything today, and a routine question never
  // stands in front of safety information.
  else if (checkin === null && session?.planned && !session.started && !session.done && f.exerciseOff !== true)
    add({ dept: 'checkin', id: 'ask', kind: 'check', own: true, label: 'How do you feel today? One tap shapes today\'s session.', task: { op: 'open-checkin', args: {}, minutes: 1, need: 'follow-up', expect: 'your answer' } });
  else if (checkin === null) add({ dept: 'checkin', id: 'none', kind: 'missing', own: true, status: 'unavailable', label: 'No check-in today' });
  // What the day plan already changed for today (js/brain-today.js): said as a fact, private details left out.
  const applied = (brain?.changes || []).filter(c => !c.undone && !c.private);
  if (applied.length) add({ dept: 'checkin', id: 'adjusted', kind: 'observation', own: true, rev: applied.map(c => `${c.setting}=${c.value}`).sort().join(','), value: applied.length, label: 'Today\'s session was adjusted from your check-in or records' });
  if (brain?.locked) add({ dept: 'coach', id: 'lock', kind: 'observation', own: true, value: true, label: 'Your coach set today\'s session' });
  if (f.timeChosen) add({ dept: 'schedule', id: 'minutes', kind: 'observation', own: true, rev: String(f.timeChosen), value: f.timeChosen, unit: 'min', quality: 'reported', label: `You chose about ${f.timeChosen} minutes for today` });

  // Joined-up facts: used only with the member's separate permission (js/twin-consent.js), refused otherwise.
  if (f.sleep) add({ dept: 'sleep', id: 'last-night', kind: 'observation', ...timed(f.sleep.at, now), rev: `${f.sleep.source || 'reported'}|${f.sleep.hours}|${f.sleep.at ?? ''}`, value: f.sleep.hours, unit: 'h', method: f.sleep.source || null, quality: f.sleep.source === 'recorded' ? 'measured' : 'reported', label: `Last night: ${hrs(f.sleep.hours)} (${SLEEP_SAID[f.sleep.source] || SLEEP_SAID.reported})` });
  else if (f.sleep === null) add({ dept: 'sleep', id: 'last-night', kind: 'missing', status: 'unavailable', label: 'No sleep recorded for last night' });
  if (Number.isFinite(f.meals) && f.meals > 0) add({ dept: 'food', id: 'meals', kind: 'observation', rev: String(f.meals), value: f.meals, quality: 'reported', label: `${f.meals} meal${f.meals === 1 ? '' : 's'} logged today` });
  else if (f.meals === 0 || f.meals === null) add({ dept: 'food', id: 'meals', kind: 'missing', status: 'unavailable', label: 'Nothing logged yet today (a missing log is not a missed meal)' });
  // QK brief 02 (25 Dec 2026): the next meal in the member's approved week. A plan, not something eaten; no food detail
  // beyond the dish name, and nothing about where the recipe came from beyond "a recipe you sent".
  if (f.plannedMeal?.title) add({ dept: 'food', id: 'planned-meal', kind: 'observation', rev: `${f.plannedMeal.name}|${f.plannedMeal.title}`, value: String(f.plannedMeal.title).slice(0, 60), quality: 'estimated', label: `${f.plannedMeal.name} in your week: ${String(f.plannedMeal.title).slice(0, 60)}${f.plannedMeal.fromShare ? ' (a recipe you sent)' : f.plannedMeal.qkVersion ? ' (QK version)' : ''}` });
  // Water: the amount she logged. A count put back to nothing is a real 0; no count at all is unknown, never 0.
  const ml = f.water ? (Number.isFinite(f.water.ml) ? f.water.ml : Number.isFinite(f.water.units) ? Math.round(f.water.units * WATER_UNIT_ML) : null) : null;
  if (ml != null && ml >= 0) add({ dept: 'hydration', id: 'water', kind: 'observation', ...timed(f.water.at, now), rev: `ml${ml}`, value: ml, unit: 'ml', quality: 'reported', label: ml ? `${ml} ml of water logged today` : 'Your water count is at 0 ml today' });
  else if (f.water === null) add({ dept: 'hydration', id: 'water', kind: 'missing', status: 'unavailable', atKnown: false, label: 'No water logged today, so how much you drank is unknown' });
  // 26 Dec 2026 (Mind and Twin brief, item 4): the time is when the rating shown was given (its change, if it was
  // changed); the first time is kept beside it. No time saved stays unknown, with a revision that never moves by itself.
  const moodAt = f.mood?.changedAt ?? f.mood?.at;
  if (f.mood) add({ dept: 'mind', id: 'mood', kind: 'observation', ...timed(moodAt, now), ...(Number.isFinite(f.mood.changedAt) && Number.isFinite(f.mood.at) ? { sampleAt: f.mood.at } : {}), rev: Number.isFinite(moodAt) ? String(moodAt) : 'time-unknown', value: f.mood.score, quality: 'reported', label: 'You rated your mood today' });
  else if (f.mood === null) add({ dept: 'mind', id: 'mood', kind: 'missing', status: 'unavailable', label: 'No mood rating today' });
  if (f.cycle && (f.cycle.held || f.cycle.hard)) add({ dept: 'cycle', id: 'today', kind: 'observation', own: true /* her named yes is asked in Cycle itself */, rev: `${f.cycle.held ? 'h' : ''}${f.cycle.hard ? 'd' : ''}`, value: f.cycle.held ? 'food-held' : 'harder-day', quality: 'reported',
    label: [f.cycle.held ? 'Food is at your everyday level for these days' : null, f.cycle.hard ? 'You logged a harder day' : null].filter(Boolean).join('. ') });
  return out;
}
