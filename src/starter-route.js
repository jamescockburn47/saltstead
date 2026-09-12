// A short, repeatable training passage from the actual hull, never a relocation.
import { PORTS } from './ports.js';
import { LEGENDS } from './legends.js';
import { nearestHaven } from './port.js';
import { worldToLatLon, dxWrap, wrapX, coastDistGame } from './earth.js';
import { route } from './lanes.js';
import { seaLeg, seaPath } from './sea-clearance.js';
import { ZONE_R, zoneOf } from './legendfx.js';

const HARBOURS = [...PORTS, ...LEGENDS.filter(p => p.kind === 'haven')];
const ZONES = Object.keys(ZONE_R).map(zoneOf).filter(Boolean);
export function starterHarbour(startingPort, x, z) {
  const named = HARBOURS.find(p => p.id === startingPort);
  if (named) return named;
  if (![x, z].every(Number.isFinite)) return null;
  const ll = worldToLatLon(x, z);
  return nearestHaven(ll.lat, ll.lon)?.haven || null;
}

// Reject a whole segment crossing a danger circle, including between waypoints.
function quietLeg(a, b) {
  const dx = dxWrap(a.x, b.x), dz = b.z - a.z, length2 = dx * dx + dz * dz;
  return ZONES.every(c => {
    const cx = dxWrap(a.x, c.x), cz = c.z - a.z;
    const t = length2 ? Math.max(0, Math.min(1, (cx * dx + cz * dz) / length2)) : 0;
    return Math.hypot(cx - t * dx, cz - t * dz) > c.r;
  });
}
function suitablePath(origin, points, clearance) {
  if (!seaPath(origin.x, origin.z, points, clearance)) return false;
  let previous = origin, length = 0;
  for (const p of points) {
    if (!quietLeg(previous, p)) return false;
    length += Math.hypot(dxWrap(previous.x, p.x), p.z - previous.z);
    previous = p;
  }
  return length <= 2000;
}

export function planStarterTrial(x, z, clearance = 12) {
  if (![x, z, clearance].every(Number.isFinite) || clearance < 0
    || !seaLeg(x, z, x, z, clearance)) return null;
  const origin = { x, z };
  if (!quietLeg(origin, origin)) return null;
  const candidates = [];
  for (const radius of [500, 400, 650]) for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12;
    const buoy = { x: wrapX(x + Math.sin(angle) * radius), z: z + Math.cos(angle) * radius };
    const ll = worldToLatLon(buoy.x, buoy.z);
    if (!seaLeg(buoy.x, buoy.z, buoy.x, buoy.z, Math.max(48, clearance))
      || coastDistGame(ll.lat, ll.lon) < 48 || !quietLeg(buoy, buoy)) continue;
    // Try unobstructed bearings before asking A* to round a nearby headland.
    if (!seaLeg(x, z, buoy.x, buoy.z, clearance) || !quietLeg(origin, buoy)) {
      candidates.push(buoy); continue;
    }
    const result = passage(origin, buoy, clearance);
    if (result) return result;
  }
  for (const buoy of candidates.slice(0, 8)) {
    const result = passage(origin, buoy, clearance);
    if (result) return result;
  }
  return null;
}

function passage(origin, buoy, clearance) {
  const outward = route(origin.x, origin.z, buoy.x, buoy.z, clearance);
  if (!suitablePath(origin, outward, clearance)) return null;
  const homeward = route(buoy.x, buoy.z, origin.x, origin.z, clearance);
  if (!suitablePath(buoy, homeward, clearance)) return null;
  // The route planner may adjust unsafe endpoints. A trial must return exactly home.
  for (const [points, end] of [[outward, buoy], [homeward, origin]]) {
    const last = points.at(-1);
    if (Math.hypot(dxWrap(last.x, end.x), last.z - end.z) > 1e-6) return null;
  }
  return { origin, buoy, outward, homeward };
}
