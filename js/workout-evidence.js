// Only explicit links merge two providers. Timestamps alone cannot prove a match.
// A set proves activity, not completion of a planned session.
import { dayKey } from './load.js';
const idOK = x => typeof x === 'string' && /^[\w.:~-]{1,128}$/.test(x);
const dateOK = k => /^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(Date.parse(k)) && new Date(k).toISOString().slice(0,10) === k;
const validTime = n => Number.isFinite(n) && n>0 && n<8640000000000000;
const slotOK = x => x==='am' || x==='pm';
// 17 Dec 2026: 'stopped' (a deliberate early finish), 'interrupted' and 'safety-stop' added, so js/evidence.js can tell them apart.
const statuses = new Set(['scheduled','offered','accepted','rescheduled','cancelled','blocked','partial','confirmed-missed','completed','unknown','deleted','stopped','interrupted','safety-stop']);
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
    // Optional links (17 Dec 2026): the session it describes, its kind, a confirmed lighter version, and an approved
    // replacement naming what it replaces. Kept only when well formed.
    if (idOK(x.workoutId)) next.workoutId=x.workoutId;
    if (typeof x.kind==='string' && /^[a-z-]{1,20}$/.test(x.kind)) next.kind=x.kind;
    if (x.adjusted===true) next.adjusted=true;
    if (idOK(x.replaces) && x.approved===true) { next.replaces=x.replaces; next.approved=true; }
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
// Record how a session ended (17 Dec 2026, owner's brief §2): one revisioned change in S.opportunities, read back by
// opportunityFacts (newest revision wins; a 'deleted' revision removes the session everywhere). The intended day and
// slot come from the workout's own stamp (js/worklog.js workoutStamp), never from the clock at the time of writing.
export function recordOutcome(S, w, status, now = Date.now(), extra = {}) {
  const id = w?.opportunityId, day = w?.workoutDay, slot = w?.workoutSlot;
  if (!S || !idOK(id) || !dateOK(day) || !slotOK(slot) || !statuses.has(status) || !validTime(now)) return null;
  const list = (S.opportunities ||= []);
  const rev = Math.max(0, ...list.filter(x => x?.id === id && Number.isSafeInteger(x.rev)).map(x => x.rev)) + 1;
  const rec = { id, day, slot, status, at: now, rev, ...(idOK(w.workoutId) ? { workoutId: w.workoutId } : {}),
    ...(extra.kind ? { kind: extra.kind } : {}), ...(extra.adjusted ? { adjusted: true } : {}),
    ...(idOK(extra.replaces) && extra.approved === true ? { replaces: extra.replaces, approved: true } : {}) };
  list.push(rec);
  if (list.length > 400) list.splice(0, list.length - 400); // bounded on the phone
  return rec;
}
// 22 Dec 2026 (QK: "if they log all the sets of all the workouts, that means that they have done their workout"): one
// definition of "all planned sets", shared by the Finish button and the automatic finish below. ids: the workout's
// exercises as it stands now (a swapped exercise has replaced the one it was swapped for; a skipped one is still on the
// list, so the workout is not "all done"). counts: working sets logged in this workout per exercise (warm-ups never
// count). planned: the day's agreed sets per exercise; an exercise with no number needs at least one set.
export function allPlannedLogged(ids, counts = {}, planned = {}) {
  return Array.isArray(ids) && ids.length > 0 && ids.every(k => (counts[k] || 0) >= (planned[k] || 1));
}
// 23 Dec 2026 (Codex regression brief, Phase 5): what the automatic finish compares to know "nothing changed". It left
// out the planned sets, so a plan lowered from three sets to two after two were logged never ran the sums again. It
// now holds the workout, its exercise list, the working sets logged, the planned sets and the outcome records.
export const autoSig = (w, counts, planned, records = 0) => [w?.identity?.workoutId || '', (w?.ids || []).join(','), JSON.stringify(counts || null), JSON.stringify(planned || null), records, w?.autoDone || 0].join('|');
// Every planned set logged → write the same 'completed' record the Finish button writes, so the calendar, Home, rewards
// and the learning model (all read js/evidence.js) call it done with no tap and no question. w: the open workout
// (S.wl). If a set is then undone or an exercise added, the record this function wrote is taken back ('unknown' reads
// as started again). It never changes an ending the person chose (Finish, a stop, a safety stop). Returns the record
// written, or null.
export function autoOutcome(S, w, { counts = {}, planned = {} } = {}, now = Date.now()) {
  const id = w?.identity; if (!S || !id || w.review || !idOK(id.opportunityId)) return null;
  const last = (S.opportunities || []).filter(x => x?.id === id.opportunityId && Number.isSafeInteger(x.rev)).sort((a, b) => b.rev - a.rev)[0] || null;
  const all = allPlannedLogged(w.ids, counts, planned);
  if (all && (!last || last.status === 'unknown')) { const rec = recordOutcome(S, id, 'completed', now, { kind: 'strength' }); if (rec) w.autoDone = rec.rev; return rec; }
  if (!all && w.autoDone && last?.rev === w.autoDone && last.status === 'completed') { delete w.autoDone; return recordOutcome(S, id, 'unknown', now, { kind: 'strength' }); }
  return null;
}
