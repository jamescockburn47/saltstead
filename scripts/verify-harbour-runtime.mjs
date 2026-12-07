import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HarbourPilot } from '../src/harbour-pilot.js';
import { portBerths, waterProbes, distance, waterfront } from '../src/harbour-water.js';
import { SERVICE_PLACES } from '../src/port-policy.js';
import { SPECS } from '../src/shipphysics.js';
import { latLonToWorld } from '../src/earth.js';
import { HARBOUR_BERTHS } from '../src/harbour-berths.js';

const place = id => SERVICE_PLACES.find(p => p.id === id);
function game(spec = SPECS.SLOOP) {
  const g = { spec, ship: { x: 0, z: 0, yaw: 0, speed: 0, trim: .5, rudder: 0 },
    faction: 'pirate', career: {}, mode: 'walk', coastDist: 30, overLand: false,
    crew: 1, anchorDown: false, maps: {}, adventure: { active: false },
    portui: { open: false, btnLeave: { addEventListener() {} }, hide() { this.open = false; } },
    captaincy: { report: () => ({ crew: { effectiveCrew: 0 } }) },
    setAnchor() {}, say(message) { this.message = message; }, arrivals: 0,
    putIn(arrived) { assert(arrived); this.arrivals++; this.portui.open = true; } };
  g.harbourPilot = new HarbourPilot(g);
  return g;
}
function run(g, until, maxSeconds = 160) {
  const p = g.harbourPilot, probes = waterProbes(g.ship, g.spec);
  let elapsed = 0, maxStep = 0;
  while (!until() && elapsed < maxSeconds) {
    const from = { ...g.ship };
    p.beforeFrame(.05);
    // Adverse raw physics may not dislodge a mooring or carry a manoeuvre into land.
    g.ship.x += .12; g.ship.z -= .08; g.ship.yaw += .012;
    p.afterMotion(.05);
    maxStep = Math.max(maxStep, distance(from, g.ship));
    assert(probes.recoveryMove(from, g.ship), 'crew movement stays within the initial contact envelope');
    assert(distance(from, g.ship) < .2, 'crew movement is continuous, not a teleport');
    elapsed += .05;
  }
  assert(until(), `${p.phase}: ${g.message} (${elapsed.toFixed(1)}s)`);
  return { elapsed: +elapsed.toFixed(2), maxStep };
}

