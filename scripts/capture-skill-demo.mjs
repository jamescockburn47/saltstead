// Owns an isolated browser and unique run directory. No user profile/save is touched.
import puppeteer from 'puppeteer';
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
const mode=process.argv[2]||'scout',only=process.argv[3]||'',url=process.env.SALTSTEAD_URL||'http://127.0.0.1:5199';
const run=process.env.DEMO_RUN||`${new Date().toISOString().replaceAll(':','-').replaceAll('.','-')}-${mode}`;
if(!['scout','trial','capture','audio'].includes(mode))throw Error('Use scout, trial, capture or audio');
if(!/^[a-zA-Z0-9_-]+$/.test(run))throw Error('DEMO_RUN must be a simple directory name');
mkdirSync(resolve('media/skill-demo'),{recursive:true});
const out=resolve('media/skill-demo',run);mkdirSync(out);
const manifest={mode,url: new URL(url).origin,started:new Date().toISOString(),shots:[],errors:[],
  capture:'30 fps offline frames; staged starts, real game updates and consequences',
  audio:'Recorded separately from the game band; no synchronized combat sound effects exist'};
const fingerprint=()=>{
  const hash=createHash('sha256');
  function walk(dir){for(const item of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const path=resolve(dir,item.name);if(item.isDirectory())walk(path);else hash.update(relative(process.cwd(),path)).update(readFileSync(path));}}
  walk(resolve('src'));for(const name of ['index.html','package.json','package-lock.json'])hash.update(readFileSync(name));
  return hash.digest('hex');
};
manifest.sourceHash=fingerprint();manifest.revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const helperHashes=()=>Object.fromEntries(['scripts/capture-skill-demo.mjs','scripts/skill-demo-scenes.mjs','scripts/trailer-scenes.mjs'].map(path=>[path,createHash('sha256').update(readFileSync(path)).digest('hex')]));
manifest.helpers=helperHashes();
mkdirSync(resolve(out,'source-scripts'));
for(const path of Object.keys(manifest.helpers))writeFileSync(resolve(out,'source-scripts',path.split('/').at(-1)),readFileSync(path));
manifest.tools={node:process.version,ffmpeg:execFileSync('ffmpeg',['-version'],{encoding:'utf8',windowsHide:true}).split('\n')[0]};
manifest.dirty=execFileSync('git',['status','--porcelain','--','src','index.html','package.json','package-lock.json'],{encoding:'utf8'}).trim().split('\n');
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1920,height:1080,deviceScaleFactor:1},
  args:['--enable-gpu','--force-color-profile=srgb','--autoplay-policy=no-user-gesture-required']});
