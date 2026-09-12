// Deterministic A* over the sea, with exact coastline clearance on EVERY
// connection: endpoints, grid edges, smoothing and the final returned polyline.
// Failure returns null; the caller must never substitute a line through land.
import { exactLand, coastDistGame, latLonToWorld, worldToLatLon, dxWrap, wrapX, M_PER_DEG } from './earth.js';

import { Heap } from './route-heap.js';
import { oceanRoute } from './ocean-route.js';
import { seaLeg, seaPath, SEA_CLEARANCE } from './sea-clearance.js';
export { seaLeg } from './sea-clearance.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ---- the grid ----
export const CELL_DEG = 0.05;                    // 22.2 game metres a cell
const GRID_W = Math.round(360 / CELL_DEG);      // columns wrap east-west
const GRID_H = Math.round(180 / CELL_DEG);
const CELL_M = CELL_DEG * M_PER_DEG;            // world metres per cell step

const colOf = (lon) => ((Math.floor((lon + 180) / CELL_DEG) % GRID_W) + GRID_W) % GRID_W;
const rowOf = (lat) => clamp(Math.floor((90 - lat) / CELL_DEG), 0, GRID_H - 1);
const lonOf = (col) => -180 + (col + 0.5) * CELL_DEG;
const latOf = (row) => 90 - (row + 0.5) * CELL_DEG;
const cellId = (col, row) => row * GRID_W + col;

// ---- lazy per-cell facts (persist across queries — the world never changes) ----
const seaMemo = new Map();   // cellId -> bool: is the cell centre honest water?
function cellSea(col, row, clearance) {
  const id = `${cellId(col, row)}:${clearance}`;
  let v = seaMemo.get(id);
  if (v === undefined) {
    const w = latLonToWorld(latOf(row), lonOf(col));
    v = seaLeg(w.x, w.z, w.x, w.z, clearance);
    seaMemo.set(id, v);
  }
  return v;
}

// coastDist is the dear query (an expanding ring walk over the coastline
// index). Two tiers: a 1-degree block cache answers the open ocean in one
// walk per four hundred cells; only blocks that report the coast within reach
// re-query per cell, where the walk is short anyway.
const BLOCK = 20;            // cells per block side = 1 degree
const blockMemo = new Map(); // blockId -> coastDist at the block centre
const coastMemo = new Map(); // cellId -> coastDist (near-coast cells only)
const BLOCK_DIAG = BLOCK * CELL_M * 0.75;
function cellCoast(col, row) {
  const bc = Math.floor(col / BLOCK), br = Math.floor(row / BLOCK);
  const bid = br * (GRID_W / BLOCK) + bc;
  let bd = blockMemo.get(bid);
  if (bd === undefined) {
    bd = coastDistGame(latOf(br * BLOCK + BLOCK / 2), lonOf(bc * BLOCK + BLOCK / 2));
    blockMemo.set(bid, bd);
  }
  if (bd > 2500 + BLOCK_DIAG) return bd; // gait is saturated out here — exact is wasted work
  const id = cellId(col, row);
  let d = coastMemo.get(id);
  if (d === undefined) {
    d = coastDistGame(latOf(row), lonOf(col));
    coastMemo.set(id, d);
  }
  return d;
}

// ---- the A* itself ----
// 8-connected; edge cost = step metres x the standoff surcharge. With a
// distance cost the straight-line heuristic is EXACT over open water, so the
// search expands only the tight ellipse a blocked course genuinely forces.
// Determinism: the heap breaks ties on insertion order.
const MAX_EXPAND = 30000;   // give up past this many cells — caller falls back
const NEI = [
  [1, 0, CELL_M], [-1, 0, CELL_M], [0, 1, CELL_M], [0, -1, CELL_M],
  [1, 1, CELL_M * Math.SQRT2], [1, -1, CELL_M * Math.SQRT2],
  [-1, 1, CELL_M * Math.SQRT2], [-1, -1, CELL_M * Math.SQRT2],
];

