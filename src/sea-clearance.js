// Exact swept segment / baked coastline clearance, in the WORLD projection.
// Cell centres and skipped endpoint metres cannot establish navigability.
import { eachCoastSegment, exactLand, dxWrap, wrapX, M_PER_DEG } from './earth.js';

export const SEA_CLEARANCE = 12;
const SIZE = M_PER_DEG; // one-degree broad phase; exact edges decide the result
const WIDTH = 360;
const edges = [], grid = new Map();
const key = (x, z) => `${((x % WIDTH) + WIDTH) % WIDTH},${z}`;
const col = x => Math.floor(x / SIZE);
eachCoastSegment((lon1, lat1, lon2, lat2) => {
  const e = [lon1 * SIZE, -lat1 * SIZE, lon2 * SIZE, -lat2 * SIZE];
  const id = edges.push(e) - 1;
  for (let x = col(Math.min(e[0], e[2])); x <= col(Math.max(e[0], e[2])); x++) {
    for (let z = col(Math.min(e[1], e[3])); z <= col(Math.max(e[1], e[3])); z++) {
      const k = key(x, z);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(id);
    }
  }
});

const cross = (ax, az, bx, bz) => ax * bz - az * bx;
function pointDistance(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

export function segmentDistance(ax, az, bx, bz, cx, cz, dx, dz) {
  const ux = bx - ax, uz = bz - az, vx = dx - cx, vz = dz - cz;
  const den = cross(ux, uz, vx, vz);
  if (Math.abs(den) > 1e-10) {
    const t = cross(cx - ax, cz - az, vx, vz) / den;
    const s = cross(cx - ax, cz - az, ux, uz) / den;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1) return 0;
  }
  return Math.min(pointDistance(ax, az, cx, cz, dx, dz), pointDistance(bx, bz, cx, cz, dx, dz),
    pointDistance(cx, cz, ax, az, bx, bz), pointDistance(dx, dz, ax, az, bx, bz));
}

// No grace regions: even a zero-length land leg is invalid. The broad phase
// samples half-cell intervals and visits neighbours covering the swept radius;
// therefore every intersected edge cell is included, including diagonal grazes.
export function seaLeg(ax, az, bx, bz, clearance = SEA_CLEARANCE) {
  if (![ax, az, bx, bz, clearance].every(Number.isFinite) || clearance < 0
    || Math.abs(az) >= 90 * SIZE || Math.abs(bz) >= 90 * SIZE) return false;
  ax = wrapX(ax); bx = ax + dxWrap(ax, bx);
  if (exactLand(-az / SIZE, ax / SIZE) || exactLand(-bz / SIZE, wrapX(bx) / SIZE)) return false;
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (SIZE * .5)));
  const radius = Math.ceil(clearance / SIZE + .5), seenCells = new Set(), seenEdges = new Set();
  for (let i = 0; i <= n; i++) {
    const x = col(ax + (bx - ax) * i / n), z = col(az + (bz - az) * i / n);
    for (let cx = x - radius; cx <= x + radius; cx++) for (let cz = z - radius; cz <= z + radius; cz++) {
      const k = key(cx, cz);
      if (seenCells.has(k)) continue;
      seenCells.add(k);
      for (const id of grid.get(k) || []) {
        if (seenEdges.has(id)) continue;
        seenEdges.add(id);
        const e = edges[id], ex = ax + dxWrap(ax, e[0]);
        if (segmentDistance(ax, az, bx, bz, ex, e[1], ex + e[2] - e[0], e[3]) <= clearance + 1e-7) return false;
      }
    }
  }
  return true;
}

export function seaPath(x, z, points, clearance = SEA_CLEARANCE) {
  if (!points?.length) return false;
  for (const p of points) {
    if (!seaLeg(x, z, p.x, p.z, clearance)) return false;
    x = p.x; z = p.z;
  }
  return true;
}
