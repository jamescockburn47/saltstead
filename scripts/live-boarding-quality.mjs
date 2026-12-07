import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
mkdirSync('media/boarding-quality',{recursive:true});
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:900},args:['--enable-gpu']});
const errors=[];const evidence={};
try {
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});
  await page.click('#btnguest');await page.click('#btnnew');await page.click('#btnpirate');
  await page.waitForFunction(()=>!!window.saltstead);await page.$eval('#briefingclose',e=>e.click());
  await page.evaluate(async()=>{
    const g=window.saltstead;g.renderer.setAnimationLoop(null);g.persist=async()=>{};
    const {hullById}=await import('/src/shipyard.js');g.setHull(hullById('brig'));g.crew=4;g.crewExperience=.5;
    const id=g.merchants.spawnEscort(g.ship.x+18,g.ship.z,0,'navy');g.adventure.board({id,m:g.merchants.live.get(id).m},4);
  });
  await page.locator('button::-p-text(Fight)').click();
  await page.evaluate(()=>{const a=window.saltstead.adventure;for(let i=0;i<125;i++)a.frame(1/60);});
  await page.keyboard.press('Digit2');await page.mouse.move(720,450);await page.mouse.down({button:'right'});
  evidence.zoom=await page.evaluate(()=>{
    const a=window.saltstead.adventure,values=[];
    for(let i=0;i<30;i++){a.frame(1/60);values.push(a.camera.fov);}return values;
  });
  assert(evidence.zoom[0]>60&&evidence.zoom[0]<70,'first aim frame eases, not instant 38');
  assert(evidence.zoom.at(-1)<39,'zoom settles promptly');
  for(let i=1;i<evidence.zoom.length;i++)assert(Math.abs(evidence.zoom[i]-evidence.zoom[i-1])<6);
  await page.screenshot({path:'media/boarding-quality/focus.png'});
  // A direction change arriving between frames must not move a shot off the visible reticle.
  evidence.reticle=await page.evaluate(async()=>{
    const a=window.saltstead.adventure,b=a.battle; const THREE=await import('/node_modules/three/build/three.module.js');
    a.player.cool=0;a.yaw+=.5;const displayed=a.camera.getWorldDirection(new THREE.Vector3());
    a.fire();const shot=b.shots.findLast(s=>s.actor==='captain');
    if(!shot)return {misfire:true};
    const v=new THREE.Vector3(shot.end.x-shot.origin.x,shot.end.y-shot.origin.y,shot.end.z-shot.origin.z).normalize();
    return {angle:displayed.angleTo(v),length:Math.hypot(shot.end.x-shot.origin.x,shot.end.z-shot.origin.z)};
  });
  assert(evidence.reticle.misfire||evidence.reticle.angle<.03,'bullet follows rendered aim, with bounded firearm spread');
  await page.mouse.up({button:'right'});
  await page.keyboard.press('Digit3');
  // Active captain follows walkable routes and fights through real keyboard inputs.
  const frames=[];
  for(let turn=0;turn<300;turn++) {
    const state=await page.evaluate(async()=>{
      const a=window.saltstead.adventure,b=a.battle,p=a.player;
      const {boardingWaypoint,boarderClear}=await import('/src/boarding-ground.js');
      if(b.status!=='fighting')return {status:b.status};
      const foe=b.actors.filter(o=>o.team==='enemy'&&o.hp>0).sort((x,y)=>Math.hypot(x.x-p.x,x.z-p.z)-Math.hypot(y.x-p.x,y.z-p.z))[0];
      const goal=foe||{x:0,z:p.z},waypoint=boardingWaypoint(b.ground,p,goal);
      a.yaw=Math.atan2(waypoint.x-p.x,waypoint.z-p.z);a.pitch=-.03;
      const distance=foe?Math.hypot(foe.x-p.x,foe.z-p.z):10;
      for(const o of b.actors.filter(o=>o.hp>0))if(!boarderClear(b.ground,o,b.actors,o))throw new Error('Actor penetrated obstacle or another body');
      return {status:b.status,distance};
    });
    if(state.status!=='fighting')break;
    if(state.distance>1.7)await page.keyboard.down('KeyW');else await page.keyboard.up('KeyW');
    await page.evaluate(()=>{const a=window.saltstead.adventure;for(let i=0;i<6;i++)a.frame(1/60);});
    await page.keyboard.press('KeyF');
    if([30,90,160].includes(turn))await page.screenshot({path:`media/boarding-quality/fight-${turn}.png`});
    frames.push(await page.evaluate(()=>({drawCalls:window.saltstead.renderer.info.render.calls,health:window.saltstead.adventure.player.hp})));
  }
  await page.keyboard.up('KeyW');
  evidence.fight=await page.evaluate(()=>{const b=window.saltstead.adventure.battle;return {status:b.status,phase:b.phase,hp:b.player.hp,shots:b.serial,seconds:b.elapsed,losses:b.losses};});
  assert(evidence.fight.shots>10&&evidence.fight.seconds>5,'real contested encounter');
  assert(['won','dead'].includes(evidence.fight.status),'active battle reaches an outcome, not a pathfinding stalemate');
  evidence.drawCalls=Math.max(...frames.map(f=>f.drawCalls));
  await page.screenshot({path:'media/boarding-quality/outcome.png'});
  assert.deepEqual(errors,[]);evidence.errors=errors;
  writeFileSync('media/boarding-quality/evidence.json',JSON.stringify(evidence,null,2));console.log(evidence);
}finally{await browser.close();}
