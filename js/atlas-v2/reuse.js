// Adapt the app's own GLBs. Refuse unexpected schemas instead of drawing mislabeled parts.
export function fromGLB(skeleton,muscles,heart,expected){
 let data=[],indices=[],names=[],segments=[],total=0;
 for(let [type,buffer] of [['bones',skeleton],['muscle',muscles],['heart',heart]]){
  if(!buffer)continue;
  let hdr=new DataView(buffer);if(hdr.getUint32(0,true)!==0x46546c67)throw Error('GLB');
  let len=hdr.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,len)));
  function read(n){
   let a=j.accessors[n],b=j.bufferViews[a.bufferView],Type=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
   if(!Type||b.byteStride||a.sparse)throw Error('Unsupported buffer');
   return new Type(buffer,len+28+(a.byteOffset||0)+(b.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3})[a.type])
  }
  for(let n of j.nodes){
   const id=names.length;names.push(n.name);if(type==='bones')segments.push(n.name);
   const m=j.meshes[n.mesh].primitives[0],a=m.attributes,pos=read(a.POSITION),norm=read(a.NORMAL),index=read(m.indices),size=pos.length/3;
   let se,wt,slots,beat,fat,ao,col;
   if(type==='muscle'){se=read(a._SEGS);wt=read(a._WEIGHT);slots=n.extras.segs.map(s=>segments.indexOf(s));if(slots.includes(-1))throw Error('Unknown segment')}
   if(type==='heart'){beat=read(a._BEAT);fat=read(a._FAT);ao=read(a._AO);col=[[.79,.32,.25],[.92,.26,.19],[.33,.52,.74],[.35,.52,.77],[.98,.36,.23],[.39,.54,.86]][id]}
   let v=new Float32Array(size*13);
   for(let k=0;k<size;k++){
    let off=k*13;for(let t=0;t<3;t++){v[off+t]=pos[k*3+t]*(beat?10:1);v[off+3+t]=norm[k*3+t]}
    v[off+6]=beat?beat[k*2]:se?slots[se[k*2]]:id;v[off+7]=beat?beat[k*2+1]:se?slots[se[k*2+1]]:id;v[off+8]=wt?wt[k]:1;v[off+9]=id;
    for(let c=0;c<3;c++)v[off+10+c]=beat?col[c]*(.6+.4*ao[k])+(id?0:fat[k]*[.13,.29,.13][c]):se?[.83,.335,.27][c]*(.86+.17*((Math.floor(id/2)*17)%13)/12):[.95,.865,.725][c]
   }
   if(!v.every(Number.isFinite)||index.some(i=>i>=size))throw Error('Mesh data');
   data.push(v);indices.push(Uint32Array.from(index,i=>i+total));total+=size
  }
 }
 if(JSON.stringify(names)!==JSON.stringify(expected))throw Error('Source geometry changed. Review label mapping.');
 const result=new ArrayBuffer(4+total*52+indices.reduce((s,a)=>s+a.byteLength,0));
 new Uint32Array(result)[0]=total;let off=4;
 for(let a of [...data,...indices]){new Uint8Array(result,off,a.byteLength).set(new Uint8Array(a.buffer));off+=a.byteLength}
 return result
}
export async function load(i,names){
 const fetchBin=async path=>{let res=await fetch(new URL('../../models/'+path,import.meta.url));if(!res.ok)throw Error('Model unavailable');return res.arrayBuffer()};
 if(i===0){let [b,m]=await Promise.all(['skeleton/skeleton-low.glb','skeleton/muscles-low.glb'].map(fetchBin));return fromGLB(b,m,null,names)}
 if(i===4)return fromGLB(null,null,await fetchBin('heart/heart.glb'),['muscle','artery','pulmonary','vein','coronaryArtery','coronaryVein']);
 return fetchBin('atlas-v2/'+['motion','tissue','brain','deep','heart','body','meal'][i]+'.bin')
}
