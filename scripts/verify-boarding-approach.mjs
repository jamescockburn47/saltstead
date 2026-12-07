import assert from 'node:assert/strict';
import { alongside, targetHull, stepGrapple, grappleSide, boardingStation, boardingStrength, settleBoardingCasualties } from '../src/boarding-approach.js';
import { updateGrapples } from '../src/boarding-watch.js';
import { stepMerchant } from '../src/merchants.js';
import { SLOOP, CUTTER, BRIG, GALLEON, SCHOONER, CORVETTE, FRIGATE } from '../src/shipphysics.js';
import { latLonToWorld, WORLD_W, wrapX } from '../src/earth.js';
import { collideShips, ramSeverity } from '../src/collide.js';

const own = {x: 0, z: 0, yaw: 0, speed: 1};
const enemy = {x: 8, z: 0, yaw: 0, speed: 1, type: 'navy'};
const contact = (a = own, b = enemy) => alongside(a, b, SLOOP, CORVETTE);
assert.ok(contact());
for (const change of [{x: 0}, {x: 30}, {z: 30}, {yaw: .5}, {speed: 3}, {yaw: Math.PI}, {x: NaN}]) {
  assert.equal(contact(own, {...enemy, ...change}), false, `reject unsafe contact ${JSON.stringify(change)}`);
}
assert.ok(contact({...own, speed: 0}, {...enemy, yaw: Math.PI, speed: 0}), 'stationary opposite headings can board');
assert.equal(contact({...own, speed: 2}, {...enemy, yaw: Math.PI, speed: 2}), false, 'opposite moving hulls do not match velocity');
assert.ok(alongside(own, {...enemy, x: 13}, GALLEON, FRIGATE), 'large hulls use their rendered collision rails');
assert.equal(alongside(own, {...enemy, x: 11}, GALLEON, FRIGATE), false,
  'the retired nominal-beam gap overlaps the rendered large hulls');
assert.equal(alongside(own, {...enemy, x: 5}, GALLEON, FRIGATE), false, 'overlapping large hulls cannot board');
assert.equal(targetHull('trader'), SCHOONER);
assert.equal(targetHull('derelict'), SCHOONER);
assert.equal(targetHull('indiaman'), FRIGATE);
assert.equal(targetHull('navy'), CORVETTE);
assert.equal(targetHull('raider'), CORVETTE);
assert.equal(targetHull({id: 'small-raider', type: 'raider', profile: 'pirate-cutter'}), CUTTER);
assert.equal(targetHull({id: 'stores', type: 'navy', profile: 'navy-storeship'}), BRIG);
assert.equal(boardingStrength({ crew: { effectiveCrew: 7.8 }, allocations: {
  resting: 2, fishing: 1, repair: 1 } }, 12), 3, 'only fit hands released from work enter combat');
assert.equal(boardingStrength({ crew: { effectiveCrew: 5 }, allocations: {} }, 2), 2, 'boarding party is capped by actual headcount');
assert.equal(boardingStrength({ crew: { effectiveCrew: 0 }, allocations: {} }, 0), 0, 'captain can fight without inventing hands');
// F10 regression checks: boardingStrength matches captain-work.js::actionReadiness on care and sailing floor.
assert.equal(boardingStrength({ crew: { effectiveCrew: 8 }, allocations: { care: 2, sailing: 2, repair: 0, fishing: 0, resting: 0 } }, 10), 6,
  'recover order hands tending wounded (care) cannot also board');
assert.equal(boardingStrength({ crew: { effectiveCrew: 3 }, allocations: { sailing: 2, resting: 2, repair: 0, care: 0, fishing: 0 } }, 4), 2,
  'sailing watch floor matches actionReadiness');
const casualtyGame = { crew: 8, captaincy: { takeWounds(n) { this.total = (this.total || 0) + n;
  return { ok: true, wounded: this.total }; } } };
assert.deepEqual(settleBoardingCasualties(casualtyGame, { losses: 2, wounded: 3 }),
  { losses: 2, wounds: 3, headcount: 6 });
assert.equal(casualtyGame.crew, 6); assert.equal(casualtyGame.captaincy.total, 3,
  'boarding dead and wounded update the authoritative captain roster');
