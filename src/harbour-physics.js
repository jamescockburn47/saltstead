// Harbour contact and berthing geometry -- pure, no THREE and no DOM.
// The renderer and the hull use the same harbourLayout/spec dimensions.
import { shipCapsule, segSegNearest } from './collide.js';
import { dxWrap, wrapX } from './earth.js';

const FENDER = 0.75;
const SWEEP_STEP = 1;
const MAX_GROUND_SAMPLES = 70;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const groundSampleCache = new Map();

export function harbourObstacles(layout) {
  if (!layout?.ok) return [];
  return [
    { id: 'quay', kind: 'rect', x: layout.quay.x, z: layout.quay.z,
      yaw: layout.quay.yaw, halfX: layout.quay.w / 2, halfZ: (layout.quay.d + 0.8) / 2 },
    { id: 'jetty', kind: 'rect', x: layout.jetty.x, z: layout.jetty.z,
      yaw: layout.jetty.yaw, halfX: layout.jetty.w / 2, halfZ: layout.jetty.len / 2 },
    { id: 'beacon', kind: 'circle', x: layout.beacon.x, z: layout.beacon.z, r: 1.4 },
  ];
}

function pointSegmentDistance(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, d2 = dx * dx + dz * dz;
  const t = d2 ? clamp(((x - ax) * dx + (z - az) * dz) / d2, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

function pointRectDistance(x, z, rx, rz) {
  return Math.hypot(Math.max(Math.abs(x) - rx, 0), Math.max(Math.abs(z) - rz, 0));
}

function pointRectSignedDistance(x, z, rx, rz) {
  const qx = Math.abs(x) - rx, qz = Math.abs(z) - rz;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}

function segmentRectDistance(ax, az, bx, bz, rx, rz) {
  const dx = bx - ax, dz = bz - az;
  let enter = 0, leave = 1;
  for (const [p, q] of [[-dx, ax + rx], [dx, rx - ax], [-dz, az + rz], [dz, rz - az]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) { enter = 1; leave = 0; break; } continue; }
    const t = q / p;
    if (p < 0) enter = Math.max(enter, t); else leave = Math.min(leave, t);
  }
  if (enter <= leave) return 0;
  let d = Math.min(pointRectDistance(ax, az, rx, rz), pointRectDistance(bx, bz, rx, rz));
  for (const [x, z] of [[-rx, -rz], [-rx, rz], [rx, -rz], [rx, rz]])
    d = Math.min(d, pointSegmentDistance(x, z, ax, az, bx, bz));
  return d;
}

function rectPenetration(capsule, rect) {
  const c = Math.cos(rect.yaw), s = Math.sin(rect.yaw);
  const local = (x, z) => {
    const dx = dxWrap(rect.x, x), dz = z - rect.z;
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  };
  const a = local(capsule.ax, capsule.az), b = local(capsule.bx, capsule.bz);
  const exact = capsule.r - segmentRectDistance(a.x, a.z, b.x, b.z, rect.halfX, rect.halfZ);
  if (exact <= 0) return 0;
  // Signed samples give overlap depth a useful gradient for escaping a bad old pose;
  // the exact segment test above remains the collision verdict at corners.
  let depth = exact;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    depth = Math.max(depth, capsule.r - pointRectSignedDistance(x, z, rect.halfX, rect.halfZ));
  }
  return depth;
}

function circlePenetration(capsule, circle) {
  const cx = capsule.ax + dxWrap(capsule.ax, circle.x);
  return Math.max(0, capsule.r + circle.r
    - pointSegmentDistance(cx, circle.z, capsule.ax, capsule.az, capsule.bx, capsule.bz));
}

export function hullHarbourPenetration(pose, spec, layout) {
  if (!layout?.ok) return 0;
  const hull = shipCapsule(pose.x, pose.z, pose.yaw, spec);
  let depth = 0;
  for (const solid of harbourObstacles(layout)) depth += solid.kind === 'circle'
    ? circlePenetration(hull, solid) : rectPenetration(hull, solid);
  return depth;
}

