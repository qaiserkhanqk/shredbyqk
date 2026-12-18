// Small, read-only integration for the mobile application. No permanent study or client data.
// Shred changes (18 Dec 2026): renamed from .mjs (iOS wrapper MIME, js/ wording checks); combine and scalp screens added;
// deleted sets excluded from activity(); 'health' removed (it opens Longevity since 17 Dec 2026, js/healthhub.js). Gate: atlasOn() in js/proto-flags.js.
const routes={train:[0,'Explore squat anatomy'],perflab:[0,'Open the movement model'],lab:[0,'Explore movement anatomy'],gait:[0,'Explore anatomy'],rehab:[0,'Explore bones and muscles'],combine:[0,'Explore movement anatomy'],scalp:[1,'Explore the scalp'],skincheck:[1,'Explore skin layers'],skin:[1,'Explore skin layers'],hair:[1,'Explore the scalp'],brain:[2,'Explore brain anatomy'],food:[6,'Explore a portion'],vitals:[4,'Explore the heart'],longevity:[5,'Explore body systems'],progress:[5,'View body systems']};
export function activity(S,now=new Date()){
 const days=Array(now.getDate()).fill(0);
 for(const s of S?.sessions||[]){
 if(!Number.isFinite(s.at)||s.at>+now||s.demo||s.deleted||s.deletedAt||s.type==='W'||!(s.reps>0||s.secs>0))continue;
 const d=new Date(s.at);
 if(d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear())days[d.getDate()-1]++}
 const count=days.reduce((a,b)=>a+b,0);
 return {title:'This month · training log',days:count?days:[],metrics:count?[{label:'Days with logged sets',text:String(days.filter(Boolean).length)},{label:'Logged sets',text:String(count)}]:[]}
}
export function approvedReport(r){
 const ok=new Set(['training','form','cardio','nutrition','recovery','habits','skin','hair','biomech','rehab']);
 const metrics=[];
 for(let f of r?.features||[])if(ok.has(f.id)&&f.headline?.text&&f.headline.value!=null){
 const h=f.headline;metrics.push({label:String(h.label),text:String(h.text)+(h.prev!=null&&h.change?' · '+h.change:'')})}
 return {title:r?.title||'Your month',metrics}
}
let active=null;
export function dismiss(){active?.()}
export async function present(scene,options={}){
 if(active)active();
 const prev=document.activeElement,host=document.createElement('dialog');let dispose,closed=false;
 host.style.cssText='position:fixed;inset:0;margin:auto;width:100%;height:100%;max-width:100%;max-height:100%;padding:0;border:0;background:#10181a;color:white;overflow:auto;overscroll-behavior:contain';
 host.setAttribute('aria-label','QK anatomy viewer');
 const node=document.createElement('div'),root=node.attachShadow({mode:'open'});
 host.append(node);document.body.append(host);
 function close(){if(closed)return;closed=true;active=null;dispose?.();if(host.open)host.close();host.remove();if(prev?.isConnected)prev.focus({preventScroll:true});window.removeEventListener('pagehide',close)}
 active=close;host.addEventListener('close',close);
 // Shred (18 Dec 2026): close at once on Escape or a close request (Android back), not via the dialog's own async
 // cancel-then-close path, which tests saw stall for over 5 s while the page was busy drawing.
 host.addEventListener('cancel',e=>{e.preventDefault();close()});host.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}});
 window.addEventListener('pagehide',close);
 const msg=document.createElement('button');msg.textContent='Loading anatomy · Close';msg.style.cssText='padding:20px;color:#faf1df;background:#172427';msg.onclick=close;root.append(msg);
 try{host.showModal();
 const {mount}=await import('./viewer.js');
 if(closed)return;
 dispose=mount(root,{...options,scene,close});
 root.getElementById('exit')?.focus({preventScroll:true})
 }catch(e){if(!closed){msg.textContent='3D unavailable here · Return to your screen';root.replaceChildren(msg)}}
}
export function entry(container,scene,label,values){
 if(!container||container.querySelector('[data-qk-atlas]'))return;
 const btn=document.createElement('button');btn.type='button';btn.dataset.qkAtlas='1';btn.className='btn ghost';btn.textContent=label;
 btn.style.cssText='display:block;margin:14px auto 24px;padding:12px 18px;max-width:95%;border-radius:24px';
 btn.onclick=e=>{e.stopPropagation();present(scene,values?.()||{})};container.append(btn)
}
export function route(id,getState){
 dismiss();const cfg=routes[id];if(!cfg)return;
 const box=document.getElementById(id);if(!box||!box.classList.contains('on'))return;
 entry(box,...cfg,()=>({startHair:id==='hair'||id==='scalp',record:cfg[0]===0||id==='progress'?activity(getState()):null}))
}
export function monthly(r){
 const block=document.getElementById('bxReport');if(block)entry(block,5,'Explore your month in 3D',()=>({record:approvedReport(r)}))
}
