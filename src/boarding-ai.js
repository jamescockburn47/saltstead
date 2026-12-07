// Deterministic boarding decisions. Navigation owns obstacle avoidance; this
// module decides why to move, where to stand, and when an attack is worth taking.
import { boardingWaypoint, moveBoarder, boarderClear } from './boarding-ground.js';
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));

export function clearBoardingShot(state, actor, target, rayBox) {
  const d=distance(actor,target); if(d<.001)return false;
  const origin={x:actor.x,y:1.2,z:actor.z}, dir={x:(target.x-actor.x)/d,y:0,z:(target.z-actor.z)/d};
  if(state.ground.cover.some(o=>rayBox(origin,dir,{...o,y:o.h/2})<d-.32))return false;
  return !state.actors.some(o=>o!==actor&&o!==target&&o.hp>0&&o.team===actor.team
    &&rayBox(origin,dir,{x:o.x,y:.88,z:o.z,w:.65,h:1.76,d:.65})<d-.32);
}
function targetFor(state, actor, dt, rayBox) {
  actor.think=(actor.think||0)-dt;
  let target=state.actors.find(a=>a.id===actor.targetId&&a.hp>0);
  if(!target||actor.think<=0) {
    const old=target;
    const score=a=>distance(actor,a)+(clearBoardingShot(state,actor,a,rayBox)?0:3)-(a===old?2:0);
    target=state.actors.filter(a=>a.team!==actor.team&&a.hp>0).sort((a,b)=>score(a)-score(b)||a.id.localeCompare(b.id))[0];
    actor.targetId=target?.id;actor.think=.65;
  }
  return target;
}
function freeGoal(state, actor, candidates) {
  return candidates.find(p=>boarderClear(state.ground,p,state.actors,actor))||actor;
}
function standOff(state, actor, target, radius, flank=0) {
  const angle=Math.atan2(actor.x-target.x,actor.z-target.z)+flank;
  return freeGoal(state,actor,[0,.35,-.35,.7,-.7].map(offset=>({
    x:target.x+Math.sin(angle+offset)*radius,z:target.z+Math.cos(angle+offset)*radius,
  })));
}
function reloadCover(state, actor, target) {
  const options=[];
  for(const o of state.ground.cover) {
    if(o.h<1.3||distance(o,actor)>4.5)continue;
    const dx=o.x-target.x,dz=o.z-target.z,d=Math.hypot(dx,dz)||1;
    // Stand beyond the cover's bounding rectangle, on its protected side.
    const radius=Math.hypot(o.w/2,o.d/2)+.6;
    const p={x:o.x+dx/d*radius,z:o.z+dz/d*radius};
    if(boarderClear(state.ground,p,state.actors,actor))options.push(p);
  }
  return options.sort((a,b)=>distance(a,actor)-distance(b,actor))[0];
}
export function stepBoardingAI(state, actor, dt, attack, aimDirection, rayBox) {
  const target=targetFor(state,actor,dt,rayBox); if(!target)return;
  let d=distance(actor,target), visible=clearBoardingShot(state,actor,target,rayBox);
  const desiredYaw=Math.atan2(target.x-actor.x,target.z-actor.z);
  actor.yaw=(actor.yaw||0)+Math.max(-dt*3,Math.min(dt*3,wrap(desiredYaw-(actor.yaw||0))));
  // A sword's short recovery is not enough time to run in and wind up a blow.
  // Respect it through repeated swings; fire at range or counter if cornered.
  const bladeReady=(target.equipped||target.weapon)==='sword';
  const closeFriends=state.actors.filter(a=>a!==state.player&&a.hp>0&&a.team===actor.team&&a.assault
    &&a.targetId===target.id&&distance(a,target)<4.5)
    .sort((a,b)=>distance(a,target)-distance(b,target)||a.id.localeCompare(b.id));
  const meleeSlot=closeFriends.indexOf(actor)<2;
  const press=actor.assault&&meleeSlot&&!bladeReady&&d<5&&(!visible||actor.cool>0||d<2.6);
  const melee=d<2.35||press;
  const equipped=melee?'sword':actor.weapon;
  if(actor.equipped!==equipped)actor.windup=null;
  actor.equipped=equipped;
  let goal=actor;actor.intent='hold';
  if(bladeReady&&d<3.2&&d>1.5) {
    actor.intent='withdraw';goal=standOff(state,actor,target,3.4);
    if(goal===actor)actor.intent='cornered';
  } else if(melee) {
    if(d>1.85) { actor.intent='pressing';goal=standOff(state,actor,target,1.8); }
    else if(actor.cool>.2&&d<1.7) {actor.intent='recovering';goal=standOff(state,actor,target,2.2);}
  } else if(actor.cool>.4&&visible) {
    const cover=reloadCover(state,actor,target);
    if(cover) {actor.intent='cover';goal=cover;}
    else if(d<4.5) {actor.intent='withdraw';goal=standOff(state,actor,target,5.5);}
    else actor.intent='reloading';
  } else if(!visible||d>(actor.assault?7:11)) {
    actor.intent=visible?'advance':'flanking';
    const side=Number(actor.id.split('-')[1])%2?1:-1;
    goal=standOff(state,actor,target,actor.assault?4.5:7,visible?0:side*.6);
    // A bridge may be the only way to get a shot; route to the opponent's deck.
    if(goal===actor&&!visible)goal=target;
  }
  if(actor.team==='crew'&&state.order==='hold'&&goal.x>state.ground.bridges[0].x)goal=actor;
  const old={x:actor.x,z:actor.z};
  if(goal!==actor&&actor.windup==null) {
    const point=boardingWaypoint(state.ground,actor,goal), dx=point.x-actor.x,dz=point.z-actor.z,len=Math.hypot(dx,dz);
    const step=Math.min(len,dt*(actor.intent==='pressing'?1.9:1.6));
    if(len>.015)moveBoarder(state.ground,actor,dx/len*step,dz/len*step,state.actors);
    // Keep right around another body. Static cover is handled by the route;
    // this small, collision-checked step lets opposite traffic pass on a gangway.
    if(len>.015&&distance(old,actor)<step*.25)
      moveBoarder(state.ground,actor,dz/len*step,-dx/len*step,state.actors);
  }
  actor.moving=distance(old,actor)>.0001;
  actor.blockedFor=actor.moving||goal===actor?0:(actor.blockedFor||0)+dt;
  if(actor.intent==='withdraw'&&actor.blockedFor>.25)actor.intent='cornered';
  d=distance(actor,target);visible=clearBoardingShot(state,actor,target,rayBox);
  const range=actor.equipped==='sword'?2.25:actor.weapon==='musket'?24:18;
  const facing=Math.abs(wrap(Math.atan2(target.x-actor.x,target.z-actor.z)-actor.yaw))<.22;
  if(actor.cool<=0&&visible&&d<=range&&facing&&!(bladeReady&&actor.intent==='withdraw')) {
    actor.windup=(actor.windup??(actor.equipped==='sword'?.6:.5)) - dt;
    actor.intent=actor.equipped==='sword'?'striking':'aiming';
    if(actor.windup<=0) {attack(state,actor,aimDirection(actor.yaw,0),actor.equipped);actor.windup=null;}
  } else actor.windup=null;
}
