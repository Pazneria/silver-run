import * as T from './three.module.min.js';
import {load} from './cloth-inspect.mjs';
import {crossings} from './cloth-collision-audit.mjs';
import {addPlayerHemResponse} from './thigh-fit.mjs';
import {tailorPlayerTunic} from './garment-tailor.mjs';
import {createSelectedModels} from './selected-models.js';
import {createPlaytestHikerMotion} from './playtest-hiker-motion.mjs';
const source=await load('assets/selected/player.glb.bin');
const bank=createSelectedModels(()=>{},{fetchAsset:()=>source});
const report=[];
for(const [ease,lift,backLift] of [[0,0,0],[.036,.018,0]]){
 const actor=await bank.instantiate('player');
 const mover=new T.Group();mover.add(actor.root);
 if(ease)tailorPlayerTunic(actor.object,{ease,lift,backLift});
 const move=createPlaytestHikerMotion(actor), drape=ease&&addPlayerHemResponse(actor.object,{out:Number(process.env.FLARE)||.061,raise:Number(process.env.RAISE)||.007});
 const stats={ease,lift,backLift};
 for(const [label,mode,speed,vx,vz] of [['idle','walk',0,0,0],['walk','walk',3,0,-3],['run','run',5.6,0,-5.6],['sprint','run',11.4,0,-11.4],['strafe','aim',2.2,2.2,0],['back','aim',1.6,0,1.6],['tow','tow',1.65,0,-1.65]]){
  let count=0,worst=0;
  for(let i=0;i<120;i++){
   mover.position.x+=vx/60;mover.position.z+=vz/60;
   move({dt:1/60,speed,mode,towDrop:mode==='tow'?.13:0,towWeight:mode==='tow'?1:0,floor:()=>0,velocity:{x:vx,z:vz}});
   if(drape)drape(1/60);if(i%5)continue;const s=crossings(actor.root,o=>o.parent?.name==='Long_wool_shirt'&&o.material.name==='River wool',o=>/^Breeches[RL]$/.test(o.parent?.name)&&o.material.name==='Lodgepole trousers',[.79,1.08]);worst=Math.max(worst,s.count);count+=s.count;
  }
  stats[label]=[worst,count];
 }
 report.push(stats);
}
console.table(report);
const [base,fit]=report;
for(const mode of ['walk','run','sprint','strafe','back','tow'])if(!(fit[mode][1]<base[mode][1]))throw Error('Fit regressed in '+mode);
if(fit.idle[1]||fit.back[1]||fit.tow[1])throw Error('Quiet pose or load handling fit regressed');
