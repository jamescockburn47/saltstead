// Remaining story verbs through the actual Game. Arrivals and NPC placements
// are staged; damage, reloads, gun hits, payouts and the escape use real code.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('media', { recursive: true });
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1440, height: 900 }, args: ['--enable-gpu'] });
const errors = [], results = {};
try {
  const page = await browser.newPage();
  page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  await page.goto(process.argv[2] || 'http://127.0.0.1:5199', { waitUntil: 'networkidle2' });
  await page.type('#invitename', 'AtlasBossTest'); await page.click('#btnguest');
  await page.waitForSelector('#btnnew', { visible: true }); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', { visible: true }); await page.click('#btnpirate');
  await page.waitForFunction(() => !!window.saltstead);
  await page.evaluate(async () => {
    document.getElementById('briefingclose')?.click();
    const g = window.saltstead;
    g.renderer.setAnimationLoop(null); g.renderer.render = () => {}; g.watchFrame = () => {};
    for (const key of ['terrain', 'harbours', 'shoreDecor', 'skyfx', 'coastMap', 'wildlife', 'flock']) if (g[key]) g[key].update = () => {};
    window.streamMerchants = g.merchants.update.bind(g.merchants);
    g.merchants.update = () => {}; g.encounterClock = 1e9;
    window.storyData = { ...(await import('/src/legendfx.js')), ...(await import('/src/earth.js')),
      ...(await import('/src/merchants.js')), ...(await import('/src/sea-clearance.js')) };
    const { hullById } = await import('/src/shipyard.js');
    g.setHull(hullById('brig')); g.crew = 10;
    window.clearStoryTraffic = () => {
      for (const entry of g.merchants.live.values()) g.scene.remove(entry.group);
      g.merchants.live.clear();
    };
    window.bossStage = id => {
      const p = window.storyData.zoneOf(id); g.storyRuntime.reset();
      Object.assign(g.ship, p, { speed: 0, yaw: 0, rudder: 0, trim: .5 });
      g.anchorDown = true; g.aground = false; g.course = null; g.overLand = false; g.geoClock = 0;
      g.coastDist = window.storyData.coastDistGame(p.lat, p.lon); g.hull.rig = 1; g.hull.hull = 1;
      g.boardAttempt = null; g.enemyGrapple = null; window.clearStoryTraffic(); g.portui.hide();
      g.diveTimer = 0; g.expTimer = 0; g.mode = 'walk'; g.keys.clear();
    };
    window.bossFrames = n => { for (let i = 0; i < n; i++) { g.last = performance.now() - 50; g.frame(); } };
  });
  for (const id of ['dragons-wales', 'roc']) {
    results[id] = await page.evaluate(id => {
      const g = window.saltstead; window.bossStage(id); window.bossFrames(3);
      const before = { gold: g.gold, xp: g.story.xp, shots: g.shotSeed };
      let frames = 0;
      for (; frames < 6000 && g.dragon?.state !== 'fled'; frames++) {
        window.bossFrames(1);
        if (g.dragon?.state === 'stoop' && g.gunCool <= 0) g.fireGuns();
      }
      window.bossFrames(2);
      const fled = g.dragon?.state === 'fled', hoardReady = g.hoardReady;
      if (id === 'dragons-wales' && hoardReady) g.onE();
      return { id, fled, hoardReady, completed: g.story.completed.includes(id),
        seconds: frames * .05, shots: g.shotSeed - before.shots, gold: g.gold - before.gold,
        xp: g.story.xp - before.xp, hull: g.hull.hull, rig: g.hull.rig, grounded: g.aground };
    }, id);
    console.log('Sky boss', results[id]);
    assert.ok(results[id].fled && results[id].completed && results[id].shots >= 3, `${id}: real stoops and guns win`);
    assert.equal(results[id].gold, id === 'roc' ? 900 : 2000);
    assert.equal(results[id].xp, id === 'roc' ? 180 : 200);
    assert.ok(!results[id].grounded);
  }
  results.salvageOrigin = await page.evaluate(() => {
    const g = window.saltstead, d = window.storyData;
    window.bossStage('mary-celeste');
    const c = d.zoneOf('mary-celeste');
    const spec = d.activeCells(c.x, c.z).flatMap(([x, z]) => d.cellMerchants(x, z))
      .find(m => m.legendOrigin === 'mary-celeste' && m.id.startsWith('m-'));
    if (!spec) throw new Error('No natural cell-spawned Ghost Fleet derelict');
    g.ship.x = spec.x + 18; g.ship.z = spec.z;
    window.streamMerchants(g.t, 0, g.ship.x, g.ship.z, g.wind.from);
    const entry = g.merchants.live.get(spec.id); if (!entry) throw new Error('Ghost Fleet cell hull did not stream');
    // Move that genuine cell-spawned hull into the Triangle as an origin fixture.
    // Its immutable origin must win over the captain's current legend zone.
    const b = d.zoneOf('bermuda-triangle');
    g.ship.x = b.x; g.ship.z = b.z; g.ship.yaw = entry.m.yaw; g.geoClock = 0;
    entry.m.x = g.ship.x + 18; entry.m.z = g.ship.z;
    window.bossFrames(3); const before = g.gold;
    g.boardable = { id: spec.id, m: entry.m, dist: 18 };
    // The separate live-grapples test proves the five-second sea countdown.
    g.boardPrize(false, true);
    const gold = g.gold - before, xp = g.story.xp;
    g.boardPrize(false, true);
    return { id: spec.id, origin: entry.m.legendOrigin, currentZone: g.zone?.legend.id, gold,
      mary: g.story.completed.includes('mary-celeste'), bermuda: g.story.completed.includes('bermuda-triangle'),
      bermudaEvidence: !!g.storyRuntime.runtime.current?.salvaged, repeatUnpaid: g.gold - before === gold && g.story.xp === xp };
  });
  console.log('Cell salvage origin', results.salvageOrigin);
  assert.ok(results.salvageOrigin.mary && !results.salvageOrigin.bermuda && !results.salvageOrigin.bermudaEvidence);
  assert.equal(results.salvageOrigin.currentZone, 'bermuda-triangle');
  assert.ok(results.salvageOrigin.gold > 0 && results.salvageOrigin.repeatUnpaid);
  results.bermuda = await page.evaluate(() => {
    const g = window.saltstead, d = window.storyData;
    window.bossStage('bermuda-triangle');
    const c = d.zoneOf('bermuda-triangle');
    const routes = d.zoneDerelicts('bermuda-triangle').flatMap(m => Array.from({ length: 16 }, (_, i) => {
      const a = i * Math.PI / 8, x = c.x + Math.sin(a) * c.r * 1.15, z = c.z + Math.cos(a) * c.r * 1.15;
      return { m, x, z, distance: Math.hypot(x - m.x, z - m.z) };
    })).filter(p => p.distance > 300 && d.seaLeg(p.m.x + 18, p.m.z, p.x, p.z, 12)).sort((a, b) => a.distance - b.distance);
    const route = routes[0]; if (!route) throw new Error('No clear escape route from a genuine Triangle derelict');
    g.ship.x = route.m.x + 18; g.ship.z = route.m.z; g.ship.yaw = route.m.yaw; g.geoClock = 0;
    window.streamMerchants(g.t, 0, g.ship.x, g.ship.z, g.wind.from);
    const entry = g.merchants.live.get(route.m.id); if (!entry) throw new Error('Dedicated Triangle hull did not stream');
    window.bossFrames(3); g.boardable = { id: route.m.id, m: entry.m, dist: 18 };
    g.boardPrize(false, true);
    const before = { x: g.ship.x, z: g.ship.z, gold: g.gold, xp: g.story.xp };
    const noVisitReward = !g.story.completed.includes('bermuda-triangle');
    const evidence = !!g.storyRuntime.runtime.current?.salvaged;
    window.clearStoryTraffic();
    g.anchorDown = false; g.oars = true; g.mode = 'helm'; g.ship.trim = .45;
    const course = Math.atan2(route.x - g.ship.x, route.z - g.ship.z);
    // Stage only the departure heading. Thereafter the actual helm and movement run.
    g.ship.yaw = course;
    let frames = 0;
    for (; frames < 30000 && !g.story.completed.includes('bermuda-triangle') && !g.aground; frames++) {
      const desired = Math.atan2(route.x - g.ship.x, route.z - g.ship.z);
      const error = Math.atan2(Math.sin(desired - g.ship.yaw), Math.cos(desired - g.ship.yaw));
      g.keys.clear(); if (Math.abs(error) > .015) g.keys.add(error > 0 ? 'KeyD' : 'KeyA');
      window.bossFrames(1);
    }
    g.keys.clear();
    return { id: route.m.id, origin: entry.m.legendOrigin, noVisitReward, evidence,
      completed: g.story.completed.includes('bermuda-triangle'), seconds: frames * .05,
      moved: Math.hypot(g.ship.x - before.x, g.ship.z - before.z), gold: g.gold - before.gold,
      xp: g.story.xp - before.xp, hull: g.hull.hull, grounded: g.aground, zone: g.zone?.legend.id };
  });
  console.log('Triangle escape', results.bermuda);
  assert.ok(results.bermuda.noVisitReward && results.bermuda.evidence && results.bermuda.completed);
  assert.ok(results.bermuda.moved >= 200 && !results.bermuda.grounded);
  assert.equal(results.bermuda.gold, 450); assert.equal(results.bermuda.xp, 150);
  assert.deepEqual(errors, []);
  writeFileSync('media/legend-boss-playability.json', JSON.stringify({ results, errors }, null, 2));
  console.log('Remaining story bosses verified through the real Game main loop.');
} finally { await browser.close(); }
