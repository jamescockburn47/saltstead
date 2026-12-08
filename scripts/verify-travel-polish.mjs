import assert from 'node:assert/strict';
import {
  effectiveEncounterDist, watchMultiplier, nextWatchLevel,
  paceReadout, helmAnnouncement, formatEta,
} from '../src/voyage-pace.js';
import { regionAt, nearestCurrentName, routeEtaSeconds } from '../src/ocean-regions.js';

// 1. Smart encounter slowdown: neutral passing broad abeam doesn't slam Keep Way; hostile or ahead always brakes.
const ship = { x: 0, z: 0, yaw: 0 }; // heading +z
const abeamNeutral = { x: 900, z: 0, type: 'trader' };
const aheadNeutral = { x: 0, z: 900, type: 'trader' };
const abeamHostile = { x: 900, z: 0, type: 'navy' };
const closeNeutral = { x: 320, z: 0, type: 'trader' };

assert.equal(effectiveEncounterDist(ship, [abeamNeutral], 'navy', true), Infinity, 'Keep Way ignores broad abeam neutral at 900 m');
assert.equal(effectiveEncounterDist(ship, [aheadNeutral], 'navy', true), 900, 'Steering toward a ship still slackens gait');
assert.equal(effectiveEncounterDist(ship, [abeamHostile], 'navy', true), 900, 'Hostile always slackens gait even with Keep Way');
assert.equal(effectiveEncounterDist(ship, [closeNeutral], 'navy', true), 320, 'Close hull (<420 m) always slackens gait');

// 2. Stand Watch accelerates calm open-sea helmsman voyages and drops safely on storms/contacts/manual.
const calmCtx = { course: { x: 5000, z: 0 }, crew: 2, gait: 5, weatherState: 'clear', contactDist: 3000 };
assert.equal(watchMultiplier(2, calmCtx), 2);
assert.equal(watchMultiplier(4, calmCtx), 4);
assert.equal(watchMultiplier(4, { ...calmCtx, weatherState: 'storm' }), 1, 'Storm drops Stand Watch to 1x');
assert.equal(watchMultiplier(4, { ...calmCtx, contactDist: 600 }), 1, 'Close contact drops Stand Watch to 1x');
assert.equal(watchMultiplier(4, { ...calmCtx, course: null }), 1, 'Manual helm without course stays 1x');
assert.equal(nextWatchLevel(1), 2);
assert.equal(nextWatchLevel(2), 4);
assert.equal(nextWatchLevel(4), 1);

// 3. Pace readout & ETA formatting.
assert.equal(formatEta(45), '45s');
assert.equal(formatEta(185), '3m');
assert.equal(formatEta(3900), '1h 5m');
const blue = paceReadout({ gait: 8, watchScale: 2, etaSeconds: 180, regionName: 'Caribbean Sea' });
assert(blue.visible && blue.label.includes('CARIBBEAN SEA') && blue.label.includes('WATCH ×2') && blue.label.includes('ETA 3m'));
assert(blue.fovBoost > 2, 'Blue water watch yields subtle FOV boost');

// 4. Helmsman deck calls fire on state transitions only (no spam).
const c1 = helmAnnouncement(null, { active: true, tacking: true, tackSign: 1, set: null });
assert(c1.text && c1.text.includes('starboard'), 'Initial upwind tack announced');
const c2 = helmAnnouncement(c1.state, { active: true, tacking: true, tackSign: 1, set: null });
assert.equal(c2.text, null, 'Steady tack does not spam');
const c3 = helmAnnouncement(c2.state, { active: true, tacking: true, tackSign: -1, set: null });
assert(c3.text && c3.text.includes('port'), 'Tack switch announced');
const c4 = helmAnnouncement(c3.state, { active: true, tacking: true, tackSign: -1, set: { vx: 1.4, vz: 0.2 }, currentName: 'Gulf Stream' });
assert(c4.text && c4.text.includes('Gulf Stream'), 'Strong current set announced');

// 5. Regional ocean palettes & route ETA.
const carib = regionAt(18, -75);
const natl = regionAt(46, -32);
const south = regionAt(-56, 10);
assert.equal(carib.id, 'caribbean');
assert.equal(natl.id, 'north-atlantic');
assert.equal(south.id, 'southern-ocean');
assert(carib.waterTint[1] > natl.waterTint[1], 'Caribbean green channel brighter than North Atlantic');
assert(carib.sargasso > south.sargasso, 'Caribbean carries sargasso; Southern Ocean does not');
assert.equal(nearestCurrentName(34, -74), 'Gulf Stream');

const eta = routeEtaSeconds({ x: 0, z: 0 }, [{ x: 1000, z: 0 }, { x: 1000, z: 2000 }], 0, 5, 4);
assert.equal(Math.round(eta.dist), 3000);
assert.equal(Math.round(eta.seconds), 150);

console.log('Travel polish: smart slowdown, Stand Watch, deck calls, ocean regions, and route ETA verified.');