function harbourPenetrations(pose, spec, layouts) {
  const list = (Array.isArray(layouts) ? layouts : [layouts]).filter((l) => l?.ok);
  const hull = shipCapsule(pose.x, pose.z, pose.yaw, spec), out = [];
  for (const layout of list) for (const solid of harbourObstacles(layout)) out.push(solid.kind === 'circle'
    ? circlePenetration(hull, solid) : rectPenetration(hull, solid));
  return out;
}

function localGroundSamples(spec) {
  const key = `${spec.length}:${spec.beam}`;
  if (groundSampleCache.has(key)) return groundSampleCache.get(key);
  const capsule = shipCapsule(0, 0, 0, spec), half = (capsule.bz - capsule.az) / 2;
  const reach = half + capsule.r;
  const odd = (n, cap) => { n = Math.min(cap, Math.max(3, n)); return n % 2 ? n : Math.min(cap, n + 1); };
  const nz = odd(Math.ceil(reach) + 1, 9), nx = odd(Math.ceil(capsule.r) + 1, 7);
  const points = [];
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const z = -reach + 2 * reach * iz / (nz - 1), x = -capsule.r + 2 * capsule.r * ix / (nx - 1);
    if (Math.abs(z) <= half || (Math.abs(z) - half) ** 2 + x * x <= capsule.r ** 2 + 1e-9)
      points.push({ x, z });
  }
  // Add evenly spread boundary points. The 70-point ceiling prevents large
  // hulls turning one frame into hundreds of terrain lookups.
  const perimeter = [], lineN = Math.max(2, Math.ceil(half * 2 / 2));
  for (const x of [-capsule.r, capsule.r]) for (let i = 0; i <= lineN; i++)
    perimeter.push({ x, z: -half + 2 * half * i / lineN });
  const arcN = Math.max(4, Math.ceil(Math.PI * capsule.r / 2));
  for (const end of [-1, 1]) for (let i = 0; i <= arcN; i++) {
    const a = Math.PI * i / arcN;
    perimeter.push({ x: capsule.r * Math.cos(a), z: end * (half + capsule.r * Math.sin(a)) });
  }
  const room = MAX_GROUND_SAMPLES - points.length;
  for (let i = 0; i < room && i < perimeter.length; i++)
    points.push(perimeter[Math.floor(i * perimeter.length / Math.min(room, perimeter.length))]);
  groundSampleCache.set(key, points);
  return points;
}

export function hullGroundPenetration(pose, spec, groundAt) {
  if (typeof groundAt !== 'function') return 0;
  const sy = Math.sin(pose.yaw), cy = Math.cos(pose.yaw);
  let depth = 0;
  for (const p of localGroundSamples(spec)) {
    const x = wrapX(pose.x + p.x * cy + p.z * sy), z = pose.z - p.x * sy + p.z * cy;
    const ground = groundAt(x, z);
    if (!Number.isFinite(ground)) return Infinity;
    depth = Math.max(depth, Math.max(0, ground - spec.groundLine));
  }
  return depth;
}

