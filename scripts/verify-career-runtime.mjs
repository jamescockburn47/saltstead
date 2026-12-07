import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCareer, acceptCareer } from '../src/career.js';
import { CareerRuntime, beginCareerOperation, operationBerths, careerRuntimeHooks } from '../src/career-runtime.js';
import { HOME_CHOICES, startingAnchorage } from '../src/starts.js';
import { missionsFor } from '../src/career-missions.js';
import { latLonToWorld } from '../src/earth.js';
import { portAccess } from '../src/port-policy.js';
import { route as safeRoute } from '../src/lanes.js';
import { portBerths } from '../src/harbour-water.js';
import { SERVICE_PLACES } from '../src/port-policy.js';
import { SLOOP } from '../src/shipphysics.js';

const allWater = () => true;
assert.equal(operationBerths({ x: 0, z: 0 }, 8, allWater).length, 8);
assert.equal(new Set(operationBerths({ x: 0, z: 0 }, 8, allWater).map(p => `${p.x}:${p.z}`)).size, 8);
const begun = beginCareerOperation(createCareer('pirate', 'nassau'), 'nassau', { x: 0, z: 0 }, allWater);
assert.equal(begun.error, null); assert.equal(begun.operation.spawns.length, 1);
assert.deepEqual(begun.operation.spawns[0].condition, { hull: .85, rig: .35 },
  'first prize is an actual damaged coaster that can be caught and boarded');
assert.deepEqual(acceptCareer(JSON.parse(JSON.stringify(begun.career)), 'pirate')
  .operation.spawns[0].condition, { hull: .85, rig: .35 },
  'the first-prize condition survives save validation before the contact is streamed in');
assert.equal(beginCareerOperation(begun.career, 'nassau', { x: 0, z: 0 }, allWater).error, 'Finish the active operation first.');
assert.match(beginCareerOperation(createCareer('pirate', 'nassau'), 'spithead', { x: 0, z: 0 }, allWater).error, /Career orders/);

// Every advertised home can issue every operation in its faction from its real safe anchorage.
for (const home of HOME_CHOICES) {
  const start = startingAnchorage(home.id, home.faction), origin = latLonToWorld(start.lat, start.lon);
  const missions = missionsFor(home.faction);
  for (let i = 0; i < missions.length; i++) {
    const career = acceptCareer({ ...createCareer(home.faction, home.id), completed: missions.slice(0, i).map(m => m.id) }, home.faction);
    const operation = beginCareerOperation(career, home.id, origin);
    assert.equal(operation.error, null, `${home.id} must launch ${missions[i].id}: ${operation.error}`);
    assert.equal(operation.operation.missionId, missions[i].id);
    if (missions[i].id === 'navy-relief-cruise') {
      const d = latLonToWorld(operation.operation.destination.lat, operation.operation.destination.lon);
      assert.ok(safeRoute(origin.x, origin.z, d.x, d.z, 12),
        `${home.id} relief destination must have an actual coastline-safe route`);
    }
  }
}

const spawned = [], live = new Map();
const game = { faction: 'pirate', ship: { x: 0, z: 0 }, merchants: {
  live, spawn(spec) { spawned.push(spec); live.set(spec.id, { m: spec }); },
} };
const runtime = new CareerRuntime(game, createCareer('pirate', 'nassau'));
const accepted = runtime.accept('nassau'); assert.equal(accepted.error, null); assert.equal(spawned.length, 1);
const target = accepted.operation.spawns[0]; assert.equal(runtime.intentFor(target.id).mode, 'evade-player');
assert.equal(runtime.update().id, 'pirate-first-prize'); assert.equal(spawned.length, 1, 'update cannot duplicate a live mission ship');
live.get(target.id).m.x = 210; live.get(target.id).m.z = 330;
runtime.update(); live.delete(target.id); runtime.update();
assert.equal(spawned.length, 2, 'a streamed-out unresolved contact respawns');
assert.deepEqual([spawned[1].x, spawned[1].z], [210, 330], 'respawn uses the last observed pose');
live.delete(target.id); game.merchants.looted = new Set([target.id]); runtime.update();
assert.equal(spawned.length, 2, 'a looted contact never resurrects');
const outsider = runtime.event({ type: 'prize-delivered', targetId: 'ordinary-traffic', portId: 'nassau',
  capturedAtSea: true, afloat: true, targetRole: 'coaster' });
