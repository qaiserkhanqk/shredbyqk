/**
 * QK client journey • independent acceptance checks for the v306 JavaScript modules
 * Reviewed revision 74e95c67e1db227ac9ee0a35b956a16b7d686632 on 19 Dec 2026.
 * Place next to package.json in a checkout. Run with Node 24, no installation or API keys needed.
 * TZ=Asia/Karachi node QK-Client-Journey-Checks.mjs
 * TZ=Asia/Dubai node QK-Client-Journey-Checks.mjs
 *
 * This is a set of proposed acceptance criteria, including deliberate behavior changes.
 * It should exit 1 on the original build. Failures describe disagreement with the desired
 * behavior, not confirmed field incidents. Preserve these scenarios during migrations.
 * Adapt the test boundary if selectors move. Also verify rendered workflows on devices.
 * In-memory, synthetic data. No real account, database, device, network or clinical testing.
 */
let failures=0, count=0;
function check(title, pass, observed) {
  const id=String(++count).padStart(2,'0');
  if(!pass) failures++;
  console.log((pass?'PASS ':'GAP  ')+id+'  '+title);
  if(!pass) console.log('   '+JSON.stringify(observed));
}
console.log('QK client experience · '+Intl.DateTimeFormat().resolvedOptions().timeZone);
// Synthetic local-day fixtures. The first check mirrors app.js todaySession/openTodayChange.
// After a date migration, keep a legacy record regression and test the live UI separately.
import * as intelPC from './js/plan-change.js';
import * as intelOP from './js/opportunity.js';
import * as intelBR from './js/barrier.js';
import * as intelBO from './js/brain-outcomes.js';
import { activityGate as intelGate } from './js/activity-gate.js';
import { trainAsk as intelAsk } from './js/personal-model-app.js';
import { allowed as intelAllowed } from './js/askbudget.js';
import { nextStep as intelNext } from './js/today.js';
import { pick as intelPick } from './js/todaycard.js';
import { reasonFor as intelReason } from './js/homeplan.js';
import { minutesFor as intelMinutes } from './js/personal.js';
import { afterGoal as intelGoal } from './js/membership.js';
{
  const now = new Date(2026,11,19,20).getTime(), day = intelOP.todayKey(now);
  const base = () => ({profile:{planAcceptedAt:now-35*864e5},plan:{days:[1,3,6]},sessions:[],checkins:[]});
  const date = new Date(now).toDateString();
  const session = {id:date+':demo:0',date,kind:'gym',minutes:30,items:[{id:'squat',sets:3}]};
  const proposal = d => intelPC.propose({session:{...session,date:d},planRev:1,signals:[{level:'choice',source:'person'}],freeDates:['2026-12-20','2026-12-22'],now});
  const p = proposal(date);
  check('Move finds the next available date',p.after.move==='2026-12-20',{input:date,move:p.after.move,isoControl:proposal(day).after.move});
  const rest = base(), saved = intelPC.apply({},p,'rest',{now,planRev:1});
  rest.planChange = saved.state;
  const status = intelOP.range(rest,day,day,now)[0]?.status, gate = intelGate(rest,{now}), ask = intelAsk(rest,now);
  check('Accepted rest suppresses training suggestions and the evening train question',saved.ok && status==='rest' && !gate.exercise && !ask,{status,exercise:gate.exercise,ask});
  const brief = base(), edit = intelBR.proposal(brief,'time',{scope:'forward',now});
  const committed = intelBR.commit(brief,intelBR.review(brief,edit,now),now);
  const minutes = intelMinutes(brief.plan.minutes,null,now);
  check('Accepting a shorter weekly plan caps the workout even without prior day budgets',committed.ok && minutes===30,{preview:edit.after,appliedCap:minutes});
  const no = {...base(),prefs:{askNone:true}};
  intelBR.timeConflict(no,now-864e5);
  const ok = intelAllowed(no,'recurring',now).ok, question = intelBR.recurringAsk(no,now);
  check('Optional time follow-up honours the global opt-out',!ok && !question,{allowed:ok,followUp:question?.line??null});
  const step = intelNext({hour:14,weekday:6,focus:'calm',plan:{days:[]},noTraining:true,calmedToday:false});
  const card = intelPick({step,hour:14,feelAnswered:true,mealsToday:1}), why = intelReason(card.act,step.kind);
  check('A calm-only afternoon keeps the chosen focus and acknowledges the meal already logged',card.act==='calm' && !/nothing is logged|it is late/i.test(why),{selected:step.title,button:card.cta,why});
  const silent = base(), changes = [{rule:'synthetic',setting:'intensity',value:'lighter'}];
  for (const d of ['2026-12-07','2026-12-09','2026-12-14','2026-12-16']) intelBO.record(silent,{day:d,changes},now);
  const counts = intelBO.score(silent,now).log, line = intelBO.lighterLine(counts,changes,day);
  check('Four unlogged lighter days do not become four failures',!line && !counts.some(r=>r.result?.done===false),{knownStatuses:intelOP.range(silent,'2026-12-16','2026-12-16',now).map(r=>r.status),line});
  const exit = (via) => {
    const s = base(); via(s,'finish',now);
    return {summary:!!s.goalNext?.summary,session:intelOP.range(s,day,day,now)[0]?.status};
  };
  const a = exit(intelBR.goalChoice), b = exit(intelGoal);
  check('Both finish paths save a private plan and retire future obligations',[a,b].every(x=>x.summary && x.session==='void'),{training:a,membership:b});
}
// Synthetic records only. The host runner supplies check(title, pass, observed).
import { rollup as movementRollup, workoutSummary as movementSummary } from './js/volume.js';
import { formScore as movementForm } from './js/formscore.js';
import { progressionGuard as movementProgression } from './js/rehab-guard.js';
import { activityGate as movementGate } from './js/activity-gate.js';
import * as movementLab from './js/perflab.js';

