// Real guest entry, selector, saved voyage and interrupted-boarding recovery.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
mkdirSync('media', { recursive: true });
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1440, height: 1000 }, args: ['--enable-gpu'] });
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.argv[2] || 'http://127.0.0.1:5199', { waitUntil: 'networkidle2' });
  await page.click('#btnguest'); await page.click('#btnnew');
  await page.select('#startport', 'hong-kong');
  await page.screenshot({ path: 'media/eastern-start-selector.png' });
  await page.click('#btnpirate');
  await page.waitForFunction(() => window.saltstead?.checkpoint?.startingPort === 'hong-kong');
  await page.evaluate(() => document.getElementById('briefingclose').click());
  const initial = await page.evaluate(async () => {
    const g = window.saltstead; g.ship.speed = 0; g.anchorDown = true;
    await g.persist();
    const { nearestHaven } = await import('/src/port.js');
    const { worldToLatLon } = await import('/src/earth.js');
    const ll = worldToLatLon(g.ship.x, g.ship.z);
    return { id: g.startingPort, name: g.checkpointName, port: nearestHaven(ll.lat, ll.lon).haven.id,
      x: g.ship.x, z: g.ship.z, checkpoint: g.checkpoint.ship };
  });
  assert.equal(initial.id, 'hong-kong'); assert.equal(initial.port, 'hong-kong');
  assert.equal(initial.name, 'Hong Kong departure');
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => !document.getElementById('btncontinue').disabled);
  await page.click('#btnnew'); await page.select('#startport', 'nagasaki');
  await page.click('#btncontinue');
  await page.waitForFunction(() => !!window.saltstead);
  assert.deepEqual(await page.evaluate(() => {
    const g = window.saltstead; return { id: g.startingPort, x: g.ship.x, z: g.ship.z };
  }), { id: initial.id, x: initial.x, z: initial.z });
  await page.evaluate(async () => {
    const g = window.saltstead;
    // The same durable marker the boarding transition writes, without a slow fight.
    g.ship.x += 200; g.gold = 999; g.checkpointReturn = true; await g.persist();
  });
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => !document.getElementById('btncontinue').disabled);
  await page.click('#btncontinue'); await page.waitForFunction(() => !!window.saltstead);
  const recovered = await page.evaluate(() => {
    const g = window.saltstead; return { id: g.startingPort, name: g.checkpointName, gold: g.gold,
      x: g.ship.x, z: g.ship.z };
  });
  assert.equal(recovered.id, 'hong-kong'); assert.equal(recovered.name, initial.name);
  assert.equal(recovered.gold, 0);
  assert.equal(recovered.x, initial.checkpoint.x); assert.equal(recovered.z, initial.checkpoint.z);
  await page.reload({ waitUntil: 'networkidle2' });
  await page.click('#btnnew'); await page.select('#startport', 'nagasaki'); await page.click('#btnnavy');
  await page.waitForFunction(() => window.saltstead?.startingPort === 'nagasaki');
  assert.equal(await page.evaluate(() => window.saltstead.faction), 'navy');
  assert.equal(await page.evaluate(() => window.saltstead.checkpointName), 'Nagasaki departure');
  await page.evaluate(() => window.saltstead.persist());
  await page.reload({ waitUntil: 'networkidle2' });
  await page.click('#btnnew');
  await page.evaluate(() => {
    const select = document.getElementById('startport');
    select.add(new Option('Invalid harbour fixture', 'missing-harbour'));
    select.value = 'missing-harbour';
  });
  await page.click('#btnnavy');
  await page.waitForFunction(() => document.getElementById('starterror').textContent.includes('listed departure'));
  assert.equal(await page.evaluate(async () => (await (await import('/src/save.js')).loadGame()).startingPort), 'nagasaki',
    'failed preflight preserves the existing voyage');
  assert.deepEqual(errors, []);
  console.log('PASS: guest → Hong Kong, continue ignores selector, checkpoint returns east, new navy → Nagasaki');
} finally { await browser.close(); }
