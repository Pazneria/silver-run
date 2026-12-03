import {crossings} from './cloth-collision-audit.mjs';
import * as T from './three.module.min.js';
import {load} from './cloth-inspect.mjs';
import {fitGarmentDrape} from './garment-drape.mjs';
import {surveyPose} from './mountain-city/survey-pose.mjs';
import {dressCityDwarf} from './mountain-city/dwarf-appearance.mjs';
for(const id of ['surveyor']){
 const a=await load(id==='forge'?'mountain-city/figures/Forge*.bin':'mountain-city/figures/Surveyor*.bin');
 dressCityDwarf(a.scene,id);new T.Group().add(a.scene);
 const d=fitGarmentDrape(a.scene,id);
 const pose=id==='surveyor'&&await surveyPose(a,()=>0);
 const mix=new T.AnimationMixer(a.scene);
 const clip=a.animations.find(x=>x.name==='Standing idle, transfer, settle');
 const action=clip&&mix.clipAction(clip).setLoop(T.LoopOnce,1);
 if(action)action.clampWhenFinished=true,action.play().paused=true;
 let max=0,n=0,position=0,after=0,remaining=0;
 for(let f=0;f<160;f+=2){
  if(action){action.time=clip.duration*f/160;mix.update(0);}else pose({amount:1,distance:f*.017,x:0,y:0,z:0,yaw:0},{rule:Math.sin(f*.03)**2,greeting:0},{});
  a.scene.updateMatrixWorld(true);
  const test=()=>crossings(a.scene,o=>o.material.name===(id==='forge'?'Apron | tempered oxhide':'Teal coat wool'),
  o=>(id==='forge'?['Soot wool','Oiled boot']:['Umber twill']).includes(o.material.name)&&o.parent?.name!=='Survey_satchel',id==='forge'?[.30,.72]:[.55,.78]);
  d.reset();const b=test();d.update();const c=test();
  max=Math.max(max,b.count);after=Math.max(after,c.count);
  n+=b.count;remaining+=c.count;
  if(b.count-c.count>0&&b.count>position)position=b.count;

 }
 console.log(id,{max,n,position,after,remaining});
 if(n<=0||remaining!==0)throw Error('Surveyor coat regression');
}
