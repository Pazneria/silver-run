// Authentic, metre-scale, skinned Silver Run field inhabitants. No proxy bodies.
// The GLBs derived from Wick & the Quarry Minotaur have identical rest joint names
// to their inspection originals. With a different skin, verify this contract first.
import {mountSiltRat} from './blackglass/silt-rat.mjs';
import {GLTFLoader} from './vendor/GLTFLoader.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), smooth=x=>x*x*(3-2*x);
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const names={goblin:'wick',minotaur:'minotaur'};
// Transport only: .bin contains the exact original GLB bytes in a gzip wrapper.
// Content remains byte-identical after decoding, including AO maps, skeleton
// bind matrices, material extensions and every vertex. Loaded only when near.
export async function loadBlackglassGLB(url,loader=new GLTFLoader()){
 const response=await fetch(url);if(!response.ok||!response.body)throw Error('Missing Blackglass field asset ('+response.status+')');
 const raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 return loader.parseAsync(raw,new URL('.',url).href);
}

const key=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
export function mountBlackglassInhabitants(scene,{THREE:T,anchors,floorAt,canStand,lookoutRoute=[]}){
 const holders=new Map(), loader=new GLTFLoader(), pending=new Map(), errors=new Map();
 let expired=false,clock=0; const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1), n=(x)=>Number.isFinite(x);
 const floor=(x,z,alt=0)=>{const h=floorAt(x,z);return n(h)?h:alt};
 function release(root){
  const material=new Set, geometry=new Set, texture=new Set, skels=new Set;
  root.traverse(o=>{if(o.geometry)geometry.add(o.geometry); if(o.skeleton)skels.add(o.skeleton);
    if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])material.add(m)});
  for(const m of material){for(const t of Object.values(m))if(t?.isTexture)texture.add(t);m.dispose()}
  for(const t of texture){t.source?.data?.close?.();t.dispose()} for(const g of geometry)g.dispose();for(const s of skels)s.dispose();
 }
 const rat=mountSiltRat({T,scene,anchor:anchors.rat,canStand,release,load:()=>loadBlackglassGLB(new URL('./assets/blackglass/silt-rat.glb.bin',import.meta.url),loader)});
 function rig(s,kind){
  const model=s, joints=new Map(), p0=new Map,q0=new Map(),world0=new Map, pos0=new Map();
  model.updateMatrixWorld(true);
  model.traverse(o=>{
   if(o.isBone){const k=key(o.name);joints.set(k,o);p0.set(k,o.position.clone());q0.set(k,o.quaternion.clone());world0.set(k,o.getWorldQuaternion(new T.Quaternion()));pos0.set(k,o.getWorldPosition(V()));}
   if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;}
  });
  const bone=name=>{const o=joints.get(key(name));if(!o)throw Error('Missing '+kind+' bone '+name);return o;};
  const bs=kind==='goblin'?['pelvis','lumbar','chest','neck','head','thigh.L','shin.L','foot.L','thigh.R','shin.R','foot.R']:['pelvis','spine','thorax','cervical','skull','tail.1','tail.2','tail.3'];
  bs.forEach(bone);
  function set(name,rx=0,ry=0,rz=0){
   const k=key(name),o=bone(name);
   // Angles are in anatomical actor coordinates, not arbitrary Blender bone roll.
   const basis=world0.get(k),d=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
   o.quaternion.copy(q0.get(k)).multiply(basis.clone().invert().multiply(d).multiply(basis));
  }
  function reset(){for(const [k,o] of joints){o.position.copy(p0.get(k));o.quaternion.copy(q0.get(k));}}
  const hips=bone('pelvis');
  function aim(o,child,point){
   const pivot=o.getWorldPosition(V()),from=child.getWorldPosition(V()).sub(pivot).normalize(),to=point.clone().sub(pivot).normalize();
   const desired=new T.Quaternion().setFromUnitVectors(from,to).multiply(o.getWorldQuaternion(new T.Quaternion()));
   o.quaternion.copy(o.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(desired));o.updateMatrix();o.updateWorldMatrix(false,false);
  }
  const legData=[];if(kind==='goblin')for(const side of ['L','R']){
   const hip=bone('thigh.'+side),knee=bone('shin.'+side),foot=bone('foot.'+side),r=pos0.get(key(foot.name)).clone();
   legData.push({side,hip,knee,foot,r,l1:hip.getWorldPosition(V()).distanceTo(knee.getWorldPosition(V())),l2:knee.getWorldPosition(V()).distanceTo(r),rest:world0.get(key(foot.name)),plant:null,swing:null});
  }
  function solve(l,target,footQ,forward){
   const h=l.hip.getWorldPosition(V()),d=target.clone().sub(h),length=d.length(); d.multiplyScalar(1/Math.max(.0001,length));
   const reach=clamp(length,Math.abs(l.l1-l.l2)+1e-4,l.l1+l.l2-.0002),a=(l.l1*l.l1-l.l2*l.l2+reach*reach)/(2*reach);
   const bend=forward.clone().sub(d.clone().multiplyScalar(d.dot(forward))).normalize(),kst=h.clone().addScaledVector(d,a).addScaledVector(bend,Math.sqrt(Math.max(0,l.l1*l.l1-a*a)));
   aim(l.hip,l.knee,kst);aim(l.knee,l.foot,target);l.foot.quaternion.copy(l.foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(footQ));l.foot.updateWorldMatrix(false,false);
   return l.foot.getWorldPosition(V()).distanceTo(target);
  }
  return {set,reset,bone,legData,solve,hips};
 }
 function contact(kind,root,legs){
  // Soft contact shadow decals projected onto the local stone grade. No shadow
  // map allocations, no permanently black plate following a swinging toe.
  const wide=kind==='minotaur', m=new T.MeshBasicMaterial({color:0x1a1512,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,side:T.DoubleSide});
  const S=48,pixels=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){
   let radius=Math.hypot((x+.5-S/2)/(S/2),(y+.5-S/2)/(S/2)),i=(y*S+x)*4;
   pixels[i]=pixels[i+1]=pixels[i+2]=255;pixels[i+3]=Math.round(255*Math.pow(Math.max(1-radius*radius,0),3));
  }
  let tx=new T.DataTexture(pixels,S,S);tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearFilter;tx.needsUpdate=true;m.map=tx;
  const g=new T.BufferGeometry(),uv=[],pts=[],indices=[],quads=3,D=3;
  for(let q=0;q<quads;q++){
   let off=pts.length/3;for(let j=0;j<=D;j++)for(let i=0;i<=D;i++){pts.push(0,0,0);uv.push(i/D,j/D);}
   for(let j=0;j<D;j++)for(let i=0;i<D;i++){let a=off+j*(D+1)+i;indices.push(a,a+D+1,a+1,a+1,a+D+1,a+D+2);}
  }
  const aq=new T.Float32BufferAttribute(Array(pts.length/3*4).fill(1),4);
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('color',aq);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  m.vertexColors=true;const obj=new T.Mesh(g,m);obj.frustumCulled=false;obj.name='Contact beneath '+kind;obj.renderOrder=2;scene.add(obj);let timer=0;
  return {obj,update(dt,force=false){
   obj.visible=root.visible;if(!root.visible)return;timer-=dt;if(timer>0&&!force)return;timer=.06;
   const yaw=root.rotation.y,cs=Math.cos(yaw),sn=Math.sin(yaw),pos=root.position,attr=g.attributes.position;
   const footA=legs.map(l=>l.foot.getWorldPosition(V()));for(let k=0;k<quads;k++){
    const ft=footA[k-1];let x=ft?.x??pos.x,z=ft?.z??pos.z,ww=k?(wide?.26:.105):(wide?.75:.37),ll=k?(wide?.37:.163):(wide?.61:.31);
    if(k){x+=sn*(wide?.052:.038);z+=cs*(wide?.052:.038);}
    let weight=k?.34:.27;if(ft)weight*=Math.max(.20,1-Math.max(0,ft.y-floor(ft.x,ft.z,pos.y)-(wide?.18:.074))/.08);
    // A single small tangent patch per foot: 3 height samples rather than
    // repeatedly recomputing the cave's volumetric SDF for every vertex.
    const y=floor(x,z,pos.y)+.008,gx=(floor(x+.12,z,pos.y)-floor(x-.12,z,pos.y))/.24,gz=(floor(x,z+.12,pos.y)-floor(x,z-.12,pos.y))/.24;
    let start=k*(D+1)*(D+1);for(let j=0;j<=D;j++)for(let i=0;i<=D;i++){
     let dx=ww*(2*i/D-1),dz=ll*(2*j/D-1),xx=cs*dx+sn*dz,zz=cs*dz-sn*dx,idx=start+j*(D+1)+i;
     attr.setXYZ(idx,x+xx,y+gx*xx+gz*zz,z+zz);aq.setXYZW(idx,1,1,1,weight);
    }
   }
   attr.needsUpdate=true;aq.needsUpdate=true;
  }};
 }
 function sight(p,pos,max){
  if(!p||!n(p.x)||!n(p.z)||Math.hypot(p.x-pos.x,p.z-pos.z)>max||n(p.y)&&Math.abs(p.y-pos.y)>4.5)return false;
  // Hearing/gaze is local: adjacent bends across rock must not alert either actor.
  for(let i=1;i<7;i++)if(!canStand(pos.x+(p.x-pos.x)*i/7,pos.z+(p.z-pos.z)*i/7,.04))return false;
  return true;
 }
 const limits={maxPinError:0,steps:0,visibleSeconds:0,maxR:0,travel:0};
 async function install(kind){
  const a=anchors[kind];if(!a||pending.has(kind)||holders.has(kind)||errors.has(kind))return;
  const task=(async()=>{const asset=await loadBlackglassGLB(new URL('./assets/blackglass/'+names[kind]+'.glb.bin',import.meta.url),loader);
   if(expired){release(asset.scene);return}
   const r=rig(asset.scene,kind),pivot=new T.Group();pivot.name=kind==='goblin'?'Wick · Tally Shelf':'Quarry Minotaur · Old Ox Quarry';pivot.add(asset.scene);
   pivot.position.set(a.x,floor(a.x,a.z,a.y),a.z);pivot.rotation.y=a.yaw;scene.add(pivot);pivot.updateMatrixWorld(true);
   const route=[...lookoutRoute,{x:a.x,z:a.z}].filter(p=>n(p.x)&&n(p.z)&&canStand(p.x,p.z,.36));
   const st={r,pivot,route,idx:0,stage:'listening',wait:2.3,speed:0,clock:0,attention:0,focus:0,gait:.0,swing:null,previous:-1,distance:0,lastSeen:false};
   for(const l of r.legData){l.plant=pivot.localToWorld(l.r.clone());l.plant.y=floor(l.plant.x,l.plant.z,pivot.position.y)+l.r.y;}
   if(kind==='minotaur'){const F=V(Math.sin(a.yaw),0,Math.cos(a.yaw)),L=V(Math.cos(a.yaw),0,-Math.sin(a.yaw));
    const grade=(u)=>(floor(a.x+u.x*.24,a.z+u.z*.24,a.y)-floor(a.x-u.x*.24,a.z-u.z*.24,a.y))/.48;pivot.rotation.order='YXZ';pivot.rotation.x=-Math.atan(grade(F));pivot.rotation.z=Math.atan(grade(L));pivot.updateMatrixWorld(true);}
   Object.assign(st,{hp:1,combat:null,impact:0,stagger:0,fall:0,baseYaw:a.yaw,groundTilt:pivot.rotation.x,groundBank:pivot.rotation.z});st.contact=contact(kind,pivot,kind==='goblin'?r.legData:['L','R'].map(s=>({foot:r.bone('hoof.'+s)})));st.contact.update(0,true);holders.set(kind,st);
  })().catch(e=>{if(!expired){errors.set(kind,String(e));console.error('Blackglass '+kind+' load:',e)}}).finally(()=>pending.delete(kind));
  pending.set(kind,task);return task;
 }
 function wick(st,dt,player){
  const {r,pivot,route}=st,t=st.clock;st.wait-=dt; const pos=pivot.position, seen=sight(player,pos,4.5);
  if(seen&&!st.lastSeen){st.attention=3; st.wait=Math.max(st.wait,1.3);}st.lastSeen=seen;
  st.attention=Math.max(0,st.attention-dt); const watching=st.attention>0;
  if(st.stage==='listening'&&st.wait<=0&&!watching&&route.length>1){st.stage='walking';st.idx=(st.idx+1)%route.length;}
  const home=anchors.goblin, pursuit=st.hp>0&&sight(player,pos,6)&&Math.hypot(pos.x-home.x,pos.z-home.z)<7;
  const wp=pursuit?player:route[st.idx]||pos,dx=wp.x-pos.x,dz=wp.z-pos.z,rem=Math.hypot(dx,dz);
  let turn=0, target=0;
  if(pursuit){turn=angle(Math.atan2(dx,dz)-pivot.rotation.y);target=st.combat?.phase==='charge'?0:Math.min(1.4,Math.max(0,rem-1.43)*2.6)*Math.max(0,Math.cos(turn));}
  else if(st.stage==='walking'&&!watching){
    if(rem<.09){st.stage='listening';st.wait=[2.2,3.1,2.8,2.6][st.idx%4];}
    else{turn=angle(Math.atan2(dx,dz)-pivot.rotation.y);target=Math.min(.57,rem*2.8)*Math.max(0,Math.cos(turn));}
  }
  let rot=clamp(turn,-1.65*dt,1.65*dt);pivot.rotation.y+=rot;
  st.speed+=(target-st.speed)*(1-Math.exp(-dt*(target>st.speed?3.2:8.2)));
  let f=V(Math.sin(pivot.rotation.y),0,Math.cos(pivot.rotation.y)),nx=pos.x+f.x*st.speed*dt,nz=pos.z+f.z*st.speed*dt;
  if(canStand(nx,nz,.32)){st.distance+=Math.hypot(nx-pos.x,nz-pos.z);pos.x=nx;pos.z=nz;}
  pos.y=floor(pos.x,pos.z,pos.y);pivot.updateMatrixWorld(true);
  const moving=clamp(st.speed/.57,0,1);
  const want=watching?clamp(angle(Math.atan2(player.x-pos.x,player.z-pos.z)-pivot.rotation.y),-.82,.82):(!moving?.47*Math.sin(t*.83):clamp(turn,-.42,.42));
  st.focus+=(want-st.focus)*(1-Math.exp(-dt*4));const look=st.focus,br=Math.sin(t*2.4),rock=Math.sin(st.gait*2*Math.PI);
  r.reset();r.hips.position.y-=.044+.010*moving+.004*(1-Math.cos(4*Math.PI*st.gait))*moving;
  const wind=['charge','ready'].includes(st.combat?.phase)?st.combat.value:0;
  r.set('lumbar',.13+.027*br+.28*st.impact-.13*st.stagger,moving*.032*rock+look*.12,-.024*rock*moving);
  r.set('chest',.055-.014*br,look*.22-.058*rock*moving,.014*rock*moving);
  r.set('neck',-.115+.026*Math.sin(t*.78),look*.32,watching?.044:0);
  r.set('head',-.06+.023*br,look*.42,watching?.042:0);
  // Narrow shoulders beneath the sling; palms hang beside thighs, not in a T-pose.
  for(const [s,sign] of [['L',1],['R',-1]]){
   r.set('clavicle.'+s,.01,0,-sign*.035);
   r.set('upper_arm.'+s,-.12+sign*rock*.26*moving-(s==='R'?st.impact*1.08+.32*wind:.18*wind),0,-sign*(.12+.19*wind));
   r.set('forearm.'+s,-.22-.13*moving-sign*rock*.12*moving,0,0);
   r.set('hand.'+s,.04,sign*.06,sign*.025);
  }
  pivot.updateMatrixWorld(true);
  const aims=r.legData.map(l=>{const pt=pivot.localToWorld(l.r.clone());pt.y=floor(pt.x,pt.z,pos.y)+l.r.y;return pt});
  const gaps=aims.map((p,i)=>Math.hypot(p.x-r.legData[i].plant.x,p.z-r.legData[i].plant.z));
  if(st.swing===null){
   let i=gaps[0]>gaps[1]?0:1;if(st.previous===i&&gaps[1-i]>.062)i=1-i;
   const gate=moving>.02?.072:.058;
   if(gaps[i]>gate){const l=r.legData[i],to=aims[i].clone().addScaledVector(f,st.speed*.22);to.y=floor(to.x,to.z,pos.y)+l.r.y;
    st.swing=i;st.previous=i;l.swing={from:l.plant.clone(),to,u:0,duration:.24+.055*(1-moving),h:Math.min(.062,.027+gaps[i]*.13+moving*.018)};limits.steps++;}
  }
  for(let i=0;i<2;i++){
   const l=r.legData[i],sw=l.swing,desired=l.plant.clone();let pitch=0;
   if(sw){sw.u=Math.min(1,sw.u+dt/sw.duration);const u=sw.u,w=smooth(u);desired.copy(sw.from).lerp(sw.to,w);desired.y+=sw.h*16*u*u*(1-u)*(1-u);
    pitch=.14*Math.sin(2*Math.PI*u)*moving;st.gait=(i===0?0:.5)+.5*u;
    if(u===1){l.plant.copy(sw.to);l.swing=null;st.swing=null;}}
   const grade=clamp(Math.atan2(floor(desired.x+f.x*.07,desired.z+f.z*.07,pos.y)-floor(desired.x-f.x*.07,desired.z-f.z*.07,pos.y),.14),-.5,.5);
   const fq=pivot.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(X,-grade+pitch)).multiply(l.rest);
   const err=r.solve(l,desired,fq,f);
   if(!sw)limits.maxPinError=Math.max(limits.maxPinError,err);
  }
  limits.travel=Math.max(limits.travel,st.distance);if(watching)limits.visibleSeconds+=dt;limits.maxR=Math.max(limits.maxR,Math.abs(look));
 }
 function bull(st,dt,player){
  const {r,pivot}=st,t=st.clock, p=pivot.position; r.reset();
  const committed=st.combat?.phase==='charge'||st.impact>0;
  const facing=committed?Math.atan2(player.x-p.x,player.z-p.z):st.baseYaw;
  pivot.rotation.y+=clamp(angle(facing-pivot.rotation.y),-1.8*dt,1.8*dt);
  const turn=angle(pivot.rotation.y-st.baseYaw);
  pivot.rotation.x=st.groundTilt*Math.cos(turn)-st.groundBank*Math.sin(turn);
  pivot.rotation.z=st.groundTilt*Math.sin(turn)+st.groundBank*Math.cos(turn);
  let yaw=.26*Math.sin(.38*t)+.11*Math.sin(.8*t);
  if(sight(player,p,7)){yaw=clamp(angle(Math.atan2(player.x-p.x,player.z-p.z)-pivot.rotation.y),-.62,.62);st.stage='watching';}else st.stage='resting';
  st.focus+=(yaw-st.focus)*(1-Math.exp(-2.0*dt));
  // The claws stay planted: the body turns above the pelvis, the tail counters
  // the head in two successively trailing segments. Slow rib movement, not root bob.
  const resp=Math.sin(t*1.82),nod=.13+.09*Math.sin(t*.50)+.025*resp,y=st.focus;
  const wind=['charge','ready'].includes(st.combat?.phase)?st.combat.value:0;
  r.set('spine',.012*resp+.22*st.impact-.14*st.stagger,y*.09,0);r.set('thorax',.014*resp,y*.10,0);
  r.set('cervical',nod*.54,y*.34,-.026*Math.sin(t*.56));
  r.set('skull',nod*.46+.36*wind-.31*st.impact,y*.46+.52*st.impact,.015*Math.sin(t*.56));
  r.set('tail.1',.032*Math.sin(t*.76),.16*Math.sin(t*.87),0);
  r.set('tail.2',.049*Math.sin(t*.76-.52),.21*Math.sin(t*.87-.55),0);
  r.set('tail.3',.059*Math.sin(t*.76-.98),.29*Math.sin(t*.87-1),0);
 }
 const combatants=()=>[...holders].filter(([,s])=>s.pivot.visible).map(([kind,s])=>({id:kind,kind,name:kind==='goblin'?'Wick':'Quarry Minotaur',x:s.pivot.position.x,y:s.pivot.position.y,z:s.pivot.position.z,height:kind==='goblin'?1.05:2.58}));
 return {combatants,combatSight:(p,a)=>sight(p,a,11.6),combatState(frame){
  if(!frame){for(const s of holders.values())Object.assign(s,{hp:1,combat:null,fall:0,impact:0,stagger:0});return;}
  for(const a of frame.actors){const s=holders.get(a.id);if(s){s.hp=a.hp;s.combat=a;}}
  for(const e of frame.events){if(e.target&&holders.has(e.target))holders.get(e.target).stagger=1;if(e.source&&holders.has(e.source))holders.get(e.source).impact=1;}
 },update(dt,time,player){if(expired||!Number.isFinite(dt)||dt<=0)return;
   dt=Math.min(dt,.12); clock+=dt; const p=player?.position??player;
   rat.update(dt,p);
   for(const kind of Object.keys(names)){
    const a=anchors[kind];if(!a)continue;const d=p&&n(p.x)&&n(p.z)?Math.hypot(p.x-a.x,p.z-a.z):1e5;
    if(d<24&&!holders.has(kind)&&!pending.has(kind)&&!errors.has(kind))install(kind);
    const st=holders.get(kind);if(!st)continue; st.pivot.visible=d<30;st.contact.obj.visible=st.pivot.visible;if(!st.pivot.visible)continue;
    st.impact=Math.max(0,st.impact-dt*4.4);st.stagger=Math.max(0,st.stagger-dt*4.5);
    if(!st.hp){st.fall=Math.min(1,st.fall+dt*2.1);const s=smooth(st.fall);st.pivot.rotation.z=1.42*s;st.contact.obj.visible=s<.75;continue;}
    if(st.fall===0&&st.pivot.rotation.z>1)st.pivot.rotation.z=0;
    // Substep fast frames for reliable contact. No simulation or GPU draws at remote stations.
    const cnt=Math.max(1,Math.ceil(dt/(1/35)));for(let i=0;i<cnt;i++){st.clock+=dt/cnt;if(kind==='goblin')wick(st,dt/cnt,p);else bull(st,dt/cnt,p);}
    st.contact.update(dt);
   }
  },inspect(){return {actors:[...holders].map(([kind,s])=>({kind,stage:s.stage,distance:s.distance,at:s.pivot.position.toArray(),visible:s.pivot.visible,rig:s.r})),errors:Object.fromEntries(errors),pending:[...pending.keys()],limits:{...limits}};},
  get rat(){return rat.inspect();},async settled(){await Promise.all([...pending.values(),rat.settled()]);},dispose(){expired=true;rat.dispose();for(const s of holders.values()){scene.remove(s.pivot,s.contact.obj);release(s.pivot);release(s.contact.obj)}holders.clear();}};
}
