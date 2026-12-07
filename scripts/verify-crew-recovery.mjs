import assert from 'node:assert/strict';
import { planRecovery, recoverySpeed, stepRecovery } from '../src/crew-recovery.js';
import { SLOOP, GALLEON } from '../src/shipphysics.js';
import { SERVICE_PLACES } from '../src/port-policy.js';
import { waterfront, waterProbes } from '../src/harbour-water.js';

const EPS = 1e-6;
const pose = (x = 0, z = 0, yaw = 0) => ({ x, z, yaw, speed: 0 });

// A deliberately independent full-hull probe: 35 footprint points make an
// endpoint-only centre test inadequate, and obstacle severity is retained.
function hullProbes(spec, severity, extras = {}) {
  const penalty = (p) => {
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    let worst = 0;
    for (let f = -1; f <= 1.001; f += .25) {
      for (let b = -1; b <= 1.001; b += .5) {
        const x = p.x + sy * f * spec.length * .5 + cy * b * spec.beam * .5;
        const z = p.z + cy * f * spec.length * .5 - sy * b * spec.beam * .5;
        worst = Math.max(worst, severity(x, z));
      }
    }
    return worst;
  };
  return { penalty, clear: (p) => penalty(p) <= EPS, ...extras };
}

function run(ship, state, spec, crew, dt = 1 / 60, seconds = 120) {
  let current = { ...ship }, plan = state, time = 0;
  while (plan.ok && plan.phase !== 'done' && time < seconds) {
    const result = stepRecovery(current, plan, dt, spec, crew);
    current = result.pose; plan = result.state; time += Math.min(dt, .25);
  }
  return { ship: current, state: plan, time };
}

function assertFinePath(plan, probes, label) {
  let previous = probes.penalty(plan.path[0]);
  for (let leg = 1; leg < plan.path.length; leg++) {
    const a = plan.path[leg - 1], b = plan.path[leg];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .1));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: a.yaw };
      const value = probes.penalty(p);
      assert(value <= previous + EPS, `${label}: penetration never rises`);
      previous = value;
    }
  }
}

// Bow and stern contacts choose opposite recoveries from the actual footprint.
for (const [label, start, severity, sign] of [
  ['bow', pose(0, 1), (_x, z) => z > 5 ? 1 : 0, -1],
  ['stern', pose(0, -1), (_x, z) => z < -5 ? 1 : 0, 1],
]) {
  const probes = hullProbes(SLOOP, severity);
  const plan = planRecovery(start, SLOOP, probes);
  assert(plan.ok, `${label} grounding has a recovery`);
  assert(Math.sign(plan.path.at(-1).z - start.z) === sign, `${label} moves toward water`);
  assertFinePath(plan, probes, label);
  const result = run(start, plan, SLOOP, 6);
  assert.equal(result.state.phase, 'done');
  assert(probes.clear(result.ship), `${label} finishes with the full hull clear`);
  assert(result.time < 10, `${label} clears in under 10 active simulation seconds`);
}

// Equal-depth plateau travel is necessary: strict improvement at every sample
// would reject the very first metre even though clear water is close.
{
  const severity = (x, z) => Math.abs(x) <= 8 && Math.abs(z) <= 8 ? 1 : 0;
  const probes = hullProbes(SLOOP, severity);
  const start = pose(0, 0), plan = planRecovery(start, SLOOP, probes);
  assert(plan.ok && plan.distance > 5);
  assertFinePath(plan, probes, 'flat plateau');
  assert(probes.clear(run(start, plan, SLOOP, 4).ship));
}

// An L-shaped grounded channel has no straight escape. The bounded dog-leg
// must follow its equal-depth floor and must not cut the severity-2 bank.
{
  const severity = (x, z) => {
    const vertical = x >= -4 && x <= 4 && z >= -6 && z <= 22;
    const horizontal = x >= -4 && x <= 31 && z >= 12 && z <= 22;
    const sea = x > 31 && z >= 12 && z <= 22;
    return sea ? 0 : (vertical || horizontal ? 1 : 2);
  };
  const probes = hullProbes(SLOOP, severity);
  const start = pose(0, 0), plan = planRecovery(start, SLOOP, probes);
  assert(plan.ok && plan.path.length === 3, 'concave bank needs and finds a dog-leg');
  assertFinePath(plan, probes, 'concave bank');
  assert(probes.clear(plan.path.at(-1)));
}

