import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
mkdirSync('media/skill-eval-2026-09-13/entry',{recursive:true});
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1600,height:1000},args:['--enable-gpu']});
const errors=[],evidence=[];
try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});
  await page.click('#btnguest');await page.waitForSelector('#btnnew',{visible:true});await page.click('#btnnew');
  await page.screenshot({path:'media/skill-eval-2026-09-13/entry/01-factions.png'});
  await page.click('#btnpirate');await page.waitForSelector('.home-card',{visible:true});
  await page.screenshot({path:'media/skill-eval-2026-09-13/entry/02-havens.png'});
  await page.click('.home-card');await page.waitForFunction(()=>!!window.saltstead,{timeout:20000});
  await page.$eval('#briefingclose',e=>e.click());
  evidence.push(await page.evaluate(()=>({home:saltstead.career.home,stores:saltstead.captaincy.report(),career:saltstead.career})));
  await page.keyboard.press('KeyH');await page.waitForSelector('#captain-desk:not([hidden])');
  assert.match(await page.$eval('.desk-page',e=>e.textContent),/The next passage/);
  await page.click('[data-tab="stores"]');await page.screenshot({path:'media/skill-eval-2026-09-13/entry/03-stores.png'});
  await page.click('[data-tab="career"]');await page.screenshot({path:'media/skill-eval-2026-09-13/entry/04-command.png'});
  await page.keyboard.press('Escape');
  await page.evaluate(async()=>{
    const g=saltstead;g.renderer.setAnimationLoop(null);g.persist=async()=>{};
    const {hullById}=await import('/src/shipyard.js');g.setHull(hullById('brig'));g.crew=8;
    g.ship.speed=0;g.anchorDown=true;g.encounterClock=99999;g.goBelow();g.cam.yaw=0;g.cam.pitch=.02;
    g.last=performance.now()-20;g.frame();
  });
  await page.screenshot({path:'media/skill-eval-2026-09-13/entry/05-companionway.png'});
  await page.evaluate(()=>{const g=saltstead,s=g.shipFrame.scale;g.cap.x=.3*s;g.cap.z=-2.1*s;g.cam.pitch=.12;g.last=performance.now()-20;g.frame();});
  await page.screenshot({path:'media/skill-eval-2026-09-13/entry/06-cabin.png'});
  await page.keyboard.press('KeyE');assert(await page.evaluate(()=>saltstead.commandDesk.open),'station E opens captain desk');
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{const g=saltstead,s=g.shipFrame.scale;g.cap.x=0;g.cap.z=-.5*s;g.cam.yaw=Math.PI;g.cam.pitch=.06;g.last=performance.now()-20;g.frame();});
  await page.screenshot({path:'media/skill-eval-2026-09-13/entry/07-hold.png'});
  const phoneContext=await browser.createBrowserContext();const phone=await phoneContext.newPage();await phone.setViewport({width:390,height:844});
  phone.on('pageerror',e=>errors.push(e.message));
  await phone.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});
  await phone.click('#btnguest');await phone.waitForSelector('#btnnew',{visible:true});await phone.click('#btnnew');
  await phone.$eval('#btnnavy',e=>e.scrollIntoView({block:'center'}));
  await phone.screenshot({path:'media/skill-eval-2026-09-13/entry/09-mobile-factions.png'});
  await phone.click('#btnnavy');await phone.waitForSelector('.home-card',{visible:true});
  await phone.$eval('.home-card',e=>e.scrollIntoView({block:'center'}));
  await phone.screenshot({path:'media/skill-eval-2026-09-13/entry/10-mobile-homes.png'});
  await phone.click('.home-card');await phone.waitForFunction(()=>!!window.saltstead,{timeout:20000});
  await phone.$eval('#briefingclose',e=>e.click());await phone.click('#captain-desk-open');await phone.waitForSelector('#captain-desk:not([hidden])');
  for(const tab of ['voyage','stores','crew','work','research','career','ports']){
    await phone.$eval(`[data-tab="${tab}"]`,e=>e.scrollIntoView({block:'nearest',inline:'center'}));
    await phone.click(`[data-tab="${tab}"]`);
    const bounds=await phone.$eval('.desk-page',e=>({width:e.clientWidth,content:e.scrollWidth,book:document.querySelector('.desk-book').getBoundingClientRect().width}));
    assert(bounds.content<=bounds.width+1 && bounds.book<=390,`Mobile ${tab} must not overflow horizontally`);
  }
  await phone.click('[data-tab="stores"]');await phone.screenshot({path:'media/skill-eval-2026-09-13/entry/11-mobile-stores.png'});
  assert.deepEqual(errors,[]);writeFileSync('media/skill-eval-2026-09-13/entry/evidence.json',JSON.stringify(evidence,null,2));console.log('V2 entry, stores, command and interior interaction passed');
}finally{await browser.close();if(errors.length)console.error(errors);}
