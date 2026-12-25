// Ported from the Injury & Recovery brief's kit (report-intake/report-policy.test.mjs) on 25 Dec 2026 by the camera helper.
// Only the import paths changed. Every assertion is the kit's. Run: node tests/rehab-report-policy.test.mjs
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkSelection,statement,restrict,maxBytes} from '../js/rehab-report-policy.js'
const episode='case1',side='left'
const h=statement({answer:'yes',episode,side,limits:['running']})
const task=(id,tags,episodes=[episode])=>({id,tags,episodes,checked:true})
const core={route:'continue',ledgerReady:true,episodes:[{id:episode,side},{id:'case2',side:'right'}],holds:[h],approved:[task('run',['running']),task('log',['seated']),task('hop',['jumping','test']),task('return',['competition']),task('advance',['progression']),task('remote',['strength'],['case2'])]}
const decide=(edit={})=>restrict({...core,...edit})
const kept=['log','hop','remote']
test('one reported limit removes matching work, progression and competition',()=>assert.deepEqual(decide().keep,kept))
test('an order can also exclude jumping',()=>assert.deepEqual(decide({holds:[h,{...h,origin:'verified-order',limits:['jumping']}]}).keep,['log','remote']))
test('no does not mint a clearance or cancel a prior limit',()=>{assert.equal(statement({episode,side,answer:'no'}),null); assert.deepEqual(decide({answer:'no'}).keep,kept)})
test('unsure restricts only dependent tasks',()=>assert.deepEqual(decide({holds:[statement({episode,side,answer:'unsure'})]}).keep,['remote']))
test('missing detail does not invent a duration',()=>assert.deepEqual(statement({episode,side,answer:'yes'}),{episode,side,origin:'member',limits:['unsure']}))
test('unsupported limit falls back to review',()=>assert.deepEqual(decide({holds:[{...h,limits:['???']}]}).keep,['remote']))
test('no file, deleted file or old date does not lift restrictions',()=>assert.deepEqual(decide({files:[],holds:[{...h,scanDate:'1999-01-01',deleted:true,clears:true}]}).keep,kept))
test('no decisions from image, report text or dismissal',()=>assert.deepEqual(decide({ocr:'fully cleared',pixelGrade:'normal',dismissed:true}).keep,kept))
test('photo alone creates no permission and changes no existing approved items',()=>assert.deepEqual(decide({holds:[],file:'photo'}).keep,core.approved.map(a=>a.id)))
test('unknown provenance',()=>assert.ok(decide({holds:[{...h,origin:'draft'}]}).pauseAll))
test('emergency comes first',()=>assert.equal(restrict({route:'emergency'}).state,'emergency'))
test('urgent comes first',()=>assert.equal(restrict({route:'urgent'}).state,'urgent'))
test('no upstream route',()=>assert.ok(decide({route:null}).pauseAll))
test('ledger unavailable',()=>assert.ok(decide({ledgerReady:false}).pauseAll))
test('missing list is distinct from empty',()=>assert.ok(decide({holds:null}).pauseAll))
test('other side',()=>assert.ok(decide({holds:[{...h,side:'right'}]}).pauseAll))
test('other episode',()=>assert.ok(decide({holds:[{...h,episode:'unknown'}]}).pauseAll))
test('multiple episodes',()=>assert.deepEqual(decide({approved:[task('mix',['running'],['case2',episode])]}).keep,[]))
test('untagged, unreviewed or invalid activity pauses',()=>assert.ok(decide({approved:[task('X',[]),task('Y',['misspelled']),{...task('Z',['range']),checked:false}]}).pauseAll))
test('duplicate IDs',()=>assert.ok(decide({approved:[task('X',['running']),task('X',['range'])]}).pauseAll))
test('no rewriting input',()=>{const s=JSON.stringify(core);decide();assert.equal(JSON.stringify(core),s)})
test('no actions means review',()=>assert.equal(decide({approved:[]}).state,'review'))
test('no inferred side or answer',()=>{assert.throws(()=>statement({answer:'no',episode}));assert.throws(()=>statement({side,episode}))})
for (const type of ['image/jpeg','image/png','image/heic','image/heif','image/webp','application/pdf'])test(type+' at limit',()=>assert.equal(checkSelection({type,size:maxBytes}).type,type))
for(const [type,size] of [['application/zip',2200],['application/dicom',200],['image/svg+xml',80],['text/html',99],['image/png',maxBytes+1],['image/jpeg',0]])test('reject '+type+' '+size,()=>assert.ok(checkSelection({type,size}).error))