// A connector must be reachable from the actual point, not the opposite side
// of a peninsula. Never snap a departure through land to a nearby grid cell.
function snapToSea(x, z, clearance = SEA_CLEARANCE, maxR = 12) {
  const ll = worldToLatLon(x, z);
  const c0 = colOf(ll.lon), r0 = rowOf(ll.lat);
  for (let r = 0; r <= maxR; r++) {
    const candidates = [];
    for (let row = Math.max(0, r0 - r); row <= Math.min(GRID_H - 1, r0 + r); row++) {
      for (let dc = -r; dc <= r; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(row - r0)) !== r) continue;
        const col = ((c0 + dc) % GRID_W + GRID_W) % GRID_W;
        if (!cellSea(col, row, clearance)) continue;
        const w = latLonToWorld(latOf(row), lonOf(col));
        candidates.push({col, row, ...w, d: Math.hypot(dxWrap(x, w.x), w.z - z)});
      }
    }
    candidates.sort((a, b) => a.d - b.d);
    for (const c of candidates) if (seaLeg(x, z, c.x, c.z, clearance)) return c;
  }
  return null;
}

// Coastal water clicks may move a few metres into the safe roadstead. Land
// clicks are refused. The original unsafe point is NEVER appended to a route.
export function seaDestination(x, z, clearance = SEA_CLEARANCE) {
  if (![x, z, clearance].every(Number.isFinite) || clearance < 0 || clearance > 200 || Math.abs(z) >= 90 * M_PER_DEG) return null;
  x = wrapX(x);
  const ll = worldToLatLon(x, z);
  if (exactLand(ll.lat, ll.lon)) return null;
  if (seaLeg(x, z, x, z, clearance)) return { x, z };
  for (let r = clearance; r <= 200; r += 12) {
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16, p = {x: wrapX(x + Math.sin(a) * r), z: z + Math.cos(a) * r};
      const touch = coastDistGame(ll.lat, ll.lon) < .001;
      const sx = touch ? wrapX(x + Math.sin(a) * .01) : x;
      const sz = touch ? z + Math.cos(a) * .01 : z;
      if (seaLeg(p.x, p.z, p.x, p.z, clearance) && seaLeg(sx, sz, p.x, p.z, 0)) return p;
    }
  }
  return null;
}

// search counters for the verify gate's eyes only — gameplay never reads them
export const _stats = { expanded: 0, found: false };

// wrap-aware world distance between cell centres / points
function cellDist(col, row, gx, gz) {
  const w = latLonToWorld(latOf(row), lonOf(col));
  return Math.hypot(dxWrap(w.x, gx), gz - w.z);
}

// All returned legs have clearance, including the first and final connector.
export function seaRoute(fx, fz, tx, tz, clearance = SEA_CLEARANCE) {
  const destination = seaDestination(tx, tz, clearance);
  if (!destination) return null;
  if (Math.hypot(dxWrap(fx, destination.x), destination.z - fz) > 8000
    && seaLeg(fx, fz, fx, fz, clearance)) {
    const ocean = oceanRoute(fx, fz, destination.x, destination.z, clearance);
    if (ocean) return ocean;
  }
  const forward = searchRoute(fx, fz, tx, tz, clearance);
  if (forward) return forward;
  const a = seaDestination(fx, fz, clearance), b = seaDestination(tx, tz, clearance);
  if (!a || !b || !seaLeg(fx, fz, a.x, a.z, 0)) return null;
  const back = searchRoute(b.x, b.z, a.x, a.z, clearance);
  if (!back) return null;
  const reversed = [b, ...back.slice(0, -1)].reverse();
  if (!seaPath(a.x, a.z, reversed, clearance)) return null;
  return Math.hypot(dxWrap(fx, a.x), fz - a.z) > .01 ? [a, ...reversed] : reversed;
}

