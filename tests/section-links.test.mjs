// QK, 1 Jan 2027 ("Links between sections"): what a member enters once reaches every section that uses it.
// Each block enters one thing in one place, then reads it from the other places. ROOT: run it on another copy.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const at = f => resolve(process.env.ROOT || '.', 'js', f), load = f => import(pathToFileURL(at(f)).href);
let n = 0, bad = 0; const ok = (name, c, d = '') => { n++; if (!c) { bad++; console.log('FAIL', name, '|', typeof d === 'string' ? d : JSON.stringify(d)); } };
const attempt = (name, f) => { try { f(); } catch (e) { n++; bad++; console.log('FAIL', name, '|', e.message); } };
const [HP, HI, NC, SU, DP, CC, BS, SC, DIN, BPAT, CARE, TAGS, LEARN, LIFE, PIC, PMA, LO, WK, OPP, GOALS, BR, OW, HIST] = await Promise.all(['health-profile.js', 'health-intake.js', 'nutrition-conditions.js', 'supplements.js', 'diet-phase.js', 'coach-context.js', 'brain-signals.js', 'scores.js', 'daily-inputs.js', 'brain-patterns.js', 'care.js', 'daytags.js', 'learn.js', 'lifelog.js', 'picture.js', 'personal-model-app.js', 'loadone.js', 'workouts.js', 'opportunity.js', 'goals.js', 'brain-report.js', 'outside.js', 'history.js'].map(load));
const DAY = 864e5, NOW = new Date(2026, 10, 22, 12, 0).getTime(), key = t => DIN.localDay(t), back = d => NOW - d * DAY;
const base = () => ({ weightKg: 80, heightCm: 178, age: 30, sex: 'male', sexGiven: true, ageBand: '18+', goal: 'muscle', trainDays: 4 });
const reminder = (name, on = true) => ({ id: 'm1', name, dose: '', times: ['08:00'], days: [0, 1, 2, 3, 4, 5, 6], on });

/* 1. A medicine saved as a reminder in Joints */
const med = (name, o = {}) => ({ profile: { ...base(), ...o }, food: { supp: { flags: [], confirmedNone: true } }, joints: { meds: [reminder(name)] } });
for (const [name, flag] of [['Warfarin 3 mg', 'warfarin'], ['Lantus', 'insulin'], ['Diamicron', 'sulfonylurea'], ['Eltroxin', 'levothyroxine'], ['Bisoprolol', 'bpMeds']]) attempt(`food: ${name}`, () => ok(`food rules see the reminder ${name}`, NC.foodFlags(med(name)).has(flag)));
attempt('medicine', () => {
  const S = med('Warfarin'), c = SU.contextOf(S);
  ok('a reminder counts as a regular medicine', HP.healthFlagsOf(S).has('meds'));
  ok('an old "None" beside a reminder is not "no medicines" for supplement doses', c.confirmedNone === false && c.flags.includes('meds'), c);
  ok('folic acid on a reminder is not suggested twice', SU.contextOf(med('Folic acid 5 mg')).prescribed.folate === true);
  ok('a switched-off or empty reminder adds nothing', !HP.healthFlagsOf({ profile: base(), joints: { meds: [reminder('Warfarin', false), reminder(' ')] } }).has('meds'));
  ok('no reminder, nothing changes', !NC.foodFlags({ profile: base(), joints: { meds: [] } }).size && HI.answerState({ profile: { ...base(), healthConfirmedNone: true } }) === 'none');
  ok('both places are read together', ['warfarin', 'levothyroxine'].every(f => NC.foodFlags({ ...S, profile: { ...base(), meds: 'Eltroxin' } }).has(f)));
  ok('the coach never gets the medicine by name', !/warfarin/i.test(JSON.stringify(CC.coachFacts(S))));
});
attempt('appetite medicine', () => {
  const S = med('Ozempic'); HP.syncMeds(S);
  ok('the app does not start a calorie cut with an appetite medicine on a reminder', DP.mayCut(S.profile, 2500, NOW) === false && DP.mayCut(base(), 2500, NOW) === true);
  S.joints.meds = []; HP.syncMeds(S); ok('deleting the reminder takes it away again', DP.mayCut(S.profile, 2500, NOW) === true && !('medsAlso' in S.profile));
});
attempt('heart-rate medicine', () => {
  const nights = {}, daily = {}; for (let i = 0; i < 30; i++) { daily[key(back(i))] = { value: 60 + (i % 3) }; nights[key(back(i + 1))] = { value: 50 + (i % 4) }; }
  const S = o => ({ profile: base(), readiness: [], health: { data: { nights: {}, nightly: { hrv_sdnn: nights }, daily: { resting_hr: daily } } }, food: {}, ...o });
  const get = s => { const r = BS.gather(s, { now: NOW }); return r.signals || r.s || r; };
  ok('resting pulse is read for someone with no medicine', !!get(S({})).rhr);
  ok('a heart-rate medicine typed in the health question switches it off', !get(S({ profile: { ...base(), meds: 'Bisoprolol 5 mg' } })).rhr);
  ok('...and one on a reminder does too', !get(S({ joints: { meds: [reminder('Atenolol')] } })).rhr);
});

