// Pure automatic grounding recovery. The caller owns collision queries and
// applies each returned pose through the normal ship/collision coordinator.
import { dxWrap, wrapX } from './earth.js';

const TAU = Math.PI * 2;
const BEARINGS = 16;
const DEFAULT_LIMIT = 80;
const MAX_ORACLE_CHECKS = 512;
const EPS = 1e-7;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const finitePose = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z)
  && Number.isFinite(p.yaw);
const wrapAngle = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

function failure(reason, retryable = true) {
  return { ok: false, phase: 'failed', reason, retryable, path: [] };
}

function samplePose(probes, pose) {
  const penalty = probes.penalty(pose);
  if (!Number.isFinite(penalty) || penalty < 0) return null;
  return { penalty, clear: probes.clear(pose) === true };
}

function trace(from, to, initialPenalty, probes, spacing, budget) {
  // The summed score finds a direction. The optional authoritative sweep owns
  // the fixed per-component ceilings captured at the recovery's initial pose;
  // it can admit a bounded valley/rise while preventing any new or worse contact.
  if (typeof probes.recoveryMove === 'function') {
    if (budget.calls >= MAX_ORACLE_CHECKS) { budget.exhausted = true; return null; }
    budget.calls++;
    if (!probes.recoveryMove(from, to)) return null;
    const sample = samplePose(probes, to);
    return sample && !(sample.penalty <= EPS && !sample.clear) ? sample : null;
  }
  const dx = dxWrap(from.x, to.x), dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(distance / spacing));
  let previous = initialPenalty;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const pose = {
      x: wrapX(from.x + dx * t),
      z: from.z + dz * t,
      yaw: from.yaw,
    };
    const sample = samplePose(probes, pose);
    if (!sample || sample.penalty > previous + EPS) return null;
    if (sample.penalty <= EPS && !sample.clear) return null;
    previous = sample.penalty;
  }
  return { penalty: previous, clear: probes.clear(to) === true };
}

function recoverySweepClear(from, to, spec, probes, budget) {
  if (typeof probes.recoveryMove !== 'function') return true;
  if (budget.calls >= MAX_ORACLE_CHECKS) { budget.exhausted = true; return false; }
  budget.calls++;
  return probes.recoveryMove(from, to);
}

function recoveryPathClear(points, spec, probes, budget) {
  for (let i = 1; i < points.length; i++) {
    if (!recoverySweepClear(points[i - 1], points[i], spec, probes, budget)) return false;
  }
  return true;
}

function rotationIsClear(pose, targetYaw, spec, probes, spacing, budget) {
  const turn = wrapAngle(targetYaw - pose.yaw);
  if (!recoverySweepClear(pose, { ...pose, yaw: pose.yaw + turn }, spec, probes, budget)) return false;
  const steps = Math.max(1, Math.ceil(Math.abs(turn) * spec.length * .5 / spacing));
  for (let i = 0; i <= steps; i++) {
    const p = { ...pose, yaw: pose.yaw + turn * i / steps };
    const sample = samplePose(probes, p);
    if (!sample || sample.penalty > EPS || !sample.clear) return false;
  }
  return true;
}

function makeCandidate(points, distance, start, spec, probes, spacing, bend, order, budget) {
  const end = points[points.length - 1];
  const previous = points.length > 2 ? points[points.length - 2] : start;
  const dx = dxWrap(previous.x, end.x), dz = end.z - previous.z;
  const targetYaw = Math.atan2(dx, dz);
  const rotationHeld = !rotationIsClear(end, targetYaw, spec, probes, spacing, budget);
  const first = points[1];
  const fdx = dxWrap(start.x, first.x), fdz = first.z - start.z;
  const firstLength = Math.hypot(fdx, fdz) || 1;
  const forwardDot = (fdx * Math.sin(start.yaw) + fdz * Math.cos(start.yaw)) / firstLength;
  return {
    points, distance, targetYaw: rotationHeld ? start.yaw : targetYaw,
    rotationHeld, score: distance + bend * spacing * .05
      + (rotationHeld ? spacing * .02 : 0) + (forwardDot + 1) * spacing * .1,
    order,
  };
}

