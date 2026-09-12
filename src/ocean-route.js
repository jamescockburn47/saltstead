// Ocean-scale A* complements the fine coastal search. Both use exact edges;
// this grid is a search accelerator, never a substitute coastline mask.
import { Heap } from './route-heap.js';
import { seaLeg, seaPath } from './sea-clearance.js';
import { dxWrap, wrapX, M_PER_DEG } from './earth.js';

const STEP = 2 * M_PER_DEG, W = 180, H = 90;
const point = id => ({ x: -180 * M_PER_DEG + (id % W + .5) * STEP,
  z: -90 * M_PER_DEG + (Math.floor(id / W) + .5) * STEP });
const distance = (a, b) => Math.hypot(dxWrap(a.x, b.x), b.z - a.z);
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const memo = new Map();
function edge(a, b, clearance) {
  const k = `${Math.min(a, b)}:${Math.max(a, b)}:${clearance}`;
  if (!memo.has(k)) {
    const p = point(a), q = point(b);
    memo.set(k, seaLeg(p.x, p.z, q.x, q.z, clearance));
  }
  return memo.get(k);
}

function connectors(p, clearance) {
  const cx = Math.floor((wrapX(p.x) + 180 * M_PER_DEG) / STEP);
  const cz = Math.floor((p.z + 90 * M_PER_DEG) / STEP);
  const candidates = [];
  for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
    const z = cz + dz, x = ((cx + dx) % W + W) % W;
    if (z < 0 || z >= H) continue;
    const id = z * W + x, q = point(id);
    candidates.push({ id, d: distance(p, q), p: q });
  }
  candidates.sort((a, b) => a.d - b.d);
  return candidates.filter(c => seaLeg(p.x, p.z, c.p.x, c.p.z, clearance)).slice(0, 12);
}

export function oceanRoute(ax, az, bx, bz, clearance) {
  const a = { x: ax, z: az }, b = { x: bx, z: bz };
  if (seaLeg(ax, az, bx, bz, clearance)) return [b];
  const starts = connectors(a, clearance), ends = connectors(b, clearance);
  if (!starts.length || !ends.length) return null;
  const goals = new Map(ends.map(c => [c.id, c.d]));
  const heap = new Heap(), scores = new Map(), previous = new Map(), closed = new Set();
  let seq = 0, found = null;
  for (const c of starts) {
    scores.set(c.id, c.d);
    heap.push([c.d + distance(c.p, b), seq++, c.id]);
  }
  while (heap.size && closed.size < W * H) {
    const [, , id] = heap.pop();
    if (closed.has(id)) continue;
    closed.add(id);
    if (goals.has(id)) { found = id; break; }
    const x = id % W, z = Math.floor(id / W), p = point(id);
    for (const [dx, dz] of NEIGHBOURS) {
      if (z + dz < 0 || z + dz >= H) continue;
      const next = (z + dz) * W + ((x + dx) % W + W) % W;
      if (closed.has(next) || !edge(id, next, clearance)) continue;
      const q = point(next), g = scores.get(id) + distance(p, q);
      if (g >= (scores.get(next) ?? Infinity)) continue;
      scores.set(next, g); previous.set(next, id);
      heap.push([g + 1.15 * distance(q, b), seq++, next]);
    }
  }
  if (found === null) return null;
  const points = [b];
  for (let id = found; id !== undefined; id = previous.get(id)) points.unshift(point(id));
  points.unshift(a);
  const result = [];
  for (let i = 0; i < points.length - 1;) {
    let j = points.length - 1;
    while (j > i && !seaLeg(points[i].x, points[i].z, points[j].x, points[j].z, clearance)) j--;
    if (j === i) return null;
    result.push(points[j]); i = j;
  }
  return seaPath(ax, az, result, clearance) ? result : null;
}
