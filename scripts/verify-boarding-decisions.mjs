import assert from 'node:assert/strict';
import { newBoarding, stepBoarding, attack, aimDirection, rayBox } from '../src/boarding.js';
import { boarderClear, moveBoarder } from '../src/boarding-ground.js';
import { clearBoardingShot } from '../src/boarding-ai.js';
function duel() {
  const b=newBoarding(10,0,1); b.phase='boarding';b.elapsed=3;
  Object.assign(b.player,{x:1.2,z:2,hp:10000,weapon:'sword'});
  Object.assign(b.actors[1],{x:1.2,z:5.1,yaw:Math.PI,weapon:'pistol',cool:0,assault:true});
  return b;
}
let b=duel(), closest=Infinity, shots=0;
for(let i=0;i<240;i++) {
  const serial=b.serial;stepBoarding(b,.05);shots+=b.serial-serial;
  closest=Math.min(closest,Math.hypot(b.actors[1].x-b.player.x,b.actors[1].z-b.player.z));
  assert(boarderClear(b.ground,b.actors[1]),'actual AI body stays outside solids');
}
assert(closest>2.4,`ready sword is respected, min ${closest}`);
assert(shots>0&&b.player.hp<10000,'holding range still threatens the captain with gunfire');
b=duel();
for(let i=0;i<120;i++) {
  b.player.cool=.5;stepBoarding(b,.05);
  assert(Math.hypot(b.actors[1].x-b.player.x,b.actors[1].z-b.player.z)>2.4,'repeated swings do not lure NPCs into sword range');
}
// Known inadequate chase rule crosses the same safety threshold on this fixture.
const bad=duel(), chaser=bad.actors[1];
for(let i=0;i<100;i++)if(chaser.z-bad.player.z>1.65)moveBoarder(bad.ground,chaser,0,-.07);
assert(chaser.z-bad.player.z<2.4,'counterexample distinguishes old sword-feeding chase');

b=duel();b.player.weapon='pistol';b.player.cool=3;
Object.assign(b.actors[1],{z:3.9,cool:0});
let hitAt=null;
for(let i=0;i<20;i++) {stepBoarding(b,.05); if(b.player.hp<10000&&hitAt===null)hitAt=(i+1)*.05;}
assert(hitAt>=.5&&hitAt<=1,'melee attack has readable windup before contact');

b=duel();Object.assign(b.player,{x:0,z:9.8});
Object.assign(b.actors[1],{x:0,z:11.8,yaw:Math.PI,cool:0});
assert(boarderClear(b.ground,b.player)&&boarderClear(b.ground,b.actors[1]));
for(let i=0;i<120;i++)stepBoarding(b,.05);
assert(b.player.hp<10000,'cornered foe counters when no legal retreat exists');

b=duel(); Object.assign(b.player,{x:0,z:-3});Object.assign(b.actors[1],{x:0,z:3,assault:false});
assert(!clearBoardingShot(b,b.actors[1],b.player,rayBox),'mast blocks initial line of fire');
let sidestep=0;
for(let i=0;i<500;i++) {
  stepBoarding(b,.05);sidestep=Math.max(sidestep,Math.abs(b.actors[1].x));
  assert(boarderClear(b.ground,b.actors[1]),'flanking never penetrates mast or cannons');
}
assert(sidestep>.6&&b.player.hp<10000,'blocked gunner repositions and gets a real shot');

// Automatic fire cannot pass through a friendly body.
b=duel(); const friend={...b.actors[1],id:'enemy-2',x:1.2,z:3.5}; b.actors.push(friend);
assert(!clearBoardingShot(b,b.actors[1],b.player,rayBox));
const shot=attack(b,b.actors[1],aimDirection(Math.PI,0),'pistol');
assert(!shot.hit&&b.player.hp===10000);

// Actual full battles remain legal after casualties and reserve replacements.
for(const hull of ['sloop','brig','galleon']) {
  b=newBoarding(19,18,18,{ownHull:hull,enemyHull:hull,experience:.6});
  for(let i=0;i<900&&b.status==='fighting';i++) {
    stepBoarding(b,.05);
    for(const actor of b.actors.filter(a=>a.hp>0))
      assert(boarderClear(b.ground,actor,b.actors,actor),`${hull}: no overlaps / invalid reserves`);
  }
}
console.log('Boarding decisions: blade standoff, gun pressure, telegraphed melee, real cover flanking, friendly-fire obstruction and legal full battles pass.');
