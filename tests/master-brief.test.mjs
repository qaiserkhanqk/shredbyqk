// Master brief (13 Dec 2026), the appendix diagnostics turned into permanent assertions. Synthetic records only.
// Run: TZ=Asia/Dubai node tests/master-brief.test.mjs  (also passes in Asia/Karachi)
import * as W from '../js/worklog.js';
import * as S from '../js/supplements.js';
import * as B from '../js/bloodsplan.js';
import * as BS from '../js/brain-signals.js';
import * as T from '../js/brain-today.js';
import * as H from '../js/family.js';
import * as Q from '../js/quickstart.js';
import * as L from '../js/laterq.js';
import * as A from '../js/personal-model-app.js';
import * as K from '../js/askbudget.js';
import * as PM from '../js/personal-model.js';
import * as G from '../js/gait.js';
import * as HR from '../js/hear.js';
import * as LN from '../js/localnotify.js';
import * as AD from '../js/adapt.js';
import * as NU from '../js/nutrition.js';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const day = '2026-12-13', at = hh => Date.parse(`${day}T${hh}:00`), D = 864e5;
const set = (st, t, ex = 'squat') => ({ ...st, at: t, ex, reps: 8, kg: 40 });

// --- Workouts: two the same day, and one across midnight -------------------------------------------------------
{
  const first = { start: at('17:00') }, second = { start: at('17:45') };
  const sess = [set(W.workoutStamp(first), at('17:02'))];
  W.workoutStamp(second);
  const rows = (s, w, t) => W.exerciseRows(W.forWorkout(s, w, t), 'squat', { sets: 3, kg: 40, reps: 8 }, { now: t, since: W.workoutSince(w, t) });
  ok('a second squat workout the same day starts clean', rows(sess, second, second.start).doneCount === 0);
  ok('…its first row is not ticked', rows(sess, second, second.start).rows[0].done === false);

  const late = { start: at('23:52') }, lateSets = [set(W.workoutStamp(late), at('23:54'))];
  ok('a set at 23:54 counts at 23:59', rows(lateSets, late, at('23:59')).doneCount === 1);
  ok('…and is still there at 00:03, by workout identity', rows(lateSets, late, at('00:03') + D).doneCount === 1, rows(lateSets, late, at('00:03') + D));
  const yesterday = [set({}, at('10:00') - D)];
  ok('a set from yesterday\'s separate workout is not counted as done in tonight\'s', rows([...yesterday, ...lateSets], late, at('00:03') + D).doneCount === 1);
  const next = { start: at('08:00') + D }; W.workoutStamp(next);
  ok('the next morning\'s workout starts clean and shows last night\'s set as Previous',
    rows(lateSets, next, next.start).doneCount === 0 && rows(lateSets, next, next.start).rows[0].prev?.kg === 40, rows(lateSets, next, next.start).rows[0]);
}