// A higher closed wall is never crossed merely because clear water lies beyond.
{
  const severity = (x, z) => {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    return edge < 10 ? 1 : edge < 14 ? 2 : 0;
  };
  const probes = hullProbes(SLOOP, severity);
  const failed = planRecovery(pose(), SLOOP, probes);
  assert(!failed.ok && failed.reason === 'no-clear-path' && failed.retryable);
}

// Collision rollback leaves the pose clear but still beside the contact. Forced
// recovery creates visible sternward separation; ordinary open water does not.
{
  const severity = (_x, z) => z > 6 ? 2 : 0;
  const base = hullProbes(SLOOP, severity);
  assert.equal(planRecovery(pose(), SLOOP, base).reason, 'already-clear');
  const plan = planRecovery(pose(), SLOOP, { ...base, force: true, lastSafe: pose(0, 20) });
  assert(plan.ok && Math.hypot(plan.path.at(-1).x, plan.path.at(-1).z) >= 5.4 - EPS);
  const first = stepRecovery(pose(), plan, .1, SLOOP, 4);
  assert.equal(first.pose.yaw, 0, 'heading stays fixed during the initial backing move');
  assert(first.pose.z < 0 && first.pose.z > -1, 'recovery is visible movement, not a teleport');
}

// A formerly safe pose is invalid for a larger hull and may not override the
// current probe. The deeper hull still finds its own valid endpoint and pace.
{
  const severity = (_x, z) => z > 8 ? 1 : 0;
  const start = pose(0, -5), oldSafe = pose(0, 5);
  const probes = hullProbes(GALLEON, severity, { force: true, lastSafe: oldSafe });
  assert(probes.penalty(oldSafe) > 0, 'counterexample: the old pose is unsafe for this hull');
  const plan = planRecovery(start, GALLEON, probes);
  assert(plan.ok && probes.clear(plan.path.at(-1)));
  assert(recoverySpeed(GALLEON, 0) >= 1.5, 'large hull captain recovery remains usable');
}

// The captain can recover alone, while fit hands make the same job quicker.
{
  assert(recoverySpeed(SLOOP, 0) > 0);
  assert(recoverySpeed(SLOOP, { fit: 0 }) < recoverySpeed(SLOOP, { fit: 8 }));
}

// Rotation is separately proved. A narrow clear channel permits backing but
// not the intermediate broadside footprint, so heading is explicitly held.
{
  const severity = (x) => Math.abs(x) > 2 ? 2 : 0;
  const probes = hullProbes(SLOOP, severity, { force: true, maxDistance: 12 });
  const plan = planRecovery(pose(), SLOOP, probes);
  assert(plan.ok && plan.rotationHeld, 'unsafe turn is withheld');
  const result = run(pose(), plan, SLOOP, 4);
  assert.equal(result.ship.yaw, 0);
}

// Equal active simulation time produces the same progress at 20 and 144 Hz,
// including waypoint consumption. A suspended one-second frame is clamped.
{
  const severity = (_x, z) => z > 6 ? 1 : 0;
  const probes = hullProbes(SLOOP, severity, { force: true, retreatDistance: 20 });
  const plan = planRecovery(pose(), SLOOP, probes);
  const slow = run(pose(), structuredClone(plan), SLOOP, 5, 1 / 20, 2);
  const fast = run(pose(), structuredClone(plan), SLOOP, 5, 1 / 144, 2);
  assert(Math.hypot(slow.ship.x - fast.ship.x, slow.ship.z - fast.ship.z) < .03,
    'frame rate does not materially change progress');
  const clamped = stepRecovery(pose(), structuredClone(plan), 1, SLOOP, 5);
  assert(Math.hypot(clamped.pose.x, clamped.pose.z) <= recoverySpeed(SLOOP, 5) * .25 + EPS);
  assert.deepEqual(planRecovery(pose(), SLOOP, probes), planRecovery(pose(), SLOOP, probes),
    'planning ties are deterministic');
}

