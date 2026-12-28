// Lift comparisons, walking journeys and the post-workout reward loop: arithmetic, honesty and rotation.
// Run: node tests/reward-loop.test.mjs
import { OBJECTS, countOf, candidates, pick, biggest, remember, phrase, MAX_COUNT } from '../js/lift-compare.js';
import { walkKcal, JOURNEYS, kmFromSteps, stepLengthM, stepTotals, journeyProgress, crossed, walkSummary } from '../js/walk-rewards.js';
import { buildRewards, STREAK_BADGES } from '../js/reward-loop.js';
import { equivalent } from '../js/volume.js';

let fails = 0;
const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${JSON.stringify(got)}`}`); if (!ok) fails++; };

// ---- Data: every object has a positive weight, a source and words; sorted lightest first; ids unique.
check('every object has a weight, words, region and a source', OBJECTS.every(o => o.kg > 0 && o.one && o.many && ['ae', 'pk', 'world'].includes(o.region) && o.source.length > 20), OBJECTS.filter(o => !(o.source?.length > 20)).map(o => o.id));
check('objects are sorted lightest first', OBJECTS.every((o, i) => !i || OBJECTS[i - 1].kg < o.kg));
check('ids are unique', new Set(OBJECTS.map(o => o.id)).size === OBJECTS.length);
check('at least half the objects are UAE or Pakistan', OBJECTS.filter(o => o.region !== 'world').length * 2 >= OBJECTS.length);
// The heavy end of each published range is used (so the count understates). Spot-check the ranges we sourced.
const HEAVY_END = { camel: 600, piano: 500, mehran: 660, f1: 800, patrol: 2830, elephant: 6900, bigBen: 13700, whaleHeart: 200, cd70: 90, aquarium: 245614, a380: 285000, blueWhale: 181000 };
for (const [id, kg] of Object.entries(HEAVY_END)) check(`${id} uses the heavy end of its source (${kg} kg)`, OBJECTS.find(o => o.id === id)?.kg === kg, OBJECTS.find(o => o.id === id)?.kg);

// ---- Arithmetic and "never exaggerate" for every object across a sweep of totals.
let worst = null;
for (let kg = 1; kg <= 3_000_000; kg = Math.ceil(kg * 1.07)) {
  for (const c of candidates(kg)) {
    if (c.count * c.obj.kg > kg + 1e-9) worst = { kg, id: c.obj.id, count: c.count };
    if (c.count < 1 || c.count > MAX_COUNT) worst = { kg, id: c.obj.id, count: c.count, why: 'range' };
    const exact = kg / c.obj.kg, step = exact < 10 ? 0.5 : 1;
    if (exact - c.count >= step) worst = { kg, id: c.obj.id, count: c.count, why: 'rounded down too far' };
  }
}
check('no count ever claims more than was lifted, and rounding is down by less than one step', worst === null, worst);
check('2 camels needs at least 1,200 kg', countOf(1199, OBJECTS.find(o => o.id === 'camel')) === 1.5 && countOf(1200, OBJECTS.find(o => o.id === 'camel')) === 2);
check('not even one: no comparison', countOf(19, OBJECTS[0]) === 0 && pick(19) === null && biggest(10) === null);
check('no fractions of landmarks: the aquarium panel only from 245,614 kg', !candidates(245613).some(c => c.obj.id === 'aquarium') && candidates(245614).some(c => c.obj.id === 'aquarium'));
check('phrases read right', phrase(1, OBJECTS.find(o => o.id === 'camel')) === 'a fully grown camel' && phrase(2.5, OBJECTS.find(o => o.id === 'camel')) === '2.5 fully grown camels' && phrase(2, OBJECTS.find(o => o.id === 'bigBen')) === "2 × Big Ben's Great Bell");

