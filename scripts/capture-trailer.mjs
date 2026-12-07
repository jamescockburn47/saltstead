// Actual rendered gameplay, deterministic 30fps: no interpolated/generated game frames.
import puppeteer from 'puppeteer';
import { spawn } from 'node:child_process';
import { mkdirSync,writeFileSync,existsSync } from 'node:fs';
import { once } from 'node:events';
import { resolve } from 'node:path';
const out=resolve('media/trailer-90');mkdirSync(out,{recursive:true});
const only=process.argv[2],preview=process.argv.includes('--preview');
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1920,height:1080,deviceScaleFactor:1},args:['--enable-gpu','--force-color-profile=srgb']});
try {
  const page=await browser.newPage();page.setDefaultTimeout(60000);const errors=[];
  // Freeze the isolated shoot against dev-server hot reload while editing the cut.
  await page.evaluateOnNewDocument(()=>{
    const Native=window.WebSocket;
    window.WebSocket=class extends Native {
      constructor(url,protocols){
        if(String(url).includes('5199'))return {addEventListener(){},removeEventListener(){},send(){},close(){},readyState:1};
        super(url,protocols);
      }
    };
  });
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await page.goto('http://127.0.0.1:5199',{waitUntil:'networkidle2'});
  await page.click('#btnguest');await page.click('#btnnew');await page.click('#btnpirate');
  await page.waitForFunction(()=>!!window.saltstead);await page.click('#briefingclose');
  await page.addStyleTag({content:`
    body> :not(#app):not(#adventure):not(#film):not(#briefing):not(#port){display:none!important}
    #briefing{display:none!important}#adventure .adventure-hint,#adventure .adventure-touch{display:none!important}
    #adventure .adventure-status{top:70px;font-size:15px;opacity:.85}#adventure .adventure-focus{top:70px}
    #film{position:fixed;inset:0;z-index:1100;pointer-events:none;color:#fff9e9;font-family:Arial,sans-serif}
    #film:before,#film:after{content:'';position:absolute;left:0;right:0;height:48px;background:#071116}#film:before{top:0}#film:after{bottom:0}
    #film .brand{position:absolute;top:16px;left:62px;font-size:15px;letter-spacing:6px;color:#dfc17e}
    #film .counter{position:absolute;top:16px;right:62px;font-size:13px;letter-spacing:3px;color:#b4c4ca}
    #film .caption{position:absolute;bottom:96px;left:76px;padding:20px 30px 20px 24px;border-left:4px solid #d8b25c;background:linear-gradient(90deg,#071116e8,#07111680 80%,transparent);max-width:1500px}
    #film h1{font: bold 48px Georgia,serif;letter-spacing:2px;margin:0 0 12px;text-shadow:0 2px 5px #000}
    #film p{font-size:23px;margin:0;letter-spacing:1px;color:#e9ddbd;text-shadow:0 2px 4px #000}
    body[data-shot='12-upgrade'] #film .caption,body[data-shot='11-trade'] #film .caption{bottom:65px}
  `});
  await page.evaluate(async()=>{
    window.film=await import('/scripts/trailer-scenes.mjs');window.film.init();
    const el=document.createElement('div');el.id='film';el.innerHTML='<div class="brand">SALTSTEAD</div><div class="counter"></div><div class="caption"><h1></h1><p></p></div>';document.body.append(el);
  });
  const shots=await page.evaluate(()=>window.film.shots),evidence=[];
  for(let n=0;n<shots.length;n++) {
    const [id,seconds,title,subtitle]=shots[n];if(only&&!only.split(',').some(p=>id.startsWith(p)))continue;
    console.log('STAGE',id);
    const staged=await page.evaluate(async({id,title,subtitle,n})=>{
      const result=await window.film.stage(id);
      document.querySelector('#film h1').textContent=title;document.querySelector('#film p').textContent=subtitle;
      document.querySelector('#film .counter').textContent=`GAMEPLAY FILM  /  ${String(n+1).padStart(2,'0')}`;
      return result;
    },{id,title,subtitle,n});
    if(id.match(/06-|07-|08-/)&&!staged.ready) {
      await page.locator('button::-p-text(Fight)').click();
      await page.waitForFunction(()=>window.saltstead.adventure.ready);
      // The normal grappling phase plays before this close-combat cut begins.
      await page.evaluate(()=>{for(let i=0;i<110;i++)window.film.tick(0,8,false);});
    }
    const frames=preview?60:seconds*30;
    const target=resolve(out,`${id}${preview?'-preview':''}.mp4`);
    const ff=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','mjpeg','-framerate','30','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',target],{stdio:['pipe','ignore','pipe'],windowsHide:true});
    let log='';ff.stderr.on('data',d=>log+=d);const done=once(ff,'close');
    let last;
    for(let i=0;i<frames;i++) {
      const t=i/30;
      if(id==='11-trade'&&i===45)await page.locator('button::-p-text(Buy tea)').click();
      if(id==='11-trade'&&i===110)await page.evaluate(()=>{const a=window.saltstead.adventure;a.ui.service(a.layout.services.find(s=>s.id==='tavern'));});
      if(id==='11-trade'&&i===150)await page.locator('button::-p-text(Recruit a sailor)').click();
      if(id==='12-upgrade'&&i===50)await page.locator('button::-p-text(Build Cutter)').click();
      last=await page.evaluate(({t,seconds})=>window.film.tick(t,seconds),{t,seconds});
      const buf=await page.screenshot({type:'jpeg',quality:94});
      if(i===0||i===Math.floor(frames/2)||i===frames-1)writeFileSync(resolve(out,`${id}-${i}.jpg`),buf);
      if(!ff.stdin.write(buf))await once(ff.stdin,'drain');
      if(i%90===0)console.log(id,i,'/',frames,JSON.stringify(last));
    }
    ff.stdin.end();const [code]=await done;if(code!==0)throw new Error(log);
    evidence.push({id,seconds:frames/30,last});console.log('SAVED',target);
  }
  writeFileSync(resolve(out,`evidence-${only||'all'}.json`),JSON.stringify({evidence,events:await page.evaluate(()=>window.filmEvents),errors},null,2));
  if(errors.length)throw new Error(errors.join('\n'));
} finally {await browser.close();}