{
  const at = hour => new Date(2026, 11, 19, hour, 0, 0, 0).getTime();
  const now = at(18);
  const sets = [
    { at: at(8), workoutId: 'w-am', ex: 'squat', reps: 10, kg: 10 },
    { at: at(17), workoutId: 'w-pm', ex: 'bench', reps: 5, kg: 20 }
  ];
  const totals = movementRollup({ sessions: sets });
  // v306 done-ui.todaySummary sends all same-day sets to workoutSummary.
  const { todaySummary } = await import("./js/done-ui.js");
  const combined = todaySummary({ sessions: sets }, now);
  check('Two same-day workout IDs count as two sessions', totals.workouts === 2 && combined?.minutes !== 542, {
    sessions: totals.workouts, finishMinutes: combined?.minutes
  });

  const camera = [{ at: now, ex: 'squat', reps: 10, good: 8, unsure: 2 }];
  const form = movementForm(camera), finish = movementSummary(camera).form;
  check('Unassessed reps do not lower the finish score', form === 100 && finish === form, {
    progressPercent: form, finishPercent: finish
  });

  const flagAck = { level: 'urgent', at: now, hits: ['synthetic warning'] };
  const guard = movementProgression({ redFlag: flagAck });
  const gate = movementGate({ rehab: { active: { startedAt: now, flagAck } } }, { now });
  check('An unresolved urgent warning also blocks exercise prompts',
    guard.allowed === false && gate.exercise === false, {
      progressionAllowed: guard.allowed, exerciseAllowed: gate.exercise, reason: gate.reason
    });

  const M = movementLab, db = M.demoDb({ name: 'Test', age: 30, ageSetAt: now }, now);
  const athlete = M.athleteOf(db, M.LOCAL_ME)[0];
  db.athletes = db.athletes.map(a => a.id === athlete.id ? M.giveAdultConsent(a, now) : a);
  const result = M.sampleResult('squat', { kneeL: 88, kneeR: 102, hipAddL: 13, trunkLean: 48 });
  const pending = M.addTest(db, { athleteId: athlete.id, by: M.LOCAL_ME, result, preset: 'squat', now });
  const released = M.approve(pending.db, M.LOCAL_COACH, pending.test.id, { now });
  const reports = M.athleteView(released, M.LOCAL_ME).reports;
  const sample = reports.find(r => r.testId === pending.test.id);
  const coverage = M.coachCovers(reports, now);
  check('Demo approval cannot look real or suppress coaching', pending.test.sample === true &&
    (!sample || sample.sample === true) && coverage.kinds.length === 0, {
      inputSample: pending.test.sample, visible: !!sample, labelledSample: sample?.sample === true,
      coachingSuppressedFor: coverage.kinds
    });
}
// Synthetic unit checks. These test suggestion outputs, not plan mutations or clinical outcomes.
import * as gut from './js/gutguide.js';
import { refAllowed } from './js/dietplan.js';
import * as supplements from './js/supplements.js';

