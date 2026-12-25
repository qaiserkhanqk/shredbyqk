// Ported from the Injury & Recovery brief's kit (camera/today.test.mjs) on 25 Dec 2026 by the camera helper.
// Only the import paths changed. Every assertion is the kit's. Run: node tests/ir-resolve-today.test.mjs
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resolveToday} from '../js/ir-resolve-today.js'
import {data,s,f} from './fixtures/ir-camera-synthetic.mjs'
const item={member:s.member,version:s.decisionVersion,episodes:[s.episode],checked:true,individuallyPermitted:true,
  prescriptionId:'test-only',id:'camera',tags:['test','jumping'],kind:'test'}
const work={...item,id:'resolved',kind:'exercise',tags:['seated'],phaseIndex:1,dose:'fixture only',instructions:'test only'}
const ledger={member:s.member,version:s.decisionVersion,verified:true,expires:1200,episodes:[{id:s.episode,side:'left'}],holds:[]}
const held={...ledger,holds:[{episode:s.episode,side:'left',origin:'member',limits:['jumping']}]}
const run=(x={})=>resolveToday({input:data,mode:'preview',ledger,tests:[item],byPhase:{1:[work]},...x})
test('offers the explicitly permitted camera task',()=>assert.equal(run({mode:'check'}).tests[0],item))
test('reported no jump hold removes jump test',()=>assert.deepEqual(run({mode:'check',ledger:held}).tests,[]))
test('hold blocks later entry even when angle is good',()=>assert.equal(run({ledger:held}).start,null))
test('keeps already permitted first-phase work when compatible',()=>{
  const input={...data,facts:{...f,maxPhase:0}}
  assert.equal(run({input,ledger:held,byPhase:{0:[{...work,phaseIndex:0}]}}).exercises[0].id,work.id)
})
test('preserves exact dose and instructions for execution',()=>assert.deepEqual(run().exercises,[work]))
test('no instructions, no launch',()=>assert.equal(run({byPhase:{1:[{...work,instructions:''}]}}).exercises.length,0))
test('old version fails closed',()=>assert.equal(run({ledger:{...ledger,version:'old'}}).start,null))
test('another account fails closed',()=>assert.equal(run({ledger:{...ledger,member:'other'}}).start,null))
test('no expired ledger',()=>assert.equal(run({ledger:{...ledger,expires:999}}).start,null))
test('no unapproved test',()=>assert.equal(run({mode:'check',tests:[{...item,individuallyPermitted:false}]}).tests.length,0))
test('no wrong episode preview',()=>assert.equal(run({byPhase:{1:[{...work,episodes:['other']}]}}).start,null))
test('no emergency checks deferred for a report',()=>assert.equal(resolveToday({input:{scope:{route:'emergency'}}}).state,'emergency'))

test('pain stops the next recording',()=>assert.equal(run({mode:'check',input:{...data,attempts:[{...data.attempts[0],status:'pain'}]}}).state,'rescreen'))
test('stop at any point',()=>assert.equal(run({mode:'check',input:{...data,attempts:[{...data.attempts[0],status:'stop'}]}}).state,'stop'))
test('malformed task tags fail closed',()=>assert.equal(run({mode:'check',tests:[{...item,tags:{}}]}).tests.length,0))
