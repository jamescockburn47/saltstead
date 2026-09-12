// Real entry journey and main-loop integration. Stage arrivals; accelerate only
// the frame clock, suppress rendering/NPC traffic while testing site actions.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('media', { recursive: true });
const browser = await puppeteer.launch({headless: true, defaultViewport: {width:1440,height:900}, args:['--enable-gpu']});
const errors = [], results = {};
try {
  const page = await browser.newPage(); page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  await page.goto(process.argv[2] || 'http://127.0.0.1:5199', {waitUntil:'networkidle2'});
  await page.type('#invitename', 'AtlasTest'); await page.click('#btnguest');
  await page.waitForSelector('#btnnew', {visible:true}); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', {visible:true}); await page.click('#btnpirate');
  await page.waitForFunction(() => !!window.saltstead);
  await page.evaluate(() => document.getElementById('briefingclose')?.click());
  await page.keyboard.press('F2'); await page.waitForSelector('#story-journal', {visible:true});
  assert.equal(await page.$$eval('#story-journal article', a => a.length), 20);
  await page.screenshot({path:'media/legend-story-journal.png'});
  await page.click('#story-journal button[data-site="el-dorado"]');
  assert(await page.evaluate(()=>!window.saltstead.course&&window.saltstead.toast.text.includes('No hand')),
    'new solo captain is told to recruit a helmsman');
  await page.evaluate(()=>{window.saltstead.crew=1;});
  await page.keyboard.press('F2');await page.click('#story-journal button[data-site="el-dorado"]');
  results.journalCourse=await page.evaluate(async()=>{
    const g=window.saltstead,c=(await import('/src/legendfx.js')).zoneOf('el-dorado');
    return {laid:!!g.route,atStation:!!g.course&&Math.hypot(g.course.x-c.x,g.course.z-c.z)<1};
  });
  assert(results.journalCourse.laid&&results.journalCourse.atStation,'journal plots safe Amazon launch');
  const markClick=await page.evaluate(async()=>{
    const g=window.saltstead,c=(await import('/src/legendfx.js')).zoneOf('sirens');
    if(!g.maps.worldOpen)g.maps.toggleWorld();g.maps.worldZoom=8;g.maps.worldC={lat:c.lat,lon:c.lon};
    window.oldStoryCourse=g.maps.onCourse;g.maps.onCourse=(lat,lon)=>{window.clickedStoryMark={lat,lon};};
    const r=g.maps.worldCanvas.getBoundingClientRect();
    return {x:r.left+r.width/2+2,y:r.top+r.height/2+2,lat:c.lat,lon:c.lon};
  });
  await page.mouse.click(markClick.x,markClick.y);
  const marked=await page.evaluate(()=>{
    const g=window.saltstead;g.maps.onCourse=window.oldStoryCourse;g.maps.toggleWorld();return window.clickedStoryMark;
  });
  assert.equal(marked.lat,markClick.lat);assert.equal(marked.lon,markClick.lon);
  await page.evaluate(async () => {
    const g = window.saltstead;
    g.renderer.setAnimationLoop(null); window.drawStoryFrame = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {}; g.watchFrame = () => {};
    for (const key of ['terrain','harbours','shoreDecor','skyfx','coastMap','wildlife','flock']) if(g[key]) g[key].update=()=>{};
    g.merchants.update=()=>{}; g.merchants.live.clear(); g.encounterClock=1e9;
    const {zoneOf} = await import('/src/legendfx.js');
    const earth = await import('/src/earth.js');
    window.hullById = (await import('/src/shipyard.js')).hullById;
    window.storyStage = id => {
      const p = zoneOf(id); g.storyRuntime.reset();
      Object.assign(g.ship, p, {speed:0,yaw:0,rudder:0}); g.ship.trim=.5;
      g.helmStopped=false;g.autoSweeps=false;g.route=null;
      g.anchorDown=true;g.aground=false;g.course=null;g.overLand=false;g.geoClock=0;
      g.coastDist=earth.coastDistGame(p.lat,p.lon);g.hull.rig=1;g.hull.hull=1;
      g.boardAttempt=null;g.enemyGrapple=null;g.merchants.live.clear();g.portui.hide();
      g.diveTimer=0;g.expTimer=0;g.mode='walk';
    };
    window.storyFrames = n => {for(let i=0;i<n;i++){g.last=performance.now()-50;g.frame();}};
  });
  results.dives = await page.evaluate(async () => {
    const g=window.saltstead;
    window.storyStage('plate-fleet');window.storyFrames(2);
    return {ready:g.diveReady};
  });
  assert(results.dives.ready);
  await page.keyboard.press('KeyE');
  const cancellation = await page.evaluate(() => {
    const g=window.saltstead; const started=g.diveTimer>0, gold=g.gold;
    window.storyFrames(30); g.ship.z+=1500;g.geoClock=0;window.storyFrames(300);
    return {started,cancelled:g.diveTimer===0,paid:g.gold-gold};
  });
  assert(cancellation.started&&cancellation.cancelled&&cancellation.paid===0);
  for(const id of ['plate-fleet','ryugu','el-dorado','fountain-of-youth']) {
    await page.evaluate(id=>{window.storyStage(id);window.storyFrames(3);},id);
    await page.keyboard.press('KeyE');
    results[id]=await page.evaluate(id=>{
      const g=window.saltstead;window.storyFrames(850);
      return {completed:g.story.completed.includes(id),gold:g.gold,xp:g.story.xp,grounded:g.aground};
    },id);
    assert(results[id].completed, `${id} actual action pays story proof`);
  }
  results.bosses = await page.evaluate(() => {
    const g=window.saltstead, out=[];g.setHull(window.hullById('frigate'));g.crew=6;
    for(const id of ['kraken-deep','leviathan']) {
      window.storyStage(id);window.storyFrames(440);
      out.push({id,completed:g.story.completed.includes(id),rig:g.hull.rig});
    }return out;
  });
  assert(results.bosses.every(x=>x.completed&&x.rig<1),'both sea bosses independently complete through crew combat');
  results.selkie=await page.evaluate(async()=>{
    const {DAY_LENGTH}=await import('/src/skymath.js');const g=window.saltstead;
    window.storyStage('selkie-skerries');g.crew=g.hullDef.berths;
    g.dayStart=DAY_LENGTH*6.92-g.t;window.storyFrames(540);
    return {completed:g.story.completed.includes('selkie-skerries'),crew:g.crew,berths:g.hullDef.berths};
  });
  assert(results.selkie.completed&&results.selkie.crew===results.selkie.berths,'full berths still allow covenant');
  results.whale=await page.evaluate(()=>{
    const g=window.saltstead;g.setHull(window.hullById('sloop'));g.crew=1;window.storyStage('white-whale');window.storyFrames(2);
    const line={x:g.whaleChallenge.targetX,z:g.whaleChallenge.targetZ};
    // Real sweeps/sailing run during the tell and charge, no position or health edits.
    g.anchorDown=false;g.oars=true;g.ship.yaw=g.whaleChallenge.yaw+Math.PI/2;
    window.storyFrames(280);
    return {completed:g.story.completed.includes('white-whale'),hull:g.hull.hull,
      moved:Math.hypot(g.ship.x-line.x,g.ship.z-line.z),phase:g.whaleChallenge.phase};
  });
  console.log('White Whale',results.whale);
  assert(results.whale.completed&&results.whale.hull===1&&results.whale.moved>10,'actual ship movement evades charge');
  results.passages=[];
  for (const id of ['corryvreckan','maelstrom','charybdis','sirens','umibozu','cape-horn']) {
    const result=await page.evaluate(async id=>{
      const g=window.saltstead, {zoneOf}=await import('/src/legendfx.js');
      const {seaLeg}=await import('/src/sea-clearance.js');
      window.storyStage(id); const c=zoneOf(id), rim=['corryvreckan','maelstrom','charybdis'].includes(id);
      const a=rim?0:Array.from({length:16},(_,i)=>i*Math.PI/8).find(a=>seaLeg(c.x+Math.sin(a)*c.r,c.z+Math.cos(a)*c.r,c.x-Math.sin(a)*c.r*1.1,c.z-Math.cos(a)*c.r*1.1,12));
      if(a===undefined)return {id,completed:false,reason:'No sailable crossing'};
      g.ship.x=c.x+Math.sin(a)*c.r*(rim?.75:.9);g.ship.z=c.z+Math.cos(a)*c.r*(rim?.75:.9);g.ship.yaw=rim?Math.PI/2:a+Math.PI;
      g.geoClock=0;g.mode='helm';g.anchorDown=false;g.oars=true;g.ship.trim=.45;
      let frames=0;
      for(;frames<24000&&!g.story.completed.includes(id)&&!g.aground;frames++) {
        const dx=g.ship.x-c.x,dz=g.ship.z-c.z,r=Math.hypot(dx,dz);
        const correction=(c.r*.75-r)*.025;
        const desired=rim?Math.atan2(dz/r+dx/r*correction,-dx/r+dz/r*correction):a+Math.PI;
        const error=Math.atan2(Math.sin(desired-g.ship.yaw),Math.cos(desired-g.ship.yaw));
        g.keys.clear(); if(Math.abs(error)>.015)g.keys.add(error>0?'KeyD':'KeyA');
        window.storyFrames(1);
      }
      g.keys.clear();return {id,completed:g.story.completed.includes(id),seconds:frames*.05,
        grounded:g.aground,progress:g.storyRuntime.runtime.current,hull:g.hull.hull,rig:g.hull.rig};
    },id);
    console.log('Passage',result);results.passages.push(result);
    assert(result.completed,`${id} objective completes through actual sailing/helm input`);
  }
  results.finale=await page.evaluate(()=>{
    const g=window.saltstead;window.storyStage('davy-jones');window.storyFrames(3);
    const gold=g.gold;g.bankTreasure();const xp=g.story.xp;g.bankTreasure();
    return {completed:g.story.completed.includes('davy-jones'),banked:g.banked,gold,xp,sameXP:g.story.xp===xp};
  });
  assert(results.finale.completed&&results.finale.banked>=1000&&results.finale.sameXP);
  results.persistence=await page.evaluate(async()=>{
    const g=window.saltstead; await g.persist();
    const {loadGame}=await import('/src/save.js');const save=await loadGame();
    return {same:JSON.stringify(save.story)===JSON.stringify(g.story),dives:save.diveCounts};
  });
  assert(results.persistence.same&&results.persistence.dives['plate-fleet']===1&&results.persistence.dives.ryugu===1);
  assert.deepEqual(errors,[]);writeFileSync('media/legend-playability.json',JSON.stringify({results,errors},null,2));
  console.log(JSON.stringify(results,null,2));
} finally {await browser.close();}