const reports = [];
const lookupStart = performance.now();
for (const p of SERVICE_PLACES) for (const s of Object.values(SPECS)) {
  const key = `${p.id}:${s.length}:${s.beam}:${s.groundLine}`;
  assert.equal(portBerths(p, s), HARBOUR_BERTHS[key], 'gameplay reuses checked data without recomputing berths');
}
reports.push({ all231LookupMs: +(performance.now() - lookupStart).toFixed(2) });
for (const [id, spec] of [['batavia', SPECS.SLOOP], ['havana', SPECS.BRIG], ['lisbon', SPECS.GALLEON]]) {
  console.log(`Harbour runtime: ${id}, ${spec.length}m hull`);
  const g = game(spec), b = portBerths(place(id), spec)[0];
  assert(b, `${id} has a berth`);
  Object.assign(g.ship, b.entry);
  assert(g.harbourPilot.request(place(id)), `${id} can enter`);
  const arrival = run(g, () => g.harbourPilot.moored);
  assert.equal(g.arrivals, 1); assert.equal(g.ship.speed, 0);
  const held = { ...g.ship };
  for (let i = 0; i < 20; i++) {
    g.harbourPilot.beforeFrame(.05); g.ship.x += .5; g.ship.yaw += .2;
    g.harbourPilot.afterMotion(.05);
    assert.equal(distance(held, g.ship), 0); assert.equal(g.ship.yaw, held.yaw);
  }
  // Continuing a save must recognise the berth without awarding arrival twice.
  const resumed = new HarbourPilot(g); g.harbourPilot = resumed; resumed.beforeFrame(.05);
  assert(resumed.moored); assert.equal(g.arrivals, 1);
  assert(resumed.castOff());
  g.anchorDown = true; resumed.beforeFrame(.05); resumed.afterMotion(.05);
  assert(!g.anchorDown, 'an outside anchor flag cannot leave crew movement dragging a dropped cable');
  const departure = run(g, () => resumed.phase === 'idle');
  assert(distance(g.ship, b.departure) < 1e-6);
  const outward = Math.atan2(b.departure.x - b.berth.x, b.departure.z - b.berth.z);
  assert(Math.cos(g.ship.yaw - outward) > .999, 'castoff hands back with bow pointing out to sea');
  assert(resumed.cooldown > 0, 'castoff cannot trigger immediate automatic reberthing');
  reports.push({ id, hull: spec.length, kind: b.kind, arrival, departure });
}
const trapped = game(), raw = latLonToWorld(place('batavia').lat, place('batavia').lon);
console.log('Harbour runtime: automatic recovery');
Object.assign(trapped.ship, raw, { yaw: waterfront(place('batavia')).yaw });
assert(waterProbes(trapped.ship, trapped.spec).penalty(trapped.ship) > 0, 'old Batavia anchor is a real collision');
trapped.harbourPilot.recover(trapped.ship, false);
reports.push({ recovery: run(trapped, () => trapped.harbourPilot.phase === 'idle', 60) });
assert(waterProbes(trapped.ship, trapped.spec).clear(trapped.ship));
const embedded = game(), quay = waterfront(place('batavia')).quay;
Object.assign(embedded.ship, { x: quay.x, z: quay.z, yaw: quay.yaw });
embedded.harbourPilot.recover(embedded.ship, false);
reports.push({ embeddedQuayRecovery: run(embedded, () => embedded.harbourPilot.phase === 'idle', 60) });
assert(waterProbes(embedded.ship, embedded.spec).clear(embedded.ship));
const denied = game(); Object.assign(denied.ship, portBerths(place('spithead'), denied.spec)[0].entry);
assert.equal(denied.harbourPilot.request(place('spithead')), false, 'harbour assistance preserves faction refusal');
for (const pose of [{ x: 47424.445, z: 2690, yaw: 0 }, { x: 47435, z: 2690, yaw: Math.PI }]) {
  const g = game(); Object.assign(g.ship, pose);
  const start = performance.now();
  assert(g.harbourPilot.request(place('batavia')), 'wrong-side arrival still has a simple safe berth');
  const ms = performance.now() - start;
  assert(g.harbourPilot.plan.checks <= 8, 'try another simple berth before an expensive detour');
  reports.push({ wrongSidePlanningMs: +ms.toFixed(2), checks: g.harbourPilot.plan.checks });
}
const reset = game(), target = { place: place('batavia'), berth: portBerths(place('batavia'), reset.spec)[0] };
reset.harbourPilot.lastApplied = { x: 1000, z: 1000, yaw: 0 };
reset.harbourPilot.reset(); reset.harbourPilot.destination = target;
reset.harbourPilot.beforeFrame(.05);
assert.equal(reset.harbourPilot.destination, target, 'reset cannot erase a subsequently selected chart port');
// F2 regression check: unrecoverable 'blocked' pose decays its 3s cooldown without looping recover() every frame.
const blocked = game(SPECS.GALLEON);
const inland = latLonToWorld(25, 10); // deep Sahara inland, zero reachable water
Object.assign(blocked.ship, inland, { yaw: 0, speed: 0 });
blocked.coastDist = -1000; blocked.overLand = true;
blocked.harbourPilot.recover(blocked.ship, false);
assert.equal(blocked.harbourPilot.phase, 'blocked', 'deep inland pose enters blocked phase');
assert.equal(blocked.harbourPilot.cooldown, 3);
let recoverCalls = 0;
const origRecover = blocked.harbourPilot.recover.bind(blocked.harbourPilot);
blocked.harbourPilot.recover = (...a) => { recoverCalls++; return origRecover(...a); };
for (let i = 0; i < 20; i++) {
  blocked.harbourPilot.beforeFrame(.05);
  blocked.harbourPilot.afterMotion(.05);
}
assert.equal(blocked.harbourPilot.phase, 'blocked');
assert.equal(recoverCalls, 0, 'blocked phase must not re-invoke recover() during cooldown');
assert.ok(Math.abs(blocked.harbourPilot.cooldown - 2.0) < 1e-6, `cooldown decayed cleanly to ${blocked.harbourPilot.cooldown}`);
for (const name of ['harbour-pilot', 'harbour-water', 'harbour-physics', 'harbour-manoeuvre', 'crew-recovery', 'mooring-lines']) {
  const lines = readFileSync(`src/${name}.js`, 'utf8').split('\n').filter(l => l.trim() && !l.trim().startsWith('//'));
  assert(lines.length <= 300, `${name} exceeds source cap`);
}
console.log('verify-harbour-runtime: OK', JSON.stringify(reports));
