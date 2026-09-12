import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newBoarding, stepBoarding, attack, aimDirection, selectWeapon } from '../src/boarding.js';
import { boardingGround, moveBoarder, onBoard, boardingWaypoint } from '../src/boarding-ground.js';
import { focusStep, FOCUS_MAX, victoryExperience, recruitExperience } from '../src/boarding-skill.js';
import { snapshotSave, acceptSave } from '../src/save.js';
import { recoverySnapshot } from '../src/voyage-checkpoint.js';

for (const own of ['sloop', 'brig', 'galleon']) for (const enemy of ['schooner', 'corvette', 'galleon']) {
  const g = boardingGround(own, enemy), p = { x: g.ownX, z: 2 };
  for (let i = 0; i < 120; i++) moveBoarder(g, p, .1, 0);
  assert.ok(p.x < g.enemyEdge - g.gap, 'cannot walk across open water');
  for (const bridge of g.bridges) {
    Object.assign(p, { x: g.ownX, z: bridge.z });
    for (let i = 0; i < 250; i++) moveBoarder(g, p, .08, 0);
    assert.ok(p.x > g.enemyEdge + .5 && onBoard(g, p), `${own}/${enemy}: cross gangway`);
    for (let i = 0; i < 250; i++) moveBoarder(g, p, -.08, 0);
    assert.ok(p.x < g.enemyEdge - g.gap, 'return across same gangway');
  }
  const a = { x: 1, z: 2 }, target = { x: g.ownX, z: -g.decks[0].d * .26 };
  for (let i = 0; i < 1000 && Math.hypot(a.x - target.x, a.z - target.z) > .3; i++) {
    const w = boardingWaypoint(g, a, target), dx = w.x - a.x, dz = w.z - a.z, d = Math.hypot(dx, dz) || 1;
    moveBoarder(g, a, dx / d * .06, dz / d * .06);
  }
  assert.ok(a.x < g.enemyEdge - g.gap, 'AI route crosses a real bridge');
}
let b = newBoarding(1, 0, 2);
assert.equal(attack(b, b.player, aimDirection(0, 0)), null, 'no fire before grapples secured');
let scaledTime = 0;
for (let i = 0; i < 80; i++) scaledTime += .05 * focusStep(b, .05, true);
assert.ok(Math.abs(scaledTime - 1.2) < 1e-6, 'four real seconds produce 1.2 seconds of combat');
assert.ok(Math.abs(b.focus - 1) < 1e-6);
for (let i = 0; i < 100; i++) focusStep(b, .05, true);
assert.equal(b.focus, 0); assert.equal(b.focused, false, 'aiming cannot freeze battle forever');
for (let i = 0; i < 200; i++) focusStep(b, .05, false);
assert.equal(b.focus, FOCUS_MAX);
b.phase = 'boarding'; b.player.cool = 3.2;
selectWeapon(b.player, 'sword'); assert.equal(b.player.cool, 0, 'draw blade during reload');
selectWeapon(b.player, 'pistol'); assert.equal(b.player.cool, 3.2, 'holstering cannot clear reload');
selectWeapon(b.player, 'constructor'); assert.equal(b.player.weapon, 'pistol');

function accuracy(aiming) {
  const state = newBoarding(42, 0, 1); state.phase = 'boarding';
  Object.assign(state.player, { x: 1, z: 0, aiming });
  Object.assign(state.actors[1], { x: 1, z: 24, hp: 100000 });
  let hits = 0, misfires = 0;
  for (let i = 0; i < 300; i++) {
    state.player.cool = 0;
    const shot = attack(state, state.player, aimDirection(0, 0), 'pistol', []);
    hits += Number(shot.hit); misfires += Number(!!shot.misfire);
  }
  return { hits, misfires };
}
const steady = accuracy(true), hip = accuracy(false);
assert.ok(steady.hits > hip.hits * 2, 'steady aim materially improves hit rate');
assert.ok(steady.misfires > 0 && steady.misfires < 25, 'period firearms occasionally fail, not constant punishment');
function crewTrial(count, experience) {
  let defeated = 0, survivors = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const b = newBoarding(seed, count, 6, { experience, enemyExperience: .4 });
    b.player.hp = 10000; // Isolate autonomous crew strength; captain never fires.
    for (let i = 0; i < 1800; i++) stepBoarding(b, .05);
    defeated += b.actors.filter(a => a.team === 'enemy' && a.hp <= 0).length;
    survivors += b.actors.filter(a => a.team === 'crew' && a !== b.player && a.hp > 0).length;
  }
  return { defeated, survivors };
}
const small = crewTrial(4, 0), large = crewTrial(8, 0), veteran = crewTrial(8, 1), skilledSmall = crewTrial(4, 1);
assert.ok(large.defeated > small.defeated && large.survivors > small.survivors, 'size changes actual outcomes');
assert.ok(veteran.survivors > large.survivors && skilledSmall.defeated > small.defeated, 'experience changes actual outcomes');
b = newBoarding(5, 4, 4); b.phase = 'boarding'; b.actors.filter(a => a.team === 'enemy').forEach(a => a.hp = 0);
stepBoarding(b, .05); assert.equal(b.status, 'fighting', 'ranged victory alone does not secure enemy deck');
b.player.x = 1; b.elapsed = 3; stepBoarding(b, .05); assert.equal(b.status, 'won');
const ship = { x: 0, z: 0, yaw: 0, trim: 0 };
const checkpoint = snapshotSave(ship, 0, { crewExperience: .3 });
const progressed = snapshotSave(ship, 0, { crewExperience: victoryExperience(.3, 6, 4), checkpoint });
assert.ok(acceptSave(progressed).crewExperience > .3);
assert.equal(recoverySnapshot(progressed).crewExperience, .3, 'death restores experience');
assert.equal(acceptSave(snapshotSave(ship, 0)).crewExperience, 0, 'old saves start green');
assert.equal(recruitExperience(1, 0), 0, 'replacement does not inherit a lost crew');
assert.ok(Math.abs(recruitExperience(.8, 3) - .6) < 1e-12, 'green recruits dilute experienced hands');
const reinforced = newBoarding(6, 36, 18, { experience: .8 });
assert.equal(reinforced.reserves, 24); assert.equal(reinforced.enemyReserves, 6);
reinforced.actors[19].hp = 0;
for (let i = 0; i < 105; i++) stepBoarding(reinforced, .05);
assert.ok(reinforced.reserves < 24, 'large-ship reserves enter the actual fight');
assert.ok(reinforced.downCrew >= 1, 'replaced casualties remain in the ledger');
for (const file of ['boarding', 'boarding-ground', 'boarding-skill', 'boarding-scene', 'boarding-weapons', 'boarding-view', 'adventure'])
  assert.ok(readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8').split('\n').length <= 300, `${file}: line cap`);
console.log('verify-boarding-tactics:', { steady, hip, small, large, veteran, skilledSmall });
