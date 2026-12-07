import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCareer, acceptCareer, recordCareerEvent, careerHullAccess, careerStatus } from '../src/career.js';
import { missionsFor } from '../src/career-missions.js';
import { portAccess } from '../src/port-policy.js';
const apply = (career, event) => recordCareerEvent(career, event).career;

let pirate = createCareer('pirate', 'nassau');
pirate = apply(pirate, { eventId: 'visit-1', type: 'port-visit', portId: 'nassau', seconds: 9999 });
assert.equal(pirate.completed.length, 0);
pirate = apply(pirate, { eventId: 'wrong-1', type: 'prize-delivered', portId: 'havana', capturedAtSea: true, afloat: true, targetRole: 'coaster' });
assert.equal(pirate.completed.length, 0);
for (const event of [
  { eventId: 'p1', type: 'prize-delivered', portId: 'nassau', capturedAtSea: true, afloat: true, targetRole: 'coaster' },
  { eventId: 'p2', type: 'stores-delivered', portId: 'nassau', amount: 4, acquiredAtSea: true, source: 'capture' },
  { eventId: 'p3', type: 'prize-delivered', portId: 'nassau', capturedAtSea: true, afloat: true, targetRole: 'indiaman', targetClass: 'brig', offshoreDistance: 1200 },
  { eventId: 'p4', type: 'route-completed', portId: 'nassau', pursued: true, hostileContact: true,
    deliveredCargo: 12, acquiredAtSea: true, cargoSourceId: 'stores-ship', sailedDistance: 1200 },
  { eventId: 'p5', type: 'prize-delivered', portId: 'nassau', namedFlagship: true, targetFaction: 'navy', capturedAtSea: true, afloat: true },
]) pirate = apply(pirate, event);
assert.equal(pirate.completed.length, 5); assert.ok(careerStatus(pirate).campaignComplete);
assert.ok(careerHullAccess(pirate, 'galleon').allowed); assert.equal('story' in pirate, false);

let navy = createCareer('navy', 'spithead');
const navyEvents = [
  { eventId: 'n1', type: 'escort-arrived', protectedCount: 1, hostileContact: true, losses: 0, playerPresent: true },
  { eventId: 'n2a', type: 'hostile-defeated', targetFaction: 'pirate', lawful: true, contribution: .4 },
  { eventId: 'n2b', type: 'crew-rescued', count: 2, fromDanger: true, operationSource: true },
  { eventId: 'n3a', type: 'research-resolved', resolutionId: 'current-set', observedAtSea: true },
  { eventId: 'n3b', type: 'route-completed', commissioned: true, destinationReached: true, sailedDistance: 2600 },
  { eventId: 'n3c', type: 'support-transfer', responderId: 'victualler-7', amount: 8, goodsMoved: true, completed: true },
  { eventId: 'n4a', type: 'escort-arrived', protectedCount: 2, hostileContact: true, losses: 0 },
  { eventId: 'n4b', type: 'hostile-defeated', missionForce: true, lawful: true, contribution: .5 },
  { eventId: 'n5a', type: 'squadron-defeated', namedFlagship: true, targetFaction: 'pirate', hostilesDefeated: 3, playerContribution: .4 },
  { eventId: 'n5b', type: 'rescue-arrived', rescuedCrews: 1, protectedCount: 1, losses: 0,
    operationSource: true },
];
for (const event of navyEvents) navy = apply(navy, event);
assert.equal(navy.completed.length, 5); assert.ok(careerHullAccess(navy, 'galleon').allowed);
const duplicate = JSON.stringify(navy); navy = apply(navy, navyEvents.at(-1)); assert.equal(JSON.stringify(navy), duplicate);

let conduct = createCareer('navy', 'spithead');
conduct = apply(conduct, { eventId: 'defence', type: 'misconduct', incidentId: 'defence', kind: 'protectedSinking', defensive: true });
assert.equal(conduct.misconduct.length, 0);
conduct = apply(conduct, { eventId: 'stray', type: 'misconduct', incidentId: 'shot-1', kind: 'strayShot' });
assert.equal(conduct.commission, 'active');
conduct = apply(conduct, { eventId: 'seize', type: 'misconduct', incidentId: 'ship-2', kind: 'coerciveSeizure' });
assert.equal(conduct.commission, 'suspended'); assert.ok(portAccess('spithead', 'navy', conduct).admitted);
assert.ok(!portAccess('spithead', 'navy', conduct).services.includes('naval-aid'));
conduct = apply(conduct, { eventId: 'sink', type: 'misconduct', incidentId: 'ship-3', kind: 'protectedSinking' });
assert.equal(conduct.commission, 'revoked'); assert.ok(!portAccess('spithead', 'navy', conduct).admitted);
assert.equal(acceptCareer(JSON.parse(JSON.stringify(conduct)), 'navy').commission, 'revoked');
assert.equal(new Set(missionsFor('navy').map(m => m.id)).size, 5);
for (const file of ['src/career.js', 'src/career-missions.js']) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(s => s.trim() && !s.trim().startsWith('//'));
  assert.ok(lines.length <= 300, `${file} line cap`);
}
console.log('PASS: two five-operation careers require committed outcomes and retain misconduct');