const wrappedOwn = {...own, x: WORLD_W / 2 - 3};
const wrappedEnemy = {...enemy, x: wrapX(wrappedOwn.x + 8)};
assert.ok(contact(wrappedOwn, wrappedEnemy), 'world seam is eight metres, not a globe apart');
assert.equal(grappleSide(wrappedOwn, wrappedEnemy), 1);
const normalStation = boardingStation({...enemy}, {...own, beam: SLOOP.beam});
const wrappedStation = boardingStation({...wrappedEnemy}, {...wrappedOwn, beam: SLOOP.beam});
assert.ok(Math.abs(normalStation.yaw - wrappedStation.yaw) < 1e-8);
assert.ok(Math.abs(normalStation.speed - wrappedStation.speed) < 1e-8, 'station approach also wraps');

let timer = null;
for (let i = 0; i < 98; i++) timer = stepGrapple(timer, 'a', true, 1, .05);
assert.equal(timer.ready, false, '4.9 seconds cannot board');
for (const [id, side] of [['b', 1], ['a', -1]]) {
  assert.equal(stepGrapple(timer, id, true, side, .05).elapsed, .05, 'changing target or rail starts over');
}
assert.equal(stepGrapple(timer, 'a', false, 1, .05), null, 'any lost contact discards progress');
assert.equal(stepGrapple(timer, 'a', true, 1, -1), null);
assert.equal(stepGrapple(null, 'a', true, 1, 20).ready, false, 'a suspended frame cannot complete boarding');
timer = stepGrapple(timer, 'a', true, 1, .05);
assert.equal(timer.ready, false);
timer = stepGrapple(timer, 'a', true, 1, .05);
assert.equal(timer.ready, true, 'five uninterrupted seconds complete boarding');

function game() {
  const m = {...enemy}, target = {id: 'enemy', m, dist: 8};
  const calls = [], messages = [];
  const g = {
    ship: {...own}, spec: SLOOP, hull: {rig: 1}, port: {dist: 2000},
    merchants: {live: new Map([['enemy', {m, sinkT: null}]]), looted: new Set()},
    adventure: {active: false, board(prize, crew, hostile) {calls.push({prize, crew, hostile}); this.active = true;}},
    boardPrize(won, ready) {calls.push({won, ready}); this.adventure.active = true;},
    boardDutchman(ready) {calls.push({ghost: true, ready}); this.adventure.active = true;},
    say(message) {messages.push(message);},
  };
  return {g, target, calls, messages};
}
for (const hostile of [false, true]) {
  const {g, target, calls, messages} = game();
  if (!hostile) g.boardAttempt = {id: target.id, elapsed: 0};
  const tick = () => updateGrapples(g, .05, hostile ? null : target, hostile ? target : null, null, 1);
  for (let i = 0; i < 98; i++) tick();
  assert.equal(calls.length, 0, `${hostile ? 'NPC' : 'player'} cannot skip five seconds`);
  assert.ok(g.grappleHint.includes('0.1'));
  tick(); tick();
  assert.equal(calls.length, 1);
  assert.equal(g.adventure.active, true);
  if (hostile) {assert.equal(calls[0].hostile, true); assert.ok(messages[0].includes('five seconds'));}
  else assert.deepEqual(calls[0], {won: false, ready: true});
}
for (const change of [{x: 40}, {yaw: .6}, {speed: 4}]) for (const hostile of [false, true]) {
  const {g, target, calls, messages} = game();
  if (!hostile) g.boardAttempt = {id: target.id, elapsed: 0};
  const tick = () => updateGrapples(g, .05, hostile ? null : target, hostile ? target : null, null, 1);
  for (let i = 0; i < 80; i++) tick();
  Object.assign(g.ship, change); tick();
  assert.equal(hostile ? g.enemyGrapple : g.boardAttempt, null);
  assert.equal(calls.length, 0);
  assert.match(messages.at(-1), /GRAPPLES (LOST|PART)/);
  Object.assign(g.ship, own);
  if (!hostile) g.boardAttempt = {id: target.id, elapsed: 0};
  for (let i = 0; i < 98; i++) tick();
  assert.equal(calls.length, 0, 'returning to contact does not restore earlier progress');
}
{
  const {g, target, calls} = game();
  g.v2 = { canAttack: () => false };
  g.boardAttempt = {id: target.id, elapsed: 4.9};
  updateGrapples(g, .05, target, null, null, 1);
  assert.equal(g.boardable, null, 'port/faction policy can suppress physical boarding contact');
  assert.equal(g.boardAttempt, null, 'a forbidden target cannot retain grapple progress');
  assert.equal(calls.length, 0);
}
{
  const {g, calls} = game();
  const ghost = {...enemy, length: 16, beam: 5.2}; g.boardAttempt = {id: 'flying-dutchman', elapsed: 0};
  for (let i = 0; i < 100; i++) updateGrapples(g, .05, null, null, ghost, 1);
  assert.deepEqual(calls, [{ghost: true, ready: true}], 'ghost ship also waits for the sea-side timer');
}
// F3 regression check: closer non-alongside ship may not shadow an alongside mission target.
{
  const targetId = 'pirate-first-prize:1:port-royal:1:target:0';
  const missionCoaster = { x: 10, z: 0, yaw: 0, speed: 1, type: 'trader' };
  const closerEscort = { x: 0, z: 9, yaw: Math.PI / 2, speed: 3, type: 'navy' };
  const { g } = game();
  g.spec = CUTTER;
  g.career = { operation: { status: 'active', spawns: [{ id: targetId, role: 'target' }] } };
  g.merchants.live = new Map([
    ['esc-1', { m: closerEscort, sinkT: null }],
    [targetId, { m: missionCoaster, sinkT: null }],
  ]);
  // nearestPrize would pass closerEscort (9 m) ahead of missionCoaster (10 m abeam).
  updateGrapples(g, .05, { id: 'esc-1', m: closerEscort, dist: 9 }, null, null, 1, () => true);
  assert.equal(g.boardable?.id, targetId, 'closer non-alongside ship must not shadow alongside mission coaster');
  // Even when a second ship is also alongside slightly closer, active career target wins priority.
  const alongsideOther = { x: -8.5, z: 0, yaw: 0, speed: 1, type: 'trader' };
  g.merchants.live.set('ambient-1', { m: alongsideOther, sinkT: null });
  updateGrapples(g, .05, { id: 'ambient-1', m: alongsideOther, dist: 8.5 }, null, null, 1, () => true);
  assert.equal(g.boardable?.id, targetId, 'active career operation target has priority among alongside hulls');
  // Neutral-port zero-spam check: distant live ships must never trigger HARBOUR TRUCE announcements.
  let truceAnnounces = 0;
  g.v2 = { canAttack: (_t, _a, announce = true) => { if (announce) truceAnnounces++; return false; } };
  g.merchants.live = new Map([['far-trader', { m: { x: 4000, z: 0, yaw: 0, speed: 1, type: 'trader' }, sinkT: null }]]);
  for (let i = 0; i < 5; i++) updateGrapples(g, .05, null, null, null, 1, () => true);
  assert.equal(truceAnnounces, 0, 'passive updateGrapples checks must pass announce=false and never spam toasts');
}