assert.ok(outsider.error); assert.equal(runtime.career.completed.length, 0);
const result = runtime.event({ type: 'prize-delivered', targetId: target.id, portId: 'nassau',
  capturedAtSea: true, afloat: true, targetRole: 'coaster' });
assert.equal(result.completed, 'pirate-first-prize'); assert.equal(result.operation.status, 'completed');
assert.equal(runtime.intentFor(target.id), null, 'completed operation exposes no stale intent');
assert.deepEqual(result.operation.proofs, [{ type: 'prize-delivered', subject: 'prize-home' }]);
const reloaded = acceptCareer(JSON.parse(JSON.stringify(runtime.career)), 'pirate');
assert.equal(reloaded.operation.origin.portId, 'nassau'); assert.equal(reloaded.operation.proofs[0].subject, 'prize-home');

const sea = { food: 3, water: 5, repair: 1 };
const storesGame = { faction: 'pirate', ship: { x: 0, z: 0 }, merchants: { live: new Map(),
  spawn(spec) { this.live.set(spec.id, { m: spec }); } }, captaincy: {
  report: () => ({ provenance: { sea: { ...sea } } }),
  spendSeaStores(wanted) { for (const key of Object.keys(sea)) sea[key] -= wanted[key]; return { ok: true, spent: wanted }; },
} };
const secondCareer = acceptCareer({ ...createCareer('pirate', 'nassau'), completed: ['pirate-first-prize'] }, 'pirate');
const storesRuntime = new CareerRuntime(storesGame, secondCareer), storesOp = storesRuntime.accept('nassau').operation;
storesRuntime.report({ type: 'stores-secured', targetId: storesOp.spawns[0].id, amount: 9 });
const storesResult = storesRuntime.arrive('nassau');
assert.equal(storesResult.completed, 'pirate-haven-stores');
assert.equal(Object.values(sea).reduce((a, b) => a + b, 0), 5, 'delivered proof physically debits sea provenance');

const abandonedGame = { faction: 'navy', ship: { x: 0, z: 0 }, merchants: { live: new Map(),
  spawn(spec) { this.live.set(spec.id, { m: spec, sinkT: null }); return spec.id; },
  setSupportIntent(id, intent) { this.live.get(id).m.supportIntent = intent; } } };
const abandoned = new CareerRuntime(abandonedGame, createCareer('navy', 'spithead'));
const abandonedOp = abandoned.accept('spithead').operation;
abandonedGame.merchants.setSupportIntent(abandonedOp.spawns[0].id, abandoned.intentFor(abandonedOp.spawns[0].id));
abandoned.abandon(); assert.equal(abandoned.intentFor(abandonedOp.spawns[0].id), null);
assert.equal(abandonedGame.merchants.live.get(abandonedOp.spawns[0].id).m.missionForce, false);

const navyCareerAt = completed => acceptCareer({ ...createCareer('navy', 'spithead'), completed }, 'navy');
function navyGame() {
  const live = new Map();
  return { faction: 'navy', ship: { x: 0, z: 0 }, assist: new Map(), merchants: { live,
    sunk: new Set(), spawn(spec) { live.set(spec.id, { m: spec, sinkT: null }); return spec.id; },
    setSupportIntent() {} }, signals: { view: () => null }, said: [], say(message) { this.said.push(message); } };
}

const aidGame = navyGame(), aid = new CareerRuntime(aidGame, navyCareerAt(['navy-first-passage']));
const aidOp = aid.accept('spithead').operation, quarry = aidOp.spawns.find(s => s.role === 'hostile');
const patrol = { id: 'patrol-commanded', type: 'navy' };
aidGame.merchants.live.set(patrol.id, { m: patrol, sinkT: null });
aidGame.assist.set(patrol.id, quarry.id);
aidGame.signals.view = () => ({ kind: 'assistance', recipientId: patrol.id, targetId: quarry.id });
aidOp.metrics.hostileContact = true;
const aided = aid.report({ type: 'hostile-defeated', targetId: quarry.id, targetFaction: 'pirate', lawful: true,
  contribution: 0, assistantId: patrol.id });