function searchRoute(fx, fz, tx, tz, clearance) {
  _stats.expanded = 0; _stats.found = false;
  const destination = seaDestination(tx, tz, clearance);
  if (!destination || !seaLeg(fx, fz, fx, fz, 0)) return null;
  if (!seaLeg(fx, fz, fx, fz, clearance)) {
    const mouth = seaDestination(fx, fz, clearance);
    if (!mouth) return null;
    const tail = searchRoute(mouth.x, mouth.z, destination.x, destination.z, clearance);
    return tail ? [mouth, ...tail] : null;
  }
  tx = destination.x; tz = destination.z;
  if (seaLeg(fx, fz, tx, tz, clearance)) { _stats.found = true; return [destination]; }
  const from = snapToSea(fx, fz, clearance), to = snapToSea(tx, tz, clearance);
  if (!from || !to) return null;
  const goal = latLonToWorld(latOf(to.row), lonOf(to.col));
  const goalId = cellId(to.col, to.row);

  const gScore = new Map(), cameFrom = new Map();
  const open = new Heap();
  let seq = 0;
  const startId = cellId(from.col, from.row);
  gScore.set(startId, 0);
  open.push([1.25 * cellDist(from.col, from.row, goal.x, goal.z), seq++, from.col, from.row]);

  let expanded = 0, found = false;
  const closed = new Set();
  while (open.size) {
    const [, , col, row] = open.pop();
    const id = cellId(col, row);
    if (closed.has(id)) continue;
    closed.add(id);
    if (id === goalId) { found = true; break; }
    if (++expanded > MAX_EXPAND) break;
    _stats.expanded = expanded;
    const g = gScore.get(id);
    const coast = cellCoast(col, row);
    const stride = coast > 1600 ? 32 : coast > 800 ? 16 : coast > 400 ? 8 : coast > 180 ? 4 : 1;
    const pen = coast < 60 ? 1.15 : 1;
    const a = latLonToWorld(latOf(row), lonOf(col));
    if ((expanded % 16 === 0 || cellDist(col, row, goal.x, goal.z) < Math.max(100, stride * CELL_M * 2))
      && seaLeg(a.x, a.z, goal.x, goal.z, clearance)) {
      cameFrom.set(goalId, id); found = true; break;
    }
    for (const [dc, dr, step] of NEI) {
      const nrow = row + dr * stride;
      if (nrow < 0 || nrow >= GRID_H) continue;
      const ncol = ((col + dc * stride) % GRID_W + GRID_W) % GRID_W;
      if (closed.has(cellId(ncol, nrow)) || !cellSea(ncol, nrow, clearance)) continue;
      const b = latLonToWorld(latOf(nrow), lonOf(ncol));
      if (!seaLeg(a.x, a.z, b.x, b.z, clearance)) continue;
      const ng = g + step * stride * pen;
      const nid = cellId(ncol, nrow);
      const old = gScore.get(nid);
      if (old !== undefined && old <= ng) continue;
      gScore.set(nid, ng);
      cameFrom.set(nid, id);
      open.push([ng + 1.25 * cellDist(ncol, nrow, goal.x, goal.z), seq++, ncol, nrow]);
    }
  }
  _stats.found = found;
  if (!found) return null;

  // walk the path back, as world points
  const cells = [];
  for (let id = goalId; id !== undefined; id = cameFrom.get(id)) {
    const row = Math.floor(id / GRID_W), col = id % GRID_W;
    const w = latLonToWorld(latOf(row), lonOf(col));
    cells.unshift({ x: w.x, z: w.z });
  }

  // Keep the actual start in the smoothing input. Grid-centre replacement
  // previously omitted its connector and could jump across a harbour wall.
  cells.unshift({ x: wrapX(fx), z: fz });
  cells.push(destination);
  const out = [];
  let i = 0;
  while (i < cells.length - 1) {
    let j = cells.length - 1;
    for (; j > i; j--) if (seaLeg(cells[i].x, cells[i].z, cells[j].x, cells[j].z, clearance)) break;
    if (j === i) return null;
    out.push(cells[j]); i = j;
  }
  return seaPath(fx, fz, out, clearance) ? out : null;
}