// --- Blood results and supplements (vitamin D against a printed 50–125 nmol/L) ---------------------------------
{
  const N = at('20:00');
  const blood = (si, days = 1, id = 'vitd', lo = 50, hi = 125, unit = 'nmol/L') => ({ id, at: N - days * D, si, lo, hi, unit });
  // 13 Dec 2026 review (clinical.md medication): unanswered is not "none"; `confirmed` is the explicit answer a dose needs.
  const run = (records, age, flags = [], confirmed = false) => {
    const person = { profile: { age, sex: 'female', healthFlags: flags }, longevity: { bloods: records }, ...(confirmed ? { food: { supp: { flags: [], confirmedNone: true } } } : {}) };
    B.update(person, N);
    const signals = B.getBloodsSignals(person, N);
    const cards = S.fromBloods(signals.filter(v => v.id !== 'ferritin'), S.contextOf(person));
    const guide = S.guide({ age, flags, confirmedNone: confirmed, vitD: records.filter(r => r.id === 'vitd').at(-1)?.si ?? null });
    const d = T.decideToday(person, { now: N, bloods: BS.normBloods(BS.bloodsForBrain(signals, 'female')) });
    return { signals, cards, guide, rules: d.changes.map(c => c.rule), sync: B.forSync(person).results.map(x => x.rule) };
  };
  const age0 = run([blood(30)], null);
  ok('age unknown, low vitamin D: food card, no supplement dose', age0.cards.length === 1 && !age0.cards[0].supplement && /pharmacist/.test(age0.cards[0].line), age0.cards);
  ok('…and the guide marks every item "ask first"', age0.guide.items.length > 0 && age0.guide.items.every(i => i.askFirst), age0.guide.items.map(i => [i.id, i.askFirst]));
  const meds = run([blood(30)], 31, ['meds']);
  ok('medicine declared, low vitamin D: card without a dose', meds.cards.length === 1 && !meds.cards[0].supplement, meds.cards);
  ok('…and the guide agrees ("ask first" on every item), so Bloods and Food never disagree', meds.guide.items.every(i => i.askFirst));
  const unconfirmed = run([blood(30)], 31);
  ok('adult, nothing ticked but not confirmed, low vitamin D: food card, no dose, guide "ask first" (13 Dec 2026 review)', unconfirmed.cards.length === 1 && !unconfirmed.cards[0].supplement && unconfirmed.guide.items.every(i => i.askFirst));
  const adult = run([blood(30)], 31, [], true);
  ok('adult, confirmed no conditions and no medicines, low vitamin D: a dose within the limit and no "ask first"', !!adult.cards[0]?.supplement && adult.guide.items.every(i => !i.askFirst));
  const stale = run([blood(30, 390)], 31);
  ok('a 390-day-old result: a retest card, no supplement, no food change', stale.cards.length === 1 && stale.cards[0].kind === 'retest' && !stale.cards[0].supplement && !stale.cards[0].food.length, stale.cards);
  ok('…marked due for a retest', stale.signals[0].retestDue === true && stale.signals[0].stale === true);
  ok('…and no daily plan change from it', !stale.rules.some(r => /^bloods\./.test(r)), stale.rules);
  const down = run([blood(180, 50), blood(90)], 31);
  ok('180 → 90 nmol/L: never "up from", says "down from 180"', !down.cards.some(c => /up from/.test(c.why)) && down.cards.every(c => !c.why || /down from 180/.test(c.why)), down.cards.map(c => c.why));
  ok('…and no "step down / stop" card that assumes a supplement was taken', !down.cards.some(c => c.kind === 'stepdown' || /\bstop\b/i.test(c.line || '')), down.cards);
  const inRange = run([blood(60)], 31);
  ok('60 nmol/L inside 50–125: no card, no plan change', !inRange.cards.length && !inRange.rules.some(r => /^bloods\./.test(r)));
  const iron = run([blood(18, 1, 'ferritin', 30, 400, 'µg/L')], 31);
  ok('ferritin 18 stays private: no supplement card, no plan change, nothing synced', !iron.cards.length && !iron.rules.length && !iron.sync.length, iron);
  const kid = run([blood(180)], 16);
  ok('under 18, high: doctor card, no supplement', kid.cards.every(c => !c.supplement) && kid.rules.includes('safety.doctor-flag'));
}

// --- Family history -----------------------------------------------------------------------------------------------
{
  const t = H.tile({ profile: { age: 31 }, family: { kept: true, status: 'reported', rows: [{ k: 'bp', who: 'mother' }, { k: 'heart', who: 'mother' }] } });
  ok('one mother with two conditions is "2 entries", never "2 relatives"', t.value === '2' && /entries/.test(t.unit) && !/relative/.test(t.unit), t);
}

// --- Quick start: what was said is what happens today -------------------------------------------------------------
{
  const p = s => Q.parse(s);
  ok('"No gym today, just a 10 minute walk" → a 10-minute walk today', (r => r.intent === 'move' && r.mins === 10 && r.scope === 'today')(p('No gym today, just a 10 minute walk')), p('No gym today, just a 10 minute walk'));
  ok('"Aaj gym nahi, sirf 10 minute walk" → the same', (r => r.intent === 'move' && r.mins === 10 && r.scope === 'today')(p('Aaj gym nahi, sirf 10 minute walk')));
  ok('Urdu script with Urdu digits: "آج ۱۰ منٹ چہل قدمی" → a 10-minute walk', (r => r.intent === 'move' && r.mins === 10)(p('آج ۱۰ منٹ چہل قدمی')));
  ok('"Usually I train 45 minutes, today only 10 minutes" → 10 today, never saved as a standing 45', (r => r.mins === 10 && r.scope === 'today')(p('Usually I train 45 minutes, today only 10 minutes')));
  ok('"usually 45 minutes" on its own is still a standing preference', p('usually 45 minutes').scope === 'standing');
  ok('time alone does not choose a workout ("10 minutes before a meeting")', p('I have 10 minutes before a meeting').intent === null && p('I have 10 minutes before a meeting').beforeWork);
  ok('pain is flagged, so the screen does not auto-start a workout', p('I have knee pain, 20 minutes for a workout').pain === true);
  ok('"walk to the gym and lift" is still strength', p('walk to the gym and lift for 30 minutes').intent === 'strength');
  ok('Remember off keeps nothing; Remember on keeps one stated example, never the words', Q.observation({ intent: 'move', mins: 10 }, false) === null && !('text' in (Q.observation({ intent: 'move', mins: 10, scope: 'today' }, true) || {})));
  ok('a one-off walk card shows a walk and nothing about attendance', (c => c.start === 'walk' && !/every|streak|missed/i.test(c.line + c.why))(Q.card({ intent: 'move', mins: 10 })));
}

