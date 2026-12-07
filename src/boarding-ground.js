// Two grappled hulls and their gangways: the same footprint drives rendering and movement.
const SIZE = { sloop: [5.2, 16], cutter: [5.8, 18], schooner: [6.4, 22], brig: [7, 25], corvette: [8, 28], frigate: [9, 32], galleon: [10, 35] };
export function boardingGround(own = 'brig', enemy = 'brig') {
  const [w, l] = SIZE[own] || SIZE.brig, [ew, el] = SIZE[enemy] || SIZE.brig;
  const gap = 2.4, x = -(w / 2 + ew / 2 + gap), bridgeZ = Math.min(l, el) * .23;
  const decks = [{ x, z: 0, w, d: l, team: 'crew', hull: own }, { x: 0, z: 0, w: ew, d: el, team: 'enemy', hull: enemy }];
  const bridges = [-bridgeZ, bridgeZ].map(z => ({ x: -ew / 2 - gap / 2, z, w: gap + 1.3, d: 2.1 }));
  const cover = decks.flatMap(d => [
    { x: d.x, z: 0, w: .54, d: .54, h: 11, kind: 'mast' },
    { x: d.x + d.w * .26, z: -d.d * .34, w: 1.04, d: 1.24, h: 1.45, kind: 'crate' },
    { x: d.x - d.w * .27, z: d.d * .34, w: 1.04, d: 1.04, h: 1.45, kind: 'crate' },
    { x: d.x, z: -d.d / 2 + .65, w: d.w * .65 + .04, d: 1.34, h: 2.4, kind: 'cabin' },
    ...[-1, 1].flatMap(side => [-d.d * .31, d.d * .31].map(z => ({
      x: d.x + side * (d.w / 2 - .55), z, w: 1.25, d: .65, h: .74, kind: 'cannon', side,
    }))),
  ]);
  return { decks, bridges, cover, ownX: x, enemyEdge: -ew / 2, gap };
}
export { onBoard, boarderClear, moveBoarder, safeBoardingPosition, boardingSegmentClear } from './boarding-space.js';
export { boardingWaypoint } from './boarding-navigation.js';
