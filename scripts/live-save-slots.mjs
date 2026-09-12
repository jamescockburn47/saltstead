// Actual IndexedDB in a fresh, private browser. Never opens the user's browser data.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:5199').origin;
const browser = await puppeteer.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', request => request.url() === origin + '/save-slot-probe'
    ? request.respond({ contentType: 'text/html', body: '<!doctype html><title>Save isolation probe</title>' })
    : request.continue());
  await page.goto(origin + '/save-slot-probe');
  const checks = await page.evaluate(async () => {
    const { createSaveStorage } = await import('/src/save-storage.js');
    let checks = 0;
    const check = (condition, message) => { if (!condition) throw new Error(message); checks++; };
    const account = acct => ({ acct });
    const access = async work => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('saltstead', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('meta');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction('meta', 'readwrite'); let result;
          work(tx.objectStore('meta'), value => { result = value; });
          tx.oncomplete = () => resolve(result); tx.onerror = () => reject(tx.error);
        });
      } finally { db.close(); }
    };
    const get = key => access((store, result) => {
      const request = store.get(key); request.onsuccess = () => result(request.result);
    });
    const reset = () => access(store => store.clear());
    await reset();
    await access(store => store.put({ owner: 'legacy', gold: 17 }, 'game'));
    const saves = createSaveStorage();
    await saves.configure(null, { migrateLegacy: true });
    check((await saves.load()).gold === 17, 'Guest inherits the initial signed-out legacy voyage');
    check((await get('game')).gold === 17, 'Legacy source retained');
    await saves.configure(account('A'), { migrateLegacy: true });
    check(await saves.load() === undefined, 'Later login cannot inherit the legacy guest game');
    const original = { owner: 'A', gold: 101 };
    const writeA = saves.save(original); original.gold = 999;
    const readA = saves.load();
    const switchB = saves.configure(account('B'));
    const writeB = saves.save({ owner: 'B', gold: 202 });
    await Promise.all([writeA, switchB, writeB]);
    check((await readA).gold === 101, 'Queued read and write retain invoking player and cloned snapshot');
    check((await saves.load()).owner === 'B', 'Second player has an independent slot');
    await saves.configure(account('A'));
    const lateWrite = saves.save({ owner: 'A', gold: 303 });
    const eraseA = saves.clear();
    const emptyA = saves.load();
    const switchBack = saves.configure(account('B'));
    await Promise.all([lateWrite, eraseA, switchBack]);
    check(await emptyA === undefined, 'Clear is ordered after pending writes: deleted game cannot resurrect');
    check((await saves.load()).gold === 202, 'Clearing one player never deletes the other');
    await saves.configure(null);
    check((await saves.load()).gold === 17, 'Guest slot remains intact after both invited players');
    await reset();
    await access(store => store.put({ owner: 'legacy' }, 'game'));
    await saves.configure(account('A'), { migrateLegacy: true });
    check((await saves.load()).owner === 'legacy', 'Initial signed-in player retains pre-upgrade save');
    await saves.configure(account('B'), { migrateLegacy: true });
    check(await saves.load() === undefined, 'Other account never inherits migrated signed-in voyage');
    await reset();
    await access(store => {
      store.put({ owner: 'legacy' }, 'game'); store.put({ owner: 'existing' }, 'game:account:A');
    });
    await saves.configure(account('A'), { migrateLegacy: true });
    check((await saves.load()).owner === 'existing', 'Migration never overwrites an existing account save');
    check((await get('game')).owner === 'legacy', 'Superseded legacy backup is still preserved');
    await reset();
    await access(store => store.put({ owner: 'legacy' }, 'game'));
    const otherTab = createSaveStorage();
    await Promise.all([saves.configure(account('A'), { migrateLegacy: true }),
      otherTab.configure(account('B'), { migrateLegacy: true })]);
    const inherited = [await saves.load(), await otherTab.load()].filter(Boolean);
    check(inherited.length === 1, 'Concurrent migration has exactly one owner');
    check(['game:account:A', 'game:account:B'].includes((await get('game:legacy-owner')).slot), 'Migration owner recorded transactionally');
    const api = await import('/src/save.js');
    await api.configureSaveSlot(account('captain'));
    const snapshot = api.snapshotSave({ x: 1, z: 2, yaw: 0, trim: 0.5 }, 5,
      { captainName: 'Rose', shipName: 'Evening Star' });
    await api.saveGame(snapshot);
    check(await api.hasSave(), 'Public save API reads selected player');
    await api.configureSaveSlot(account('other'));
    check(!await api.hasSave(), 'Public save API cannot see another player voyage');
    await api.configureSaveSlot(account('captain'));
    const restored = await api.loadGame();
    check(restored.captainName === 'Rose' && restored.shipName === 'Evening Star', 'Names survive account switch and reload');
    await Promise.all([api.saveGame(snapshot), api.clearSave()]);
    check(!await api.hasSave(), 'Public clear API also drains writes before deletion');
    await api.saveGame(snapshot);
    return checks;
  });
  assert.equal(checks, 18);
  await page.reload();
  const restored = await page.evaluate(async () => {
    const api = await import('/src/save.js');
    await api.configureSaveSlot({ acct: 'captain' });
    const captain = await api.loadGame();
    await api.configureSaveSlot({ acct: 'other' });
    return { captain, other: await api.loadGame() };
  });
  assert.equal(restored.captain.shipName, 'Evening Star');
  assert.equal(restored.captain.captainName, 'Rose');
  assert.equal(restored.other, null);
  console.log(`PASS: ${checks + 3} real IndexedDB migration, account isolation, queued write/clear and name checks`);
} finally { await browser.close(); }
