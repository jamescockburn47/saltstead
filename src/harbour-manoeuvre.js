// Pure, collision-injected harbour manoeuvres. Every planned edge is either
// a rotation in place or a translation at fixed yaw; clearMove owns the full
// swept-hull terrain and solid check for that edge.
import { dxWrap, wrapX } from './earth.js';

const TAU = Math.PI * 2;
const EPS = 1e-7;
const SEARCH_RADIUS = 120;
const MAX_NODES = 512;
const MAX_CLEAR_CHECKS = 512;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};
const poseOk = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z)
  && Number.isFinite(p.yaw);
const samePlace = (a, b) => Math.hypot(dxWrap(a.x, b.x), b.z - a.z) <= EPS;
const sameYaw = (a, b) => Math.abs(wrapAngle(a.yaw - b.yaw)) <= EPS;
const cleanPose = (p) => ({ x: wrapX(p.x), z: p.z, yaw: wrapAngle(p.yaw) });

function uniquePoses(path) {
  const out = [];
  for (const pose of path) {
    const last = out[out.length - 1];
    if (!last || !samePlace(last, pose) || !sameYaw(last, pose)) out.push(cleanPose(pose));
  }
  return out;
}

function primitives(from, target, clearMove) {
  if (samePlace(from, target)) return clearMove(from, target) ? [target] : null;
  if (sameYaw(from, target)) return clearMove(from, target) ? [target] : null;

  const translated = { x: target.x, z: target.z, yaw: from.yaw };
  if (clearMove(from, translated) && clearMove(translated, target)) {
    return [translated, target];
  }
  const rotated = { x: from.x, z: from.z, yaw: target.yaw };
  if (clearMove(from, rotated) && clearMove(rotated, target)) return [rotated, target];
  return null;
}

function orientations(fromYaw, targetYaw) {
  const values = [wrapAngle(fromYaw), wrapAngle(targetYaw)];
  values.sort((a, b) => a - b);
  return values.filter((value, i) => i === 0 || Math.abs(value - values[i - 1]) > EPS);
}

function localRoute(from, target, spec, clearMove, search) {
  const direct = primitives(from, target, clearMove);
  if (direct) return [from, ...direct];
  if (!search) return null;
  if (Math.hypot(dxWrap(from.x, target.x), target.z - from.z) > SEARCH_RADIUS) return null;

  const spacing = clamp(spec.beam * 1.25, 4, 8);
  const extent = Math.ceil(SEARCH_RADIUS / spacing);
  const yaws = orientations(from.yaw, target.yaw);
  const startYaw = yaws.findIndex((yaw) => sameYaw({ yaw }, from));
  const key = (ix, iz, oi) => `${ix},${iz},${oi}`;
  const decode = (value) => value.split(',').map(Number);
  const at = (ix, iz, oi) => ({ x: wrapX(from.x + ix * spacing),
    z: from.z + iz * spacing, yaw: yaws[oi] });
  const startKey = key(0, 0, startYaw);
  const queue = [{ key: startKey, score: Math.hypot(dxWrap(from.x, target.x), target.z - from.z), order: 0 }];
  const parent = new Map([[startKey, null]]);
  let queued = 1, found = null;
  const steps = [[0, 1], [1, 0], [0, -1], [-1, 0],
    [1, 1], [1, -1], [-1, -1], [-1, 1]];

  while (queue.length && parent.size < MAX_NODES) {
    queue.sort((a, b) => a.score - b.score || a.order - b.order);
    const currentKey = queue.shift().key;
    const [ix, iz, oi] = decode(currentKey), current = at(ix, iz, oi);
    // Long full-hull sweeps are expensive against real coastline data. The
    // direct route was tested once above; fallback uses short graph edges and
    // attempts the exact endpoint only from its neighbouring grid cells.
    const nearTarget = Math.hypot(dxWrap(current.x, target.x), target.z - current.z) <= spacing * 1.5;
    const finish = nearTarget ? primitives(current, target, clearMove) : null;
    if (finish) { found = { currentKey, finish }; break; }

    const neighbours = steps.map(([dx, dz], order) => ({ dx, dz, order,
      score: dxWrap(wrapX(current.x + dx * spacing), target.x) ** 2
        + (current.z + dz * spacing - target.z) ** 2 }))
      .sort((a, b) => a.score - b.score || a.order - b.order);
    for (const { dx, dz } of neighbours) {
      const nx = ix + dx, nz = iz + dz;
      if (Math.abs(nx) > extent || Math.abs(nz) > extent
        || Math.hypot(nx * spacing, nz * spacing) > SEARCH_RADIUS + EPS) continue;
      const nextKey = key(nx, nz, oi);
      if (parent.has(nextKey)) continue;
      const next = at(nx, nz, oi);
      if (!clearMove(current, next)) continue;
      parent.set(nextKey, currentKey);
      queue.push({ key: nextKey, score: Math.hypot(dxWrap(next.x, target.x), target.z - next.z), order: queued++ });
    }

    // Adjacent values on the yaw circle keep each tested rotation local.
    for (const nextOi of [(oi + 1) % yaws.length, (oi - 1 + yaws.length) % yaws.length]) {
      const nextKey = key(ix, iz, nextOi);
      if (parent.has(nextKey)) continue;
      const next = at(ix, iz, nextOi);
      if (!clearMove(current, next)) continue;
      parent.set(nextKey, currentKey);
      queue.push({ key: nextKey, score: Math.hypot(dxWrap(next.x, target.x), target.z - next.z), order: queued++ });
    }
  }
  if (!found) return null;
  const reversed = [];
  for (let cursor = found.currentKey; cursor; cursor = parent.get(cursor)) {
    const [ix, iz, oi] = decode(cursor);
    reversed.push(at(ix, iz, oi));
  }
  reversed.reverse();
  return uniquePoses([...reversed, ...found.finish]);
}

