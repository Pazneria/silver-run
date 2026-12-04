// Silver Run's encounter clock. No renderer, keyboard, timers or global state.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const attacks=Object.freeze({
  strike:Object.freeze({name:'Strike',charge:1.45,reach:2.35,damage:20,recover:.54}),
  goblin:Object.freeze({name:'Rush',charge:2.05,reach:2,damage:13,recover:1.15,hp:60}),
  minotaur:Object.freeze({name:'Horn sweep',charge:2.55,reach:3.05,damage:34,recover:1.4,hp:120}),
});
const acquire=8.5,leash=11.5;
const meters=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clock=()=>({phase:'idle',value:0,recovery:0});
function progress(c,dt,valid,a){
  if(c.phase==='recover'){
    c.recovery=Math.max(0,c.recovery-dt);
    if(c.recovery>1e-8)return false;
    c.phase='idle';
    return false;
  }
  if(c.phase==='idle'&&!valid)return false;
  c.phase='charge';c.value=clamp(c.value+dt/a.charge);
  if(c.value<1-1e-8)return false;
  if(!valid){c.phase='ready';c.value=1;return false;}
  c.phase='recover';c.value=0;c.recovery=a.recover;return true;
}
export function createCombat(){
  let foeId=null,auto=true,guard=false,hp=100,down=false,events=[],enemies=new Map(),p=clock();
  let tick=0,idle=0;
  function state(actor){
    if(!enemies.has(actor.id))enemies.set(actor.id,{hp:attacks[actor.kind].hp,clock:clock(),engaged:false});
    return enemies.get(actor.id);
  }
  function reset(){foeId=null;auto=true;guard=false;hp=100;down=false;events=[];enemies=new Map();p=clock();idle=0;tick=0;}
  function update(dt,player,actors,{active=true,paused=false,hasSight=()=>true}={}){
    events=[];
    if(!active){if(enemies.size||hp!==100||!auto)reset();return view([]);}
    if(paused||down)return view(actors);
    dt=Number.isFinite(dt)?clamp(dt,0,.12):0;
    tick+=dt;
    const visible=[];
    for(const actor of actors){
      if(!Object.hasOwn(attacks,actor.kind)||actor.kind==='strike')continue;
      const s=state(actor);
      const d=meters(player,actor);
      const see=d<leash&&hasSight(player,actor);
      if(s.hp>0&&see&&d<=acquire)visible.push({actor,d});
      if(s.hp<=0||!see){
        s.engaged=false;
        s.clock=clock();
      }
    }
    let target=actors.find(x=>x.id===foeId);
    if(!target||state(target).hp<=0||meters(player,target)>=leash||!hasSight(player,target)){
      const next=visible.sort((a,b)=>a.d-b.d||a.actor.id.localeCompare(b.actor.id))[0]?.actor;
      if((next?.id??null)!==foeId){foeId=next?.id??null;p=clock();}
      target=next;
    }
    if(target){
      const inReach=meters(player,target)<=attacks.strike.reach;
      if(!auto||guard){if(p.phase==='charge')p.phase='hold';}
      else if(progress(p,dt,inReach,attacks.strike)){
        const targetState=state(target);
        targetState.hp=Math.max(0,targetState.hp-attacks.strike.damage);
        events.push({kind:targetState.hp?'hit':'defeat',target:target.id,damage:attacks.strike.damage,name:attacks.strike.name});
      }
    }
    for(const a of actors){
      const s=enemies.get(a.id),attack=attacks[a.kind];if(!s||s.hp<=0)continue;
      const d=meters(player,a),valid=d<=attack.reach&&hasSight(player,a);
      s.engaged=valid;
      if(progress(s.clock,dt,valid,attack)){
        const damage=guard?Math.ceil(attack.damage*.28):attack.damage;
        hp=Math.max(0,hp-damage);down=hp===0;
        events.push({kind:down?'down':guard?'block':'hurt',source:a.id,damage,name:attack.name});
        if(down){p=clock();break;}
      }
    }
    if(foeId||visible.length)idle=0;
    else {idle+=dt;if(idle>3)hp=Math.min(100,hp+dt*13);}
    return view(actors);
  }
  function view(actors){
    const actor=actors.find(a=>a.id===foeId),s=actor&&enemies.get(actor.id),e=s?.clock;
    return {target:actor&&s?{...actor,hp:s.hp,max:attacks[actor.kind].hp}:null,
      hp:Math.ceil(hp),down,auto,guard,clock:{...p},enemy:e?{...e,name:attacks[actor.kind].name}:null,tick,
      events:[...events],actors:actors.filter(a=>enemies.has(a.id)).map(a=>{const s=enemies.get(a.id);return {id:a.id,hp:s.hp,...s.clock,engaged:s.engaged};})};
  }
  return {update,view,reset,toggle(){auto=!auto;return auto;},guard(on){guard=!!on;}};
}