let encoder=null,deadline=null;
try{
  const page=await browser.newPage();page.setDefaultTimeout(30000);
  page.on('pageerror',e=>manifest.errors.push(e.message));
  // This guest shoot does not need remote accounts, feedback or NPC chat services.
  await page.setRequestInterception(true);
  page.on('request',request=>{
    const target=new URL(request.url());
    if(target.protocol==='data:'||target.protocol==='blob:')return request.continue();
    if(target.origin!==new URL(url).origin||/^\/(dash|brain)(\/|$)/.test(target.pathname))return request.abort();
    request.continue();
  });
  await page.goto(url,{waitUntil:'networkidle2'});
  await page.click('#btnguest');await page.waitForSelector('#btnnew',{visible:true});await page.click('#btnnew');
  await page.screenshot({path:resolve(out,'entry-factions.jpg'),type:'jpeg',quality:90});
  await page.click('#btnpirate');await page.waitForSelector('.home-card',{visible:true});
  await page.screenshot({path:resolve(out,'entry-havens.jpg'),type:'jpeg',quality:90});
  await page.click('.home-card');await page.waitForFunction(()=>!!window.saltstead);
  await page.click('#briefingclose');
  manifest.entry=await page.evaluate(()=>({faction:saltstead.faction,home:saltstead.career.home,crew:saltstead.crew,hull:saltstead.hullId}));
  if(mode==='audio'){
    const seconds=Number(only)||60;
    if(!Number.isFinite(seconds)||seconds<1||seconds>180)throw Error('Audio duration must be 1–180 seconds');
    const result=await page.evaluate(async seconds=>{
      const m=saltstead.music;m.unlock();await m.ctx.resume();m.setMuted(false);
      saltstead.renderer.setAnimationLoop(null);
      const destination=m.ctx.createMediaStreamDestination();m._limit.connect(destination);
      const parts=[],recorder=new MediaRecorder(destination.stream,{mimeType:'audio/webm;codecs=opus'});
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      let finalizeTimer;
      const done=new Promise((yes,no)=>{recorder.onstop=yes;recorder.onerror=e=>no(Error(e.error?.message||'Audio recorder failed'));
        finalizeTimer=setTimeout(()=>no(Error('Audio recorder timed out')),(seconds+15)*1000);});
      done.catch(()=>{}); // The owning await below propagates the recorder error after the bounded take.
      m._silence=0;
      const timer=setInterval(()=>m.update(.025,{play:true,level:.65,mode:'harbour'},'pirate',6),25);
      recorder.start();
      try{await new Promise(r=>setTimeout(r,seconds*1000));recorder.stop();await done;
        const blob=new Blob(parts,{type:recorder.mimeType});
        const bytes=new Uint8Array(await blob.arrayBuffer());let text='';for(const b of bytes)text+=String.fromCharCode(b);
        return {base64:btoa(text),seconds,tune:m._tune?.name||m._tune?.id,bytes:bytes.length};
      }finally{clearTimeout(finalizeTimer);clearInterval(timer);if(recorder.state!=='inactive')recorder.stop();m._limit.disconnect(destination);destination.stream.getTracks().forEach(t=>t.stop());}
    },seconds);
    writeFileSync(resolve(out,'game-band.webm'),Buffer.from(result.base64,'base64'));delete result.base64;
    manifest.audioResult=result;console.log('AUDIO',JSON.stringify(result));
  }else{
    await page.evaluate(async()=>{window.demo=await import('/scripts/skill-demo-scenes.mjs');window.demo.init();});
    await page.addStyleTag({content:`
      #film-note{position:fixed;bottom:30px;left:40px;z-index:1500;pointer-events:none;color:#fff7e6;
      padding:16px 24px;border-left:3px solid #dabb75;background:linear-gradient(90deg,#081b22f2,#081b22d0 85%,transparent);font:18px/1.5 Arial;max-width:880px}
      #film-note strong{display:block;font:30px/1.25 Georgia;margin-bottom:6px}#film-note small{font:11px Arial;letter-spacing:2px;color:#dabb75}
      #captain-desk{z-index:1200}#captain-desk .desk-book{max-height:84vh;margin-top:0}
      #chatbox,#feedbackbtn,#bug-report,#starter-guide,#briefing,.combat-prompt{visibility:hidden!important}
      body:has(#captain-desk:not([hidden])) #film-note{display:none}
    `});
    await page.evaluate(()=>{const e=document.createElement('div');e.id='film-note';e.innerHTML='<small>SALTSTEAD · SKILL APPLICATION</small><strong></strong><span></span>';document.body.append(e);});
    const shots=await page.evaluate(()=>window.demo.shots);
    for(const shot of shots){
      if(only&&!only.split(',').some(prefix=>shot.id.startsWith(prefix)))continue;
      console.log('STAGE',shot.id);
      await page.evaluate(async shot=>{await window.demo.stage(shot.id);document.querySelector('#film-note strong').textContent=shot.title;document.querySelector('#film-note span').textContent=shot.copy;},shot);
      const frames=mode==='scout'?1:Math.round((mode==='trial'?4:shot.seconds)*30);
      const target=resolve(out,`${shot.id}.mp4`);
      let closed,encoderLog='';
      if(mode!=='scout'){
        encoder=spawn('ffmpeg',['-n','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','mjpeg','-framerate','30','-i','pipe:0',
          '-an','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',target],{stdio:['pipe','ignore','pipe'],windowsHide:true});
        encoder.stderr.on('data',d=>encoderLog+=d);encoder.stdin.on('error',e=>{encoderLog+=e.message;});
        closed=once(encoder,'close');deadline=setTimeout(()=>encoder?.kill(),300000);
        closed.catch(()=>{}); // The owning awaits below propagate spawn/finalization failures.
      }
      for(let i=0;i<frames;i++){
        if(shot.id==='02-cabin'&&i===90)await page.keyboard.press('KeyE');
        if(shot.id==='03-watch'&&i===30)await page.evaluate(()=>{const b=[...document.querySelectorAll('.desk-action')].find(e=>e.textContent.startsWith('Repair parties'));if(!b||b.disabled)throw Error('Repair order unavailable');b.click();});
        if(shot.id==='03-watch'&&i===90)await page.evaluate(()=>{const p=document.querySelector('.desk-page');p.scrollTo({top:p.scrollHeight,behavior:'instant'});});
        if(shot.id==='04-provisions'&&i===30)await page.evaluate(()=>{const b=[...document.querySelectorAll('.desk-action')].find(e=>e.textContent.startsWith('Next leg and reserve'));if(!b||b.disabled)throw Error('Restock action unavailable');b.click();});
        await page.evaluate(t=>window.demo.step(t),i/30);
        const image=await page.screenshot({type:'jpeg',quality:92});
        if(i===0||i===Math.floor(frames/2)||i===frames-1)writeFileSync(resolve(out,`${shot.id}-${i}.jpg`),image);
        if(encoder&&!encoder.stdin.write(image))await Promise.race([once(encoder.stdin,'drain'),closed.then(()=>{throw Error(`Encoder closed early: ${encoderLog}`);})]);
        if(i&&i%120===0)console.log('FRAME',shot.id,i,'/',frames);
      }
      if(encoder){encoder.stdin.end();const[code]=await closed;clearTimeout(deadline);deadline=null;encoder=null;if(code!==0)throw Error(`Encoder failed: ${encoderLog}`);}
      const result=await page.evaluate(()=>window.demo.verify());manifest.shots.push({...shot,frames,consequenceAssessed:mode!=='scout'&&shot.purpose!=='orientation',...result});
      writeFileSync(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2));
      console.log('RESULT',shot.id,JSON.stringify(result));
      if(mode!=='scout'&&!result.pass)throw Error(`${shot.id} did not demonstrate the required consequence`);
    }
  }
  if(manifest.errors.length)throw Error(manifest.errors.join('\n'));
  if(fingerprint()!==manifest.sourceHash)throw Error('Game source changed during recording');
  if(JSON.stringify(helperHashes())!==JSON.stringify(manifest.helpers))throw Error('Capture helpers changed during recording');
  manifest.pass=true;
}catch(error){manifest.pass=false;manifest.failure=error.message;throw error;
}finally{
  clearTimeout(deadline);encoder?.kill();await browser.close();
  manifest.finished=new Date().toISOString();writeFileSync(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2));console.log('OUTPUT',out);
}
