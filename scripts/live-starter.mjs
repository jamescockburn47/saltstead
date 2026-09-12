// Real entry/buttons, accelerated real sailing physics, durable return and upgrade.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
mkdirSync('media', { recursive: true });
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1440, height: 1000 }, args: ['--enable-gpu'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error('Browser error:', e.message); });
  await page.goto(process.argv[2] || 'http://127.0.0.1:5199', { waitUntil: 'networkidle2' });
  await page.click('#btnguest'); await page.click('#btnnew');
  await page.select('#startport', process.argv[3] || 'hong-kong'); await page.click('#btnpirate');
  await page.waitForFunction(() => !!window.saltstead?.starterTools);
  await page.click('#briefingclose');
  const state = () => page.evaluate(() => {
    const g = window.saltstead;
    return { stage: g.starter.stage, crew: g.crew, gold: g.gold, hull: g.hullId,
      travelled: g.starter.travelled, course: !!g.course, stopped: g.helmStopped,
      aground: g.aground, toast: g.toast?.text, port: g.port?.haven.id, speed: g.ship.speed,
      x: g.ship.x, z: g.ship.z, origin: g.starter.origin, buoy: g.starter.buoy };
  });
  assert.equal((await state()).crew, 1);
  assert(await page.evaluate(() => {
    const g = window.saltstead, a = g.adventure;
    const previous = { active: a.active, battle: a.battle };
    a.active = true; a.battle = { state: 'won' }; g.starterTools.render();
    const hiddenDuring = g.starterTools.ui.root.hidden;
    a.active = false; g.starterTools.render();
    const visibleAfter = !g.starterTools.ui.root.hidden;
    Object.assign(a, previous);
    return hiddenDuring && visibleAfter;
  }), 'boarding hides guide only while active, including retained finished battle');
  await page.screenshot({ path: 'media/starter-welcome.png' });
  await page.click('.starter-action');
  await page.waitForFunction(() => window.saltstead.starter.stage === 'trial' || window.saltstead.helmStopped);
  if ((await state()).stage === 'harbour') await page.click('.starter-action');
  await page.waitForFunction(() => window.saltstead.starter.stage === 'trial');
  assert.equal((await state()).gold, 150);
  await page.waitForFunction(() => !window.saltstead.starterTools.ui.busy);
  await page.reload({ waitUntil: 'networkidle2' });
  await page.click('#btncontinue'); await page.waitForFunction(() => !!window.saltstead?.starterTools);
  assert.equal((await state()).stage, 'trial'); assert.equal((await state()).gold, 150);
  const accelerate = async () => page.evaluate(() => {
    const g = window.saltstead;
    g.renderer.setAnimationLoop(null);
    // Retain all route/pilot/wind/current/hull behaviour. Skip rendering while stepping.
    window.starterRealRender = g.renderer.render.bind(g.renderer); g.renderer.render = () => {};
    g.watchFrame = () => {};
    for (const key of ['terrain', 'harbours', 'shoreDecor', 'skyfx', 'coastMap', 'wildlife', 'flock'])
      if (g[key]) g[key].update = () => {};
    g.merchants.update = () => {}; g.merchants.live.clear(); g.encounterClock = 1e9;
  });
  await accelerate();
  const sail = async () => {
    for (let batch = 0; batch < 160; batch++) {
      await page.evaluate(() => {
        const g = window.saltstead;
        for (let i = 0; i < 500 && g.course && !g.aground; i++) {
          g.dayStart = -g.t; g.last = performance.now() - 50; g.frame();
        }
      });
      const s = await state();
      if (!s.course || s.aground) { console.log('Passage', s); assert(!s.aground && s.toast.includes('MARK IS MADE')); return; }
    }
    throw new Error(`Passage timed out: ${JSON.stringify(await state())}`);
  };
  await page.click('.starter-action'); assert((await state()).course); await sail();
  assert.equal((await state()).stage, 'return');
  await page.evaluate(() => { const g = window.saltstead; window.starterRealRender(g.scene, g.camera); });
  await page.screenshot({ path: 'media/starter-buoy.png' });
  await page.click('.starter-action'); assert((await state()).course); await sail();
  await page.click('.starter-action');
  await page.waitForFunction(() => window.saltstead.starter.stage === 'upgrade');
  assert((await state()).gold >= 300);
  const cash = (await state()).gold;
  await page.waitForFunction(() => !window.saltstead.starterTools.ui.busy);
  await page.reload({ waitUntil: 'networkidle2' }); await page.click('#btncontinue');
  await page.waitForFunction(() => !!window.saltstead?.starterTools);
  assert.equal((await state()).stage, 'upgrade');
  await page.click('.starter-action');
  await page.waitForFunction(() => window.saltstead.starter.stage === 'done');
  assert.equal((await state()).hull, 'cutter'); assert.equal((await state()).gold, cash);
  await page.click('#briefingclose');
  await page.screenshot({ path: 'media/starter-cutter.png' });
  await page.evaluate(async () => { const g = window.saltstead; g.checkpointReturn = true; await g.persist(); });
  await page.reload({ waitUntil: 'networkidle2' }); await page.click('#btncontinue');
  await page.waitForFunction(() => !!window.saltstead?.starterTools);
  assert.equal((await state()).stage, 'done'); assert.equal((await state()).hull, 'cutter');
  assert.equal(await page.$eval('#starter-guide', e => e.hidden), true);
  assert.deepEqual(errors, []);
  console.log('PASS: first login → helmsman → harbour pay → reload → actual buoy/return sailing → earned Cutter → checkpoint/relogin stays complete');
} finally { await browser.close(); }
