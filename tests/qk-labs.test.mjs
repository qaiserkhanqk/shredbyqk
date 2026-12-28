import assert from 'node:assert/strict';
import test from 'node:test';
import * as BP from './helpers/bloods-off.mjs'; // js/bloodsplan.js with the blood switch off, the state these checks describe (27 Dec 2026); on: tests/bloods-switch.test.mjs
import * as B from '../js/bloods.js';
import {decideToday} from '../js/brain-today.js';
const now=+new Date('2026-12-12T08:00:00');
const e={id:'ferritin',unit:'µg/L',si:18,lo:30,hi:400,at:now-864e5};
const member=()=>({profile:{sex:'female',age:31},longevity:{bloods:[{...e}]}});
test('no automatic exercise, food, fatigue, supplement or retest action for a ferritin flag',()=>{
 const s=member(); BP.update(s,now);assert.deepEqual(BP.active(s.bloodPlan),[]);
 assert.deepEqual(BP.retests(s.bloodPlan),[]);assert.deepEqual(BP.forSync(s),BP.forSync({}));
 const d=decideToday(s,{now,bloods:{ferritin:{label:'Ferritin',band:'out',dir:'low',date:'2026-12-11'}}});
 assert.ok(!d.changes.some(c=>c.rule.includes('ferritin')));
});
test('retire historical ferritin suggestions after correction or deletion without touching unrelated restrictions',()=>{
 const s=member(); s.bloodPlan=BP.blank();
 Object.assign(s.bloodPlan,{markers:{ferritin:{si:18,sampleAt:e.at}},changes:{'ferritin:lighterDay':{rule:'ferritin'},'hb:lighterDay':{rule:'hb'}},holdUntil:now+50000,
 cards:[{added:['ferritin:lighterDay','hb:lighterDay'],removed:[{rule:'ferritin',why:'old'}]}]});
 s.longevity.bloods=[];BP.update(s,now);
 assert.doesNotMatch(JSON.stringify(s.bloodPlan),/ferritin/);assert.equal(BP.holdActive(s.bloodPlan,now),true);
 assert.equal(BP.active(s.bloodPlan)[0].rule,'hb');assert.deepEqual(s.bloodPlan.cards[0].added,['hb:lighterDay']);
});
test('explicitly invalid units, partial numbers, missing test type and invalid dates cannot be saved',()=>{
 for(const patch of [{unit:'mg/kg'},{value:'18oops'},{id:'madeup'},{at:NaN},{value:'1,8'}])
   assert.equal(B.readResult({...e,value:'18',...patch}).ok,false);
});
// The handoff's private-review.js panel duplicated the ferritin flow already in the app (js/connections.js, Today card
// and Bloods "How this connects"). One flow is kept; the same checks run against it.
import * as C from '../js/connections.js';
test('same lab, different reported symptoms, withdrawal, correction, deletion',()=>{
 const a=member(), b=member();
 for(const k of ['tired','shedding','heavy'])C.report(a,k,true,now);
 const fa=C.ferritin(a,now), fb=C.ferritin(b,now);
 assert.ok(fa.links.some(l=>l.id==='ferritin.heavyPeriods'));assert.match(fa.invitation,/summary/);
 assert.ok(fb.links.every(l=>l.id==='ferritin.lowFlag')); assert.doesNotMatch(JSON.stringify(fb),/tiredness|shedding|heavier periods/);
 assert.deepEqual(BP.forSync(a),BP.forSync(b)); assert.doesNotMatch(JSON.stringify([fa,fb].map(f=>[f.links,f.invitation,f.todayCard,f.choices])),/acne|supplement|mg|iron tablet/i);
 assert.ok(fa.excluded.some(x=>x.id==='ferritin.acne'));
 a.dayBrainPrefs={off:{cycle:true}};assert.ok(!C.ferritin(a,now).links.some(l=>l.id==='ferritin.heavyPeriods'));
 a.longevity.bloods[0].si=45;const fc=C.ferritin(a,now);assert.ok(!fc.flagged && !fc.invitation && !fc.links.length);
 b.longevity.bloods=[];assert.equal(C.ferritin(b,now),null);
});
