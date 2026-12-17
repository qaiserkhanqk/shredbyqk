// QK annual host replay. Uses a local checkout and a deterministic, invented cohort.
import {D,date,person} from './fixtures.mjs';
import {plan,questions} from './family.mjs';
import {gate,canonical} from './lab-gate.mjs';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
// Vendored from QK-Year-Study (12 Dec 2026, invented people only) so the year-study safety cases run as a repo test:
// load(repo) once, then simulate(i) returns one person's year. CLI use is unchanged: node replay.mjs <repo> <lo> <hi> <out>.
let B,BP,BS,BT;
export async function load(repo){[B,BP,BS,BT]=await Promise.all(['bloods','bloodsplan','brain-signals','brain-today'].map(f=>import(pathToFileURL(path.resolve(repo,'js',f+'.js')))));}
const start=Date.parse('2025-12-13T10:00:00+05:00');
const first=Array.from({length:13},(_,j)=>(Date.UTC(2025,11+j,13,5)-start)/D);
const end=first[12];assert.equal(end,365);
const rng=n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),f=x=>Math.round(x*10)/10;
export function simulate(i){
 const p=person(i),r=rng((Math.imul(i,19291781)^510194)>>>0),ri=(a,b)=>a+Math.floor((b-a+1)*r());
 const group=(i-1)%4,late=ri(0,1),kind=Math.floor((i-1)/4)%5;
 const switcher=kind<2,neutral=kind===2,weak=kind===3;
 const sleepEffect=['stable','fades','emerges','absent'][group];
 const device=r()<.74,baseline=ri(48,92),cycle=p.cycle,offset=ri(1,27),length=ri(26,33);
 const starts=[],period=cycle==='natural',strong=period&&r()<.53;
 let periodStart=offset,phaseDay=-100;
 const weight=ri(55,102),height=ri(154,191);
 const s={profile:{age:p.age,sex:p.sex,weightKg:weight,heightCm:height,goal:p.goal,weeklyGoal:3,trainDays:3,activity:'mid',signedUp:true},plan:{days:[1,3,5]},sessions:[],readiness:[],moodLog:[],food:{log:[]},loads:[],longevity:{bloods:[]},health:{data:{nights:{},nightly:{hrv_sdnn:{}}}},dayBrain:{coach:{locks:{}}}};
 const gap=i%10===0?ri(100,230):-500;
 const illnessStart=ri(43,318),rehabStart=p.injury?ri(50,230):-200,breakdown=r()<.24?ri(83,271):-400;
 const change=r()<.25&&p.family.consent&&p.family.status!=='skipped'?ri(55,290):-1;
 let family=p.family,alternative=['diabetes','bp','heart','cancer','thal','pcos'].find(k=>!family.rows.some(z=>z.k===k));
 const labDays=p.scenario==='missing'?[]:[0,...(i%4!==0?[ri(96,155)]:[]),...(i%3!==0?[ri(272,351)]:[])];
 const a1=ri(49,70),delta=ri(-6,6),ldl=ri(20,42),iron=ri(10,95);
 const days=[],labs=[];
 let month=0,sleepBase=ri(64,77)/10,regular=r()<.6,stepBase=ri(3000,9900),liftBase=ri(25,80),stepDrift=ri(-1900,1900),progress=ri(-2,11);
 let glucose=null,log=[],nextEvent=0,labSignals=[],eligible=[],recorded=[];
 const firstOcc={};
 for(let t=0;t<end;t++){
  if(first[month+1]===t)month++;
  const now=start+t*D,day=date(now),prev=date(now-D),ill=t>=illnessStart&&t<=illnessStart+2;
  const rehab=t>=rehabStart&&t<rehabStart+25;
  if(rehab)s.rehab={active:{cond:'knee'}};else delete s.rehab;
  if(t===change&&alternative)family={confirmed:true,consent:true,status:'reported',rows:[...family.rows,{k:alternative,who:'other'}]};
  if(labDays.includes(t)){
    const a=f((a1+Math.round(delta*t/364))/10);
    const entries=[['hba1c',a,'%'],['ldl',f((ldl+ri(-2,2))/10),'mmol/L'],['ferritin',Math.max(6,iron+ri(-9,15)),'ng/mL'],['vitd',ri(32,110),'nmol/L'],['glucose',ri(76,125),'mg/dL'],['hb',ri(112,161),'g/L']];
    const raw=entries.map(([id,value,unit])=>({id,value,unit,at:now-2*D,confirmed:true,fasting:true}));
    const g=gate(raw,now,B,{sex:p.sex});assert.equal(g.usable.length,6);
    log.push(...g.archive);labs.push([t+1,date(now-2*D),...entries.map(e=>e[1])]);glucose=a;
    s.longevity.bloods=log;BP.update(s,now);
    labSignals=canonical(BP.getBloodsSignals(s,now),B);
    recorded=labSignals.map(a=>a.id);
  }
  const due=BP.retestsDue(s,now).map(x=>x.rule);
  eligible=labSignals.filter(v=>v.at>=now-BS.BLOODS_STALE_DAYS*D&&!due.includes(v.id));
  const bloods=BS.normBloods(BS.bloodsForBrain(eligible,p.sex));
  const short=r()<(regular?.19:.35),hours=short?ri(44,59)/10:f(clamp(sleepBase+(r()-.43)*1.8,6,9));
  const effect=group===0||group===1&&month<6||group===2&&month>=6;
  const check=r()<(weak?.46:.87),off=t>=gap&&t<gap+28;
  const wear=device&&!off&&r()<.94,known=wear||check;
  const sleep=known?hours:null;
  const low=r()<(short&&effect?.83:.16),stress=check?ri(1,7):null;
  const lowMood=t>=breakdown&&t<breakdown+21;
  const mood=check?(lowMood?ri(1,2):r()<.12?ri(1,2):ri(3,5)):null;
  const energy=check?low?1:ri(2,3):null;
  const sore=check?ri(1,6):null;
  const hrv=wear?Math.round(baseline*(.8+.4*r())*(short?.9:1)):null;
  const hc=s.health.data;
  if(wear){hc.nights[prev]={asleepMin:Math.round(sleep*60),sourceName:'Synthetic wearable'};hc.nightly.hrv_sdnn[prev]={value:hrv,source:'fixture',sourceName:'Synthetic wearable'}}
  delete hc.nights[date(now-183*D)];delete hc.nightly.hrv_sdnn[date(now-32*D)];
  if(check)s.readiness.unshift({at:now,stress,soreness:sore,...(!wear?{sleepH:hours}:{})});
  if(period&&t===periodStart){starts.push(day);phaseDay=t;periodStart+=length+ri(-2,2)}
  const observed=period&&t-phaseDay>=0&&t-phaseDay<4;
  const pre=period&&t<periodStart&&periodStart-t<=4;
  const cramps=check&&period?(observed&&r()<.59?ri(2,3):0):null;
  const cravings=check?(r()<(strong&&pre?.79:.08)?ri(2,3):0):null;
  if(check||ill)s.moodLog.unshift({day,at:now,...(check?{mood,energy}:{}),x:{ill,cravings,cramps}});
  if((ill&&i%5===1)||t%61===21)s.dayBrain.coach.locks[day]={lock:true};
  const C=cycle==='off'?null:BS.cycleForBrain({status:cycle,paused:cycle==='paused',phase:observed?{status:'observed'}:null,starts, nextStart:starts.length>=3?date(start+(phaseDay+Math.round((phaseDay-offset)/(starts.length-1)))*D):null});
  const opt={now,cycle:C,bloods};
  const d=BT.decideToday(s,opt);BT.applyToday(s,d,now);
  assert.equal(d.day,day);assert.ok(d.changes.length<=2&&d.cards.length<=3);
  const protectedDay=plan(d,{ill,critical:eligible.some(v=>v.band==='urgent')});
  const agenda=questions(family,{usable:eligible.map(x=>x.id),recorded,cycleAllowed:cycle!=='off'&&cycle!=='paused',irregular:cycle==='irregular'});
  const why=d.changes.filter(c=>!c.undone).map(c=>c.rule);
  const sleepLink=d.patterns.some(x=>x.id==='sleep'&&x.outcomes.includes('lowEnergy'));
  const cycleLink=d.patterns.some(x=>x.kind==='cycle');
  const pattern=d.patterns.length>0;
  const hasBase=!!d.signals.stress?.baseline,hasHRV=!!d.signals.hrv?.baseline;
  const fore=d.cards.some(c=>c.kind==='forecast'),support=d.cards.some(c=>c.kind==='support');
  const illnessLock=ill&&d.locked,unsafe=illnessLock&&!d.changes.some(x=>['rest','rest-day'].includes(x.value));
  const planned=why.includes('cycle.pattern-planned');
  const cycleClaim=d.cards.some(c=>c.id==='forecast.cycle'&&c.text.includes('lightened today'));
  const mismatch=cycleClaim&&!d.changes.some(c=>!c.undone&&['rest','lighter','rest-day','less'].includes(c.value));
  const changes=d.changes.map(c=>c.setting+'='+c.value).sort().join('|');
  let differs=null;
  if(t===0||first[month+1]===t+1){
   const sc={profile:s.profile,plan:s.plan,rehab:s.rehab,readiness:s.readiness.filter(v=>v.at===now),moodLog:s.moodLog.filter(v=>v.at===now),health:{data:{nights:wear?{[prev]:hc.nights[prev]}:{},nightly:{hrv_sdnn:wear?{[prev]:hc.nightly.hrv_sdnn[prev]}:{}}}},dayBrain:{coach:s.dayBrain.coach}};
   const control=BT.decideToday(sc,{...opt,cycle:C?{...C,starts:[],nextStart:null}:null});
   differs=+(changes!==control.changes.map(c=>c.setting+'='+c.value).sort().join('|'));
   if(t===0)assert.equal(differs,0)
  }
  for(const [k,v] of Object.entries({hasBase,hasHRV,pattern,sleepLink,cycleLink,fore,planned,support}))if(v&&firstOcc[k]==null)firstOcc[k]=t+1;
  // Only AFTER the morning decision, reveal that day's outcomes. These are not affected by any rule.
  const slot=r()<.5?'am':'pm',pref=!!(late^(switcher&&month>=6));
  const possible=!rehab&&!ill&&r()<.74,logged=possible&&r()<(weak?.4:.91);
  const walk=logged?+(r()<(neutral?.57:(slot==='pm')===pref?.84:.33)):null;
  const steps=wear?Math.max(1000,Math.round(stepBase+stepDrift*t/364+ri(-2100,2100))):null;
  const protein=r()<.71?ri(61,164):null;
  if(protein)s.food.log.push({at:now+D*.33,kcal:ri(1600,2670),protein});
  const workout=[1,3,5].includes(new Date(now).getDay())&&r()<.82&&!ill&&!rehab;
  const effort=workout?ri(4,8):null;
  if(workout){
    s.loads.push({at:now+D*.29,rpe:effort,minutes:ri(30,60)});
    for(const ex of ['lift1','lift2'])s.sessions.push({at:now+D*.29,ex,kg:liftBase+Math.round(progress*t/364)+ri(-1,1),reps:6});
  }
  for(const [arr,n] of [[s.readiness,181],[s.moodLog,181]])while(arr.length&&arr.at(-1).at<now-n*D)arr.pop();
  for(const [arr,n] of [[s.loads,42],[s.sessions,43],[s.food.log,10]])while(arr.length&&arr[0].at<now-n*D)arr.shift();
  days.push([month+1,sleep,energy,mood,stress,hrv,steps,protein,effort,+rehab,+ill,slot,walk,+!!firstOcc.hasBase,+!!firstOcc.hasHRV,+pattern,+sleepLink,+cycleLink,+fore,+planned,+support,changes,why.join('|'),differs,+illnessLock,+unsafe,+mismatch,+cycleClaim,eligible.length,eligible.some(x=>x.id==='hba1c')?glucose:null,agenda.join('|'),protectedDay.action,+d.locked,+observed,cramps,cravings,+wear,+!!d.signals.protein,+!!d.signals.adherence,+!!d.signals.hrv?.baseline,+!!d.signals.stress?.baseline]);
 }
 return {id:p.id,age:p.age,sex:p.sex,goal:p.goal,cycle,device,group:sleepEffect,walkGroup:switcher?'reverses':neutral?'neutral':weak?'sparse':'stable',late,firstOcc,labs,family:p.family,update:change!==-1&&alternative?[change+1,alternative]:null,days};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
const [repo,lo,hi,out]=process.argv.slice(2);await load(repo);
fs.mkdirSync(out,{recursive:true});
for(let i=+lo;i<=+hi;i++){
 const v=simulate(i);fs.writeFileSync(path.join(out,v.id+'.json.gz'),gzipSync(JSON.stringify(v),{level:2}));
 if(i%25===0)console.log('completed',i);
}
}
