import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SERVICE_PLACES, PORT_CATEGORIES, assertPortPolicy, policyFor, portAccess, serviceAllowed,
  nearestAdmittedPort, truceAt, protectsHarbourAction, NEUTRAL_TRUCE_RADIUS } from '../src/port-policy.js';
import { createCareer } from '../src/career.js';
import { mapPortFocus } from '../src/mapui.js';

assert.equal(SERVICE_PLACES.length, 33); assert.ok(assertPortPolicy());
assert.equal(new Set(Object.values(PORT_CATEGORIES).flat()).size, 33);
for (const place of SERVICE_PLACES) assert.ok(policyFor(place.id));
const pirate = createCareer('pirate', 'nassau'), navy = createCareer('navy', 'spithead');
for (const id of PORT_CATEGORIES.pirate) { assert.ok(portAccess(id, 'pirate', pirate).admitted); assert.ok(!portAccess(id, 'navy', navy).admitted); }
for (const id of PORT_CATEGORIES.naval) { assert.ok(!portAccess(id, 'pirate', pirate).admitted); assert.ok(portAccess(id, 'navy', navy).admitted); }
for (const id of PORT_CATEGORIES.neutral) for (const [faction, career] of [['pirate', pirate], ['navy', navy]]) {
  const access = portAccess(id, faction, career); assert.ok(access.admitted && access.truce); assert.match(access.reason, /Both flags admitted.*Truce.*offshore/);
}
assert.ok(serviceAllowed('nassau', 'pirate', pirate, 'fence').allowed);
assert.ok(!serviceAllowed('spithead', 'pirate', pirate, 'repair').allowed);
assert.ok(serviceAllowed('spithead', 'navy', navy, 'naval-aid').allowed);
assert.ok(!serviceAllowed('havana', 'pirate', pirate, 'fence').allowed);
assert.ok(truceAt('havana', NEUTRAL_TRUCE_RADIUS)); assert.ok(!truceAt('havana', NEUTRAL_TRUCE_RADIUS + .01));
assert.ok(!truceAt('nassau', 0));
for (const [a, b] of [[10, 800], [800, 10]]) assert.ok(protectsHarbourAction('havana', a, b, 'fire').violation);
assert.ok(protectsHarbourAction('havana', 800, 800, 'fire').allowed);
assert.ok(protectsHarbourAction('havana', 10, 10, 'sail').allowed);
const recovery = nearestAdmittedPort(50.5, -1, 'pirate', pirate, 'repair');
assert.notEqual(recovery.place.id, 'spithead'); assert.ok(recovery.access.admitted);
assert.ok(portAccess('spithead', 'navy', navy).home);
assert.ok(protectsHarbourAction('havana', 20, 900, 'board').violation);
assert.deepEqual(mapPortFocus('spithead', 2), { lat: 50.5, lon: -1, zoom: 4 });
assert.equal(mapPortFocus('not-a-port'), null);
for (const file of ['src/port-policy.js']) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(s => s.trim() && !s.trim().startsWith('//'));
  assert.ok(lines.length <= 300, `${file} line cap`);
}
console.log('PASS: all 33 ports, service admission, recovery and neutral truce share one policy');