// Immediate monotonic progress is too strict at the intersection of contacts:
// a route may dip into a valley and rise again without exceeding its initial
// overlap. The fixed initial envelope admits that route and remains composable.
{
  const severity = ({ x }) => {
    if (x < 0) return 3;
    if (x < 2) return 2 - x * .5;
    if (x < 4) return 1 + (x - 2) * .5;
    if (x < 6) return 2 - (x - 4);
    return 0;
  };
  const probes = { penalty: severity, clear: p => severity(p) <= EPS };
  assert(!planRecovery(pose(), SLOOP, probes).ok,
    'counterexample: strict sample-to-sample progress cannot cross the bounded rise');
  const ceiling = severity(pose());
  const recoveryMove = (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .05));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (severity({ x: a.x + (b.x - a.x) * t }) > ceiling + EPS) return false;
    }
    return true;
  };
  const plan = planRecovery(pose(), SLOOP, { ...probes, recoveryMove });
  assert(plan.ok, 'the initial overlap envelope permits a necessary bounded rise');
  for (let i = 1; i < plan.path.length; i++) {
    assert(recoveryMove(plan.path[i - 1], plan.path[i]), 'every compressed edge holds the envelope');
  }
}

// Clear water behind a higher band is not an escape: the band exceeds the
// initial contact ceiling, so every possible crossing is rejected.
{
  const severity = ({ x }) => x < 0 ? 3 : x < 2 ? 2 - x * .5
    : x < 4 ? 2.5 : x < 6 ? 6 - x : 0;
  const start = pose(), ceiling = severity(start);
  const probes = { penalty: severity, clear: p => severity(p) <= EPS,
    recoveryMove: (a, b) => {
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .05));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        if (severity({ x: a.x + (b.x - a.x) * t }) > ceiling + EPS) return false;
      }
      return true;
    } };
  const blocked = planRecovery(start, SLOOP, probes);
  assert(!blocked.ok && blocked.oracleChecks <= 512,
    'a new or higher obstruction is rejected within the deterministic budget');
}

// Real Batavia quay overlap: every planned edge and every executed frame must
// pass the same per-component recovery sweep used by the main coordinator.
{
  const batavia = SERVICE_PLACES.find(place => place.id === 'batavia');
  const layout = waterfront(batavia);
  const start = pose(layout.quay.x, layout.quay.z, 0);
  const probes = waterProbes(start, SLOOP), plan = planRecovery(start, SLOOP, probes);
  assert(plan.ok, 'actual quay-centre overlap has an executable escape');
  assert(plan.oracleChecks > 0 && plan.oracleChecks <= 512);
  for (let i = 1; i < plan.path.length; i++) {
    assert(probes.recoveryMove(plan.path[i - 1], plan.path[i]),
      'planned quay edge holds the initial component envelope');
  }
  let current = start, state = plan;
  for (let i = 0; i < 2400 && state.phase !== 'done'; i++) {
    const step = stepRecovery(current, state, 1 / 60, SLOOP, 0);
    assert(probes.recoveryMove(current, step.pose), 'executed quay frame passes component gate');
    current = step.pose; state = step.state;
  }
  assert.equal(state.phase, 'done');
  assert(probes.clear(current));
}

// F11 regression check: antimeridian seam-crossing recovery wraps x cleanly.
{
  const { WORLD_W, wrapX, dxWrap } = await import('../src/earth.js');
  const seamStart = pose(WORLD_W / 2 - 2, 0, Math.PI / 2);
  const probes = {
    penalty: p => (dxWrap(seamStart.x, p.x) < 4 ? 1 : 0),
    clear: p => dxWrap(seamStart.x, p.x) >= 4,
  };
  const plan = planRecovery(seamStart, SLOOP, probes);
  assert(plan.ok, 'antimeridian recovery finds clear water across ±180° seam');
  const res = run(seamStart, plan, SLOOP, 4);
  assert.equal(res.state.phase, 'done');
  assert(probes.clear(res.ship), 'antimeridian recovery completes on clear side of seam');
  assert(res.ship.x <= WORLD_W / 2 && res.ship.x >= -WORLD_W / 2, 'x stays wrapped in world bounds');
}

console.log('verify-crew-recovery: OK — bounded safe paths, plateau/dog-leg escape, crew pace, dt and turn safety');
