import assert from 'node:assert/strict';
import { pilotOrder, pilotClearance, safeHullMove } from '../src/helm-pilot.js';
import { helmRoute } from '../src/helmsman.js';
import { newShipState, stepShip, SLOOP, GALLEON, oarSpeed } from '../src/shipphysics.js';
import { sailPower } from '../src/sailing.js';
import { route as layRoute } from '../src/lanes.js';
import { seaLeg } from '../src/searoute.js';
import { latLonToWorld, worldToLatLon, coastDistGame, gaitFactor } from '../src/earth.js';

// A peninsula between two safe legs. The old 250 m waypoint circle
// skipped the corner while the newly commanded leg ran through the bank.
const land = (x, z) => x > 80 && x < 160 && z > -200 && z < 120;
const clear = (ax, az, bx, bz) => {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
  for (let i = 0; i <= n; i++) if (land(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false;
  return true;
};
const route = [{ x: 30, z: 180 }, { x: 230, z: 180 }, { x: 230, z: -250 }];
const ship = { ...newShipState(30, 0), yaw: 0 };
assert.equal(helmRoute(ship, route, 0, Math.PI, 0).next, 1, 'counterexample skips the close corner');
assert.equal(helmRoute(ship, route, 0, Math.PI, 0, 1, 1, null, 0, clear).next, 0,
  'water predicate refuses unsafe waypoint skipping');
assert(sailPower(Math.PI / 2, 0, 0) > .6, 'counterexample: trim zero does not furl the sails');
const falseArrival = pilotOrder(newShipState(0, 0), [{ x: 40, z: 0 }], 0,
  { from: 0, speed: 8 }, 0, 1, 2, null, 10, () => false);
assert(falseArrival.blocked && !falseArrival.arrived,
  'a nearby destination beyond a headland is not a completed passage');

// The full route, under the same rudder/trim easing and sweeps drive as
// main, must finish without a shore collision or blocked-passage handback.
for (const spec of [SLOOP, GALLEON]) {
  const s = { ...ship }, wind = { from: 0, speed: 8 };
  let index = 0, arrived = false, usedSweeps = false;
  for (let t = 0; t < 1800; t += .05) {
    const o = pilotOrder(s, route, index, wind, t, 1, 2, null, 60, clear);
    assert(!o.blocked, `${spec.length} m hull kept its safe corridor`);
    index = o.next;
    if (o.arrived) { arrived = true; break; }
    usedSweeps ||= o.sweeps;
    s.rudder += (o.rudder - s.rudder) * .2;
    s.trim += (o.trim - s.trim) * .06;
    const before = { ...s };
    stepShip(s, wind, .05, spec, 1, o.sweeps, o.sweeps ? oarSpeed(spec, 4) : 0);
    if (o.pivot) { s.x = before.x; s.z = before.z; s.speed = 0; }
    const safe = safeHullMove(before, s, spec, (x, z) => land(x, z) ? 4 : -20);
    assert(!safe.blocked, `${spec.length} m hull never clips the peninsula`);
  }
  assert(arrived && usedSweeps, `${spec.length} m hull completes the constrained sea passage`);
}

// A single high-speed move cannot jump an island even with both endpoints
// in water. Side/stern collisions count too, including rotation in place.
const jump = safeHullMove({ x: 0, z: 0, yaw: Math.PI / 2 },
  { x: 80, z: 0, yaw: Math.PI / 2 }, SLOOP, (x) => x >= 31 && x <= 34 ? 5 : -20);
assert(jump.blocked && jump.x < 31);
const turn = safeHullMove({ x: 0, z: 0, yaw: 0 }, { x: 0, z: 0, yaw: Math.PI / 2 },
  GALLEON, (x) => x > 8 ? 5 : -20);
assert(turn.blocked, 'rotating bow and stern cannot swing through a bank');
const inland = safeHullMove({ x: 0, z: 0, yaw: 0 }, { x: 30, z: 0, yaw: 0 }, SLOOP, () => 4);
assert(inland.blocked && inland.x === 0, 'an already overlapping hull cannot roam across land');

// Real Florida, sailed all the way round under an adverse wind. The captain
// never adjusts position: every displacement comes from the ship physics.
// A stale leg from tack drift is replanned from the actual position.
{
  const from = latLonToWorld(27, -83.5), to = latLonToWorld(27, -79.5);
  const s = newShipState(from.x, from.z), wind = { from: Math.PI / 4, speed: 8 };
  s.yaw = Math.PI / 2;
  let road = layRoute(from.x, from.z, to.x, to.z), index = 0, arrived = false, replans = 0;
  assert(road.length > 1 && !seaLeg(from.x, from.z, to.x, to.z, 0));
  for (let t = 0; t < 4000; t += .05) {
    const ll = worldToLatLon(s.x, s.z), coast = coastDistGame(ll.lat, ll.lon);
    let o = pilotOrder(s, road, index, wind, t, 1, 2, null, coast, seaLeg);
    if (o.blocked) {
      road = layRoute(s.x, s.z, to.x, to.z); assert(road);
      o = pilotOrder(s, road, 0, wind, t, 1, 2, null, coast, seaLeg); replans++;
    }
    assert(!o.blocked); index = o.next;
    if (o.arrived) { arrived = true; break; }
    const before = { ...s };
    s.rudder += (o.rudder - s.rudder) * .2; s.trim += (o.trim - s.trim) * .06;
    stepShip(s, wind, .05, SLOOP, o.sweeps ? 1 : gaitFactor(coast), o.sweeps,
      o.sweeps ? oarSpeed(SLOOP, 4) : 0);
    if (o.pivot) { s.x = before.x; s.z = before.z; s.speed = 0; }
    assert(seaLeg(before.x, before.z, s.x, s.z, 0), 'the sailed track never crosses a coastline');
  }
  assert(arrived && replans > 0, 'Florida completes and repairs a wind-drifted leg');
}
assert(pilotClearance(GALLEON) > pilotClearance(SLOOP), 'deep hulls require wider approaches');
console.log('verify-helm-pilot: OK — safe corners, complete passages, sweeps, swept hull collision');
