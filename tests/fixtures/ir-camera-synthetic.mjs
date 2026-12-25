// TEST FIXTURE ONLY (kit camera/synthetic.mjs, 25 Dec 2026). Never shipped: not in sw.js, index.html or any js/ import.
// It is not clinical configuration, and its numbers are arbitrary on purpose.
// Fictional engineering fixtures. Values deliberately use arbitrary boundaries.
// No clinical protocol, approval, treatment, calibration or product defaults.
export const key={member:'sim-member',episode:'E33',condition:'kneeCheck',side:'L',ruleVersion:'synthetic-only',decisionVersion:'v10'}
export const s={...key,start:1,expires:9999,mode:'new',screenComplete:true,route:'continue',ordersResolved:true,ledgerReady:true,consentCurrent:true}
export const task={...key,test:'kneeFlexion',limb:'L',method:'camera',unit:'°',view:'side',protocol:'fixture',setup:'sim-1',model:'sim-v1',device:'test',source:'camera',permission:'allowed',captureId:'take1'}
export const gate={...task,sensorOnly:false,validated:true,reviewId:'mock',use:'entry',op:'at-least',cut:101,min:0,max:180,margin:4,maxAgeMs:600,changeMargin:6,direction:'higher'}
export const checks={captureId:'take1',viewOK:true,sideOK:true,trackingOK:true,repeatsOK:true,timingOK:true,sourceOK:true,protocolOK:true}
export const a={...task,status:'measured',value:111,quality:{...checks,level:'good',ok:true,score:100},at:800,seq:1,expires:1400}
export const p={...key,track:'approved-self-start',approvalId:'synthetic',phaseCount:3,active:true,expires:9999,allowLaterEntry:true,entry:[
  {index:0,ruleId:'easy',facts:['baseline'],camera:[]},
  {index:1,ruleId:'build',facts:['strength','dailyFunction'],camera:[gate]}
]}
export const f={...key,at:850,expires:1300,factsVerified:true,symptomsStable:true,baseFunctionMet:true,baseEntryPermitted:true,
  historyComplete:true,noUnresolvedPain:true,maxPhase:1,stages:[
    {ruleId:'easy',checks:{baseline:true}},
    {ruleId:'build',timeVerified:true,loadingVerified:true,functionVerified:true,priorMilestones:true,stagePermitted:true,checks:{strength:true,dailyFunction:true}}
  ]}
export const data={scope:s,now:1000,protocol:p,facts:f,attempts:[a]}
