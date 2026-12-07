import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';

const url = process.argv[2] || 'http://127.0.0.1:5199';
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1440, height: 900 } });
const errors = [];

try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url, { waitUntil: 'networkidle2' });
  await page.click('#btnguest');
  await page.waitForSelector('#btnnew', { visible: true });
  await page.click('#btnnew');
  await page.click('#btnpirate');
  await page.waitForSelector('.home-card', { visible: true });
  await page.click('.home-card');
  await page.waitForFunction(() => !!window.saltstead?.captaincy, { timeout: 20000 });
  await page.$eval('#briefingclose', element => element.click());

  const before = await page.evaluate(async () => {
    const g = window.saltstead;
    g.ship.speed = 0; g.putIn();
    g.gold = 500;
    Object.assign(g.captaincy.state.stores, { food: 0, water: 0, repair: 0 });
    const quote = g.captaincy.quoteRestock('full');
    await g.persist();
    return { gold: g.gold, quote, capacity: g.captaincy.report().capacity };
  });
  assert(before.quote.total > 0 && before.quote.canBuy, 'fixture must require an affordable purchase');

  await page.keyboard.press('KeyH');
  await page.click('[data-tab="stores"]');
  const clicked = await page.evaluate(() => {
    const button = [...document.querySelectorAll('.desk-action')]
      .find(element => element.textContent.startsWith('Fill the lockers'));
    if (!button || button.disabled) return false;
    button.click();
    return true;
  });
  assert(clicked, 'the home chandler exposes an enabled full-restock action');
  await page.waitForFunction(capacity => {
    const report = window.saltstead.captaincy.report();
    return Object.keys(capacity).every(kind => Math.abs(report.stores[kind] - capacity[kind]) < 1e-9);
  }, {}, before.capacity);
  await page.waitForFunction(() => [...document.querySelectorAll('.desk-action')]
    .some(element => element.textContent.startsWith('Fill the lockers') && !element.disabled));
  const bought = await page.evaluate(() => ({
    gold: window.saltstead.gold,
    captaincy: window.saltstead.captaincy.snapshot(),
    message: document.querySelector('.desk-message')?.textContent,
  }));
  assert.equal(bought.gold, before.gold - before.quote.total, 'visible integer quote is charged exactly once');
  assert.match(bought.message, /Stores loaded for \d+ doubloons/);

  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => !document.querySelector('#btncontinue').disabled);
  await page.click('#btncontinue');
  await page.waitForFunction(() => !!window.saltstead?.captaincy, { timeout: 20000 });
  const restored = await page.evaluate(() => ({
    gold: window.saltstead.gold,
    captaincy: window.saltstead.captaincy.snapshot(),
  }));
  assert.equal(restored.gold, bought.gold, 'restock charge survives reload');
  assert.deepEqual(restored.captaincy.stores, bought.captaincy.stores, 'loaded quantities survive reload');
  assert.deepEqual(errors, [], 'entry, purchase and reload raise no page error');
  console.log('V2 economy live: home chandler click conserves price and quantities through save reload.');
} finally {
  await browser.close();
}
