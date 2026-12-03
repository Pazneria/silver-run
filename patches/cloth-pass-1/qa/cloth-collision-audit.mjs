import {Vector3} from './three.module.min.js';
const S=.05;
const grid=(x,y,z)=>((x+32)*128+y+32)*128+z+32;
const point=new Vector3();
function tris(mesh,ymin,ymax){
 const a=mesh.geometry.attributes.position,ix=mesh.geometry.index.array;
 const pp=new Map();
 function posed(i){
  if(!pp.has(i))pp.set(i,mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).toArray());
  return pp.get(i);
 }
 const out=[];
 for(let i=0;i<ix.length;i+=3){
  const ys=[a.getY(ix[i]),a.getY(ix[i+1]),a.getY(ix[i+2])];
  if(Math.max(...ys)<ymin||Math.min(...ys)>ymax)continue;
  const p=[posed(ix[i]),posed(ix[i+1]),posed(ix[i+2])];
  const lo=[],hi=[];
  for(let j=0;j<3;j++){lo[j]=Math.min(p[0][j],p[1][j],p[2][j]);hi[j]=Math.max(p[0][j],p[1][j],p[2][j]);}
  out.push({p,lo,hi,id:out.length});
 }
 return out;
}
function hit(o,e,[v0,v1,v2]){
 const dx=e[0]-o[0],dy=e[1]-o[1],dz=e[2]-o[2];
 const ex=v1[0]-v0[0],ey=v1[1]-v0[1],ez=v1[2]-v0[2];
 const fx=v2[0]-v0[0],fy=v2[1]-v0[1],fz=v2[2]-v0[2];
 const px=dy*fz-dz*fy,py=dz*fx-dx*fz,pz=dx*fy-dy*fx,det=ex*px+ey*py+ez*pz;
 if(Math.abs(det)<1e-10)return false;
 const tx=o[0]-v0[0],ty=o[1]-v0[1],tz=o[2]-v0[2],u=(tx*px+ty*py+tz*pz)/det;
 if(u<0||u>1)return false;
 const qx=ty*ez-tz*ey,qy=tz*ex-tx*ez,qz=tx*ey-ty*ex,v=(dx*qx+dy*qy+dz*qz)/det;
 if(v<0||u+v>1)return false;
 const t=(fx*qx+fy*qy+fz*qz)/det;return t>1e-7&&t<1-1e-7;
}
function bins(t,fn){
 const a=t.lo.map(v=>Math.floor(v/S)),b=t.hi.map(v=>Math.floor(v/S));
 for(let x=a[0];x<=b[0];x++)for(let y=a[1];y<=b[1];y++)for(let z=a[2];z<=b[2];z++)fn(grid(x,y,z));
}
export function crossings(root,garment,lining,span){
 root.updateMatrixWorld(true);
 const coat=[],under=[],touched=new Set();
 root.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  if(garment(o))coat.push(...tris(o,span[0],span[1]));
  if(lining(o))under.push(...tris(o,span[0]-.33,span[1]+.1));
 });
 const index=new Map();let count=0;
 for(const t of under)bins(t,k=>{const b=index.get(k);if(b)b.push(t);else index.set(k,[t]);});
 let pairs=0;
 for(const t of coat){
  touched.clear();
  bins(t,k=>{for(const u of index.get(k)||[])touched.add(u);});
  let found=false;
  for(const u of touched){
   if(t.lo.some((v,i)=>v>u.hi[i]||u.lo[i]>t.hi[i]))continue;
   const [a,b,c]=t.p,[d,e,f]=u.p;
   if(hit(a,b,u.p)||hit(b,c,u.p)||hit(c,a,u.p)||hit(d,e,t.p)||hit(e,f,t.p)||hit(f,d,t.p)){found=true;pairs++;}
  }
  if(found)count++;
 }
 return {count,pairs};
}
