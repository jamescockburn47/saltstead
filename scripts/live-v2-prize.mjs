import {closeAndGrapple,fightPrize} from './lib/prize-play-driver.mjs';
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
const dir='media/v2-prize',runs=`${dir}/runs`;mkdirSync(runs,{recursive:true});
const stamp=date=>date.toISOString().replaceAll(':','-').replace(/\.\d{3}Z$/,'Z');
if(existsSync(`${dir}/voyage.json`)){
 const prior=readFileSync(`${dir}/voyage.json`,'utf8');
 writeFileSync(`${runs}/${stamp(statSync(`${dir}/voyage.json`).mtime)}.json`,prior);
}
const runId=stamp(new Date());
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:900},args:['--enable-gpu']});
const evidence={method:'Fresh ordinary pirate start. Real game frame/physics/weather/traffic/encounters. 50ms fixed steps accelerate waiting; render calls sampled for screenshots. No gold, hull, crew, enemy condition or progress granted.',events:[],states:[],errors:[]};
const page=await browser.newPage();
// Vite edits from parallel workers must not reload a voyage mid-proof.
await page.evaluateOnNewDocument(()=>{const Native=window.WebSocket;window.WebSocket=class extends Native{constructor(url,protocols){super(url,protocols);if(protocols==='vite-hmr')this.close();}};});
page.on('pageerror',e=>evidence.errors.push(e.message));
const persist=()=>{const json=JSON.stringify(evidence,null,2);writeFileSync(`${dir}/voyage.json`,json);writeFileSync(`${runs}/${runId}.json`,json);};
async function clickText(selector,text){const found=await page.evaluate(({selector,text})=>{const b=[...document.querySelectorAll(selector)].find(b=>b.textContent.includes(text)&&!b.disabled);if(!b)return false;b.click();return true;},{selector,text});if(!found)throw Error(`Unavailable action: ${text}`);await page.waitForFunction(()=>!saltstead.commandDesk.busy&&!saltstead.starterTools.ui.busy);}
async function state(label,shot=false){const s=await page.evaluate(()=>{const g=saltstead;return {target:g.career.operation?.spawns.map(s=>g.merchants.live.get(s.id)?.m),pursuit:g.v2.quarryPilot.id,t:g.t,ship:{...g.ship},hull:g.hullId,condition:g.hull,gold:g.gold,crew:g.crew,starter:g.starter,course:g.course,handback:g.handbackMode,helmStopped:g.helmStopped,grounded:g.aground,adventure:g.adventure.active,port:g.port,cap:g.captaincy.report(),career:g.career,toast:g.toast.text,desktab:g.commandDesk.tab,mode:g.mode,visibleShips:g.merchants.sails().length};});evidence.states.push({label,...s});persist();console.log(label,JSON.stringify({t:s.t,hull:s.hull,gold:s.gold,crew:s.crew,starter:s.starter.stage,course:!!s.course,helm:s.helmStopped,toast:s.toast}));if(shot){await page.evaluate(()=>{window.playDraw=true;saltstead.last=performance.now()-50;saltstead.frame();window.playDraw=false;});await page.screenshot({path:`${dir}/${label}.png`});}return s;}
async function advance(seconds,until=null){for(let n=0;n<Math.ceil(seconds/20);n++){const r=await page.evaluate(({frames,until})=>{const g=saltstead;for(let i=0;i<frames;i++){if(g.adventure.active||g.aground||(until==='return'&&g.starter.stage==='return')||(until==='arrival'&&g.helmStopped)||(until==='port'&&g.portui.open)||(until==='clear'&&!g.harbourPilot?.active))break;g.last=performance.now()-50;g.frame();}return {t:g.t,stop:g.adventure.active||g.aground||(until==='return'&&g.starter.stage==='return')||(until==='arrival'&&g.helmStopped)||(until==='port'&&g.portui.open)||(until==='clear'&&!g.harbourPilot?.active),events:window.playEvents.splice(0)};},{frames:Math.min(400,Math.round((seconds-n*20)*20)),until});evidence.events.push(...r.events);if(r.stop)break;}persist();}
let failed=false;
try{
 await page.goto(process.argv[2]||'http://127.0.0.1:5199',{waitUntil:'networkidle2'});await page.click('#btnguest');await page.click('#btnnew');await page.click('#btnpirate');await page.click('.home-card');await page.waitForFunction(()=>!!window.saltstead);await page.click('#briefingclose');
 await page.evaluate(()=>{const g=saltstead;g.renderer.setAnimationLoop(null);window.playDraw=false;const render=g.renderer.render.bind(g.renderer);g.renderer.render=(...a)=>{if(window.playDraw)render(...a);};window.playEvents=[];const say=g.say.bind(g);g.say=(text,seconds)=>{if(window.playEvents.at(-1)?.text!==text)window.playEvents.push({t:g.t,text});return say(text,seconds);};});
 await state('01-fresh',true);
 await clickText('.starter-action','accept paid trial');await advance(80,'port');await state('02-paid-trial',true);if(await page.evaluate(()=>saltstead.portui.open))await page.click('#portleave');await advance(80,'clear');await clickText('.starter-action','Plot course');
 await advance(30,'return');await page.keyboard.press('KeyH');await page.click('[data-tab="research"]');await state('03-research-outbound',true);await clickText('.desk-action','chip-log');await page.keyboard.press('Escape');await advance(30,'return');
 await page.keyboard.press('KeyH');await page.click('[data-tab="crew"]');await state('04-crew-outbound',true);await page.keyboard.press('Escape');await advance(600,'return');const out=await state('05-outbound-result',true);
 if(out.starter.stage!=='return')throw Error('Trial did not reach return stage within budget');
 await clickText('.starter-action','Plot return');await advance(650,'arrival');await advance(80,'port');await state('06-return-arrival',true);if(!await page.evaluate(()=>saltstead.portui.open)){await clickText('.starter-action','collect trial pay');await advance(80,'port');}await state('07-trial-paid',true);
 await page.click('#portship');await state('08-earned-cutter',true);await page.click('#briefingclose');
 await page.click('#porthire');await page.click('#porthire');await page.click('#porthire');await state('09-recruited',true);await page.click('#portvictual');await state('09b-victualled',true);
 await page.click('#portorders');await clickText('.desk-action','Accept ·');await state('10-first-orders',true);await clickText('.desk-action','Chart · target');await page.keyboard.press('KeyM');if(await page.evaluate(()=>saltstead.portui.open))await page.click('#portleave');await advance(80,'clear');
 await advance(120,'arrival');await page.keyboard.press('KeyH');await page.click('[data-tab="voyage"]');await state('11-first-quarry',true);await page.click('[data-tab="research"]');await state('12-research-later',true);await page.keyboard.press('Escape');
 await advance(1);await state('13-approach-result',true);
 const approach=await closeAndGrapple(page);evidence.approach=approach;persist();await state('14-grapples',true);assert(approach.boarded,JSON.stringify(approach));
 const battle=await fightPrize(page);evidence.battle=battle;persist();await state('15-deck-outcome',true);assert.equal(battle.status,'won');
 await page.locator('button::-p-text(Secure the prize)').click();await page.waitForFunction(()=>!saltstead.adventure.active);await advance(1);
 assert(await page.evaluate(()=>saltstead.captureable),'ordinary capture window must open');await page.keyboard.press('KeyE');await state('16-prize-astern',true);
 await page.evaluate(()=>{const g=saltstead;g.keys.clear();if(g.mode==='helm')g.toggleTiller();if(g.oars)g.toggleOars();});
 await page.evaluate(async()=>{const {worldToLatLon}=await import('/src/earth.js');const g=saltstead,p=worldToLatLon(g.starter.origin.x,g.starter.origin.z);g.maps.onCourse(p.lat,p.lon);});
 await advance(1600,'arrival');
 // If a patrolling hostile intercepted and boarded on the voyage home, fight off the boarders honestly and finish the passage.
 for(let intercept=0;intercept<2&&await page.evaluate(()=>saltstead.adventure.active);intercept++){
  const defence=await fightPrize(page);evidence.returnDefence=defence;persist();assert.equal(defence.status,'won');
  await page.locator('button::-p-text(Secure the prize)').click();await page.waitForFunction(()=>!saltstead.adventure.active);
  await page.evaluate(async()=>{const {worldToLatLon}=await import('/src/earth.js');const g=saltstead,p=worldToLatLon(g.starter.origin.x,g.starter.origin.z);g.keys.clear();if(g.mode==='helm')g.toggleTiller();if(g.oars)g.toggleOars();g.maps.onCourse(p.lat,p.lon);});
  await advance(1600,'arrival');
 }
 await state('17-home-arrival',true);for(let tries=0;tries<3&&!await page.evaluate(()=>saltstead.portui.open);tries++){await page.keyboard.press('KeyE');await advance(180,'port');}await page.waitForSelector('#port',{visible:true});await page.click('#portsell');const complete=await state('18-prize-home',true);assert(complete.career.completed.includes('pirate-first-prize'));assert.equal(complete.career.operation.status,'completed');
 assert.deepEqual(evidence.errors,[]);evidence.result='PASS: fresh paid trial, earned cutter, recruited and provisioned, intercepted, fought, captured, returned and delivered first prize.';
}catch(e){failed=true;evidence.result='Stopped at observed obstacle';evidence.obstacle=e.message;console.error(e);try{await state('obstacle',true);}catch{}}
finally{persist();await browser.close();}
if(failed)process.exitCode=1;
