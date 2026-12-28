// Injury & Recovery brief, section 05 (camera helper, 25 Dec 2026). Ported from the brief's implementation kit
// (injury-kit/camera/resolve-today.mjs); the logic below is the kit's, only the import paths changed.
// One composition of: the member's reported limits (js/rehab-report-policy.js), the test queue and the start preview.
// Portable orchestration for one assessment. No DOM, writes or exercise authorisation.
// The trusted host supplies the current scoped ledger, separately approved candidate
// tasks and clinical facts. A decisionVersion binds them all to the same member state.
import {proposeStart} from './ir-camera-entry.js'
import {restrict} from './rehab-report-policy.js'
const empty=state=>({state,tests:[],exercises:[],start:null,commit:false})
const mapSide={L:'left',R:'right',both:'both',midline:'central'}
const str=x=>typeof x==='string'&&x.length>0
export function resolveToday({input,ledger,tests,byPhase,mode}={}){
  const s=input?.scope,now=input?.now
  if(['emergency','urgent','stop','assess'].includes(s?.route))return empty(s.route)
  if(!['check','preview'].includes(mode)||s?.mode!=='new'||s.route!=='continue'||
     ![s.member,s.episode,s.decisionVersion,s.condition,s.ruleVersion].every(str)||
     !['screenComplete','ordersResolved','consentCurrent','ledgerReady'].every(k=>s[k]===true)||
     ![s.start,s.expires,now,ledger?.expires].every(x=>Number.isSafeInteger(x)&&x>=0)||
     now<s.start||now>=s.expires||now>=ledger.expires||ledger?.member!==s.member||
     s.decisionVersion!==ledger.version||ledger.verified!==true||
     !Object.hasOwn(mapSide,s.side)||!Array.isArray(ledger.episodes)||
     !ledger.episodes.some(e=>e?.id===s.episode&&e.side===mapSide[s.side])||!Array.isArray(ledger.holds))return empty('review')
  if(!Array.isArray(input?.attempts)||input.attempts.some(a=>!a||a.member!==s.member||a.episode!==s.episode||
    a.decisionVersion!==s.decisionVersion||!['measured','retry','skip','pain','unable','stop'].includes(a.status)))return empty('review')
  if(input.attempts.some(a=>a.status==='stop'))return empty('stop')
  if(input.attempts.some(a=>a.status==='pain'||a.status==='unable'))return empty('rescreen')
  const filter=rows=>{
    if(!Array.isArray(rows)||rows.some(t=>!t||!Array.isArray(t.episodes)||!t.episodes.includes(s.episode)||
      t.version!==s.decisionVersion||t.checked!==true||t.individuallyPermitted!==true||
      t.member!==s.member||!str(t.prescriptionId)))return []
    const d=restrict({route:'continue',ledgerReady:true,episodes:ledger.episodes,holds:ledger.holds,approved:rows})
    return rows.filter(t=>d.keep.includes(t.id))
  }
  if(mode==='check'){
    if(!Array.isArray(tests)||tests.some(t=>t?.kind!=='test'||!Array.isArray(t?.tags)||!t.tags.includes('test')))return empty('review')
    const permitted=filter(tests)
    return permitted.length?{...empty('offer-tests'),tests:permitted}:empty('no-eligible-test')
  }
  const affected=ledger.holds.some(h=>h?.episode===s.episode)
  const start=proposeStart(input)
  if(start.state!=='preview')return empty(start.state)
  if(affected&&start.phaseIndex>0)return empty('review-later-entry')
  const rows=byPhase?.[start.phaseIndex]
  if(!Array.isArray(rows)||rows.some(t=>t?.phaseIndex!==start.phaseIndex||t.kind!=='exercise'||!str(t.dose)||!str(t.instructions)))return empty('review')
  const exercises=filter(rows)
  if(!exercises.length)return empty('review')
  return {...empty('preview'),exercises,start}
}
