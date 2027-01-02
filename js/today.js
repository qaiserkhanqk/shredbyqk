// "Your next step": the one thing Today shows. Pure function, unit tested.
// The rule: never make the client choose between several things. Pick the single most useful action now,
// explain why in one line, and keep everything else one tap away in its tab.

import { nameInLine } from './name-line.js';
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// state: {
//   hour, weekday,                       current local time
//   plan: { days: [0..6] },              the client's training days (may be empty)
//   focus: 'train' | 'recover' | 'calm', what they said they want help with
//   readiness: 'go' | 'adjust' | 'recover' | null   (null = no check-in yet)
//   trainedToday, calmedToday, neverTrained (no real session yet: today counts as a training day),
//   rehab: null | { name, phase, phases, morningDue, doneToday (nothing more to offer), stoppedToday },
//   painDue: null | { area, held }, rehabEnded, gymLater   (js/pain-check.js; the rehab-only member's gym offer)
//   workout: { name, minutes, count },
// }
export function nextStep(s) {
  // A new client's first session is today, whatever the weekday: being told "rest day" on day 1 loses people.
  // A member with no training plan at all (General wellbeing; complete brief, stage 3) has no workout day: an empty
  // day list means "every day" only when a training plan exists.
  const planned = !s.noTraining && (!s.plan?.days?.length || s.plan.days.includes(s.weekday) || !!s.neverTrained);
  // 27 Dec 2026 (QK approved the flow): is there a gym session today? Someone who came for recovery has one only after they
  // added gym days; an empty week used to read as "every day", which is why Home stayed on "Start your recovery plan".
  const gym = planned && !s.rehabOnly && !s.startsTomorrow && (s.focus !== 'recover' || (!!s.plan?.days?.length && s.workout?.count > 0));
  const late = s.hour >= 21; // [J] 21:00 as "late" is a judgement about the evening, not a finding

  // A safety hold (illness, urgent bloods) beats everything, including a half-finished workout: no "Continue" or
  // "Train anyway" today. Rehab mobility stays available (ChatGPT review 02B, 2026-12-12).
  // 18 Dec 2026 (V300 audit, Phase 1): s.holdStrict is set when js/activity-gate.js restricts the day for a medical
  // reason (a rehab programme paused after a stopped session or a warning sign, an ill day, a plan pause). Then the app
  // suggests no alternative activity at all: no walk, no mobility. Only the person's physio or doctor decides that.
  if (s.hold) return {
    // 1 Jan 2027 (QK: "just write rest day"): the word only. recover marks a low check-in, so no file has to compare the words.
    kind: 'hold', eyebrow: 'Rest day', title: 'Rest today', strict: !!s.holdStrict, // 19 Dec 2026: js/todaycard.js reads it
    sub: `${s.hold} ${s.inProgress ? 'Today\'s workout is paused. ' : ''}${s.holdStrict ? '' : 'A walk or gentle mobility is plenty.'}${s.rehab?.morningDue ? ' Your rehab check is still in Rehab.' : ''}`,
    cta: s.holdGo ? 'See my result' : 'Calm now', go: s.holdGo || null, secondary: s.inProgress ? 'End workout' : null, // 28 Dec 2026: a blood result opens itself
  };
  // The rehab morning check comes after a safety hold, never before it: a due check used to take the Home slot and let
  // quick start offer "Start workout" on a held day (13 Dec 2026 review, client/findings.md first fix; 4,439 of 28,530).
  if (s.rehab?.morningDue) return {
    kind: 'rehab-morning', eyebrow: 'Rehab · quick check', title: `How does your ${nameInLine(s.rehab.name)} feel this morning?`,
    sub: 'Ten seconds. It tells QK whether yesterday\'s load was right.', cta: 'Check in',
  };
  // A workout started today and not finished: pick it up (Everfit's Continue / Cancel).
  if (s.inProgress) return {
    kind: 'continue', eyebrow: 'Workout in progress', title: s.workout?.name || 'Today\'s workout',
    sub: `${s.inProgress.done} of ${s.inProgress.total} sets done. Pick up where you left off.`, cta: 'Continue workout', secondary: 'End workout',
  };
  // The member was offered an easier day and chose the lighter workout: that is today's step, not a rest card (31 Dec 2026).
  const lighter = s.readiness === 'recover' && s.easierChosen && !s.rehab && gym ? 'adjust' : s.readiness;
  if (lighter === 'recover' && !s.trainedToday) return s.rehab && !s.rehab.doneToday ? {
    kind: 'rehab', recover: true, eyebrow: 'Rest day', title: `Gentle rehab: ${s.rehab.name}`,
    sub: 'Your check-in says rest today. Your rehab exercises are light enough to keep going.', cta: 'Start rehab',
  } : {
    kind: 'calm', recover: true, eyebrow: 'Rest day', title: 'Rest, breathe and recover',
    sub: 'Your check-in says your body needs a break. Five minutes of slow breathing is a calm way to start.', cta: 'Calm now', // 23 Dec 2026: was an uncited claim that breathing "helps it switch to recovery" (audit 2026-12-22 section 5)
  };
  if (s.trainedToday) return s.calmedToday || late ? {
    kind: 'done', eyebrow: 'Done for today', title: 'Well done. That\'s today\'s work.',
    sub: 'Rest is part of the plan. See you next session.', cta: 'See your progress', // 23 Dec 2026: was an uncited claim (audit section 5)
  } : {
    kind: 'calm', eyebrow: 'Done for today', title: 'Great session. Now wind down.',
    sub: 'Five minutes of slow breathing is a calm way to finish the day.', cta: 'Calm now', // 23 Dec 2026: was an uncited claim (audit section 5)
  };
  if (s.focus === 'calm' && !s.calmedToday && !planned) return {
    kind: 'calm', eyebrow: 'For you today', title: 'Five minutes of calm',
    // 22 Dec 2026 (five-star, Mind): faith content is opt-in, so the recitation and dua are named only when chosen (s.faith).
    sub: s.faith ? 'Slow breathing, a short recitation and a dua.' : 'Slow breathing, with a timer to follow.', cta: 'Calm now',
  };
  // Something hurts and the safety questions are not answered: they come before any training (js/pain-check.js).
  // Rehab only, no gym session: opening Rehab asks the same questions, so its own card leads.
  if (s.painDue && !(s.focus === 'recover' && !gym)) return {
    kind: 'pain-check', eyebrow: 'Before you train', title: s.painDue.held ? 'Check with your doctor or physio first' : `Quick check: your ${s.painDue.area.toLowerCase()}`,
    sub: s.painDue.held ? `Training waits until your ${s.painDue.area.toLowerCase()} has been checked.` : 'A few safety questions, then you can train.', cta: s.painDue.held ? 'Open' : 'Answer',
  };
  if (s.rehab?.stoppedToday && s.rehab.doneToday && !gym) return { // 29 Dec 2026: stopped is not "done"
    kind: 'done', eyebrow: 'Session stopped', title: 'Rest today', sub: 'See you tomorrow.', cta: 'See your progress',
  };
  if (s.rehab && s.rehab.doneToday && !gym) return {
    kind: 'done', eyebrow: 'Done for today', title: 'Today\'s rehab is done.', sub: 'See you tomorrow.', cta: 'See your progress',
  };
  if (s.rehab && !s.rehab.doneToday) return {
    kind: 'rehab', eyebrow: `Rehab · phase ${s.rehab.phase + 1} of ${s.rehab.phases}`, title: s.rehab.name,
    sub: gym ? 'Do your rehab first. Your workout is next.' : 'Today\'s exercises, about 15 minutes.', cta: gym ? 'Start' : 'Start rehab', then: gym ? s.workout?.name || 'your workout' : null, // one Start for both, in order (QK, 27 Dec 2026)
  };
  // Rehab only, and the programme has ended: offer the gym once, never start it for them.
  if (s.focus === 'recover' && !gym && s.rehabEnded) return s.gymLater ? {
    kind: 'calm', eyebrow: 'For you today', title: 'Five minutes of calm', sub: 'Slow breathing, with a timer to follow.', cta: 'Calm now',
  } : {
    kind: 'add-gym', eyebrow: 'Rehab done', title: 'Ready for the gym?', sub: 'Your rehab history stays.', cta: 'Add gym', secondary: 'Not yet',
  };
  if (s.focus === 'recover' && !gym) return {
    kind: 'rehab-start', eyebrow: 'Get started', title: 'Start your recovery plan',
    sub: 'Pick where it hurts. The app asks a few safety questions, then builds a step-by-step plan.', cta: 'Pick where it hurts',
  };
  if (gym) return {
    kind: 'workout', eyebrow: lighter === 'adjust' ? 'Today · go a bit lighter' : 'Today\'s workout', title: s.workout.name,
    sub: lighter !== s.readiness ? `${s.workout.count} exercises, lighter today.` : s.readiness === 'adjust' ? `Do about two-thirds of the sets today. ${s.workout.count} exercises.` : `${s.workout.count} exercises · ${s.workout.minutes} min${s.workout.cardio ? ` + ${s.workout.cardio} min cardio` : ''}`,
    cta: 'Start workout',
  };
  // 27 Dec 2026: the day they play another sport is not a rest day, and a switched plan starts tomorrow, as it said.
  if (s.playToday) return { kind: 'rest', eyebrow: 'Today', title: `${s.playToday} today`, sub: 'No gym today.', cta: 'Calm now', secondary: 'Train anyway', play: true };
  if (s.startsTomorrow) return { kind: 'rest', eyebrow: 'Today', title: 'Your new week starts tomorrow', sub: 'Rest, or a short walk.', cta: 'Calm now', secondary: 'Train anyway', play: true };
  const nextDay = [1, 2, 3, 4, 5, 6, 7].map(d => (s.weekday + d) % 7).find(d => s.plan.days.includes(d));
  return {
    kind: 'rest', eyebrow: 'Rest day', title: 'Rest day', // QK, 1 Jan 2027: "just write rest day"
    sub: `Next workout: ${DAY_NAMES[nextDay]}. If you want to move today, a short walk or a calm session is plenty. Missed a day? Your next session waits for you.`, cta: 'Calm now', secondary: 'Train anyway',
  };
}
