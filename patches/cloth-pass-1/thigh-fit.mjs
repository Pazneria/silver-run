import {BufferAttribute,Matrix4,Vector3} from './three.module.min.js';
const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
export function addPlayerHemResponse(root,{out=.061,raise=.007}={}){
 const th=[root.getObjectByName('ThighL'),root.getObjectByName('ThighR')];
 const sh=[root.getObjectByName('ShinL'),root.getObjectByName('ShinR')];if(!th.every(Boolean)||!sh.every(Boolean))return null;
 const inverse=new Matrix4(),a=new Vector3(),b=new Vector3(),p=new Vector3(),points=[];
 root.updateWorldMatrix(true,false);inverse.copy(root.matrixWorld).invert();for(const node of sh)node.updateWorldMatrix(true,false);
 const ref=sh.map((s,k)=>local(s,b).sub(local(th[k],a)).normalize().z);
 function local(o,v){return v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inverse);}
 root.traverse(o=>{
  if(!o.isSkinnedMesh||o.parent?.name!=='Long_wool_shirt'||o.material.name==='Horn')return;
  const g=o.geometry,{position}=g.attributes;
  g.morphTargetsRelative=true;
  g.morphAttributes.position=Array.from({length:4},(_,chan)=>{
   const index=chan>>1,isFront=chan%2===0,sign=index===0?1:-1;
   const arr=new Float32Array(position.count*3),attr=new BufferAttribute(arr,3);
   for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);
    const x=p.x,y=p.y,z=p.z,r=Math.hypot(x,z);if(r<.05||y>1.075)continue;
    const side=ease((sign*x+.044)/.105),facing=ease(((isFront?z:-z)+.02)/.092);
    const w=side*facing*(1-ease((y-.837)/.218));
    attr.setXYZ(i,w*out*x/r,w*raise*(isFront?1:.65),w*out*z/r);
   }
   return attr;
  });
  g.computeBoundingSphere();o.updateMorphTargets();points.push(o);
 });
 const state=[0,0,0,0];
 return function update(dt=0){
  root.updateWorldMatrix(true,false);inverse.copy(root.matrixWorld).invert();for(const node of sh)node.updateWorldMatrix(true,false);
  for(let i=0;i<2;i++){
   const z=local(sh[i],b).sub(local(th[i],a)).normalize().z-ref[i];
   for(let j=0;j<2;j++){
    const k=i*2+j,w=ease(((j===0?z:-z)-.19)/.47);
    state[k]=dt===0?w:Math.max(w,state[k]*Math.exp(-dt*19));
   }
  }
  for(const o of points)for(let i=0;i<4;i++)o.morphTargetInfluences[i]=state[i];
 };
}