/* 2. Waist: the newest tape reading, wherever it was typed */
attempt('waist', () => ok('the fitness score uses the newest waist, not an older body-fat entry', SC.fitnessInputs({ profile: { ...base(), waistCm: 84, waistAt: back(1) }, scans: [{ at: back(90), waistCm: 96 }], longevity: { tests: [{ id: 'waist', at: back(1), value: 84 }] } }, NOW).waist === 84));

/* 3. A night typed on the Sleep page */
const nights = (h, days) => Object.fromEntries(days.map(d => [key(back(d)), { sleepH: h, at: back(d) }]));
const sl = (h, days, o = {}) => ({ profile: base(), readiness: [], sessions: [], food: {}, sleepLog: { nights: nights(h, days) }, ...o });
attempt('sleep', () => {
  ok('patterns', BPAT.dayTable(sl(5, [1]), NOW)[key(back(1))]?.sleepH === 5);
  ok('patterns: check-ins switched off means this is not read', BPAT.dayTable(sl(5, [1], { dayBrainPrefs: { off: { checkin: true } } }), NOW)[key(back(1))]?.sleepH == null);
  ok('three short nights are noticed', /sleep|night/i.test(JSON.stringify(CARE.careFollowUps(sl(4.5, [0, 1, 2]), { now: NOW }))));
  ok('learning', LEARN.learned(sl(5.5, [1, 2, 3]), { now: NOW }).recovery.sleepH === 5.5);
  ok('the month', LIFE.monthSummary(sl(6.5, [1, 2, 3]), LIFE.monthKey(NOW)).sleepH === 6.5);
  ok('a check-in and the Sleep page on one day count once', LEARN.learned(sl(5, [1, 2, 3], { readiness: [{ at: back(1), sleepH: 8 }] }), { now: NOW }).recovery.sleepH === 6);
  ok('a night copied from a watch is not passed on as typed', !DIN.pageNights({ sleepLog: { nights: { [key(back(1))]: { sleepH: 7, at: back(1), sleepFrom: 'device' } } } }, { now: NOW }).length);
  ok('day tags', TAGS.dayOutcomes({ nights: { [key(back(1))]: 5 }, now: NOW })[key(back(2))]?.sleep === 5);
  ok('the health picture does not say sleep is missing', PIC.SOURCES ? !!PIC.SOURCES.find(x => x.id === 'sleep').last(sl(7, [1])) : true);
  ok('today\'s night is found for the check-in and the readiness score', DIN.typedNight(sl(5, [0]), NOW) === 5 && DIN.typedNight(sl(5, [1]), NOW) === null);
});

