import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
mkdirSync('media',{recursive:true});
const url=process.argv[2]||'http://127.0.0.1:5199', realCode=process.argv[3];
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:1000},args:['--enable-gpu']});
const accounts=new Map(),requests=[],errors=[];
let primary;
let claimGate=null, releaseClaim;
const codeA=realCode||'test-alpha-11',codeB='test-beta-22';
async function pageFor() {
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request',async req=>{
    if(req.url().endsWith('/dash/auth/claim')&&!realCode) {
      const body=JSON.parse(req.postData());requests.push(body);
      if(claimGate) await claimGate;
      await new Promise(r=>setTimeout(r,180));
      let account=accounts.get(body.code), response;
      if(![codeA,codeB].includes(body.code))response={ok:false,error:'No such letter of marque. Check the spelling.'};
      else if(!account&&!body.name)response={ok:false,error:'And your name, captain?'};
      else {
        if(!account){account={name:body.name,acct:body.code===codeA?'alpha':'beta'};accounts.set(body.code,account);}
        else if(body.name)account.name=body.name;
        response={ok:true,...account,token:'test-token',room:'brine',warden:false};
      }
      return req.respond({status:200,contentType:'application/json',body:JSON.stringify(response)});
    }
    if(req.url().includes('/dash/')&&!req.url().endsWith('/dash/auth/claim'))
      return req.respond({status:200,contentType:'application/json',body:'{"ok":true}'});
    return req.continue();
  });
  return page;
}
async function ready(page,id){await page.waitForFunction(id=>{const el=document.getElementById(id);return el&&!el.disabled&&el.getBoundingClientRect().height>0;},{},id);}
async function login(page,code,newPlayer=false,name='Rose',ship='Silver Gull') {
  await ready(page,'btnclaim'); await page.type('#invitecode',code); await page.click('#btnclaim');
  if(newPlayer) {
    await page.waitForSelector('#firstprofile:not([hidden])');
    await page.type('#invitename',name);await page.type('#inviteship',ship);await page.click('#btnclaim');
  }
  await ready(page,'btnnew');assert(await page.$eval('#firstprofile',el=>el.hidden));
}
async function start(page,shipName) {
  await page.click('#btnnew');assert.equal(await page.$eval('#voyageship',e=>e.value),shipName);
  await page.select('#startport','hong-kong'); await page.click('#btnpirate');
  await page.waitForFunction(()=>!!window.saltstead); await page.click('#briefingclose');
}
try {
  const page=await pageFor(); primary=page; await page.goto(url,{waitUntil:'networkidle2'});
  await login(page,codeA,true);await start(page,'Silver Gull');
  assert.equal(await page.evaluate(()=>window.saltstead.shipName),'Silver Gull');
  assert((await page.$eval('#shipname',e=>e.textContent)).includes('Silver Gull'));
  await page.evaluate(async()=>{const g=window.saltstead;g.gold=321;await g.persist();});
  await page.reload({waitUntil:'networkidle2'});await ready(page,'btncontinue');
  assert.equal(await page.$eval('#loginbox',e=>e.style.display),'none','refresh does not ask names');
  await page.click('#btnlogout');await login(page,codeA);
  if(!realCode)assert.equal(requests.at(-1).name,'','return login never renames account');
  assert((await page.$eval('#voyagesummary',e=>e.textContent)).includes('Silver Gull'));
  await page.screenshot({path:`media/login-${realCode?'production':'local'}-return.png`});
  // A refused start retains the existing save and immediately re-enables Continue.
  await page.click('#btnnew');await page.evaluate(()=>{
    const el=document.getElementById('startport');el.add(new Option('Invalid fixture','invalid'));el.value='invalid';
  });await page.click('#btnnavy');await page.waitForFunction(()=>document.getElementById('starterror').textContent.includes('listed departure'));
  assert.equal(await page.$eval('#btncontinue',e=>e.disabled),false);
  await page.click('#btncontinue');await page.waitForFunction(()=>window.saltstead?.gold===321);
  assert.equal(await page.evaluate(()=>window.saltstead.captainName),'Rose');
  if(!realCode) {
    const other=await pageFor();await other.goto(url,{waitUntil:'networkidle2'});await ready(other,'btnlogout');await other.click('#btnlogout');
    await login(other,codeB,true,'Jack','Red Kite');
    assert.equal(await other.$eval('#btncontinue',e=>e.disabled),true,'new code cannot see A voyage');
    await start(other,'Red Kite');await other.evaluate(async()=>{window.saltstead.gold=654;await window.saltstead.persist();});
    // A remains alive while B logs in, then reloads into its own recovery checkpoint.
    await Promise.all([page.waitForNavigation({waitUntil:'networkidle2'}),page.evaluate(async()=>{
      const g=window.saltstead;g.checkpoint=g.snapshot();g.checkpointReturn=true;await g.persist();
      sessionStorage.setItem('saltstead-recovery','1');location.reload();
    })]);
    await page.waitForFunction(()=>window.saltstead?.shipName==='Silver Gull'&&window.saltstead.gold===321);
    assert.equal(await page.evaluate(()=>window.saltstead.auth.acct),'alpha');
    assert.equal(await page.evaluate(()=>window.saltstead.anchorDown),true,'new recovered game is anchored');
    await other.reload({waitUntil:'networkidle2'});await ready(other,'btncontinue');await other.click('#btncontinue');
    await other.waitForFunction(()=>window.saltstead?.gold===654&&window.saltstead.shipName==='Red Kite');
    // Pending claim disables competing login actions; delayed responses cannot
    // replace another profile chosen mid-flight.
    await other.reload({waitUntil:'networkidle2'});await ready(other,'btnlogout');await other.click('#btnlogout');
    await other.type('#invitecode',codeB);
    claimGate=new Promise(resolve=>{releaseClaim=resolve;});
    await other.click('#btnclaim');
    assert(await other.$eval('#btnguest',e=>e.disabled));
    await other.evaluate(()=>document.getElementById('btnguest').dispatchEvent(new Event('click')));
    releaseClaim();claimGate=null;
    await ready(other,'btnnew');assert((await other.$eval('#welcome',e=>e.textContent)).includes('Jack'));
  }
  assert.deepEqual(errors,[]);
  console.log('PASS names/login:',realCode?'real production code':'mock ledger + real browser',
    'first names, code-only return, refresh, local voyage identity, failed-start Continue, isolated accounts/tabs where applicable');
} catch(error) {
  console.error('Login probe failure:',await primary?.evaluate(()=>({
    login:document.getElementById('loginmsg')?.textContent,start:document.getElementById('starterror')?.textContent,
    game:window.saltstead?{captain:window.saltstead.captainName,ship:window.saltstead.shipName,gold:window.saltstead.gold,account:window.saltstead.auth?.acct}:null,
    tab:JSON.parse(sessionStorage.getItem('saltstead-auth')||'null')?.acct,
    shared:JSON.parse(localStorage.getItem('saltstead-auth')||'null')?.acct,
  })),errors);
  throw error;
} finally {await browser.close();}
