// Pure, ephemeral helper. Never attach output to the shared client profile or to outbound payloads.
// Relative labels are roles. Family entries, including carrier reports, never describe the client's own status.
export const conditions=['diabetes','bp','heart','pcos','cancer','thal'];
export const roles=['mother','father','sister','brother','child','other','unknown'];
export const subtypes={diabetes:['type1','type2','other','unknown'],cancer:['breast','ovarian','colorectal','uterine','other','unknown'],thal:['carrier','diagnosis','unknown']};
const allowed=(s,a)=>a.includes(s)?s:'unknown';
export function history(raw,adult=true){
 const blank={status:'skipped',rows:[]};
 if(adult!==true||raw?.consent!==true||raw.confirmed!==true)return blank;
 if(['unknown','none'].includes(raw.status))return {status:raw.status,rows:[]};
 if(raw.status!=='reported'||!Array.isArray(raw.rows))return blank;
 const rows=[];
 for(const v of raw.rows){
   const k=v?.k;
   if(!conditions.includes(k))continue;
   const who=allowed(v.who,roles),item={k,who};
   if(who==='other')item.side=allowed(v.side,['maternal','paternal']);
   if(Object.hasOwn(subtypes,k))item.type=allowed(v.type,subtypes[k]);
   if(k==='heart'||k==='cancer')item.ageAt=allowed(v.ageAt,['before50','50plus']);
   rows.push(item); // Preserve separate relatives even when their circumstances match.
 }
 return rows.length?{status:'reported',rows}:blank;
}
// A private agenda is separate from today's intervention. Existing evidence never schedules a test.
export function questions(raw,{adult=true,usable=[],recorded=[],cycleAllowed=false,irregular=false}={}){
 const h=history(raw,adult);
 if(!h.rows.length)return [];
 const items=new Set(h.rows.map(v=>v.k)),sugar=usable.some(k=>['hba1c','glucose'].includes(k));
 const out=[];
 if(items.has('thal')&&recorded.includes('hba1c'))out.push('a1cMethod');
 if(items.has('diabetes'))out.push(sugar?'bringGlucose':'askGlucose');
 if(items.has('bp'))out.push('bp');
 if(items.has('heart'))out.push(usable.includes('ldl')?'bringLipids':'heart');
 if(items.has('pcos'))out.push(cycleAllowed===true&&irregular===true?'cycleNotes':'pcos');
 if(items.has('cancer'))out.push('cancer');
 if(items.has('thal'))out.push('thal');
 return out;
}
// At most one optional home question. The caller must also reserve the app's shared local-day slot.
export function offer({adult,planReady,available,askedToday,safety,closed,alreadyAnswered,deferrals=0}={}){
 return adult===true&&planReady===true&&available===true&&askedToday===false&&safety===false&&closed===false&&alreadyAnswered===false&&Number.isInteger(deferrals)&&deferrals>=0&&deferrals<2;
}
// Descriptive counts only. Pilot thresholds are UX choices, not a clinical prediction.
export function timing(days,through){
 const seen=new Map();
 for(const v of days||[]){
   if(!/^\d{4}-\d\d-\d\d$/.test(v.day)||v.day>through||typeof v.walk!=='boolean'||!['am','pm'].includes(v.slot))continue;
   const was=seen.get(v.day);
   if(!seen.has(v.day))seen.set(v.day,v);
   else if(!was||was.walk!==v.walk||was.slot!==v.slot)seen.set(v.day,null);
 }
 const tally={am:[0,0],pm:[0,0]};
 for(const x of [...seen.values()].filter(Boolean).sort((a,b)=>a.day.localeCompare(b.day)).slice(-28)){
   tally[x.slot][1]++;if(x.walk)tally[x.slot][0]++;
 }
 const [a,b]=tally.am,[c,d]=tally.pm;
 const prefer=b>=5&&d>=5&&Math.abs(a*d-b*c)*4>=b*d?(a*d>b*c?'am':'pm'):null;
 return {...tally,prefer};
}
// Separately project private app state to a strictly bounded action. No family, raw lab,
// pregnancy, mood, rehab or cycle data belong in the returned action or in coach sync.
export function primary(d,ctx={}){
 const has=id=>d.fired.includes(id);
 if(ctx.emergency===true)return 'urgentHelp';
 if(ctx.critical===true||has('safety.urgent-bloods'))return 'care';
 if(ctx.unresolved===true||ctx.pausedRehab===true)return 'reviewHold';
 if(ctx.ill===true||has('safety.ill-checkin')||has('safety.illness'))return 'rest';
 if(has('safety.doctor-flag'))return 'careReview';
 if(d.cards.some(c=>c.kind==='support'))return 'support';
 if(has('rehab.protect'))return 'rehab';
 if(d.fired.some(id=>id.startsWith('safety.')))return 'protected';
 if(d.changes.some(c=>!c.undone&&['rest','rest-day'].includes(c.value)))return 'rest';
 if(d.fired.some(id=>id.startsWith('recovery.')||id.startsWith('cycle.')||id==='mind.low-mood'))return 'recover';
 if(d.changes.some(c=>!c.undone))return 'adjust';
 if(ctx.verify===true&&ctx.alreadyPrompted!==true)return 'verify';
 return 'plan';
}
// Home CTA is only a projection. Enforcement must run at every start/resume route and before persisting.
export function plan(d,ctx={}){
 const action=primary(d,ctx);
 const hold=['urgentHelp','care','reviewHold','rest'].includes(action)||ctx.ill===true||d.ill===true;
 const stopExtra=hold||action!=='plan'||d.locked||ctx.walkAllowed!==true||ctx.wantsWalk!==true||ctx.timingShown===true;
 const suggestion=stopExtra?null:timing(ctx.logs, d.day).prefer;
 const keep=d.changes.filter(x=>!x.undone).map(({setting,value})=>({setting,value}));
 const changes=hold?[]:keep.slice(0,2);
 return {action,hold,changes,suggestion,vetoStart:hold};
}
// Family flow has no external projection. Do not send a reason, family flag or a report derived from it.
export function outgoing(){return {}}
