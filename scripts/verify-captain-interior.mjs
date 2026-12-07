import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HULLS } from '../src/shipyard.js';
import { buildCaptainInterior } from '../src/captain-interior.js';
import { captainLayout, nearestCaptainStation, walkInterior } from '../src/captain-layout.js';

const REQUIRED = ['voyage', 'research', 'crew', 'stores', 'work'];
const inside = (frame, p, margin = 0) => p.x >= frame.minX + margin && p.x <= frame.maxX - margin
  && p.z >= frame.minZ + margin && p.z <= frame.maxZ - margin;

function reachable(layout, start, station) {
  const step = Math.max(.12, layout.s * .12), queue = [start], seen = new Set();
  const key = p => `${Math.round(p.x / (step / 4))}:${Math.round(p.z / (step / 4))}`;
  seen.add(key(start));
  for (let at = 0; at < queue.length && at < 30000; at++) {
    const p = queue[at];
    if (Math.hypot(p.x - station.x, p.z - station.z) <= station.radius * .85) return p;
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const next = walkInterior(layout, p, { x: p.x + dx, z: p.z + dz });
      if (Math.hypot(next.x - p.x, next.z - p.z) < step * .8) continue;
      const k = key(next); if (!seen.has(k)) { seen.add(k); queue.push(next); }
    }
  }
  return null;
}

for (const hull of HULLS) {
  const layout = captainLayout(hull.spec, !!hull.below);
  assert.deepEqual(captainLayout(hull.spec, !!hull.below), layout, `${hull.id}: deterministic layout`);
  assert(layout.stations.every(s => inside(layout.frame, s)), `${hull.id}: stations stay aboard`);
  assert(layout.obstacles.every(o => inside(layout.frame, { x: o.x - o.w / 2, z: o.z - o.d / 2 })
    && inside(layout.frame, { x: o.x + o.w / 2, z: o.z + o.d / 2 })), `${hull.id}: furniture stays aboard`);
  const start = hull.below ? { ...layout.frame.hatch } : { x: 0, z: 0 };
  if (hull.below) {
    assert.deepEqual(layout.stations.map(s => s.id), REQUIRED, `${hull.id}: all working stations`);
    const s = layout.s, doorFore = { x: 0, z: -1.8 * s - .3 * s };
    const doorAft = { x: 0, z: -1.8 * s + .3 * s };
    const through = walkInterior(layout, doorAft, doorFore);
    assert(Math.hypot(through.x - doorFore.x, through.z - doorFore.z) < .05,
      `${hull.id}: cabin doorway remains physically open`);
    // F12 regression check: ladder and stern bookshelf block walking/eye clipping.
    const ladderZ = layout.frame.hatch.z + .4 * s;
    const againstLadder = walkInterior(layout, { x: 0, z: layout.frame.hatch.z }, { x: 0, z: ladderZ });
    assert(Math.abs(againstLadder.z - ladderZ) > .15, `${hull.id}: companionway ladder blocks walking through rungs`);
    const shelfZ = layout.frame.minZ + .17;
    const againstShelf = walkInterior(layout, { x: -.56 * s, z: -2.4 * s }, { x: -.56 * s, z: shelfZ });
    assert(againstShelf.z > layout.frame.minZ + .34, `${hull.id}: stern bookshelf keeps belowCamera eye clear of books`);
  } else assert.deepEqual(layout.stations.map(s => s.id), ['voyage'], `${hull.id}: deck locker retains essentials`);
  for (const station of layout.stations) {
    const point = reachable(layout, start, station);
    assert(point, `${hull.id}: ${station.id} reachable by walking from the companionway`);
    assert.equal(nearestCaptainStation(layout, point, station.mode)?.id, station.id,
      `${hull.id}: ${station.id} interaction resolves at the reached point`);
  }
  if (!hull.below) continue;
  const interior = buildCaptainInterior(hull);
  assert.equal(interior.userData.layout.stations.length, REQUIRED.length);
  assert.equal(typeof interior.userData.setStocks, 'function');
  interior.userData.setStocks({ food: 0, water: .5, repair: 1 });
  const bounds = new THREE.Box3().setFromObject(interior);
  assert([...bounds.min, ...bounds.max].every(Number.isFinite), `${hull.id}: furniture geometry finite`);
  let meshes = 0; interior.traverse(o => { if (o.isMesh) meshes++; });
  assert(meshes >= 80, `${hull.id}: the working interior contains its fixtures (${meshes})`);
}

console.log('Captain interior verified: seven hulls, open cabin door, reachable stations and finite working furniture.');