// --- Optional questions: one shared allowance across Home and "Did you train?" -----------------------------------
{
  const N = at('20:00');
  const ctx = { profile: { signedUp: true, age: 30, quickStart: N }, area: 'physical' };
  const S0 = { ...ctx, plan: { days: [0, 1, 2, 3, 4, 5, 6], time: '08:00' }, sessions: [], prefs: {} };
  let st = {}, shownDays = 0, both = 0, dayOne = 0;
  for (let i = 0; i < 14; i++) {
    const t = N + i * D, d = L.dayKey(new Date(t));
    const tr = A.trainAsk(S0, t), trOk = tr && K.allowed(S0, 'trainAsk', t).ok; if (trOk) K.shown(S0, 'trainAsk', t);
    const q = L.next(ctx, st, d), qOk = q && !tr && K.allowed(S0, 'later:' + q.id, t).ok; if (qOk) { K.shown(S0, 'later:' + q.id, t); st = L.answered(st, q.id, { skip: true, today: d, now: t }); }
    if (tr && !trOk) A.askLater(S0, tr.day, t); else if (tr) A.askLater(S0, tr.day, t); // declines everything
    if (trOk || qOk) shownDays++; if (trOk && qOk) both++; if (i === 0 && (trOk || qOk)) dayOne++;
  }
  ok('14 evenings, declining everything: nothing on day one', dayOne === 0);
  ok('…never two optional questions on the same day', both === 0);
  ok('…and at most one a day in all', shownDays <= 13, shownDays);
  const S1 = { profile: { quickStart: N - 5 * D }, prefs: { askNone: true } };
  ok('the zero option stops every optional question', !K.allowed(S1, 'trainAsk', N).ok && !K.allowed(S1, 'later:sleep', N).ok);
  const S2 = { profile: { quickStart: N - 5 * D }, prefs: {} }; K.mute(S2, 'later:diet');
  ok('a muted topic is never asked; others still can be', !K.allowed(S2, 'later:diet', N).ok && K.allowed(S2, 'later:sleep', N).ok);
  const S3 = { profile: { quickStart: N - 5 * D }, prefs: {} }; K.shown(S3, 'later:sleep', N - 3 * D);
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
  ok('weekly limit (on by default): one in any 7 days; switched off, one a day', !K.allowed(S3, 'trainAsk', N).ok && K.allowed(S3, 'trainAsk', N, { flags: { weekly: false } }).ok);
  ok('the ledger keeps topic and time only, never the question or the answer', Object.keys(S3.askLog[0]).sort().join() === 'at,day,topic');
}

// --- Prediction: unanswered days never make the app more confident ------------------------------------------------
{
  const out = [1, .5, .2, 0].map(rate => {
    const m = PM.newModel(null);
    for (let i = 0; i < 100; i++) {
      const d = new Date(Date.UTC(2026, 5, 1 + i)).toISOString().slice(0, 10);
      const status = i % 5 < 3 ? 'completed' : Math.floor(i / 5) % 10 < rate * 10 ? 'missed' : 'unknown';
      PM.observe(m, d, { opps: [{ id: d, slot: 'am', status }] });
    }
    return PM.predict(m, '2026-09-09', 'am');
  });
  ok('60 of 100 done, every miss logged: about 0.59', Math.abs(out[0].p - 0.59) < 0.03, out[0]);
  ok('half the misses unanswered: never above the all-logged figure', out[1].p == null || out[1].p <= out[0].p + 0.02, out[1]);
  ok('most misses unanswered: a summary, not a number', out[2].state === 'descriptive' && out[3].state === 'descriptive' && out[2].p == null, [out[2], out[3]]);
  ok('the summary does not ask for more logging', !/log more|please log|remember to log/i.test(out[2].text || ''));
  ok('every number carries how much is known (coverage)', out[0].coverage === 1 && out[1].coverage === 0.8);
}