{
  const now = Date.parse('2026-12-19T12:30:00+05:00');
  const restrict = { avoid: ['nuts', 'dairy', 'gluten'], noTags: [] };
  const state = { profile: { age: 36 }, food: { restrict, log: [
    { at: now, name: 'Daal, spinach, apple, oats' }
  ] } };
  const wk = gut.week(state, { now, tz: 'Asia/Karachi' });
  const idea = gut.nextIdea(state, wk, { now });
  const blocked = ['nuts', 'dahi', 'atta'].filter(id => !refAllowed({ t: 'ing', id }, restrict));
  const excluded = /\b(?:nuts?|almonds?|dahi|lassi|atta)\b/i;
  check('Gut suggestion honours Nutrition exclusions', blocked.length === 3 &&
    !excluded.test([idea?.id, idea?.text].join(' ')), { blocked, idea });
  const swaps = gut.plate(['naan', 'cola'], state).swaps;
  check('Gut swaps honour Nutrition exclusions', blocked.length === 3 &&
    !swaps.some(s => excluded.test([s.to, s.text].join(' '))), { blocked, swaps });
}

// These compare public rules on the same input. Also test each actual screen independently.
for (const [label, profile] of [
  ['Under-18 age band with no exact age', { ageBand: 'under18' }],
  ['Breastfeeding flag', { age: 35, breastfeeding: true, healthConfirmedNone: true }]
]) {
  const ctx = supplements.contextOf({ profile });
  const reason = supplements.restrictedBy(ctx);
  const doses = supplements.guide(ctx).items.filter(i => i.dose).map(i => i.id);
  check(label + ' suppresses dose suggestions in the guide', Boolean(reason) && !doses.length,
    { reason, itemsWithDose: doses });
}
// Synthetic feature consistency probes. These call the same selectors used by Longevity and Home.
{
  const BIO = await import('./js/biology.js'), LG = await import('./js/lghome.js')
  const {urgency} = await import('./js/senses.js')
  const {record} = await import('./js/scalp.js')
  const {sleepByWakeDay, pickSleepSource, localDay} = await import('./js/daily-inputs.js')
  const {brainScore} = await import('./js/brain.js'), {scoreTiles} = await import('./js/homecard.js')
  const now = Date.now(), rows = s => LG.records(BIO.tiles(s), s)
  const s = {senses:{at:now, answers:{suddenSight:true}}}
  const top = LG.startHere(BIO.tiles(s), {now, deferred:{}, S:s})
  const level = urgency(s.senses.answers).level
  check('An urgent Senses answer takes priority over optional checks', level === 'emergency' && top?.go === 'senses' && !top.defer,
    {level, primary:top?.go, cta:top?.cta})
  const entry = rows(s).find(x=>x.id==='senses')
  check('Saved Senses answers have a consistent record status', !!entry?.look && entry.when !== 'Not checked yet', {saved:true, flagged:entry?.look, when:entry?.when})
  const nights = {}
  for (let i=0;i<7;i++) {
    const wake=new Date(now)
    wake.setDate(wake.getDate()-i)
    const end=wake.getTime(), label=localDay(end)
    nights[label]={asleepMin:450,end,start:end-450*60000,tz:-wake.getTimezoneOffset()}
  }
  const user={health:{data:{nights}},readiness:[],sessions:[]}
  const sleepData=sleepByWakeDay(user,{now}), source=pickSleepSource(sleepData)
  const sleep=scoreTiles({},brainScore(user,now),user).find(t=>t.key==='sleep')
  check('Home uses seven recorded nights without manual re-entry', sleepData.recorded.length===7 && source==='recorded' && sleep?.value===7.5,
    {nights:sleepData.recorded.length,source,home:sleep?.text,reason:sleep?.reason})
  const hidden = rows({profile:{age:30,gender:'woman',sex:'female'}, prefs:{cycleHidden:true}}).some(x=>x.id==='cycle')
  check('Longevity respects a hidden Cycle preference', !hidden, {cycleHidden:true,rowVisible:hidden})
  const scan=record({id:'synthetic',at:now,view:'crown',q:{light:{mean:120},sharp:100},measures:{share:0.2}})
  const hair=rows({beauty:{hair:{counts:[],scalp:{scans:[scan]}}}}).find(x=>x.id==='hair')
  check('A saved crown photo counts as Hair activity without a comb count', !!hair && hair.when!=='Not checked yet',
    {crownPhotos:1,combCounts:0,when:hair?.when})
  const day=new Date(now-3*86400000).toISOString().slice(0,10)
  const mixed={health:{data:{daily:{resting_hr:{[day]:{value:60}}}}},vitals:[{kind:'hr',at:now,bpm:80}]}
  const pulse=LG.whatChanged(BIO.tiles(mixed),now).items.find(x=>x.id==='heart')
  check('A single wearable and single camera reading do not establish a like-for-like trend', !pulse?.dir,
    {direction:pulse?.dir??null,source:pulse?.source??null})
}

