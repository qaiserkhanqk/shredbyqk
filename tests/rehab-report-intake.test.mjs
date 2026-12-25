// Ported from the Injury & Recovery brief's kit (report-intake/report-intake.test.mjs) on 25 Dec 2026 by the camera helper.
// Only the import paths changed, and the element ids in the DOM double: the component now
// lives in the app page, so its ids carry an "ri-" prefix (#next is #ri-next, [name=advice] is [name=ri-advice]). Every assertion is the kit's. Run: node tests/rehab-report-intake.test.mjs
// An injected DOM test double. These are callback and state tests, not browser tests.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mountIntake} from '../js/rehab-report-intake.js'
function make(overrides={}){
  const nodes=new Map(),log=[]
  const one=k=>{
    if(!nodes.has(k))nodes.set(k,{hidden:false,focus(){},removeAttribute(){}})
    return nodes.get(k)
  }
  const keys=['camera','gallery','folder']
  const shadow={
    querySelector:one,replaceChildren(){this.gone=true},
    querySelectorAll(s){
      if(s==='[data-pick]')return keys.map(pick=>Object.assign(one('P'+pick),{dataset:{pick}}))
      if(s==='[data-input]')return keys.map(k=>one('[data-input='+k+']'))
      if(s==='#ri-limits input:checked')return [{value:'running'}]
      return []
    }
  }
  const destroy=mountIntake({shadowRoot:shadow},{episode:'k1',side:'left',bodyLabel:'Knee',
    onHold:async a=>{log.push(['hold',a]);return {committed:true}},
    onSave:async a=>{log.push(['file',a]);return {committed:true,where:'device'}},
    onFinish:a=>log.push(['done',a]),onUrgent:()=>log.push(['urgent']),...overrides})
  one('[name=ri-kind]:checked').value='unknown'
  const pick=(type='application/pdf')=>{
    const i=one('[data-input=folder]')
    i.files=[new Blob(['test'],{type})];i.onchange()
  }
  const click=id=>one('#ri-'+id).onclick()
  const answer=x=>{one('[name=ri-advice]:checked').value=x;one('#ri-answer').onchange()}
  const consent=()=>one('#ri-consent').checked=true
  return {shadow,one,log,destroy,pick,answer,click,consent}
}
test('untouched skip',async()=>{const d=make();await d.click('skip');assert.deepEqual(d.log,[['done',{attached:false,held:false,skipped:true}]])})
test('skip cannot discard stated restriction',async()=>{const d=make();d.answer('yes');await d.click('skip');assert.equal(d.log.length,0)})
test('yes without file',async()=>{const d=make();d.answer('yes');await d.click('next');assert.deepEqual(d.log[0][1].limits,['running']);assert.equal(d.log[1][0],'done')})
test('answer required when saving',async()=>{const d=make();d.pick();d.consent();await d.click('next');assert.equal(d.log.length,0)})
test('no consent still preserves limit, then saves once',async()=>{const d=make();d.pick();d.answer('unsure');await d.click('next');assert.equal(d.log.length,1);assert.deepEqual(d.log[0][1].limits,['unsure']);d.consent();await d.click('next');assert.deepEqual(d.log.map(r=>r[0]),['hold','file','done'])})
test('member can remove file before saving',async()=>{const d=make();d.pick('image/png');const url=d.one('#ri-preview').src;assert.ok(url.startsWith('blob:'));await d.click('remove');assert.equal(d.one('#ri-picked').hidden,true);await d.click('skip');assert.equal(d.log[0][1].attached,false)})
test('file rejection',()=>{const d=make();d.pick('application/dicom');assert.match(d.one('#ri-notice').textContent,/written report/)})
test('never show success on rejected file commit',async()=>{const d=make({onSave:async()=>({committed:false})});d.pick();d.consent();d.answer('no');await d.click('next');assert.equal(d.log.length,0);assert.match(d.one('#ri-notice').textContent,/couldn’t confirm/)})
test('failed hold retry uses same key',async()=>{const ids=[];const d=make({onHold:async x=>{ids.push(x.eventId);return {committed:ids.length>1}}});d.answer('yes');await d.click('next');assert.equal(d.log.length,0);await d.click('next');assert.equal(ids[0],ids[1]);assert.equal(d.log.length,1)})
test('double submit',async()=>{const d=make();d.pick();d.consent();d.answer('yes');await Promise.all([d.click('next'),d.click('next')]);assert.deepEqual(d.log.map(r=>r[0]),['hold','file','done'])})
test('urgent help and teardown while saving',async()=>{const d=make();d.answer('yes');d.pick();d.consent();const p=d.click('next');d.click('help');d.destroy();await p;assert.equal(d.shadow.gone,true);assert.deepEqual(d.log.map(r=>r[0]),['hold','urgent'])})
