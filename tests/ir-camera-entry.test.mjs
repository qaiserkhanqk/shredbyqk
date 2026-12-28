// Ported from the Injury & Recovery brief's kit (camera/entry.test.mjs) on 25 Dec 2026 by the camera helper.
// Only the import paths changed. Every assertion is the kit's. Run: node tests/ir-camera-entry.test.mjs
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCamera,proposeStart,compareROM,movementGate} from '../js/ir-camera-entry.js'
import {captureEvent} from '../js/ir-rom-adapter.js'
import {s,p,a,f,gate,data,task,checks} from './fixtures/ir-camera-synthetic.mjs'
const entry=(x={})=>proposeStart({...data,...x})
const start=x=>entry(x).phaseIndex
const scope=x=>({scope:{...s,...x}})
const facts=x=>({facts:{...f,...x}})
const attempt=x=>({attempts:[{...a,...x}]})
const update=x=>({protocol:{...p,...x}})
test('all independent prerequisites met, second phase proposed, no permission',()=>{const v=entry();assert.equal(v.phaseIndex,1);assert.equal(v.commit,false);assert.equal(v.needsConfirmation,true)})
test('fail closed on empty context',()=>assert.equal(proposeStart().phaseIndex,null))
for(const route of ['emergency','urgent','stop','assess'])test(route+' before measurement or login',()=>assert.equal(proposeStart({scope:{route}}).state,route))
for(const k of ['screenComplete','ordersResolved','ledgerReady','consentCurrent'])test(k,()=>assert.equal(start(scope({[k]:false})),null))
for(const k of ['factsVerified','symptomsStable','baseFunctionMet','historyComplete','noUnresolvedPain','baseEntryPermitted'])test(k,()=>assert.equal(start(facts({[k]:false})),null))
for(const k of ['timeVerified','priorMilestones','functionVerified','loadingVerified','stagePermitted'])test('missing '+k,()=>assert.equal(start(facts({stages:[f.stages[0],{...f.stages[1],[k]:false}]})),0))
for(const k of ['episode','member','condition','side','ruleVersion','decisionVersion'])test('cannot reuse other '+k,()=>assert.equal(start(attempt({[k]:'other'})),null))
for(const k of ['view','unit','model','method','setup','limb','protocol','device'])test('changed '+k,()=>assert.notEqual(start(attempt({[k]:'other'})),1))
for(const k of ['viewOK','sideOK','trackingOK','repeatsOK','timingOK','sourceOK','protocolOK','ok'])test('bad '+k,()=>assert.equal(start(attempt({quality:{...a.quality,[k]:false}})),0))
for(const value of [NaN,null,Infinity,181,-1,'140'])test('invalid value '+value,()=>assert.equal(start(attempt({value})),0))
test('permission cap',()=>assert.equal(start(facts({maxPhase:0})),0))
test('overlapping uncertainty at cutoff',()=>assert.equal(entry(attempt({value:102})).reason,'uncertain'))
test('no rounding into pass',()=>assert.equal(start(attempt({value:104.999})),0))
test('pain requires rescreening, never a technical skip',()=>assert.equal(entry(attempt({status:'pain'})).state,'rescreen'))
test('old passing result superseded by retry',()=>assert.equal(start({attempts:[a,{...a,at:900,seq:2,status:'retry'}]}),0))
test('old passing result superseded by skip',()=>assert.equal(start({attempts:[a,{...a,at:900,seq:2,status:'skip'}]}),0))
test('replayed sequence',()=>assert.equal(start({attempts:[a,a]}),0))
test('no camera, independent first-phase eligibility only',()=>assert.equal(start({attempts:[]}),0))
test('no camera, no independent clearance',()=>assert.equal(start({...facts({baseEntryPermitted:false}),attempts:[]}),null))
test('unreviewed protocol',()=>assert.equal(start(update({active:false})),null))
test('later entry disabled',()=>assert.equal(start(update({allowLaterEntry:false})),0))
test('no self-entry to clinician-led pathway',()=>assert.equal(start(update({track:'clinician-led'})),null))
test('exact approved phase still requires every prerequisite',()=>{const x={...update({track:'clinician-led'}),...facts({orderId:'order',orderedPhase:1})};assert.equal(start(x),1);assert.equal(start({...x,attempts:[]}),null)})
test('order forbids later stage',()=>assert.equal(start({...update({track:'clinician-led'}),...facts({orderId:'order',orderedPhase:0})}),0))
test('expired observation',()=>assert.equal(start(attempt({expires:1000})),0))
test('pre-episode observation',()=>assert.equal(start(attempt({at:0})),null))
test('future observation',()=>assert.equal(start(attempt({at:1001})),null))
test('active plan cannot be reset during a retest',()=>assert.equal(start(scope({mode:'retest'})),null))
test('unknown quality',()=>assert.equal(start(attempt({quality:null})),0))
test('ankle camera remains advisory',()=>assert.equal(readCamera(s,{...gate,test:'ankleDorsiflexion'},{...a,test:'ankleDorsiflexion'},1000).use,'display'))
test('no clinical margin means no placement authority',()=>assert.equal(movementGate(s,{...gate,margin:null},[a],1000),'display-only'))
test('lower is better only when explicitly declared',()=>assert.equal(movementGate(s,{...gate,op:'at-most',cut:121},[a],1000),'met'))
test('one degree does not restore loading',()=>assert.equal(compareROM(s,gate,a,{...a,at:900,captureId:'new-take',value:112},1000),'within-margin'))
test('method change',()=>assert.equal(compareROM(s,gate,a,{...a,at:900,method:'sensor'},1000),'new-baseline'))
test('larger improvement is for review',()=>assert.equal(compareROM(s,gate,a,{...a,at:900,captureId:'new-take',value:120},1000),'improvement-for-review'))
test('bad quality cannot imply improvement',()=>assert.equal(compareROM(s,gate,a,{...a,at:900,captureId:'new-take',value:120,quality:{...a.quality,level:'fair'}},1000),'no-claim'))
const def={unit:'°',view:'side'},result={test:'kneeFlexion',method:'camera',unit:'°',ok:true,side:'L',value:120,quality:{level:'good'}}
const recording={ok:true,score:98,confidence:{level:'good'}}
const cap=x=>captureEvent({scope:s,task,definition:def,result,recording,checks,seq:1,at:800,expires:1400,now:1000,...x})
test('good capture',()=>assert.equal(cap().event.value,120))
test('wrong side',()=>assert.equal(cap({result:{...result,side:'R'}}).state,'retry'))
test('no demo evidence',()=>assert.equal(cap({task:{...task,source:'demo'}}).state,'blocked'))
test('expired request',()=>assert.equal(cap({scope:{...s,decisionVersion:'v11'}}).state,'blocked'))
test('missing quality',()=>assert.equal(cap({recording:{...recording,confidence:null}}).state,'retry'))
test('rejected global quality despite score',()=>assert.equal(cap({recording:{...recording,ok:false}}).state,'retry'))
test('missing expected side of bilateral task',()=>assert.equal(cap({definition:{...def,bothSides:true},result:{...result,R:110}}).state,'retry'))
test('sensor-only cannot start camera',()=>assert.equal(cap({definition:{...def,sensorOnly:true}}).state,'blocked'))

test('reprocessing a capture cannot show change',()=>assert.equal(compareROM(s,gate,a,{...a,at:900,value:120},1000),'no-claim'))
test('incomparable sources cannot show change',()=>assert.equal(compareROM(s,gate,a,{...a,at:900,captureId:'file1',source:'file',value:120},1000),'new-baseline'))
test('paired gates refuse separate valid but unmatched takes',()=>{
  const both=['L','R'].map(limb=>({...gate,limb,paired:true}))
  const protocol={...p,entry:[p.entry[0],{...p.entry[1],camera:both}]}
  const right={...a,limb:'R'}
  assert.equal(start({protocol,attempts:[a,right]}),1)
  assert.equal(start({protocol,attempts:[a,{...right,captureId:'other'}]}),0)
  assert.equal(start({protocol,attempts:[a,{...right,at:801}]}),0)
})
