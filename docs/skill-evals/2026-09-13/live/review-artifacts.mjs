// Isolated delivery check: never generates approval or changes the user's browser.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import puppeteer from 'puppeteer';
const origin=process.env.SALTSTEAD_URL||'http://127.0.0.1:5199';
const edit=process.argv[2];
assert(edit&&/^media\/skill-demo\/[a-zA-Z0-9_-]+\/edit(?:-\d+)?$/.test(edit),'Supply the exact edit directory relative to the project');
const review=JSON.parse(readFileSync('docs/game-plan/review.json','utf8'));
const browser=await puppeteer.launch({headless:true,defaultViewport:{width:1440,height:1000},args:['--autoplay-policy=no-user-gesture-required']});
const result={isolatedTest:true,userApproval:false,errors:[],checks:[]};
try{
  const page=await browser.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',error=>result.errors.push(error.message));
  await page.goto(`${origin}/docs/game-plan/index.html`,{waitUntil:'networkidle2'});
  assert.equal(await page.$eval('#game-description',e=>e.value),review.game.description);
  assert.equal(await page.$eval('#review-title',e=>e.textContent),review.title);
  await page.screenshot({path:'media/skill-eval-2026-09-13/review-desktop.png'});
  await page.select('#choice-video-focus','combat');
  assert(await page.$eval('#approve-review',e=>e.disabled),'Changed choices must invalidate approval');
  await page.reload({waitUntil:'networkidle2'});
  assert.equal(await page.$eval('#choice-video-focus',e=>e.value),'combat','Draft choice survives reload');
  assert(await page.$eval('#approve-review',e=>e.disabled));
  result.checks.push('Exact creator description and current revision displayed','A changed choice disables agreement','Draft edit survives reload in the isolated profile');
  await page.setViewport({width:390,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Review has no phone-width horizontal overflow');
  await page.screenshot({path:'media/skill-eval-2026-09-13/review-phone.png'});
  result.checks.push('Review fits 390 px width');
  await page.setViewport({width:1440,height:1000});
  await page.goto(`${origin}/${edit}/index.html`,{waitUntil:'networkidle2'});
  await page.waitForFunction(()=>document.querySelector('video')?.readyState>=1);
  const metadata=await page.$eval('video',v=>({duration:v.duration,width:v.videoWidth,height:v.videoHeight}));
  assert.equal(metadata.duration,56);assert.equal(metadata.width,1920);assert.equal(metadata.height,1080);
  await page.$eval('video',async v=>{v.muted=true;await v.play();});
  await page.waitForFunction(()=>document.querySelector('video').currentTime>1);
  await page.$eval('video',v=>v.pause());
  await page.screenshot({path:'media/skill-eval-2026-09-13/film-player.png'});
  result.checks.push('Final file loads and playback time advances in the delivered player');
  result.video=metadata;
  assert.deepEqual(result.errors,[]);result.pass=true;
}catch(error){result.pass=false;result.failure=error.message;throw error;
}finally{
  await browser.close();
  result.limit='Playback advancement is an integration check, not continuous-motion or listening assessment.';
  writeFileSync(resolve('docs/skill-evals/2026-09-13/artifact-check.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
}
