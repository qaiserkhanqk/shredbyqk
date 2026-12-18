import test from 'node:test';
import assert from 'node:assert/strict';
import * as PM from '../js/personal-model.js';
import * as Phone from '../js/personal-model-app.js';
import {canon} from '../js/muhammad-safety.js';
import {preRoute,offlineReply} from '../js/chatbot.js';
import {fitnessAge,liveFitAge} from '../js/fitnessage.js';
import {allScores} from '../js/scores.js';
import {lapseMsg} from '../tools/push-checkins.mjs';
import {careSummary} from '../js/dash.js';
const day='2026-12-12', morning=Date.parse(day+'T07:30:00'), evening=morning+12*36e5, D=864e5;
const profile=()=>({moodLog:[{at:morning,day,energy:2}],sessions:[],profile:{}});
const input={age:34,sex:'female',waistCm:80,rhr:70,active:true};
const old={...input,...fitnessAge(input),waist:80,at:morning};
const T=[old], S=[{at:morning}];
test('morning energy and delayed evening entry agree with one import',()=>{
 const a=profile(); Phone.update(a,null,morning); a.sessions.push({at:evening});
 const first=structuredClone(Phone.update(a,null,evening).pred);
 assert.deepEqual(first.all,[[0,0],[1,1]]);
 assert.deepEqual(first,Phone.update({...profile(),sessions:a.sessions},null,evening).pred);
 assert.deepEqual(Phone.update(a,null,evening).pred,first);
});
test('late correction updates training counts and preserves a plan record',()=>{
 const m=PM.newModel(); PM.observe(m,day,{slot:'am',done:0}); PM.noteDecision(m,{day,hold:true});
 PM.observe(m,'2026-12-13',{energy:2}); PM.observe(m,day,{slot:'am',done:1});
 assert.deepEqual(m.pred.all,[[1,1],[0,0]]);assert.equal(m.decisions[0].hold,true);
});
test('training sets in one period counted together, morning and evening survive',()=>{
 const a=profile();a.sessions=[{at:evening},{at:morning+36000},{at:morning},{at:morning}];
 assert.deepEqual(Phone.update(a,null,evening).pred.all,[[1,1],[1,1]]);
 a.sessions.splice(0,1);assert.deepEqual(Phone.update(a,null,evening+D).pred.all,[[1,1],[0,0]]);
 a.dayBrainPrefs={off:{training:true}};const m=Phone.update(a,null,evening+D);
 assert.deepEqual(m.pred.all,[[0,0],[0,0]]);assert.equal(m.rows[day].energy,2);
});
test('deleted workout becomes unknown',()=>{
 const a=profile();a.sessions=[{at:evening}];Phone.update(a,null,evening);
 a.sessions=[];const m=Phone.update(a,null,evening+D);
 assert.equal(m.rows[day].done,undefined);assert.deepEqual(m.pred.all,[[0,0],[0,0]]);
});
test('57-night boundary, leap day and all memory layers',()=>{
 const m=PM.newModel();
 for(let i=1;i<=183;i++){
  const k=new Date(Date.UTC(2024,1,27+i)).toISOString().slice(0,10);
  PM.observe(m,k,{sleep:7});
  if(![1,7,8,56,57,182,183].includes(i))continue;
  const s=PM.signal(m,'sleep',k);assert.equal(s.missing,0);
  assert.deepEqual(Object.values(s.layers).map(x=>x.n),[Math.min(i,7),Math.max(0,Math.min(i,56)-7),Math.max(0,Math.min(i,182)-56),Math.max(i-182,0)]);
 }
});
test('late sleep import before the first recorded day expands the denominator',()=>{
 const m=PM.newModel();PM.observe(m,day,{sleep:7});PM.observe(m,'2026-12-10',{sleep:8});
 assert.equal(PM.signal(m,'sleep',day).missing,0.33);
});
test('a gap can request review but cannot create a new measurement',()=>{
 assert.equal(old.fitnessAge,31);
 for(const n of [13,14,59,60,90,365]){
  const now=morning+n*D, live=liveFitAge(T,S,now);
  assert.equal(live.fitnessAge,31);assert.equal(live.at,morning);assert.equal(live.active,true);
  assert.equal(allScores({...profile(),fitage:T,sessions:S},now).fitness.age,31);
 }
 assert.equal(liveFitAge(T,S,morning+14*D).needsUpdate,true);
 assert.equal(liveFitAge([],S,morning),null);assert.equal(T.length,1);
});
test('a confirmed update still changes the calculation',()=>{
 const newer={...old,...fitnessAge({...input,active:false}),active:false,at:morning+15*D};
 const r=liveFitAge([...T,newer],S,morning+16*D);
 assert.equal(r.fitnessAge,44);assert.equal(r.at,newer.at);
});
test('no speculative age sent to coach or through legacy push',()=>{
 const legacy={name:'A',care:{fitAge:{fa:31,ifStopped:44}},last_train:'2026-11-28'};
 assert.equal(lapseMsg(legacy,day),null);
 assert.equal(careSummary({profile:{},fitage:T},evening).fitAge.ifStopped??null,null);
});
test('discouragement is not fainting',()=>{
 assert.equal(offlineReply('I feel like I have failed').topic,'lift');
 for(const s of ['I feel like I have failed','I FAILED','I failed the last rep','I feel like I’ve failed.']){
  assert.doesNotMatch(canon(s),/fainted/);assert.notEqual(preRoute(s).reason,'Red flag');
 }
});
test('genuine fainting still reaches the safety route even with mixed intent or a typo',()=>{
 for(const s of ['I have fainted','I failed, then I fainted','I fainetd','I passed out','I fainted after running'])assert.equal(preRoute(s).reason,'Red flag',s);
});
test('phone completions alone do not establish a probability of completing a plan',()=>{
 const a=profile();a.sessions=Array.from({length:20},(_,i)=>({at:evening-i*D}));
 const m=Phone.update(a,null,evening);
 assert.equal(PM.predict(m,day,'pm').p,undefined);assert.equal(PM.timingOffer(m,day),null);
 // 18 Dec 2026, deliberate change: the suggest switch now ships on (QK); phone completions still give no probability or offer.
 assert.equal(PM.LEARN_FLAGS.suggest,true);
});
