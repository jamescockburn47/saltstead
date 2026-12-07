import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from 'three';

// Ignore Vite CSS side-effect imports when running VoyageV2 under Node.
register('data:text/javascript,' + encodeURIComponent(
  'export async function load(url, ctx, next) { if (url.endsWith(".css")) return { format: "module", shortCircuit: true, source: "" }; return next(url, ctx); }'
));

// Minimal DOM shim for headless VoyageV2 behavioral verification.
const makeEl = () => ({
  id: '', className: '', textContent: '', innerHTML: '', hidden: false, disabled: false, style: {},
  children: [], dataset: {}, classList: { add() {}, remove() {}, toggle() {} },
  append(...a) { this.children.push(...a); }, replaceChildren(...a) { this.children = a; },
  before() {}, after() {}, remove() {}, addEventListener() {}, setAttribute() {}, getAttribute() { return ''; },
  focus() {}, querySelector: () => makeEl(), querySelectorAll: () => [],
});
globalThis.document ||= {
  visibilityState: 'visible',
  createElement: () => makeEl(),
  getElementById: () => makeEl(),
  body: makeEl(),
};
globalThis.addEventListener ||= () => {};

const { VoyageV2 } = await import('../src/v2-runtime.js');
const { MooringLines } = await import('../src/mooring-lines.js');
const { SLOOP, GALLEON } = await import('../src/shipphysics.js');
const { SERVICE_PLACES } = await import('../src/port-policy.js');
const { latLonToWorld } = await import('../src/earth.js');
const { portBerths } = await import('../src/harbour-water.js');

const place = id => SERVICE_PLACES.find(p => p.id === id);
function mockGame(faction = 'pirate', home = 'port-royal') {
  const h = place(home), w = latLonToWorld(h.lat, h.lon);
  const live = new Map();
  const g = {
    faction, startingPort: home, hullId: 'brig', hullDef: { berths: 12, below: true },
    spec: SLOOP, shipFrame: { scale: 1, deck: { y: 1 } }, shipGroup: new THREE.Group(),
    ship: { x: w.x, z: w.z, yaw: 0, speed: 0 }, hull: { hull: 1, rig: 1 },
    crew: 6, gold: 400, t: 100, dayStart: 0, gloom: 0, coastDist: 500, overLand: false,
    fac: { speedMult: 1 }, wind: { speed: 8 }, story: { chapters: {} },
    port: { haven: h, dist: 50 }, portui: { open: false, btnLeave: makeEl(), btnHire: makeEl() },
    adventure: { active: false }, fleet: { size: () => 0 }, assist: new Map(),
    maps: { worldOpen: false, setContext() {}, onCourse() { return true; }, toggleWorld() {} },
    merchants: {
      live, sunk: new Set(), looted: new Set(),
      sails: () => [...live.values()].map(e => e.m),
      restoreTraffic() {}, trafficState: () => [], setSupportIntent() {},
      spawn(spec) { live.set(spec.id, { m: spec, sinkT: null }); return spec.id; },
    },
    said: [], logged: [],
    say(msg) { this.said.push(msg); }, logEvent(msg) { this.logged.push(msg); },
    findAnchorage: (x, z) => ({ x, z, yaw: 0 }), refreshPort() {}, persist: async () => {},
  };
  g.v2 = new VoyageV2(g, null);
  return g;
}

// 1. Anchorage speed boundary parity with port.js::inAnchorage (PORT_SPEED = 1.5).
const g = mockGame('pirate', 'port-royal');
g.ship.speed = 1.49; assert.equal(g.v2.service('provisions', false), true);
g.ship.speed = 1.7; assert.equal(g.v2.service('provisions', false), false, 'v2.service honours port.js 1.5 m/s limit');
g.ship.speed = 0;

// 2. Neutral port truce blocks attack inside NEUTRAL_TRUCE_RADIUS (420 m).
const havana = place('havana'), hw = latLonToWorld(havana.lat, havana.lon);
g.port = { haven: havana, dist: 120 };
assert.equal(g.v2.canAttack({ x: hw.x + 100, z: hw.z }, 'fire', false), false, 'neutral truce blocks fire');
assert.equal(g.v2.service('fence', false), false, 'neutral port denies pirate fence');
assert.equal(g.v2.service('buy-cargo', false), true, 'neutral port allows cargo trade');