// Exercise the real pursuit integrator, including turning, acceleration and
// coastline checks. The inadequate fore-error-only controller stalls 72 m away
// when the stationary quarry begins abeam or ahead: these cases must fail it.
let pursued = 0;
for (const hull of [SLOOP, GALLEON]) for (const speed of [0, 1, 2]) for (const [dx, dz] of [[40, -70], [-40, -70], [80, 0], [0, 80]]) {
  const p = {...latLonToWorld(20, -40), yaw: 0, speed, beam: hull.beam};
  const m = {type: 'navy', x: p.x + dx, z: p.z + dz, yaw: Math.atan2(-dx, -dz), speed: 4,
    boardQuarry: true, boardTarget: p};
  let held = null;
  for (let i = 0; i < 2400 && !held?.ready; i++) {
    p.z += speed * .05; stepMerchant(m, p.x, p.z, .05);
    const hit = collideShips(p, hull, m, CORVETTE);
    if (hit) {
      assert.equal(ramSeverity(hit.closing), 0, `boarding approach must not damage victim: ${speed}/${dx}/${dz}`);
      // Main-loop capsule response: include fender bumps in the rendezvous,
      // rather than proving convergence through an overlapping hull.
      const push = hit.depth * .55;
      p.x += hit.nx * push; p.z += hit.nz * push;
      m.x -= hit.nx * push; m.z -= hit.nz * push; m.speed *= .72;
    }
    held = stepGrapple(held, 'navy', alongside(p, m, hull, CORVETTE), grappleSide(p, m), .05);
  }
  assert.ok(held?.ready, `pursuit must secure five seconds: speed=${speed}, start=${dx}/${dz}`);
  p.yaw += .8;
  assert.equal(alongside(p, m, hull, CORVETTE), false, 'turning evades a settled boarding station');
  pursued++;
}
console.log(`boarding approach: five-second contact, evasion, player/NPC/ghost integration and ${pursued} real pursuits passed`);