// Cross-feature evidence and controls. Synthetic example nutrition records.
{
  const {recordWhy,validSet}=await import('./js/evidence.js');
  const {genuineMeal}=await import('./js/firstaction.js');
  const {thisWeek}=await import('./js/store.js');
  const {dayKey,lifestyleDays}=await import('./js/beauty/patterns.js');
  const N=await import('./js/nutrition.js');
  const GUIDE=await import('./js/gutguide.js');
  const now=Date.now(), at=now, key=dayKey(at);
  const meal={id:'example-1',at,ref:{t:'ing',id:'milk'},name:'Milk',opts:{grams:200},kcal:120,protein:6};
  const zero={...meal,opts:{grams:0}};
  const deleted={...meal,deleted:true};
  const pending={...meal,confirmed:false};
  const dairy=log=>lifestyleDays({food:{log}},N,[key])[key].dairy;
  check('Activation rejects a zero-portion meal just as the evidence rule does',
    !!recordWhy('meal',zero,now) && !genuineMeal(zero,now),{eligibility:recordWhy('meal',zero,now),activation:genuineMeal(zero,now)});
  const sample={at,reps:6,demo:true};
  const weekly=thisWeek({sessions:[sample],checkins:[]});
  check('Home weekly totals exclude demo work', !validSet(sample,now)&&weekly===0,{valid:validSet(sample,now),weekly});
  check('Unconfirmed and deleted meals are absent from appearance pattern inputs',
    dairy([pending])==null && dairy([deleted])==null,{unconfirmed:dairy([pending]),deleted:dairy([deleted])});
  const oats={...meal,id:'example-2',name:'Oats',ref:{t:'ing',id:'oats'},opts:{grams:50},fibre:5};
  const fibre=log=>GUIDE.week({food:{log}},{now}).fibre;
  check('One food ID contributes once to both Gut and appearance patterns',
    dairy([meal,meal])===200 && fibre([oats,oats]).avg===5,{dairyGrams:dairy([meal,meal]),fibreGrams:fibre([oats,oats]).avg});
  // Positive controls: ensure a broken fixture cannot be misreported as an improvement.
  check('Control • A confirmed meal counts once and 200 g of milk is recognised',
    recordWhy('meal',meal,now)===null && genuineMeal(meal,now) && dairy([meal])===200 && fibre([oats]).avg===5,
    {eligibility:recordWhy('meal',meal,now),dairy:dairy([meal]),fibre:fibre([oats])});
  check('Control • A pending or deleted meal fails completion rules',
    recordWhy('meal',pending,now)==='unconfirmed' && recordWhy('meal',deleted,now)==='deleted' && !genuineMeal(pending,now) && !genuineMeal(deleted,now),
    {pending:recordWhy('meal',pending,now),deleted:recordWhy('meal',deleted,now)});
  const hold=intelPC.propose({session:{id:'dummy',date:key,kind:'gym'},signals:[{level:'urgent'}],now});
  check('Control • An urgent proposal cannot suggest training',hold.safetyStop && hold.options.length===1 && hold.options[0]==='rest',hold.options);
}
console.log(count+' checks · '+(count-failures)+' pass · '+failures+' gaps');
process.exitCode=failures?1:0;
