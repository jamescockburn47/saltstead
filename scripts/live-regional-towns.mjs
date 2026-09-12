// Actual Adventure scenes; fixture placement selects each district, then normal frames render it.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('media',{recursive:true});
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:900},args:['--enable-gpu']});
const errors=[], evidence=[];
try {
  const page=await browser.newPage(); page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});
  await page.type('#invitename','RegionalPorts'); await page.click('#btnguest');
  await page.waitForSelector('#btnnew',{visible:true}); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate',{visible:true}); await page.click('#btnpirate');
  await page.waitForFunction(()=>!!window.saltstead);
  await page.evaluate(()=>document.getElementById('briefingclose')?.click());
  for (const id of ['port-royal','nassau','havana','bristol','cape-town','hong-kong','canton','macao','nagasaki','osaka','bombay','cochin','madras','surat','calcutta','colombo','batavia','malacca','hoi-an','manila']) {
    await page.evaluate(async id=>{
      const {portDestination}=await import('/src/port-voyage.js');
      const a=window.saltstead.adventure;if(a.active)a.leave();
      if(!a.ashore(portDestination(id)))throw new Error(`Cannot enter ${id}`);
      Object.assign(a.player,{x:0,z:2});a.yaw=0;a.pitch=.02;
    },id);
    await new Promise(r=>setTimeout(r,350));
    const stats=await page.evaluate(()=>({calls:window.saltstead.renderer.info.render.calls,triangles:window.saltstead.renderer.info.render.triangles,
      textures:window.saltstead.renderer.info.memory.textures,services:window.saltstead.adventure.layout.services.length}));
    assert.equal(stats.services,6);console.log(id,stats);
    const path=`media/regional-${id}.png`;await page.screenshot({path});evidence.push({id,path,stats});
  }
  await page.evaluate(()=>{const a=window.saltstead.adventure;a.yaw=Math.PI;});
  await new Promise(r=>setTimeout(r,250));await page.screenshot({path:'media/regional-waterfront.png'});
  // Hong Kong's actual service buttons: trade a local cargo, save, then use the tender.
  await page.evaluate(async()=>{
    const {portDestination}=await import('/src/port-voyage.js');const g=window.saltstead;
    g.adventure.leave();g.warden=true;g.goTo('Hong Kong');g.gold=200;g.adventure.ashore(portDestination('hong-kong'));
    const s=g.adventure.layout.services.find(s=>s.id==='market');Object.assign(g.adventure.player,{x:s.x,z:s.z});
  });
  await page.keyboard.press('KeyE');
  await page.locator('button::-p-text(Buy tea)').click();
  await page.waitForFunction(()=>window.saltstead.cargo.tea===1&&!window.saltstead.adventure.ui.busy);
  const paid=await page.evaluate(()=>window.saltstead.gold);assert.ok(paid<200);
  await page.screenshot({path:'media/regional-hong-kong-market.png'});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{const a=window.saltstead.adventure,s=a.layout.services.find(s=>s.id==='inn');Object.assign(a.player,{x:s.x,z:s.z});});
  await page.keyboard.press('KeyE');await page.locator('button::-p-text(Rest & save checkpoint)').click();
  await page.waitForFunction(()=>window.saltstead.checkpointName.startsWith('Hong Kong')&&!window.saltstead.adventure.ui.busy);
  assert.equal(await page.evaluate(()=>window.saltstead.checkpoint.cargo.tea),1);
  await page.screenshot({path:'media/regional-hong-kong-save.png'});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>Object.assign(window.saltstead.adventure.player,{x:0,z:-8}));await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>!window.saltstead.adventure.active);
  await page.evaluate(async()=>{
    const {harbourLayout}=await import('/src/harbour.js'),{portDestination}=await import('/src/port-voyage.js');
    const g=window.saltstead,l=harbourLayout(portDestination('hong-kong'));
    g.harbours.update(g.ship.x,g.ship.z);
    g.photoCam={x:l.quay.x-l.dir.x*115,y:20,z:l.quay.z-l.dir.z*115,lookAt:{x:l.quay.x,y:6,z:l.quay.z}};
  });
  await new Promise(r=>setTimeout(r,650));await page.screenshot({path:'media/regional-hong-kong-seafront.png'});
  assert.deepEqual(errors,[]);writeFileSync('media/regional-towns.json',JSON.stringify({evidence,errors},null,2));
  writeFileSync('media/regional-ports.html',`<!doctype html><meta charset="utf-8"><title>Saltstead — regional ports</title><style>body{margin:0;padding:32px;background:#101b20;color:#ded9c9;font:16px system-ui}main{max-width:1500px;margin:auto}h1{font:40px Georgia}p{max-width:900px;line-height:1.6}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(520px,1fr));gap:24px}figure{margin:0}img{width:100%;border:1px solid #526268}figcaption{padding:10px 0;text-transform:capitalize}</style><main><h1>Ports of the eastern seas</h1><p>Actual game captures of all twenty walkable districts. Procedural regional architecture, working clothes, harbour craft and different civic landmarks. These are fictionalised sailing-age districts, not surveyed reconstructions.</p><div class="grid">${evidence.map(e=>`<figure><a href="regional-${e.id}.png"><img loading="lazy" src="regional-${e.id}.png"></a><figcaption>${e.id.replaceAll('-',' ')}</figcaption></figure>`).join('')}</div><h2>Starting harbours and working port services</h2><div class="grid">${[['eastern-start-selector.png','Optional starting harbours'],['regional-hong-kong-market.png','Hong Kong tea market — purchase verified'],['regional-hong-kong-save.png','Hong Kong inn — checkpoint verified'],['regional-hong-kong-seafront.png','Hong Kong sea approach — same regional architecture']].map(([file,label])=>`<figure><a href="${file}"><img loading="lazy" src="${file}"></a><figcaption>${label}</figcaption></figure>`).join('')}</div></main>`);
  console.log(`Rendered ${evidence.length} regional districts without browser errors.`);
} finally {await browser.close();}
