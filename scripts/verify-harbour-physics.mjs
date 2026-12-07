import assert from 'node:assert/strict';
import { harbourLayout, HARBOURED } from '../src/harbour.js';
import { harbourObstacles, hullHarbourPenetration, sweepHarbourMove,
  hullGroundPenetration, sweepHullMove } from '../src/harbour-physics.js';
import { HARBOUR_BERTHS } from '../src/harbour-berths.js';
import { SPECS, SLOOP, GALLEON } from '../src/shipphysics.js';
import { latLonToWorld, worldToLatLon, elevation, dxWrap, wrapX } from '../src/earth.js';
import { seaLeg } from '../src/sea-clearance.js';
import { pilotClearance } from '../src/helm-pilot.js';

const groundAt = (x, z) => { const p = worldToLatLon(x, z); return elevation(p.lat, p.lon); };
const batavia = HARBOURED.find((p) => p.id === 'batavia');
const layout = harbourLayout(batavia), anchor = latLonToWorld(batavia.lat, batavia.lon);
assert.deepEqual(harbourObstacles(layout).map((o) => o.id), ['quay', 'jetty', 'beacon']);
assert(hullHarbourPenetration({ ...anchor, yaw: 0 }, SLOOP, layout) > 0,
  'counterexample: Batavia raw anchorage embeds a sloop in the drawn beacon');

const D = layout.dir, L = { x: D.z, z: -D.x };
const quayCorner = { x: layout.quay.x + L.x * 32 - D.x * 8,
  z: layout.quay.z + L.z * 32 - D.z * 8, yaw: layout.yaw + Math.PI / 4 };
assert(hullHarbourPenetration(quayCorner, SLOOP, layout) > 0,
  'a rotated hull cannot clip a quay corner');

const across = sweepHarbourMove(
  { x: layout.jetty.x + L.x * 20, z: layout.jetty.z + L.z * 20, yaw: layout.yaw + Math.PI / 2 },
  { x: layout.jetty.x - L.x * 20, z: layout.jetty.z - L.z * 20, yaw: layout.yaw + Math.PI / 2 },
  SLOOP, [layout]);
assert(across.blocked, 'swept collision catches a five-metre jetty between clear endpoints');
const turn = sweepHarbourMove(
  { x: layout.quay.x - D.x * 15, z: layout.quay.z - D.z * 15, yaw: layout.yaw },
  { x: layout.quay.x - D.x * 15, z: layout.quay.z - D.z * 15, yaw: layout.yaw + Math.PI / 2 },
  GALLEON, layout);
assert(turn.blocked, 'a large hull cannot rotate its ends through the quay');

const dryPatch = (x, z) => Math.hypot(x - 1.3, z - 1.1) < 0.9 ? 2 : -20;
assert(hullGroundPenetration({ x: 0, z: 0, yaw: 0 }, SLOOP, dryPatch) > 0,
  'ground truth samples the full capsule, including an off-centre patch');
const bank = sweepHullMove({ x: -12, z: 0, yaw: Math.PI / 2 },
  { x: 12, z: 0, yaw: Math.PI / 2 }, SLOOP, [],
  (x) => Math.abs(x) < 0.4 ? 3 : -20);
assert(bank.blocked && bank.x < 0, 'combined sweep cannot tunnel across a narrow ground bank');
const plateauGround = () => 1;
assert(sweepHullMove({ x: 0, z: 0, yaw: 0 }, { x: 1, z: 0, yaw: 0 },
  SLOOP, [], plateauGround).blocked, 'ordinary motion cannot continue while already unsafe');
assert(!sweepHullMove({ x: 0, z: 0, yaw: 0 }, { x: 1, z: 0, yaw: 0 },
  SLOOP, [], plateauGround, { recovering: true }).blocked,
  'a proved recovery path may traverse a non-worsening penetration plateau');

const toy = { ok: true, dir: { x: 0, z: 1 },
  quay: { x: -2, z: 0, yaw: 0, w: 2, d: 1.2 },
  jetty: { x: 2, z: 0, yaw: 0, w: 2, len: 2 },
  beacon: { x: 100, z: 100 } };
const dinghy = { ...SLOOP, length: 2, beam: 1 };
assert(sweepHullMove({ x: -2, z: 0, yaw: Math.PI / 2 },
  { x: 2, z: 0, yaw: Math.PI / 2 }, dinghy, toy, null, { recovering: true }).blocked,
  'escaping one obstacle cannot mask worsening penetration into another');

let roadstead = 0;
for (const port of HARBOURED) {
  const lay = harbourLayout(port);
  assert(lay.ok, `${port.id}: layout exists`);
  for (const [name, spec] of Object.entries(SPECS)) {
    const entryClear = (x, z) => seaLeg(x, z, x, z, pilotClearance(spec));
    const key = `${port.id}:${spec.length}:${spec.beam}:${spec.groundLine}`;
    const choices = HARBOUR_BERTHS[key] || [];
    assert(choices.length, `${port.id}/${name}: explicit safe berth or roadstead`);
    roadstead += choices[0].kind === 'roadstead';
    for (const choice of choices) {
      const outwardYaw = Math.atan2(dxWrap(choice.berth.x, choice.departure.x),
        choice.departure.z - choice.berth.z);
      assert.equal(hullHarbourPenetration(choice.berth, spec, lay), 0,
        `${port.id}/${name}/${choice.kind}: full hull clears drawn structures`);
      assert.equal(sweepHarbourMove(choice.entry, choice.berth, spec, lay).blocked, false,
        `${port.id}/${name}/${choice.kind}: entry cannot tunnel through the waterfront`);
      assert.equal(sweepHullMove(choice.entry, { ...choice.entry, yaw: outwardYaw },
        spec, lay, groundAt).blocked, false,
      `${port.id}/${name}/${choice.kind}: entry admits the full cast-off turn seaward`);
      assert(entryClear(choice.entry.x, choice.entry.z),
        `${port.id}/${name}/${choice.kind}: chart route may end at entry clearance`);
      if (port.id === 'lisbon' && name === 'GALLEON' && choice === choices[0]) {
        const oldEntry = { ...choice.entry,
          x: wrapX(choice.entry.x - Math.sin(outwardYaw) * 12),
          z: choice.entry.z - Math.cos(outwardYaw) * 12 };
        assert(sweepHullMove(oldEntry, { ...oldEntry, yaw: outwardYaw },
          spec, lay, groundAt).blocked,
        'counterexample: the retired first Lisbon entry grounds a galleon during cast-off rotation');
      }
    }
  }
}
assert(roadstead > 0, 'counterexample retained: deep hulls do not all fit every quay');
console.log(`verify-harbour-physics: OK -- exact solids, swept corners and 231 hull-port berths (${roadstead} roads)`);
