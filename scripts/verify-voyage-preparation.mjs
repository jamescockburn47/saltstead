import assert from 'node:assert/strict';
import { CaptainRuntime } from '../src/captain-runtime.js';
import { departureQuote, enduranceMinutes } from '../src/victualling-ui.js';
import { interceptMark, QuarryPilot } from '../src/quarry-pilot.js';
import { deckCameraDistance, frameNewHull } from '../src/ship-camera.js';
import { SLOOP, BRIG } from '../src/shipphysics.js';

const game = { crew: 1, hullId: 'cutter', hullDef: { berths: 4 }, gold: 180, portui: { open: true } };
const captain = new CaptainRuntime(game);
captain.state.stores.food = 10.5; captain.state.stores.water = 13.125;
assert.equal(enduranceMinutes(captain.report()), 26);
game.crew = 3;
assert.equal(enduranceMinutes(captain.report()), 13);
const quote = departureQuote(captain);
assert(quote.canBuy && quote.total < 25, 'fresh recruitment leaves an affordable food/water top-up');
assert.equal(quote.request.repair, 0, 'departure quote cannot silently add costly timber');
captain.restock(quote.request);
assert.equal(game.gold, 180 - quote.total);
assert.equal(enduranceMinutes(captain.report()), 20);

game.fleet={size:()=>1};game.crew=1;
assert.equal(captain.forecast({seconds:60}).assumptions.mouths,5);
assert.equal(captain.mouths(),5,'captain, retained helmsman and all three prize hands are provisioned');
assert.equal(captain.report().endurance.foodSeconds, captain.state.stores.food/(5/300));

const ship = { x: 0, z: 0, speed: 5 }, target = { id: 'quarry', x: 0, z: 500, yaw: 0, speed: 4, lineClear: true, visible: true };
assert(interceptMark(ship, target).z > target.z, 'predict ahead of a moving quarry, never its obsolete position');
const courses = [], g = { ship, mode: 'walk', merchants: { live: new Map([[target.id, { m: target, sinkT: null }]]) },
  v2: { observable: [target] }, adventure: { active: false }, say() {}, maps: { onCourse(lat, lon) { courses.push([lat, lon]); g.course = {}; return true; } } };
const pilot = new QuarryPilot(g);
assert(pilot.start(target)); target.z += 100; pilot.update(8);
assert.equal(courses.length, 2); assert.notDeepEqual(courses[0], courses[1], 'sighting moves the plotted intercept');
g.maps.onCourse = () => false; pilot.update(8);
assert.equal(pilot.id, null, 'unsafe replanning ends tracking with no direct-line fallback');
g.maps.onCourse = () => { g.course = {}; return true; }; pilot.start(target); g.helmStopped = true; g.course = null;
pilot.update(8); assert.equal(pilot.id, null, 'a stopped safety handback cannot silently resume');
g.helmStopped = false; pilot.start(target); g.v2.observable = []; pilot.update(8);
assert.equal(pilot.id, null, 'tracking cannot follow an unseen target');
const cam = {}; frameNewHull(cam, BRIG, 0);
assert(cam.dist >= BRIG.length && cam.dist > deckCameraDistance(SLOOP));
console.log('Voyage preparation: recruit/endurance/affordable purchase; moving safe intercept, stop/lost sight; hull camera distance bounds passed (rendering assessed separately).');
