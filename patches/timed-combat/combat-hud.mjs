import {attacks} from './timed-combat.mjs';
export function mountCombatHud(doc=document){
 const pane=doc.getElementById('combatHud'),mark=doc.getElementById('combatMark');
 const get=k=>pane.querySelector('[data-combat="'+k+'"]'), change=(el,t)=>{if(el.textContent!==t)el.textContent=t;};
 const name=get('name'),life=get('life'),self=get('self'),action=get('action'),bar=get('charge'),enemy=get('enemy'),eb=get('enemycharge'),msg=get('message'),controls=get('controls'),reset=get('reset'),down=get('down'),health=get('health'),foehealth=get('foehealth');
 let until=0;
 const pct=(el,x)=>{const v=(Math.round(1000*x)/10)+'%';if(el.style.width!==v)el.style.width=v;};
 return {reset,update(frame,screen,visible){
  const t=frame?.target;pane.hidden=!visible||!(t||frame?.down||frame?.hp<100||frame?.tick<until);
  mark.hidden=pane.hidden||!screen||!t||!t.hp||frame.down;
  if(!mark.hidden){mark.style.left=screen.x+'%';mark.style.top=screen.y+'%';}
  if(!visible||!frame){until=0;msg.textContent='';return;}
  for(const e of frame.events){
   const words={hit:e.damage+' damage',defeat:(t?.name??'Enemy')+' defeated',hurt:'−'+e.damage+' vitality',block:'Guarded · −'+e.damage+' vitality',down:'You were overwhelmed'};
   change(msg,words[e.kind]);until=frame.tick+2.7;
  }
  if(frame.tick>=until)change(msg,'');
  if(pane.hidden)return;
  down.hidden=!frame.down;controls.hidden=frame.down;reset.hidden=!frame.down;
  name.hidden=!t;life.hidden=!t;foehealth.parentElement.hidden=!t;
  change(self,frame.hp+' / 100');pct(health,frame.hp/100);
  if(t){change(name,t.name);change(life,t.hp+' / '+t.max);pct(foehealth,t.hp/t.max);}
  const c=frame.clock;
  const countdown=(value,span)=>Math.max(0,(1-value)*span).toFixed(1)+'s';
  let label=!t?'Engagement clear':!t.hp?'Target defeated':frame.guard?'Guarding':!frame.auto?'Auto-strike off':c.phase==='recover'?'Recovering':c.phase==='charge'?'Strike · '+countdown(c.value,attacks.strike.charge):c.phase==='ready'?'Strike ready · out of reach':'Strike · close the distance';
  if(frame.down)label='Withdraw to the entrance';
  change(action,label);pct(bar,frame.down?0:c.phase==='recover'?1:c.value);
  const danger=!!(t?.hp&&['charge','ready'].includes(frame.enemy?.phase)&&!frame.down);
  enemy.parentElement.parentElement.hidden=!danger;
  if(danger){change(enemy,frame.enemy.name+' · '+(frame.enemy.phase==='ready'?'ready':countdown(frame.enemy.value,attacks[t.kind].charge)));pct(eb,frame.enemy.value);}
 }};
}