// ---- Rotation: varied, avoids recent ones, favours UAE/PK, deterministic.
const shown = new Set(); for (let s = 0; s < 40; s++) shown.add(pick(5000, { seed: s }).id);
check('5,000 kg rotates through several different objects', shown.size >= 4, [...shown]);
let recent = [], repeats = 0, prev = null;
for (let s = 0; s < 30; s++) { const r = pick(5000, { seed: s, recent }); if (r.id === prev) repeats++; prev = r.id; recent = remember(recent, r.id); }
check('back-to-back workouts never repeat the same object (when others fit)', repeats === 0, repeats);
check('remember keeps the last 5', remember(['a', 'b', 'c', 'd', 'e'], 'f').join() === 'b,c,d,e,f');
let local = 0, total = 0; for (let s = 0; s < 400; s++) { const r = pick(20000, { seed: s }); total++; if (r.thing.region !== 'world') local++; }
check('UAE and Pakistan objects come up more than half the time', local / total > 0.5, local / total);
check('same inputs, same pick', pick(3000, { seed: 9 }).id === pick(3000, { seed: 9 }).id);
check('avoid list is honoured', pick(5000, { seed: 1, avoid: candidates(5000).map(c => c.obj.id).slice(1) }).id === candidates(5000)[0].obj.id);
check('volume.equivalent uses the honest list (1,420 kg → 1.5 F1 cars, the biggest that fits)', equivalent(1420)?.text === '1.5 Formula 1 cars, drivers included', equivalent(1420));

