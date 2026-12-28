// Neuron illustration for the Studio Brain screen (20 Dec 2026). Ported from the QK kit's v2/ui/neural.js (2D canvas,
// no WebGL): the drawing code is the kit's; the timer, pointer handling and auto-start are removed so that the Studio
// 4D player (js/studio-4d.js) owns time and camera. draw(t seconds, yaw, pitch, zoom) is a pure render of those four
// numbers. The travelling signal is ILLUSTRATIVE: it is never driven by stress, sleep, focus or any record.
// Each branch's signal makes a whole number of laps per PER seconds, so the loop has no jump.
export const PER = 6; // seconds in one loop (js/studio-4d.js neuronAdapter periodMs 6000)
function build_(canvas){

const TAU=Math.PI*2, clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
let seed=19115, rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296), ran=()=>rnd()*2-1;
let W=canvas.width||900,H=canvas.height||1200;
const ctx=canvas.getContext('2d'), doc=canvas.ownerDocument||document, mk=(w,h)=>{let e=doc.createElement('canvas');e.width=w;e.height=h;return e.getContext('2d')};
if(!ctx)return null;
let layer=mk(W,H),blur=mk(Math.floor(W/4),Math.floor(H/4));
const sprite=(size,stops)=>{
 const c=mk(size,size),g=c.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
 stops.forEach(([t,v])=>g.addColorStop(t,v));c.fillStyle=g;c.fillRect(0,0,size,size);return c.canvas;
};
const aura=sprite(300,[[0,'#1297f8'],[.15,'#0779edac'],[.52,'#084ca63d'],[1,'#073e7900']]),
 spark=sprite(180,[[0,'white'],[.043,'#ffffff'],[.088,'#c8fdff'],[.18,'#57efffa6'],[.37,'#2fc5ffa0'],[.62,'#108bf940'],[1,'#0e61f600']]),
 shine=sprite(256,[[0,'white'],[.04,'#efffff'],[.08,'#aafeffbb'],[.22,'#43ccff96'],[.52,'#2285ff46'],[1,'#227bff00']]),
 bokeh=sprite(72,[[0,'#4cbaffc8'],[.6,'#4cbaff86'],[.85,'#68dcff72'],[1,'#68dcff00']]);
