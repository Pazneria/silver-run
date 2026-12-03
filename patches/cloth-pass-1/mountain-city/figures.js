import * as T from '../three.module.min.js';
import {fitGarmentDrape} from '../garment-drape.mjs';
import {createLift,makeObstacle} from './navigation.js';
import {createWorkExchange,seatedWorkingPose} from './work-exchange.mjs';
import {surveyPose} from './survey-pose.mjs';
import {releaseDistrictRoots} from '../district-residency.mjs';

const clipName='Standing idle, transfer, settle';
export const cityFigurePlacements=Object.freeze([
  Object.freeze({id:'surveyor',label:'The Surveyor',file:'Surveyor.glb',x:-9,y:0,z:55,yaw:Math.PI/2,fetchRange:25,solid:[.56,.56,1.40]}),
  Object.freeze({id:'forge',label:'The Forge Master',file:'Forge-Working-Action.glb',x:29,y:5.6,z:132,yaw:-Math.PI/2,fetchRange:23,solid:[1.62,1.8,1.37]})
]);
const defaultLoad=async url=>{
  const {loadSiteGLB}=await import('../site-asset-transport.mjs');
  return loadSiteGLB(url);
};
const approach=(p,x,y,z,r)=>Math.abs(p.y-y)<=1.05&&Math.hypot(p.x-x,p.z-z)<=r;
const X=new T.Vector3(1,0,0);

