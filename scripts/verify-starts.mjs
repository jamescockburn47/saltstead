import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { START_PORTS, startingAnchorage, safeDeparture, acceptStartingPort } from '../src/starts.js';
import { latLonToWorld } from '../src/earth.js';
import { nearestHaven } from '../src/port.js';
import { seaLeg } from '../src/sea-clearance.js';
import { snapshotSave, acceptSave } from '../src/save.js';
import { resumeSnapshot } from '../src/voyage-checkpoint.js';

assert.ok(START_PORTS.length >= 10);
assert.equal(new Set(START_PORTS.map(p => p.id)).size, START_PORTS.length);
for (const choice of START_PORTS) {
  for (const faction of ['pirate', 'navy']) {
    const s = startingAnchorage(choice.id, faction), p = latLonToWorld(s.lat, s.lon);
    assert.ok(safeDeparture(p.x, p.z), `${choice.id} safe water, no legend ambush`);
    assert.equal(nearestHaven(s.lat, s.lon).haven.id, choice.id, 'named port is the actual nearest port');
    assert.ok(nearestHaven(s.lat, s.lon).dist <= 800);
    assert.ok(seaLeg(p.x, p.z, p.x + Math.sin(s.yaw) * 100, p.z + Math.cos(s.yaw) * 100, 32));
    assert.deepEqual(startingAnchorage(choice.id, faction), s, 'repeatable spawn');
    const checkpoint = snapshotSave({ ...p, yaw: s.yaw, trim: .5 }, 123,
      { startingPort: choice.id, faction, gold: 0 });
    const save = snapshotSave({ ...p, x: p.x + 150, yaw: 1, trim: .2 }, 900,
      { startingPort: choice.id, faction, gold: 400, checkpoint, checkpointName: `${s.name} departure` });
    const loaded = acceptSave(save);
    assert.equal(loaded.startingPort, choice.id);
    assert.equal(loaded.ship.x, p.x + 150, 'continuation keeps current position');
    const recovered = resumeSnapshot({ ...loaded, checkpointReturn: true });
    assert.equal(recovered.startingPort, choice.id);
    assert.equal(recovered.ship.x, p.x); assert.equal(recovered.gold, 0);
    assert.equal(recovered.checkpointName, `${s.name} departure`);
  }
}
assert.equal(startingAnchorage(null, 'navy').id, 'spithead');
assert.equal(startingAnchorage(null, 'pirate').id, 'port-royal');
assert.equal(acceptStartingPort('invented harbour'), null);
assert.throws(() => startingAnchorage('invented harbour'), /listed departure/);
const inland = latLonToWorld(30, 110);
assert.equal(safeDeparture(inland.x, inland.z), false, 'land cannot masquerade as a start');
const old = acceptSave({ version: 1, ship: { x: 0, z: 0, yaw: 0, trim: .5 } });
assert.equal(old.startingPort, null, 'old saves remain compatible');
for (const file of ['src/starts.js', 'src/start-ui.js']) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(s => s.trim() && !s.trim().startsWith('//'));
  assert.ok(lines.length <= 300, `${file} line cap`);
}
console.log(`PASS: ${START_PORTS.length} safe departures, both flags, continuation and checkpoint recovery`);