assert.deepEqual(aided.progress, ['lawful-quarry'],
  'present captain receives objective credit for the real patrol they commanded against mission quarry');
assert.equal(aided.operation.status, 'active');
assert.ok(aid.report({ type: 'crew-rescued', count: 2, fromDanger: true,
  rescuedFrom: [{ sourceId: 'ordinary-wreck', count: 2 }] }).error,
  'unrelated rescue cannot satisfy operation casualties');
const rescued = aid.report({ type: 'crew-rescued', count: 2, fromDanger: true,
  rescuedFrom: [{ sourceId: quarry.id, count: 2 }] });
assert.equal(rescued.completed, 'navy-local-patrol');

const unrelatedGame = navyGame(), unrelated = new CareerRuntime(unrelatedGame,
  navyCareerAt(['navy-first-passage']));
const unrelatedOp = unrelated.accept('spithead').operation;
const unrelatedQuarry = unrelatedOp.spawns.find(s => s.role === 'hostile');
unrelatedOp.metrics.hostileContact = true;
unrelatedGame.merchants.live.set('patrol-unordered', { m: { id: 'patrol-unordered', type: 'navy' }, sinkT: null });
const noFreeWin = unrelated.report({ type: 'hostile-defeated', targetId: unrelatedQuarry.id,
  targetFaction: 'pirate', lawful: true, contribution: 0, assistantId: 'patrol-unordered' });
assert.equal(noFreeWin.completed, null, 'an unordered ally kill cannot free-win the quarry objective');
assert.equal(noFreeWin.operation.status, 'failed', 'loss of the sole quarry explicitly fails the attempt');
assert.match(unrelatedGame.said.at(-1), /OPERATION FAILED.*fresh orders/i);
const savedFailure = acceptCareer(JSON.parse(JSON.stringify(unrelated.career)), 'navy');
assert.equal(savedFailure.operation.status, 'failed'); assert.equal(savedFailure.operation.failureReason,
  noFreeWin.operation.failureReason, 'failed attempt and its recovery reason survive save validation');
const retry = unrelated.accept('spithead'); assert.equal(retry.error, null);
assert.equal(retry.operation.attempt, 2, 'failed operation has an explicit same-mission recovery path');

const lostGame = navyGame(), lost = new CareerRuntime(lostGame, navyCareerAt(['navy-first-passage']));
const lostOp = lost.accept('spithead').operation, lostQuarry = lostOp.spawns.find(s => s.role === 'hostile');
lostGame.merchants.sunk.add(lostQuarry.id); lostGame.merchants.live.delete(lostQuarry.id); lost.update(.1);
assert.equal(lostOp.status, 'failed', 'a subject lost outside the outcome hook cannot leave an active dead-end');

const reliefGame = navyGame(), relief = new CareerRuntime(reliefGame,
  navyCareerAt(['navy-first-passage', 'navy-local-patrol']));
const reliefOp = relief.accept('spithead').operation;
assert.ok(reliefOp.destination && reliefOp.destination.portId !== 'spithead');
assert.equal(portAccess(reliefOp.destination.portId, 'navy', relief.career).admitted, true);
const chart = relief.actions('spithead').find(a => a.id === 'chart-destination');
assert.equal(chart.enabled, true); assert.match(chart.label, new RegExp(reliefOp.destination.name));
reliefOp.metrics.sailed = 2600;
assert.match(relief.arrive('spithead').error, /destination/i, 'harbour-ring circling cannot satisfy the relief route');
const destinationResult = relief.arrive(reliefOp.destination.portId);
assert.deepEqual(destinationResult.progress, ['offshore-leg']);
const restoredRelief = acceptCareer(JSON.parse(JSON.stringify(relief.career)), 'navy');
assert.deepEqual(restoredRelief.operation.destination, reliefOp.destination,
  'named relief destination survives the career save boundary');

const capstoneCareer = acceptCareer({ ...createCareer('pirate', 'nassau'), completed: [
  'pirate-first-prize', 'pirate-haven-stores', 'pirate-bluewater-prize', 'pirate-break-blockade',
] }, 'pirate');
const capstoneGame = { faction: 'pirate', ship: { x: 0, z: 0 }, merchants: { live: new Map(),
  sunk: new Set(), spawn(spec) { this.live.set(spec.id, { m: spec, sinkT: null }); return spec.id; },
  setSupportIntent() {} } };
