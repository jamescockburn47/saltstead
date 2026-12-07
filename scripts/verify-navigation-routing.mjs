import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { route } from '../src/lanes.js';
import { seaDestination, seaRoute } from '../src/searoute.js';
import { seaLeg, seaPath, segmentDistance } from '../src/sea-clearance.js';
import { pilotClearance } from '../src/helm-pilot.js';
import { shipCapsule } from '../src/collide.js';
import { SPECS } from '../src/shipphysics.js';
import { latLonToWorld, worldToLatLon, exactLand, elevation, eachCoastSegment,
  M_PER_DEG, dxWrap, wrapX } from '../src/earth.js';

const w = (lat, lon) => latLonToWorld(lat, lon);
assert.equal(segmentDistance(0, 0, 10, 10, 0, 10, 10, 0), 0);
assert.equal(segmentDistance(0, 0, 10, 0, 5, 0, 20, 0), 0);
assert.equal(segmentDistance(0, 0, 10, 0, 0, 3, 10, 3), 3);

// The retired grace would skip ALL samples of this 199 m coastal hop.
const badStart = w(23.2, -82.4), badEnd = w(23, -82);
assert(Math.hypot(badStart.x - badEnd.x, badStart.z - badEnd.z) < 300);
assert.equal(seaLeg(badStart.x, badStart.z, badEnd.x, badEnd.z), false);
assert.equal(route(badStart.x, badStart.z, badEnd.x, badEnd.z), null);
const inland = w(40, -100), ocean = w(28, -60);
assert.equal(route(ocean.x, ocean.z, inland.x, inland.z), null, 'no failed-search rhumb fallback');
assert.equal(seaLeg(inland.x, inland.z, inland.x, inland.z), false, 'zero-length land is not sea');
for (const v of [NaN, Infinity]) assert.equal(route(v, 0, 0, 0), null);

// Independent baked-edge oracle: compare indexed clearance with a full scan
// of nearby coastline segments, including thin tongues and oblique crossings.
const coast = [];
eachCoastSegment((ax, az, bx, bz) => coast.push([ax * M_PER_DEG, -az * M_PER_DEG,
  bx * M_PER_DEG, -bz * M_PER_DEG]));
function oracle(a, b, clearance) {
  const aa = worldToLatLon(a.x, a.z), bb = worldToLatLon(b.x, b.z);
  if (exactLand(aa.lat, aa.lon) || exactLand(bb.lat, bb.lon)) return false;
  const bx = a.x + dxWrap(a.x, b.x);
  for (const e of coast) {
    const cx = a.x + dxWrap(a.x, e[0]), dx = cx + e[2] - e[0];
    if (Math.max(cx, dx) < Math.min(a.x, bx) - clearance || Math.min(cx, dx) > Math.max(a.x, bx) + clearance
      || Math.max(e[1], e[3]) < Math.min(a.z, b.z) - clearance || Math.min(e[1], e[3]) > Math.max(a.z, b.z) + clearance) continue;
    if (segmentDistance(a.x, a.z, bx, b.z, cx, e[1], dx, e[3]) <= clearance + 1e-7) return false;
  }
  return true;
}
for (const [lat, lon] of [[25, -80], [36, -5.5], [51, -4], [18, -76], [-34, 18], [10, 180]]) {
  for (let i = 0; i < 12; i++) {
    const a = w(lat + .12 * Math.sin(i), lon + .2 * Math.cos(i));
    const b = { x: wrapX(a.x + 130 * Math.sin(i * 2.1)), z: a.z + 140 * Math.cos(i * 1.7) };
    assert.equal(seaLeg(a.x, a.z, b.x, b.z, 12), oracle(a, b, 12), 'indexed edges agree with full coastline scan');
  }
}

function checkPath(start, points, name, clearance = 12) {
  assert(points?.length, `${name}: route exists`);
  assert(seaPath(start.x, start.z, points, clearance), `${name}: every connection has clearance`);
  let prev = start;
  for (const p of points) {
    const dx = dxWrap(prev.x, p.x), n = Math.max(1, Math.ceil(Math.hypot(dx, p.z - prev.z) / 4));
    for (let i = 0; i <= n; i++) {
      const ll = worldToLatLon(wrapX(prev.x + dx * i / n), prev.z + (p.z - prev.z) * i / n);
      assert(!exactLand(ll.lat, ll.lon), `${name}: independent samples exclude land`);
      if (clearance >= 32) assert(elevation(ll.lat, ll.lon) < -3, `${name}: galleon seabed clearance`);
    }
    prev = p;
  }
}

// Every ordered pair among the five walkable towns, including the previously
// failing Bristol/Cape Town commission. Depart from each safe roadstead.
const ports = [['Port Royal', 17.94, -76.84], ['Nassau', 25.08, -77.35],
  ['Havana', 23.15, -82.36], ['Bristol', 51.3, -3.4], ['Cape Town', -33.85, 18.35]];
for (const [name, lat, lon] of ports) for (const [target, tlat, tlon] of ports) {
  if (name === target) continue;
  const raw = w(lat, lon), start = seaDestination(raw.x, raw.z), end = w(tlat, tlon);
  assert(start, `${name} has a navigable harbour approach`);
  const points = route(start.x, start.z, end.x, end.z);
  checkPath(start, points, `${name} → ${target}`);
  const approach = seaDestination(end.x, end.z);
  assert.deepEqual(points.at(-1), approach, 'the chart endpoint is the safe actual destination');
}

// Deep hulls receive wider routes; memoized small-hull routes cannot contaminate them.
const gulf = w(27, -83.5), atlantic = w(27, -79.5);
const small = seaRoute(gulf.x, gulf.z, atlantic.x, atlantic.z, 12);
checkPath(gulf, seaRoute(gulf.x, gulf.z, atlantic.x, atlantic.z, 32), 'Galleon around Florida', 32);
assert.deepEqual(seaRoute(gulf.x, gulf.z, atlantic.x, atlantic.z, 12), small, 'clearance caches remain deterministic');

// Harbour egress is a short, coastline-free connection; the original nearshore
// point does not weaken clearance along the rest of the passage.
const havana = w(23.15, -82.36), target = w(24, -83);
const leaving = route(havana.x, havana.z, target.x, target.z);
assert(leaving?.length > 1);
assert(seaLeg(havana.x, havana.z, leaving[0].x, leaving[0].z, 0));
assert(Math.hypot(leaving[0].x - havana.x, leaving[0].z - havana.z) <= 200);
checkPath(leaving[0], leaving.slice(1), 'Havana egress');

for (const spec of Object.values(SPECS)) {
  const c = shipCapsule(0, 0, 0, spec);
  const reach = Math.hypot(c.bx - c.ax, c.bz - c.az) * .5 + c.r;
  assert(pilotClearance(spec) >= Math.ceil(reach + Math.max(0, -spec.groundLine) * 6.5),
    `pilotClearance(${spec.length}m) must exceed capsule reach + seabed shoal`);
}
for (const file of ['searoute', 'sea-clearance', 'ocean-route', 'route-heap', 'sea-lanes', 'lanes', 'helm-pilot']) {
  assert(readFileSync(`src/${file}.js`, 'utf8').split('\n').length <= 300, `${file}: source size gate`);
}
console.log('verify-navigation-routing: OK — exact edges, refused land, all 20 town passages, deep hulls, safe egress');
