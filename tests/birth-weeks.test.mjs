// "About how long since the birth?" at sign-up, and a gentler plan in the first 6 weeks (QK, 30 Dec 2026). Run: node tests/birth-weeks.test.mjs
import { readFileSync } from 'node:fs';
import * as LC from '../js/lifestage-card.js';
import * as TG from '../js/train-guard.js';
import * as LS from '../js/lifestage.js';
import * as P from '../js/personal.js';
import { weeksSince } from '../js/mommyplans.js';
import { PROGRAMS } from '../js/programs.js';
import { LIB } from '../js/library.js';
import * as C from '../js/classes.js';
let n = 0, bad = 0; const ok = (name, v, x = '') => { n++; if (!v) { bad++; console.log('FAIL', name, x); } };
const DAY = 864e5, now = Date.parse('2026-12-30T10:00:00Z');
const her = (since, picks = ['postpartum']) => { const S = { profile: { sex: 'female', sexGiven: true, age: 31 } }; LC.applyCard(S, { picks, use: true }, now); if (since) LC.answerFollowUp(S, 'ppSince', since, now); return S; };
const g = (S, t = now) => TG.conditionGuards(S, { now: t }), out = (S, t) => new Set(g(S, t).avoid(LIB));
{ const S = her(); ok('the activity limit is asked first', LC.nextFollowUp(S)?.id === 'restrictions'); LC.answerFollowUp(S, 'restrictions', 'no', now);
  ok('then how long ago the birth was', LC.nextFollowUp(S)?.id === 'ppSince'); ok('nobody else is asked it', (() => { const T = her(null, ['pregnant']); LC.answerFollowUp(T, 'restrictions', 'no', now); return LC.nextFollowUp(T)?.id !== 'ppSince'; })()); }
{ const ui = readFileSync(new URL('../js/lifestage-card-ui.js', import.meta.url), 'utf8'); ok('sign-up goes straight on to it', /f\.id === 'restrictions'[^\n]*'ppSince'[^\n]*return 'redraw'/.test(ui)); }
const early = her('w0-6'), later = her('w6-12'), none = her(), HEAVY = ['squat', 'benchPress', 'deadlift', 'gobletSquat', 'legPress', 'dbRow', 'cableRow', 'pushUp', 'plank', 'reverseLunge', 'pullUp', 'superman'].filter(i => LIB[i]);
ok('under 6 weeks: no weights, planks, push-ups or lunges', HEAVY.length > 9 && HEAVY.every(i => out(early).has(i)), HEAVY.filter(i => !out(early).has(i)).join());
ok('under 6 weeks: walking, bodyweight squats and gentle core stay', ['walk', 'xBodyweightSquat', 'deadBug', 'pelvicFloorActivation', 'heelSlide'].every(i => !out(early).has(i)));
ok('some months ago: the after-birth rule as it was, nothing looser', !out(later).has('gobletSquat') && g(later).maxSets === 0 && out(her('m3-6')).has('burpee') && g(her('m3-6')).noMax);
{ const skip = her(); LC.answerFollowUp(skip, 'restrictions', 'no', now); LC.answerFollowUp(skip, 'ppSince', 'skip', now);
  ok('not said, or skipped: the most careful case', [none, skip].every(S => HEAVY.every(i => out(S).has(i)) && g(S).maxSets === 2 && g(S).notes.includes(TG.EARLY_UNSAID)));
  ok('skipped is not asked again', !LC.birthAskDue(skip, now) && LC.nextFollowUp(skip)?.id !== 'ppSince');
  const old = { profile: { sex: 'female', sexGiven: true, age: 31, lifeStageFrom: { cycle: { postpartum: true, at: now } } } }, had = structuredClone(old);
  ok('an existing member who said it in Cycle: careful, and asked once', out(old).has('squat') && LC.birthAskDue(old, now)); LC.saveBirthSince(old, 'm6-12', now);
  ok('her answer is used, and not asked for again', !out(old).has('gobletSquat') && !LC.birthAskDue(old, now)); LC.saveBirthSince(had, 'skip', now); ok('her skip keeps the careful case', !LC.birthAskDue(had, now) && out(had).has('squat'));
  old.profile.lifeStageFrom.cycle.postpartum = false; ok('that answer goes when she is no longer recovering', LC.dropBirthSince(old) && !old.profile.birthSince);
  const food = her(); food.profile.babyBorn = '2026-12-10'; LC.answerFollowUp(food, 'restrictions', 'no', now); ok('a birth date given in Food is read, not asked again', out(food).has('squat') && g(food).notes.includes(TG.EARLY_SAY) && !LC.birthAskDue(food, now) && LC.nextFollowUp(food)?.id !== 'ppSince');
  const elder = her(); elder.profile.babyBorn = '2024-06-01'; ok('an older child\'s date says nothing about this birth', out(elder).has('squat') && LC.birthAskDue(elder, now));
  const both = her('m12+'); both.profile.babyBorn = '2026-12-20'; ok('two answers: the more careful one counts', out(both).has('squat'));
  const loss = { profile: { sex: 'female', sexGiven: true, age: 31, lifeStageFrom: { cycle: { pregnant: true, at: now - 9 * DAY } } } }; loss.profile.lifeStageFrom.cycle = { pregnant: false, postpartum: false, at: now }; loss.profile.stageChange = { pregnant: { by: 'cycle', at: now } };
  ok('after a loss: never asked', !LC.birthAskDue(loss, now)); LC.applyCard(loss, { picks: ['none'], use: true }, now); ok('nor after she answers the card', !LC.birthAskDue(loss, now) && LC.nextFollowUp(loss)?.id !== 'ppSince');
  const again = her('m6-12'); LC.applyCard(again, { picks: ['pregnant'], use: true }, now + 200 * DAY); ok('pregnant again: not asked, pregnancy rules on', !LC.birthAskDue(again, now + 200 * DAY) && g(again, now + 200 * DAY).pregnant);
  LC.applyCard(again, { picks: ['postpartum'], use: true }, now + 400 * DAY); ok('the next birth starts careful again, and is asked for', out(again, now + 400 * DAY).has('squat') && LC.birthAskDue(again, now + 400 * DAY)); }
{ const S = { profile: { sex: 'female', sexGiven: true, age: 31 } }, cy = (o, t) => LS.setLifeStage(S.profile, 'cycle', { pregnant: false, breastfeeding: false, postpartum: false, ...o }, t);
  cy({ postpartum: true }, now); LC.saveBirthSince(S, 'w6-12', now); ok('said on Home: used', !out(S).has('gobletSquat')); cy({}, now + 30 * DAY); ok('recovery ends in Cycle: the answer goes at once', !S.profile.birthSince && !S.profile.ppFrom);
  const t = now + 420 * DAY; cy({ postpartum: true }, t); ok('the next birth starts careful and is asked for', out(S, t).has('squat') && g(S, t).maxSets === 2 && LC.birthAskDue(S, t)); ok('never answered: careful for 6 weeks from that day, not for ever', out(S, t + 41 * DAY).has('squat') && !g(S, t + 42 * DAY).maxSets); }
{ const S = { profile: { sex: 'female', sexGiven: true, age: 31 } }, cy = (o, t) => LS.setLifeStage(S.profile, 'cycle', { breastfeeding: false, ...o }, t); cy({ pregnant: false, postpartum: true }, now); LC.saveBirthSince(S, 'm12+', now);
  cy({ pregnant: true, postpartum: true }, now + 200 * DAY); ok('pregnant with an old recovery left on: the pregnancy rules, no first-weeks limits', g(S, now + 210 * DAY).pregnant && !g(S, now + 210 * DAY).maxSets);
  const e = now + 400 * DAY; cy({ pregnant: false, postpartum: true }, e); ok('that pregnancy ends: careful for 6 weeks, and never asked about a birth', g(S, e + DAY).maxSets === 2 && !LC.birthAskDue(S, e + DAY) && !g(S, e + 43 * DAY).maxSets); }
{ const S = her('m6-12'); LC.applyCard(S, { picks: ['pregnant', 'postpartum'], use: true }, now + 100 * DAY); LC.answerFollowUp(S, 'ppSince', 'm12+', now + 101 * DAY); LC.applyCard(S, { picks: ['postpartum'], use: true }, now + 300 * DAY);
  ok('the same on the card: the old answer goes with the pregnancy', g(S, now + 301 * DAY).maxSets === 2 && LC.nextFollowUp(S)?.id !== 'ppSince'); }
{ const S = { profile: { sex: 'female', sexGiven: true, age: 31, lifeStageFrom: { cycle: { postpartum: true, at: now } } } }; LC.saveBirthSince(S, 'w0-6', now); LC.applyCard(S, { picks: ['postpartum'], use: true }, now + DAY); LC.answerFollowUp(S, 'ppSince', 'm3-6', now + DAY); ok('a wrong tap on Home is put right on the card', !g(S, now + DAY).maxSets && !S.profile.birthSince); }
{ const S = { profile: { sex: 'female', sexGiven: true, age: 16, lifeStageFrom: { cycle: { postpartum: true, at: now } } } }; ok('under 18, or the card refused: the careful weeks end too', g(S, now + DAY).maxSets === 2); LS.noteQuiet(S, now + DAY); ok('  6 weeks from the day she said it', S.profile.ppFrom === now && !g(S, now + 42 * DAY).maxSets); }
{ const S = her(); S.profile.babyBorn = '2026-04-08'; ok('a baby born 38 weeks ago is not taken for a new birth', g(S).maxSets === 2 && LC.birthAskDue(S, now)); }
{ const G = g(early), bad = k => TG.classMoveOut(k, C.MOVES[k], LIB, G); ok('lunge and tummy stretches are out', ['worldsGreatest', 'cobra', 'lungeTwist'].every(k => bad(k) && !TG.routineMoveOk(k, C.MOVES[k], LIB, G)));
  const kept = C.CLASSES.filter(c => c.equipment !== 'dumbbells' && C.keepsOwn(c, bad)), t = kept.map(c => [c.id, C.timeline(C.gentle(c), { bad })]); ok('classes are two rounds and about 15 minutes', kept.length > 2 && t.every(([, x]) => x.total <= C.GENTLE_SECS && x.segs.every(s => !(s.round > 2) || s.kind === 'emom')), t.map(([i, x]) => i + ' ' + Math.round(x.total / 60)).join()); ok('a class with none of its own work left is not offered', !C.keepsOwn(C.byId('coreCrusher'), bad)); }
