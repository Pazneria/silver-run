import {ground} from '../land.js';
import {districtSlot} from '../district-residency.mjs';
import {near,blocked,buildMouth,buildCairns,entryFloor} from './exterior.mjs';
import {lip,section,canStand,cameraFraction,move} from './layout.mjs';
export function mountBlackglass(scene,capture=null){
 let mouth=null,cairns=null;function warm(x,z){if(!cairns&&Math.abs(x-lip.x)<398&&Math.abs(z-lip.z)<145)cairns=buildCairns(scene);if(!mouth&&Math.abs(x-lip.x)<185&&Math.abs(z-lip.z)<170)mouth=buildMouth(scene);}
 let active=false,error=null,clock=0;
 const cut=districtSlot(async signal=>{
  const [{buildCut},{mountBlackglassInhabitants}]=await Promise.all([import('./scene.mjs'),import('../blackglass-inhabitants.mjs')]);
  signal.throwIfAborted();
  return buildCut(mountBlackglassInhabitants,capture,{signal});
 },r=>r.dispose());
 const canExit=p=>active&&p.x>=.75&&Math.abs(p.z)<1.86;
 function hint(p){if(!active)warm(p.x,p.z);if(!active)return near(p.x,p.z)?cut.loading?'Opening Blackglass Cut…':'E · Enter Blackglass Cut':null;
 if(canExit(p))return 'E · Return to the west ridge';
 if(Math.hypot(p.x-21.7,p.z+46.45)<2.4)return 'E · Examine the expedition’s survey';
 if(p.x>66.5&&Math.abs(p.z+40.7)<2.3)return 'E · Examine the working face';
 return null;}
 return {get active(){return active},get loading(){return cut.loading},get interiorScene(){return cut.room?.scene},get mouth(){return mouth},get cairns(){return cairns},near,canExit,
 get combatants(){return active?(cut.room?.population?.combatants()??[]):[];}, combatSight:(a,b)=>active&&!!cut.room?.population?.combatSight(a,b), combatState:s=>cut.room?.population?.combatState(s),
 cancelPending:()=>cut.cancel(),observe:()=>cut.observe(),
 async enter(p,yaw,pitch){if(active||cut.loading||!near(p.x,p.z))return null;warm(p.x,p.z);error=null;try{
  const env=await cut.enter(()=>!active&&near(p.x,p.z));
  if(!env)return null;
  if(active||!near(p.x,p.z)){if(!active&&cut.room===env)cut.release();return null;}
  const next={...p,x:2.15,z:Math.max(-1.3,Math.min(1.3,p.z-lip.z))};
  move(next,0,0);env.update(0,clock,next);Object.assign(p,next);active=true;return {yaw,pitch};
 }catch(e){error=e;cut.release();console.warn('Blackglass Cut failed to load',e);return null;}},
 exit(p,yaw,pitch){if(!canExit(p))return null;active=false;cut.release();p.x=lip.x+4.15;p.z=lip.z+p.z;p.y=ground(p.x,p.z);p.area=undefined;return{yaw,pitch};},
 interact(p,alt){if(alt)return null;if(Math.hypot(p.x-21.7,p.z+46.45)<2.4)return 'Two ridge profiles, a river line and an old hoard mark beneath East Ridge. No village is marked.';
  if(p.x>66.5&&Math.abs(p.z+40.7)<2.3)return 'The eastbound cut ends here. A pale seam continues into solid rock.';return null;},
 pace(p,dx,dz){const s=section(p.x,p.z),s2=section(p.x+.5*dx,p.z+.5*dz),grade=Math.max(0,2*(s2.floor-s.floor));return 2.76/(1+.68*grade);},
 move,walkable:(x,z)=>canStand(x,z),floor:(x,z)=>section(x,z).floor,cameraFraction,update(dt,time,p){clock+=dt;cut.room?.update(dt,clock,p);},
 label:p=>p.area??'Blackglass Cut',hint,outdoorBlocked:blocked,get lastError(){return error}};
}
// Expose interiors through the game’s existing single-scene navigation
// contract. The East Ridge object and its routes do not get rewritten.
export function combineMountains(east,west){
 const route=()=>west.active?west:east,which=(x,z)=>west.near(x,z)?west:east;
 return {get active(){return east.active||west.active},get loading(){return east.loading||west.loading},get isWest(){return west.active},
 get combatants(){return west.combatants;}, combatSight:(a,b)=>west.combatSight(a,b), combatState:s=>west.combatState(s),
 get interiorScene(){return route().interiorScene},get dwarfStatus(){return east.dwarfStatus},near:(x,z)=>east.near(x,z)||west.near(x,z),canExit:p=>route().canExit(p),enter:(p,...a)=>east.active||west.active||east.loading||west.loading?Promise.resolve(null):which(p.x,p.z).enter(p,...a),
 cancelPending(){const a=east.cancelPending?.(),b=west.cancelPending();return a||b;},observe(){const a=east.observe?.(),b=west.observe();return a||b;},
 exit:(...a)=>route().exit(...a),interact:(...a)=>route().interact(...a),pace:(...a)=>route().pace(...a),move:(...a)=>route().move(...a),floor:(...a)=>route().floor(...a),walkable:(...a)=>route().walkable(...a),cameraFraction:(...a)=>route().cameraFraction(...a),update:(...a)=>route().update(...a),label:(...a)=>route().label(...a),
 hint:p=>west.active?west.hint(p):east.active?east.hint(p):west.hint(p)??east.hint(p),
 outdoorFloor:(x,z,b)=>entryFloor(x,z,east.outdoorFloor(x,z,b)),outdoorBlocked:(...a)=>west.outdoorBlocked(...a)||east.outdoorBlocked(...a),
 opening:(x,z)=>west.near(x,z)?'Opening Blackglass Cut…':'Opening the East Gate…'};
}
