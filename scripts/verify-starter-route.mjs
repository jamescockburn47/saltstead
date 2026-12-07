import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { starterHarbour, planStarterTrial } from '../src/starter-route.js';
import { START_PORTS, startingAnchorage } from '../src/starts.js';
import { latLonToWorld, dxWrap, coastDistGame, worldToLatLon } from '../src/earth.js';
import { seaDestination } from '../src/searoute.js';
import { seaLeg, seaPath } from '../src/sea-clearance.js';
import { ZONE_R, zoneOf, legendAt } from '../src/legendfx.js';

function check(label, origin) {
  const plan = planStarterTrial(origin.x, origin.z);
  assert.ok(plan, `${label}: a short training passage exists`);
  assert.deepEqual(plan.origin, origin, `${label}: never relocate the actual ship`);
  assert.deepEqual(plan, planStarterTrial(origin.x, origin.z), 'repeatable route');
  const distance = Math.hypot(dxWrap(origin.x, plan.buoy.x), plan.buoy.z - origin.z);
  assert(distance >= 350 && distance <= 700, `${label}: a modest visible offshore objective`);
  const ll = worldToLatLon(plan.buoy.x, plan.buoy.z);
  assert(seaLeg(plan.buoy.x, plan.buoy.z, plan.buoy.x, plan.buoy.z, 48));
  assert(coastDistGame(ll.lat, ll.lon) >= 48 && !legendAt(ll.lat, ll.lon));
  if (label.startsWith('osaka ')) {
    assert(!seaLeg(origin.x, origin.z, plan.buoy.x, plan.buoy.z, 12), 'Osaka rejects the plausible direct line through land');
    assert(plan.outward.length > 1, 'Osaka actually routes around the headland');
  }
  for (const [start, points, end] of [[origin, plan.outward, plan.buoy], [plan.buoy, plan.homeward, origin]]) {
    assert(seaPath(start.x, start.z, points, 12), `${label}: every leg has exact hull clearance`);
    assert.deepEqual(points.at(-1), end, `${label}: endpoints are not silently snapped`);
    let a = start, length = 0;
    for (const b of points) {
      const dx = dxWrap(a.x, b.x), dz = b.z - a.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 5));
      length += Math.hypot(dx, dz);
      for (let i = 0; i <= n; i++) {
        const p = worldToLatLon(a.x + dx * i / n, a.z + dz * i / n);
        assert(!legendAt(p.lat, p.lon), `${label}: no ambush zone between waypoints`);
      }
      a = b;
    }
    assert(length <= 2000, `${label}: no long detour in a first lesson`);
  }
  console.log(`  ${label}: ${Math.round(distance)}m offshore, ${plan.outward.length}/${plan.homeward.length} waypoints`);
}
let checked = 0, refused = 0;
for (const [id, faction] of [...START_PORTS.map(p => [p.id, p.faction]), [null, 'pirate'], [null, 'navy']]) {
  const start = startingAnchorage(id, faction), origin = latLonToWorld(start.lat, start.lon);
  check(`${id || 'default'} ${faction} departure`, origin); checked++;
  const harbour = starterHarbour(start.id, origin.x, origin.z);
  assert(harbour);
  if (id) assert.equal(harbour.id, id);
  assert.equal(starterHarbour('invalid', origin.x, origin.z)?.id,
    starterHarbour(null, origin.x, origin.z)?.id, 'old or invalid origin uses actual nearest harbour');
  const raw = latLonToWorld(harbour.lat, harbour.lon), approach = seaDestination(raw.x, raw.z, 12);
  assert(approach, `${harbour.id}: reachable water approach`);
  const approachLL = worldToLatLon(approach.x, approach.z);
  if (legendAt(approachLL.lat, approachLL.lon)) {
    assert.equal(planStarterTrial(approach.x, approach.z), null, 'an active legend origin must be refused');
    console.log(`  ${harbour.id} port approach: refused active legend water; use safe departure`); refused++;
  } else { check(`${harbour.id} port approach`, { x: approach.x, z: approach.z }); checked++; }
}
const inland = latLonToWorld(30, 110);
assert.equal(planStarterTrial(inland.x, inland.z), null, 'refuse land instead of snapping the origin');
assert.equal(planStarterTrial(NaN, 0), null);
assert.equal(planStarterTrial(0, Infinity), null);
assert.equal(planStarterTrial(0, 0, -1), null);
assert.equal(starterHarbour(null, NaN, 0), null);
for (const id of Object.keys(ZONE_R)) {
  const c = zoneOf(id);
  if (c) assert.equal(planStarterTrial(c.x, c.z), null, `${id}: no trial in a live legend encounter`);
}
const lines = readFileSync('src/starter-route.js', 'utf8').split('\n').filter(l => l.trim() && !l.trim().startsWith('//'));
assert(lines.length <= 300);
console.log(`PASS: ${checked} short outward/return trials, ${refused} unsafe approaches explicitly refused; exact coast clearance`);
