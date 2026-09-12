// The White Whale commits to a visible line. The warning, model and collision
// share these world coordinates; there is no proximity timer that deals damage.
import { dxWrap, wrapX } from './earth.js';
export const WHALE_TELL = 5, WHALE_SPEED = 30, WHALE_RECOVER = 20;
const WHALE_RADIUS = 4.5, CHARGE_HALF = 105;
export function newWhaleChallenge() {
  return { phase: 'idle', time: 0, x: 0, z: 0, yaw: 0, cycle: 0, struck: false, previousShip: null };
}
function begin(state, ship) {
  state.phase = 'tell'; state.time = 0; state.struck = false;
  // Alternate broadside approaches, visible off the bow rather than astern.
  const approach = ship.yaw + (state.cycle % 2 ? -1 : 1) * 1.1;
  // Lead the ship's present course, then never update the aim. Maintaining
  // course meets the charge; changing course during the warning is the dodge.
  // The voyage disables ocean time compression in this encounter's water.
  const lead = Math.max(0, Math.min(18, Number.isFinite(ship.speed) ? ship.speed : 0))
    * (WHALE_TELL + CHARGE_HALF / WHALE_SPEED);
  state.targetX = wrapX(ship.x + Math.sin(ship.yaw) * lead);
  state.targetZ = ship.z + Math.cos(ship.yaw) * lead;
  state.startX = wrapX(state.targetX + Math.sin(approach) * CHARGE_HALF);
  state.startZ = state.targetZ + Math.cos(approach) * CHARGE_HALF;
  state.x = state.startX; state.z = state.startZ; state.yaw = approach + Math.PI;
  state.travel = 0; state.cycle++;
}
function pointSegmentDistance(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}
// Segment against the rounded ship footprint in the ship's local frame. Sweeping
// relative positions catches both a moving hull and a fast charge between ticks.
function sweptHull(ax, az, bx, bz, ship, spec) {
  const c = Math.cos(ship.yaw), s = Math.sin(ship.yaw);
  const a = { x: ax * c - az * s, z: ax * s + az * c };
  const b = { x: bx * c - bz * s, z: bx * s + bz * c };
  const widths = { x: Math.max(1, spec.beam || 3.2) / 2,
    z: Math.max(1, spec.length || 9) / 2 };
  let lo = 0, hi = 1;
  let intersects = true;
  for (const axis of ['x', 'z']) {
    const d = b[axis] - a[axis], edge = widths[axis];
    if (Math.abs(d) < 1e-9) { if (Math.abs(a[axis]) > edge) intersects = false; }
    else {
      const t1 = (-edge - a[axis]) / d, t2 = (edge - a[axis]) / d;
      lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
      if (lo > hi) intersects = false;
    }
  }
  if (intersects) return true;
  // When disjoint, the minimum occurs at a rectangle corner or a segment end.
  const toRect = p => Math.hypot(Math.max(0, Math.abs(p.x) - widths.x), Math.max(0, Math.abs(p.z) - widths.z));
  let distance = Math.min(toRect(a), toRect(b));
  for (const x of [-widths.x, widths.x]) for (const z of [-widths.z, widths.z]) {
    distance = Math.min(distance, pointSegmentDistance(x, z, a.x, a.z, b.x, b.z));
  }
  return distance <= WHALE_RADIUS;
}
export function stepWhaleChallenge(state, dt, ship, spec, active) {
  const event = { warning: false, hit: false, evaded: false };
  if (!active || ![ship?.x, ship?.z, ship?.yaw, dt].every(Number.isFinite)) {
    state.phase = 'idle'; state.time = 0; state.previousShip = null; return event;
  }
  dt = Math.min(.1, Math.max(0, dt));
  const previous = state.previousShip || ship;
  if (Math.hypot(dxWrap(previous.x, ship.x), ship.z - previous.z) > Math.max(100, dt * 2000)) {
    state.phase = 'idle'; state.previousShip = { x: ship.x, z: ship.z }; return event;
  }
  if (state.phase === 'idle') { begin(state, ship); event.warning = true; }
  else if (state.phase === 'tell') {
    state.time += dt;
    if (state.time >= WHALE_TELL) { state.phase = 'charge'; state.time = 0; }
  } else if (state.phase === 'charge') {
    const oldX = state.x, oldZ = state.z;
    state.travel = Math.min(CHARGE_HALF * 2, state.travel + WHALE_SPEED * dt);
    state.x = wrapX(state.startX + Math.sin(state.yaw) * state.travel);
    state.z = state.startZ + Math.cos(state.yaw) * state.travel;
    if (!state.struck && sweptHull(dxWrap(previous.x, oldX), oldZ - previous.z,
        dxWrap(ship.x, state.x), state.z - ship.z, ship, spec)) {
      state.struck = true; event.hit = true;
    }
    if (state.travel >= CHARGE_HALF * 2) {
      state.phase = 'recover'; state.time = 0; event.evaded = !state.struck;
    }
  } else if (state.phase === 'recover') {
    state.time += dt;
    if (state.time >= WHALE_RECOVER) { begin(state, ship); event.warning = true; }
  }
  state.previousShip = { x: ship.x, z: ship.z };
  return event;
}
