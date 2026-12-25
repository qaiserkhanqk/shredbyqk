// Injury & Recovery brief, section 05 (camera helper, 25 Dec 2026). Ported from the brief's implementation kit
// (injury-kit/camera/camera-entry.mjs); the logic below is the kit's, unchanged.
// What it is: a strict reader for one camera observation, an entry-requirement check with an uncertainty interval, a
// PREVIEW-ONLY start proposal (commit is always false) and a like-for-like comparison of two readings.
// What it is not: it never authorises movement, never changes a plan, and holds no angle, time or threshold of its
// own. Every cut, margin and approval comes from a reviewed per-indication entry table. THAT TABLE DOES NOT EXIST YET
// (js/ir-entry.js ENTRY_TABLES is empty), so in the shipped app proposeStart can only return a stop state or the
// first-phase start. Later entry stays off (launch switch irLaterEntryPreview, default false) until a clinician signs.
// `rule.validated` is the kit's field name for "a reviewer marked this rule usable": it is data, not app wording.
// QK rehab intake. Collect proposals only, NEVER authorise movement or mutate a plan.
// Scope, protocol, safety decisions and clinical facts must originate in trusted services.
// Input times use integer epoch milliseconds. Phase indices are zero-based, like S.rehab.
const str=x=>typeof x==='string'&&x.length>0&&x.trim()===x
const time=x=>Number.isSafeInteger(x)&&x>=0
const finite=Number.isFinite
const positive=x=>finite(x)&&x>0
const complete=(a,keys)=>keys.every(k=>a?.[k]===true)
const scoped=(a,b)=>['member','episode','condition','side','ruleVersion','decisionVersion'].every(k=>str(a?.[k])&&a[k]===b?.[k])
const stop=reason=>({state:reason,phaseIndex:null,commit:false})
const validScope=(s,now)=>scoped(s,s)&&['L','R','both','midline'].includes(s.side)&&time(now)&&time(s.start)&&s.start<=now&&time(s.expires)&&now<s.expires
const current=(s,e,now)=>scoped(s,e)&&time(e.at)&&s.start<=e.at&&e.at<=now&&time(e.expires)&&now<e.expires
const routeOf=s=>['emergency','urgent','stop','assess'].includes(s?.route)?s.route:
  s?.route==='continue'&&complete(s,['screenComplete','ordersResolved','consentCurrent','ledgerReady'])?null:'review'
const dimensions=['test','limb','unit','method','view','protocol','setup','model','device']
const compatible=(a,b)=>dimensions.every(k=>str(a?.[k])&&a[k]===b?.[k])
const limbs=['L','R','midline']
const ignored=reason=>({use:'none',reason})
const okayCapture=(x)=>x?.ok===true&&finite(x.score)&&x.score>=80&&x.score<=100&&x.level==='good'&&
  complete(x,['viewOK','sideOK','trackingOK','repeatsOK','timingOK','sourceOK','protocolOK'])

// One observation per side. A midline observation is never a left or right joint.
// "good" and the 80-point floor mirror the snapshot's recording convention only.
// They are quality screens, never evidence of clinical accuracy. Use the latest event.
export function readCamera(scope,rule,obs,now){
  const route=routeOf(scope)
  if(route)return ignored(route)
  if(!validScope(scope,now)||!current(scope,obs,now))return ignored('scope-or-time')
  if(!rule||!compatible(rule,obs)||!limbs.includes(rule.limb)||rule.method!=='camera')return ignored('different-test')
  if(obs.status==='pain'||obs.status==='unable')return ignored('rescreen')
  if(obs.status!=='measured'||!okayCapture(obs.quality))return ignored('retry-or-skip')
  if(!finite(rule.min)||!finite(rule.max)||rule.min>=rule.max||!finite(obs.value)||obs.value<rule.min||obs.value>rule.max)return ignored('invalid-value')
  if(!positive(rule.maxAgeMs)||now-obs.at>rule.maxAgeMs)return ignored('stale')
  if(rule.sensorOnly!==false||['ankleDorsiflexion','shoulderIR','shoulderER','wristFlexion','wristExtension'].includes(rule.test)||rule.use!=='entry'||rule.validated!==true||
    !str(rule.reviewId)||!positive(rule.margin))return {use:'display',value:obs.value}
  return {use:'entry-input',value:obs.value,margin:rule.margin}
}

// Each entry requirement uses one task-specific uncertainty interval. No default angle,
// recovery time, tear grade, universal symmetry score or threshold is supplied here.
export function movementGate(scope,requirement,attempts,now){
  const r=requirement
  if(!r||!finite(r.cut)||!['at-least','at-most'].includes(r.op)||!Array.isArray(attempts))return 'unverified'
  const relevant=attempts.filter(a=>a?.test===r.test&&(a.limb===r.limb||a.limb==null||a.limb==='both'))
  // Host supplies complete episode ledger in strictly increasing capture sequence.
  if(!relevant.length||relevant.some((e,i)=>!scoped(scope,e)||!time(e.seq)||!time(e.at)||e.at>now||
      e.at<scope.start||i>0&&(e.seq<=relevant[i-1].seq||e.at<relevant[i-1].at)))return 'unverified'
  if(r.cut<r.min||r.cut>r.max)return 'unverified'
  const latest=relevant.at(-1)
  const v=readCamera(scope,r,latest,now)
  if(v.use!=='entry-input')return v.reason||'display-only'
  const lo=v.value-v.margin,hi=v.value+v.margin
  if(!finite(lo)||!finite(hi))return 'unverified'
  return r.op==='at-least'?(lo>=r.cut?'met':hi<r.cut?'below':'uncertain'):
    (hi<=r.cut?'met':lo>r.cut?'below':'uncertain')
}