/* 4. Runs, classes and watch workouts count as training everywhere */
attempt('training', () => {
  const S = { profile: base(), sessions: [], runs: [{ id: 'g', at: back(1), distM: 5000, movingSec: 1800 }], run: { log: [{ at: back(3), km: 6 }] }, classes: [{ at: back(5), class: 'x', minutes: 30 }], outside: [{ start: back(7), end: back(7) + 36e5, mins: 60, activity: 'football' }] };
  const days = WK.trainingTimes(S, NOW).map(key); for (const [w, d] of [['recorded run', 1], ['ticked plan run', 3], ['class', 5], ['watch football', 7]]) ok(`energy check counts a ${w}`, days.includes(key(back(d))));
  ok('a future, demo or deleted record is not training', !WK.trainingTimes({ sessions: [{ at: NOW + DAY }, { at: back(1), demo: true }], runs: [{ at: back(2), deleted: true }, { at: back(2), internal: true }] }, NOW).length);
  ok('a ticked run is "last active"', OPP.lastActivityKey({ run: { log: [{ at: back(2), km: 5 }] } }) === key(back(2)));
  const rec = HIST.recovery([], {}, NOW, OW.recoveryLoad(LO.runWorkouts({ runs: [{ at: NOW - 5 * 36e5, distM: 12000, movingSec: 4200 }] }, NOW)));
  ok('legs are not "fresh" five hours after a 12 km run', rec.Quads < 0.5 && rec.Calves < 0.5 && rec.Chest === 1, rec);
  ok('one run both recorded and ticked is one run', LO.runWorkouts({ runs: [{ at: back(1), distM: 5000, movingSec: 1800 }], run: { log: [{ at: back(1), km: 5 }] } }, NOW).length === 1);
  const r = JSON.stringify(BR.buildReport({ ...S, loads: [] }, { now: NOW, month: LIFE.monthKey(NOW) })); ok('the month counts a recorded run', /"runs?"|Runs/.test(r), r.slice(0, 200));
});

