import test from 'node:test';
import assert from 'node:assert/strict';
import * as App from '../js/personal-model-app.js';
import * as PM from '../js/personal-model.js';
import * as WL from '../js/worklog.js';
import {sessionRow} from '../js/sync.js';
const day='2026-12-12', t=+new Date(day+'T08:00:00'), now=t+13*36e5;
// 23 Dec 2026, deliberate change. QK's decision of 22 Dec 2026: a workout counts as done only when it is finished
// (js/personal-model-app.js, js/evidence.js sessionIndex). These samples were bare sets with no Finish record, so they
// stopped counting. They now carry what the app really saves: a weight, a workout id and the Finish record. finish()
// writes that record for every workout that has sets, and drops it when its sets are gone. Assertions unchanged.
const finish=s=>{ if(!Array.isArray(s.sessions)) return s; const g=new Map();
 for(const x of s.sessions){ if(!x||x.demo||x.type==='W'||!Number.isFinite(x.at)) continue; const id=x.sameWorkoutAs||x.workoutId; if(!id) continue;
  const e=g.get(id)||{first:x.at,last:x.at,opp:null}; e.first=Math.min(e.first,x.at); e.last=Math.max(e.last,x.at); e.opp=e.opp||x.opportunityId||null; g.set(id,e); }
 const dk=t=>{const d=new Date(t);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
 s.opportunities=[...(s.opportunities||[]).filter(o=>!o.autoFinish),...[...g].filter(([id,e])=>!(s.opportunities||[]).some(o=>!o.autoFinish&&(o.workoutId===id||o.id===e.opp)))
  .map(([id,e])=>({id:e.opp||'o-'+id,workoutId:id,day:dk(e.first),slot:new Date(e.first).getHours()<12?'am':'pm',status:'completed',at:e.last+6e4,rev:1,kind:'strength',autoFinish:true}))];
 return s; };
const set=(id,h=0)=>({at:t+h*36e5,workoutId:id,ex:'row',reps:10,kg:40});
const count=s=>App.update(finish(s),null,now).pred.all;
test('two distinct AM sessions, independent of set order, watched copy and retries',()=>{
 const s={sessions:[set('a'),set('b',2),set('a',1),{...set('watch',5),sameWorkoutAs:'a',source:'watch'}]};
 assert.deepEqual(count(s),[[2,2],[0,0]]); const a=structuredClone(s.pmodel);
 s.sessions.reverse();count(s);assert.deepEqual(s.pmodel,a);
 s.sessions=s.sessions.filter(x=>x.workoutId!=='b');assert.deepEqual(count(s),[[1,1],[0,0]]);
});
test('one workout crossing noon stays one workout across a restart and a clock adjustment',()=>{
 const w={start:t+3*36e5,day:new Date(t).toDateString()};
 const x=WL.workoutStamp(w),y=WL.workoutStamp(JSON.parse(JSON.stringify(w)));
 assert.ok(x.workoutId && x.opportunityId);assert.deepEqual(x,y);
 const s={sessions:[{...set('z',5),...x},{...set('z',3),...y}]};
 assert.deepEqual(count(s),[[1,1],[0,0]]);
 s.sessions.splice(1);assert.deepEqual(count(s),[[1,1],[0,0]]);
 assert.equal(sessionRow('fake',s.sessions[0]).workoutId,undefined);
});
test('same id across noon even without a start, plus a warmup and demo',()=>{
 assert.deepEqual(count({sessions:[set('abc',5),set('abc',3),{...set('d',6),demo:true},{...set('w',7),type:'W'}]}),[[1,1],[0,0]]);
});
test('a missing or incomplete cache preserves history but explicit withdrawal takes priority',()=>{
 const s={sessions:[set('a')],moodLog:[{at:t,day,energy:2}]};count(s);delete s.sessions;
 assert.deepEqual(count(s),[[1,1],[0,0]]);
 s.sessions=[];s.modelLoading={training:true};assert.deepEqual(count(s),[[1,1],[0,0]]);
 s.dayBrainPrefs={off:{training:true}};assert.deepEqual(count(s),[[0,0],[0,0]]);
 assert.deepEqual(s.pmodel.rows[day],{energy:2});
});
test('label revisions do not rewrite a forecast, and silence never becomes a miss',()=>{
 const s={sessions:[],opportunities:[]}, a={id:'test',day,slot:'pm',plannedAt:now-100,at:t,status:'scheduled',rev:1};
 s.opportunities.push(a);App.update(s,null,t);assert.equal(s.pmodel.forecasts.length,1);
 const issued=structuredClone(s.pmodel.forecasts[0]);assert.equal(issued.p,null);
 assert.deepEqual(count(s),[[0,0],[0,0]]);
 const event={...a,status:'confirmed-missed',rev:2,at:now};s.opportunities.push(event);count(s);
 s.opportunities.unshift({...event,status:'completed',rev:3});count(s);count(s);
 assert.deepEqual(s.pmodel.forecasts,[issued]);
 assert.deepEqual(s.pmodel.evaluations.map(x=>x.status),['confirmed-missed','completed']);
 assert.equal(PM.timingOffer(s.pmodel,day),null);
 s.dayBrainPrefs={off:{training:true}};count(s);assert.deepEqual(s.pmodel.forecasts,[]);assert.deepEqual(s.pmodel.evaluations,[]);
});
test('a completed plan and its sets contribute once without counting actual time as planned time',()=>{
 const s={sessions:[{...set('abc'),opportunityId:'o1'}],opportunities:[{id:'o1',status:'completed',slot:'pm',rev:2,day,at:now,plannedAt:now-1}]};
 assert.deepEqual(count(s),[[1,1],[0,0]]);
 assert.equal(s.pmodel.forecasts.length,0);
 assert.equal(s.pmodel.rows[day].opportunities[0].slot,'pm');
});
test('unconfirmed plans never create a negative label',()=>{
 for (const status of ['scheduled','offered','accepted','rescheduled','cancelled','blocked','partial','unknown']) {
  const s={sessions:[],opportunities:[{id:'o',day,slot:'pm',at:t,status,rev:1,plannedAt:now}]};
  assert.deepEqual(count(s),[[0,0],[0,0]]);assert.equal(s.pmodel.rows[day]?.done,undefined);
 }
});
test('source withdrawal clears training labels, and forgetting clears every extra field',()=>{
 const m=PM.newModel();m.forecasts=[{id:'old'}];m.evaluations=[{id:'old'}];m.descriptiveOnly=true;
 PM.forget(m);assert.deepEqual(m,PM.newModel());
});
test('partial health cache, revoked source and explicit deletion are distinct',()=>{
 const s={health:{data:{nights:{'2026-12-11':{asleepMin:360}}}}};count(s);
 delete s.health;count(s);assert.equal(s.pmodel.rows[day].sleep,6);
 s.health={data:{nights:{}}};count(s);assert.equal(s.pmodel.rows[day]?.sleep,undefined);
 s.health.data.nights['2026-12-11']={asleepMin:420};count(s);s.modelLoading={health:true};s.dayBrainPrefs={off:{health:true}};count(s);
 assert.equal(s.pmodel.rows[day]?.sleep,undefined);
});
