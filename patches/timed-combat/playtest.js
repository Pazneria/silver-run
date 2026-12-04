import {createCombat} from './timed-combat.mjs';
import {mountCombatHud} from './combat-hud.mjs';
import {playerCombatPose} from './combat-pose.mjs';
import {localEscape} from './mountain-city/faultback/local-escape.mjs';
import {softwareRenderer} from './mountain-city/faultback/incursion-film.mjs';
import {landmarks,streamValley} from './valley-places.mjs';
import * as T from './three.module.min.js';
import {bankDistance,beaverCreek,bounds,clamp,falls,ground,overlookReach,overlookTrail,poolDistance,pools,region,river,slope,spawn,springRun,springWetness,trail,vent,water} from './land.js';
import {habitatData} from './habitats.js';
import {buildWorld} from './playtest-world.js';
import {groundContact} from './shoreline.js';
import {createSelectedModels,hikerHeight} from './selected-models.js';
import {createPlaytestHikerMotion} from './playtest-hiker-motion.mjs';
import {addPlayerHemResponse} from './thigh-fit.mjs';
import {tailorPlayerTunic} from './garment-tailor.mjs';
import {createLocomotion,angleDelta,fieldTravel,hitchBeat,aimPace} from './playtest-locomotion.mjs';
import {mountWildlife} from './wildlife.js';
import {fishingScene} from './fishing-scene.js';
import {mountLineup} from './lineup.js';
import {chooseWolfPatrol,createWolf,createWolfInspection,wolfScale} from './wolf.js';

import {mountAlderCrossing} from './alder-crossing.js';
import {mountMountainCity,gateApron,gateFootFloor} from './mountain-city.js';
import {constrainEastGateCamera} from './mountain-city/walk-thresholds.mjs';
import {mountBlackglass,combineMountains} from './blackglass/adapter.mjs';
import {previewStart as westStart,lip as westLip,approach as westApproach} from './blackglass/layout.mjs';
import {captureWestDaylight} from './blackglass/dayview.mjs';
import {joinedRoute} from './joined-route.js';
import {createFreightJob} from './freight-job.mjs';
const debug=new URLSearchParams(location.search);
const trailhead=debug.get('trailhead');
const ledger=createAlderLedger({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});
const resumed=trailhead==='alder'?resumeDispatch(ledger.river().packet):null;
const entry=trailhead==='alder'?resumed??{x:-128.3,z:1784.72,yaw:Math.PI/2}:trailhead==='blackglass'?westStart:trailhead==='gate'?{x:455,z:1900,yaw:-Math.PI/2}:spawn;
const job=createFreightJob();
const jobGuidance={
  offer:'The Exchange needs both sacks from the west bank. Paid on delivery: 8 crowns.',
  waiting:'Waiting for the cart and cargo to load.',
  load:'Hitch at the shaft ends. Get both sacks to the Exchange on the east bank.',
  haul:'Cross the trestle and follow the road to the Exchange. Hold Space to brake before parking.',
  unload:'At the front counter, press T to transfer the remaining sack.',
  collect:'Both sacks are on the shelves. Collect your pay at the counter.',
  paid:'8 crowns earned · 1 standing with the Exchange.'
};
import {mountAlderRange} from './silver-bow.js';
import {createAlderLedger} from './alder-ledger.mjs';
import {mountEastCommon,inField} from './alder-hunt.mjs';
import {mountAlderTrade} from './alder-trade-ui.mjs';
import {mountMaraMarket} from './alder-market.mjs';
import {mountAlderRiverProps} from './alder-river-props.mjs';
import {eastGauge,westCache,resumeDispatch,waterline} from './alder-waterline.mjs';
let renderedBed=ground, valley=null;
const priorLens=new T.Vector3();
let hunt, trade, market, riverProps, tread=0, consignment=ledger.river().packet, riverReadingAt=-Infinity, riverReading=null;
let riverEpoch=ledger.read().dispatch.epoch;
import {createTowPose} from './tow-pose.mjs';

const $=id=>document.getElementById(id);
const canvas=$('world'), intro=$('intro'), start=$('start'), map=$('map');
if(trailhead==='blackglass'){
  intro.querySelector('h2').textContent='Blackglass Cut';
  const lead=intro.querySelector('h2 + p');if(lead)lead.textContent='Follow the cairns uphill to the lamp in the fissure. Press E at the mouth to enter. The old haulway descends to an unfinished heading. Hostiles lock on automatically; hold Q to guard or press F to toggle auto-strike.';
}
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(57,1,.25,10000);
const held=new Set();
const combat=createCombat(),combatUI=mountCombatHud();
let fight=null,impact=0,combatWeight=0,combatFrame=0;
const combatMark=new T.Vector3();
const player={x:entry.x,z:entry.z,y:ground(entry.x,entry.z),yaw:0};
let cameraYaw=entry.yaw,pitch=.16,playing=false,dragging=false,stride=0,pointerCaptured=false;
const locomotion=createLocomotion(player.yaw);
let hitchIntro=null,seenHitch=false;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const shotTarget=new T.Vector3(),shotPosition=new T.Vector3();
let lineup,wolf,wolfInspection,town,city,eastCity,hiker,bow,wolfView=false,savedHikerCamera,inspectDistance=4.2;
let faultbackPanel=null,escapePlayback=null,renderer;
const heading=new T.Vector3(),target=new T.Vector3(),desired=new T.Vector3(),camOffset=new T.Vector3();

function makeHiker(){
  const group=new T.Group();
  const torso=new T.Group();group.add(torso);
  const coat=new T.MeshLambertMaterial({color:'#b67042'}), pants=new T.MeshLambertMaterial({color:'#3d4547'});
  const skin=new T.MeshLambertMaterial({color:'#c6a17e'}), leather=new T.MeshLambertMaterial({color:'#323c35'}), canvasMat=new T.MeshLambertMaterial({color:'#777252'});
  const box=(w,h,d,mat,x,y,z,parent=torso)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  };
  const torsoShape=new T.Mesh(new T.CapsuleGeometry(.38,.48,4,10),coat);torsoShape.scale.set(1,1,.63);torsoShape.position.y=1.52;torso.add(torsoShape);
  const head=new T.Mesh(new T.SphereGeometry(.26,12,8),skin);head.scale.set(.91,1.08,.93);head.position.set(0,2.28,-.03);torso.add(head);
  const cap=new T.Mesh(new T.SphereGeometry(.27,12,8,0,Math.PI*2,0,Math.PI*.55),leather);cap.position.set(0,2.34,-.035);torso.add(cap);
  box(.31,.035,.23,leather,0,2.32,-.23);
  box(.6,.72,.34,canvasMat,0,1.58,.29);
  box(.59,.115,.35,leather,0,1.85,.32);
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const arm=new T.Group(),leg=new T.Group();arm.position.set(side*.43,1.76,0);leg.position.set(side*.195,1.08,0);
    torso.add(arm,leg);arms.push(arm);legs.push(leg);
    const sleeve=new T.Mesh(new T.CapsuleGeometry(.125,.48,3,7),coat);sleeve.position.y=-.31;arm.add(sleeve);
    box(.15,.18,.16,skin,0,-.65,0,arm);
    const trouser=new T.Mesh(new T.CapsuleGeometry(.145,.65,3,7),pants);trouser.position.y=-.43;leg.add(trouser);
    box(.28,.21,.41,leather,0,-.97,-.072,leg);
  }
  group.traverse(part=>{if(part.isMesh)part.castShadow=part.receiveShadow=true;});
  torso.scale.setScalar(hikerHeight/2.55);
  scene.add(group);
  return {group,torso,arms,legs};
}

