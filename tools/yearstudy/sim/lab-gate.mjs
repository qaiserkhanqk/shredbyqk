// A focused preflight for the six adult markers used in this exercise.
// Preserve the source document separately. Never pass an unknown value to a lenient numeric parser.
const numeric=v=>(typeof v==='number'&&Number.isFinite(v))||(typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v.trim())&&Number.isFinite(+v));
const markers=['hba1c','glucose','ldl','ferritin','hb','vitd'];
export function gate(raw,now,B,opts={}){
 const rejected=[],expired=[],picked=new Map(),blocked=new Set();
 let unresolved=false,duplicates=0;
 const reject=(r,reason)=>{rejected.push({id:markers.includes(r?.id)?r.id:'other',reason});if(r?.critical===true)unresolved=true};
 const day=t=>Date.parse(B.dayKey(t));
 for(const r of raw){
   if(!markers.includes(r?.id)){reject(r,'unsupported');continue}
   if(r.critical===true)unresolved=true;
   if(r.confirmed!==true){reject(r,'unconfirmed');continue}
   if(!Number.isSafeInteger(r.at)||r.at<=0||r.at>now||!Number.isFinite(day(r.at))){reject(r,'date');continue}
   if(r.id==='glucose'&&r.fasting!==true){reject(r,'fasting');continue}
   const m=B.marker(r.id),u=typeof r.unit==='string'&&B.unitFor(m,r.unit);
   if(!u||!m.units.includes(u)){reject(r,'unit');continue}
   if(!numeric(r.value)){reject(r,'number');continue}
   if([r.labLow,r.labHigh].some(v=>v!=null&&v!==''&&!numeric(v))){reject(r,'range');continue}
   const b=B.readResult({id:r.id,value:r.value,unit:u,at:r.at,labLow:r.labLow,labHigh:r.labHigh});
   if(!b.ok||!Number.isFinite(b.entry.si)){reject(r,'review');continue}
   const e=b.entry,key=e.id+'|'+B.dayKey(e.at);
   const prior=picked.get(key);
   // Conflicting data never replace an earlier value silently. Check every member of a collision.
   if(prior){
     if(Math.abs(e.si-prior.si)<1e-8&&e.lo===prior.lo&&e.hi===prior.hi&&e.at===prior.at){duplicates++;continue}
     blocked.add(e.id);reject(r,'conflict');
     if([e,prior].some(v=>['urgent','review'].includes(B.assess(v,opts.sex).level)||opts.requiresReview?.(v)))unresolved=true;
   }else picked.set(key,e);
 }
 const usable=[],archive=[];
 for(const e of picked.values()){
   if(blocked.has(e.id))continue;
   archive.push(e);
   if(day(now)-day(e.at)>(opts.maxDays??183)*86400000||opts.due?.(e)){expired.push(e);continue}
   usable.push(e);
 }
 return {usable,archive,rejected,expired,duplicates,unresolved,blocked:[...blocked]};
}
// The repository stores numbers in the first listed unit. Relabel SI consistently for downstream use.
// Show the original report values from the confirmed source separately in client UI.
export function canonical(rows,B){
 return rows.map(r=>({...r,unit:B.marker(r.id).units[0],...(r.previous?{previous:{...r.previous,unit:B.marker(r.id).units[0]}}:{})}));
}
