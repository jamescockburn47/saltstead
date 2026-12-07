import assert from 'node:assert/strict';
import { planManoeuvre, manoeuvreSpeed, stepManoeuvre } from '../src/harbour-manoeuvre.js';
import { SLOOP, GALLEON } from '../src/shipphysics.js';

const EPS = 1e-6;
const pose = (x, z, yaw = 0, extra = {}) => ({ x, z, yaw, speed: 0, ...extra });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Exact oriented-hull/AABB overlap, finely swept through translation and turn.
function intersects(p, spec, box) {
  const f = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
  const s = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
  const c = { x: (box.x0 + box.x1) / 2, z: (box.z0 + box.z1) / 2 };
  const h = { x: (box.x1 - box.x0) / 2, z: (box.z1 - box.z0) / 2 };
  const d = { x: p.x - c.x, z: p.z - c.z };
  const hl = spec.length / 2, hb = spec.beam / 2;
  return Math.abs(d.x) <= h.x + Math.abs(f.x) * hl + Math.abs(s.x) * hb
    && Math.abs(d.z) <= h.z + Math.abs(f.z) * hl + Math.abs(s.z) * hb
    && Math.abs(d.x * f.x + d.z * f.z) <= hl + h.x * Math.abs(f.x) + h.z * Math.abs(f.z)
    && Math.abs(d.x * s.x + d.z * s.z) <= hb + h.x * Math.abs(s.x) + h.z * Math.abs(s.z);
}

function sweptClear(spec, boxes = []) {
  return (a, b) => {
    const turn = wrap(b.yaw - a.yaw);
    const work = Math.hypot(b.x - a.x, b.z - a.z) + Math.abs(turn) * spec.length / 2;
    const steps = Math.max(1, Math.ceil(work / .15));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
        yaw: a.yaw + turn * t };
      if (boxes.some((box) => intersects(p, spec, box))) return false;
    }
    return true;
  };
}

function run(ship, state, spec, dt = 1 / 60, limit = 180) {
  let current = { ...ship }, plan = state, elapsed = 0, maxSpeed = 0;
  while (plan.ok && plan.phase !== 'done' && elapsed < limit) {
    const result = stepManoeuvre(current, plan, dt, spec);
    current = result.pose; plan = result.state;
    maxSpeed = Math.max(maxSpeed, result.speed); elapsed += Math.min(dt, .25);
  }
  return { ship: current, state: plan, elapsed, maxSpeed };
}

function assertSafePath(plan, clearMove, label) {
  for (let i = 1; i < plan.path.length; i++) {
    const a = plan.path[i - 1], b = plan.path[i];
    assert(samePosition(a, b) || Math.abs(wrap(a.yaw - b.yaw)) <= EPS,
      `${label}: every edge is a rotation or fixed-yaw translation`);
    assert(clearMove(a, b), `${label}: every swept edge is clear`);
  }
}
const samePosition = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) <= EPS;

// Open water handles arbitrary initial heading, honours entry then berth, and
// arrives exactly without using any sail/damage field on the ship.
{
  const clearMove = sweptClear(SLOOP);
  const from = pose(-18, 0, Math.PI / 2, { sailPower: 0, damage: 1 });
  const entry = pose(0, 0, 0), berth = pose(0, 7, 0);
  const plan = planManoeuvre(from, [entry, berth], SLOOP, clearMove);
  assert(plan.ok && plan.phase === 'sweeps');
  assert(plan.path.some((p) => samePosition(p, entry) && Math.abs(p.yaw - entry.yaw) < EPS));
  assertSafePath(plan, clearMove, 'open harbour');
  const first = stepManoeuvre(from, structuredClone(plan), .1, SLOOP);
  assert(Math.hypot(first.pose.x - from.x, first.pose.z - from.z) <= .3 + EPS,
    'the damaged ship moves under bounded crew drive, without teleporting');
  const result = run(from, plan, SLOOP);
  assert.equal(result.state.phase, 'done');
  assert.deepEqual({ x: result.ship.x, z: result.ship.z, yaw: result.ship.yaw, speed: result.ship.speed },
    { x: berth.x, z: berth.z, yaw: berth.yaw, speed: 0 });
  assert(result.maxSpeed <= 3 + EPS);
}

// A pier blocks the tempting diagonal. The local pose graph must go around
// its end, retain full-hull clearance, then use the ordered entry and berth.
let cornerPlan;
{
  const pier = { x0: -2, x1: 2, z0: -18, z1: 18 };
  const clearMove = sweptClear(SLOOP, [pier]);
  const from = pose(-28, 0, Math.PI / 2);
  const entry = pose(18, 27, Math.PI / 2), berth = pose(28, 27, Math.PI / 2);
  assert(!clearMove(from, entry), 'counterexample: direct approach cuts the pier');
  cornerPlan = planManoeuvre(from, [entry, berth], SLOOP, clearMove);
  assert(cornerPlan.ok && cornerPlan.path.length > 4, 'corner detour is found');
  assertSafePath(cornerPlan, clearMove, 'pier detour');
  const result = run(from, cornerPlan, SLOOP);
  assert.equal(result.state.phase, 'done');
  assert(Math.abs(result.ship.x - berth.x) < EPS && Math.abs(result.ship.z - berth.z) < EPS);

  // Castoff through the same accepted poses in reverse remains sweep-checked.
  const reverseTargets = cornerPlan.path.slice(0, -1).reverse();
  const castoff = planManoeuvre(berth, reverseTargets, SLOOP, clearMove);
  assert(castoff.ok);
  assertSafePath(castoff, clearMove, 'reverse castoff');
  const away = run(berth, castoff, SLOOP);
  assert.equal(away.state.phase, 'done');
  assert(samePosition(away.ship, from));
}

