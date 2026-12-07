import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TRAFFIC_PROFILES, assignTrafficProfile, initialTrafficState,
  hullForTraffic, profileFor, renderDefinition, trafficSnapshot,
} from '../src/traffic-profile.js';
import { cellMerchants, stepMerchant } from '../src/merchants.js';
import { MerchantLayer } from '../src/merchantlayer.js';
import { latLonToWorld, WORLD_W, wrapX, dxWrap } from '../src/earth.js';

for (const type of ['trader', 'indiaman', 'navy', 'raider', 'derelict']) {
  for (let i = 0; i < 100; i++) {
    const id = `test-${type}-${i}`;
    assert.equal(assignTrafficProfile(id, type), assignTrafficProfile(id, type));
    assert(TRAFFIC_PROFILES[assignTrafficProfile(id, type)]);
  }
}

const traderProfiles = new Set();
const navyProfiles = new Set();
const raiderProfiles = new Set();
for (let i = 0; i < 500; i++) {
  traderProfiles.add(assignTrafficProfile(`t-${i}`, 'trader'));
  navyProfiles.add(assignTrafficProfile(`n-${i}`, 'navy'));
  raiderProfiles.add(assignTrafficProfile(`r-${i}`, 'raider'));
}
assert.deepEqual([...traderProfiles].sort(), ['coaster', 'packet', 'supply-trader']);
assert.deepEqual([...navyProfiles].sort(), ['navy-corvette', 'navy-patrol', 'navy-storeship']);
assert.deepEqual([...raiderProfiles].sort(), ['pirate-cutter', 'raider-brig']);

let small = 0, armed = 0, donors = 0;
for (let cx = -18; cx < 12; cx++) for (let cz = -8; cz < 8; cz++) {
  for (const ship of cellMerchants(cx, cz)) {
    const hull = hullForTraffic(ship), view = trafficSnapshot(ship);
    assert.equal(view.length, hull.length);
    assert.equal(view.beam, hull.beam);
    assert.equal(renderDefinition(ship).spec, hull);
    assert(ship.condition.hull > 0 && ship.condition.hull <= 1);
    assert(ship.condition.rig > 0 && ship.condition.rig <= 1);
    if (hull.length <= 13 && ['trader', 'raider'].includes(ship.type)) small++;
    if (view.guns > 0) armed++;
    if (ship.stocks && Object.values(ship.stocks).some((n) => n > 0)) donors++;
  }
}
assert(small > 80, `small viable targets remain common (${small})`);
assert(armed > 40, `armed patrols and raiders exist (${armed})`);
assert(donors > 20, `finite donor hulls exist (${donors})`);

const identity = initialTrafficState('one-ship', 'navy');
assert.deepEqual(identity, initialTrafficState('one-ship', 'navy'));
assert.notDeepEqual(identity.condition, initialTrafficState('other-ship', 'navy').condition);

const scene = { added: [], add(object) { this.added.push(object); }, remove() {} };
const layer = new MerchantLayer(scene);
const mission = { id: 'mission:flagship:0', type: 'raider', profile: 'raider-brig', role: 'flagship',
  x: 123, z: 456, yaw: .4, missionForce: true, namedFlagship: true };
assert.equal(layer.spawn(mission), mission.id);
const entry = layer.live.get(mission.id);
assert.equal(entry.m.profile, 'raider-brig'); assert.equal(entry.spec, hullForTraffic(entry.m));
assert.equal(entry.m.missionForce, true); assert.equal(entry.m.namedFlagship, true);
entry.m.x = 789; entry.dmg.hull = .6; layer.remember(entry); layer.live.delete(mission.id);
layer.spawn(mission);
assert.equal(layer.live.get(mission.id).m.x, 789, 'mission identity retains its sailed position');
assert.equal(layer.live.get(mission.id).dmg.hull, .6, 'mission identity retains damage');
layer.spawn({ ...mission, id: 'bad-profile', type: 'navy', profile: 'raider-brig' });
assert.equal(profileFor(layer.live.get('bad-profile').m).type, 'navy', 'profile cannot cross a faction trust boundary');

