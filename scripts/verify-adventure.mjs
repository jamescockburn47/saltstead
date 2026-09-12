import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newBoarding, stepBoarding, attack, moveBody, aimDirection, COVER, WEAPONS } from '../src/boarding.js';
import { townLayout, TOWNS, nearService, trade, acceptCargo } from '../src/town.js';
import { acceptSave, snapshotSave } from '../src/save.js';
import { encounterAllowed, encounterBerth, npcCanBoard } from '../src/encounters.js';
import { stepMerchant } from '../src/merchants.js';
import { latLonToWorld } from '../src/earth.js';
import { recoverySnapshot, resumeSnapshot } from '../src/voyage-checkpoint.js';

function duel() {
  const state = newBoarding(1, 0, 1);
  state.phase = 'boarding'; state.elapsed = 2;
  Object.assign(state.player, { x: -2, z: -6, aiming: true });
  Object.assign(state.actors[1], { x: -2, z: 6 });
  return state;
}
let b = duel();
assert.equal(attack(b, b.player, aimDirection(Math.PI, 0)).hit, false, 'valid attack pointing away must miss');
assert.equal(b.actors[1].hp, 100);
assert.equal(attack(b, b.player, aimDirection(0, 0)), null, 'reload prevents another shot');
b.player.cool = 0;
assert.equal(attack(b, b.player, aimDirection(0, 0)).hit, true);
assert.equal(b.actors[1].hp, 56);
b = duel(); b.player.x = 0; b.actors[1].x = 0;
assert.equal(attack(b, b.player, aimDirection(0, 0)).hit, false, 'mast blocks the same geometric ray');
b = duel();
assert.equal(attack(b, b.player, aimDirection(0, 0), 'sword').hit, false, 'sword cannot hit at gun range');
b.player.cool = 0; b.actors[1].z = -4.4;
assert.equal(attack(b, b.player, aimDirection(0, 0), 'sword').hit, true);
b = duel();
assert.equal(attack(b, b.player, aimDirection(0, 0.7), 'musket').hit, false, 'vertical aim misses above the head');
b = duel();
for (let i = 0; i < 3; i++) { b.player.cool = 0; attack(b, b.player, aimDirection(0, 0)); }
assert.equal(b.status, 'won');
const serial = b.serial;
assert.equal(attack(b, b.player, aimDirection(0, 0)), null);
stepBoarding(b, 0.05); assert.equal(b.serial, serial, 'terminal victory is stable');
for (let seed = 1; seed <= 6; seed++) {
  b = newBoarding(seed, 0, 4);
  for (let i = 0; i < 2400 && b.status === 'fighting'; i++) stepBoarding(b, 0.05);
  assert.equal(b.status, 'dead', 'unattended captain must die, not stalemate');
  assert.ok(b.elapsed > 10 && b.elapsed < 120, 'time to death leaves a response window');
}
const a = newBoarding(3, 3, 4), c = newBoarding(3, 3, 4);
for (let i = 0; i < 300; i++) { stepBoarding(a, .05); stepBoarding(c, .05); }
assert.deepEqual(a, c, 'crew AI and outcomes deterministic');
assert.ok(a.shots.length < 25, 'transient shots bounded');
const body = { x: -4, z: -5 };
for (let i = 0; i < 100; i++) moveBody(body, 0, 0.05);
assert.ok(body.z < COVER[0].z - COVER[0].d / 2, 'walk cannot penetrate cover');
for (const id of Object.keys(TOWNS)) {
  const town = townLayout(id); assert.deepEqual(town, townLayout(id));
  for (const service of town.services) {
    const walker = { x: 0, z: -7 };
    for (let i = 0; i < 1600; i++) {
      const z = service.z - walker.z;
      if (Math.abs(z) > .1) moveBody(walker, 0, Math.sign(z) * .08, town.bounds, town.buildings);
      else moveBody(walker, Math.sign(service.x - walker.x) * .08, 0, town.bounds, town.buildings);
    }
    assert.equal(nearService(town, walker)?.id, service.id, `${id}: ${service.id} reachable by walking`);
  }
}
assert.equal(townLayout('random-coast'), null, 'ordinary land remains inaccessible');
assert.equal(trade(0, {}, 'nassau', 'rum', true), null);
assert.equal(trade(100, {}, 'nassau', 'rum', false), null);
const bought = trade(100, {}, 'nassau', 'rum', true);
const sold = trade(bought.gold, bought.cargo, 'nassau', 'rum', false);
assert.ok(sold.gold < 100, 'same-port buy/sell cannot mint gold');
assert.equal(trade(100, { rum: 24 }, 'nassau', 'cloth', true), null);
assert.deepEqual(acceptCargo({ rum: Infinity, sugar: -2, cloth: 500 }), { ...acceptCargo(null), cloth: 24 });
const ship = { x: 1, z: 2, yaw: 0, trim: .5 };
const checkpoint = snapshotSave(ship, 50, { gold: 120, crew: 2, cargo: { rum: 3 } });
const saved = snapshotSave(ship, 70, { gold: 800, checkpoint, checkpointName: 'Nassau Inn' });
const accepted = acceptSave(saved);
assert.equal(accepted.checkpoint.gold, 120); assert.equal(accepted.gold, 800);
assert.equal(accepted.checkpoint.cargo.rum, 3);
assert.equal(accepted.checkpoint.checkpoint, undefined, 'checkpoint recursion impossible');
assert.equal(acceptSave({ ...saved, checkpoint: { ...checkpoint, version: 999 } }).checkpoint, null);
assert.equal(acceptSave({ ...saved, version: 999 }), null, 'forward saves refused');
assert.equal(acceptSave({ ...saved, checkpoint: { ship: {} } }).checkpoint, null);
const interrupted = acceptSave({ ...saved, checkpointReturn: true });
assert.equal(resumeSnapshot(interrupted).gold, 120, 'refresh during battle loses post-checkpoint gains');
assert.equal(resumeSnapshot(interrupted).checkpointReturn, false);
assert.deepEqual(recoverySnapshot(saved).cargo, checkpoint.cargo);
assert.throws(() => recoverySnapshot({}), /checkpoint/);
assert.equal(encounterAllowed({ portDistance: 500, coastDistance: 1000, hostileDistance: 3000 }), false);
assert.equal(encounterAllowed({ portDistance: 5000, coastDistance: 1000, hostileDistance: 3000 }), true);
assert.equal(encounterBerth(ship, 1, () => false), null, 'no spawn on land');
assert.ok(encounterBerth(ship, 1, () => true));
assert.equal(npcCanBoard(20, 1, 1, true), true);
assert.equal(npcCanBoard(20, 8, 1, true), false);
assert.equal(npcCanBoard(20, 0, 0, false), false);
const ocean = latLonToWorld(20, -40);
for (const type of ['navy', 'raider']) {
  const hunter = { type, x: ocean.x, z: ocean.z - 700, yaw: 0, speed: 4, boardQuarry: true };
  let min = 700;
  for (let i = 0; i < 6000 && min > 28; i++) {
    stepMerchant(hunter, ocean.x, ocean.z, .05);
    min = Math.min(min, Math.hypot(hunter.x - ocean.x, hunter.z - ocean.z));
  }
  assert.ok(min < 29, `${type} actually closes from 700m to board a vulnerable ship`);
}
for (const file of ['boarding', 'boarding-fx', 'town', 'adventure', 'adventure-ui', 'adventure-scene', 'voyage-checkpoint', 'encounters']) {
  const source = readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8');
  assert.ok(source.split('\n').length <= 300, `${file} source line cap`);
}
assert.equal(WEAPONS.musket.reload > WEAPONS.pistol.reload, true);
console.log('verify-adventure: aimed combat, death, cover, towns, trade, checkpoints and encounter guards OK');
