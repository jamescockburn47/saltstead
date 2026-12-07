import assert from 'node:assert/strict';
import { CaptainRuntime } from '../src/captain-runtime.js';
import { acceptCareer, createCareer } from '../src/career.js';
import { acceptSave, snapshotSave } from '../src/save.js';
import { recoverySnapshot } from '../src/voyage-checkpoint.js';

const ship = { x: 120, z: -80, yaw: .4, trim: .7 };
const traffic = (condition, stocks) => ({ id: 'donor-7', type: 'trader', profile: 'supply-trader',
  role: 'traffic', x: 800, z: -300, yaw: 1.2, speed: 3.2, purse: 60,
  routed: false, looted: false, missionForce: false, namedFlagship: false, condition, stocks });
const game = state => ({ crew: 12, hullId: 'brig', hullDef: { berths: 12 },
  hull: { rig: .8, hull: .9 }, ship: { speed: 2 }, gold: 400, fishCatch: 0,
  captaincyState: state });

function workedCaptain() {
  const g = game(), runtime = new CaptainRuntime(g);
  runtime.restock('next-leg', { seconds: 600 });
  runtime.receiveSupplies({ food: 3, water: 4, repair: 1 }, 'signal:donor-7');
  runtime.recordCatch({ id: 'catch:31', name: 'Banks cod', value: 18, portions: 3 });
  runtime.allocateCatch('catch:31', 'food');
  runtime.claimLoot({ id: 'salvage:wreck-4', available: { food: 4, water: 2, repair: 2 },
    take: { food: 2, water: 1, repair: 1 } });
  runtime.spendSeaStores({ food: 1, water: 1, repair: 0 }, 'op:stores-test');
  runtime.takeWounds(2);
  runtime.state.crew.tired = 1.5;
  const log = runtime.research.observe({ type: 'wreck-log', source: 'mary-celeste',
    detail: 'night-apparition', eventId: 'salvage:mary:1' });
  const cape = runtime.research.observe({ type: 'world-observation', site: 'flying-dutchman',
    condition: 'foul-night', lat: -34.35, lon: 18.47, eventId: 'survey:cape:1' });
  runtime.research.select('dutchman-approach', [log.evidence.id, cape.evidence.id]);
  runtime.research.resolve('dutchman-approach');
  runtime.update(12.4, { activeSea: true });
  return runtime.snapshot();
}

const departureCaptain = new CaptainRuntime(game()).snapshot();
const departureCareer = createCareer('pirate', 'port-royal');
const checkpoint = snapshotSave(ship, 10, {
  hull: 'brig', faction: 'pirate', crew: 12, captaincy: departureCaptain,
  career: departureCareer, signals: { version: 1, active: null, claims: {}, offered: {} },
  v2: { traffic: [traffic({ hull: .9, rig: .8 }, { food: 8, water: 9, repair: 2 })] },
});

const career = acceptCareer({ ...departureCareer,
  misconduct: [{ id: 'inc:1', kind: 'protectedDamage', points: 3 }, { id: 'inc:2', kind: 'protectedDamage', points: 3 }],
  commission: 'suspended', standing: 20, operation: {
  id: 'op:prize:1', missionId: 'pirate-first-prize', status: 'active',
  origin: { x: 120, z: -80, portId: 'port-royal' },
  destination: { portId: 'havana', name: 'Havana', lat: 23.1, lon: -82.4 },
  spawns: [{ id: 'coaster:1', type: 'trader', profile: 'coaster', role: 'target',
    x: 800, z: -300, yaw: 1.2 }], resolved: [], proofs: [{ type: 'sighted', subject: 'coaster:1' }], eventN: 3,
} });
career.operation.destination = { portId: 'havana', name: 'Havana', lat: 23.15, lon: -82.36 };
const captaincy = workedCaptain();
const signals = { version: 1,
  active: { kind: 'provisions', method: 'flags', recipientId: 'donor-7', targetId: null,
    phase: 'transferring', elapsed: 8, transferElapsed: 4, lastSeen: { x: 124, z: -82 } },
  claims: { 'donor-7': { food: 8, water: 4, repair: 1 } },
  offered: { 'donor-7': { food: 3, water: 4, repair: 1 } } };
const prize = { id: 'coaster:1', targetId: 'coaster:1', targetRole: 'coaster',
  targetClass: 'sloop', targetFaction: 'merchant', capturedAtSea: true, afloat: true,
  offshoreDistance: 4500, namedFlagship: false };
const pendingPrize = { id: 'coaster:2', targetId: 'coaster:2', targetRole: 'coaster',
  targetClass: 'sloop', targetFaction: 'merchant', capturedAtSea: true, afloat: true,
  offshoreDistance: 3200, namedFlagship: false };
const saved = snapshotSave(ship, 22, {
  hull: 'brig', faction: 'pirate', crew: 12, crewExperience: 0.45, gold: 400, captaincy, career, signals,
  v2: { prizes: [prize], pendingPrize, sequence: 7, damage: { 'coaster:1': .4 },
    observations: { run: { id: 'run-2', seconds: 18, distance: 70, heading: .5 }, sequence: 2 },
    traffic: [traffic({ hull: .7, rig: .6 }, { food: 4, water: 5, repair: 1 })] },
  checkpoint, checkpointName: 'Port Royal departure',
});
const accepted = acceptSave(saved);