// --- Gait: the neutral walker is not flagged; one-legged views stay unilateral ------------------------------------
{
  const run = (v, scale) => G.analyseGait(Array.from({ length: 240 }, (_, i) => {
    const a = G.simulateWalker(i / 30, { asym: false, farVis: v }), b = G.simulateWalker(i / 30, { asym: true, farVis: v });
    return { t: i * 1000 / 30, px: a.map((p, j) => p ? { ...p, x: p.x + (b[j].x - p.x) * scale, y: p.y + (b[j].y - p.y) * scale } : p) };
  }), { mode: 'walk' });
  const neutral = run(1, 0), strong = run(1, 1), oneLeg = run(0.4, 1);
  // Changed 13 Dec 2026 (review, movement.md / tests/review-1212.test.mjs): this walker's stance reads 67/67%, outside the
  // displayed 57–65% reference. A value outside the shown range is never next to an all-clear; it gets the camera-margin
  // note instead. Whether the 3-point margin is right is open for a measurement reviewer.
  ok('neutral simulated walker: only the camera-margin stance note, no "balanced" all-clear', neutral.findings.length === 1 && /camera margin/.test(neutral.findings[0].title) && !neutral.findings.some(f => /Balanced/.test(f.title)), neutral.findings.map(f => f.title));
  ok('pronounced synthetic difference: right-side hip and uneven steps found', strong.findings.some(f => /hip extension \(right/i.test(f.title)) && strong.findings.some(f => /Uneven steps/.test(f.title)));
  ok('far leg hidden: no left/right conclusion, one recapture cue', oneLeg.legs !== 'both' && !oneLeg.findings.some(f => /Uneven|right side/.test(f.title)) && oneLeg.findings.some(f => /Only your/.test(f.title)));
}

// --- Being heard: the eight acceptance conversations (state changes, not only replies) ---------------------------
{
  const N = at('20:00'), said = (S, text) => { const it = HR.classify(text); return { it, r: HR.apply(S, it, N) }; };
  const base = () => ({ profile: { quickStart: N - 10 * D }, prefs: {} });

  let S1 = base(), x = said(S1, "Work was awful. Please don't give me advice.");
  ok('"…don\'t give me advice" → listening today, a short acknowledgement, no task or tip', x.it?.kind === 'listen' && /I'm listening/.test(x.r.reply) && !/try|tip|should|remind/i.test(x.r.reply));
  ok('…no optional question for the rest of today', !K.allowed(S1, 'trainAsk', N + 60e3).ok && K.allowed(S1, 'trainAsk', N + D).why !== 'listening');
  ok('…nothing about the feeling is stored', !JSON.stringify(S1).includes('awful'));

  x = said(base(), 'I missed a week. I feel like I failed.');
  ok('"I missed a week…" → no catch-up or streak language, nothing changed', x.it?.kind === 'restart' && /pick up from today/.test(x.r.reply) && !/streak|catch up|make up/i.test(x.r.reply) && !x.r.changed.length);

  const p10 = Q.parse('I only have 10 minutes before work. No gym.');
  ok('"10 minutes before work. No gym." → ten minutes today, no strength forced, weekly defaults untouched', p10.mins === 10 && p10.scope === 'today' && p10.intent !== 'strength' && p10.beforeWork);

  let S4 = base(); x = said(S4, 'I told you I hate running.');
  ok('"I told you I hate running" → saved as a standing "no running", and the reply owns the mistake', x.it?.kind === 'avoid' && HR.avoids(S4, 'running') && /^I got that wrong/.test(x.r.reply));
  ok('…Undo puts it back', HR.revert(S4, x.r.undo) && !HR.avoids(S4, 'running'));

  let S5 = { ...base(), food: { weights: [{ at: N - 20 * D, kg: 70 }] } }; x = said(S5, 'Stop asking me about my weight.');
  ok('"Stop asking me about my weight" → weight check-ins muted, history kept', x.it?.kind === 'mute' && HR.muted(S5, 'weight') && S5.food.weights.length === 1 && /turned off weight check-ins/.test(x.r.reply));
  ok('…and the 09:00 check-in notice plan is empty when muted', LN.checkinPlan(N + D, { off: HR.muted(S5, 'weight') }).length === 0);

  x = said(base(), "I'm fasting today and only want a quiet break.");
  ok('"fasting… quiet break" → opens the quiet break only; no workout, food or fasting schedule saved', x.it?.kind === 'quiet' && x.r.open === 'calm' && !x.r.changed.length && x.r.reply === 'A quiet break it is.');

  let S7 = base(); x = said(S7, 'I like the breathing exercise, but please leave faith out of it.');
  ok('"leave faith out of it" → secular calm on, faith options still available to choose', x.it?.kind === 'secular' && S7.prefs.secularCalm === true && /secular/.test(x.r.reply));

  x = said(base(), 'I want to talk to someone real.');
  ok('"talk to someone real" → shows human support options, sends nothing', x.it?.kind === 'human' && x.r.open === 'support' && /Nothing is sent/.test(x.r.reply));

  ok('ordinary messages are left to the usual chat', HR.classify('What should I eat after training?') === null && HR.classify('Squats today were heavy') === null);
}

// --- Gain goal: progression ends with a choice, not a drift -------------------------------------------------------
{
  const N = at('09:00'), P = { sex: 'male', age: 30, heightCm: 178, weightKg: 70, activity: 'moderate', dietGoal: 'gain' };
  const series = (from, perWeek, weeks) => Array.from({ length: weeks * 7 }, (_, i) => ({ at: N - (weeks * 7 - 1 - i) * D, kg: Math.round((from + perWeek * i / 7) * 10) / 10 }));
  const ev = (weights, adapt = {}, extra = {}) => AD.evaluate({ weights, goal: 'gain', target: NU.targets(P), adapt, avgSteps: 6000, now: N, ...extra });
  const long = series(70, 0.3, 16), early = series(70, 0.3, 6);
  ok('16 weeks of gaining (+6%): the check-in asks keep gaining or hold', ev(long).kind === 'gain-review', ev(long).kind);
  ok('6 weeks in: no review yet', ev(early).kind !== 'gain-review');
  ok('a set goal weight reached: asked straight away', ev(early, {}, { goalKg: 71 }).kind === 'gain-review');
  const prof = { ...P }, adapt = {}, d = ev(long);
  AD.applyChoice({ profile: prof, adapt, decision: d, choiceId: 'hold', now: N });
  ok('"Hold this weight" moves to maintenance calories (not the surplus)', prof.dietGoal === 'maintain' && prof.kcalAdjust === 0 && NU.targets(prof).kcal < NU.targets(P).kcal, [NU.targets(prof).kcal, NU.targets(P).kcal]);
  const a2 = {}; AD.applyChoice({ profile: { ...P }, adapt: a2, decision: d, choiceId: 'keepgain', now: N });
  ok('"Keep gaining" is respected for 12 weeks', ev(long, a2).kind !== 'gain-review' && a2.gainAck === N);
}

// --- "I hate running" reaches the programme, not only suggestions ------------------------------------------------
{
  const { LIB: L } = await import('../js/library.js'); const PE = await import('../js/personal.js');
  const items = [['squat', 3, '8', 90], ['runEasy', 1, '20 min', 0]];
  const day = PE.personalDay(items, L, { have: null, avoid: PE.expandAvoid(['running'], L) });
  const ids = day.items ? day.items.map(x => x[0]) : day.map(x => x[0]);
  ok('"I hate running": a run in the plan is swapped for something else', !ids.includes('runEasy') && ids.includes('squat'), ids);
  ok('…but not when they chose a running plan', PE.expandAvoid(['running'], L, { runningPlan: true }).length === 0);
  ok('…and other avoided exercises are kept', PE.expandAvoid(['running', 'deadlift'], L).includes('deadlift'));
}

console.log(fail ? `master-brief: ${fail} of ${pass + fail} FAILED` : `master-brief: all ${pass} pass`);
process.exit(fail ? 1 : 0);
