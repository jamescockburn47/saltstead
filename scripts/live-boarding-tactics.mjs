import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('media', { recursive: true });
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1440, height: 900 }, args: ['--enable-gpu'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
try {
  const page = await browser.newPage(); page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  await page.goto(process.argv[2] || 'http://127.0.0.1:5199', { waitUntil: 'networkidle2' });
  await page.screenshot({ path: 'media/session-landing.png' });
  await page.type('#invitename', 'BoardingTactics'); await page.click('#btnguest');
  await page.waitForSelector('#btnnew', { visible: true }); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', { visible: true }); await page.click('#btnpirate');
  await page.waitForFunction(() => !!window.saltstead);
  await page.evaluate(async () => {
    document.getElementById('briefingclose').click();
    const { hullById } = await import('/src/shipyard.js');
    const { latLonToWorld } = await import('/src/earth.js');
    const g = window.saltstead; g.setHull(hullById('brig')); g.crew = 4; g.crewExperience = .4;
    g.ship.speed = 0; g.anchorDown = true; Object.assign(g.ship, latLonToWorld(20, -40));
    g.geoClock = 0;
    g.merchants.spawnEscort(g.ship.x + 80, g.ship.z, 0, 'raider');
    g.photoCam = { x: g.ship.x + 40, y: 28, z: g.ship.z - 80, lookAt: { x: g.ship.x + 40, y: 3, z: g.ship.z } };
  });
  await wait(500);
  await page.evaluate(() => { const g = window.saltstead; g.ship.yaw = 0; g.gunCool = 0; g.shotKind = 'chain'; g.fireGuns(); });
  await wait(80); await page.screenshot({ path: 'media/session-sea-battle.png' });
  await page.evaluate(() => {
    const g = window.saltstead;
    g.photoCam = null;
    const id = g.merchants.spawnEscort(g.ship.x + 18, g.ship.z, 0, 'raider');
    // Sea-side countdown is covered by live-grapples; this fixture isolates deck combat.
    g.boardable = { id, m: g.merchants.live.get(id).m, dist: 18 }; g.boardPrize(false, true);
  });
  await page.screenshot({ path: 'media/boarding-tactics-briefing.png' });
  await page.locator('button::-p-text(Fight)').click();
  await page.waitForFunction(() => window.saltstead.adventure.battle.phase === 'boarding');
  await page.keyboard.press('KeyC');
  assert.equal(await page.evaluate(() => window.saltstead.adventure.battle.order), 'hold');
  await page.screenshot({ path: 'media/boarding-tactics-decks.png' });
  await page.keyboard.press('Digit2');
  await page.mouse.move(720, 450); await page.mouse.down({ button: 'right' });
  await page.waitForFunction(() => window.saltstead.adventure.battle.focused);
  const before = await page.evaluate(() => window.saltstead.adventure.battle.elapsed);
  await wait(1000);
  const after = await page.evaluate(() => window.saltstead.adventure.battle.elapsed);
  assert.ok(after - before > .05 && after - before < .65, 'focus slows actual simulation while advancing');
  await page.screenshot({ path: 'media/boarding-tactics-focus.png' });
  await page.mouse.up({ button: 'right' }); await page.keyboard.press('KeyC');
  await page.keyboard.press('Digit3'); await page.keyboard.down('KeyW');
  let crossed = false;
  for (let i = 0; i < 100; i++) {
    crossed = await page.evaluate(() => {
      const a = window.saltstead.adventure; return a.player.x > a.battle.ground.enemyEdge + .45;
    });
    if (crossed) break;
    await page.keyboard.press('KeyF'); await wait(100);
  }
  assert.ok(crossed, 'cross the defended gangway with movement and sword input');
  await page.keyboard.up('KeyW');
  await page.screenshot({ path: 'media/boarding-tactics-crossed.png' });
  // Track targets but use real movement, aim and attacks. No health/outcome overrides.
  for (let i = 0; i < 500; i++) {
    const s = await page.evaluate(() => {
      const a = window.saltstead.adventure, b = a.battle, p = b.player;
      if (b.status !== 'fighting') return { status: b.status };
      const target = b.actors.filter(o => o.team === 'enemy' && o.hp > 0)
        .sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z))[0];
      if (!target) return { status: b.status, distance: 0 };
      a.yaw = Math.atan2(target.x - p.x, target.z - p.z); a.pitch = -.02;
      return { status: b.status, distance: Math.hypot(target.x - p.x, target.z - p.z) };
    });
    if (s.status !== 'fighting') break;
    await page.keyboard.press(s.distance < 2.2 ? 'Digit3' : 'Digit2');
    if (s.distance > 1.5) await page.keyboard.down('KeyW'); else await page.keyboard.up('KeyW');
    await page.keyboard.press('KeyF'); await wait(80);
  }
  await page.keyboard.up('KeyW');
  const outcome = await page.evaluate(() => {
    const b = window.saltstead.adventure.battle;
    return { status: b.status, health: b.player.hp, losses: b.losses, wounded: b.wounded, surrendered: b.surrendered, elapsed: b.elapsed };
  });
  await page.screenshot({ path: 'media/boarding-tactics-outcome.png' });
  assert.equal(outcome.status, 'won', 'four seasoned hands and active captain can beat four raiders');
  const xp = await page.evaluate(() => window.saltstead.crewExperience);
  await page.locator('button::-p-text(Secure the prize)').click();
  await page.waitForFunction(() => !window.saltstead.adventure.active);
  assert.ok(await page.evaluate(xp => window.saltstead.crewExperience > xp, xp), 'surviving crew gain persisted experience');
  await page.evaluate(async () => {
    const { portDestination } = await import('/src/port-voyage.js');
    window.saltstead.adventure.ashore(portDestination('port-royal'));
  });
  for (const [id, x, z] of [['recruitment', 13, 24], ['shipyard', -13, 41], ['checkpoint', 13, 57], ['supplies', -12, 8]]) {
    await page.evaluate(({ x, z }) => Object.assign(window.saltstead.adventure.player, { x, z }), { x, z });
    await page.keyboard.press('KeyE'); await wait(100);
    await page.screenshot({ path: `media/session-${id}.png` }); await page.keyboard.press('Escape');
  }
  assert.deepEqual(errors, []);
  writeFileSync('media/boarding-tactics.json', JSON.stringify({ focusSimulationSeconds: after - before, outcome, errors }, null, 2));
  console.log('Tactics journey passed:', outcome);
} finally { await browser.close(); }
