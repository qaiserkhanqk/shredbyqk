// Mind library: short tools, each with what it is, how long, the steps, and a "Why?" with a source that was opened.
// 23 Dec 2026 (software build-out, Mind). Pure: no screen, no storage. The screen is js/mind-lib-ui.js; multi-day paths
// are js/mind-paths.js; what is suggested first is js/mind-learn.js.
//
// WHAT THIS FILE NEVER DOES. It does not touch Help now, the care card, the PHQ-9 handling or any crisis wording
// (js/helpnow.js, js/mood.js, js/moodui.js). No tool here is offered as care for an illness: each is a self-help skill,
// and each says when to stop. Faith-based options stay opt-in (js/calm.js faithOn).
//
// SOURCES. Every entry below was looked up on PubMed on 23 Dec 2026 (title, journal, DOI and abstract as listed
// there). `found` is the abstract in our plain words, with its limits. A tool with no trial behind it says so: [J].

export const CHECKED = '2026-12-23';
export const SOURCES = Object.freeze({
  laborde2022: { cite: 'Laborde et al. 2022, Neurosci Biobehav Rev 138:104711', pmid: '35623448', doi: '10.1016/j.neubiorev.2022.104711',
    found: 'A review of 223 studies: slow breathing raised heart-rate variability during a session, straight after one, and after weeks of practice.' },
  fincham2023: { cite: 'Fincham et al. 2023, Sci Rep 13:432', pmid: '36624160', doi: '10.1038/s41598-022-27247-y',
    found: '12 randomised trials, 785 adults: breathing practice lowered self-reported stress a little. Most trials had some risk of bias.' },
  wang2024: { cite: 'Wang et al. 2024, Int J Nurs Stud 152:104694', pmid: '38281450', doi: '10.1016/j.ijnurstu.2024.104694',
    found: '12 randomised trials in 1,047 people with cancer: muscle relaxation training went with less fatigue and anxiety and better sleep. The certainty was low to very low, and the people studied were patients, not the general public.' },
  webster2025: { cite: 'Webster et al. 2025, BMJ Med 4:e001098', pmid: '40519356', doi: '10.1136/bmjmed-2024-001098',
    found: 'A review of 182 studies of relaxation methods in adults with raised blood pressure. Short-term results favoured several methods, muscle relaxation included. The authors rate the certainty very low.' },
  krzikalla2024: { cite: 'Krzikalla et al. 2024, Clin Psychol Eur 6(2):e12741', pmid: '39119056', doi: '10.32872/cpe.12741',
    found: 'A randomised trial: postponing worry to a set time for six days lowered worry in adults with generalised anxiety. A small study.' },
  ezawa2023: { cite: 'Ezawa & Hollon 2023, Psychotherapy 60(3):396-406', pmid: '36913269', doi: '10.1037/pst0000474',
    found: 'Four studies, 353 clients in therapy: more re-examining of thoughts in a session went with better results. Therapy with a trained person, not an app.' },
  ekers2014: { cite: 'Ekers et al. 2014, PLoS One 9(6):e100100', pmid: '24936656', doi: '10.1371/journal.pone.0100100',
    found: '26 randomised trials, 1,524 people with depression: planned, valued activity did better than control groups. Study quality was mostly low, and the trials used therapists.' },
  cuijpers2018: { cite: 'Cuijpers et al. 2018, Eur Psychiatry 48:27-37', pmid: '29331596', doi: '10.1016/j.eurpsy.2017.11.006',
    found: '30 randomised trials, 3,530 adults with depression: structured problem solving helped. In the best-run trials the effect was small.' },
  diniz2023: { cite: 'Diniz et al. 2023, Einstein (Sao Paulo) 21:eRW0371', pmid: '37585888', doi: '10.31744/einstein_journal/2023RW0371',
    found: '64 randomised trials: gratitude exercises went with better mood and fewer symptoms of anxiety and low mood. Effects were modest.' },
  scullin2018: { cite: 'Scullin et al. 2018, J Exp Psychol Gen 147(1):139-146', pmid: '29058942', doi: '10.1037/xge0000374',
    found: '57 adults in a sleep laboratory: five minutes writing tomorrow\'s to-do list at bedtime was followed by falling asleep sooner. One study, one night.' },
  trauer2015: { cite: 'Trauer et al. 2015, Ann Intern Med 163(3):191-204', pmid: '26054060', doi: '10.7326/M14-2841',
    found: '20 trials, 1,162 adults with long-term insomnia: a face-to-face course of sleep habits and thinking skills shortened the time to fall asleep by about 19 minutes and time awake in the night by about 26.' },
  steinmetz2024: { cite: 'Steinmetz et al. 2024, Clin Psychol Rev 114:102507', pmid: '39504928', doi: '10.1016/j.cpr.2024.102507',
    found: '80 studies, 15,351 people: of the parts of that course, limiting time in bed and "bed is for sleep" did the most. Sleep tips alone and relaxation alone showed no clear effect on their own.' },
  kyle2023: { cite: 'Kyle et al. 2023, Lancet 402:975-987', pmid: '37573859', doi: '10.1016/S0140-6736(23)00683-9',
    found: '642 adults with insomnia in English general practices: four nurse-led sessions of limiting time in bed lowered insomnia scores at 6 months more than a sleep-tips booklet.' },
  walsh2021: { cite: 'Walsh et al. 2021, Br J Sports Med (online 3 Nov 2020)', pmid: '33144349', doi: '10.1136/bjsports-2020-102025',
    found: 'An expert consensus on sleep in athletes: one fixed target for everyone is unlikely to fit; sleep advice should follow the person\'s own need.' },
  windred2024: { cite: 'Windred et al. 2024, Sleep 47(1)', pmid: '37738616', doi: '10.1093/sleep/zsad253',
    found: '60,977 adults wore a wrist device for a week: regular sleep and wake times went with lower risk of death over about 6 years, more strongly than sleep length did. It shows a link, not a cause.' },
});

