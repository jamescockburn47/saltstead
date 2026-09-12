import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { acceptPortVoyage, takeCommission, advanceCommission, commissions, delivery, buyDressing, useDressing, portDestination, voyageTrade } from '../src/port-voyage.js';
import { TOWNS, priceAt, acceptCargo } from '../src/town.js';
import { snapshotSave, acceptSave } from '../src/save.js';
import { recoverySnapshot } from '../src/voyage-checkpoint.js';
import { portPerson } from '../src/port-person.js';

for (const id of Object.keys(TOWNS)) for (const offer of commissions(id)) {
  assert.ok(portDestination(offer.to), 'real chart destination');
  const start = acceptPortVoyage(null), active = takeCommission(start, id, offer.to, { [offer.good]: 6 });
  if (offer.quantity) {
    assert.equal(takeCommission(start, id, offer.to, {}), null, 'must load freight at departure');
    assert.equal(voyageTrade(500, { [offer.good]: 6 }, id, offer.good, false, active), null, 'cannot sell reserved freight');
    assert.ok(voyageTrade(500, { [offer.good]: 7 }, id, offer.good, false, active), 'surplus remains tradeable');
  }
  assert.equal(start.active, null, 'acceptance is pure');
  assert.equal(takeCommission(active, id, offer.to), null, 'one active commission');
  const cargo = { [offer.good]: 6 };
  assert.equal(delivery(active, cargo, id), null, 'cannot deliver at origin');
  assert.equal(delivery(active, cargo, offer.to), null, 'destination without sailing is not enough');
  for (let i = 0; i < 100; i++) advanceCommission(active, 100, false);
  assert.equal(active.active.sailed, 0, 'walking, anchoring and port time give no credit');
  for (const n of [NaN, Infinity, -100, 0]) advanceCommission(active, n, true);
  assert.equal(active.active.sailed, 0);
  advanceCommission(active, 999, true); assert.equal(delivery(active, cargo, offer.to), null);
  advanceCommission(active, 1, true);
  if (offer.quantity) assert.equal(delivery(active, { [offer.good]: 5 }, offer.to), null, 'no short freight');
  const paid = delivery(active, cargo, offer.to); assert.ok(paid);
  assert.equal(paid.cargo[offer.good], 6 - offer.quantity);
  assert.equal(paid.reward, offer.reward);
  assert.equal(delivery(paid.portVoyage, cargo, offer.to), null, 'no duplicate payment');
  const next = takeCommission(paid.portVoyage, offer.to, commissions(offer.to)[0].to);
  assert.equal(next.active.sailed, 0, 'another payout requires another voyage');
  assert.ok(offer.reward - offer.quantity * priceAt(id, offer.good).buy > 0, 'freight covers investment');
}
const malformed = acceptPortVoyage({ dressings: Infinity, completed: -4, active: { from: '__proto__', to: 'nassau' } });
assert.deepEqual(malformed, { dressings: 0, completed: 0, active: null });
let s = acceptPortVoyage(null), gold = 100;
assert.equal(buyDressing(s, 23), null);
for (let i = 0; i < 3; i++) { const result = buyDressing(s, gold); s = result.portVoyage; gold = result.gold; }
assert.equal(gold, 28); assert.equal(buyDressing(s, 1000), null);
assert.equal(useDressing(s, 0), null, 'no resurrection'); assert.equal(useDressing(s, 100), null, 'no wasted full-health charge');
const healed = useDressing(s, 75); assert.equal(healed.hp, 100); assert.equal(healed.portVoyage.dressings, 2);
assert.equal(s.dressings, 3, 'healing core is pure');
const ship = { x: 0, z: 0, yaw: 0, trim: 0 };
const checkpoint = snapshotSave(ship, 0, { gold: 80, portVoyage: s });
const voyage = takeCommission(healed.portVoyage, 'port-royal', 'nassau'); advanceCommission(voyage, 1200, true);
const saved = snapshotSave(ship, 5, { gold: 150, cargo: acceptCargo({ rum: 6 }), portVoyage: voyage, checkpoint });
assert.deepEqual(acceptSave(saved).portVoyage, voyage, 'reload retains progress and medicine');
assert.deepEqual(recoverySnapshot(saved).portVoyage, s, 'death restores checkpoint commissions and medicine');
assert.deepEqual(acceptSave(snapshotSave(ship, 0)).portVoyage, acceptPortVoyage(null), 'old saves work');
// Exercise actual generated geometry and animation in Node, rejecting NaN/collapsed people.
for (const role of ['sailor', 'merchant', 'shipwright']) {
  const p = portPerson(2, role); p.animate(.1, true); p.group.updateMatrixWorld(true);
  let meshes = 0;
  p.group.traverse(o => { if (o.isMesh) {
    meshes++; assert.ok(o.geometry.attributes.position.count > 0);
    assert.ok([...o.geometry.attributes.position.array].every(Number.isFinite));
  } });
  assert.ok(meshes > 10 && meshes < 50, `${role}: bounded articulated model (${meshes})`);
}
for (const file of ['port-art', 'port-person', 'port-voyage', 'port-services', 'town-buildings', 'town-dressing', 'town-scene', 'adventure'])
  assert.ok(readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8').split('\n').length <= 300, `${file}: source line cap`);
console.log('verify-port-voyage: sea-only rewards, freight, finite medicine, recovery and articulated geometry OK');