// Initial rotation is unsafe in a narrow fairway. She first translates at
// fixed yaw into open water, then turns and reaches the berth.
{
  const walls = [
    { x0: -20, x1: -2.1, z0: -20, z1: 16 },
    { x0: 2.1, x1: 20, z0: -20, z1: 16 },
  ];
  const clearMove = sweptClear(SLOOP, walls);
  const from = pose(0, 0, 0), target = pose(12, 28, Math.PI / 2);
  assert(!clearMove(from, { ...from, yaw: Math.PI / 2 }), 'initial broadside turn hits the wall');
  const plan = planManoeuvre(from, [target], SLOOP, clearMove);
  assert(plan.ok);
  assertSafePath(plan, clearMove, 'narrow fairway');
  const firstTurn = plan.path.findIndex((p, i) => i > 0 && samePosition(p, plan.path[i - 1])
    && !samePosition(p, from));
  assert(firstTurn > 0, 'the first turn occurs only after moving into open water');
}

// A wall longer than the bounded 120 m local search is an explicit failure;
// the route cannot jump it or mistake a blocked endpoint for success.
{
  const wall = { x0: -2, x1: 2, z0: -200, z1: 200 };
  const swept = sweptClear(SLOOP, [wall]); let checks = 0;
  const clearMove = (a, b) => { checks++; return swept(a, b); };
  const started = performance.now();
  const failed = planManoeuvre(pose(-20, 0, Math.PI / 2),
    [pose(20, 0, Math.PI / 2)], SLOOP, clearMove);
  assert(!failed.ok && failed.reason === 'search-budget' && failed.retryable);
  assert(checks <= 512 && performance.now() - started < 1000,
    `blocked fallback is bounded (${checks} swept checks)`);
  const cheapChecks = { count: 0 };
  const directOnly = planManoeuvre(pose(-20, 0, Math.PI / 2),
    [pose(20, 0, Math.PI / 2)], SLOOP,
    (a, b) => { cheapChecks.count++; return swept(a, b); }, { search: false });
  assert(!directOnly.ok && directOnly.reason === 'search-disabled' && cheapChecks.count <= 3);
}

// Large damaged ships use the explicit kedge phase and remain independent of
// sail power. Final approach is no faster than 0.6 m/s; turns stay <=0.35 rad/s.
{
  const clearMove = sweptClear(GALLEON);
  const from = pose(0, 0, 0, { sailPower: 0, damage: 1 });
  const berth = pose(0, 3, Math.PI / 2);
  const plan = planManoeuvre(from, [berth], GALLEON, clearMove);
  assert(plan.ok && plan.phase === 'kedge');
  assert(manoeuvreSpeed(GALLEON) <= 3);
  const move = stepManoeuvre(from, structuredClone(plan), .1, GALLEON);
  assert(move.speed <= .6 + EPS && move.pose.z > 0);
  const turnState = { ok: true, path: [pose(0, 0, 0), pose(0, 0, 1)],
    index: 1, phase: 'turning', elapsed: 0 };
  const turn = stepManoeuvre(pose(0, 0, 0), turnState, .1, GALLEON);
  assert(Math.abs(turn.pose.yaw) <= .035 + EPS);
}

assert.deepEqual(
  planManoeuvre(pose(-4, -4), [pose(4, 4)], SLOOP, sweptClear(SLOOP)),
  planManoeuvre(pose(-4, -4), [pose(4, 4)], SLOOP, sweptClear(SLOOP)),
  'local planning is deterministic');

// World-scale coordinates can round a near-approach displacement below one
// ULP. Crossing the slowdown boundary must still consume time and return.
{
  const world = 39800, from = pose(world, -15420, .4);
  const berth = pose(world + Math.sin(.4) * 4, -15420 + Math.cos(.4) * 4, .4);
  const plan = planManoeuvre(from, [berth], SLOOP, sweptClear(SLOOP));
  const started = performance.now();
  const step = stepManoeuvre(from, plan, .25, SLOOP);
  assert(performance.now() - started < 100, 'large-coordinate approach step terminates');
  assert(Number.isFinite(step.pose.x) && Number.isFinite(step.pose.z));
  assert(Math.hypot(step.pose.x - from.x, step.pose.z - from.z) > 0);
}

// F11 regression check: antimeridian seam-crossing manoeuvre stays short and wrapped.
{
  const { WORLD_W, wrapX, dxWrap } = await import('../src/earth.js');
  const from = pose(WORLD_W / 2 - 3, 0, Math.PI / 2);
  const to = pose(wrapX(WORLD_W / 2 + 5), 0, Math.PI / 2);
  const plan = planManoeuvre(from, [to], SLOOP, () => true);
  assert(plan.ok, 'antimeridian harbour manoeuvre succeeds');
  const res = run(from, plan, SLOOP);
  assert.equal(res.state.phase, 'done');
  assert(Math.abs(dxWrap(res.ship.x, to.x)) < EPS && Math.abs(res.ship.z - to.z) < EPS, 'arrives across seam');
}

console.log('verify-harbour-manoeuvre: OK — swept detours, ordered berths, damaged crew drive and castoff');
