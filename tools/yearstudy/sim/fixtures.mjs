// Fictional QA scenarios. The mix deliberately stresses interactions. No population inference.
export const D=86400000, START=Date.parse('2026-11-13T12:00:00+05:00');
export const date=t=>new Date(t+5*3600000).toISOString().slice(0,10);
export const kinds=['diabetes','bp','heart','pcos','cancer','thal'];
export const bands=[[18,24],[25,34],[35,44],[45,59],[60,79]];
function stream(n){let s=n>>>0; return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
export function person(i){
 const n=i-1,development=n<800, r=stream((development?241212:829141)+Math.imul(n,293611)),int=(lo,hi)=>lo+Math.floor(r()*(hi-lo+1)),pick=xs=>xs[int(0,xs.length-1)];
 const sex=(n%5)<3?'female':'male',range=bands[Math.floor(n/5)%5], age=int(...range);
 const mode=pick(['none','unknown','skipped','reported','reported','reported','reported','reported','reported','reported']);
 const rows=[];
 if(mode==='reported'){
   const left=kinds.slice(),count=pick([1,1,1,2,2,2,3,3,4,5,6]);
   for(let j=0;j<count;j++){
     const k=left.splice(int(0,left.length-1),1)[0];
     for(let m=0,last=r()<.22?2:1;m<last;m++){
       const who=pick(k==='pcos'?['mother','sister','other','unknown']:['mother','father','sister','brother','other','unknown']);
       const a={k,who};
       if(who==='other')a.side=pick(['maternal','paternal','unknown']);
       if(k==='cancer'){a.type=pick(['breast','ovarian','colorectal','other','unknown']);a.ageAt=pick(['before50','50plus','unknown'])}
       if(k==='diabetes')a.type=pick(['type1','type2','type2','unknown']);
       if(k==='thal')a.type=pick(['carrier','diagnosis','unknown']);
       if(k==='heart')a.ageAt=pick(['before50','50plus','unknown']);
       rows.push(a);
     }
   }
 }
 const family={status:mode,rows,consent:mode!=='skipped',confirmed:mode!=='skipped'};
 const labs=[],mixed=r()<.55;
 const full=r()<.76;
 const sample=(arrival,days,repeat=false)=>{
   const at=START+(arrival-1-days)*D;
   const add=(id,value,unit,other={})=>labs.push({id,value,unit,arrival,at,confirmed:true,...other});
   if(!mixed)add('hba1c',int(45,84)/10,'%',{labLow:4,labHigh:5.6});
   else add('hba1c',int(28,67),'mmol/mol');
   if(repeat)return;
   if(full||r()<.45)add('glucose',mixed?int(76,173):int(39,93)/10,mixed?'mg/dL':'mmol/L',{fasting:true});
   if(full||r()<.5)add('ldl',mixed?int(75,170):int(19,42)/10,mixed?'mg/dL':'mmol/L');
   if(full||r()<.4)add('ferritin',int(7,155),mixed?'ng/mL':'µg/L');
   if(full||r()<.4)add('hb',mixed?int(103,164)/10:int(103,164),mixed?'g/dL':'g/L');
   if(full||r()<.4)add('vitd',mixed?int(8,48):int(20,120),mixed?'ng/mL':'nmol/L');
 };
 const scenario=pick(['missing','standard','standard','standard','standard','partial','unit','old','unconfirmed','future','conflict','urgent','duplicate','malformed','range','nonfasting','repeat']);
 if(scenario!=='missing'){
   sample(1,scenario==='old'?240:int(1,32));
   let f=labs[0];
   if(scenario==='partial')labs.splice(1);
   if(scenario==='repeat')sample(23,1,true);
   if(scenario==='unit') Object.assign(f,{value:5.8,unit:'??'});
   if(scenario==='unconfirmed')f.confirmed=false;
   if(scenario==='future')f.at=START+40*D;
   if(scenario==='conflict'||scenario==='duplicate')labs.push({...f,value:scenario==='duplicate'?f.value:f.value+(mixed?6:0.6)});
   if(scenario==='urgent')labs.push({id:'glucose',value:24,unit:'mmol/L',at:START,arrival:1,confirmed:true,fasting:true});
   if(scenario==='malformed')f.value='5.6?';
   if(scenario==='range'){f.labLow='bogus';f.labHigh=5.6}
   if(scenario==='nonfasting')labs.push({id:'glucose',value:113,unit:'mg/dL',at:START,arrival:1,confirmed:true,fasting:false});
 }
 const goal=pick(['lose','strength','general','gain']),cycle=sex==='female'&&age<=49&&r()<.74?pick(['natural','irregular','natural','paused']):'off';
 const lowMood=r()<.08,injury=r()<.12,locked=r()<.24,illness=r()<.25,device=r()<.68,likesPM=r()<.45,lowLogs=r()<.22;
 const days=[];
 for(let d=1;d<=30;d++){
   const day=date(START+(d-1)*D);
   const sleep=+(4.2+r()*4.7).toFixed(1),status=cycle;
   const slot=d%2?'am':'pm',walking=r()<(likesPM?(slot==='pm'?.91:.27):.62);
   const missing=r()<(lowLogs?.64:.08);
   days.push({day,sleep:missing?null:sleep,stress:missing?null:int(1,7),energy:missing?null:int(1,3),
     mood:missing?null:lowMood&&d>10?int(1,2):int(1,5),sore:missing?null:int(1,6),
     hrv:device&&!missing?int(25,88):null,steps:device&&!missing?int(1600,13500):null,
     meal:missing?null:{kcal:int(1580,2800),protein:int(70,173)},sleepDevice:device,
     period:status==='natural'&&d>=24&&d<=27,cramps:status==='natural'&&d>=24&&d<=27?int(0,3):null,
     ill:illness&&(d===9||d===10),lock:locked&&[1,9,15,27].includes(d),slot,walk:missing?null:walking});
 }
 return {id:'PK'+String(i).padStart(4,'0'),split:development?'development':'reserved',age,sex,goal,cycle,injury,scenario,family,labs,days};
}
