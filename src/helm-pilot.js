// Route execution uses the same clearance predicate as planning. The crew
// rows/tows tight turns with the existing sweeps physics; a sailing tack may
// leave a straight route corridor and therefore needs its own water check.
import { helmRoute } from './helmsman.js';
import { dxWrap, wrapX } from './earth.js';
import { wrapAngle } from './sailing.js';
import { shipCapsule } from './collide.js';
import { hullDimensions } from './shipframe.js';

export function pilotClearance(spec) {
  const c = shipCapsule(0, 0, 0, spec);
  const reach = Math.hypot(c.bx - c.ax, c.bz - c.az) * .5 + c.r;
  const shoal = Math.max(0, -spec.groundLine) * 6.5;
  return Math.max(12, Math.ceil(reach + shoal + 2));
}

export function pilotOrder(ship, route, index, wind, t, skill, sheets, current, coast, clear) {
  const order = helmRoute(ship, route, index, wind.from, t, skill, sheets,
    current, ship.speed, clear);
  if (!route?.length) return { ...order, arrived: false, blocked: true, sweeps: false };
  const mark = route[order.next];
  const dx = dxWrap(ship.x, mark.x), dz = mark.z - ship.z;
  const distance = Math.hypot(dx, dz), bearing = Math.atan2(dx, dz);
  if (!clear(ship.x, ship.z, mark.x, mark.z)) return { ...order, arrived: false, blocked: true, sweeps: false };
  if (order.arrived) return { ...order, sweeps: false, blocked: false };
  const look = Math.min(350, Math.max(80, ship.speed * 12));
  const headingClear = (yaw) => clear(ship.x, ship.z,
    wrapX(ship.x + Math.sin(yaw) * look), ship.z + Math.cos(yaw) * look);
  // Slow before the turning circle reaches a bank, not after it. The
  // endpoint and both tacking boards have already been validated as water.
  const sweeps = coast < 180 || distance < 180
    || !headingClear(order.heading) || !headingClear(ship.yaw);
  if (sweeps) {
    const error = wrapAngle(bearing - ship.yaw);
    return { ...order, rudder: Math.max(-1, Math.min(1, error * 2.2)),
      trim: 0, tacking: false, sweeps: true, pivot: Math.abs(error) > .12, blocked: false };
  }
  return { ...order, sweeps: false, blocked: false };
}

// Sweep the full hull footprint through the actual displacement, including
// currents and breakers. Endpoint-only tests let a narrow bank be jumped.
export function safeHullMove(from, to, spec, groundAt) {
  const dim = hullDimensions(spec);
  const dx = dxWrap(from.x, to.x), dz = to.z - from.z;
  const dyaw = wrapAngle(to.yaw - from.yaw);
  const distance = Math.hypot(dx, dz) + Math.abs(dyaw) * dim.length / 2;
  const steps = Math.max(1, Math.ceil(distance / 1.5));
  const penetration = (p) => {
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    let depth = 0;
    for (const [f, b] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5],
      [.35, .35], [.35, -.35], [-.35, .35], [-.35, -.35]]) {
      depth += Math.max(0, groundAt(wrapX(p.x + sy * f * dim.length + cy * b * dim.width),
        p.z + cy * f * dim.length - sy * b * dim.width) - spec.groundLine);
    }
    return depth;
  };
  // A previously overlapping hull may move only strictly towards less
  // ground contact. Being grounded never grants permission to cross land.
  let lastDepth = penetration(from);
  let safe = from;
  for (let n = 1; n <= steps; n++) {
    const t = n / steps;
    const p = { x: wrapX(from.x + dx * t), z: from.z + dz * t, yaw: from.yaw + dyaw * t };
    const depth = penetration(p);
    if (depth > 0 && !(lastDepth > 0 && depth < lastDepth - 1e-7)) return { ...safe, blocked: true };
    lastDepth = depth;
    safe = p;
  }
  return { ...to, blocked: false };
}
