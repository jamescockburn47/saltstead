// Local rendered evidence and service integration. Fixtures only place the player.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('media', { recursive: true });
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1440, height: 900 }, args: ['--enable-gpu'] });
const errors = [];
try {
  const page = await browser.newPage(); page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  await page.goto(process.argv[2] || 'http://127.0.0.1:5199', { waitUntil: 'networkidle2' });
  await page.type('#invitename', 'PortQuality'); await page.click('#btnguest');
  await page.waitForSelector('#btnnew', { visible: true }); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', { visible: true }); await page.click('#btnpirate');
  await page.waitForFunction(() => !!window.saltstead);
  await page.evaluate(() => {
    document.getElementById('briefingclose').click();
    const g = window.saltstead; g.ship.speed = 0; g.gold = 800; g.putIn();
  });
  await page.click('#portashore');
  await page.waitForFunction(() => window.saltstead.adventure.active);
  await new Promise(r => setTimeout(r, 1000));
  await page.screenshot({ path: 'media/port-quality-street.png' });
  await page.evaluate(() => {
    const a = window.saltstead.adventure;
    Object.assign(a.player, { x: -8, z: 4 }); a.yaw = -.8;
  });
  await new Promise(r => setTimeout(r, 250));
  await page.screenshot({ path: 'media/port-quality-market.png' });
  await page.evaluate(() => {
    const a = window.saltstead.adventure;
    Object.assign(a.player, { x: 13, z: 23.4 }); a.yaw = 0; a.pitch = -.1;
  });
  await new Promise(r => setTimeout(r, 250));
  await page.screenshot({ path: 'media/port-quality-person.png' });
  // The market sells finite, persisted medicine through the actual service buttons.
  await page.evaluate(() => Object.assign(window.saltstead.adventure.player, { x: -12, z: 8 }));
  await page.keyboard.press('KeyE');
  await page.locator('button::-p-text(Surgeon\'s dressing)').click();
  await page.waitForFunction(() => window.saltstead.portVoyage.dressings === 1 && !window.saltstead.adventure.ui.busy);
  assert.equal(await page.evaluate(() => window.saltstead.gold), 776);
  await page.keyboard.press('Escape');
  await page.evaluate(() => Object.assign(window.saltstead.adventure.player, { x: 0, z: 39 }));
  await page.keyboard.press('KeyE');
  await page.locator('button::-p-text(Sealed dispatch to Nassau)').click();
  await page.waitForFunction(() => window.saltstead.portVoyage.active && !window.saltstead.adventure.ui.busy);
  assert.equal(await page.evaluate(() => window.saltstead.gold), 776, 'accepting pays nothing');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.adventure-panel button')].find(b => b.textContent.startsWith('Deliver commission')).disabled), true);
  await page.screenshot({ path: 'media/port-quality-commission.png' });
  // Prove the actual sailing frame feeds passage distance; moving local town coordinates did not.
  await page.evaluate(async () => {
    const { latLonToWorld } = await import('/src/earth.js');
    const g = window.saltstead; g.adventure.leave();
    Object.assign(g.ship, latLonToWorld(20, -40)); g.ship.speed = 4; g.ship.trim = 1;
    g.anchorDown = false; g.geoClock = 0;
  });
  await page.waitForFunction(() => window.saltstead.portVoyage.active.sailed > 5, { timeout: 15000 });
  // Long-distance travel is a deterministic core check; place arrival for UI delivery.
  await page.evaluate(async () => {
    const { advanceCommission, portDestination } = await import('/src/port-voyage.js');
    const g = window.saltstead; advanceCommission(g.portVoyage, 1000, true);
    g.adventure.ashore(portDestination('nassau'));
    Object.assign(g.adventure.player, { x: 0, z: 39 });
  });
  await page.keyboard.press('KeyE'); await page.locator('button::-p-text(Deliver commission)').click();
  await page.waitForFunction(() => !window.saltstead.portVoyage.active && !window.saltstead.adventure.ui.busy);
  assert.equal(await page.evaluate(() => window.saltstead.gold), 886, 'payment once at destination');
  assert.equal(await page.evaluate(() => window.saltstead.portVoyage.completed), 1);
  await page.keyboard.press('Escape');
  for (const id of ['nassau', 'havana', 'bristol', 'cape-town']) {
    await page.evaluate(async id => {
      const { portDestination } = await import('/src/port-voyage.js');
      const a = window.saltstead.adventure; a.leave(); a.ashore(portDestination(id));
    }, id);
    await new Promise(r => setTimeout(r, 250));
    await page.screenshot({ path: `media/port-quality-${id}.png` });
  }
  const stats = await page.evaluate(() => ({ calls: window.saltstead.renderer.info.render.calls,
    triangles: window.saltstead.renderer.info.render.triangles, textures: window.saltstead.renderer.info.memory.textures }));
  const repeatTextures = [];
  for (let i = 0; i < 2; i++) {
    await page.evaluate(async () => {
      const { portDestination } = await import('/src/port-voyage.js');
      const a = window.saltstead.adventure; a.leave(); a.ashore(portDestination('cape-town'));
    });
    await new Promise(r => setTimeout(r, 250));
    repeatTextures.push(await page.evaluate(() => window.saltstead.renderer.info.memory.textures));
  }
  assert.ok(repeatTextures.every(n => n <= stats.textures + 1), 'repeated visits do not accumulate GPU textures');
  await page.evaluate(() => { const a = window.saltstead.adventure; a.yaw = Math.PI; });
  await new Promise(r => setTimeout(r, 250));
  await page.screenshot({ path: 'media/port-quality-waterfront.png' });
  writeFileSync('media/port-quality.json', JSON.stringify({ stats, repeatTextures, errors }, null, 2));
  assert.deepEqual(errors, []); console.log('Port rendered:', stats);
} finally { await browser.close(); }
