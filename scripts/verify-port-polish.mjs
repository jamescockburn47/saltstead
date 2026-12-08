import assert from 'node:assert/strict';
import {
  portEventFor, effectivePriceAt, bulkTrade, recordPortMemory, bestTradeSpreads,
} from '../src/port-economy.js';
import { tavernRoster, rosterBonuses } from '../src/tavern-recruits.js';
import { townLayout, TOWNS, GOODS } from '../src/town.js';

// 0. Strictly zero same-port arbitrage across ALL 20 towns x 30 days x 10 goods (including shortages).
for (const id of Object.keys(TOWNS)) {
  for (let d = 0; d < 30; d++) {
    for (const g of GOODS) {
      const p = effectivePriceAt(id, g, d);
      assert(p && p.sell < p.buy, `Arbitrage violation at ${id} day ${d} ${g}: buy=${p?.buy} sell=${p?.sell}`);
    }
  }
}

// 1. Deterministic daily port events vary across ports and days.
const evA = portEventFor('port-royal', 0);
const evA2 = portEventFor('port-royal', 0);
assert.deepEqual(evA, evA2, 'portEventFor must be deterministic');
const seenKinds = new Set();
for (let d = 0; d < 25; d++) seenKinds.add(portEventFor('port-royal', d).kind);
assert(seenKinds.size >= 4, `Expected varied port events across days, got ${[...seenKinds].join(', ')}`);

// 2. Bulk trade (x1, x5, fill/empty) respects cargo cap (24) and non-negative gold.
const startCargo = { rum: 0, sugar: 0, spice: 0, timber: 0 };
const b5 = bulkTrade(500, startCargo, 'port-royal', 'rum', true, 5, 0);
assert(b5 && b5.moved === 5 && b5.cargo.rum === 5 && b5.gold < 500, 'Bulk buy x5 moves 5 crates');
const fill = bulkTrade(5000, b5.cargo, 'port-royal', 'rum', true, 30, 0);
assert(fill && fill.moved === 19 && fill.cargo.rum === 24, 'Bulk fill respects 24-crate hold limit');
const keepRes = bulkTrade(fill.gold, fill.cargo, 'nassau', 'rum', false, 24, 0, 6);
assert(keepRes && keepRes.moved === 18 && keepRes.cargo.rum === 6, 'Bulk sell strictly preserves reserved freight commission crates');
const sellAll = bulkTrade(fill.gold, fill.cargo, 'nassau', 'rum', false, 24, 0);
assert(sellAll && sellAll.moved === 24 && sellAll.cargo.rum === 0 && sellAll.gold > fill.gold, 'Sell all empties hold');
assert.equal(bulkTrade(1, startCargo, 'port-royal', 'rum', true, 1, 0), null, 'Cannot buy without gold');

// 3. Visited-port price memory surfaces profitable trade spreads.
let mem = recordPortMemory({}, 'port-royal', 0);
mem = recordPortMemory(mem, 'london', 0);
mem = recordPortMemory(mem, 'nassau', 0);
const spreads = bestTradeSpreads(mem, 'port-royal', 0, 3);
assert(Array.isArray(spreads), 'bestTradeSpreads returns array');
for (const s of spreads) assert(s.profit >= 4 && s.sellThere > s.buyHere);

// 4. Named tavern recruits & bounded bonuses.
const r1 = tavernRoster('port-royal', 2);
const r2 = tavernRoster('port-royal', 2);
assert.equal(r1.length, 3);
assert.deepEqual(r1, r2, 'tavernRoster must be deterministic');
assert.equal(new Set(r1.map(x => x.role)).size, 3, 'Three distinct roles per tavern');
const bon = rosterBonuses(['gunner', 'bosun', 'helmsman', 'gunner', 'gunner', 'gunner', 'gunner']);
assert(bon.reloadMult >= 0.76 && bon.reloadMult < 1, 'Gunner reload bonus bounded');
assert(bon.wearMult >= 0.68 && bon.wearMult < 1, 'Bosun wear bonus bounded');
assert(bon.helmBonus > 0 && bon.helmBonus <= 0.45, 'Helmsman bonus bounded');

// 5. Foot-only back-alley smuggler exists in town layout without moving Port Royal's established services.
const pr = townLayout('port-royal');
assert.equal(pr.alley?.id, 'smuggler', 'Smuggler alley contact present in town');
assert.equal(pr.services.length, 6, 'Six canonical town services preserved');
const market = pr.services.find(s => s.id === 'market');
assert.equal(market.x, -12);
assert.equal(market.z, 8);

console.log(`Port polish: ${seenKinds.size} event kinds, bulk trade, price memory, named recruits & smuggler alley verified.`);