const chart=$('chart'),chartContext=chart.getContext('2d');
const chartBase=document.createElement('canvas');chartBase.width=chart.width;chartBase.height=chart.height;
const chartScale=chart.height/(bounds.z*2);
function chartPoint(x,z){return [chart.width*.5+x*chartScale,chart.height*.5+z*chartScale];}
const wildlifeToggle=$('wildlifeToggle'),wildlifeKey=$('wildlifeKey');
const placesKey=$('placesKey'),placesToggle=$('placesToggle');
const names=$('placesList');
for(const [,name] of landmarks){const li=document.createElement('li');li.textContent=name;names.append(li);}
placesToggle.addEventListener('click',()=>{
  placesKey.hidden=!placesKey.hidden;placesToggle.setAttribute('aria-expanded',String(!placesKey.hidden));
  if(!placesKey.hidden){wildlifeKey.hidden=true;wildlifeToggle.setAttribute('aria-expanded','false');}
  drawMap();
});
const wildlifeSites=[
  ['wolf-overlook','Wolf Ridge','Wolf A ×1'],
  ['rapid-bank-top','Rapids and holding pool','Grizzly ×1 · Cutthroat A ×2 · Cutthroat B ×1'],
  ['saddle','Elk Crossing','Elk ×1'],
  ['deer-bench','Brushy ledges','Mule deer ×1'],
  ['moose-bank','Shallow backwater','Moose ×1'],
  ['wallow-bench','Wallow meadow','Bison ×1'],
  ['beaver-pond','Side-creek pond','Beaver ×1'],
  ['burrows','Burrow edge and approach','Rabbit ×1 · Coyote ×1']
].map(([id,label,animals])=>({site:habitatData.nodes.find(node=>node.id===id),label,animals}));
const keyList=$('wildlifeList');
for(const {label,animals} of wildlifeSites){
  const li=document.createElement('li'),name=document.createElement('strong');
  name.textContent=label;
  li.append(name,document.createElement('br'),animals);
  keyList.append(li);
}
wildlifeToggle.addEventListener('click',()=>{
  placesKey.hidden=true;placesToggle.setAttribute('aria-expanded','false');
  wildlifeKey.hidden=!wildlifeKey.hidden;
  wildlifeToggle.setAttribute('aria-expanded',String(!wildlifeKey.hidden));
  drawMap();
});