export function mountCityFigures(scene,obstacles,load=defaultLoad,{checkpoint}={}){
  const residents=cityFigurePlacements.map(p=>({...p,state:'idle',played:false,mixer:null,action:null,pending:null,
    bound:makeObstacle(p.x,p.z,p.solid[0],p.solid[1],p.y,p.solid[2]),solidAdded:false,model:null}));
  const [walker,smith]=residents,round=createWorkExchange(obstacles,walker.bound),dummy=createLift(),gesture=new T.Quaternion();
  let newest=round.state,poseSamples=checkpoint?.poseSamples??0,disposed=false;
  if(checkpoint){Object.assign(newest,checkpoint.round);residents.forEach((r,i)=>r.played=checkpoint.played[i]);}
  function position(r){
   const s=r===walker?newest:r;
   r.model.position.set(s.x,s.y,s.z);r.model.rotation.y=s.yaw;
   const [w,d]=r.solid;
   Object.assign(r.bound,{x0:s.x-w/2,x1:s.x+w/2,z0:s.z-d/2,z1:s.z+d/2,y:s.y});
  }
  async function fetchFigure(r){
    r.state='loading';
    let asset;
    try{
      asset=await load(new URL('./figures/'+r.file,import.meta.url).href);
      if(disposed){releaseDistrictRoots([asset.scene]);return;}
      const model=asset.scene;
      const {dressCityDwarf,makeWorkingLids}=await import('./dwarf-appearance.mjs');
      if(disposed){releaseDistrictRoots([model]);return;}
      dressCityDwarf(model,r.id);
      r.expression=makeWorkingLids(model,r.id);
      if(r===walker){
        r.drape=fitGarmentDrape(model,'surveyor');
        r.pose=await surveyPose(asset,round.floorAt);
      }
      else{
        const clip=asset.animations.find(a=>a.name===clipName);
        if(!clip)throw new Error('Forge Master authored work clip is missing');
        r.mixer=new T.AnimationMixer(model);r.head=model.getObjectByName('head');r.length=clip.duration;
        r.action=r.mixer.clipAction(clip).setLoop(T.LoopOnce,1);
        r.action.clampWhenFinished=true;r.action.play().paused=true;r.mixer.update(0);
      }
      if(disposed){releaseDistrictRoots([model]);return;}
      model.name=r.label;
      model.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});
      r.model=model;position(r);model.visible=false;scene.add(model);
      r.state='ready';
    }catch(error){
      if(asset)releaseDistrictRoots([asset.scene]);
      if(!disposed){r.state='failed';console.warn(r.label+' unavailable; original city population remains',error);}
    }
  }
  function nearbyVoice(p){
   if(!p)return null;
   return residents.filter(r=>r.model?.visible).find(r=>{
    const at=r===walker?newest:r;
    return approach(p,at.x,at.y,at.z,r===walker?1.42:1.82);
   })??null;
  }
  return {
    update(dt,p,m=dummy){
      if(disposed)return;newest=round.update(dt,p,m);const signal=round.signal;
      for(const r of residents){
        const visibleHere=r===walker?newest:r;
        if(r.state==='idle'&&Math.abs(p.y-visibleHere.y)<2.15&&Math.hypot(p.x-visibleHere.x,p.z-visibleHere.z)<r.fetchRange)
          r.pending=fetchFigure(r);
        if(!r.model)continue;
        position(r);
        // Don't introduce an invisible obstacle right under someone's feet on decode.
        if(!r.solidAdded){
          if(approach(p,visibleHere.x,visibleHere.y,visibleHere.z,r===walker?.62:.78))continue;
          r.solidAdded=true;obstacles.push(r.bound);r.model.visible=true;
        }
        if(Math.abs(p.y-visibleHere.y)>3.9||Math.hypot(p.x-visibleHere.x,p.z-visibleHere.z)>35)continue;
        r.expression(newest.t,r===walker?signal.rule:1-Math.min(1,signal.listening/.19));
        if(r===walker){
          const stamp=[newest.x,newest.y,newest.z,newest.yaw,newest.amount,newest.distance,signal.rule,signal.greeting];
          if(r.stamp&&r.stamp.every((v,i)=>Math.abs(v-stamp[i])<1e-5))continue;
          r.stamp=stamp;poseSamples++;r.pose(newest,signal,m);
          r.drape?.update();
        }else{
          const t=seatedWorkingPose(signal.smithClock,r.length),mark=r.stamp;
          if(mark&&Math.abs(mark[0]-t)<1e-5&&Math.abs(mark[1]-signal.listening)<1e-5)continue;
          r.stamp=[t,signal.listening];poseSamples++;
          r.action.time=t;r.played||=t>.0001;r.mixer.update(0);
          if(r.head&&signal.listening>0)r.head.quaternion.multiply(gesture.setFromAxisAngle(X,signal.listening));
        }
      }
    },
    hint(p){const r=nearbyVoice(p);return r?'E · Speak to '+r.label.toLowerCase():null;},
    speak(p){
      const r=nearbyVoice(p);if(!r)return null;
      if(r===walker){
        if(newest.mode==='exchange')return 'Surveyor: “Hear it on the second pull? The new liner is a hair too wide.”';
        if(newest.mode==='returning')return 'Surveyor: “That shorter liner should do. I’m putting the measurement in the book.”';
        if(newest.yielding)return 'Surveyor: “After you. I’ve still got a few marks to check.”';
        return 'Surveyor: “There’s a knock on the second pull. I’m taking a reading up to the forge.”';
      }
      if(newest.mode==='exchange')return 'Forge Master: “I hear it. Hold your mark there. I’ll compare this piece.”';
      return newest.forged?'Forge Master: “I’ve got the measure. I’ll size the liner before next shift.”':'Forge Master: “A new liner’s ready. I’m waiting on the Surveyor’s measure.”';
    },
    settled(){return Promise.all(residents.map(r=>r.pending));},
    checkpoint(){return {round:structuredClone(newest),poseSamples,played:residents.map(r=>r.played)};},
    dispose(){if(disposed)return;disposed=true;for(const r of residents){
      const index=obstacles.indexOf(r.bound);if(index!==-1)obstacles.splice(index,1);
      if(r.model){r.mixer?.stopAllAction();r.mixer?.uncacheRoot(r.model);releaseDistrictRoots([r.model]);r.model=null;}
      r.pose=r.expression=r.action=r.mixer=r.head=r.drape=null;
    }},
    status(){
      const report=Object.fromEntries(residents.map(r=>[r.id,{state:r.state,played:r.played,time:r.action?.time??0,
        position:r===walker?[newest.x,newest.y,newest.z]:[r.x,r.y,r.z]}]));
      report.exchange={phase:newest.mode,age:newest.age,t:newest.t,rounds:newest.rounds,completed:newest.forged,
        yielded:newest.yielded,yielding:newest.yielding,ruler:round.signal.rule,poseSamples};
      return report;
    }
  };
}
