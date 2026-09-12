// Two grappled hulls and their gangways: the same footprint drives rendering and movement.
const SIZE = { sloop: [5.2, 16], cutter: [5.8, 18], schooner: [6.4, 22], brig: [7, 25], corvette: [8, 28], frigate: [9, 32], galleon: [10, 35] };
export function boardingGround(own = 'brig', enemy = 'brig') {
  const [w, l] = SIZE[own] || SIZE.brig, [ew, el] = SIZE[enemy] || SIZE.brig;
  const gap = 2.4, x = -(w / 2 + ew / 2 + gap), bridgeZ = Math.min(l, el) * .23;
  const decks = [{ x, z: 0, w, d: l, team: 'crew', hull: own }, { x: 0, z: 0, w: ew, d: el, team: 'enemy', hull: enemy }];
  const bridges = [-bridgeZ, bridgeZ].map(z => ({ x: -ew / 2 - gap / 2, z, w: gap + .8, d: 2.1 }));
  const cover = decks.flatMap(d => [
    { x: d.x, z: 0, w: .5, d: .5, h: 10, kind: 'mast' },
    { x: d.x + d.w * .26, z: -d.d * .34, w: 1, d: 1.2, h: 1.1, kind: 'crate' },
    { x: d.x - d.w * .27, z: d.d * .34, w: 1, d: 1, h: .95, kind: 'crate' },
    { x: d.x, z: -d.d / 2 + .65, w: d.w * .65, d: 1.3, h: 2.4, kind: 'cabin' },
  ]);
  return { decks, bridges, cover, ownX: x, enemyEdge: -ew / 2, gap };
}
const inside = (p, r, margin) => Math.abs(p.x - r.x) <= r.w / 2 - margin && Math.abs(p.z - r.z) <= r.d / 2 - margin;
export function onBoard(ground, p) {
  return ground.decks.some(d => inside(p, d, .3)) || ground.bridges.some(b => inside(p, b, 0));
}
export function moveBoarder(ground, actor, dx, dz, others = []) {
  // Small substeps reject tunnelling across a rail or the gap even with a large input.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .12));
  for (let n = 0; n < steps; n++) for (const [axis, amount] of [['x', dx / steps], ['z', dz / steps]]) {
    const p = { x: actor.x, z: actor.z }; p[axis] += amount;
    if (onBoard(ground, p) && !ground.cover.some(o => inside(p, o, -.25))
      && !others.some(o => o !== actor && o.hp > 0 && Math.hypot(p.x - o.x, p.z - o.z) < .48)) actor[axis] = p[axis];
  }
}
export function boardingWaypoint(ground, actor, target) {
  const middle = ground.bridges[0].x;
  if ((actor.x < middle) === (target.x < middle)) return target;
  const bridge = ground.bridges.reduce((a, b) => Math.abs(actor.z - a.z) < Math.abs(actor.z - b.z) ? a : b);
  // Align before crossing; once on the bridge continue to the far rail.
  if (Math.abs(actor.z - bridge.z) > .35) return { x: actor.x, z: bridge.z };
  return { x: target.x < middle ? ground.ownX : 0, z: bridge.z };
}
