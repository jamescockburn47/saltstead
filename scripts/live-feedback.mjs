import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('media', { recursive: true });
const url=process.argv[2] || 'http://127.0.0.1:5199';
const live=url.startsWith('https:'), tag=live?'production':'local';
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:900},args:['--enable-gpu']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const errors=[], reports=[];
try {
  const page=await browser.newPage(); page.on('pageerror',e=>errors.push(e.message));
  // Submission contract is exercised without filing artificial reports in the
  // user's ledger. Production reachability is probed separately with invalid input.
  let fail=true;
  await page.setRequestInterception(true);
  page.on('request',async request=>{
    if(request.url().endsWith('/dash/feedback')) {
      const body=JSON.parse(request.postData()||'{}');
      if(!body.message?.startsWith('Feedback isolation test')) return request.respond({status:200,contentType:'application/json',body:'{"ok":true}'});
      reports.push(body); await wait(200);
      await request.respond({status:fail?503:200,contentType:'application/json',body:JSON.stringify(fail?{ok:false,err:'Test ledger unavailable'}:{ok:true,msg:'Test receipt'})});
    } else await request.continue();
  });
  await page.goto(url,{waitUntil:'networkidle2'});
  await page.click('#btnguest'); await page.click('#btnnew'); await page.select('#startport','hong-kong'); await page.click('#btnpirate');
  await page.waitForFunction(()=>window.saltstead?.startingPort==='hong-kong');
  await page.click('#briefingclose');
  await page.waitForSelector('#feedbackbtn',{visible:true});
  await page.screenshot({path:`media/feedback-${tag}-sailing.png`});
  async function inspect(mode) {
    await page.keyboard.down('KeyW'); await page.click('#feedbackbtn'); await page.keyboard.up('KeyW');
    assert(await page.evaluate(()=>!window.saltstead.keys.size&&!window.saltstead.adventure.keys.size));
    const state=()=>page.evaluate(()=>{
      const g=window.saltstead,a=g.adventure;
      return {t:g.t,x:g.ship.x,z:g.ship.z,anchor:g.anchorDown,zoom:g.cam.targetDist,
        map:g.maps.worldOpen,story:g.storyUI.open,active:a.active,elapsed:a.battle?.elapsed||0,
        px:a.player?.x||0,pz:a.player?.z||0,hp:a.player?.hp||0,weapon:a.player?.weapon||'',order:a.battle?.order||''};
    });
    const before=await state();
    await page.type('#fbmsg',`Feedback isolation test: ${mode} wasd eqfmrhbtnloikpvxyz 123.`);
    await page.focus('#fbemail'); await page.keyboard.type('f2-test@example.invalid');
    await page.focus('#fbsend');
    for(const code of ['KeyM','KeyQ','KeyE','KeyF','KeyH','F2','Digit2','ArrowLeft'])await page.keyboard.press(code);
    await page.mouse.wheel({deltaY:300}); await wait(300);
    assert.deepEqual(await state(),before,mode+': typing/buttons/wheel cannot move, fight, zoom or open overlays');
    await page.focus('#fbclose'); await page.keyboard.press('Tab');
    assert(await page.evaluate(()=>document.getElementById('feedback').contains(document.activeElement)));
    await page.screenshot({path:`media/feedback-${tag}-${mode}-dialog.png`});
    if(mode==='sea') {
      const count=reports.length;
      await page.evaluate(()=>{document.getElementById('fbsend').click();document.getElementById('fbsend').click();});
      await page.waitForFunction(()=>document.getElementById('fberr').textContent==='Test ledger unavailable');
      assert.equal(reports.length,count+1,'duplicate click sends only once');
      assert((await page.$eval('#fbmsg',e=>e.value)).includes('Feedback isolation test'),'failure retains draft');
      fail=false; await page.click('#fbsend'); await page.waitForFunction(()=>document.getElementById('fbok').textContent==='Test receipt');
      assert.equal(await page.$eval('#fbmsg',e=>e.value),'');
      assert.equal(reports.at(-1).context.page,'at-sea');
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval('#feedback',e=>e.style.display),'none');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'feedbackbtn');
  }
  await inspect('sea');
  const anchor=await page.evaluate(()=>window.saltstead.anchorDown); await page.keyboard.press('KeyQ');
  assert.equal(await page.evaluate(()=>window.saltstead.anchorDown),!anchor,'controls resume');
  await page.evaluate(()=>window.saltstead.adventure.ashore({id:'hong-kong',name:'Hong Kong'}));
  await inspect('town');
  await page.evaluate(()=>{
    const g=window.saltstead;g.adventure.leave();g.crew=4;
    const id=g.merchants.spawnEscort(g.ship.x+18,g.ship.z,0,'raider');
    g.boardable={id,m:g.merchants.live.get(id).m,dist:18};g.boardPrize(false,true);
  });
  await page.locator('button::-p-text(Fight)').click();
  await page.waitForFunction(()=>window.saltstead.adventure.battle.phase==='boarding');
  await inspect('boarding');
  assert.deepEqual(errors,[]);
  writeFileSync(`media/feedback-${tag}.json`,JSON.stringify({url,reports:reports.map(r=>({page:r.context.page,message:r.message})),errors,passed:['guest Hong Kong start','sea/town/boarding pause and input isolation','held key clearing','failure draft retention','duplicate send guard','focus and resume']},null,2));
  console.log('PASS feedback real browser:',tag,'guest entry, sea/town/boarding, typing, focus, pause, submission errors/retry, no leaked shortcuts');
} finally {await browser.close();}