function stamp(c,im,x,y,r,a=1){if(r<.08||a<=0)return;c.globalAlpha=Math.min(a,1);c.drawImage(im,x-r,y-r,2*r,2*r)}
// Generate a granular membrane texture with a darker, folded nucleus inside it.
const membrane=(()=>{
 const d=340,c=mk(d,d),data=c.createImageData(d,d),bytes=data.data;
 let grid=Float32Array.from({length:65536},ran),at=(x,y)=>grid[(x&255)+((y&255)<<8)];
 const noise=(x,y)=>{let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
 return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b};
 for(let i=0;i<d*d;i++){
  let x=(i%d-d/2)/(d*.39),y=(Math.floor(i/d)-d/2)/(d*.39);
  let a=Math.atan2(y,x),r=Math.hypot(x,y),g=noise(9*x,9*y),n=noise(40*x,40*y),f=noise(110*x,110*y);
  let edge=1+.055*Math.sin(4*a)+.052*Math.sin(7*a-.3)+.028*Math.cos(2*a)+.044*g+.017*n+.007*f;
  let q=r/edge,nuc=Math.hypot(x+.07,y-.05)*2.11+.079*g+.022*n+.014*f;
  let field=.23+.13*g+.095*n+.092*f+.10*ran()+.15*Math.sin(53*r+3*g+13*Math.cos(5*a)+n)*.5;
  let rim=Math.exp(-Math.abs(q-.94)*10)*(.57+.18*g-.27*y);
  let core=.065+.10*(1-nuc)+.07*g+.04*n+.03*f+.05*ran();
  let flux=.33*Math.exp(-Math.abs(nuc-1)*12)+.23*Math.max(0,-x-y)*Math.exp(-Math.abs(nuc-.9)*4);
  let v=Math.max(0,(nuc<.97?core:field)+rim+flux);
  bytes[4*i]=v*v*93;bytes[4*i+1]=v*231+8;bytes[4*i+2]=v*302+48;
  bytes[4*i+3]=255*clamp((1.055-q)*10);
 }
 c.putImageData(data,0,0);return c.canvas
})();
let neurons=[];
function neuron(x,y,z,scale,main=false){
 const origin=[x,y,z],branches=[],granules=[];
 function grow(start,a,e,l,r,depth){
  let points=[],pos=start,da=0,de=0,steps=depth===2?50:depth===1?18:8;
  for(let i=0;i<=steps;i++){
   const t=i/steps;
   if(i){
    da=.58*da+ran()*(.063+.038*(2-depth));de=.50*de+ran()*.041;
    a+=da;e=clamp(e+de,-1.38,1.38);
    let ds=l/steps;
    pos=[pos[0]+ds*Math.cos(a)*Math.cos(e),pos[1]+ds*Math.sin(a)*Math.cos(e),pos[2]+ds*Math.sin(e)];
   }
   let width=r*(.90+.20*ran())*(1-.84*t)*(depth===2?.39+.90*Math.exp(-23*t):1);
   points.push({pos,width});
   if(depth>0&&i>=(depth===2?6:4)&&i%((depth===2)?5:7)===1&&rnd()<(main?.86:.55)){
    grow(pos,a+(rnd()>.5?1:-1)*(.33+.64*rnd()),e*.7+.52*ran(),l*(.21+.26*rnd()),width*(.61+.3*rnd()),depth-1);
   }
   if(main&&depth>0)for(let k=0;k<(depth===2?7:1);k++){
    let s=width*1.06;granules.push({pos:[pos[0]+s*ran(),pos[1]+s*ran(),pos[2]+s*ran()],size:.32+1.35*rnd(),lum:.15+.72*rnd()});
   }
  }
  branches.push({points,depth,phase:rnd(),pace:Math.max(1,Math.round((.18+rnd()*.17)*PER))/PER}); // whole laps per period: the loop is seamless
 }
 const count=main?11:7;
 for(let i=0;i<count;i++){
  let a=i*TAU/count-.35+.19*ran();
  let e=main?(.68*ran()+(i===3?.62:0)):ran();
  grow(origin,a,e,scale*(750+rnd()*470),scale*(15+rnd()*13),2);
 }
 const motes=[];
 if(main)for(let i=0;i<600;i++){
  let a=rnd()*TAU,r=Math.sqrt(rnd())*98;
  motes.push({pos:[Math.cos(a)*r,Math.sin(a)*r,ran()*36],size:.4+1.96*rnd()**3,lum:.23+.72*rnd()});
 }
 neurons.push({origin,branches,granules,scale,main,motes});
}
for(let i=0;i<10;i++){
 let a=i*.628+.61;
 neuron(Math.cos(a)*(500+260*rnd()),Math.sin(a)*(650+330*rnd()),-220-850*rnd(),.49+.40*rnd());
}
neuron(0,0,0,1,true);
let dust=Array.from({length:1450},()=>({pos:[ran()*1010,ran()*1320,ran()*570-280],size:.4+2.42*rnd()**3,alpha:rnd()*.82}));
let yaw=0,pitch=0,Z=1,mat=[1,0,1,0],K=1,dirty=true,live=true,tracks=[],glints=[];
function project([x,y,z]){
 let [a,b,c,d]=mat;
 const Z0=ZOOM(); let xx=x*a+z*b,zz=z*a-x*b,yy=y*c-zz*d,Z=zz*c+y*d;
 let s=Z0*1320/(1320-clamp(Z,-1500,925));
 return {x:(450+xx*s)*K,y:(H/W*450+yy*s)*K,z:Z,s:s*K};
}
function drawNeuron(c,cell){
 let {main,scale,origin,branches,granules,motes}=cell;
 let center=project(origin),R=center.s*scale*100;
 if(!main&&center.z>140)return;
 c.globalCompositeOperation=main?'lighter':'source-over';stamp(c,aura,center.x,center.y,R*3.6,main?.82:.79);
 let lines=[];
 for(let b of branches){
  if(!main&&b.depth===0)continue;
  let s=[];
  for(let i=0;i<b.points.length;i+=main?1:2){
   let o=b.points[i],p=project(o.pos);p.w=o.width;s.push(p);
  }
  lines.push({s,depth:b.depth,phase:b.phase,pace:b.pace});
 }
 lines.sort((a,b)=>a.s[a.s.length-1].z-b.s[b.s.length-1].z);
 function drawBranch({s,depth,phase,pace}){
  let hero=depth===2,energy=(main?1:.6)*(.64+.18*depth);

  if(!main||depth===0){
   if(!main&&depth===0)return;
   let mid=s[s.length>>1];
   c.globalAlpha=main?energy*.58:.53;c.lineWidth=Math.max(.84*K,(main?1.41:2.55)*mid.w*mid.s);
   c.strokeStyle=main?'#4ac9ff':'#237cd8';c.beginPath();c.moveTo(s[0].x,s[0].y);
   for(let i=1;i<s.length;i++)c.lineTo(s[i].x,s[i].y);c.stroke();
   return
  }
  let passes=hero?[[3.5,'#056bed',.098],[2.12,'#044baf',.37],[1.55,'#0b84db',.42],[.82,'#2bafff',.54],[.21,'#91faff',.73]]:[[1.96,'#1475d9',.51],[.48,'#61d9ff',.68]];
  for(let i=0;i<s.length;i++){
   let p=s[i],b=s[Math.max(0,i-1)],a=s[Math.min(s.length-1,i+1)];
   let vx=a.x-b.x,vy=a.y-b.y,r=Math.max(.5*K,p.w*p.s)*(depth===2?1+.96*Math.exp(-Math.pow((i-4)/2.8,2)):1)*.5/(Math.hypot(vx,vy)+.001);
   p.nx=vy*r;p.ny=-vx*r;
  }
  for(let [mul,color,alpha] of passes){
   c.fillStyle=color;
   c.globalAlpha=alpha*energy*clamp(1-Math.abs(s[s.length>>1].z)/1100,.30,1);
   c.beginPath();
   let u=mul<.4?.51:mul<1?.25:0;
   for(let i=0;i<s.length;i++){let p=s[i];c.lineTo(p.x+p.nx*(u+mul),p.y+p.ny*(u+mul))}
   for(let i=s.length-1;i>=0;i--){let p=s[i];c.lineTo(p.x+p.nx*(u-mul),p.y+p.ny*(u-mul))}
   c.closePath();c.fill();
  }
  if(main&&hero)tracks.push({s,phase,pace});
  if(main&&depth>0)for(let i=4;i<s.length;i+=7){
   let p=s[i],r=Math.min(1.6,p.s)*(depth===2?26:12);
   stamp(c,spark,p.x,p.y,r,.36);
   if(hero)glints.push({p,phase:phase+i*.1});
  }
 }
 c.lineCap='round';c.lineJoin='round';
 for(let l of lines)drawBranch(l);
 c.globalCompositeOperation='source-over';
 c.save();
 c.translate(center.x,center.y);
 c.rotate(main?-.07*yaw:origin[0]*.01);
 c.scale(1,main?1:.87+.13*Math.sin(origin[1]));
 stamp(c,membrane,0,0,R*(main?1.3:1.02),main?.96:.56);
 c.restore();
 c.globalCompositeOperation='source-over';
 if(main){
  c.fillStyle='#b0f6ff';
  for(let gr of granules.concat(motes)){
   let p=project(gr.pos),sz=gr.size*Math.min(1.6,p.s);
   c.globalAlpha=gr.lum;
   if(gr.size>1.95)stamp(c,spark,p.x,p.y,sz*5,gr.lum);
   else c.fillRect(p.x,p.y,sz,sz);
  }
 }
}
function build(){
 tracks=[];glints=[];mat=[Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch)];
 K=blur.canvas.width/900;
 blur.clearRect(0,0,blur.canvas.width,blur.canvas.height);
 for(let n of neurons)if(!n.main)drawNeuron(blur,n);
 let c=layer;K=W/900;c.globalCompositeOperation='source-over';c.globalAlpha=1;c.fillStyle='#020b1b';c.fillRect(0,0,W,H);
 stamp(c,aura,W*.45,H*.47,W*1.22,.29);
 c.globalAlpha=.68;c.imageSmoothingEnabled=true;c.drawImage(blur.canvas,0,0,W,H);
 c.globalCompositeOperation='source-over';
 for(let o of dust){
  let p=project(o.pos),r=p.s*o.size*(1+.029*Math.abs(p.z));
  stamp(c,r>5?bokeh:shine,p.x,p.y,r,o.alpha*clamp(3/r,.024,.6));
 }
 drawNeuron(c,neurons[neurons.length-1]);
 dirty=false;
}
function at(t){
 if(!live)return;if(dirty)build();
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.drawImage(layer.canvas,0,0);
 ctx.globalCompositeOperation='lighter';
 for(let {p,phase} of glints)stamp(ctx,shine,p.x,p.y,Math.min(1.52,p.s)*24,.15+.15*Math.sin(TAU*4*t/PER+phase*30));
 for(let {s,phase,pace} of tracks){
  let q=(phase+t*pace)%1;
  for(let k=0;k<7;k++){
   let u=(q-.004*k)*(s.length-1);
   if(u<0)break;let i=u|0,j=u-i,a=s[i],b=s[i+1];if(!b)break;
   let x=a.x+(b.x-a.x)*j,y=a.y+(b.y-a.y)*j;
   let power=clamp(q*14)*clamp((1-q)*10)*(.71+.2*Math.sin(phase*84)),radius=Math.min(a.s,1.52);
   if(k===0){stamp(ctx,aura,x,y,radius*112,.55*power);stamp(ctx,spark,x,y,radius*54,power)}
   stamp(ctx,shine,x,y,radius*(26-k*1.65),(.68-.06*k)*power);
  }
 }
 stamp(ctx,aura,W*.49,H*.5,W*.22,.16+.07*Math.sin(TAU*4*t/PER));
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
}

let ZOOMv=1;function ZOOM(){return ZOOMv}
return { at, set(y,p,z){ if(y!==yaw||p!==pitch||z!==ZOOMv){ yaw=y; pitch=clamp(p,-1.3,1.3); ZOOMv=z; dirty=true; } }, stop(){ live=false; } };
}
/** Make the drawing on a canvas. Returns { draw(t, yaw, pitch, zoom), dispose() } or null without a 2D context. */
export function createNeuron(canvas) {
  let w = 0, h = 0, n = null;
  const ensure = () => { if (!n || canvas.width !== w || canvas.height !== h) { n?.stop(); w = canvas.width; h = canvas.height; n = build_(canvas); } return n; };
  if (!ensure()) return null;
  return {
    draw(t, yaw = 0, pitch = 0, zoom = 1) { const m = ensure(); if (!m) return; m.set(yaw, pitch, zoom); m.at(t); },
    dispose() { n?.stop(); n = null; },
  };
}
