import assert from 'node:assert/strict';
import { trafficZoneAt, cellDramas } from '../src/traffic-density.js';
import { surrenderScore, parleyOptions, cargoEstimateLabel, dramaLabel } from '../src/sea-parley.js';
import { latLonToWorld } from '../src/earth.js';
import { CELL } from '../src/merchants.js';

// 1. Harbour approach vs deep blue ocean classification.
const pr = latLonToWorld(17.94, -76.84); // Port Royal
const prZone = trafficZoneAt(pr.x, pr.z);
assert.equal(prZone.band, 'harbour-approach', 'Port Royal classified as busy harbour-approach');

const midPac = latLonToWorld(-25, -135);
const pacZone = trafficZoneAt(midPac.x, midPac.z);
assert.equal(pacZone.band, 'deep-blue', 'Mid South Pacific classified as deep-blue');

// 2. Deterministic sea dramas spawn convoys, chases, and distressed hulls across active trade cells.
let foundApproach = 0, foundConvoy = 0, foundChase = 0, foundDistress = 0;
for (let cx = -16; cx <= 2; cx++) {
  for (let cz = -12; cz <= 2; cz++) {
    const list = cellDramas(cx, cz);
    const list2 = cellDramas(cx, cz);
    assert.deepEqual(list.map(x => x.id), list2.map(x => x.id), 'cellDramas must be deterministic');
    for (const s of list) {
      if (s.drama === 'approach') foundApproach++;
      if (s.drama === 'convoy') foundConvoy++;
      if (s.drama === 'chase-hunter') foundChase++;
      if (s.drama === 'distress') foundDistress++;
    }
  }
}
assert(foundApproach >= 2, `Expected busy harbour approaches, got ${foundApproach}`);
assert(foundConvoy >= 1, `Expected escorted convoys on trade corridors, got ${foundConvoy}`);
assert(foundChase >= 1, `Expected live raider-vs-trader chases, got ${foundChase}`);
assert(foundDistress >= 1, `Expected distressed ships firing flares, got ${foundDistress}`);

// 3. Sea Parley: intimidation, bloodless surrender, Kraken figurehead bonus, distress aid & supplies.
const smallCoaster = { id: 'm1', type: 'trader', profile: 'coaster', purse: 140, condition: { hull: 0.9, rig: 0.9 } };
const sloopPlayer = { guns: 1, crew: 2, faction: 'pirate', gold: 100, relics: [] };
const frigatePlayer = { guns: 5, crew: 12, faction: 'pirate', gold: 200, relics: ['kraken-figurehead'] };
assert(surrenderScore(frigatePlayer, smallCoaster) > surrenderScore(sloopPlayer, smallCoaster), 'Frigate + Kraken figurehead intimidates coaster more than sloop');
assert(surrenderScore(frigatePlayer, smallCoaster) >= 0.55, 'Outgunning frigate triggers bloodless surrender');

const distressShip = { id: 'd1', type: 'trader', profile: 'supply-trader', drama: 'distress', purse: 260, condition: { hull: 0.4, rig: 0.2 } };
const dOpts = parleyOptions({ guns: 2, crew: 4, faction: 'navy', gold: 100, relics: [] }, distressShip);
assert(dOpts.some(o => o.id === 'aid-distress'), 'Distressed vessel offers aid option');
assert(dOpts.some(o => o.id === 'buy-supplies'), 'Supply vessel offers mid-ocean provisions');
assert(dOpts.some(o => o.id === 'swap-rumour'), 'Non-hostile vessel shares sea rumours');
assert(cargoEstimateLabel({ type: 'indiaman', purse: 500 }).includes('rich'), 'Rich Indiaman waterline label');
assert(dramaLabel(distressShip).includes('Signal Flare'), 'Distress drama label');

console.log(`Encounters polish: approaches=${foundApproach}, convoys=${foundConvoy}, chases=${foundChase}, distress=${foundDistress}; parley & spyglass labels verified.`);
