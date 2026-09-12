// Staged arrival/photographer lens; actual scenery, monster and ocean renderer.
// These pictures are visual evidence, not proof of completing the objectives.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {LEGENDS} from '../src/legends.js';
mkdirSync('media',{recursive:true});
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:900},args:['--enable-gpu']});
const errors=[],rows=[];
try {
  const page=await browser.newPage(); page.on('pageerror',e=>{errors.push(e.message); console.error(e.stack);});
  await page.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});
  await page.type('#invitename','LegendSurvey'); await page.click('#btnguest');
  await page.waitForSelector('#btnnew',{visible:true}); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate',{visible:true}); await page.click('#btnpirate');
  await page.waitForFunction(()=>!!window.saltstead);
  await page.evaluate(()=>document.getElementById('briefingclose').click());
  const filter=process.argv[3]?.split(',');
  for(const l of LEGENDS.filter(l=>l.kind!=='haven'&&(!filter||filter.includes(l.id)))) {
    await page.evaluate(async id=>{
      const {legendSite}=await import('/src/legend-sites.js');
      const {DAY_LENGTH}=await import('/src/skymath.js');
      const g=window.saltstead,p=legendSite(id);
      if(g.adventure.active) g.adventure.leave();
      g.ship.x=p.x; g.ship.z=p.z+35; g.ship.speed=0; g.ship.trim=0;
      g.anchorDown=true; g.geoClock=0; g.helmRoute=null;
      g.kraken=null; g.dragon=null; g.krakenDone=false; g.krakenVisit=false; g.dragonVisit=false;
      g.dayStart=DAY_LENGTH*.57-g.t; g.weatherLock={state:'clear',gloom:0};
      const whirl=['corryvreckan','maelstrom','charybdis'].includes(id);
      g.photoCam={x:p.x+(whirl?150:63),y:whirl?210:31,z:p.z+(whirl?330:93),lookAt:{x:p.x,y:whirl?0:8,z:p.z-4}};
    },l.id);
    await page.waitForFunction(id=>window.saltstead.legendFx.sites.current?.id===id,{},l.id);
    await new Promise(r=>setTimeout(r,1300));
    if(['dragons-wales','roc'].includes(l.id)) {
      await page.waitForFunction(()=>window.saltstead.dragon?.state==='stoop',{timeout:30000});
      await page.evaluate(()=>{
        const g=window.saltstead,p=g.monsterFx.dragon.group.position;
        g.photoCam={x:p.x+42,y:p.y+14,z:p.z+58,lookAt:{x:p.x,y:p.y,z:p.z}};
      });
    }
    if(['kraken-deep','leviathan'].includes(l.id)) {
      await page.waitForFunction(()=>window.saltstead.kraken?.state==='gripping',{timeout:20000});
      await page.evaluate(()=>{
        const g=window.saltstead;
        g.photoCam={x:g.ship.x+32,y:17,z:g.ship.z+42,lookAt:{x:g.ship.x+7,y:6,z:g.ship.z}};
      });
    }
    if(l.id==='flying-dutchman') {
      await page.evaluate(async()=>{
        const {DAY_LENGTH}=await import('/src/skymath.js');
        const g=window.saltstead; g.dayStart=DAY_LENGTH*6.92-g.t;
      });
      await page.waitForFunction(()=>!!window.saltstead.legendFx.dutchman,{timeout:10000});
      await page.evaluate(()=>{
        const g=window.saltstead,p=g.legendFx.dutchman;
        g.photoCam={x:p.x+36,y:16,z:p.z+42,lookAt:{x:p.x,y:5,z:p.z}};
      });
    }
    if(l.id==='white-whale') await page.evaluate(()=>{
      const g=window.saltstead,p=g.whaleChallenge;
      if(p&&p.phase!=='idle') g.photoCam={x:p.x+36,y:15,z:p.z+48,lookAt:{x:p.x,y:2,z:p.z}};
    });
    await new Promise(r=>setTimeout(r,100));
    const result=await page.evaluate(()=>{
      const g=window.saltstead,s=g.legendFx.sites.current; let meshes=0,vertices=0;
      s.root.traverse(o=>{if(o.isMesh){meshes++;vertices+=o.geometry.attributes.position.count;}});
      return {id:s.id,meshes,vertices,calls:g.renderer.info.render.calls,textures:g.renderer.info.memory.textures,
        activeZone:g.zone?.legend.id,kraken:g.kraken?.state,dragon:g.dragon?.state};
    });
    assert.ok(result.meshes>0&&result.vertices>100,`${l.id} has a real scene`);
    await page.screenshot({path:`media/legend-${l.id}.png`}); rows.push(result);
    console.log(l.id,result.meshes,result.activeZone);
  }
  assert.equal(errors.length,0,errors.join('\n'));
  writeFileSync(`media/legend-visual-audit${filter?'-revision':''}.json`,JSON.stringify({rows,errors,staging:'Arrival, daylight and lens only. No objective completion claimed.'},null,2));
} finally {await browser.close();}