/**
 * Plan a bounded recovery with the hull heading held fixed. `penalty(pose)` is
 * the caller's full-hull terrain/quay penetration (zero when free), while
 * `clear(pose)` is its authoritative collision predicate. Optional
 * `recoveryMove(a,b)` proves a complete sweep against per-contact ceilings
 * captured once at `ship`; it must use that same origin for every call.
 */
export function planRecovery(ship, spec, probes = {}) {
  if (!finitePose(ship) || !Number.isFinite(spec?.length) || spec.length <= 0
    || !Number.isFinite(spec?.beam) || spec.beam <= 0
    || typeof probes.clear !== 'function' || typeof probes.penalty !== 'function') {
    return failure('invalid-input', false);
  }
  const initial = samplePose(probes, ship);
  if (!initial) return failure('invalid-probe', false);
  const force = probes.force === true;
  if (initial.clear && initial.penalty <= EPS && !force) return failure('already-clear', false);

  const limit = clamp(Number.isFinite(probes.maxDistance) ? probes.maxDistance : DEFAULT_LIMIT,
    4, DEFAULT_LIMIT);
  const segment = clamp(Number.isFinite(probes.segmentLength) ? probes.segmentLength
    : spec.beam * .75, 2, 4);
  const spacing = Math.min(1, segment / 2);
  const retreat = Number.isFinite(probes.retreatDistance)
    ? Math.max(0, probes.retreatDistance) : Math.max(5, spec.length * .6);
  const start = { x: ship.x, z: ship.z, yaw: ship.yaw };
  const budget = { calls: 0, exhausted: false };
  const directions = Array.from({ length: BEARINGS }, (_, i) => {
    const angle = ship.yaw + Math.PI + i * TAU / BEARINGS;
    return { x: Math.sin(angle), z: Math.cos(angle), angle };
  });
  let best = null, order = 0;
  const consider = (points, distance, bend = 0) => {
    const end = points[points.length - 1];
    const displaced = Math.hypot(dxWrap(start.x, end.x), end.z - start.z);
    const sample = samplePose(probes, end);
    if (!sample || sample.penalty > EPS || !sample.clear || (force && displaced + EPS < retreat)) return false;
    if (!recoveryPathClear(points, spec, probes, budget)) return false;
    const candidate = makeCandidate(points, distance, start, spec, probes, spacing, bend, order++, budget);
    if (!best || candidate.score < best.score - EPS
      || (Math.abs(candidate.score - best.score) <= EPS && candidate.order < best.order)) best = candidate;
    return true;
  };
  const success = candidate => ({
    ok: true, phase: 'backing', reason: null, retryable: false,
    path: candidate.points, index: 1, elapsed: 0, distance: candidate.distance,
    targetYaw: candidate.targetYaw, rotationHeld: candidate.rotationHeld,
    maxSeconds: candidate.distance / 1.5 + Math.PI / .35 + 2,
    oracleChecks: budget.calls,
  });

  // A saved clear pose is merely a candidate: a changed hull must pass the
  // current full-hull trace before it can use that history.
  if (finitePose(probes.lastSafe)) {
    const saved = { x: wrapX(probes.lastSafe.x), z: probes.lastSafe.z, yaw: ship.yaw };
    const checked = trace(start, saved, initial.penalty, probes, spacing, budget);
    if (checked) consider([start, saved], Math.hypot(dxWrap(start.x, saved.x), saved.z - start.z));
  }

  // Scan all straight bearings before the more expensive dog-legs. Equal
  // penetration is admissible so a hull embedded on a flat raster cell can
  // reach its edge; any higher sample terminates that branch.
  const branches = [];
  for (const firstDirection of directions) {
    const branch = [];
    let from = start, penalty = initial.penalty, travelled = 0;
    while (travelled < limit - EPS) {
      const length = Math.min(segment, limit - travelled);
      const pivot = { x: wrapX(from.x + firstDirection.x * length),
        z: from.z + firstDirection.z * length, yaw: ship.yaw };
      const checked = trace(from, pivot, penalty, probes, spacing, budget);
      if (!checked) break;
      travelled += length; from = pivot; penalty = checked.penalty;
      branch.push({ pivot, penalty, travelled });
      if (consider([start, pivot], travelled)) return success(best);
      if (best && travelled > best.score + EPS) break;
    }
    branches.push({ firstDirection, branch });
  }

  // If no straight escape exists, try one deterministic bounded dog-leg.
  for (const { firstDirection, branch } of branches) {
    for (const { pivot, penalty, travelled } of branch) {
      if (best && travelled >= best.score - EPS) break;
      for (const secondDirection of directions) {
        if (Math.abs(wrapAngle(secondDirection.angle - firstDirection.angle)) < EPS) continue;
        let end = pivot, endPenalty = penalty, secondTravel = 0;
        while (travelled + secondTravel < limit - EPS
          && (!best || travelled + secondTravel < best.score - EPS)) {
          const secondLength = Math.min(segment, limit - travelled - secondTravel);
          const next = { x: wrapX(end.x + secondDirection.x * secondLength),
            z: end.z + secondDirection.z * secondLength, yaw: ship.yaw };
          const secondCheck = trace(end, next, endPenalty, probes, spacing, budget);
          if (!secondCheck) break;
          secondTravel += secondLength; end = next; endPenalty = secondCheck.penalty;
          if (consider([start, pivot, end], travelled + secondTravel,
            Math.abs(wrapAngle(secondDirection.angle - firstDirection.angle)))) return success(best);
        }
      }
    }
  }
  if (!best) return { ...failure(budget.exhausted ? 'recovery-budget' : 'no-clear-path', true),
    oracleChecks: budget.calls };
  return success(best);
}