const sea = latLonToWorld(20, -40), moving = new MerchantLayer(scene);
moving.spawnable = () => [];
const movingSpecs = [
  { id: 'pursuer', type: 'raider', profile: 'pirate-cutter', x: sea.x + 500, z: sea.z, yaw: -Math.PI / 2 },
  { id: 'follower', type: 'trader', profile: 'coaster', x: sea.x - 500, z: sea.z, yaw: Math.PI / 2 },
  { id: 'evader', type: 'trader', profile: 'coaster', x: sea.x, z: sea.z + 100, yaw: 0 },
  { id: 'rendezvous', type: 'navy', profile: 'navy-storeship', x: sea.x, z: sea.z - 500, yaw: 0 },
  { id: 'op:target:0', type: 'derelict', profile: 'derelict', x: sea.x + 1000, z: sea.z + 1000, yaw: 0 },
  { id: 'op:guard:0', type: 'navy', profile: 'navy-patrol', x: sea.x + 2500, z: sea.z + 1000, yaw: -Math.PI / 2 },
];
for (const spec of movingSpecs) moving.spawn(spec);
moving.setSupportIntent('pursuer', { mode: 'pursue-player' });
moving.setSupportIntent('follower', { mode: 'follow-player' });
moving.setSupportIntent('evader', { mode: 'evade-player' });
moving.setSupportIntent('rendezvous', { mode: 'rendezvous-player' });
moving.setSupportIntent('op:guard:0', { mode: 'defend-target', operationId: 'op' });
const range = (id, target = sea) => {
  const m = moving.live.get(id).m; return Math.hypot(m.x - target.x, m.z - target.z);
};
const before = Object.fromEntries(['pursuer', 'follower', 'evader', 'rendezvous']
  .map(id => [id, range(id)]));
const guardBefore = range('op:guard:0', moving.live.get('op:target:0').m);
for (let i = 0; i < 100; i++) moving.update(i * .05, .05, sea.x, sea.z, 0);
assert(range('pursuer') < before.pursuer, 'pursue-player closes physically');
assert(range('follower') < before.follower, 'follow-player closes physically even for an unarmed coaster');
assert(range('evader') > before.evader, 'evade-player makes actual sea room');
assert(range('rendezvous') < before.rendezvous, 'rendezvous-player closes physically');
assert(range('op:guard:0', moving.live.get('op:target:0').m) < guardBefore,
  'defend-target physically approaches its mission charge when the player is distant');
const committed = { id: 'committed-support', type: 'navy', profile: 'navy-patrol',
  x: sea.x + 20000, z: sea.z, yaw: -Math.PI / 2 };
moving.spawn(committed); moving.setSupportIntent(committed.id, { mode: 'rendezvous-player' });
moving.update(6, .05, sea.x, sea.z, 0);
assert(moving.live.has(committed.id), 'an acknowledged responder cannot despawn across a streaming boundary');
const capturedId = 'mission:captured:0';
moving.spawn({ id: capturedId, type: 'trader', profile: 'supply-trader', x: sea.x, z: sea.z, yaw: 0 });
moving.take(capturedId);
const rows = moving.trafficState(), reloadedLayer = new MerchantLayer(scene);
reloadedLayer.restoreTraffic(rows);
assert(reloadedLayer.looted.has(capturedId));
assert.equal(reloadedLayer.spawn({ id: capturedId, type: 'trader', x: sea.x, z: sea.z }), null,
  'captured mission identity cannot respawn after reload');
reloadedLayer.restoreTraffic([{ id: 'forged-donor', type: 'navy', profile: 'navy-storeship',
  x: sea.x, z: sea.z, yaw: 0, condition: { hull: 9, rig: -3 },
  stocks: { food: Infinity, water: 999, repair: -4 }, missionForce: true, namedFlagship: true }]);
const restoredDonor = reloadedLayer.persisted.get('forged-donor').m;
assert.deepEqual(restoredDonor.condition, { hull: 1, rig: 0 });
assert.deepEqual(restoredDonor.stocks, { food: 0, water: 32, repair: 0 },
  'restored finite stores cannot exceed the actual donor profile');
assert(restoredDonor.missionForce && restoredDonor.namedFlagship, 'career identity flags survive validation');
const seamTarget = { x: WORLD_W / 2 - 5, z: 0 };
const seamHunter = { id: 'seam-hunter', type: 'navy', profile: 'navy-patrol',
  x: wrapX(seamTarget.x + 60), z: 0, yaw: -Math.PI / 2, speed: 4 };
const seamBefore = Math.abs(dxWrap(seamHunter.x, seamTarget.x));
for (let i = 0; i < 100; i++) stepMerchant(seamHunter, seamTarget.x, seamTarget.z, .05, 1, false, 'hunt');
assert(Math.abs(dxWrap(seamHunter.x, seamTarget.x)) < seamBefore, 'support pursues across the world seam by the short course');
for (const file of ['traffic-profile.js']) {
  assert(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8').split('\n').length <= 300);
}
console.log('Traffic profiles: deterministic varied hulls, visible combat dimensions, real condition, finite donors and persistent small prey pass.');
