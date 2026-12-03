import {Matrix4,Quaternion,Vector3,DynamicDrawUsage} from './three.module.min.js';

// Resolve the outer garment against the actual posed lining, not against a
// guessed standing capsule. All distances are in the garment's model space.
// The pose supplies the required clearance; only excess lift eases out.
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const step=.012;
const presets={
  surveyor:{
    garment:o=>o.parent?.name==='Surveyor_body'&&['Teal coat wool','Deep teal facings'].includes(o.material.name),
    lining:o=>o.parent?.name==='Surveyor_body'&&o.material.name==='Umber twill',
    from:.55,to:.779,anchor:.69,minY:.35,maxY:.91,limit:.075,
  },

};
const sectors=64, TAU=2*Math.PI, invTau=1/TAU;
function makeField({minY,maxY}){
  const w=sectors,h=Math.ceil((maxY-minY)/step)+1;
  const depth=new Float32Array(w*h);
  const mod=x=>(x%w+w)%w;
  const polar=(x,z)=>Math.atan2(x,z)*invTau*w;
  const facing=Math.hypot;
  function clear(){depth.fill(-Infinity);}
  function triangle(a,b,c){
    let ax=polar(a.x,a.z),bx=polar(b.x,b.z),cx=polar(c.x,c.z);
    bx-=Math.round((bx-ax)/w)*w;cx-=Math.round((cx-ax)/w)*w;
    const ay=(a.y-minY)/step,by=(b.y-minY)/step,cy=(c.y-minY)/step;
    const x0=Math.max(-w,Math.ceil(Math.min(ax,bx,cx)));
    const x1=Math.min(w,Math.floor(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
    if(x0>x1||y0>y1)return;
    const ABx=bx-ax,ABy=by-ay,ACx=cx-ax,ACy=cy-ay;
    const area=ABx*ACy-ABy*ACx;if(Math.abs(area)<1e-9)return;
    const inv=1/area,da=facing(a.x,a.z),db=facing(b.x,b.z)-da,dc=facing(c.x,c.z)-da;
    for(let iy=y0;iy<=y1;iy++){
      const py=iy-ay;
      for(let ix=x0;ix<=x1;ix++){
        const px=ix-ax,u=(px*ACy-py*ACx)*inv,v=(ABx*py-ABy*px)*inv;
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const d=da+u*db+v*dc,i=iy*w+mod(ix);
        if(d>depth[i])depth[i]=d;
      }
    }
  }
  function displacement(x,y,z){
    const gx=polar(x,z),gy=(y-minY)/step,ix=Math.floor(gx),iy=Math.floor(gy);
    if(iy<0||iy>=h-1)return 0;
    const at=iy*w+mod(ix),right=mod(ix+1)-mod(ix);
    const distance=facing(x,z)-.007;
    return Math.max(0,depth[at]-distance,depth[at+right]-distance,depth[at+w]-distance,depth[at+w+right]-distance);
  }
  return {clear,triangle,displacement};
}
const cols=24, rows=8;
function restCoords(p,x,y,z){
  return [(Math.atan2(x,z)*invTau+.5)*cols,
      (rows-1)*(y-p.from)/(p.to-p.from)];
}
function panelGrid(){
  const values=new Float32Array(cols*rows);
  function add(gx,gy,need){
    const ix=Math.floor(gx),iy=Math.floor(gy);
    for(let j=Math.max(0,iy-2);j<=Math.min(rows-1,iy+2);j++)for(let i=ix-3;i<=ix+3;i++){
      const k=j*cols+(i+cols)%cols,dist=((i-gx)/3.1)**2+((j-gy)/2.6)**2;
      values[k]=Math.max(values[k],need*(1-smooth((dist-.12)/.95)));
    }
  }
  function get(gx,gy){
    const x=Math.floor(gx),y=Math.floor(gy),fx=gx-x,fy=gy-y;
    const ax=x%cols,bx=(x+1)%cols;
    const ay=y*cols,by=Math.min(y+1,rows-1)*cols;
    return ((1-fx)*values[ay+ax]+fx*values[ay+bx])*(1-fy)+((1-fx)*values[by+ax]+fx*values[by+bx])*fy;
  }
  return {clear:()=>values.fill(0),add,get};
}

export function fitGarmentDrape(model,id){
  const p=presets[id];if(!p)return null;
  const controls=[],obstacles=[],meshList=[];
  const toLocal=new Matrix4(), unrotated=new Quaternion(), unitScale=new Vector3(1,1,1);
  const v=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3();
  const field=makeField(p),panel=panelGrid();
  model.traverse(o=>{if(o.isSkinnedMesh&&!Array.isArray(o.material)&&o.geometry.index&&(p.garment(o)||p.lining(o)))meshList.push(o);});
  const adjustedRig=new Map();
  for(const mesh of meshList){
    const {skinIndex,skinWeight,position}=mesh.geometry.attributes;
    if(!skinIndex||!skinWeight||!position||mesh.morphTargetInfluences?.length)continue;
    const skinKey=mesh.skeleton;
    // The selected assets use identity skinned node transforms. A different
    // layout needs its own fit rather than silently deforming in the wrong space.
    if(mesh.position.lengthSq()>1e-12||mesh.quaternion.angleTo(unrotated)>1e-6||
       mesh.scale.distanceToSquared(unitScale)>1e-12)continue;
    const key=mesh.bindMatrix.elements.join(',');
    if(!adjustedRig.has(skinKey))adjustedRig.set(skinKey,new Map());
    const map=adjustedRig.get(skinKey);
    if(!map.has(key))map.set(key,{mesh,matrices:mesh.skeleton.bones.map(()=>new Matrix4())});
    const {matrices}=map.get(key);
    const bind=Float32Array.from(position.array);
    if(p.garment(mesh)){
      const indices=[],weights=[],coords=[];
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
        if(y<p.from||y>=p.to||Math.abs(x)>.245)continue;
        indices.push(i);weights.push(1-smooth((y-p.anchor)/(p.to-p.anchor)));coords.push(...restCoords(p,x,y,z));
      }
      if(!indices.length)continue;
      const original=mesh.geometry;mesh.geometry=original.clone();
      const attr=mesh.geometry.attributes.position;attr.setUsage(DynamicDrawUsage);
      // No topology or material changes. Retain room in the culling bounds.
      mesh.geometry.computeBoundingSphere();mesh.geometry.boundingSphere.radius+=p.limit;
      controls.push({mesh,attr,bind,indices,weights,coords,seed: mesh.material.name==='Teal coat wool',skinIndex,skinWeight,matrices,lift:new Float32Array(indices.length)});
    }else{
      const index=mesh.geometry.index.array, triangles=[],used=new Set();
      for(let i=0;i<index.length;i+=3){
        const l=index[i],m=index[i+1],n=index[i+2];
        if(Math.max(bind[l*3+1],bind[m*3+1],bind[n*3+1])<p.from-.26)continue;
        triangles.push(l,m,n);used.add(l);used.add(m);used.add(n);
      }
      obstacles.push({mesh,bind,skinIndex,skinWeight,matrices,triangles,used:[...used],posed:new Float32Array(bind.length)});
    }
  }
  if(!controls.length||!obstacles.length)return null;
  function refresh(){
    model.updateWorldMatrix(true,true);
    toLocal.copy(model.matrixWorld).invert();
    for(const map of adjustedRig.values())for(const {mesh,matrices} of map.values()){
      for(let i=0;i<matrices.length;i++){
        matrices[i].copy(toLocal).multiply(mesh.skeleton.bones[i].matrixWorld)
          .multiply(mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix);
      }
    }
  }
  const liner=new Float64Array(9);
  function position(data,i,out,linear=false){
    const {bind,skinIndex,skinWeight,matrices}=data,j=i*3,x=bind[j],y=bind[j+1],z=bind[j+2];
    let px=0,py=0,pz=0;
    if(linear)liner.fill(0);
    for(let k=0;k<4;k++){
      const w=skinWeight.getComponent(i,k);if(!w)continue;
      const m=matrices[skinIndex.getComponent(i,k)].elements;
      px+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);
      py+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);
      pz+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);
      if(linear){for(let j=0;j<3;j++){liner[j]+=w*m[j];liner[j+3]+=w*m[4+j];liner[j+6]+=w*m[8+j];}}
    }
    return out.set(px,py,pz);
  }
  function update(){
    refresh();field.clear();
    for(const data of obstacles){
      const {used,triangles,posed}=data;
      for(const i of used)position(data,i,v).toArray(posed,i*3);
      for(let i=0;i<triangles.length;i+=3)
        field.triangle(a.fromArray(posed,triangles[i]*3),b.fromArray(posed,triangles[i+1]*3),c.fromArray(posed,triangles[i+2]*3));
    }
    panel.clear();
    for(const d of controls)if(d.seed)for(let k=0;k<d.indices.length;k++){
      position(d,d.indices[k],v);
      const raw=field.displacement(v.x,v.y,v.z);
      if(raw>.002)panel.add(d.coords[k*2],d.coords[k*2+1],raw);
    }
    for(const d of controls){
      const {indices,weights,coords,bind,attr,lift}=d;
      let edited=false;
      for(let k=0;k<indices.length;k++){
        const i=indices[k],j=i*3;
        let amount=Math.min(p.limit,panel.get(coords[k*2],coords[k*2+1]))*weights[k];
        if(amount<.00008)amount=0;
        if(!amount&&!lift[k])continue;
        lift[k]=amount;
        position(d,i,v,true);
        const l=Math.hypot(v.x,v.z);
        const dx=l>.001?amount*v.x/l:0,dz=l>.001?amount*v.z/l:amount;
        // Convert the common posed-space displacement back into bind space.
        const A=liner[0],D=liner[1],G=liner[2],B=liner[3],E=liner[4],H=liner[5],C=liner[6],F=liner[7],I=liner[8];
        const U=B*F-C*E,V=C*D-A*F,W=A*E-B*D,det=G*U+H*V+I*W;
        const inv=Math.abs(det)>1e-7?1/det:0;
        attr.setXYZ(i,bind[j]+((E*I-F*H)*dx+U*dz)*inv,
          bind[j+1]+((F*G-D*I)*dx+V*dz)*inv,bind[j+2]+((D*H-E*G)*dx+W*dz)*inv);
        edited=true;
      }
      if(edited)attr.needsUpdate=true;
    }

  }
  return {update,reset(){for(const {attr,bind,lift} of controls){attr.array.set(bind);lift.fill(0);attr.needsUpdate=true;}}};
}