// ---- Walking.
check('step length is 40% of height, 0.65 m without one', stepLengthM(180) === 0.72 && stepLengthM(null) === 0.65 && stepLengthM(40) === 0.65);
check('10,000 steps at 180 cm ≈ 7.2 km', Math.abs(kmFromSteps(10000, 180) - 7.2) < 1e-9);
check('journeys are sorted, sourced, and Lahore to Islamabad uses the longer 375 km', JOURNEYS.every((j, i) => j.source && (!i || JOURNEYS[i - 1].km < j.km)) && JOURNEYS.find(j => j.id === 'lhrIsb').km === 375);
const jp = journeyProgress(200);
check('200 km: past Dubai to Abu Dhabi, 53% of Lahore to Islamabad', jp.done.at(-1).id === 'dxbAuh' && jp.next.id === 'lhrIsb' && jp.pct === 53, jp);
check('374.9 km has not reached Islamabad; 375 has', !journeyProgress(374.9).done.some(j => j.id === 'lhrIsb') && journeyProgress(375).done.some(j => j.id === 'lhrIsb'));
check('crossing Islamabad today is reported once', crossed(370, 380).map(j => j.id).join() === 'lhrIsb' && crossed(380, 390).length === 0);
check('laps of Karachi to Lahore beyond the last journey', crossed(2790, 2810).some(j => /2 times/.test(j.name)));
const NOW = new Date(2026, 11, 4, 18).getTime(), store = {};
for (let i = 0; i < 20; i++) { const d = new Date(2026, 11, 4 - i); store[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`] = i === 0 ? 12000 : 8000; }
store['2027-01-01'] = 99999; // a future day is ignored
const t = stepTotals(store, NOW);
check('totals: today, month, lifetime; future days ignored', t.today === 12000 && t.lifetime === 12000 + 19 * 8000 && t.month === 12000 + 3 * 8000 && t.tenKDays === 1, t);
const ws = walkSummary(store, 175, NOW);
check('walk summary: first 10,000-step day and best day badges', ws.badges.map(b => b.name).join() === 'First 10,000-step day,Your best day yet', ws.badges);
check('walk summary headline names a real journey and a next one', /half marathon|marathon|Dubai/.test(ws.headline + ws.nextLine) && /% of the way/.test(ws.nextLine), [ws.headline, ws.nextLine]);
check('no steps: no walking card', walkSummary({}, 175, NOW) === null);

// ---- Walking calories: net of resting burn, same constant as the food target, rounded down, hidden when it shouldn't show.
check('70 kg, 10,000 steps at 175 cm (7 km) ≈ 245 kcal', walkKcal(kmFromSteps(10000, 175), { weightKg: 70 }) === 245, walkKcal(kmFromSteps(10000, 175), { weightKg: 70 }));
check('heavier person, same walk, more kcal (90 kg → 315)', walkKcal(7, { weightKg: 90 }) === 315);
check('rounded down to 5 kcal', walkKcal(1, { weightKg: 71 }) === 35);
check('no weight, no calories', walkKcal(7, {}) === null);
check('under 18: no calories', walkKcal(7, { weightKg: 60, age: 16 }) === null && walkKcal(7, { weightKg: 60, age: 18 }) === 210);
const wk70 = walkSummary(store, 175, NOW, { weightKg: 70, age: 30 });
check('walking lines show km and kcal; the note names the source', /12,000 steps today \(about 8\.4 km, ~290 kcal\)/.test(wk70.lines[0]) && /Compendium of Physical Activities/.test(wk70.note), [wk70.lines, wk70.note]);
check('without a weight the walking lines carry no kcal', !/kcal/.test(walkSummary(store, 175, NOW).lines.join(' ') + walkSummary(store, 175, NOW).note));
check('kcal wording never frames food as earned or burned off', !/earn|burn off|burned off|work off|guilt|cheat/i.test(JSON.stringify(wk70)));

// ---- Reward loop.
const base = { name: 'Ali Khan', kg: 2600, number: 12, prs: [], milestones: [], weekKg: 6000, monthKg: 14000, lifetimeKg: 90000, workoutsTotal: 12, streak: 4, weekDone: 2, weekGoal: 4, cleanBefore: 90, cleanAfter: 110, program: { name: 'Mass Monster', block: 1, week: 2, perWeek: 4, doneThisWeek: 2, next: { name: 'Legs', focus: 'quads and glutes' } }, recent: [] };
const r = buildRewards(base);
check('three different comparisons: today, month, lifetime', r.today && r.month && r.life && new Set([r.today.id, r.month.id, r.life.id]).size === 3, [r.today?.id, r.month?.id, r.life?.id]);
check('comparisons are honest for their totals', r.today.count * r.today.kg <= 2600 && r.month.count * r.month.kg <= 14000 && r.life.count * r.life.kg <= 90000);
check('clean-rep badge earned on the day (Century at 100)', r.badges.some(b => b.name === 'Century'), r.badges);
check('unlocked: programme session and the next workout badge', /Session 2 of 4 in week 2/.test(r.unlocked[0]) && r.unlocked.some(u => /to the Workout 25 badge/.test(u)), r.unlocked);
check('teaser for next time', r.next === 'Next up: Legs · quads and glutes');
check('QK says the kg, the comparison and the next session', /2,600 kilos today\. That's /.test(r.say) && /Legs/.test(r.say) && /Ali/.test(r.say), r.say);
check('seen list carries the shown ids', r.seen.length === 3);
const wk = buildRewards({ ...base, weekDone: 4, program: { ...base.program, doneThisWeek: 4 } });
check('weekly goal hit: badge + "week 3 is up next"', wk.badges.some(b => b.name === 'Weekly goal hit') && /Week 3 of 4 is up next/.test(wk.unlocked[0]) && /Weekly goal done/.test(wk.say), [wk.badges, wk.unlocked, wk.say]);
const m4 = buildRewards({ ...base, program: { ...base.program, week: 4, doneThisWeek: 4, nextBlockOn: 'Mon 4 Jan' } });
check('end of month: next block date', /Month 1 of Mass Monster is complete\. Month 2 starts on Mon 4 Jan/.test(m4.unlocked[0]), m4.unlocked);
// 23 Dec 2026 (audit, fixes-mind-cycle.md §9): the badge is now "7 days on plan" (no "streak", no fire), 21 is no longer
// a mark (the 21-day habit promise is not supported: PMID 39685110), and nobody the distressed() rule covers gets one.
check('days-on-plan badge on the exact day, without the word streak', STREAK_BADGES.includes(7) && !STREAK_BADGES.includes(21) && buildRewards({ ...base, streak: 7 }).badges.some(b => b.name === '7 days on plan') && !buildRewards({ ...base, streak: 8 }).badges.some(b => /on plan/.test(b.name)) && !buildRewards({ ...base, streak: 21 }).badges.some(b => /on plan/.test(b.name)));
{ const q = buildRewards({ ...base, streak: 7, quiet: true }), words = JSON.stringify([q.say, q.unlocked, q.badges, q.share, q.streakLine]);
  check('quiet (a hard week): no count, no badge for days, no "N more to…" lines; the work is still shown', q.quiet && q.streakLine === '' && !/on plan|more workout|more session|clean reps to/.test(words) && /kilos today/.test(q.say) && q.unlocked.some(u => /Session 2 of 4/.test(u)), words);
  const everyone = JSON.stringify([buildRewards({ ...base, streak: 7 }), buildRewards({ ...base, streak: 1 })].map(x => [x.say, x.unlocked, x.badges, x.share, x.streakLine, x.streakLabel]));
  check('for everyone: no "streak", "in a row" or fire', !/streak|in a row|🔥/i.test(everyone), everyone.match(/streak|in a row|🔥/i)); }
{ const { onPlanDays, excusedDays } = await import('../js/reward-loop.js');
  const now = new Date(2026, 11, 22, 18).getTime(), k = i => { const d = new Date(now - i * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const planned = [0, 1, 2, 3, 4, 5, 6], active = new Set([k(0), k(1), k(3), k(4)]);
  check('a missed planned day ends the count, as before', onPlanDays(active, planned, new Set(), now) === 2);
  check('an ill day does not', onPlanDays(active, planned, excusedDays({ moodLog: [{ day: k(2), mood: 3, x: { ill: true } }] }), now) === 4);
  check('a rest day the app set does not', onPlanDays(active, planned, excusedDays({ dayBrain: { days: { [k(2)]: { set: { intensity: 'rest' } } } } }), now) === 4);
  check('a rest she chose on a hard day does not, and it adds nothing to the count', onPlanDays(active, planned, excusedDays({}, [k(2)]), now) === 4 && onPlanDays(new Set([k(0)]), planned, excusedDays({}, [k(1), k(2), k(3)]), now) === 1); }
const pr = buildRewards({ ...base, prs: [{ name: 'Bench Press', text: 'Heaviest ever: 80 kg' }] });
check('a personal best leads the spoken line', /^Shabash Ali! New personal best on Bench Press\./.test(pr.say), pr.say);
check('share card has the kg, the object, the PR and the week', pr.share.some(l => /2,600 kg lifted: /.test(l)) && pr.share.some(l => /Bench Press/.test(l)) && pr.share.some(l => /2\/4 sessions this week/.test(l)), pr.share);
// No shaming, no medical words, anywhere.
const all = [r, wk, m4, pr, buildRewards({ ...base, streak: 1, weekDone: 0, kg: 0, monthKg: 0, lifetimeKg: 0, prs: [], program: null })];
const words = JSON.stringify(all.map(x => [x.say, x.unlocked, x.badges, x.share, x.streakLine, x.next]));
check('never mentions missed days, guilt or failure', !/miss|lazy|fail|guilt|behind|should have/i.test(words), words.match(/miss|lazy|fail|guilt|behind|should have/i));
check('no health or body claims', !/burn|fat|calor|healthy|heal|cure|disease|weight loss|lose weight/i.test(words), words.match(/burn|fat|calor|healthy|heal|cure|disease|weight loss|lose weight/i));
const zero = all[4];
check('no kg (bodyweight day): no comparison, still a line and a streak start', zero.today === null && zero.say.length > 5 && zero.streakLine === 'On plan today'); // 23 Dec 2026: was 'Day 1 of a new streak', which told her she had lost one

console.log(fails ? `reward-loop: ${fails} FAILED` : 'reward-loop: all pass'); process.exitCode = fails ? 1 : 0;
