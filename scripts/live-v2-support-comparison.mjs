import puppeteer from 'puppeteer';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='media/v2-support-comparison',results=[];mkdirSync(out,{recursive:true});
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:900},args:['--enable-gpu']});
try{for(const request of ['provisions','assistance']){
 const context=await browser.createBrowserContext(),page=await context.newPage();
 await page.evaluateOnNewDocument(()=>{const Native=window.WebSocket;window.WebSocket=class extends Native{constructor(url,protocols){super(url,protocols);if(protocols==='vite-hmr')this.close();}};});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});await page.click('#btnguest');await page.click('#btnnew');await page.click('#btnnavy');await page.click('.home-card');await page.waitForFunction(()=>!!window.saltstead);await page.click('#briefingclose');
 const fixture=await page.evaluate(async()=>{
  const g=saltstead,{latLonToWorld}=await import('/src/earth.js'),{hullById}=await import('/src/shipyard.js');
  g.renderer.setAnimationLoop(null);const render=g.renderer.render.bind(g.renderer);window.drawProbe=false;g.renderer.render=(...a)=>{if(window.drawProbe)render(...a);};
  g.setHull(hullById('brig'));g.crew=10;g.gold=120;g.mode='walk';g.portui.hide();g.commandDesk.hide();g.anchorDown=true;g.course=null;g.route=null;g.helmStopped=false;g.geoClock=0;g.encounterClock=1e9;
  Object.assign(g.ship,latLonToWorld(20,-40),{yaw:0,speed:0,rudder:0});g.hull={hull:.65,rig:.55};g.captaincy.state.crew={tired:4,wounded:2};Object.assign(g.captaincy.state.stores,{food:8,water:8,repair:4});
  for(const e of g.merchants.live.values())g.scene.remove(e.group);g.merchants.live.clear();
  const spawn=(id,type,profile,x,z,more={})=>g.merchants.spawn({id,type,profile,x:g.ship.x+x,z:g.ship.z+z,yaw:0,speed:0,...more});
  spawn('support-donor','navy','navy-storeship',400,0);spawn('support-patrol','navy','navy-corvette',650,0);spawn('support-threat','raider','pirate-cutter',0,450,{role:'hostile',missionForce:true});
  window.supportEvents=[];const say=g.say.bind(g);g.say=(text,s)=>{if(window.supportEvents.at(-1)?.text!==text)window.supportEvents.push({t:g.t,text});return say(text,s);};
  g.v2.observeClock=0;g.last=performance.now()-50;g.frame();return {ship:g.ship,cap:g.captaincy.report(),hull:g.hull};
 });
 await page.$eval('#briefingclose',e=>e.click());await page.keyboard.press('KeyG');await page.screenshot({path:`${out}/navy-${request}-choice.png`});
 const signalled=await page.evaluate(kind=>saltstead.signals.request(kind,{...saltstead.v2.signalContext(),targetId:'support-threat'}),request);await page.keyboard.press('KeyG');
 const samples=[];for(let n=0;n<36;n++){
  const s=await page.evaluate(()=>{const g=saltstead;for(let i=0;i<200&&!g.adventure.active;i++){g.last=performance.now()-50;g.frame();}return {t:g.t,condition:{...g.hull},cap:g.captaincy.report(),view:g.signals.view(),port:g.port,adventure:g.adventure.active,ships:[...g.merchants.live.values()].filter(e=>e.m.id.startsWith('support-')).map(e=>({id:e.m.id,x:e.m.x,z:e.m.z,distance:Math.hypot(e.m.x-g.ship.x,e.m.z-g.ship.z),condition:e.dmg,sunk:e.sinkT!=null,stores:e.m.stocks})),events:window.supportEvents.splice(0)};});samples.push(s);
  if(n===11||s.adventure){await page.evaluate(()=>{window.drawProbe=true;saltstead.last=performance.now()-50;saltstead.frame();window.drawProbe=false;});await page.screenshot({path:`${out}/navy-${request}-underway.png`});}
  if(s.adventure||s.condition.hull<=.1||!s.ships.some(e=>e.id==='support-threat'&&!e.sunk))break;
 }
 results.push({request,method:'Controlled damaged brig with 10 hands, storeship400m,patrol650m,pirate450m. Anchored initially. Real main-loop movement/guns/signals/weather and generated traffic retained; random encounter spawner delayed. Fixed50mssteps accelerate time. No player firing or aid granted.',fixture,signalled,samples,errors});
 writeFileSync(`${out}/navy-support.json`,JSON.stringify(results,null,2));console.log(request,JSON.stringify({signalled,t:samples.at(-1)?.t,hull:samples.at(-1)?.condition,view:samples.at(-1)?.view,adventure:samples.at(-1)?.adventure,ships:samples.at(-1)?.ships}));await context.close();
}}finally{await browser.close();}