// Strict contract. A threshold crossing alone never restores an exercise or moves a phase.
// The signed host service resolves non-camera prerequisites and personalised orders.
// All earlier required milestones must be independently verified before later entry.
export function proposeStart({scope:s,now,protocol:p,facts:f,attempts}={}){
  const route=routeOf(s)
  if(route)return stop(route)
  if(!validScope(s,now)||s.mode!=='new'||!Array.isArray(attempts)||!current(s,f,now)||
    !complete(f,['factsVerified','symptomsStable','baseFunctionMet','baseEntryPermitted','historyComplete','noUnresolvedPain'])||
    !scoped(s,p)||!time(p.expires)||p.expires<=now||!str(p.approvalId)||p.active!==true||
    !Number.isInteger(p.phaseCount)||p.phaseCount<1||!Number.isInteger(f.maxPhase)||f.maxPhase<0||f.maxPhase>=p.phaseCount||
    !Array.isArray(p.entry)||!p.entry.length||p.entry.length>p.phaseCount||
    !['approved-self-start','clinician-led'].includes(p.track))return stop('review')
  if(attempts.some(a=>!a||!scoped(s,a)||!str(a.test)||!limbs.includes(a.limb)||!['measured','retry','skip','pain','unable','stop'].includes(a.status)||!time(a.at)||a.at>now||a.at<s.start))return stop('check-records')
  if(attempts.some(a=>a.status==='stop'))return stop('stop')
  if(attempts.some(a=>['pain','unable'].includes(a.status)))return stop('rescreen')
  if(p.track==='clinician-led'&&(!str(f.orderId)||!Number.isInteger(f.orderedPhase)||
    f.orderedPhase<0||f.orderedPhase>f.maxPhase))return stop('clinician')
  const ceiling=Math.min(p.entry.length-1,f.maxPhase)
  let best=null,reason='entry-limit'
  for(let i=0;i<=ceiling;i++){
    const stage=p.entry[i],e=f.stages?.[i]
    if(!stage||stage.index!==i||!str(stage.ruleId)||!Array.isArray(stage.camera)||!Array.isArray(stage.facts)||
      !stage.facts.length||stage.facts.some(k=>!str(k))||!e||e.ruleId!==stage.ruleId){reason='missing-evidence';break}
    if(i>0&&(!complete(e,['priorMilestones','timeVerified','functionVerified','loadingVerified','stagePermitted'])||
      p.allowLaterEntry!==true)){reason='prior-criteria';break}
    if(stage.facts.some(k=>!Object.hasOwn(e.checks||{},k)||e.checks[k]!==true)){reason='missing-evidence';break}
    // One simultaneous test requires two observations from the very same take.
    const paired=stage.camera.filter(g=>g?.paired===true)
    const sameTake=g=>{
      const pair=paired.filter(r=>r.test===g.test)
      if(pair.length!==2||!['L','R'].every(l=>pair.some(r=>r.limb===l)))return false
      const [l,r]=['L','R'].map(limb=>attempts.filter(a=>a.test===g.test&&a.limb===limb).at(-1))
      return !!l&&!!r&&str(l.captureId)&&l.captureId===r.captureId&&l.at===r.at&&
        ['camera','file'].includes(l.source)&&l.source===r.source&&compatible(l,{...r,limb:'L'})
    }
    if(!paired.every(sameTake)){reason='missing-pair';break}
    const gates=stage.camera.map(r=>movementGate(s,r,attempts,now))
    if(gates.some(g=>g!=='met')){reason=gates.find(g=>g!=='met');break}
    best=i
  }
  if(p.track==='clinician-led'){
    if(best==null||best<f.orderedPhase)return stop('reconcile-order')
    best=f.orderedPhase;reason='verified-order'
  }
  if(best==null)return stop(reason)
  return {state:'preview',phaseIndex:best,reason,commit:false,decisionVersion:s.decisionVersion,
    evidenceRule:p.entry[best].ruleId,needsConfirmation:true}
}

// Compare raw values only when the method and approved change margin match.
// The change margin is distinct from an absolute measurement error margin.
export function compareROM(s,rule,before,after,now){
  if(!validScope(s,now)||!scoped(s,before)||!scoped(s,after)||!compatible(before,after)||
    !time(before.at)||!time(after.at)||before.at<s.start||before.at>=after.at||after.at>now)return 'new-baseline'
  if(!str(before.captureId)||!str(after.captureId)||before.captureId===after.captureId)return 'no-claim'
  if(!['camera','file'].includes(before.source)||before.source!==after.source)return 'new-baseline'
  if(!positive(rule?.changeMargin)||!['higher','lower'].includes(rule.direction)||
    readCamera(s,rule,before,now).use!=='entry-input'||readCamera(s,rule,after,now).use!=='entry-input')return 'no-claim'
  const change=(after.value-before.value)*(rule.direction==='higher'?1:-1)
  if(!finite(change))return 'no-claim'
  if(Math.abs(change)<=rule.changeMargin)return 'within-margin'
  return change>0?'improvement-for-review':'decline-for-review'
}