function edgePhase(path, index, spec) {
  if (index >= path.length) return 'done';
  return samePlace(path[index - 1], path[index]) ? 'turning'
    : spec.length <= 13 ? 'sweeps' : 'kedge';
}

/** Plan through every ordered target pose, including an entry then berth. */
export function planManoeuvre(from, targets, spec, clearMove, options = {}) {
  if (!poseOk(from) || !Array.isArray(targets) || targets.length === 0
    || targets.some((target) => !poseOk(target))
    || !Number.isFinite(spec?.length) || spec.length <= 0
    || !Number.isFinite(spec?.beam) || spec.beam <= 0
    || typeof clearMove !== 'function') {
    return { ok: false, path: [], index: 0, phase: 'failed',
      reason: 'invalid-input', retryable: false };
  }
  let checks = 0, budgetHit = false;
  const checkedClear = (a, b) => {
    if (checks >= MAX_CLEAR_CHECKS) { budgetHit = true; return false; }
    checks++;
    return clearMove(a, b) === true;
  };
  let path = [cleanPose(from)], current = cleanPose(from);
  for (let targetIndex = 0; targetIndex < targets.length; targetIndex++) {
    const target = cleanPose(targets[targetIndex]);
    const leg = localRoute(current, target, spec, checkedClear, options.search !== false);
    if (!leg) return { ok: false, path, index: 0, phase: 'failed',
      reason: budgetHit ? 'search-budget' : options.search === false ? 'search-disabled'
        : 'no-safe-route', retryable: true, targetIndex, checks };
    path = uniquePoses([...path, ...leg.slice(1)]);
    current = target;
  }
  const state = { ok: true, path, index: 1, phase: 'done', reason: null,
    retryable: false, elapsed: 0, checks };
  state.phase = edgePhase(path, state.index, spec);
  return state;
}

export function manoeuvreSpeed(spec) {
  return clamp(3 * (9 / spec.length) ** .15, 1.8, 3);
}

/** Advance by active simulation time without consulting sails, wind or damage. */
export function stepManoeuvre(ship, state, dt, spec) {
  const pose = { ...ship, speed: 0 };
  if (!state?.ok || state.phase === 'done' || state.phase === 'failed'
    || !poseOk(ship) || !Number.isFinite(dt) || dt <= 0) {
    return { pose, speed: 0, state };
  }
  let remaining = Math.min(dt, .25), outputSpeed = 0;
  const next = { ...state, elapsed: state.elapsed + remaining };
  while (remaining > EPS && next.index < next.path.length) {
    const target = next.path[next.index];
    if (samePlace(pose, target)) {
      const error = wrapAngle(target.yaw - pose.yaw);
      if (Math.abs(error) <= EPS) {
        pose.yaw = target.yaw; next.index++;
        next.phase = edgePhase(next.path, next.index, spec); continue;
      }
      next.phase = 'turning';
      const used = Math.min(remaining, Math.abs(error) / .35);
      pose.yaw += Math.sign(error) * .35 * used;
      remaining -= used;
      if (used * .35 >= Math.abs(error) - EPS) pose.yaw = target.yaw;
      continue;
    }

    next.phase = spec.length <= 13 ? 'sweeps' : 'kedge';
    const dx = dxWrap(pose.x, target.x), dz = target.z - pose.z;
    const distance = Math.hypot(dx, dz), cruise = manoeuvreSpeed(spec);
    const finalEdge = samePlace(target, next.path[next.path.length - 1]);
    const approach = Math.max(4, spec.length * .3);
    let speed = cruise;
    if (finalEdge && distance <= approach + EPS) speed = .6;
    if (finalEdge && distance > approach + EPS) {
      const toApproach = distance - approach;
      const used = Math.min(remaining, toApproach / cruise);
      pose.x = wrapX(pose.x + dx / distance * cruise * used);
      pose.z += dz / distance * cruise * used;
      pose.yaw = target.yaw; remaining -= used; outputSpeed = cruise;
      if (used * cruise >= toApproach - EPS) continue;
      break;
    }
    const used = Math.min(remaining, distance / speed);
    pose.x = wrapX(pose.x + dx / distance * speed * used);
    pose.z += dz / distance * speed * used;
    pose.yaw = target.yaw; remaining -= used; outputSpeed = speed;
    if (used * speed >= distance - EPS) {
      pose.x = wrapX(target.x); pose.z = target.z; next.index++;
      next.phase = edgePhase(next.path, next.index, spec);
    }
  }
  if (next.index >= next.path.length) {
    const final = next.path[next.path.length - 1];
    pose.x = final.x; pose.z = final.z; pose.yaw = final.yaw;
    pose.speed = 0; next.phase = 'done'; outputSpeed = 0;
  }
  return { pose, speed: outputSpeed, state: next };
}