/** Words this file's member text must never use (build brief). Checked by tests/mind-lib.test.mjs. */
export const BANNED = Object.freeze(['accurate', 'validated', 'diagnose', 'treat', 'cure', 'unlock', 'elevate', 'revolutionise', 'game-changer', 'streak']);

/** Seconds, and where each number comes from.
 *  tense / release: 5 s and 15 s [J]: a short squeeze and a longer release; no trial read here fixes the counts.
 *  breatheMin: 5 minutes, the Peace timer's own default (js/mind-winddown.js WIND.breatheMin). Not new.
 *  feel: 60 s to sit with one step of a written exercise [J]: long enough to write a line, short enough to keep moving. */
export const T = Object.freeze({ tense: 5, release: 15, breatheMin: 5, feel: 60 });

const PMR_PARTS = ['hands: make two fists', 'arms: bend the elbows and squeeze', 'shoulders: lift them to your ears', 'face: scrunch eyes and jaw gently', 'tummy: pull it in', 'legs: press the knees together', 'feet: curl the toes down'];
const step = (text, sec = 0) => Object.freeze({ text, sec });

/**
 * The tools. kind: 'timed' runs in the library's own guide; 'open' hands over to a tool the app already has
 * (open: 'calm' | 'worry' | 'ground' | 'gratitude' | 'journal' | 'winddown'); 'faith' shows only when she chose faith content.
 * when: the parts of the day it suits by default [J] (js/mind-learn.js). basis: 'cited' | 'judgement'.
 */
