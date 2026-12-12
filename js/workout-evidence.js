// Only explicit links merge two providers. Timestamps alone cannot prove a match.
// A set proves activity, not completion of a planned session.
import { dayKey } from './load.js';
const idOK = x => typeof x === 'string' && /^[\w.:~-]{1,128}$/.test(x);
const dateOK = k => /^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(Date.parse(k)) && new Date(k).toISOString().slice(0,10) === k;
const validTime = n => Number.isFinite(n) && n>0 && n<8640000000000000;
const slotOK = x => x==='am' || x==='pm';
const statuses = new Set(['scheduled','offered','accepted','rescheduled','cancelled','blocked','partial','confirmed-missed','completed','unknown','deleted']);
const eligible = new Set(['scheduled','accepted','offered','rescheduled']);
const final = new Set(['confirmed-missed','completed']);
export function workoutFacts(sets, now) {
  const map=new Map();
  for (const s of sets || []) {
    if (!s || s.demo || s.deleted || s.type==='W' || !validTime(s.at) || s.at>now) continue;
    const at=validTime(s.workoutStart) && s.workoutStart<=now ? s.workoutStart : s.at;
    const day=dateOK(s.workoutDay) ? s.workoutDay : dayKey(at);
    const slot=slotOK(s.workoutSlot) ? s.workoutSlot : new Date(at).getHours()<12?'am':'pm';
    const alias=idOK(s.sameWorkoutAs);
    const id=alias?s.sameWorkoutAs:idOK(s.workoutId)?s.workoutId:null;
    const key=id?'id:'+id:'legacy:'+day+':'+slot;
    const op=idOK(s.opportunityId)?s.opportunityId:null;
    // Prefer the original record over a linked watch copy, then the earliest set.
    const rank=[+alias,+!validTime(s.workoutStart),String(at).padStart(17,'0'),day,slot,op||''].join('|');
    if(!map.has(key)||rank<map.get(key).rank) map.set(key,{day,slot,op,rank,key});
  }
  return [...map.values()].sort((a,b)=>a.key.localeCompare(b.key));
}
export function opportunityFacts(changes,now) {
  const out=new Map();
  for (const x of changes || []) {
    if (!x || !idOK(x.id) || !validTime(x.at) || x.at>now || !dateOK(x.day) || !slotOK(x.slot)
      || !statuses.has(x.status) || !Number.isSafeInteger(x.rev) || x.rev<1) continue;
    const {id,day,slot,status,at,rev}=x;
    const next={id,day,slot,status,at,rev,plannedAt:validTime(x.plannedAt)?x.plannedAt:null};
    const old=out.get(id);
    if (!old || rev>old.rev) out.set(id,next);
    else if (rev===old.rev && JSON.stringify(next)!==JSON.stringify(old)) {
      // Conflicting equal revisions are ambiguous. Withhold until corrected.
      out.set(id,{id,rev,status:'conflict'});
    }
  }
  return [...out.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
// Issue at most one shadow record per known plan revision, strictly before
// the planned instant. No numerical forecast without a valid denominator.
export function recordHistory(m,events,from,now,off) {
  const removed=new Set(events.filter(e=>e.status==='deleted').map(e=>e.id));
  const retain=x=>!off && x.day>=from && !removed.has(x.id);
  m.forecasts=(m.forecasts||[]).filter(retain);
  m.evaluations=(m.evaluations||[]).filter(retain);
  if (off) return;
  for (const e of events) {
    if (!e.day || e.day<from || removed.has(e.id)) continue;
    const {id,rev,day,slot,plannedAt,status}=e;
    const prev=m.forecasts.filter(f=>f.id===id).at(-1);
    const last=m.evaluations.filter(x=>x.id===id).at(-1);
    if (rev<=Math.max(last?.rev||0,prev?.rev||0)) continue;
    if (eligible.has(status) && plannedAt>now && (!prev || plannedAt!==prev.plannedAt || slot!==prev.slot)) {
      m.forecasts.push({id,rev,day,slot,plannedAt,issuedAt:now,p:null,reason:'descriptive-only'});
    }
    if (prev && (final.has(status) || last || ['partial','cancelled','blocked','rescheduled'].includes(status))) {
      m.evaluations.push({id,day,rev,status,forecastRev:prev.rev,recordedAt:now});
    }
  }
}