// 3. Dense fog visibility projection: distant contact stays audible but NOT visible (F13).
const far = { id: 'patrol-fog', type: 'navy', profile: 'navy-patrol', x: g.ship.x + 300, z: g.ship.z, yaw: 0, speed: 1 };
g.merchants.live.set(far.id, { m: far, sinkT: null });
g.gloom = 0.92;
g.v2.observeClock = 0;
g.v2.update(0.1);
const obs = g.v2.observable.find(c => c.id === far.id);
assert(obs, 'fog contact remains acoustically trackable within 2600 m');
assert.equal(obs.visible, false, 'dense fog (gloom=0.92) sets visible=false beyond optical range');
assert.equal(obs.audible, true);
g.gloom = 0; g.v2.observeClock = 0; g.v2.update(0.1);
assert.equal(g.v2.observable.find(c => c.id === far.id)?.visible, true, 'clear weather restores optical visibility');

// 4. Loot -> captured -> sellPrizes pipeline + navy misconduct check.
g.port = { haven: place('port-royal'), dist: 40 };
const targetM = { id: 'coaster-1', type: 'trader', profile: 'coaster', stocks: { food: 4, water: 4, repair: 1 } };
g.v2.loot(targetM);
assert.equal(g.v2.state.pendingPrize?.id, 'coaster-1');
g.v2.captured();
assert.equal(g.v2.state.prizes.length, 1);
assert.equal(g.v2.state.pendingPrize, null);
g.v2.sellPrizes();
assert.equal(g.v2.state.prizes.length, 0);

const ng = mockGame('navy', 'spithead');
ng.v2.conduct({ id: 'merc-1', type: 'trader' }, true);
assert.equal(ng.career.commission, 'revoked', 'sinking protected merchant revokes navy commission');

// 4b. Naval boarding capture order (F4 re-review catch): looting a mission raider in navy-local-patrol
// emits captive rescue BEFORE defeated() so operation completes instead of failing prematurely.
{
  const pat = mockGame('navy', 'spithead');
  pat.career.completed = ['navy-first-passage'];
  pat.careerOps.career = pat.career;
  pat.merchants.swimmers = [];
  const accepted = pat.careerOps.accept('spithead');
  assert.equal(accepted.error, null);
  const q = accepted.operation.spawns.find(s => s.role === 'hostile');
  pat.merchants.looted.add(q.id);
  pat.v2.loot({ ...q, crew: 3, stocks: { food: 2, water: 2, repair: 1 } });
  assert.equal(pat.career.operation.status, 'completed', 'boarding mission raider completes navy-local-patrol instead of failing before captive release');
  assert.ok(pat.career.completed.includes('navy-local-patrol'));
}

// 5. MooringLines geometry uses shipframe/hullDimensions cleanly for both quay and roadstead berths (F16, F18).
const scene = new THREE.Scene(), lines = new MooringLines(scene);
for (const [id, spec] of [['batavia', SLOOP], ['lisbon', GALLEON]]) {
  const p = place(id), berth = portBerths(p, spec)[0];
  const shipGroup = new THREE.Group();
  shipGroup.position.set(berth.berth.x, 0, berth.berth.z);
  shipGroup.rotation.y = berth.berth.yaw;
  shipGroup.updateMatrixWorld(true);
  lines.update({
    spec, mode: 'walk', ship: { ...berth.berth }, shipGroup,
    harbourPilot: { moored: true, berth, destination: { place: p } },
  });
  assert.equal(lines.group.visible, true);
  assert.equal(lines.buoy.visible, berth.kind === 'roadstead');
  const pos = lines.lines[0].geometry.attributes.position.array;
  assert(pos.every(Number.isFinite), `${id}: finite mooring warp coordinates`);
}
console.log('verify-v2-runtime: OK — VoyageV2 anchorage/truce/fog/loot/misconduct and MooringLines geometry verified.');
