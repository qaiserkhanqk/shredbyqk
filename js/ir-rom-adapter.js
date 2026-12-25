// Injury & Recovery brief, section 05 (camera helper, 25 Dec 2026). Ported from the brief's implementation kit
// (injury-kit/camera/rom-adapter.mjs); captureEvent below is the kit's, unchanged. captureQuality (bottom) is the same
// measurement checks on their own, for js/rehab.js cameraCaptureOK: ONE answer to "is this recording a result?".
// The 80-point floor and the "good" grade mirror the app's own recording convention (js/measure.js, js/measure-quality.js
// levelOf: 80 and over is good) [J]. They are quality screens, never evidence of clinical accuracy.
// Adapt runRomTest + assessQuality output before discarding view and quality metadata.
// Pass the frozen request that opened the camera and the fresh pre-save decision.
// Host must bind capture ID, body side, protocol, setup, model and timing to the event.
const fields=['member','episode','condition','side','ruleVersion','decisionVersion']
const nonempty=x=>typeof x==='string'&&!!x.trim()
const same=(s,t)=>fields.every(k=>nonempty(s?.[k])&&s[k]===t?.[k])
export function captureEvent({scope:s,task:t,definition:d,result:r,recording:q,checks:c,seq,at,expires,now}={}){
  if(!same(s,t)||s.route!=='continue'||!['screenComplete','ordersResolved','ledgerReady','consentCurrent'].every(k=>s[k]===true)||
    !Number.isSafeInteger(now)||!Number.isSafeInteger(seq)||seq<0||
    ![s.start,s.expires,at,expires].every(x=>Number.isSafeInteger(x)&&x>=0)||
    now>=s.expires||at<s.start||at>now||expires<=now||t.permission!=='allowed'||!nonempty(t.captureId)||
    !['camera','file'].includes(t.source)||!d||d.sensorOnly||!nonempty(t.test)||!nonempty(t.view)||!nonempty(t.unit)||
    ![t.protocol,t.setup,t.model,t.device].every(nonempty)||d.unit!==t.unit||d.view!==t.view||
    !(d.midline?t.limb==='midline':['L','R'].includes(t.limb)))return {state:'blocked',event:null}
  const base={...Object.fromEntries(fields.map(k=>[k,s[k]])),test:t.test,limb:t.limb,unit:t.unit,
    method:'camera',view:t.view,protocol:t.protocol,setup:t.setup,model:t.model,device:t.device,
    captureId:t.captureId,source:t.source,seq,at,expires}
  const retry=()=>({state:'retry',event:{...base,status:'retry'}})
  if(!r||!q||!c||c.captureId!==t.captureId||r.test!==t.test||r.unit!==t.unit||r.method!=='camera'||
    r.ok!==true||q.ok!==true||!Number.isFinite(q.score)||q.score<80||q.score>100||
    r.quality?.level!=='good'||q.confidence?.level!=='good'||r.wrongSide||
    (!d.bothSides&&!d.midline&&r.side!==t.limb)||
    !['viewOK','sideOK','trackingOK','repeatsOK','timingOK','sourceOK','protocolOK'].every(k=>c[k]===true))return retry()
  if(d.bothSides&&(!Number.isFinite(r.L)||!Number.isFinite(r.R)))return retry()
  const value=d.bothSides?r[t.limb]:r.value
  if(!Number.isFinite(value))return retry()
  return {state:'estimate',event:{...base,status:'measured',value,
    quality:{ok:true,score:q.score,level:r.quality.level,viewOK:c.viewOK,sideOK:c.sideOK,
      trackingOK:c.trackingOK,repeatsOK:c.repeatsOK,timingOK:c.timingOK,sourceOK:c.sourceOK,protocolOK:c.protocolOK}}}
}

// ---- The measurement checks on their own (no scope, no request): used by js/rehab.js cameraCaptureOK ----
// definition: the ROM_TESTS entry. limb: 'L' | 'R' | null (midline or both sides). result: runRomTest output.
// recording: assessQuality output. Returns { state: 'estimate' | 'retry' | 'blocked', reason, value, L, R }.
// 'retry' is a recording that did not work. It is never pain, never "unable", and never a low reading.
export function captureQuality({definition:d,limb=null,result:r,recording:q}={}){
  const out=(state,reason,more={})=>({state,reason,value:null,L:null,R:null,...more})
  if(!d||d.sensorOnly)return out('blocked','sensor-only')
  if(!r||!q)return out('retry','no-recording')
  if(r.wrongSide)return out('retry','wrong-side')
  if(r.ok!==true)return out('retry','not-measured')
  if(q.ok!==true)return out('retry','recording-quality')
  if(!Number.isFinite(q.score)||q.score<80||q.score>100)return out('retry','recording-score')
  if(r.quality?.level!=='good'||q.confidence?.level!=='good')return out('retry','tracking-grade')
  if(d.bothSides){
    // Both sides come from ONE take. A half is never joined to a half from another recording.
    if(!Number.isFinite(r.L)||!Number.isFinite(r.R))return out('retry','missing-side')
    return out('estimate','ok',{L:r.L,R:r.R,value:Number.isFinite(r.value)?r.value:null})
  }
  if(!d.midline){
    if(!['L','R'].includes(limb))return out('retry','side-not-stated')
    // The side the camera saw must be the side that was asked for. Two timed tests (calf raises, hop) report no side of
    // their own: for those, js/rom.js runRomTest has already compared the seen side with the stated one on a side-on
    // view and returned wrongSide. Any other reading without a side is not accepted.
    if(r.side!=null?r.side!==limb:d.view!=='side')return out('retry',r.side!=null?'wrong-side':'side-not-checked')
  }
  if(!Number.isFinite(r.value))return out('retry','not-measured') // a true zero is finite and is kept
  return out('estimate','ok',{value:r.value})
}

/** The four different things that can end a movement check. They are never merged. */
export const ATTEMPT_KINDS=Object.freeze(['measured','retry','skip','pain','unable','stop'])
export const attemptKind=x=>x?.reason==='pain'?'pain':x?.reason==='cant'?'unable':x?.reason==='tech'?'skip':x?.skipped?'skip':x?.retry?'retry':'measured'
