import {Vector3} from './three.module.min.js';

const smooth=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};

// Recut the garment in bind space. A smooth common deformation is used on
// the base cloth, inside, facing, patches and stitching, preserving overlaps.
// At the waist it goes to zero, so the belt and the equipment don't drift.
export function tailorPlayerTunic(root,{ease=.036,lift=.018,backLift=0}={}){
 const normal=new Vector3(),delta=new Vector3();
 const change=(x,y,z,out)=>{
   const lower=1-smooth((y-.855)/.228);
   const r=Math.hypot(x,z);
   const flare=lower*ease;
   const front=smooth((z-.012)/.09);
   const sweep=(lift*front+backLift*smooth((-z-.012)/.09))*(1-smooth((y-.811)/.215));
   out.set(x+flare*x/Math.max(.08,r),y+sweep,z+flare*z/Math.max(.08,r));
 };
 let n=0;
 root.traverse(o=>{
   if(!o.isSkinnedMesh||o.parent?.name!=='Long_wool_shirt'||o.material.name==='Horn')return;
   o.geometry=o.geometry.clone();const {position:p,normal:a}=o.geometry.attributes;
   const q=new Vector3(),u=new Vector3(),v=new Vector3(),w=new Vector3(),rot=new Vector3();
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y>=1.084)continue;
     change(x,y,z,q);p.setXYZ(i,q.x,q.y,q.z);n++;
     if(!a)continue;
     normal.fromBufferAttribute(a,i);
     change(x+.0001,y,z,u);change(x,y+.0001,z,v);change(x,y,z+.0001,w);
     u.sub(q);v.sub(q);w.sub(q);
     rot.crossVectors(v,w).multiplyScalar(normal.x);
     rot.add(delta.crossVectors(w,u).multiplyScalar(normal.y));
     rot.add(delta.crossVectors(u,v).multiplyScalar(normal.z)).normalize();
     a.setXYZ(i,rot.x,rot.y,rot.z);
   }
   p.needsUpdate=true;if(a)a.needsUpdate=true;
   o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere();
 });
 return n;
}