export const TOOLS = Object.freeze([
  { id: 'breath', name: 'Slow breathing', minutes: T.breatheMin, kind: 'open', open: 'calm', when: ['morning', 'day', 'evening', 'night'],
    what: 'Breathe at about six breaths a minute, with a longer breath out.',
    steps: [step('Sit or lie down. Rest a hand on your tummy.'), step('Breathe in through the nose for 4.'), step('Breathe out slowly for 6.'), step('Keep going for a few minutes. Stop if you feel dizzy.')],
    why: 'Slow breathing raises heart-rate variability while you do it, and can help you feel calmer. In trials the effect on stress was small.', sources: ['laborde2022', 'fincham2023'], basis: 'cited',
    stop: 'Stop and breathe normally if you feel dizzy or short of breath.' },
  { id: 'pmr', name: 'Muscle relaxation', minutes: 3, kind: 'timed', when: ['evening', 'night'],
    what: 'Squeeze one muscle group, then let it go. Work from hands to feet.',
    outline: ['Get comfortable. Breathe normally.', 'Tense one area for 5 seconds, then let go for 15.', 'Work through hands, arms, shoulders, face, tummy, legs and feet.', 'Finish by resting, with the whole body heavy.'],
    steps: [step('Sit or lie somewhere comfortable. Breathe normally.', 10), ...PMR_PARTS.flatMap(p => [step(`Tense your ${p}. Hold.`, T.tense), step('Let go. Notice the difference.', T.release)]), step('Rest. Let the whole body be heavy.', 20)],
    why: 'Tensing then releasing a muscle makes the release easier to feel. Trials in patients link it with less anxiety and better sleep, with low certainty. Results in healthy adults are less studied.', sources: ['wang2024', 'webster2025'], basis: 'cited',
    stop: 'Skip any area that is injured or painful. Squeeze gently, never to pain.' },
  { id: 'ground', name: '5-4-3-2-1 grounding', minutes: 1, kind: 'open', open: 'ground', when: ['morning', 'day', 'evening'],
    what: 'Name things you can see, touch, hear, smell and taste. It brings attention back to now.',
    steps: [step('5 things you can see.'), step('4 things you can touch.'), step('3 things you can hear.'), step('2 things you can smell.'), step('1 thing you can taste.')],
    why: 'A simple attention reset. It is widely taught, but we found no trial of this exact exercise, so this is our judgement.', sources: [], basis: 'judgement' },
  { id: 'worry', name: 'Worry time', minutes: 15, kind: 'open', open: 'worry', when: ['day', 'evening'],
    what: 'Park a worry now. Look at all of them in one short slot later.',
    steps: [step('When a worry shows up, write it down in a few words.'), step('Tell yourself: "Later, at my worry time."'), step('At the set time, read the list for 15 minutes.'), step('For each one: can I do something? If yes, plan one step. If no, let it rest.')],
    why: 'Putting worry off to a set time lowered worry in one small trial of adults with anxiety.', sources: ['krzikalla2024'], basis: 'cited' },
  { id: 'thought', name: 'Thought record', minutes: 6, kind: 'timed', journal: true, when: ['day', 'evening'],
    what: 'Catch one upsetting thought and look at it from both sides.',
    steps: [step('What happened? One line: where, when, who.', T.feel), step('What went through your mind? Write the thought as it came.', T.feel), step('How strong is the feeling, 0 to 10?', 20), step('What supports the thought? Facts only.', T.feel), step('What does not fit the thought? What would a friend point out?', T.feel), step('Write a fairer version of the thought.', T.feel), step('Rate the feeling again, 0 to 10.', 20)],
    why: 'Looking at a thought from both sides is a core skill in talking therapy. In therapy sessions, more of it went with better results. That was with a trained person, so results on your own may differ.', sources: ['ezawa2023'], basis: 'cited',
    stop: 'If the thought is about harming yourself, stop here and use Help now.' },
  { id: 'reframe', name: 'Three questions', minutes: 2, kind: 'timed', when: ['morning', 'day', 'evening'],
    what: 'A quick way to loosen a harsh thought.',
    steps: [step('What would I say to a friend who thought this?', 40), step('Is there another way to see it?', 40), step('What is one thing here I can do something about?', 40)],
    why: 'A short form of the thought record. The questions are ours; the idea of re-examining a thought comes from talking therapy.', sources: ['ezawa2023'], basis: 'judgement' },
  { id: 'activate', name: 'One small step', minutes: 5, kind: 'timed', when: ['morning', 'day'],
    what: 'When mood is low, doing comes before feeling like it. Pick one small thing and do it.',
    steps: [step('How is your mood right now, 0 to 10?', 15), step('Pick one small thing: move, tidy one spot, message someone, step outside, or something you used to enjoy.', 40), step('Make it tiny. Five minutes or less.', 20), step('Do it now, or say exactly when today.', 180), step('Rate your mood again. Any shift counts.', 15)],
    why: 'Planned activity that matters to you is a well-studied approach to low mood. The trials used therapists and many were small.', sources: ['ekers2014'], basis: 'cited' },
  { id: 'solve', name: 'Problem solving', minutes: 6, kind: 'timed', journal: true, when: ['day'],
    what: 'Turn one problem into one next step.',
    steps: [step('Name the problem in one sentence.', T.feel), step('What would "a bit better" look like?', T.feel), step('List every option you can think of. No judging yet.', 90), step('Pick the one that is most doable this week.', T.feel), step('Break it into the first small step. When will you do it?', T.feel), step('Later, check: did it help? If not, try the next option.', 30)],
    why: 'Structured problem solving helped adults with low mood in trials. In the best-run trials the effect was small.', sources: ['cuijpers2018'], basis: 'cited' },
  { id: 'gratitude', name: 'Three good things', minutes: 2, kind: 'open', open: 'gratitude', when: ['evening', 'night'],
    what: 'Write three things that went well today, however small.',
    steps: [step('Think back over today.'), step('Write three things that went well.'), step('For one of them, add why it happened.')],
    why: 'Gratitude exercises went with slightly better mood across many trials. The effects were modest.', sources: ['diniz2023'], basis: 'cited' },
  { id: 'values', name: 'What matters to me', minutes: 3, kind: 'timed', journal: true, when: ['morning'],
    what: 'Name what you care about, then one small act that fits it today.',
    steps: [step('Pick one area: family, health, faith, work, learning, friends or community.', 30), step('What kind of person do you want to be there? One line.', T.feel), step('What is one small act today that fits that?', T.feel), step('When will you do it?', 20)],
    why: 'A prompt to link today to what you care about. We found no trial of this exact exercise, so this is our judgement.', sources: [], basis: 'judgement' },
  { id: 'winddown', name: 'Wind-down routine', minutes: 12, kind: 'open', open: 'winddown', when: ['evening', 'night'],
    what: 'Lights low, tomorrow\'s list, slow breathing, phone down.',
    steps: [step('Dim the lights. Phone on Do Not Disturb.'), step('Write tomorrow\'s list: each thing and its first small step.'), step('Five minutes of slow breathing.'), step('Phone on charge, away from the bed if you can.')],
    why: 'Writing tomorrow\'s to-do list at bedtime was followed by falling asleep sooner in one small study. The order of the steps is ours.', sources: ['scullin2018'], basis: 'cited' },
  { id: 'dhikr', name: 'Dhikr with slow breathing', minutes: T.breatheMin, kind: 'faith', open: 'calm', when: ['morning', 'evening', 'night'],
    what: 'The Peace timer with the faith content you chose.',
    steps: [step('Open Peace.'), step('Breathe slowly with the words you chose.')],
    why: 'The breathing is the same slow breathing as above. The faith content is your own choice and can be turned off in Peace.', sources: ['laborde2022'], basis: 'cited' },
].map(t => Object.freeze({ ...t, steps: Object.freeze(t.steps), sources: Object.freeze(t.sources), when: Object.freeze(t.when) })));

