import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boardingGround, boardingWaypoint, boardingSegmentClear, boarderClear, moveBoarder, safeBoardingPosition } from '../src/boarding-ground.js';

const hulls = ['sloop', 'cutter', 'schooner', 'brig', 'corvette', 'frigate', 'galleon'];
let journeys = 0;
function sailFootpath(g, start, goal, label) {
  const actor = { ...start };
  assert(boarderClear(g, actor), `${label}: valid start`);
  assert(boarderClear(g, goal), `${label}: valid destination`);
  for (let step = 0; step < 1400 && Math.hypot(goal.x - actor.x, goal.z - actor.z) > .12; step++) {
    const point = boardingWaypoint(g, actor, goal), dx = point.x - actor.x, dz = point.z - actor.z;
    const d = Math.hypot(dx, dz), stride = Math.min(d, .09);
    assert(boardingSegmentClear(g, actor, point), `${label}: next route segment clears every obstacle`);
    const before = { ...actor };
    if (d > 0) moveBoarder(g, actor, dx / d * stride, dz / d * stride);
    assert(boarderClear(g, actor), `${label}: legal body after movement`);
    assert(boardingSegmentClear(g, before, actor), `${label}: no frame tunnels through cover or water`);
  }
  assert(Math.hypot(goal.x - actor.x, goal.z - actor.z) <= .12, `${label}: reached destination ${JSON.stringify(actor)} → ${JSON.stringify(goal)}`);
  journeys++;
}
for (const own of hulls) for (const enemy of hulls) {
  const g = boardingGround(own, enemy);
  for (const reverse of [false, true]) {
    const from = g.decks[Number(reverse)], to = g.decks[Number(!reverse)];
    const start = safeBoardingPosition(g, { x: from.x, z: -from.d * .26 }, [], from);
    const goal = safeBoardingPosition(g, { x: to.x, z: to.d * .26 }, [], to);
    sailFootpath(g, start, goal, `${own}/${enemy} ${reverse ? 'return' : 'board'}`);
  }
  for (const deck of g.decks) {
    const occupied = [];
    for (let i = 0; i < 13; i++) {
      const p = safeBoardingPosition(g, { x: deck.x, z: 0 }, occupied, deck);
      assert(p && boarderClear(g, p, occupied), `${own}/${enemy}: all thirteen legal, separate spawn positions`);
      occupied.push({ ...p, hp: 100 });
    }
  }
}
for (const hull of hulls) {
  const g = boardingGround(hull, hull), deck = g.decks[1];
  for (const kind of ['mast', 'crate', 'cannon']) {
    const obstacle = g.cover.find(o => o.kind === kind && o.x > g.bridges[0].x);
    const start = safeBoardingPosition(g, { x: obstacle.x, z: obstacle.z - obstacle.d / 2 - .65 }, [], deck);
    const goal = safeBoardingPosition(g, { x: obstacle.x, z: obstacle.z + obstacle.d / 2 + .65 }, [], deck);
    assert(!boardingSegmentClear(g, start, goal), `${hull}/${kind}: rejects inadequate straight-line navigation`);
    sailFootpath(g, start, goal, `${hull}/${kind} around`);
    sailFootpath(g, goal, start, `${hull}/${kind} around reverse`);
    const body = { ...start }; moveBoarder(g, body, goal.x - start.x, goal.z - start.z);
    assert(Math.hypot(body.x - goal.x, body.z - goal.z) > .2, `${hull}/${kind}: oversized input cannot tunnel through solid geometry`);
  }
  const mast = g.cover.find(o => o.kind === 'mast');
  assert.equal(boarderClear(g, mast), false, 'mast is not a legal spawn');
  const water = { x: g.bridges[0].x, z: 0 };
  assert.equal(boarderClear(g, water), false, 'open gap cannot support actor');
  assert.equal(boardingSegmentClear(g, { x: g.ownX, z: 2 }, { x: 0, z: 2 }), false, 'straight shortcut through sea rejected');
  for (const deck of g.decks) {
    assert.equal(g.cover.filter(o => o.kind === 'cannon' && Math.abs(o.x - deck.x) < deck.w / 2).length, 4);
    assert(g.cover.filter(o => o.kind === 'crate').every(o => o.h >= 1.35), 'crate protects chest-level gunfire');
  }
}
for (const name of ['boarding-ground', 'boarding-space', 'boarding-navigation', 'boarding-scene'])
  assert(readFileSync(`src/${name}.js`, 'utf8').split('\n').length <= 300);
// F7 regression check (unconditional): moving target shifting <= 0.65 m behind a cover corner must replan.
{
  const g = boardingGround('brig', 'brig'), deck = g.decks[1];
  const crate = g.cover.find(o => o.kind === 'crate' && o.x > g.bridges[0].x);
  const start = safeBoardingPosition(g, { x: crate.x, z: crate.z - crate.d / 2 - .7 }, [], deck);
  // Pick a legal corner point T0 on the far side of the crate, then shift T1 <= 0.65 m along +z/-x.
  const t0 = safeBoardingPosition(g, { x: crate.x + crate.w / 2 + .55, z: crate.z + crate.d / 2 + .55 }, [], deck);
  const t1 = safeBoardingPosition(g, { x: t0.x - .45, z: t0.z + .1 }, [], deck);
  const shift = Math.hypot(t1.x - t0.x, t1.z - t0.z);
  assert(boarderClear(g, t0) && boarderClear(g, t1), 'corner-shift fixture positions are legal');
  assert(shift > .2 && shift <= .65, `corner shift ${shift.toFixed(2)}m must stay within the 0.65m cache window`);
  assert(!boardingSegmentClear(g, start, t0), 'initial target starts behind cover');
  const actor = { ...start };
  for (let s = 0; s < 500 && Math.hypot(t0.x - actor.x, t0.z - actor.z) > .08; s++) {
    const wp = boardingWaypoint(g, actor, t0), dx = wp.x - actor.x, dz = wp.z - actor.z, d = Math.hypot(dx, dz);
    if (d > 0) moveBoarder(g, actor, dx / d * Math.min(d, .08), dz / d * Math.min(d, .08));
  }
  assert(Math.hypot(t0.x - actor.x, t0.z - actor.z) <= .12, 'actor reached T0');
  const wpAfterShift = boardingWaypoint(g, actor, t1);
  assert(Math.hypot(wpAfterShift.x - actor.x, wpAfterShift.z - actor.z) > .2,
    'small corner shift <= 0.65m must advance/replan instead of stalling at T0');
}
console.log(`Boarding navigation: ${journeys} bidirectional obstacle/ship routes, every hull pairing, legal spawns, cannon/mast coverage and no tunnelling pass.`);
