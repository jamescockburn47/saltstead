// Browser journey check. Start npm run dev first; accepts a configurable URL.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
mkdirSync('media', { recursive: true });
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1440, height: 900 }, args: ['--enable-gpu'] });
const errors = [];
try {
  const page = await browser.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.argv[2] || 'http://localhost:5173', { waitUntil: 'networkidle2' });
  await page.type('#invitename', 'BoardingTest'); await page.click('#btnguest');
  await page.waitForSelector('#btnnew', { visible: true }); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', { visible: true }); await page.click('#btnpirate');
  await page.waitForFunction(() => !!window.saltstead);
  await page.evaluate(() => document.getElementById('briefingclose').click());
  await page.evaluate(() => {
    const g = window.saltstead; g.gold = 400; g.crew = 0; g.ship.speed = 0;
    g.putIn();
  });
  await page.click('#portashore');
  await page.waitForFunction(() => window.saltstead.adventure.active);
  await page.keyboard.down('KeyW'); await new Promise(r => setTimeout(r, 1600)); await page.keyboard.up('KeyW');
  assert.ok(await page.evaluate(() => window.saltstead.adventure.player.z > -6));
  await page.screenshot({ path: 'media/town-street.png' });
  // Service fixtures reposition only; interaction and transaction use real controls.
  await page.evaluate(() => Object.assign(window.saltstead.adventure.player, { x: -12, z: 8 }));
  await page.keyboard.press('KeyE');
  await page.locator('button::-p-text(Buy rum)').click();
  await page.waitForFunction(() => !window.saltstead.adventure.ui.busy);
  assert.equal(await page.evaluate(() => window.saltstead.cargo.rum), 1);
  await page.screenshot({ path: 'media/town-market.png' });
  await page.keyboard.press('Escape');
  await page.evaluate(() => Object.assign(window.saltstead.adventure.player, { x: 13, z: 24 }));
  await page.keyboard.press('KeyE'); await page.locator('button::-p-text(Recruit a sailor)').click();
  await page.waitForFunction(() => window.saltstead.crew === 1);
  await page.waitForFunction(() => !window.saltstead.adventure.ui.busy);
  await page.keyboard.press('Escape');
  await page.evaluate(() => Object.assign(window.saltstead.adventure.player, { x: 13, z: 57 }));
  await page.keyboard.press('KeyE'); await page.locator('button::-p-text(Rest & save checkpoint)').click();
  await page.waitForFunction(() => document.querySelector('.adventure-panel h2')?.textContent === 'Voyage saved');
  const savedGold = await page.evaluate(() => window.saltstead.gold);
  await page.keyboard.press('Escape');
  await page.evaluate(() => Object.assign(window.saltstead.adventure.player, { x: 0, z: -8 }));
  await page.keyboard.press('KeyE');
  assert.equal(await page.evaluate(() => window.saltstead.adventure.active), false);
  await page.evaluate(() => {
    const g = window.saltstead;
    const id = g.merchants.spawnEscort(g.ship.x + 18, g.ship.z, 0, 'raider');
    g.boardable = { id, m: g.merchants.live.get(id).m, dist: 18 };
    g.boardPrize();
  });
  await page.locator('button::-p-text(Fight)').click();
  await page.waitForFunction(() => window.saltstead.adventure.ui.panel.hidden);
  await page.waitForFunction(() => window.saltstead.adventure.battle.phase === 'boarding');
  await page.keyboard.press('Digit2');
  await page.mouse.move(700, 450); await page.mouse.down({ button: 'right' });
  await page.waitForFunction(() => window.saltstead.adventure.camera.fov === 38);
  await page.screenshot({ path: 'media/boarding-aim.png' });
  assert.equal(await page.evaluate(() => window.saltstead.adventure.camera.fov), 38);
  await page.mouse.up({ button: 'right' });
  await page.keyboard.press('KeyF');
  assert.ok(await page.evaluate(() => window.saltstead.adventure.player.cool > 0));
  // Allow genuine enemy fire to kill the captain, bounded by simulation time.
  await page.evaluate(() => { const g = window.saltstead; g.gold += 99; g.adventure.battle.actors.filter(a => a.team === 'crew' && a.id !== 'captain').forEach(a => a.hp = 0); });
  await page.waitForFunction(() => window.saltstead.adventure.battle.status === 'dead', { timeout: 90000 });
  await page.screenshot({ path: 'media/boarding-death.png' });
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.locator('button::-p-text(Return to saved checkpoint)').click()]);
  await page.waitForFunction(() => window.saltstead && !window.saltstead.adventure.active);
  assert.equal(await page.evaluate(() => window.saltstead.gold), savedGold);
  assert.equal(await page.evaluate(() => window.saltstead.cargo.rum), 1);
  assert.equal(await page.evaluate(() => window.saltstead.crew), 1);
  console.log('Town, recruitment, checkpoint and actual combat death/recovery passed');
  // The live NPC boarding transition closes the chart; refreshing this fight
  // must use the durable checkpoint marker through the normal Continue button.
  await page.evaluate(async () => {
    const { latLonToWorld } = await import('/src/earth.js');
    const g = window.saltstead;
    Object.assign(g.ship, latLonToWorld(20, -40)); g.geoClock = 0; g.gold += 99;
    g.ship.speed = 0; g.anchorDown = true; g.maps.toggleWorld();
    g.merchants.spawnEscort(g.ship.x + 25, g.ship.z, -Math.PI / 2, g.fac.hostileType);
  });
  await page.waitForFunction(() => window.saltstead.adventure.active);
  assert.equal(await page.evaluate(() => window.saltstead.adventure.defending), true);
  assert.equal(await page.evaluate(() => window.saltstead.maps.worldOpen), false);
  await page.locator('button::-p-text(Fight)').click();
  await page.waitForFunction(() => window.saltstead.adventure.ready);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !document.getElementById('btncontinue').disabled);
  await page.click('#btncontinue');
  await page.waitForFunction(() => !!window.saltstead);
  assert.equal(await page.evaluate(() => window.saltstead.gold), savedGold);
  console.log('Automatic hostile boarding, chart closure and interrupted-fight reload passed');
  const prizeId = await page.evaluate(() => {
    const g = window.saltstead;
    const id = g.merchants.spawnEscort(g.ship.x + 18, g.ship.z, 0, 'trader');
    g.boardable = { id, m: g.merchants.live.get(id).m, dist: 18 }; g.boardPrize(); return id;
  });
  await page.locator('button::-p-text(Fight)').click();
  await page.waitForFunction(() => window.saltstead.adventure.ready);
  // Automated opponent tracking supplies only aim and movement/attack inputs;
  // damage, cooldowns, crew AI and victory remain the actual running game.
  for (let i = 0; i < 300; i++) {
    const state = await page.evaluate(() => {
      const c = window.saltstead.adventure, b = c.battle, p = b.player;
      const enemy = b.actors.filter(a => a.team === 'enemy' && a.hp > 0)
        .sort((a, d) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(d.x - p.x, d.z - p.z))[0];
      if (!enemy || b.status !== 'fighting') return { status: b.status };
      if (b.phase === 'secure') { c.yaw = Math.PI / 2; return { status: b.status, distance: 10 }; }
      c.yaw = Math.atan2(enemy.x - p.x, enemy.z - p.z); c.pitch = 0;
      return { status: b.status, distance: Math.hypot(enemy.x - p.x, enemy.z - p.z) };
    });
    if (state.status !== 'fighting') break;
    await page.keyboard.press(state.distance < 2.2 ? 'Digit3' : 'Digit2');
    if (state.distance > 1.5) await page.keyboard.down('KeyW'); else await page.keyboard.up('KeyW');
    await page.keyboard.press('KeyF');
    await new Promise(r => setTimeout(r, 100));
  }
  await page.keyboard.up('KeyW');
  assert.equal(await page.evaluate(() => window.saltstead.adventure.battle.status), 'won');
  await page.screenshot({ path: 'media/boarding-victory.png' });
  await page.locator('button::-p-text(Secure the prize)').click();
  await page.waitForFunction(() => !window.saltstead.adventure.active);
  assert.ok(await page.evaluate(id => window.saltstead.merchants.looted.has(id), prizeId));
  assert.ok(await page.evaluate(gold => window.saltstead.gold > gold, savedGold));
  assert.equal(await page.evaluate(() => window.saltstead.checkpointReturn), false);
  assert.deepEqual(errors, []);
  console.log('live-adventure: guest → town → trade/recruit/save → death/recovery → NPC boarding → refresh rollback → aimed victory/loot passed');
} finally { await browser.close(); }