export const toolById = id => TOOLS.find(t => t.id === id) || null;
/** The tools to list for this person. The faith tool shows only when she has chosen faith content (opt-in). */
export const toolsFor = ({ faith = false } = {}) => TOOLS.filter(t => t.kind !== 'faith' || faith);
/** Seconds the timed guide runs for (0 for a tool with no timed steps). */
export const guideSeconds = t => (t?.steps || []).reduce((a, s) => a + (s.sec || 0), 0);
/** "about N min", from the tool's own figure. */
export const lengthLabel = t => `about ${t.minutes} min`;
/** The "Why?" fold as plain lines: the reason, then each source with what it found. */
export function whyLines(t) {
  const out = [t.why];
  for (const k of t.sources) { const s = SOURCES[k]; if (s) out.push(`${s.cite} (PMID ${s.pmid}). ${s.found}`); }
  if (t.basis === 'judgement') out.push('Marked as our judgement: no study of this exact exercise was found.');
  return out;
}

/* ---------- The timed guide (pure state machine; the screen only draws it) ---------- */
/** A fresh run of a tool. */
export const guideStart = (id, now = Date.now()) => { const t = toolById(id); return t ? { id, i: 0, at: now, stepAt: now, paused: null, done: false } : null; };
/** Where the run is: { step, i, n, left (seconds left on a timed step, else null), done }. */
export function guideView(run, now = Date.now()) {
  const t = toolById(run?.id); if (!t) return null;
  const s = t.steps[Math.min(run.i, t.steps.length - 1)], ref = run.paused ?? now;
  const left = s.sec ? Math.max(0, Math.ceil(s.sec - (ref - run.stepAt) / 1000)) : null;
  return { tool: t, step: s, i: run.i, n: t.steps.length, left, done: !!run.done, paused: run.paused != null };
}
/** Move on one step (her tap, or the timer). The last step ends the run. */
export function guideNext(run, now = Date.now()) {
  const t = toolById(run?.id); if (!t || run.done) return run;
  return run.i >= t.steps.length - 1 ? { ...run, done: true, paused: null } : { ...run, i: run.i + 1, stepAt: now, paused: null };
}
export const guideBack = (run, now = Date.now()) => (!run || run.done || run.i === 0 ? run : { ...run, i: run.i - 1, stepAt: now, paused: null });
/** Pause keeps the seconds left; resume carries on from them. */
export const guidePause = (run, now = Date.now()) => (!run || run.done || run.paused != null ? run : { ...run, paused: now });
export const guideResume = (run, now = Date.now()) => (!run || run.paused == null ? run : { ...run, stepAt: run.stepAt + (now - run.paused), paused: null });
/** Timer tick: a timed step that has run out moves on by itself; an untimed step waits for her tap. */
export function guideTick(run, now = Date.now()) {
  const v = guideView(run, now); if (!v || v.done || v.paused) return run;
  return v.left === 0 ? guideNext(run, now) : run;
}