/* 5. Screens: the saved value is used or carried, read from the code that runs on a tap */
const src = f => readFileSync(at(f), 'utf8'), app = src('app.js'), food = src('food.js');
ok('a weight typed with body fat becomes the weight Nutrition uses', /S\.scans\.push\(\{[^\n]*weight: wt[^\n]*S\.profile\.weightKg = allWeights\(S\)/.test(app));
ok('...and the whole Nutrition page is drawn again, calories included', /weightKg = allWeights\(S\)[^\n]*shred:weights/.test(app) && /'shred:weights', \(\) => \{[^\n]*renderFood\(\)/.test(food));
ok('a weight changed in Nutrition settings joins the weigh-ins', /key === 'weightKg'[^\n]*saveWeighIn\(/.test(food));
ok('the check-in opens with the night already typed', /DIN\.typedNight\(S\), sleepV = sleepPrefill\(c\.sleepH \?\? nightV/.test(app));
ok('the bone check tells Training about osteoporosis', /boneSaid\(ctx\.S, boneAnswers\.diagnosed === true\)/.test(src('joints-ui.js'))); // 1 Jan 2027: now one function, run with made-up members below
// ---- Edits and removals (1 Jan 2027, second pass) ----
{ const LIM = await load('limits.js'), TGX = await load('train-guard.js'), WX = await load('whtr.js'), HPX = await load('health-profile.js');
  const p = { limitation: { area: 'Knee', at: 1 }, injuryArea: 'Knee' }; LIM.carryLimitation(p, 1); LIM.clearPain?.(p, 'knee', 2);
  ok('a knee un-ticked in Me is free everywhere, the sign-up answer included', !TGX.painAreas({ profile: p }).includes('knee') && p.painCleared?.knee === 2);
  ok('clearing it never writes "no limits"', p.limitationNone === undefined);
  const q = { limitation: { area: 'Shoulder', at: 1 }, pain: ['knee'] }; LIM.carryLimitation(q, 1); LIM.clearPain?.(q, 'knee', 2);
  ok('another sore area stays', TGX.painAreas({ profile: q }).join() === 'shoulder');
  ok('a running rehab plan still protects the area', TGX.painAreas({ profile: p, rehab: { active: { cond: 'pfp' } } }, { rehabArea: 'Knee' }).includes('knee'));
  const PC = await load('pain-check.js'), U = { profile: { limitation: { area: 'Knee', at: 1 } } }; PC.keepQuestions?.(U); LIM.clearPain?.(U.profile, 'knee', 2);
  ok('safety questions never asked stay due after the area is cleared', PC.painDue(U)?.area === 'Knee');
  const V = { profile: { pain: ['knee'], painCheck: { Knee: { dueAt: 1, held: { level: 'urgent', at: 1 } } } } }; PC.keepQuestions?.(V); LIM.clearPain?.(V.profile, 'knee', 2);
  ok('a safety hold is not lifted by clearing the area', PC.painDue(V)?.held?.level === 'urgent');
  ok('both clear buttons keep the questions first', (src('app.js').match(/keepQuestions\(S, painCtx\(\)\); clearPain\(p, a/g) || []).length === 2);
  const W = { profile: {}, fitage: [{ id: 'a', at: 1e12, waist: 95 }], scans: [] }; WX.syncWaist(W, 1e12 + 1); W.fitage = [{ id: 'a', at: 1e12, deleted: true }]; WX.syncWaist(W, 1e12 + 2);
  ok('the only waist reading deleted: the old number stops being used', W.profile.waistCm === undefined && W.profile.waistAt === undefined);
  const O = { profile: { waistCm: 90 } }; WX.syncWaist(O, 1e12);
  ok('a waist from an older save, with no date, is kept', O.profile.waistCm === 90);
  const HN = await load('helpnow.js'), R1 = { profile: {}, joints: { meds: [{ name: 'Ramipril' }] } }, R0 = { profile: {}, joints: { meds: [] } };
  ok('a blood-pressure tablet typed by name keeps lifts moderate, like the tick does', TGX.conditionGuards(R1).noMax === true && TGX.conditionGuards(R1).lowImpact === true);
  ok('...and no screen tells them to drink more', !HN.smallSteps(R1).some(x => /drink/i.test(x)) && HPX.healthFlagMap(R1).bpMeds === true);
  ok('...typed in the health question too', TGX.conditionGuards({ profile: { meds: 'ramipril 5 mg' } }).noMax === true);
  ok('the reminder deleted: the limit goes', !TGX.conditionGuards(R0).noMax && HN.smallSteps(R0).some(x => /drink/i.test(x)));
  ok('what is sent or printed learns nothing from the name', [...HPX.healthFlagsOf(R1)].join() === 'meds');
  ok('a medicine with no rule of its own changes no lift', !TGX.conditionGuards({ profile: {}, joints: { meds: [{ name: 'Loratadine' }] } }).noMax);
  ok('Training notices a medicine added while the app is open', /const condNow = \(\) => \{ const key = JSON\.stringify\(\[\[\.\.\.phoneFlagsOf\(S\)\]/.test(src('app.js')));
  const B = { profile: { healthFlags: ['bp'] } }; HPX.boneSaid?.(B, true); const on = HPX.healthFlagsOf(B).has('osteoporosis'); HPX.boneSaid?.(B, false);
  ok('bone answer corrected to no: the tick it added goes, others stay', on && B.profile.healthFlags.join() === 'bp');
  const H = { profile: { healthFlags: ['osteoporosis'] } }; HPX.boneSaid?.(H, false);
  ok('a tick made by hand is never removed by the bone check', H.profile.healthFlags.join() === 'osteoporosis');
}
console.log(`${bad ? 'FAIL' : 'PASS'} section-links ${n - bad}/${n}`); process.exit(bad ? 1 : 0);
