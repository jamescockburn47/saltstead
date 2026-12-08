import assert from 'node:assert/strict';
import {
  sirenHelmPull, newUmibozuState, stepUmibozuNerve, leviathanArches, dutchmanDynamicPose,
} from '../src/myth-mechanics.js';
import { omenAt, OMEN_REACH } from '../src/myth-omens.js';
import { discoverRumour, chartRumourMarks } from '../src/myth-rumours.js';
import { awardRelic, relicBonuses, relicSummaryLines } from '../src/myth-relics.js';
import { zoneOf } from '../src/legendfx.js';
import { alongside } from '../src/boarding-approach.js';
import { BRIG } from '../src/shipphysics.js';
import { snapshotSave, acceptSave } from '../src/save.js';

// 1. Sirens pull helm toward rocks unless lashed.
const sirens = zoneOf('sirens');
const nearShip = { x: sirens.x + 120, z: sirens.z, yaw: 0 };
const pulled = sirenHelmPull(nearShip, sirens, sirens.r, false);
assert(Math.abs(pulled.rudderPull) > 0.2, 'Sirens pull rudder toward rocks when unlashed');
const lashed = sirenHelmPull(nearShip, sirens, sirens.r, true);
assert.equal(lashed.rudderPull, 0, 'Lashing helm cancels Siren rudder pull');
assert(lashed.trimRateMult < 0.6, 'Lashing helm trades sail-trim speed');

// 2. Umibozu nerve test: firing causes surge; holding calm earns blessing.
const umi = newUmibozuState();
const panic = stepUmibozuNerve(umi, 1, { inZone: true, rudder: 0.9, firedGun: true, speed: 5 });
assert(umi.agitation > 0.5, 'Firing & hard rudder agitate Umibozu');
const umi2 = newUmibozuState();
let blessed = false;
for (let s = 0; s < 20; s++) {
  if (stepUmibozuNerve(umi2, 1, { inZone: true, rudder: 0.05, firedGun: false, speed: 2 }).blessed) blessed = true;
}
assert(blessed, 'Holding calm & steady earns Umibozu blessing');

// 3. Leviathan distinct coiled arches & dynamic Dutchman interception.
const arches = leviathanArches(4.2, 100, 200, 18);
assert.equal(arches.length, 4, 'Four breaching Leviathan arches');
const cape = zoneOf('flying-dutchman');
const dyn = dutchmanDynamicPose(12, { x: cape.x + 200, z: cape.z, yaw: 0.5 }, cape);
assert(dyn && dyn.dynamic === true, 'Dutchman weaves on a world-space storm circuit');
// Verify a captain matching the Dutchman's world-space pose satisfies alongside() for boarding!
const ghostContact = { x: dyn.x, z: dyn.z, yaw: dyn.yaw, speed: 6.5 };
const sideX = dyn.x + Math.cos(dyn.yaw) * 9, sideZ = dyn.z - Math.sin(dyn.yaw) * 9;
assert(alongside({ x: sideX, z: sideZ, yaw: dyn.yaw, speed: 6.5 }, ghostContact, BRIG, BRIG),
  'Player pulling alongside dynamic Dutchman satisfies alongside() boarding geometry');

// 4. Multi-kilometre atmospheric omens begin 3.5 km outside legend rims.
const kraken = zoneOf('kraken-deep');
const omen = omenAt(kraken.lat + 2.5, kraken.lon); // ~1110 m north of centre (inside outer omen reach)
assert(omen && omen.legendId === 'kraken-deep' && omen.intensity > 0 && omen.whisper.length > 10);
assert.equal(OMEN_REACH, 3500);

// 5. Rumour trail sketches rough circle (stage 1) and sharpens to pinned mark (stage 2).
const d1 = discoverRumour({}, 'tavern', 7);
assert(d1.lead && d1.lead.stage === 1 && d1.lead.radiusDeg > 2, 'Tavern yarn sketches wide circle');
const d2 = discoverRumour(d1.rumours, 'smuggler', 11);
assert(d2.lead && d2.lead.stage === 2 && d2.lead.radiusDeg <= 1.2, 'Smuggler lead pins exact waters');
const marks = chartRumourMarks(d2.rumours);
assert(marks.length >= 1, 'Chart rumour marks generated');

// 6. Mythic relics award once, stack perks, and round-trip cleanly through save.js.
let relics = [];
const r1 = awardRelic(relics, 'kraken-figurehead');
assert(r1.added); relics = r1.relics;
const rDup = awardRelic(relics, 'kraken-figurehead');
assert(!rDup.added, 'Duplicate relic not awarded twice');
relics = awardRelic(relics, 'dragon-lantern').relics;
relics = awardRelic(relics, 'dutchman-compass').relics;
const perks = relicBonuses(relics);
assert(perks.surrenderBonus > 0.2 && perks.gloomMult < 0.7 && perks.triangleJitterMult < 0.4);
assert.equal(relicSummaryLines(relics).length, 3);

const saved = acceptSave(snapshotSave({ x: 0, z: 0, yaw: 0, trim: 0.5 }, 10, {
  relics, mythRumours: d2.rumours, portMemory: { 'port-royal': { name: 'Port Royal' } }, crewTraits: ['gunner'],
}));
assert.deepEqual(saved.relics, relics, 'Relics persist through save');
assert.deepEqual(saved.crewTraits, ['gunner'], 'Named recruit traits persist through save');
assert(saved.mythRumours && Object.keys(saved.mythRumours).length >= 1, 'Myth rumours persist through save');

console.log('Myth polish: Sirens pull/lash, Umibozu nerve, Leviathan coils, Dutchman interception, omens, rumours & relics verified.');
