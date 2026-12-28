// Injury & Recovery brief, section G (camera helper, 25 Dec 2026). Ported from the brief's implementation kit
// (injury-kit/report-intake/report-policy.mjs); the logic below is the kit's, unchanged.
// "Add a scan or report": what a file may be, what the member's own answer becomes (a provisional hold), and how
// holds narrow a list of already approved tasks. It can only take things away. Nothing here reads a file.
// Development component. Only transforms approved upstream tasks into a subset.
// No file content, OCR text, date, diagnosis, PIN or "cleared" flag can release a hold.
// The host must verify account, provider permissions, order ledger and complete scope.
// Unresolved holds belong to a separate ledger from deletable files.
const present=x=>typeof x==='string' && x.trim()===x && !!x
const array=x=>Array.isArray(x)&&x.length>0&&x.every(present)
const kinds=['running','jumping','turning','weight-bearing','lifting','other','unsure']
const tagSet=new Set([...kinds.slice(0,5),'seated','range','strength','throw','contact','test','progression','competition','other'])
export const actions=Object.freeze(kinds)
const fileTypes={'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP','image/heic':'HEIC','image/heif':'HEIF','application/pdf':'PDF'}
export const accept=Object.keys(fileTypes).join(',')
export const maxBytes=10*1024*1024
export function checkSelection(file){
  if(!file) return {error:'Choose a file or skip this step.'}
  const type=String(file.type).toLowerCase()
  if(!Object.hasOwn(fileTypes,type)) return {error:'Choose a PDF or a photo. For a full scan folder, ask your imaging centre for the written report.'}
  if(!Number.isSafeInteger(file.size)||file.size<=0) return {error:'That file looks empty. Try a different file.'}
  if(file.size>maxBytes) return {error:'Choose a smaller file, up to 10 MB, or take a photo of the page.'}
  return {type,format:fileTypes[type],bytes:file.size}
}
// A client report is provisional. "No" and skip never remove earlier holds.
// Use the returned item as a new event with its own id in the durable record.
export function statement({answer,limits=[],episode,side}={}){
  if(!present(episode)||!['left','right','both','central'].includes(side)) throw Error('Confirm the injury and side.')
  if(answer==='no') return null
  if(!['yes','unsure'].includes(answer)) throw Error('Choose an answer or skip this step.')
  if(!array(limits)||limits.some(t=>!kinds.includes(t))||answer==='unsure') limits=['unsure']
  return {episode,side,origin:'member',limits:[...new Set(limits)]}
}
// An upstream task lists ALL episodes whose precautions apply, incl support limbs.
// Only pass tasks already approved by the full safety and clinical decision service.
// A verified order can only add holds here. Supersession is a separate server action.
export function restrict({route,ledgerReady,episodes,approved,holds}={}){
  const pause=(why='review')=>({state:why,keep:[],pauseAll:true,paused:[],review:true})
  if(['emergency','urgent'].includes(route)) return pause(route)
  if(route!=='continue'||ledgerReady!==true||!Array.isArray(holds)||!Array.isArray(approved)||!Array.isArray(episodes)||!episodes.length) return pause()
  const scope=new Map()
  for(const e of episodes){
    if(!present(e?.id)||scope.has(e.id)||!['left','right','both','central'].includes(e.side))return pause()
    scope.set(e.id,e.side)
  }
  const barriers=new Map()
  for(const h of holds){
    if(!h||!scope.has(h.episode)||scope.get(h.episode)!==h.side||!['member','verified-order'].includes(h.origin)||!array(h.limits))return pause()
    const set=barriers.get(h.episode)??new Set()
    for(const x of h.limits)set.add(kinds.includes(x)?x:'unsure')
    barriers.set(h.episode,set)
  }
  const seen=new Set(), keep=[], paused=[]
  for(const a of approved){
    if(!present(a?.id)||seen.has(a.id))return pause()
    seen.add(a.id)
    if(!array(a.episodes)||a.episodes.some(id=>!scope.has(id))||!array(a.tags)||a.tags.some(t=>!tagSet.has(t))||a.checked!==true){paused.push(a.id);continue}
    const conflict=a.episodes.some(id=>{
      const s=barriers.get(id)
      return !!s && (s.has('other')||s.has('unsure')||a.tags.some(t=>s.has(t)||['other','progression','competition'].includes(t)))
    })
    ;(conflict?paused:keep).push(a.id)
  }
  const review=!!(barriers.size||paused.length||!keep.length)
  return {state:keep.length?(paused.length?'adjusted':'unchanged'):'review',keep,paused,pauseAll:!keep.length,review}
}
