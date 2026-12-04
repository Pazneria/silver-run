import assert from 'node:assert/strict';
import {createCombat} from '../timed-combat.mjs';
const p={x:0,z:0},g=(x=1.8,id='wick')=>({id,kind:'goblin',x,z:0}),m=(x=2.5)=>({id:'ox',kind:'minotaur',x,z:0});
const n=(c,seconds,actors,settings={},position=p)=>{
 let frame,events=[];
 for(let i=0;i<Math.round(seconds/.02);i++){
  frame=c.update(.02,position,actors,settings);
  events.push(...frame.events);
 }
 return {frame,events};
};
{
 const c=createCombat();
 assert.equal(n(c,1,[g(6)],{hasSight:()=>false}).frame.target,null);
 assert.equal(n(c,1,[g(6)]).frame.target.id,'wick');
 assert.equal(n(c,1,[g(6),m(6.2)]).frame.clock.value,0);
 assert.equal(n(c,.9,[g(1.8),m(1.7)]).frame.target.id,'wick','lock should not flicker to each new nearest enemy');
 const v=n(c,1,[g(5)]).frame;assert.equal(v.clock.phase,'ready');assert.equal(v.clock.value,1);
 assert.equal(n(c,2,[g(1.8)],{paused:true}).frame.clock.value,v.clock.value);
 const a=n(c,.04,[g(1.8),m(1.4)]);assert.equal(a.frame.target.hp,40);assert.equal(a.events[0].target,'wick');assert.equal(a.events.length,1);
 assert.equal(n(c,1,[g(12)]).frame.target,null);
}
{
 const c=createCombat(); c.toggle();
 assert.equal(n(c,2,[g()]).frame.hp,100);
 c.guard(true);
 const a=n(c,.18,[g()]);assert.equal(a.frame.target.hp,60);assert.equal(a.frame.hp,96);
 assert.equal(a.events.filter(e=>e.kind==='block').length,1);
 c.guard(false);
 assert.equal(n(c,1,[g(4)]).events.length,0);
 assert.equal(n(c,15,[m()]).frame.down,true);
 assert.equal(n(c,7,[m()]).events.length,0);
 c.reset();assert.equal(c.view([]).hp,100);
}
{
 const c=createCombat();assert.equal(n(c,6,[g()]).frame.actors[0].hp,0);
 const a=n(c,2,[g()]);assert.equal(a.frame.target,null);assert.equal(a.events.length,0);
 assert.equal(n(c,1,[g()],{active:false}).frame.hp,100);
}
{
 const c=createCombat();
 assert.equal(n(c,1.42,[g()]).events.length,0);
 assert.equal(n(c,.04,[g()]).events.filter(e=>e.kind==='hit').length,1);
 assert.equal(n(c,1.44,[g(6)]).events.length,0,'no delayed contact outside reach');
}
{
 const c=createCombat();c.toggle();
 assert.equal(n(c,2,[g()]).frame.enemy.phase,'charge');
 const a=n(c,.4,[g(2.7)]);assert.equal(a.frame.enemy.phase,'ready');assert.equal(a.frame.hp,100);
 const b=n(c,.02,[g(),m(1.4)]);assert.equal(b.frame.hp,87);assert.equal(b.events[0].source,'wick');
 const d=createCombat(); n(d,1.42,[g()]); n(d,.24,[g(5)]); assert.equal(n(d,.02,[g(12),m(1.4)]).events.length,0);
}
console.log('PASS: line of sight, sticky targeting, range, recovery, map pause, auto toggle, guard, defeat, out-of-combat reset and no delayed hits');