assert.equal(accepted.edition, 2);
assert.equal(accepted.crewExperience, 0.45, 'crewExperience round-trips');
assert.deepEqual(accepted.career.misconduct, career.misconduct, 'career misconduct round-trips');
assert.ok(captaincy.crew.wounded > 1 && captaincy.crew.tired > 0, 'wounded and tired crew populated');
assert.equal(accepted.captaincy.crew.wounded, captaincy.crew.wounded, 'wounded crew count round-trips');
assert.equal(accepted.captaincy.crew.tired, captaincy.crew.tired, 'tired crew count round-trips');
assert.deepEqual(accepted.captaincy.purchases, captaincy.purchases, 'purchase ledger round-trips');
assert.deepEqual(accepted.captaincy.seaSpends, captaincy.seaSpends, 'sea-spend ledger round-trips');
assert.deepEqual(accepted.v2.pendingPrize, pendingPrize, 'pendingPrize round-trips');
assert.deepEqual(accepted.captaincy.receipts, captaincy.receipts, 'finite transfer receipts round-trip');
assert.deepEqual(accepted.captaincy.provenance, captaincy.provenance, 'sea-store provenance round-trips');
assert.deepEqual(accepted.captaincy.research, captaincy.research, 'selected evidence and findings round-trip');
assert.equal(accepted.captaincy.clock.stepRemainder, .4, 'active clock remainder round-trips');
assert.deepEqual(accepted.career.operation, career.operation, 'validated operation identity and world fixture round-trip');
assert.deepEqual(accepted.signals, signals, 'active physical transfer and finite donor stock round-trip');
assert.deepEqual(accepted.v2.traffic, saved.v2.traffic,
  'actual merchant traffic rows retain condition and finite donor stock');
assert.deepEqual(accepted.v2.prizes, [prize], 'pending prize-delivery proof round-trips');
assert.deepEqual(accepted.v2.damage, { 'coaster:1': .4 }, 'player contribution ledger round-trips');

const recovered = recoverySnapshot(accepted);
assert.deepEqual(recovered.captaincy, departureCaptain, 'checkpoint rolls stores, receipts and evidence back together');
assert.deepEqual(recovered.career, departureCareer, 'checkpoint rolls operation progress and misconduct back with the voyage');
assert.equal(recovered.crewExperience, 0, 'checkpoint rolls crewExperience back');
assert.equal(recovered.v2.pendingPrize, null, 'checkpoint clears pendingPrize');
assert.equal(recovered.captaincy.crew.wounded, 0, 'checkpoint rolls wounds back');
assert.equal(recovered.signals.active, null, 'post-departure transfer is not retained after rollback');
assert.deepEqual(recovered.v2.traffic, checkpoint.v2.traffic, 'checkpoint restores the physical traffic ledger');
assert.equal(recovered.checkpoint.checkpoint, null, 'checkpoint recursion remains impossible');

const malformed = acceptSave({ ...saved,
  captaincy: { stores: { food: Infinity, water: -5, repair: 999 },
    receipts: { '__proto__': { food: 999 } }, provenance: { sea: { food: 999 } },
    research: { evidence: [{ id: '__proto__', type: 'world-observation' }], findings: ['fake'] } },
  career: { ...career, operation: { missionId: 'pirate-first-prize', status: 'active', origin: null } },
});
assert.deepEqual(malformed.captaincy.stores, { food: 0, water: 0, repair: 24 });
assert.deepEqual(malformed.captaincy.receipts, {});
assert.deepEqual(malformed.captaincy.provenance.sea, { food: 0, water: 0, repair: 0 },
  'claimed provenance cannot exceed accepted physical stores');
assert.equal(malformed.career.operation, null, 'operation without a world origin is rejected');
assert.deepEqual(malformed.captaincy.research, { evidence: [], selected: {}, findings: [] });
const cycle = { prizes: null, sequence: 3n, damage: { forged: 4n },
  pendingPrize: { id: 'forged' }, observations: { run: null, sequence: Infinity } };
cycle.self = cycle;
let hostile;
assert.doesNotThrow(() => { hostile = acceptSave({ ...saved, v2: cycle,
  signals: { active: null, claims: { donor: { food: 2n } } } }); },
'structured-clone values unsupported by JSON never prevent title load');
assert.deepEqual(hostile.v2, { prizes: [], sequence: 0, damage: {}, pendingPrize: null,
  observations: { run: null, sequence: 0 }, traffic: [] }, 'malformed V2 collections fall back safely');
assert.deepEqual(hostile.signals.claims.donor, { food: 0, water: 0, repair: 0 },
  'non-numeric donor claims cannot mint supplies');
assert.equal(acceptSave({ ...saved, version: 999 }), null, 'forward save remains refused');
assert.equal(acceptSave({ ...saved, checkpoint: { ...checkpoint, version: 999 } }).checkpoint, null,
  'invalid checkpoint cannot poison the active voyage');

console.log('V2 saves verified: captain ledgers, finite transfers, provenance, research and operation context round-trip and roll back atomically.');