const capstone = new CareerRuntime(capstoneGame, capstoneCareer), capstoneOp = capstone.accept('nassau').operation;
const flagship = capstoneOp.spawns.find(s => s.role === 'flagship');
const capturedFlagship = capstone.report({ type: 'hostile-defeated', targetId: flagship.id,
  targetFaction: 'navy', lawful: false, contribution: 1, namedFlagship: true });
assert.equal(capturedFlagship.operation.status, 'active',
  'capturing the required flagship keeps the operation open for prize delivery');
const capstoneDone = capstone.report({ type: 'prize-delivered', targetId: flagship.id, portId: 'nassau',
  namedFlagship: true, targetFaction: 'navy', capturedAtSea: true, afloat: true });
assert.equal(capstoneDone.completed, 'pirate-capstone');

// F4 regression checks: four career soft-lock paths must fail explicitly instead of stranding the player.
{
  // (1) pirate-haven-stores looted with full lockers (< 4 units secured) fails cleanly once target is looted.
  const g = { faction: 'pirate', ship: { x: 0, z: 0 }, merchants: { live: new Map(), sunk: new Set(), looted: new Set(),
    spawn(spec) { this.live.set(spec.id, { m: spec, sinkT: null }); return spec.id; }, setSupportIntent() {} },
    say() {}, logEvent() {} };
  const c = acceptCareer({ ...createCareer('pirate', 'nassau'), completed: ['pirate-first-prize'] }, 'pirate');
  const rt = new CareerRuntime(g, c), op = rt.accept('nassau').operation, tgt = op.spawns[0].id;
  g.merchants.looted.add(tgt);
  const res = rt.report({ type: 'stores-secured', targetId: tgt, amount: 0 });
  assert.equal(res.operation.status, 'failed', 'full-locker 0-store loot cannot soft-lock pirate-haven-stores');
}
{
  // (2) pirate-break-blockade target sunk fails explicitly.
  const g = { faction: 'pirate', ship: { x: 0, z: 0 }, merchants: { live: new Map(), sunk: new Set(), looted: new Set(),
    spawn(spec) { this.live.set(spec.id, { m: spec, sinkT: null }); return spec.id; }, setSupportIntent() {} },
    say() {}, logEvent() {} };
  const c = acceptCareer({ ...createCareer('pirate', 'nassau'), completed: ['pirate-first-prize', 'pirate-haven-stores', 'pirate-bluewater-prize'] }, 'pirate');
  const rt = new CareerRuntime(g, c), op = rt.accept('nassau').operation, tgt = op.spawns.find(s => s.role === 'target').id;
  g.merchants.sunk.add(tgt); g.merchants.live.delete(tgt); rt.update(.1);
  assert.equal(op.status, 'failed', 'sinking pirate-break-blockade target fails cleanly');
}
{
  // (3) pirate-first-prize captured then sold away from home (or capture window expired with stale pendingPrize) fails cleanly.
  const g = { faction: 'pirate', ship: { x: 0, z: 0 }, lastPrizeId: null,
    v2: { state: { prizes: [], pendingPrize: null } },
    merchants: { live: new Map(), sunk: new Set(), looted: new Set(),
      spawn(spec) { this.live.set(spec.id, { m: spec, sinkT: null }); return spec.id; }, setSupportIntent() {} },
    say() {}, logEvent() {} };
  const rt = new CareerRuntime(g, createCareer('pirate', 'nassau')), op = rt.accept('nassau').operation, tgt = op.spawns[0].id;
  g.v2.state.pendingPrize = { id: tgt, targetId: tgt }; // even if pendingPrize lingered after lastPrizeId expired
  g.merchants.looted.add(tgt); g.merchants.live.delete(tgt);
  rt.update(.1);
  assert.equal(op.status, 'failed', 'expired capture window or non-home disposal fails cleanly instead of soft-locking');
}
{
  // (4) navy-local-patrol hostile gone with 0 operation swimmers and 0 rescued fails cleanly.
  const g = navyGame(); g.merchants.swimmers = []; g.merchants.looted = new Set();
  const rt = new CareerRuntime(g, navyCareerAt(['navy-first-passage'])), op = rt.accept('spithead').operation;
  const q = op.spawns.find(s => s.role === 'hostile');
  rt.report({ type: 'hostile-defeated', targetId: q.id, targetFaction: 'pirate', lawful: true, contribution: 1 });
  g.merchants.looted.add(q.id); g.merchants.live.delete(q.id);
  rt.update(.1);
  assert.equal(op.status, 'failed', 'navy-local-patrol with zero survivors left cannot soft-lock');
}

