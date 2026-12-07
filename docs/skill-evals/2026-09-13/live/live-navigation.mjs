// Full main.js navigation loop in a real browser. Render-only work and
// unrelated NPC encounters are disabled during accelerated passage sampling;
// actual route planning, pilot, wind/current, ship physics and grounding run.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('media/skill-eval-2026-09-13/navigation', { recursive: true });
const browser = await puppeteer.launch({ headless: true,
  defaultViewport: { width: 1440, height: 900 }, args: ['--enable-gpu'] });
const errors = [];
try {
  const page = await browser.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.argv[2] || 'http://127.0.0.1:5199', { waitUntil: 'networkidle2' });
  await page.click('#btnguest');
  await page.waitForSelector('#btnnew', { visible: true }); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', { visible: true }); await page.click('#btnpirate'); await page.click('.home-card');
  await page.waitForFunction(() => !!window.saltstead);
  await page.evaluate(async () => {
    document.getElementById('briefingclose')?.click();
    const g = window.saltstead;
    g.renderer.setAnimationLoop(null);
    g.renderer.render = () => {}; g.watchFrame = () => {};
    for (const key of ['terrain', 'harbours', 'shoreDecor', 'skyfx', 'coastMap', 'wildlife', 'flock']) {
      if (g[key]) g[key].update = () => {};
    }
    g.merchants.update = () => {}; g.merchants.live.clear();
    g.encounterClock = 1e9; g.persist = () => {};
    g.mode = 'walk'; g.crew = 4; g.anchorDown = false;
    g.t = 0; g.dayStart = 0;
    window.navEarth = await import('/src/earth.js');
    window.navResults = [];
    window.navStage = (lat, lon, targetLat, targetLon) => {
      Object.assign(g.ship, window.navEarth.latLonToWorld(lat, lon), { speed: 0, yaw: Math.PI / 2 });
      g.coastDist = window.navEarth.coastDistGame(lat, lon); g.overLand = false;
      g.aground = false; g.helmStopped = false; g.geoClock = 0;
      g.maps.onCourse(targetLat, targetLon);
      return { course: g.course, legs: g.route?.length };
    };
  });
  const stage = async (...args) => page.evaluate(a => window.navStage(...a), args);
  const runPassage = async label => {
    let result;
    for (let batch = 0; batch < 180; batch++) {
      result = await page.evaluate(() => {
        const g = window.saltstead, e = window.navEarth;
        for (let i = 0; i < 500 && g.course && !g.aground; i++) {
          // Fix the storm/season clock: this test isolates navigation from
          // the independently tested storm handback. Sailing gusts still run.
          g.dayStart = -g.t; g.last = performance.now() - 50; g.frame();
          const ll = e.worldToLatLon(g.ship.x, g.ship.z);
          if (e.exactLand(ll.lat, ll.lon) || g.aground) return { failed: 'land/grounding', ll, t: g.t };
        }
        return { done: !g.course, stopped: g.helmStopped, aground: g.aground,
          ll: e.worldToLatLon(g.ship.x, g.ship.z), t: g.t, toast: g.toast.text };
      });
      if (result.failed || result.done || result.aground) break;
    }
    console.log(label, result);
    assert(!result.failed && !result.aground && result.done && result.stopped, `${label} completes safely`);
    assert(result.toast.includes('MARK IS MADE'), `${label} reaches its destination, not a hazard stop`);
    return result;
  };
  const laid = await stage(27, -83.5, 27, -79.5);
  assert(laid.legs > 1, 'Florida route rounds land');
  const repaired = await page.evaluate(() => {
    const g = window.saltstead;
    g.route = [{ ...g.course }]; g.routeLeg = 0; // stale unsafe rhumb
    g.dayStart = -g.t; g.last = performance.now() - 50; g.frame();
    return g.route?.length > 1 && !g.helmStopped;
  });
  assert(repaired, 'runtime repairs a stale route before following it through Florida');
  const florida = await runPassage('Florida full voyage');
  const held = await page.evaluate(() => {
    const g = window.saltstead, p = { x: g.ship.x, z: g.ship.z };
    for (let i = 0; i < 100; i++) { g.last = performance.now() - 50; g.frame(); }
    const distance = Math.hypot(g.ship.x - p.x, g.ship.z - p.z);
    g.toggleTiller(); return { distance, released: !g.helmStopped && g.mode === 'helm' };
  });
  assert(held.distance < 1e-6 && held.released, 'arrival holds the ship until T takes control');
  await page.evaluate(() => { window.saltstead.mode = 'walk'; });
  const harbour = await stage(23.2, -82.4, 23.5, -83);
  assert(harbour.course, 'nearshore Havana departure gets an honest sea course');
  const havana = await runPassage('Havana departure');
  await page.evaluate(async()=>{
    const g=saltstead,{hullById}=await import('/src/shipyard.js');g.setHull(hullById('brig'));g.crew=12;
    g.hull.rig=.55;g.hull.hull=.65;g.captaincy.state.crew={tired:5,wounded:3};g.goBelow();g.commandDesk.show('crew');
  });
  const burdened=await stage(23.5,-83,23.8,-83.5);assert(burdened.course);
  const handed=await page.evaluate(()=>{const g=saltstead;g.mode='helm';g.commandDesk.show('crew');const handed=g.mode==='walk'&&!!g.course;g.goBelow();return handed;});
  assert(handed,'opening the papers at the wheel actually hands the laid course to the helmsman');
  const captainPassage=await runPassage('Damaged brig with captain below and papers open');
  const capability=await page.evaluate(()=>{const g=saltstead;g.commandDesk.hide();return {mode:g.mode,...g.captaincy.report()};});
  assert.equal(capability.mode,'below');assert(capability.speedFactor<1&&capability.handlingFactor<1);
  const refused = await page.evaluate(() => {
    const g = window.saltstead; g.maps.onCourse(40, -100);
    return { course: g.course, toast: g.toast.text };
  });
  assert(!refused.course && refused.toast.includes('NO SAFE SEA ROUTE'), 'inland destination is refused');
  const handback = await page.evaluate(() => {
    const g = window.saltstead;
    const inland = window.navEarth.latLonToWorld(40, -100);
    g.course = inland; g.route = [inland]; g.routeLeg = 0;
    g.helmStopped = false; g.ship.speed = 5;
    g.dayStart = -g.t; g.last = performance.now() - 50; g.frame();
    const p = { x: g.ship.x, z: g.ship.z }, toast = g.toast.text;
    for (let i = 0; i < 100; i++) { g.dayStart = -g.t; g.last = performance.now() - 50; g.frame(); }
    return { stopped: g.helmStopped && !g.course, toast,
      moved: Math.hypot(g.ship.x - p.x, g.ship.z - p.z) };
  });
  assert(handback.stopped && handback.moved < 1e-6 && handback.toast.includes('breakers ahead'),
    'an impossible stale route hands back and remains genuinely held');
  assert.deepEqual(errors, []);
  writeFileSync('media/skill-eval-2026-09-13/navigation/navigation-runtime.json', JSON.stringify({ florida, repaired, held, havana, captainPassage, capability, refused, handback, errors }, null, 2));
  console.log('live-navigation: OK — complete main-loop voyage, port departure, held arrival and refused land');
} finally { await browser.close(); }
