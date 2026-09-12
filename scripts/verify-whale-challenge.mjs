import assert from 'node:assert/strict';
import { newWhaleChallenge, stepWhaleChallenge } from '../src/whale-challenge.js';
import { SLOOP, GALLEON } from '../src/shipphysics.js';
const run = (move, spec = SLOOP) => {
  const state = newWhaleChallenge(), ship = { x: 0, z: 0, yaw: 0 }, events = [];
  for (let i = 0; i < 130; i++) {
    move(ship, state, i);
    const event = stepWhaleChallenge(state, .1, ship, spec, true);
    if (event.warning || event.hit || event.evaded) events.push({ i, ...event });
  }
  return { state, events };
};
const still = run(() => {});
assert.equal(still.events.filter(e => e.warning).length, 1);
assert.equal(still.events.filter(e => e.hit).length, 1, 'a stationary hull can be struck once');
assert.equal(still.events.filter(e => e.evaded).length, 0);
assert.ok(still.events.find(e => e.hit).i > 50, 'no damage during the five-second tell');
const dodge = run((ship, state, i) => { if (i > 0 && i < 50) ship.z -= 1; });
assert.equal(dodge.events.filter(e => e.hit).length, 0);
assert.equal(dodge.events.filter(e => e.evaded).length, 1, 'leaving locked charge lane earns evasion after passing');
assert.ok(dodge.events.find(e => e.evaded).i > 110);
const state = newWhaleChallenge(), ship = { x: 0, z: 0, yaw: 0 };
stepWhaleChallenge(state, .1, ship, SLOOP, true);
for (let i = 0; i < 80; i++) stepWhaleChallenge(state, .1, ship, SLOOP, true);
assert.deepEqual(stepWhaleChallenge(state, .1, ship, SLOOP, false), { warning: false, hit: false, evaded: false });
assert.equal(state.phase, 'idle', 'leaving zone cancels without awarding a dodge');
assert.equal(run(() => {}, GALLEON).events.filter(e => e.hit).length, 1, 'large hull footprint participates');
const locked = newWhaleChallenge(); stepWhaleChallenge(locked, .1, ship, SLOOP, true);
const target = [locked.targetX, locked.targetZ, locked.yaw];
for (let i = 0; i < 40; i++) { ship.x += 2; stepWhaleChallenge(locked, .1, ship, SLOOP, true); }
assert.deepEqual([locked.targetX, locked.targetZ, locked.yaw], target, 'warning locks aim; whale cannot home on an evading player');
const cross = newWhaleChallenge();
Object.assign(cross, { phase: 'charge', startX: -2, startZ: -20, x: -2, z: -20, yaw: Math.PI / 2,
  travel: 0, previousShip: { x: 0, z: -40 }, struck: false });
const swept = stepWhaleChallenge(cross, .1, { x: 0, z: 0, yaw: 0 }, SLOOP, true);
assert.equal(swept.hit, true, 'relative sweep catches a hull that crosses the charge between samples');
const sailing = newWhaleChallenge(), straightShip = { x: 0, z: 0, yaw: 0, speed: 8 };
let straightHits = 0;
for (let i = 0; i < 130; i++) {
  straightShip.z += .8;
  straightHits += stepWhaleChallenge(sailing, .1, straightShip, SLOOP, true).hit ? 1 : 0;
}
assert.equal(straightHits, 1, 'maintaining the warned course is intercepted, not an automatic evasion');
const turning = newWhaleChallenge(), turningShip = { x: 0, z: 0, yaw: 0, speed: 8 };
let turningHits = 0, turnedProof = 0;
for (let i = 0; i < 130; i++) {
  if (i > 0) turningShip.yaw = Math.min(Math.PI / 2, turningShip.yaw + .04);
  turningShip.x += Math.sin(turningShip.yaw) * .8; turningShip.z += Math.cos(turningShip.yaw) * .8;
  const e = stepWhaleChallenge(turning, .1, turningShip, SLOOP, true);
  turningHits += e.hit ? 1 : 0; turnedProof += e.evaded ? 1 : 0;
}
assert.equal(turningHits, 0); assert.equal(turnedProof, 1, 'a real helm turn evades the committed intercept');
console.log('White Whale verified: five-second fixed warning, dodgeable charge, swept hull hit, no repeated damage, cancellation and recovery.');