// F8 regression checks: navy-capstone squadron attribution is kill-order independent.
{
  // Free-win counterexample: allies sink flagship + 2nd raider (0), player gets 0.25 on 3rd -> avg 0.083 < 0.25 -> rejected & failed.
  const g = navyGame();
  const rt = new CareerRuntime(g, navyCareerAt(['navy-first-passage', 'navy-local-patrol', 'navy-relief-cruise', 'navy-convoy-command']));
  const op = rt.accept('spithead').operation;
  const hostiles = op.spawns.filter(s => ['flagship', 'hostile'].includes(s.role));
  rt.report({ type: 'hostile-defeated', targetId: hostiles[0].id, targetFaction: 'pirate', lawful: true, contribution: 0, namedFlagship: true });
  rt.report({ type: 'hostile-defeated', targetId: hostiles[1].id, targetFaction: 'pirate', lawful: true, contribution: 0 });
  const r3 = rt.report({ type: 'hostile-defeated', targetId: hostiles[2].id, targetFaction: 'pirate', lawful: true, contribution: 0.25 });
  assert.equal(r3.operation.status, 'failed', 'allies killing 2/3 hulls + tiny 3rd hit cannot free-win navy-capstone');
}
{
  // False-negative counterexample: player solo-sinks flagship + 2nd raider (1.0 each), ally finishes 3rd (0) -> avg 0.667 >= 0.25 -> squadron-broken earned!
  const g = navyGame();
  const rt = new CareerRuntime(g, navyCareerAt(['navy-first-passage', 'navy-local-patrol', 'navy-relief-cruise', 'navy-convoy-command']));
  const op = rt.accept('spithead').operation;
  const hostiles = op.spawns.filter(s => ['flagship', 'hostile'].includes(s.role));
  rt.report({ type: 'hostile-defeated', targetId: hostiles[0].id, targetFaction: 'pirate', lawful: true, contribution: 1, namedFlagship: true });
  rt.report({ type: 'hostile-defeated', targetId: hostiles[1].id, targetFaction: 'pirate', lawful: true, contribution: 1 });
  const r3 = rt.report({ type: 'hostile-defeated', targetId: hostiles[2].id, targetFaction: 'pirate', lawful: true, contribution: 0 });
  assert.deepEqual(r3.progress, ['squadron-broken'], 'player soloing 2/3 hulls earns squadron-broken even if ally finishes 3rd');
  assert.equal(r3.operation.status, 'active');
  // And defeatCredit survives save validation.
  const reloaded = acceptCareer(JSON.parse(JSON.stringify(rt.career)), 'navy');
  assert.equal(reloaded.operation.metrics.defeatCredit.length, 3, 'defeatCredit persists across save boundary');
}

// Moored harbour-berth regression: accepting orders while moored close to the quay must succeed at every home.
for (const home of HOME_CHOICES) {
  const place = SERVICE_PLACES.find(p => p.id === home.id);
  const berth = portBerths(place, SLOOP)[0];
  const begunMoored = beginCareerOperation(createCareer(home.faction, home.id), home.id, berth.berth);
  assert.equal(begunMoored.error, null, `${home.id}: accepting first operation from moored quay berth must succeed (${begunMoored.error})`);
}

const hooks = careerRuntimeHooks();
for (const key of ['accept', 'actions', 'report', 'arrive', 'update', 'intent', 'savedCareer', 'savedOperation']) assert.ok(hooks[key]);
for (const file of ['src/career-runtime.js']) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(s => s.trim() && !s.trim().startsWith('//'));
  assert.ok(lines.length <= 300, `${file} line cap`);
}
console.log('PASS: career operations spawn once, expose intent, reject outsiders and persist proof');
