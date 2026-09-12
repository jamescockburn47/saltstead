// Actual E input and main-loop contact timers. Only rendering, unrelated NPCs
// and incoming cannon fire are suppressed during accelerated simulation.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('media', {recursive: true});
const browser = await puppeteer.launch({headless: true,
  defaultViewport: {width: 1440, height: 900}, args: ['--enable-gpu']});
const errors = [], evidence = {};
try {
  const page = await browser.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.argv[2] || 'http://127.0.0.1:5199', {waitUntil: 'networkidle2'});
  await page.type('#invitename', 'GrappleTest'); await page.click('#btnguest');
  await page.waitForSelector('#btnnew', {visible: true}); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', {visible: true}); await page.click('#btnpirate');
  await page.waitForFunction(() => !!window.saltstead);
  await page.evaluate(async () => {
    document.getElementById('briefingclose')?.click();
    const g = window.saltstead, {latLonToWorld} = await import('/src/earth.js');
    g.renderer.setAnimationLoop(null);
    window.grappleRender = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {}; g.watchFrame = () => {};
    for (const key of ['terrain', 'harbours', 'shoreDecor', 'skyfx', 'coastMap', 'wildlife', 'flock'])
      if (g[key]) g[key].update = () => {};
    window.realMerchantUpdate = g.merchants.update.bind(g.merchants);
    g.merchants.spawnable = () => []; g.persist = () => {};
    window.grappleStep = n => {
      for (let i = 0; i < n; i++) {
        g.encounterClock = 1e9; g.dayStart = 900 - g.t;
        g.last = performance.now() - 50; g.frame();
      }
      return {active: g.adventure.active, player: g.boardAttempt?.elapsed ?? null,
        enemy: g.enemyGrapple?.elapsed ?? null, hint: g.grappleHint, toast: g.toast.text,
        ship: {...g.ship}, gold: g.gold, rig: g.hull.rig, ghostBoardable: g.dutchmanBoardable};
    };
    window.grappleStage = (kind = 'player') => {
      if (g.adventure.active) g.adventure.leave();
      for (const e of g.merchants.live.values()) g.scene.remove(e.group);
      g.merchants.live.clear(); g.merchants.looted.clear();
      Object.assign(g.ship, latLonToWorld(20, -40), {speed: 0, yaw: 0, rudder: 0});
      g.mode = 'helm'; g.crew = 4; g.anchorDown = true; g.helmStopped = false;
      g.aground = false; g.overLand = false; g.geoClock = 0; g.course = null; g.route = null;
      g.boardAttempt = null; g.enemyGrapple = null; g.hull.hull = 1; g.hull.rig = 1;
      g.photoCam = {x: g.ship.x + 28, y: 17, z: g.ship.z - 30,
        lookAt: {x: g.ship.x + 4, y: 2, z: g.ship.z}};
      const hostile = kind === 'hostile';
      const id = g.merchants.spawnEscort(g.ship.x + (hostile ? 80 : 8), g.ship.z,
        hostile ? -Math.PI / 2 : 0, hostile ? 'navy' : 'raider');
      const e = g.merchants.live.get(id); e.m.speed = hostile ? 4 : 0;
      e.group.position.set(e.m.x, 0, e.m.z); g.navyCool.set(id, 1e9);
      // A heaved-to boarding target; hostile tests retain its full steering AI.
      g.merchants.update = hostile ? window.realMerchantUpdate : () => {};
      window.grappleTarget = id;
      window.grappleStep(1);
      g.ship.yaw = g.wind.from; // a held ship weathercocks; match her settled heading.
      if (!hostile) {
        Object.assign(e.m, {x: g.ship.x + Math.cos(g.ship.yaw) * 8,
          z: g.ship.z - Math.sin(g.ship.yaw) * 8, yaw: g.ship.yaw});
        e.group.position.set(e.m.x, 0, e.m.z); e.group.rotation.y = e.m.yaw;
      }
      return window.grappleStep(1);
    };
  });
  const step = n => page.evaluate(count => window.grappleStep(count), n);
  const stage = kind => page.evaluate(k => window.grappleStage(k), kind);
  const screenshot = async (name, battle = false) => {
    await page.evaluate(inBattle => {
      const g = window.saltstead;
      if (inBattle) {g.adventure.frame(0); window.grappleRender(g.adventure.kit.scene, g.adventure.camera);}
      else window.grappleRender(g.scene, g.camera);
    }, battle);
    await page.screenshot({path: `media/grapples-${name}.png`});
  };
  await stage('player'); await page.keyboard.press('KeyE');
  const countdown = await step(60);
  assert.ok(!countdown.active && countdown.player >= 2.99 && countdown.player < 3.01);
  await screenshot('countdown');
  await page.evaluate(() => {window.saltstead.ship.x -= 40;});
  evidence.playerEscape = await step(1);
  assert.equal(evidence.playerEscape.player, null); assert.equal(evidence.playerEscape.active, false);
  assert.match(evidence.playerEscape.toast, /GRAPPLES LOST/);
  await stage('player'); await page.keyboard.press('KeyE');
  evidence.player49 = await step(98);
  assert.equal(evidence.player49.active, false); assert.ok(evidence.player49.player >= 4.89);
  evidence.player50 = await step(2);
  assert.equal(evidence.player50.active, true, 'actual E boards only after five seconds');
  await screenshot('boarding', true);

  await stage('hostile');
  let pursuit;
  for (let i = 0; i < 240; i++) {pursuit = await step(10); if (pursuit.enemy !== null || pursuit.active) break;}
  assert.ok(pursuit.enemy !== null && !pursuit.active, 'real NPC closes from abeam and starts warning');
  evidence.pursuit = pursuit;
  await screenshot('enemy-warning');
  await page.evaluate(() => {window.saltstead.ship.yaw += Math.PI / 2;});
  evidence.hostileEscape = await step(1);
  assert.equal(evidence.hostileEscape.enemy, null); assert.equal(evidence.hostileEscape.active, false);
  assert.match(evidence.hostileEscape.toast, /GRAPPLES PART/);

  // Once already matched, the hostile still has no instant entry path.
  await stage('hostile');
  await page.evaluate(() => {
    const g = window.saltstead, m = g.merchants.live.get(window.grappleTarget).m;
    Object.assign(m, {x: g.ship.x + Math.cos(g.ship.yaw) * 8,
      z: g.ship.z - Math.sin(g.ship.yaw) * 8, yaw: g.ship.yaw, speed: 0});
    g.enemyGrapple = null; g.merchants.update = () => {};
  });
  evidence.hostile49 = await step(98); assert.equal(evidence.hostile49.active, false);
  evidence.hostile50 = await step(2); assert.equal(evidence.hostile50.active, true, JSON.stringify(evidence.hostile50));
  assert.equal(await page.evaluate(() => window.saltstead.adventure.defending), true);

  await stage('player');
  const ghostGold = await page.evaluate(() => {
    const g = window.saltstead;
    for (const e of g.merchants.live.values()) g.scene.remove(e.group);
    g.merchants.live.clear(); g.boardable = null;
    // Isolate the ghost's grapple/boarding contract from her independently
    // checked Cape orbit: this staged encounter has both hulls heaved to.
    g.legendFx.update = () => {};
    g.legendFx.dutchman = {x: g.ship.x + Math.cos(g.ship.yaw) * 9,
      z: g.ship.z - Math.sin(g.ship.yaw) * 9, yaw: g.ship.yaw, speed: 0, length: 16, beam: 5.2};
    window.grappleStep(1); return g.gold;
  });
  await page.keyboard.press('KeyE');
  evidence.ghost49 = await step(98); assert.equal(evidence.ghost49.active, false);
  evidence.ghost50 = await step(2); assert.equal(evidence.ghost50.active, true, JSON.stringify(evidence.ghost50));
  evidence.ghost = await page.evaluate(() => {
    const g = window.saltstead;
    return {defenders: g.adventure.battle.actors.filter(a => a.team === 'enemy').length,
      id: g.adventure.prize.id, taken: g.dutchmanTaken, completed: g.story.completed, gold: g.gold};
  });
  assert.equal(evidence.ghost.id, 'flying-dutchman'); assert.equal(evidence.ghost.defenders, 6);
  assert.equal(evidence.ghost.taken, false); assert.equal(evidence.ghost.gold, ghostGold);
  assert.ok(!evidence.ghost.completed.includes('flying-dutchman'), 'boarding entry cannot award ghost victory');
  await screenshot('ghost-boarders', true);
  assert.deepEqual(errors, []);
  writeFileSync('media/grapples-runtime.json', JSON.stringify({...evidence, errors}, null, 2));
  console.log('live-grapples: OK — E/countdown/evasion, real hostile pursuit, defending battle and unpaid ghost boarding');
} finally {await browser.close();}