export function recoverySpeed(spec, crew = 0) {
  const hands = typeof crew === 'number' ? crew
    : (crew && Number.isFinite(crew.fit) ? crew.fit : 0);
  const effort = .65 + .35 * clamp(Number.isFinite(hands) ? hands : 0, 0, 12) / 12;
  return clamp(3.4 * (9 / spec.length) ** .22 * effort, 1.5, 3.4);
}

/** Advance a plan by active simulation time; no callbacks or I/O occur here. */
export function stepRecovery(ship, state, dt, spec, crew = 0) {
  const pose = { ...ship, speed: 0 };
  if (!state?.ok || state.phase === 'done' || state.phase === 'failed'
    || !finitePose(ship) || !Number.isFinite(dt) || dt <= 0) {
    return { pose, speed: 0, state };
  }
  let remaining = Math.min(dt, .25);
  const next = { ...state, elapsed: state.elapsed + remaining };
  if (next.elapsed > state.maxSeconds + EPS) {
    return { pose, speed: 0, state: { ...next, ok: false, phase: 'failed',
      reason: 'timed-out', retryable: true } };
  }
  const speed = recoverySpeed(spec, crew);
  while (next.phase === 'backing' && remaining > EPS) {
    const mark = next.path[next.index];
    if (!mark) { next.phase = next.rotationHeld ? 'done' : 'turning'; break; }
    const dx = dxWrap(pose.x, mark.x), dz = mark.z - pose.z, distance = Math.hypot(dx, dz);
    if (distance <= EPS) { next.index++; continue; }
    const used = Math.min(remaining, distance / speed);
    pose.x = wrapX(pose.x + dx / distance * speed * used);
    pose.z += dz / distance * speed * used;
    pose.yaw = state.path[0].yaw;
    remaining -= used;
    if (used * speed >= distance - EPS) { pose.x = wrapX(mark.x); pose.z = mark.z; next.index++; }
  }
  if (next.phase === 'backing' && !next.path[next.index]) {
    next.phase = next.rotationHeld ? 'done' : 'turning';
  }
  if (next.phase === 'turning' && remaining > EPS) {
    const error = wrapAngle(next.targetYaw - pose.yaw);
    const turn = Math.sign(error) * Math.min(Math.abs(error), .35 * remaining);
    pose.yaw += turn;
    if (Math.abs(error) <= Math.abs(turn) + EPS) { pose.yaw = next.targetYaw; next.phase = 'done'; }
  }
  const moving = next.phase === 'backing';
  return { pose, speed: moving ? speed : 0, state: next };
}