function makeMap(){
  const ctx=chartBase.getContext('2d');
  ctx.fillStyle='#c9c3a3';ctx.fillRect(0,0,chart.width,chart.height);
  for(let j=0;j<chart.height;j+=3)for(let i=0;i<chart.width;i+=3){
    const x=(i-chart.width*.5)/chartScale,z=(j-chart.height*.5)/chartScale,y=ground(x,z);
    const grade=clamp((y-52)/510);
    const shade=clamp((ground(x-15,z-17)-ground(x+15,z+17))*.5,-12,12);
    const contour=y%36<2.8?-.07:0;
    const rgb=[165-grade*27,165-grade*40,112+grade*20].map(v=>Math.round(v+shade+255*contour));
    ctx.fillStyle='rgb('+rgb.join(',')+')';ctx.fillRect(i,j,3,3);
  }
  function line(path,color,size,dashes=[],from=-bounds.z,to=bounds.z){
    ctx.strokeStyle=color;ctx.lineWidth=size;ctx.setLineDash(dashes);ctx.beginPath();
    for(let z=from;z<=to;z+=9){const pt=chartPoint(path(z),z);if(z===from)ctx.moveTo(...pt);else ctx.lineTo(...pt);}
    ctx.stroke();ctx.setLineDash([]);
  }
  line(river,'#517b7e',5);line(river,'#77a6a4',2.5);line(trail,'#735d40',1.35,[3,3]);
  line(overlookTrail,'#735d40',1.05,[2,3],overlookReach.end,overlookReach.start);
  ctx.strokeStyle='#955a39';ctx.lineWidth=1.4;ctx.setLineDash([3,3]);ctx.beginPath();
  joinedRoute.forEach(([x,z],i)=>{
    const point=chartPoint(x,z);if(i===0)ctx.moveTo(...point);else ctx.lineTo(...point);
  });
  ctx.stroke();ctx.setLineDash([]);
  for(const [x,z] of [[-38,1785],[460,1900]]){
    const [mx,my]=chartPoint(x,z);ctx.fillStyle='#955a39';ctx.beginPath();ctx.arc(mx,my,5,0,Math.PI*2);ctx.fill();
  }
  ctx.strokeStyle='#5b5151';ctx.lineWidth=1.2;ctx.setLineDash([2,3]);ctx.beginPath();westApproach.forEach(([x,z],i)=>{const q=chartPoint(x,z);if(i)ctx.lineTo(...q);else ctx.moveTo(...q);});ctx.stroke();ctx.setLineDash([]);
  const labels=[['Blackglass Cut',westLip.x-165,westLip.z-101],['Alder Crossing',-300,1765],['East Gate',475,1820],['Alder Flats',270,2020],['Longgrass Reach',-260,950],['Gravel Bend',-330,430],['The Narrows',320,-400],['Widowstep Falls',river(falls)-170,falls],['Widowstep Overlook',river(falls)+258,falls-115],['Sulphur Terrace',vent.x,vent.z]];
  ctx.font='italic 18px Georgia';ctx.lineWidth=3;ctx.strokeStyle='#cfcaad';ctx.fillStyle='#27372f';
  for(const [name,x,z] of labels){const pos=chartPoint(x,z);ctx.strokeText(name,pos[0]+8,pos[1]+4);ctx.fillText(name,pos[0]+8,pos[1]+4);}
  ctx.font='bold 14px system-ui';ctx.fillText('↑ N',31,39);
  const len=500*chartScale, bottom=chart.height-28;
  ctx.strokeStyle='#27372f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(30,bottom);ctx.lineTo(30+len,bottom);ctx.stroke();
  ctx.font='12px system-ui';ctx.fillText('500 m',30,bottom-6);
}
function drawMap(){
  const ctx=chartContext,[x,y]=city?.active?(city.isWest?chartPoint(westLip.x,westLip.z):chartPoint(460,1900)):chartPoint(player.x,player.z);
  ctx.drawImage(chartBase,0,0);
  if(!placesKey.hidden){
    ctx.save();ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    for(const [i,[,,px,pz]] of landmarks.entries()){const [x,z]=chartPoint(px,pz);
      ctx.fillStyle='#28463a';ctx.strokeStyle='#f5edce';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(x,z,8,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#fff9df';ctx.fillText(i+1,x,z+.5);}
    ctx.restore();
  }
  if(!wildlifeKey.hidden){
    ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    wildlifeSites.forEach(({site},i)=>{
      const [sx,sy]=chartPoint(site.x,site.z);
      const offsets=[[11,-25],[-9,-8],[11,7],[12,3],[-10,-4],[10,-4],[-14,5],[12,8]];
      const [dx,dy]=offsets[i], mx=sx+dx, my=sy+dy;
      ctx.strokeStyle='#363b2c';ctx.lineWidth=1;ctx.beginPath();
      ctx.moveTo(sx,sy);ctx.lineTo(mx,my);ctx.stroke();
      ctx.fillStyle='#faf0c7';ctx.beginPath();ctx.arc(mx,my,7,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#26372d';ctx.fillText(String(i+1),mx,my+.5);
    });
    ctx.textAlign='start';ctx.textBaseline='alphabetic';
  }
  ctx.save();ctx.translate(x,y);ctx.rotate(-cameraYaw);
  ctx.fillStyle='#923e27';ctx.strokeStyle='#fff2cf';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(6,5);ctx.lineTo(0,2);ctx.lineTo(-6,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}
function openMap(){
  if(!playing)return;
  cancelDistrictWait();
  if(market?.active())finishMarket(true);
  if(lineup?.active)closeLineup();
  wolfInspection?.cancel();
  if(wolfView)setWolfView(false);
  map.hidden=false;held.clear();document.exitPointerLock?.();drawMap();$('closeMap').focus();
}
function closeMap(){map.hidden=true;canvas.focus();}
function begin(){
  playing=true;intro.hidden=true;$('wolfTools').hidden=false;
  $('wolfInspect').disabled=false;updateLabels();
  if(resumed)showAction('Your signed load is still on the pack. '+(consignment?.stage===2?'The west pantry is just off the landing.':'Take it west across the trestle, or return it to Mara.'));
  else if(trailhead==='alder'&&!ledger.read().known)showAction('Cross the trestle and speak to Mara Vale at the Exchange. P opens your field notes and pack.');
  canvas.focus();capture();
}
function capture(){try{canvas.requestPointerLock?.()?.catch(()=>{});}catch{}}
function setWolfView(on){
  if(!playing||city?.active||town?.hitched?.()||!map.hidden||lineup?.active||wolf?.state!=='ready'||on===wolfView)return;
  if(market?.active())finishMarket(true);
  held.clear();
  wolfView=on;
  if(on){
    savedHikerCamera={yaw:cameraYaw,pitch};
    cameraYaw=wolf.inspectBearing();
    pitch=.31;
    inspectDistance=4.2;
    followWolf(0,true);
  }else{
    cameraYaw=savedHikerCamera.yaw;
    pitch=savedHikerCamera.pitch;
    follow(0,true);
  }
  $('wolfMotion').hidden=!wolfView;
  canvas.focus();
}
function toggleWolfMotion(){if(wolfView)wolf.setMode(wolf.nextMode);}
function closeLineup(){
  held.clear();dragging=false;lineup.close();follow(0,true);canvas.focus();
}
function openLineup(){
  if(market?.active())finishMarket(true);
  if(!playing||city?.active||town?.hitched?.()||!map.hidden||!lineup.near(player.x,player.z))return;
  wolfInspection?.cancel();
  if(wolfView)setWolfView(false);
  held.clear();dragging=false;document.exitPointerLock?.();lineup.open();
}
$('openLineup').addEventListener('click',openLineup);
$('closeLineup').addEventListener('click',closeLineup);
const actionButton=$('worldAction'),actionStatus=$('worldActionStatus'),walkThresholdHint=$('walkThresholdHint'),bowStatus=$('bowStatus');
function activeRange(){return playing&&map.hidden&&!trade?.active()&&!lineup?.active&&!wolfView&&!city?.active&&!town?.hitched?.()&&!actionBusy&&!market?.active()&&!consignment&&bow?.near(player.x,player.z);}
function huntPrompt(){
 if(city?.active||town?.hitched?.()||market?.active())return null;
 const dist=(p)=>Math.hypot(p.x-player.x,p.z-player.z);
 if(consignment&&dist(westCache)<1.8&&Math.abs(player.y-85.8)<.85)return {type:'delivery',label:'E · Set the supplies in the west pantry'};
 if(dist(eastGauge)<1.5&&Math.abs(player.y-85.8)<1.1)return {type:'resident',name:'Silas Brook',label:'E · Inspect Silas’s sill float'};
 const local=valley?.prompt(player);if(local)return {type:'landmark',label:local};
 const field=hunt?.prompt(player);
 if(field)return field;
 const name=town?.tradeResident(player);
 if(name==='Mara Vale'&&market?.positionForSale(player)==='ready')return {type:'resident',name,label:'E · Trade at Mara’s board'};
 return name?{type:'resident',name,label:'E · Talk to '+name}:null;
}
function pauseTrade(){
 held.clear();dragging=false;bow?.cancel();locomotion.reset(player.yaw);document.exitPointerLock?.();
}
function fieldNotes(){
 if(!city?.active&&playing&&map.hidden&&!hitchIntro&&!market?.active()&&!town?.hitched?.()&&!lineup?.active&&!wolfView)trade.open('Field notes');
}
function freightContext(){return !city?.active&&!city?.near(player.x,player.z)&&town?.freightHint?.(player);}
function freightAction(action){
  if(consignment&&!town?.hitched?.()&&action==='toggle'){showAction('Set the signed load in the west pantry first, or return it to Mara.');return;}
  const wasHitched=!!town?.hitched?.();
  const before={x:player.x,y:player.y,z:player.z,yaw:player.yaw};
  showAction(town?.freightAction?.(player,action));
  if(!wasHitched&&town?.hitched?.()){
    held.clear();const pose=town.tow?.(0,0,0,true,0);
    if(pose){
      const approachBearing=cameraYaw;
      locomotion.reset(pose.yaw);
      if(!seenHitch&&hiker?.selected&&hiker?.towPose&&!reducedMotion.matches){
        hitchIntro={before,approachBearing,towBearing:pose.yaw,elapsed:0,beat:hitchBeat(0)};
      }
      seenHitch=true;
    }
  }else if(wasHitched&&!town?.hitched?.()){
    locomotion.reset(player.yaw);hitchIntro=null;
  }
}
let actionBusy=false,passageCancelled=false,actionMessage='',actionUntil=0;
function stayInDistrict(){
  passageCancelled=true;held.clear();showAction('Passage canceled. You stayed where you were.');
}
function cancelDistrictWait(){if(!actionBusy||!city?.cancelPending())return false;stayInDistrict();return true;}
function showAction(message){if(!message)return;actionMessage=message;actionUntil=performance.now()+4200;}
function applyPassagePose(pose,carryInput=false){
  cameraYaw=pose.yaw;pitch=pose.pitch;
  if(!city.isWest){combat.reset();fight=null;combatWeight=impact=0;}
  if(!carryInput)held.clear();
  dragging=false;actionUntil=0;locomotion.reset(player.yaw);
  (city.active?city.interiorScene:scene).add(hiker.group);
  actionBusy=false;move(0,hiker);follow(0,true);canvas.focus();
}
async function walkBetweenDistricts(before,intent){
  if(!playing||hitchIntro||!map.hidden||trade?.active()||lineup?.active||wolfView||actionBusy||market?.active()||
    faultbackPanel?.visible||town?.hitched?.()||document.hidden||city?.isWest)return;
  const mark=eastCity.passage(before,player,intent);
  if(!mark)return;
  actionBusy=true;passageCancelled=false;
  try{
    const pose=mark==='east-in'?await eastCity.enter(player,cameraYaw,pitch,true):
      mark==='east-out'?eastCity.exit(player,cameraYaw,pitch,true):
      await eastCity.mineTransition(player,cameraYaw,pitch,true);
    if(passageCancelled)return;
    if(!pose){showAction('That passage could not open. Step back, then walk through again.');return;}
    if(mark.startsWith('ore-'))faultbackPanel?.close({abort:true});
    applyPassagePose(pose,true);
  }catch(error){
    console.warn('East Ridge passage',error);
    showAction('That passage could not open. Step back, then walk through again.');
  }finally{actionBusy=false;}
}
function finishMarket(interrupted){
 const settled=market?.cancel();
 if(interrupted)showAction(settled?.message||'You kept your parcel. Nothing was sold.');
 held.clear();locomotion.reset(player.yaw);
}
async function worldAction(alternate=false,fromButton=false){
  if(!playing||hitchIntro||!map.hidden||trade?.active()||lineup?.active||wolfView||actionBusy||market?.active()||faultbackPanel?.visible||escapePlayback||!city)return;
  const passage=!city.isWest&&eastCity?.passageHint(player);
  if(passage)return; // Read-only wayfinding, not a second entry mechanism.
  const field=!alternate&&!town?.hitched?.()&&huntPrompt();
  const freight=freightContext();
  if(field&&(!freight||!/^E\b/i.test(freight))){
    if(field.type==='landmark'){const answer=valley.act(player);if(answer)showAction(answer);}
    if(field.type==='resident')trade.open(field.name);
    if(field.type==='tracks')showAction(hunt.tracks());
    if(field.type==='dress')showAction(hunt.dress(player,field.id,field.life).message);
    if(field.type==='delivery'){
      const units=consignment?.units,r=ledger.deliver(player);
      if(r.ok&&units&&!reducedMotion.matches)riverProps?.beginUnload(units);
      showAction(r.message);consignment=ledger.river().packet;riverReadingAt=-Infinity;
    }
    return;
  }
  if(freight){freightAction(alternate?'return':fromButton&&/^T\b/i.test(freight)?'deliver':'toggle');return;}
  actionBusy=true;passageCancelled=false;
  try{
    const wasInside=city.active;
    let pose;
    if(wasInside){
      if(!alternate&&city.isWest&&city.canExit(player))pose=city.exit(player,cameraYaw,pitch);
      else {
        if(!alternate&&!city.isWest&&eastCity.treasuryVisit(player)){
          held.clear();dragging=false;locomotion.reset(player.yaw);

          escapePlayback=localEscape({record:eastCity.treasuryRecord(),renderer,canvas,
            onClose:(aftermath)=>{if(aftermath)eastCity.finishWitness();escapePlayback=null;held.clear();dragging=false;locomotion.reset(player.yaw);}});
          return;
        }
        const owner=!alternate&&!city.isWest&&eastCity.faultbackOffer(player);
        if(owner){
          if(!faultbackPanel){
            const {makeOwnerTreasuryPanel}=await import('./mountain-city/mines/owner-treasury-panel.mjs');
            faultbackPanel??=makeOwnerTreasuryPanel({onClose:()=>canvas.focus()});
          }
          if(eastCity.faultbackOffer(player)===owner){
            held.clear();dragging=false;faultbackPanel.open(owner,()=>player);
          }
        }else showAction(city.interact(player,alternate));
      }
    }else if(city.near(player.x,player.z)&&!eastCity.near(player.x,player.z)){
      held.clear();showAction(city.opening(player.x,player.z));
      pose=await city.enter(player,cameraYaw,pitch);
      if(passageCancelled)return;
      if(!pose)showAction('The passage could not load. The valley is still playable.');
    }
    if(pose){
      applyPassagePose(pose);
      if(!wasInside&&city.isWest)showAction('Follow the haulway to the Tally Shelf. Q guards; F toggles auto-strike in combat.');
    }
  }catch(error){
    console.warn('Mountain City transition',error);showAction('The passage is unavailable. Try again from the gate.');
  }finally{actionBusy=false;}
}
actionButton.addEventListener('click',()=>worldAction(false,true));
$('alderBag').addEventListener('click',fieldNotes);
canvas.tabIndex=0;
start.addEventListener('click',begin);
$('openMap').addEventListener('click',openMap);
$('closeMap').addEventListener('click',closeMap);
$('wolfInspect').addEventListener('click',()=>wolfInspection?.toggle(wolfView));
$('wolfMotion').addEventListener('click',toggleWolfMotion);
window.addEventListener('keydown',e=>{
  if(escapePlayback){if(e.code==='Escape'){e.preventDefault();escapePlayback.close();}return;}
  if(!playing||trade?.active())return;
  if(e.code==='Escape'&&!e.repeat&&cancelDistrictWait()){e.preventDefault();return;}
  if(faultbackPanel?.visible){
    if(e.code==='Escape'){e.preventDefault();faultbackPanel.close({abort:true});}
    return;
  }
  if(market?.active()&&!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
    if(e.code==='Escape'){finishMarket(true);e.preventDefault();}
    else if(e.code==='KeyM'){openMap();e.preventDefault();}
    return;
  }
  if(e.code==='KeyP'&&!e.repeat){e.preventDefault();fieldNotes();return;}
  if(hitchIntro){
    if(e.code==='Escape'){hitchIntro=null;held.clear();e.preventDefault();return;}
    if(e.code==='KeyM'||e.code==='KeyE'||e.code==='KeyJ'){e.preventDefault();return;}
  }
  if(e.code==='KeyM'&&!e.repeat){e.preventDefault();map.hidden?openMap():closeMap();return;}
  if(e.code==='Escape'&&!map.hidden){e.preventDefault();closeMap();return;}
  if(!map.hidden)return;
  if(city?.isWest&&['KeyF','KeyQ'].includes(e.code)){ e.preventDefault();if(e.code==='KeyQ')held.add('KeyQ');else if(!e.repeat&&fight?.target)combat.toggle();return;}
  if(e.code==='Escape'&&activeRange()&&bow.aim()){
    e.preventDefault();held.clear();bow.cancel();return;
  }
  if(town?.hitched?.()&&e.code==='Space'){e.preventDefault();held.add('Space');return;}
  if(activeRange()&&bow.ready()&&['KeyB','Space','KeyC'].includes(e.code)){
    e.preventDefault();
    if(!e.repeat){if(e.code==='KeyB')bow.equip();if(e.code==='Space')bow.press();if(e.code==='KeyC')bow.cancel();}
    return;
  }
  if(lineup?.active){
    if(e.code==='Escape'){e.preventDefault();closeLineup();}
    else lineup.key(e);
    return;
  }
  if((e.code==='KeyE'||e.code==='KeyR')&&!e.repeat){
    if(city?.active||(!city?.active&&e.code==='KeyE'&&city?.near(player.x,player.z))||freightContext()||(e.code==='KeyE'&&huntPrompt())){e.preventDefault();void worldAction(e.code==='KeyR');return;}
  }
  if(e.code==='KeyJ'&&!e.repeat){e.preventDefault();triggerJob();return;}
  if(e.code==='KeyT'&&!e.repeat&&!wolfView&&freightContext()){e.preventDefault();freightAction('deliver');return;}
  if(!city?.active&&e.code==='KeyL'&&!e.repeat&&lineup?.near(player.x,player.z)){e.preventDefault();openLineup();return;}
  if(e.code==='KeyV'&&!e.repeat){e.preventDefault();wolfInspection?.toggle(wolfView);return;}
  if(e.code==='Escape'&&!e.repeat&&(wolfView||wolfInspection?.pending)){
    e.preventDefault();if(wolfView)setWolfView(false);else wolfInspection.cancel();return;
  }
  if(e.code==='KeyG'&&wolfView&&!e.repeat){e.preventDefault();toggleWolfMotion();return;}
  if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();held.add(e.code);}
});
window.addEventListener('keyup',e=>{held.delete(e.code);if(e.code==='Space'&&activeRange())bow.release();});
document.addEventListener('pointerlockchange',()=>{
  const locked=document.pointerLockElement===canvas;
  // Some browsers consume Escape before a keydown reaches the page.
  if(pointerCaptured&&!locked){cancelDistrictWait();if(bow?.aim()){held.clear();bow.cancel();}}
  pointerCaptured=locked;
});
window.addEventListener('blur',()=>{cancelDistrictWait();if(market?.active())finishMarket(true);held.clear();locomotion.reset(player.yaw);hitchIntro=null;bow?.cancel();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelDistrictWait();if(market?.active())finishMarket(true);bow?.cancel();}});
canvas.addEventListener('pointerdown',e=>{if(!escapePlayback&&playing&&map.hidden&&!trade?.active()&&!lineup?.active&&!faultbackPanel?.visible){if(e.pointerType==='mouse')capture();dragging=true;canvas.setPointerCapture(e.pointerId);}});
canvas.addEventListener('lostpointercapture',()=>dragging=false);
window.addEventListener('pointerup',()=>dragging=false);
window.addEventListener('mousemove',e=>{
  if(!playing||hitchIntro||!map.hidden||trade?.active()||lineup?.active||(document.pointerLockElement!==canvas&&!dragging))return;
  cameraYaw-=e.movementX*.0025;pitch=clamp(pitch+e.movementY*.0021,-.34,.62);
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
  if(!wolfView)return;
  e.preventDefault();
  inspectDistance=clamp(inspectDistance+e.deltaY*.004,1.9,6.8);
},{passive:false});

function waterSurface(x,z){
  if(bankDistance(x,z)<8||beaverCreek(x,z)>.05)return water(z);
  for(const p of pools)if(poolDistance(p,x,z)<1.13)return p.level;
  if(springWetness(x,z)>.5)return springRun(x).level;
  return -Infinity;
}
function outdoorFloor(x,z){const h=nativeOutdoorFloor(x,z);return valley?.floor(x,z,h)??h;}
function nativeOutdoorFloor(x,z){const original=ground(x,z), deck=town?.floor(x,z);return Number.isFinite(deck)?Math.max(deck,original):city?.outdoorFloor?.(x,z,original)??original;}
function footFloor(x,z){const h=nativeFootFloor(x,z);return valley?.floor(x,z,h,true)??h;}
footFloor.slateSoleWeight=(x,z)=>valley?.sole(x,z)??0;
function nativeFootFloor(x,z){
  // Body/collisions remain on their authored gameplay floor. Only the
  // visible boots use the actual triangle surface under the animation.
  const bed=renderedBed(x,z),deck=town?.floor(x,z);
  return Number.isFinite(deck)?Math.max(deck,bed):gateApron(x,z)?gateFootFloor(x,z,bed):city?.outdoorFloor?.(x,z,bed)??bed;
}
function crossing(x,z){return !city?.active&&outdoorFloor(x,z)<waterSurface(x,z)-.4;}
function walkable(x,z){
  if(city?.active)return city.walkable(x,z,player);
  if(valley?.current){
    const h=outdoorFloor(x,z);
    if(valley.blocked(x,z,h))return false;
    const here=outdoorFloor(player.x,player.z),rise=Math.abs(h-here);
    if(valley.supported(x,z)||valley.supported(player.x,player.z))return rise<.52;
    if(rise>=.70)return false;
    if(valley.current.id==='willow'&&rise>Math.max(.064,1.08*Math.hypot(x-player.x,z-player.z)))return false;
  }
  if(town?.blocked(x,z,player.y)||riverProps?.blocked(x,z,player.y)||city?.outdoorBlocked?.(x,z,player.x,player.z))return false;
  if(Number.isFinite(town?.floor(x,z)))return Math.abs(outdoorFloor(x,z)-outdoorFloor(player.x,player.z))<.7;
  if(Math.abs(x)>bounds.x||Math.abs(z)>bounds.z)return false;
  if(slope(x,z,2)>1.22)return false;
  if(crossing(x,z)&&Math.abs(z-falls)<60)return false;
  return true;
}
function regroup(){
 if(!city?.isWest||!fight?.down)return;
 combat.reset();fight=null;combatWeight=impact=0;city.combatState(null);
 Object.assign(player,{x:2.15,z:0,yaw:Math.PI/2});city.move(player,0,0);
 applyPassagePose({yaw:Math.PI/2,pitch:.16});showAction('You regrouped at the entrance.');
}
combatUI.reset.addEventListener('click',regroup);
function move(dt,hiker){
  if(trade?.active()){tread=0;player.carryMotion=null;return;}
  const forward=Number(held.has('KeyW'))-Number(held.has('KeyS'));
  const strafe=Number(held.has('KeyD'))-Number(held.has('KeyA'));
  cameraYaw+=(Number(held.has('ArrowLeft'))-Number(held.has('ArrowRight')))*1.5*dt;
  pitch=clamp(pitch+(Number(held.has('ArrowDown'))-Number(held.has('ArrowUp')))*dt,-.34,.62);
  if(wolfView||fight?.down||(actionBusy&&!city?.loading)||market?.active()||faultbackPanel?.visible)return;
  const coupled=!city?.active&&!!town?.hitched?.();
  const heavy=consignment?.units===2;
  const running=!heavy&&!coupled&&(held.has('ShiftLeft')||held.has('ShiftRight')), wet=!coupled&&crossing(player.x,player.z);
  const pace=heavy?fieldTravel.cargo:wet?fieldTravel.wade:running?(town?.near(player.x,player.z)?fieldTravel.run:fieldTravel.openRun):fieldTravel.walk;
  const px=player.x,pz=player.z,py=player.y;
  if(hitchIntro){
    hitchIntro.elapsed+=dt;
    if(hitchIntro.elapsed>=.92||!map.hidden||document.hidden){hitchIntro=null;}
    else{
      hitchIntro.beat=hitchBeat(hitchIntro.elapsed/.92);
      const t=hitchIntro.elapsed/.92,smooth=t*t*(3-2*t);
      cameraYaw=hitchIntro.approachBearing+angleDelta(hitchIntro.approachBearing,hitchIntro.towBearing)*smooth;
    }
  }
  let moving=false,gaitIntent=null,focused=false;
  const towing=coupled?town.tow?.(dt,hitchIntro?0:forward,hitchIntro?0:-strafe,!!hitchIntro||held.has('Space')||!map.hidden||!playing||document.hidden,hitchIntro?.beat.grip??1):null;
  if(towing){
    Object.assign(player,{x:towing.x,y:towing.y,z:towing.z,yaw:towing.yaw});moving=towing.moving;
  }else if(!coupled){
    const sin=Math.sin(cameraYaw),cos=Math.cos(cameraYaw);
    const input=playing&&map.hidden&&!document.hidden;
    heading.set(input?-sin*forward+cos*strafe:0,0,input?-cos*forward-sin*strafe:0).normalize();
    focused=input&&!!(activeRange()&&bow.aim());
    const authored=focused?aimPace(forward,strafe):(city?.active?city.pace(player,heading.x,heading.z)*(running?1.22:1):pace);
    if(!input)locomotion.reset(player.yaw);
    const paced=city?.active?authored:valley?.pace(player,heading,authored)??authored;
    const flow=locomotion.step(dt,heading.x,heading.z,paced,player.yaw,focused?cameraYaw:city?.isWest&&fight?.target?.hp&&(fight.clock.phase==='charge'||impact>0||fight.guard)?Math.atan2(player.x-fight.target.x,player.z-fight.target.z):undefined);
    player.yaw=flow.yaw;
    gaitIntent={x:flow.intentX,z:flow.intentZ};
    if(city?.active) moving=city.move(player,flow.dx,flow.dz);
    else if(Math.hypot(flow.dx,flow.dz)>1e-6){
      const localMove=valley?.current?.site.move?.(player,flow.dx,flow.dz);
      if(localMove){player.x=localMove.x;player.z=localMove.z;moving=localMove.moved;if(!moving)locomotion.cancelTravel();}
      else {
      const x=player.x+flow.dx,z=player.z+flow.dz;
      if(walkable(x,z)){player.x=x;player.z=z;moving=true;}
      else if(Math.abs(flow.dx)>1e-6&&walkable(x,player.z)){player.x=x;moving=true;}
      else if(Math.abs(flow.dz)>1e-6&&walkable(player.x,z)){player.z=z;moving=true;}
      else locomotion.cancelTravel();
      }
    }
  }
  const floor=city?.active?city.floor(player.x,player.z,player):outdoorFloor(player.x,player.z);
  const surface=wet?Math.max(waterSurface(player.x,player.z)-.83,floor):floor;
  if(city?.active||gateApron(player.x,player.z)||(valley?.current&&Math.abs(floor-nativeOutdoorFloor(player.x,player.z))>.00001))player.y=surface;else if(!towing)player.y+=(surface-player.y)*(1-Math.exp(-dt*18));
  tread=dt?Math.hypot(player.x-px,player.z-pz)/dt:0;
  const motion=moving?(running&&!wet?1:.64):0;
  stride+=dt*(running&&!wet?13:9);
  const blend=1-Math.exp(-dt*12);
  const swing=Math.sin(stride)*motion;
  hiker.group.position.set(player.x,player.y+.068+Math.abs(swing)*.15,player.z);
  hiker.group.rotation.y=player.yaw;
  if(hiker.selected){
    hiker.towPose?.restore();
    hiker.group.position.y=player.y+.02;
    const mps=dt>0&&!hitchIntro?Math.hypot(player.x-px,player.z-pz)/dt:0;
    const grips=towing&&town.towGrips?.(),hold=hitchIntro?.beat.grip??1;
    const towDrop=grips&&hiker.towPose?hiker.towPose.stance(...grips)*hold:0;
    player.carryMotion=hiker.selected({dt,speed:mps,mode:towing?'tow':focused?'aim':running&&!wet?'run':'walk',towDrop,towWeight:grips?hold:0,
      floor:city?.active?(x,z)=>city.floor(x,z,player):footFloor,
      velocity:dt>0?{x:(player.x-px)/dt,z:(player.z-pz)/dt}:null,gaitIntent});
    if(hitchIntro){
      const {before,beat}=hitchIntro;
      hiker.group.position.lerpVectors(shotPosition.set(before.x,before.y+.02,before.z),hiker.group.position.clone(),beat.body);
      hiker.group.rotation.y=before.yaw+angleDelta(before.yaw,player.yaw)*beat.body;
    }
    if(grips&&hiker.towPose)hiker.towPose.apply(...grips,hold);
    const stance=!!(city?.isWest&&!fight?.down&&fight?.target?.hp&&(fight.auto||fight.guard));
    combatWeight+=(Number(stance||impact>0)-combatWeight)*(1-Math.exp(-dt*15));
    hiker.combatPose?.({guard:fight?.guard,wind:fight?.clock.value??0,impact:Math.min(1,impact*2.8),weight:combatWeight});
  }
  hiker.torso.rotation.x+=(motion*.14-hiker.torso.rotation.x)*blend;
  hiker.legs.forEach((leg,i)=>leg.rotation.x+=(swing*(i===0?.86:-.86)-leg.rotation.x)*blend);
  hiker.arms.forEach((arm,i)=>arm.rotation.x+=(swing*(i===0?-.51:.51)-arm.rotation.x)*blend);
  if(hiker.selected&&!coupled&&!hitchIntro&&!city?.active)valley?.current?.site.soles?.(hiker.group,player.y+.02,dt,running);
  if(moving&&!towing&&(forward||strafe))void walkBetweenDistricts({x:px,y:py,z:pz},heading);
}
function follow(dt,immediate=false){
  const fieldShot=!!(activeRange()&&bow?.aim());
  const gateObstruction=(x,z,y)=>town?.blocked(x,z,y)||riverProps?.blocked(x,z,y);
  const gateClearance=(x,z)=>Math.max(footFloor(x,z),waterSurface(x,z));
  const opponent=city?.isWest&&fight?.target?.hp&&!fight.down?fight.target:null;
  const distanceToFoe=opponent?Math.hypot(opponent.x-player.x,opponent.z-player.z):Infinity;
  const wantsFrame=opponent&&distanceToFoe<4.5&&Math.abs(angleDelta(cameraYaw,Math.atan2(player.x-opponent.x,player.z-opponent.z)))<1.15;
  combatFrame+=(Number(!!wantsFrame)-combatFrame)*(immediate?1:1-Math.exp(-dt*5));
  const distance=city?.active?2.35+.22*combatFrame:fieldShot?3.25:5.2;
  target.set(player.x,player.y+hikerHeight*.65,player.z);
  if(hitchIntro){
    const {before,beat}=hitchIntro;
    target.lerpVectors(shotPosition.set(before.x,before.y+hikerHeight*.65,before.z),target,beat.body);
  }
  camOffset.set(Math.sin(cameraYaw)*Math.cos(pitch)*distance,hikerHeight*(fieldShot?.3:.56)+Math.sin(pitch)*distance,Math.cos(cameraYaw)*Math.cos(pitch)*distance);
  if(combatFrame>.002)camOffset.addScaledVector(heading.set(Math.cos(cameraYaw),0,-Math.sin(cameraYaw)),.96*combatFrame);
  if(fieldShot)camOffset.addScaledVector(heading.set(Math.cos(cameraYaw),0,-Math.sin(cameraYaw)),.48);
  desired.copy(target).add(camOffset);
  let gateFrame=false,insideDoor=0;
  if(city?.active){
    insideDoor=city.isWest?0:eastCity?.doorCamera(player)??0;
    const clear=city.cameraFraction(target,camOffset,player);
    camOffset.multiplyScalar(clear);
    if(insideDoor&&camOffset.lengthSq()<1.30*1.30){
      const f=1-clamp((camOffset.length()-.72)/.58,0,1);
      camOffset.x*=1-f;camOffset.y=camOffset.y*(1-f)+.47*f;camOffset.z=camOffset.z*(1-f)+insideDoor*1.83*f;
      camOffset.multiplyScalar(city.cameraFraction(target,camOffset,player));
    }
    desired.copy(target).add(camOffset);
  }else if((gateFrame=constrainEastGateCamera(target,camOffset,gateClearance,gateObstruction)))desired.copy(target).add(camOffset);
  else for(let f=.2;f<=1.01;f+=.16){
    const x=target.x+camOffset.x*f,z=target.z+camOffset.z*f;
    const height=Math.max(outdoorFloor(x,z),waterSurface(x,z))+.65;
    const y=target.y+camOffset.y*f;
    if(y<height||town?.blocked(x,z,y)||riverProps?.blocked(x,z,y)){camOffset.multiplyScalar(Math.max(.21,f-.14));desired.copy(target).add(camOffset);break;}
  }
  if(hitchIntro){
    const strength=hitchIntro.beat.camera;
    const y=player.yaw;
    shotPosition.set(player.x+Math.cos(y)*2.35+Math.sin(y)*1.05,player.y+1.64,player.z-Math.sin(y)*2.35+Math.cos(y)*1.05);
    const groundHeight=outdoorFloor(shotPosition.x,shotPosition.z);
    shotPosition.y=Math.max(shotPosition.y,groundHeight+.62);
    if(!town?.blocked(shotPosition.x,shotPosition.z,shotPosition.y))desired.lerp(shotPosition,strength);
  }
  const place=!city?.active&&valley?.current?.site;
  priorLens.copy(camera.position);
  if(place)place.clip?.(target,desired,camera,false,dt,immediate,desired,cameraYaw);
  const blend=immediate?1:1-Math.exp(-dt*10);

  camera.position.lerp(desired,blend);
  if(gateFrame){
    // Check the smoothed boom as well. Interpolating two good lens positions
    // around a solid cheek can still sweep the near plane through the stone.
    camOffset.copy(camera.position).sub(target);
    constrainEastGateCamera(target,camOffset,gateClearance,gateObstruction,false);
    if(camOffset.lengthSq()<1.54*1.54)camera.position.copy(desired);
    else camera.position.copy(target).add(camOffset);
  }else if(insideDoor){
    camOffset.copy(camera.position).sub(target);
    const f=city.cameraFraction(target,camOffset,player);
    if(f<1)camera.position.copy(desired);
  }else if(!city?.active)camera.position.y=Math.max(camera.position.y,outdoorFloor(camera.position.x,camera.position.z)+.55);
  if(place)place.clip?.(target,camera.position,camera,true,dt,immediate,desired,cameraYaw);
  const cameraHeight=camera.position.y-target.y;
  const cameraDepth=Math.hypot(camera.position.x-target.x,camera.position.z-target.z);
  const nearDoor=(gateFrame||insideDoor)?Math.max(clamp((3.91-cameraDepth)/2.22,0,1),
    clamp((Math.abs(angleDelta(cameraYaw,Math.atan2(camOffset.x,camOffset.z)))-.22)/.95,0,1)):0;
  const forwardLook=Math.min(5.4,cameraDepth*.94)*(1-nearDoor*.94);
  shotTarget.set(target.x-Math.sin(cameraYaw)*forwardLook,target.y+Math.min(1.05,cameraHeight*.48),target.z-Math.cos(cameraYaw)*forwardLook);
  if(wantsFrame){shotPosition.set(opponent.x,opponent.y+opponent.height*.69,opponent.z);shotTarget.lerp(shotPosition,.37*combatFrame);}
  if(nearDoor)shotTarget.y+=(player.y+hikerHeight*.53-shotTarget.y)*nearDoor;
  if(fieldShot){
    shotTarget.copy(camera.position).addScaledVector(heading.set(-Math.sin(cameraYaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(cameraYaw)*Math.cos(pitch)),18);
  }
  if(hitchIntro)shotTarget.lerp(target.set(player.x,player.y+.9,player.z),hitchIntro.beat.camera);
  place?.frame?.(target,desired,camera,shotTarget,dt,player,cameraYaw,pitch,immediate?null:priorLens);
  camera.lookAt(shotTarget);
  place?.lens?.(camera,target,shotTarget);
}
const jobPanel=$('freightJob'),jobText=$('freightCopy'),jobAction=$('freightJobAction');
let lastJobStage='';
function triggerJob(){
  if(!playing||hitchIntro||city?.active||wolfView||lineup?.active||market?.active()||!map.hidden||!town?.near(player.x,player.z))return;
  const physical=town.freightSnapshot(player),state=job.read(physical);
  if(state.stage==='offer')job.accept();
  else if(state.stage==='collect'){
    const payment=job.collect(physical);
    if(payment)showAction(ledger.freightPay(payment).ok?'Mara Vale paid 8 crowns into your purse.':'Grain accounted for. Your original freight pay is already in your purse.');
  }
  canvas.focus();
}
jobAction.addEventListener('click',triggerJob);
function updateJob(){
  jobPanel.hidden=!playing||trade?.active()||!!city?.active||wolfView||!!lineup?.active||market?.active()||!map.hidden||!town?.near(player.x,player.z);
  if(jobPanel.hidden)return;
  const physical=town.freightSnapshot(player),{stage,stock}=job.read(physical);
  const result=stage==='offer'||stage==='paid'||stage==='waiting'?jobGuidance[stage]:stock+'/2 sacks on the shelves. '+jobGuidance[stage];
  if(jobText.textContent!==result)jobText.textContent=result;
  jobAction.hidden=stage!=='offer'&&!(stage==='collect'&&physical?.canTransfer);
  if(stage!==lastJobStage){jobAction.textContent=stage==='offer'?'J · Take the job':'J · Collect pay';lastJobStage=stage;}
}
function updateLabels(){
  updateJob();
  $('region').textContent=city?.active?(city.label?.(player)||'Mountain City'):valley?.current&&Math.hypot(player.x-valley.current.x,player.z-valley.current.z)<21?valley.current.name:inField(player.x,player.z)?'East Common':Math.hypot(player.x+53,player.z-1785)<83?'Alder Crossing':region(player.x,player.z);
  const door=!city?.isWest&&eastCity?.passageHint(player);
  const freight=freightContext(),prompt=door?null:city?.hint(player)||(freight&&/^E\b/i.test(freight)?freight:huntPrompt()?.label||freight);
  trade?.showPouch(playing&&map.hidden&&!trade.active()&&!lineup?.active&&!wolfView&&!city?.active&&!town?.hitched?.());
  $('alderReticle').hidden=!(activeRange()&&bow?.aim());
  const hide=!playing||trade?.active()||market?.active()||!!hitchIntro||!map.hidden||lineup?.active||wolfView||faultbackPanel?.visible;
  actionButton.hidden=hide||!prompt;
  walkThresholdHint.hidden=hide||!door;
  if(door&&walkThresholdHint.textContent!==door.label)walkThresholdHint.textContent=door.label;
  if(prompt&&actionButton.textContent!==prompt)actionButton.textContent=prompt;
  actionStatus.hidden=!playing||trade?.active()||!map.hidden||performance.now()>actionUntil;
  if(!actionStatus.hidden&&!trade?.active()&&actionStatus.textContent!==actionMessage)actionStatus.textContent=actionMessage;
  $('wolfTools').hidden=!playing||!!city?.active;
  bowStatus.hidden=!activeRange()||!bow.ready();
  if(!bowStatus.hidden){const label=bow.status();if(bowStatus.textContent!==label)bowStatus.textContent=label;}
  const dirs=['N','NW','W','SW','S','SE','E','NE'];
  $('bearing').textContent=dirs[(Math.round(cameraYaw/(Math.PI/4))%8+8)%8];
  if(playing&&wolf){
    const button=$('wolfInspect');
    const distance=Math.round(Math.hypot(player.x-wolf.group.position.x,player.z-wolf.group.position.z));
    const label=wolfInspection.label(wolfView,distance);
    if(button.textContent!==label)button.textContent=label;
    const title=mode=>mode[0].toUpperCase()+mode.slice(1);
    const motion=title(wolf.mode)+' · G: '+title(wolf.nextMode);
    if($('wolfMotion').textContent!==motion)$('wolfMotion').textContent=motion;
  }
}

function followWolf(dt,immediate=false){
  const p=wolf.group.position;
  target.set(p.x,p.y+.53*wolfScale,p.z);
  const horizontal=Math.cos(pitch)*inspectDistance;
  desired.set(p.x+Math.sin(cameraYaw)*horizontal,p.y+.83*wolfScale+Math.sin(pitch)*inspectDistance,p.z+Math.cos(cameraYaw)*horizontal);
  desired.y=Math.max(desired.y,ground(desired.x,desired.z)+.45);
  const response=wolf.mode==='run'?20:10;
  camera.position.lerp(desired,immediate?1:1-Math.exp(-dt*response));
  camera.lookAt(target);
}

try{
  try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
  catch(error){error.silverRunGraphics=true;throw error;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const resize=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
  window.addEventListener('resize',resize);resize();
  const world=buildWorld(scene);renderedBed=groundContact(scene);
  valley=streamValley({T,scene,avatar:()=>hiker?.landmarkModel,footFloor:renderedBed,water,waterSurface,ground,shade:world.shade,settledRun:fieldTravel.run});
  window.addEventListener('pagehide',()=>valley.persist());
  hiker=makeHiker();town=mountAlderCrossing(scene,world.shade,{trees:world.trees,rocks:world.rocks});eastCity=mountMountainCity(scene,{deepworks:true});
  city=combineMountains(eastCity,mountBlackglass(scene,()=>captureWestDaylight(renderer,scene)));
  const models=createSelectedModels(world.shade);
  const floor=(x,z)=>Math.max(outdoorFloor(x,z),waterSurface(x,z));
  hunt=mountEastCommon(scene,models,ledger,floor,{notify:msg=>{if(!trade?.active())showAction(msg);}});
  let cups;
  function counterSound(beat){
    if(!cups)return;
    try{
      const now=cups.currentTime,notes=beat==='receipt'?[[330,0,.052,.14],[492,.10,.048,.18]]:
        beat==='wood'?[[102,0,.052,.10],[157,.038,.032,.065]]:[[96,0,.025,.23],[139,.055,.013,.17]];
      for(const [hz,wait,level,span] of notes){
        const at=now+wait,o=cups.createOscillator(),gain=cups.createGain();
        o.type=beat==='slide'?'sawtooth':'triangle';o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(hz*.82,at+span);
        gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(level,at+.012);
        gain.gain.exponentialRampToValueAtTime(.0001,at+span);
        o.connect(gain);gain.connect(cups.destination);o.start(at);o.stop(at+span+.02);
      }
    }catch{}
  }
  market=mountMaraMarket({stall:()=>town.marketStation(),shade:world.shade,sound:counterSound});
  trade=mountAlderTrade({ledger,canvas,pause:pauseTrade,announce:showAction,marketSale:settle=>{
    const r=market.begin(player,settle,{reduced:reducedMotion.matches});
    if(r==='started'){
      try{if(window.AudioContext){cups??=new AudioContext();void cups.resume().catch(()=>{});}}catch{}
      held.clear();dragging=false;locomotion.reset(player.yaw);
      showAction('Offering the parcel to Mara. Esc keeps it in your pack until she accepts it.');
    }
    return r;
  }});
  riverProps=mountAlderRiverProps(scene,hiker.group,outdoorFloor);
  $('alderBook').addEventListener('close',()=>{consignment=ledger.river().packet;riverReadingAt=-Infinity;});
  const ray=new T.Ray(),aimPos=new T.Vector3(),aimDirection=new T.Vector3(),aimBox=new T.Box3(),bestAim=new T.Vector3(),aimEnd=new T.Vector3();
  function fieldAim(rangeTargets=[]){
    camera.getWorldDirection(aimDirection);
    ray.set(camera.position,aimDirection);
    let depth=34;
    for(let d=3;d<=34;d+=.22){
      ray.at(d,aimPos);if(aimPos.y<=floor(aimPos.x,aimPos.z)){depth=d;break;}
    }
    for(const target of [...hunt.boxes(),...rangeTargets]){
      aimBox.min.fromArray(target.min);aimBox.max.fromArray(target.max);
      if(ray.intersectBox(aimBox,aimPos)&&aimPos.distanceTo(ray.origin)<depth){
        const surface=target.contact(ray.origin.toArray(),ray.at(depth,aimEnd).toArray(),true);
        if(surface&&surface.distance<depth)depth=surface.distance;
      }
    }
    return ray.at(depth+.055,bestAim);
  }
  let arrowUpgrade=ledger.read().string;
  bow=mountAlderRange(scene,floor,{near:inField,boxes:()=>hunt.boxes(),hit:(tag,contact,mesh)=>hunt.hit(tag,contact,mesh),point:fieldAim,fast:()=>arrowUpgrade});
  const upgrade=()=>{arrowUpgrade=ledger.read().string;};
  window.addEventListener('storage',upgrade);
  $('alderBook').addEventListener('close',upgrade);
  hiker.group.name='Playable hiker';
  models.instantiate('player').then(model=>{
    if(!model)return;
    hiker.selected=createPlaytestHikerMotion(model);
    hiker.combatPose=playerCombatPose(T,model);
    hiker.group.add(model.root);hiker.landmarkModel=model.root;
    tailorPlayerTunic(model.object);
    hiker.garment=addPlayerHemResponse(model.object);
    bow.bind(model,hiker.group);
    market.bind(model,hiker.group);
    try{hiker.towPose=createTowPose(model);}catch(error){console.warn('Original tow sockets unavailable',error);}
    hiker.torso.visible=false;
  }).catch(error=>console.warn('Player visual stayed on fallback',error));

  const wildlife=mountWildlife(scene,world.ecosystem,models);
  const encounter=fishingScene(scene,models,{study:false,seed:72});
  const wolfPatrol=chooseWolfPatrol(world.trees,world.rocks);
  wolf=createWolf(scene,world.shade,wolfPatrol);
  wolfInspection=createWolfInspection(wolf,()=>playing&&map.hidden&&!lineup?.active&&!city?.active&&!town?.hitched?.()&&!trade?.active()&&!market?.active(),setWolfView);
  lineup=mountLineup(scene,models,wolf,canvas,camera);
  world.ecosystem.add({id:'wolf-a',species:'wolf',node:'wolf-overlook'});
  world.ecosystem.track('wolf-a',wolf.group.position);
  let patrolTime=0;
  player.y=outdoorFloor(player.x,player.z);
  makeMap();follow(0,true);
  let last=performance.now(),time=0;
  // Near the bell a software driver can retain many seconds of stale mine
  // views. Submit the next view after the preceding one retires, while input,
  // camera, collision and the rest of the world keep their ordinary update.
  const mineGl=softwareRenderer(renderer)?renderer.getContext():null;
  let mineViewFence=null;
  function drawWorld(){
    const byBell=mineGl&&eastCity.inDeepworks&&Math.abs(player.y+70)<2&&
      Math.hypot(player.x+8.04,player.z-236.77)<22;
    if(mineViewFence){
      if(byBell&&mineGl.clientWaitSync(mineViewFence,0,0)===mineGl.TIMEOUT_EXPIRED)return;
      mineGl.deleteSync(mineViewFence);mineViewFence=null;
    }
    renderer.render(city.active?city.interiorScene:scene,camera);
    if(byBell){mineViewFence=mineGl.fenceSync(mineGl.SYNC_GPU_COMMANDS_COMPLETE,0);mineGl.flush();}
  }
  renderer.setAnimationLoop(now=>{
    const step=(now-last)/1000;
    const dt=clamp(step,0,.04);last=now;
    if(escapePlayback){escapePlayback.frame(clamp(step,0,.10));return;}
    time+=dt;
    valley.update(dt,player,time,!city.active);
    market.beforeTown();
    if(!city.active)town.update(dt,player.x,player.z,player.y);
    else city.update(dt,time,player);
    if(!city.active&&Math.hypot(player.x-1.1,player.z-1781.28)<44)market.warm();
    const combatActive=playing&&city.isWest;
    const combatVisible=combatActive&&map.hidden&&!trade.active()&&!document.hidden&&!actionBusy;
    if(combatActive){
      combat.guard(combatVisible&&held.has('KeyQ'));
      fight=combat.update(Math.min(step,.12),player,city.combatants,{paused:!combatVisible,hasSight:city.combatSight});
      if(combatVisible){
        impact=Math.max(0,impact-4.2*dt);
        if(fight.events.some(e=>e.target))impact=1;
        if(fight.down&&document.pointerLockElement===canvas)document.exitPointerLock?.();
        city.combatState(fight);
      }
    }else if(fight){combat.reset();fight=null;impact=combatWeight=0;}
    if(!lineup.active){move(dt,hiker);if(city.observe(player))stayInDistrict();}
    const nearRiver=!city.active&&Math.hypot(player.x+35,player.z-1785)<155;
    if(riverEpoch===null&&playing&&nearRiver&&player.x>=-39&&player.x<14){ledger.startRiver();riverEpoch=ledger.read().dispatch.epoch;}
    if(time>=riverReadingAt){
      riverReading=ledger.river();consignment=riverReading.packet;riverReadingAt=time+.13;
    }
    riverProps.update({...riverReading,...waterline(riverEpoch??Date.now(),Date.now())},player,nearRiver&&!wolfView&&!lineup.active,dt);
    if(playing&&consignment&&Math.abs(player.z-1785)<=1.16&&
      (consignment.stage===0&&player.x>=-49&&player.x<=-33||consignment.stage===1&&player.x>=-117.5&&player.x<=-110)){
      if(ledger.stamp(player).ok){consignment=ledger.river().packet;riverReadingAt=-Infinity;}
    }
    hunt.update(dt,{...player,walking:tread},playing&&!city.active&&!wolfView,!!bow.aim());
    const counter=!city.active&&market.update(dt);
    if(counter?.result){held.clear();locomotion.reset(player.yaw);showAction(counter.result.message);}
    bow.update(dt,player,!!activeRange());
    if(playing&&!city.active)wolf.preloadFrom(player.x,player.z);
    if(!city.active&&playing&&!wolfView&&Math.hypot(player.x-wolf.group.position.x,player.z-wolf.group.position.z)<155){
      patrolTime+=dt;
      wolf.setMode(patrolTime%44<19?'walk':'idle');
    }
    if(!city.active){wolf.update(dt);world.ecosystem.track('wolf-a',wolf.group.position);}

    if(lineup.active)lineup.frame(now);
    else if(wolfView)followWolf(dt);
    else follow(dt);
    let mark=null;
    if(combatVisible&&fight?.target?.hp){
      const a=fight.target;combatMark.set(a.x,a.y+a.height+.27,a.z).project(camera);
      if(Math.abs(combatMark.x)<.95&&Math.abs(combatMark.y)<.91&&combatMark.z>=-1&&combatMark.z<1)mark={x:50+combatMark.x*50,y:50-combatMark.y*50};
    }
    combatUI.update(fight,mark,combatVisible);
    hiker.group.visible=!lineup.active;
    $('openLineup').hidden=!playing||city.active||lineup.active||wolfView||!map.hidden||!lineup.near(player.x,player.z);
    const draw=!lineup.active||lineup.shouldDraw(now);
    if(draw&&!city.active)world.update(time,camera,canvas.height,wolfView?wolf.group:hiker.group);
    if(playing&&!city.active){
      wildlife.update(dt,camera.position);
      encounter.update(dt,camera.position);
    }
    if(draw){
      if(hiker.group.visible&&!wolfView)hiker.garment?.(dt);
      drawWorld();
    }
    updateLabels();
  });
  const chosen=trailhead==='alder'?(resumed?'Resume the pantry delivery':'Enter by the handcart'):trailhead==='gate'?'Enter by East Gate':trailhead==='blackglass'?'Walk to Blackglass Cut':'Enter at Alder Flats';
  start.disabled=false;start.textContent=chosen;
}catch(error){
  throw error;
}