export function sweepHullMove(from, to, spec, layouts, groundAt,
  { recovering = false, recoveryOrigin = from } = {}) {
  const components = (pose) => [...harbourPenetrations(pose, spec, layouts),
    hullGroundPenetration(pose, spec, groundAt)];
  const dx = dxWrap(from.x, to.x), dz = to.z - from.z;
  const dyaw = ((to.yaw - from.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  const hull = shipCapsule(0, 0, 0, spec);
  const turnReach = Math.hypot(hull.bx - hull.ax, hull.bz - hull.az) / 2 + hull.r;
  const steps = Math.max(1, Math.ceil((Math.hypot(dx, dz) + Math.abs(dyaw) * turnReach) / SWEEP_STEP));
  // A recovery has one fixed allowance: its initial overlap with each solid
  // and the ground. Moving within that envelope permits escape from intersecting
  // contacts without entering a new solid or crossing a higher bank.
  const ceiling = components(recoveryOrigin);
  let safe = { ...from };
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const pose = { x: wrapX(from.x + dx * t), z: from.z + dz * t, yaw: from.yaw + dyaw * t };
    const next = components(pose), unsafe = next.some((v) => v > 1e-7);
    const worsened = next.some((v, n) => v > ceiling[n] + 1e-7);
    if (unsafe && (!recovering || ceiling.every((v) => v <= 1e-7) || worsened))
      return { ...safe, blocked: true };
    safe = pose;
  }
  return { ...to, x: wrapX(to.x), blocked: false };
}

export function sweepHarbourMove(from, to, spec, layouts) {
  return sweepHullMove(from, to, spec, layouts, null);
}

function candidate(kind, side, berth, entry, reason) {
  return { kind, side, berth, entry, departure: { ...entry }, reason };
}

export function berthCandidates(layout, spec, groundAt, entryClear = () => true) {
  if (!layout?.ok || typeof groundAt !== 'function') return [];
  const D = layout.dir, L = { x: D.z, z: -D.x };
  const hull = shipCapsule(0, 0, 0, spec);
  const axialReach = Math.hypot(hull.bx - hull.ax, hull.bz - hull.az) / 2 + hull.r;
  const results = [];
  const accept = (kind, side, berth, out, firstDistance, reason) => {
    if (hullHarbourPenetration(berth, spec, layout) > 1e-7
      || hullGroundPenetration(berth, spec, groundAt) > 1e-7) return false;
    for (let distance = firstDistance; distance <= firstDistance + 600; distance += 12) {
      const entry = { x: wrapX(berth.x + out.x * distance),
        z: berth.z + out.z * distance, yaw: berth.yaw };
      const outward = { ...entry, yaw: Math.atan2(out.x, out.z) };
      if (!entryClear(entry.x, entry.z)
        || sweepHullMove(entry, outward, spec, layout, groundAt).blocked
        || sweepHullMove(entry, berth, spec, layout, groundAt).blocked) continue;
      results.push(candidate(kind, side, berth, entry, reason));
      return true;
    }
    return false;
  };

  const head = { x: layout.jetty.x - D.x * layout.jetty.len / 2,
    z: layout.jetty.z - D.z * layout.jetty.len / 2 };
  for (const side of [-1, 1]) {
    const berth = { x: wrapX(head.x + D.x * (axialReach + FENDER)
        + L.x * side * (layout.jetty.w / 2 + hull.r + FENDER)),
      z: head.z + D.z * (axialReach + FENDER)
        + L.z * side * (layout.jetty.w / 2 + hull.r + FENDER), yaw: layout.yaw };
    accept('jetty', side, berth, { x: -D.x, z: -D.z }, Math.max(40, spec.length * 2),
      'alongside the existing outer jetty');
  }

  for (const side of [-1, 1]) {
    const along = side * (layout.jetty.w / 2 + axialReach + FENDER);
    const off = layout.quay.d / 2 + 0.4 + hull.r + FENDER;
    const yaw = layout.yaw + side * Math.PI / 2;
    const berth = { x: wrapX(layout.quay.x + L.x * along - D.x * off),
      z: layout.quay.z + L.z * along - D.z * off, yaw };
    accept('quay', side, berth, { x: -D.x, z: -D.z }, Math.max(24, spec.length),
      'warped alongside the quay under sweeps');
  }

  // Some island waterfronts cannot take a deep hull. Keep the same physical
  // depth rule and return a named roads berth rather than granting a collision exemption.
  if (!results.length) {
    const S = { x: layout.quay.x - D.x * layout.quay.d * 0.35,
      z: layout.quay.z - D.z * layout.quay.d * 0.35 };
    const angles = [0, Math.PI / 8, -Math.PI / 8, Math.PI / 4, -Math.PI / 4,
      3 * Math.PI / 8, -3 * Math.PI / 8];
    outer: for (let radius = Math.max(48, spec.length * 2); radius <= 280; radius += 8) {
      for (const turn of angles) {
        const c = Math.cos(turn), s = Math.sin(turn);
        const out = { x: -D.x * c - D.z * s, z: -D.z * c + D.x * s };
        const berth = { x: wrapX(S.x + out.x * radius), z: S.z + out.z * radius,
          yaw: Math.atan2(-out.x, -out.z) };
        if (accept('roadstead', 0, berth, out, Math.max(48, spec.length * 2),
          'the hull anchors in safe depth; boats and warps complete the port call')) break outer;
      }
    }
  }
  return results;
}
