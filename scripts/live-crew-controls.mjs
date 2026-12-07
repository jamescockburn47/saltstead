import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('media/crew-controls',{recursive:true});
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:900},args:['--enable-gpu']});
const errors=[], evidence=[];
try {
  let page=await browser.newPage(); page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});
  await page.click('#btnguest'); await page.waitForSelector('#btnnew',{visible:true}); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate',{visible:true}); await page.click('#btnpirate');
  await page.waitForFunction(()=>!!window.saltstead); await page.$eval('#briefingclose',e=>e.click());
  await page.evaluate(async()=>{
    const g=window.saltstead; g.renderer.setAnimationLoop(null); g.persist=async()=>{};
    const {hullById}=await import('/src/shipyard.js'); const {latLonToWorld}=await import('/src/earth.js');
    g.setHull(hullById('brig')); g.crew=3; g.ship.speed=0; g.ship.yaw=0; g.anchorDown=true;
    Object.assign(g.ship,latLonToWorld(20,-40));g.geoClock=0; g.encounterClock=9999;
    g.merchants.spawnEscort(g.ship.x+35,g.ship.z,0,'navy'); g.gunCool=0;
    document.getElementById('briefing').style.display='none'; g.last=performance.now()-16; g.frame();
  });
  assert.match(await page.$eval('.hud.combat-prompt',e=>e.textContent),/F — FIRE CANNONS/);
  await page.screenshot({path:'media/crew-controls/sea.png'});
  await page.keyboard.press('KeyF');
  assert(await page.evaluate(()=>window.saltstead.gunCool>0),'visible F actually fires cannons');
  for(const type of ['navy','raider','trader']) {
    await page.evaluate(type=>{
      const g=window.saltstead,a=g.adventure; if(a.active)a.leave();
      const id=g.merchants.spawnEscort(g.ship.x+18,g.ship.z,0,type);
      a.board({id,m:g.merchants.live.get(id).m},3);
    },type);
    await page.locator('button::-p-text(Fight)').click();
    const result=await page.evaluate(()=>{
      const a=window.saltstead.adventure,b=a.battle; b.phase='boarding';
      // Pose actual battle characters for a readable, deterministic visual inspection.
      Object.assign(a.player,{x:0,z:-4}); a.yaw=0;a.pitch=-.04;
      b.actors.filter(o=>o.team==='enemy').forEach((o,i)=>Object.assign(o,{x:(i-1)*1.2,z:0,yaw:Math.PI,cool:100}));
      a.frame(0);
      return [...a.models].map(([id,m])=>({id,faction:m.group.userData.faction}));
    });
    assert(result.filter(r=>r.id.startsWith('enemy')).every(r=>r.faction===(type==='navy'?'navy':type==='raider'?'pirate':'merchant')));
    assert(result.filter(r=>r.id.startsWith('crew')).every(r=>r.faction==='pirate'));
    assert(await page.evaluate(()=>[...window.saltstead.adventure.models].every(([id,m])=>!!m.marker===id.startsWith('crew'))),'only allies have CREW markers');
    await page.screenshot({path:`media/crew-controls/${type}.png`});evidence.push({type,models:result});
    if(type==='raider') {
      await page.evaluate(()=>{
        const a=window.saltstead.adventure,b=a.battle;
        const friend=b.actors.find(o=>o.team==='crew'&&o!==b.player);
        Object.assign(friend,{x:-1.8,z:-1.4,yaw:Math.PI});
        const bandana=b.actors.find(o=>o.id==='enemy-1');Object.assign(bandana,{x:.6,z:-1.4});
        a.frame(0);
      });
      await page.screenshot({path:'media/crew-controls/friendly-marker.png'});
    }
  }
  const render=()=>page.evaluate(()=>window.saltstead.adventure.frame(0));
  const text=()=>page.$eval('#adventure .combat-prompt',e=>e.textContent);
  for (const [key,name] of [['Digit1','PISTOL'],['Digit2','MUSKET'],['Digit3','SWORD']]) {
    await page.keyboard.press(key); await render(); assert((await text()).includes(name));
    await page.mouse.click(720,450); await render();
    assert(await page.evaluate(()=>window.saltstead.adventure.player.cool>0),'left click attacks with '+name);
    assert.match(await text(),/RELOADING|RECOVERING|MISFIRE/);
    await page.screenshot({path:`media/crew-controls/${name.toLowerCase()}-action.png`});
  }
  await page.evaluate(()=>{const a=window.saltstead.adventure;a.player.cool=0;a.player.weapon='musket';});
  await page.keyboard.press('KeyF'); assert(await page.evaluate(()=>window.saltstead.adventure.player.cool>0),'F attacks');
  await page.mouse.down({button:'right'}); await page.evaluate(()=>window.saltstead.adventure.frame(.1));
  assert(await page.evaluate(()=>window.saltstead.adventure.battle.focused),'right mouse focus');await page.mouse.up({button:'right'});
  await page.click('#feedbackbtn');
  const before=await page.evaluate(()=>({cool:window.saltstead.adventure.player.cool,shots:window.saltstead.adventure.battle.serial}));
  await page.type('#fbmsg','F f space WASD 123 should not fire.'); await page.keyboard.press('KeyF');
  assert.deepEqual(await page.evaluate(()=>({cool:window.saltstead.adventure.player.cool,shots:window.saltstead.adventure.battle.serial})),before);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{const a=window.saltstead.adventure;a.player.cool=0;a.player.misfireUntil=0;a.frame(0);});
  await page.setViewport({width:900,height:600}); await new Promise(r=>setTimeout(r,200)); await render();await page.screenshot({path:'media/crew-controls/compact.png'});
  // Coarse pointer uses the real touch action, with the same readiness prompt.
  const context=await browser.createBrowserContext(); page=await context.newPage();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});
  await page.click('#btnguest'); await page.click('#btnnew'); await page.click('#btnpirate');
  await page.waitForFunction(()=>!!window.saltstead); await page.$eval('#briefingclose',e=>e.click());
  await new Promise(r=>setTimeout(r,200));
  await page.screenshot({path:'media/crew-controls/touch-sea.png'});
  assert(await page.evaluate(()=>{const a=document.querySelector('.hud.combat-prompt').getBoundingClientRect(),b=document.getElementById('hint').getBoundingClientRect();return a.bottom<=b.top||a.top>=b.bottom;}),'mobile cannon prompt clears sailing hint');
  await page.evaluate(()=>{
    const g=window.saltstead; g.renderer.setAnimationLoop(null);g.persist=async()=>{};
    const id=g.merchants.spawnEscort(g.ship.x+18,g.ship.z,0,'navy');g.adventure.board({id,m:g.merchants.live.get(id).m},3);
  });
  await page.locator('button::-p-text(Fight)').click();
  await page.evaluate(()=>{window.saltstead.adventure.battle.phase='boarding';});
  await render(); assert.match(await text(),/Tap Fire/);
  await page.locator('#adventure button[data-action="fire"]').click();await render();
  assert(await page.evaluate(()=>window.saltstead.adventure.player.cool>0),'touch Fire works');
  await page.screenshot({path:'media/crew-controls/touch.png'});
  assert(await page.evaluate(()=>{const a=document.querySelector('.adventure-controls').getBoundingClientRect(),b=document.querySelector('.adventure-touch').getBoundingClientRect();return a.bottom<b.top;}),'boarding prompts clear every touch control');
  assert.deepEqual(errors,[]);
  writeFileSync('media/crew-controls/evidence.json',JSON.stringify({evidence,errors,passed:['F cannons','all enemy factions and own pirate crew','left click all weapons','F firearm','right mouse focus','feedback input isolation','compact and touch controls']},null,2));
  writeFileSync('media/crew-controls/index.html',`<!doctype html><meta charset="utf-8"><title>Saltstead — crews & combat controls</title><style>body{margin:30px;background:#0c1b24;color:#f5e6c7;font:16px/1.5 system-ui}main{max-width:1200px;margin:auto}img{width:100%;border:1px solid #a48c59}h1{font-family:Georgia}section{margin:30px 0}</style><main><h1>Crews & combat controls</h1><p>Actual local gameplay screenshots. Navy redcoats, pirate sashes and bandanas, merchant workwear, friendly crew markers and visible firing controls.</p>${[['navy','Navy marines'],['raider','Pirates'],['trader','Merchant sailors'],['friendly-marker','Blue CREW markers identify your hands'],['compact','Compact screen — fire and aim'],['sea','Cannon controls']].map(([id,label])=>`<section><h2>${label}</h2><img src="${id}.png" alt="${label}"></section>`).join('')}</main>`);
  console.log('PASS live crew controls: real faction models, cannon/firearm/sword inputs, reload prompts, focus, feedback isolation and touch.');
} finally {await browser.close();}