ok('it moves on by itself after 6 weeks, and not a day before', out(early, now + 41 * DAY).has('squat') && !out(early, now + 42 * DAY).has('squat'));
ok('a caller that gives no clock gets the careful reading', new Set(TG.conditionGuards(early).avoid(LIB)).has('squat'));
ok('she is told why, in one line', g(early).notes.includes(TG.EARLY_SAY) && !g(later).notes.includes(TG.EARLY_SAY));
{ const both = her('w0-6', ['pregnant', 'postpartum']); ok('pregnant and recovering both ticked: both sets of limits hold, and she is asked', HEAVY.every(i => out(both).has(i)) && g(both).maxSets === 2 && g(both).pregnant && LC.conflicts(['pregnant', 'postpartum']).length === 1); }
{ const run = her('w0-6'), c = run.profile.lifeCard, ep = c.episodes.find(e => e.kind === 'postpartum').id; c.runOk = { at: now, episode: ep }; c.readiness = { at: now, ok: true, episode: ep };
  ok('running approved: still closed in the first 6 weeks, open after', LC.impactReady(run, now).why === 'early' && ['burpee', 'jumpSquat'].every(i => out(run).has(i)) && g(run).noRun);
  ok('and at 6 weeks it does not open by itself: the readiness check is asked again', LC.impactReady(run, now + 43 * DAY).why === 'no-readiness' && g(run, now + 43 * DAY).noRun); LC.setRunOk(run, true, now + 43 * DAY); LC.setReadiness(run, [], now + 43 * DAY); ok('open once she answers then', LC.impactReady(run, now + 43 * DAY).ok); }
{ const odd = ['2026-01-01', NaN, null, undefined, now + 90 * DAY].map(at => { const S = her('w0-6'); S.profile.lifeCard.detail.postpartum.at = at; return S; }); ok('a damaged date never reads as long ago', odd.every(S => out(S).has('squat'))); }
ok('single-leg and hidden hard moves are out', ['shrimpSquat', 'cossack', 'xSuspensionTrainerRow', 'spanishSquat', 'heelDropImpact'].filter(i => LIB[i]).every(i => out(early).has(i)));
ok('a long ride becomes 15 easy minutes', TG.moderateItems([['yBicyclingStationary', 1, '35 min', 0]], LIB, g(early))[0][2] === '15 min easy');
{ const G = g(early), o = { bad: k => TG.classMoveOut(k, C.MOVES[k], LIB, G) }, all = C.CLASSES.map(c => [c.id, C.timeline(c, o).segs.filter(s => s.move && s.kind !== 'warmup' && s.kind !== 'cooldown')]);
  const still = all.filter(([, s]) => s.length && s.every(x => x.move === 'breathe')); ok('no class turns into breathing only', !still.length, still.map(x => x[0]).join()); const hard = all.flatMap(([id, s]) => s.filter(x => C.MOVES[x.move]?.jump || /plank|push|lunge|burpee|dumbbell/i.test(C.MOVES[x.move]?.name || '')).map(x => id + ':' + x.move)); ok('and no hard move stays in one', !hard.length, [...new Set(hard)].slice(0, 6).join()); }
ok('one clock for the plans too', weeksSince(early, now + 50 * DAY) === 7 && weeksSince(none, now) === null);
{ const must = [...out(early)], fails = [], empty = []; for (const p of PROGRAMS.filter(p => p.level === 'Beginner')) for (const [i, d] of p.plan.entries()) for (const have of [undefined, ['none']]) {
    const items = TG.moderateItems(P.personalDay(d.items, LIB, { have, must }).items, LIB, g(early)); if (items.length < 2) empty.push(`${p.id} ${i + 1}`); if (items.some(x => must.includes(x[0]) || x[1] > 2)) fails.push(`${p.id} ${i + 1}`); }
  ok('beginner plans: nothing left out comes back, two sets at most', !fails.length, fails.join()); ok('beginner plans: every day still has something to do', !empty.length, empty.join()); }
console.log(bad ? `${bad} of ${n} FAILED` : `birth-weeks: ${n} checks passed`); process.exit(bad ? 1 : 0);
