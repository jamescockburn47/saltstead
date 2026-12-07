import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ORDERS, STORE_RATES, acceptCaptainState, newCaptainState, storeCapacity,
} from '../src/captain-state.js';
import { actionReadiness, crewCapability, labourPlan, orderPreview } from '../src/captain-work.js';
import { CaptainRuntime } from '../src/captain-runtime.js';
import { CaptainObservations } from '../src/captain-observations.js';
import { captainPage } from '../src/captain-pages.js';

const game = (state = null) => ({
  crew: 12, hullId: 'brig', hullDef: { berths: 12 }, hull: { rig: .5, hull: .6 },
  gold: 500, fishCatch: 0, ship: { speed: 1 }, captaincyState: state,
});
const run = (runtime, seconds, dt, context = {}) => {
  for (let t = 0; t < seconds - 1e-9; t += dt)
    runtime.update(Math.min(dt, seconds - t), { activeSea: true, ...context });
};

// V2 state begins once, is bounded at its trust boundary, and never converts
// the legacy numeric fish purse into food.
const initial = newCaptainState({ hullId: 'brig', crew: 12 });
assert.deepEqual(initial.stores, { food: 91, water: 113.75, repair: 24 });
assert.deepEqual(storeCapacity('brig', 99), storeCapacity('brig', 0),
  'hull capacity does not grow when extra mouths come aboard');
assert.ok(newCaptainState({ hullId: 'brig', crew: 99 }).stores.food <= storeCapacity('brig').food,
  'an over-crewed new command cannot conjure stores beyond hull capacity');
assert.equal(initial.catches.length, 0);
assert.ok(ORDERS.includes(initial.order));
assert.deepEqual(acceptCaptainState({ stores: { food: Infinity, water: -4, repair: 999 },
  crew: { tired: 99, wounded: 99 }, order: 'magic', catches: [{ id: '__proto__' }] },
{ hullId: 'brig', crew: 12 }).stores, { food: 0, water: 0, repair: 24 });

// Active seconds, rather than frames, gait or sun time, govern consumption.
const fine = new CaptainRuntime(game(), null), coarse = new CaptainRuntime(game(), null);
run(fine, 601.25, .25, { gait: 1, day: 2 });
run(coarse, 601.25, 7.3, { gait: 80, day: 999 });
assert.deepEqual(fine.snapshot(), coarse.snapshot(), 'frame/gait equivalent passage state');
assert.ok(Math.abs(fine.state.stores.food - (91 - 13 * STORE_RATES.food * 601)) < 1e-9);
const beforePause = fine.snapshot();
fine.update(1000, { activeSea: false });
assert.deepEqual(fine.snapshot(), beforePause, 'shore, boarding, hidden and offline time are caller-excluded');
fine.update(1000, { activeSea: true, atPort: true });
assert.deepEqual(fine.snapshot(), beforePause, 'port state overrides a contradictory active flag');

const uninterrupted = new CaptainRuntime(game(), null);
run(uninterrupted, 900.5, 1.7);
const firstLeg = new CaptainRuntime(game(), null);
run(firstLeg, 417.2, 1.7);
const resumed = new CaptainRuntime(game(firstLeg.snapshot()), firstLeg.snapshot());
run(resumed, 483.3, 1.7);
assert.deepEqual(resumed.snapshot(), uninterrupted.snapshot(), 'save/reload preserves fixed-step remainder');

// Labour is exclusive, preserves the sailing watch, and changes with the order.
for (const order of ORDERS) {
  const p = labourPlan({ crew: 12, tired: 3, wounded: 2, order,
    activeSea: true, damage: .8, repairStores: 5 });
  assert.ok(Object.values(p).reduce((a, b) => a + b, 0) <= 10, `${order}: no hand works twice`);
  assert.equal(p.sailing, 2, `${order}: minimum watch first`);
}
assert.ok(crewCapability({ crew: 2, berths: 12 }).speedFactor < 0.8,
  'a thin but rested brig watch still handles below a full company');
assert.ok(labourPlan({ crew: 3, tired: 0, wounded: 0, order: 'repair',
  activeSea: true, damage: 1, repairStores: 5 }).repair <= 1, 'thin crew has one spare repairer');
const soleHand = orderPreview({ crew: 1, order: 'action', activeSea: true });
assert.equal(soleHand.available, false);
assert.match(soleHand.reason, /No spare hand after the sailing watch/,
  'a no-effect order explains why the sole hand cannot leave the watch');
const balancedCare = labourPlan({ crew: 12, wounded: 3, tired: 3, order: 'balanced',
  activeSea: true, damage: .4, repairStores: 5 });
const convalescence = labourPlan({ crew: 12, wounded: 3, tired: 3, order: 'recover',
  activeSea: true, damage: .4, repairStores: 5 });
assert.ok(convalescence.care > balancedCare.care,
  'convalescence assigns a distinct care party instead of copying routine watch');
const muster = crewCapability({ crew: 12, berths: 12, wounded: 3, tired: 3 });
assert.ok(actionReadiness(labourPlan({ crew: 12, wounded: 3, tired: 3, order: 'action',
  activeSea: true }), muster) > actionReadiness(convalescence, muster),
  'prepare for action releases more of the fit company for fighting');
const oneHandGame = { ...game(), crew: 1, hullId: 'sloop', hullDef: { berths: 1 },
  hull: { rig: .5, hull: .5 } };
const oneHandRuntime = new CaptainRuntime(oneHandGame);
assert.equal(oneHandRuntime.setOrder('action').ok, false, 'no-effect order is rejected at the rule boundary');
assert.equal(oneHandRuntime.state.order, 'balanced');
oneHandGame.captaincy = oneHandRuntime; oneHandGame.v2 = {};
oneHandGame.career = { home: 'port-royal' };
const oneHandOrderPage = captainPage(oneHandGame, 'crew').sections.find(s => s.title === 'Standing order');
assert.ok(oneHandOrderPage.actions.some(a => a.disabled && /No spare hand after the sailing watch/.test(a.label)),
  'the live standing-order control shows the no-effect reason');

// Weakness has one bounded contribution; supplies restore ordinary recovery.
const weakGame = game(acceptCaptainState({ stores: { food: 0, water: 0, repair: 0 },
  crew: { tired: 11, wounded: 1 } }, { hullId: 'brig', crew: 12 }));
const weak = new CaptainRuntime(weakGame, weakGame.captaincyState);
run(weak, 1000, 5);
assert.equal(weak.state.distress.status, 'awaiting-assistance');
assert.ok(weak.report().handlingFactor >= .55);
const aid = weak.receiveSupplies({ food: 20, water: 20, repair: 2 }, 'aid:one');
assert.deepEqual(aid.accepted, { food: 20, water: 20, repair: 2 });
assert.deepEqual(weak.receiveSupplies({ food: 20, water: 20, repair: 2 }, 'aid:one').accepted,
  { food: 0, water: 0, repair: 0 }, 'replayed cumulative transfer gives nothing');
assert.deepEqual(weak.receiveSupplies({ food: 21, water: 22, repair: 2 }, 'aid:one').accepted,
  { food: 1, water: 2, repair: 0 }, 'only a new cumulative delta moves');
weak.setOrder('recover');
const tiredBefore = weak.state.crew.tired;
run(weak, 120, 1);
assert.ok(weak.state.crew.tired < tiredBefore && weak.state.distress.status === 'none');

// Restocking validates the complete purchase before changing gold or stores.
const buyerGame = game();
const buyer = new CaptainRuntime(buyerGame, { stores: { food: 1, water: 1, repair: 1 } });
assert.deepEqual(buyer.takeWounds(2), { ok: true, wounded: 2, tired: 0, message: '2 hands are wounded.' });
assert.equal(buyer.takeWounds(.2).wounded, 2.2, 'bounded fractional casualties accumulate across combat hits');
const noMoney = buyer.restock({ food: 10, water: 10, repair: 2 },
  { prices: { food: 20, water: 20, repair: 51 }, transactionId: 'port:1' });
assert.equal(noMoney.ok, false); assert.equal(buyerGame.gold, 500);
assert.deepEqual(buyer.state.stores, { food: 1, water: 1, repair: 1 });
const bought = buyer.restock({ food: 2, water: 3, repair: 1 },
  { prices: { food: 2, water: 1, repair: 5 }, transactionId: 'port:2' });
assert.equal(bought.ok, true); assert.equal(buyerGame.gold, 488);
assert.equal(buyer.restock({ food: 2 }, { transactionId: 'port:2' }).ok, false, 'purchase cannot replay');
assert.ok(buyer.quoteRestock('full').request.food > 0, 'full-load convenience quote');

// A catch has one fate. Legacy sale value and edible portions never alias.
assert.equal(buyer.recordCatch({ id: 'fish:7', name: 'Banks cod', value: 18, portions: 4 }).ok, true);
assert.equal(buyer.recordCatch({ id: 'fish:7', name: 'Banks cod', value: 18, portions: 4 }).ok, false);
const foodBefore = buyer.state.stores.food;
assert.equal(buyer.allocateCatch('fish:7', 'food').ok, true);
assert.equal(buyer.state.stores.food, foodBefore + 4);
assert.equal(buyer.report().provenance.sea.food, 4, 'an edible catch is sea-acquired stock');
assert.equal(buyer.allocateCatch('fish:7', 'sale').ok, false);
assert.equal(buyerGame.fishCatch, 0);
buyer.recordCatch({ id: 'fish:8', name: 'Mackerel', value: 7, portions: 2 });
assert.equal(buyer.allocateCatch('fish:8', 'sale').ok, true);
assert.equal(buyerGame.fishCatch, 7);

// A busy catch queue resolves in whole catches, fitting smaller catches around an
// oversized one and exposing the exact capacity decision before mutation.
const batchGame = { ...game(), crew: 1, hullId: 'sloop', hullDef: { berths: 1 },
  hull: { rig: 1, hull: 1 }, captaincyState: { stores: { food: 9, water: 10, repair: 4 } } };
const batch = new CaptainRuntime(batchGame, batchGame.captaincyState);
batch.recordCatch({ id: 'batch:large', name: 'Large tunny', value: 20, portions: 8 });
batch.recordCatch({ id: 'batch:small', name: 'Small cod', value: 7, portions: 3 });
batch.recordCatch({ id: 'batch:medium', name: 'Mackerel', value: 9, portions: 4 });
assert.deepEqual(batch.report().catches.plan, { count: 3, portions: 15, saleValue: 36,
  foodSpace: 7, preservableIds: ['batch:small', 'batch:medium'], preservableCount: 2,
  preservablePortions: 7, blockedCount: 1 });
batchGame.captaincy = batch; batchGame.career = { home: 'port-royal' };
batchGame.fleet = { size: () => 0 };
batchGame.v2 = { service: () => false, forecast: () => ({ status: 'no-route' }) };
const catchSection = captainPage(batchGame, 'stores').sections.find(s => s.title.startsWith('Allocate'));
assert.ok(catchSection.rows.some(([, value]) => value === '2 of 3 · 7.0 portions'),
  'the stores page discloses whole-catch capacity before batch allocation');
const preservedBatch = batch.allocateCatches('food');
assert.ok(preservedBatch.ok && preservedBatch.count === 2 && batch.state.stores.food === 16);
assert.equal(batch.state.catches.find(c => c.id === 'batch:large').fate, 'unassigned',
  'an oversized catch is neither split nor discarded');
const soldBatch = batch.allocateCatches('sale');
assert.ok(soldBatch.ok && soldBatch.count === 1 && batchGame.fishCatch === 20);

// Finite prize stores and external transfers conserve quantities across replay.
const lootBefore = { ...buyer.state.stores };
const loot = buyer.claimLoot({ id: 'prize:44', available: { food: 5, water: 8, repair: 2 },
  take: { food: 3, water: 4, repair: 1 } });
assert.equal(loot.ok, true); assert.deepEqual(loot.taken, { food: 3, water: 4, repair: 1 });
assert.deepEqual(buyer.report().provenance.sea, { food: 7, water: 4, repair: 1 });
assert.equal(buyer.claimLoot({ id: 'prize:44', available: { food: 5 }, take: { food: 3 } }).ok, false);
assert.equal(buyer.state.stores.food, lootBefore.food + 3);
const delivered = buyer.spendSeaStores({ food: 2, water: 1, repair: 0 }, 'mission:home:1');
assert.equal(delivered.ok, true);
assert.equal(buyer.spendSeaStores({ food: 2 }, 'mission:home:1').ok, false, 'sea-stock mission cannot replay');
assert.equal(buyer.spendSeaStores({ food: 999 }, 'mission:home:2').ok, false, 'bought stores cannot satisfy sea provenance');

// Working parties make bounded real repairs and delegated catches persist their sequence.
buyer.setOrder('repair');
const rigBefore = buyerGame.hull.rig, repairBefore = buyer.state.stores.repair;
run(buyer, 60, 1, { repairNeed: { rig: true, hull: true } });
assert.ok(buyerGame.hull.rig > rigBefore && buyer.state.stores.repair < repairBefore);
const completionGame = game({ stores: { food: 20, water: 20, repair: 2 }, order: 'repair' });
completionGame.hull = { rig: .999, hull: .999 };
const completion = new CaptainRuntime(completionGame, completionGame.captaincyState);
const completedRepair = completion.update(5, { activeSea: true });
assert.equal(completion.state.order, 'balanced');
assert.equal(completedRepair.orderChanged, 'repairs-complete');
assert.equal(completedRepair.messages.filter(m => m.includes('REPAIRS COMPLETE')).length, 1,
  'repair completion returns to routine work with one event across a multi-step update');
assert.equal(completion.update(5, { activeSea: true }).messages.some(m => m.includes('REPAIRS COMPLETE')), false,
  'completed repair does not announce again');
const exhaustionGame = game({ stores: { food: 20, water: 20, repair: .01 }, order: 'repair' });
const exhaustion = new CaptainRuntime(exhaustionGame, exhaustionGame.captaincyState);
const exhaustedRepair = exhaustion.update(2, { activeSea: true });
assert.equal(exhaustedRepair.orderChanged, 'materials-exhausted');
assert.equal(exhaustion.state.order, 'balanced');
buyer.setOrder('fishing');
run(buyer, 100, 1, { fishingAllowed: true,
  fishingGround: { id: 'grand-banks', name: 'Banks cod', value: 12, portions: 3 } });
assert.equal(buyer.state.catches.filter(c => c.id.startsWith('delegated:')).length, 1);
const fishingSave = buyer.snapshot();
const fishingReload = new CaptainRuntime(game(fishingSave), fishingSave);
run(fishingReload, 1, 1, { fishingAllowed: true,
  fishingGround: { id: 'grand-banks', name: 'Banks cod', value: 12, portions: 3 } });
assert.equal(fishingReload.state.catches.filter(c => c.id.startsWith('delegated:')).length, 1,
  'reload does not duplicate a delegated catch');

// Forecasts use actual readiness/damage factor and distinguish no route.
const clear = buyer.forecast({ seconds: 600, label: 'Nassau' });
const damaged = buyer.forecast({ seconds: 600, speedFactor: .5, label: 'Nassau' });
assert.equal(damaged.etaSeconds, clear.etaSeconds * 2);
assert.ok(damaged.remaining.food < clear.remaining.food);
assert.equal(buyer.forecast({ reachable: false, label: 'Hostile haven' }).status, 'no-route');

// Research accepts only real event shapes, rejects unrelated selections, and yields
// an actionable lead rather than story proof, XP or a generic buff.
assert.equal(buyer.research.observe({ type: 'visit', site: 'flying-dutchman' }).ok, false);
const log = buyer.research.observe({ type: 'wreck-log', source: 'mary-celeste',
  detail: 'night-apparition', eventId: 'salvage:mary:1' });
const wrong = buyer.research.observe({ type: 'world-observation', site: 'plate-fleet',
  condition: 'clear-day', lat: 27.86, lon: -80.44, eventId: 'survey:florida:1' });
assert.ok(log.ok && wrong.ok);
buyer.research.select('dutchman-approach', [log.evidence.id, wrong.evidence.id]);
assert.equal(buyer.research.resolve('dutchman-approach').ok, false, 'unrelated evidence cannot unlock a lead');
assert.deepEqual(buyer.research.list().find(x => x.id === 'dutchman-approach').selected,
  [log.evidence.id], 'the investigation cannot retain an unrelated raw event');
const cape = buyer.research.observe({ type: 'world-observation', site: 'flying-dutchman',
  condition: 'foul-night', lat: -34.35, lon: 18.47, eventId: 'survey:cape:1' });
buyer.research.select('dutchman-approach', [log.evidence.id, cape.evidence.id]);
const finding = buyer.research.resolve('dutchman-approach');
assert.equal(finding.ok, true);
assert.deepEqual(finding.finding.destination, { lat: -34.35, lon: 18.47 });
assert.equal(Object.hasOwn(finding.finding, 'storyProof'), false);
assert.equal(buyer.research.resolve('dutchman-approach').ok, false, 'resolved work cannot farm rewards');
for (let i = 0; i < 14; i++) buyer.research.observe({ type: 'route-plan', routeId: `other-${i}`,
  seconds: 60, passes: [], eventId: `later:${i}` });
const dutchmanReport = buyer.research.list().find(x => x.id === 'dutchman-approach');
assert.ok(dutchmanReport.candidates.some(e => e.id === log.evidence.id));
assert.ok(dutchmanReport.candidates.every(e => !e.id.startsWith('later:')),
  'old selected evidence remains visible while irrelevant recent notes stay out');
const researchReload = new CaptainRuntime(game(buyer.snapshot()), buyer.snapshot());
assert.deepEqual(researchReload.research.list().find(x => x.id === 'dutchman-approach').finding.destination,
  { lat: -34.35, lon: 18.47 }, 'resolved actionable finding survives reload');

const cod = buyer.research.observe({ type: 'fishing-observation', ground: 'grand-banks', species: 'cod',
  lat: 47, lon: -52, eventId: 'catch:banks:1' });
const route = buyer.research.observe({ type: 'route-plan', routeId: 'boston-azores', seconds: 700,
  passes: ['grand-banks'], eventId: 'route:boston:1' });
buyer.research.select('banks-provisioning', [cod.evidence.id, route.evidence.id]);
assert.deepEqual(buyer.research.resolve('banks-provisioning').finding.waypoint, { lat: 47, lon: -52 });
const chip = buyer.research.observe({ type: 'chip-log', runId: 'run:1', distance: 20, seconds: 10,
  heading: 1, eventId: 'chip:1' });
const fix = buyer.research.observe({ type: 'celestial-fix', runId: 'run:1', lat: 50, lon: -4,
  eventId: 'fix:1' });
const chart = buyer.research.observe({ type: 'charted-course', runId: 'run:2', expectedLat: 49.9,
  expectedLon: -4.2, eventId: 'chart:wrong' });
buyer.research.select('reckoning-drift', [chip.evidence.id, fix.evidence.id, chart.evidence.id]);
assert.equal(buyer.research.resolve('reckoning-drift').ok, false, 'different runs cannot be spliced into drift evidence');
const rightChart = buyer.research.observe({ type: 'charted-course', runId: 'run:1', expectedLat: 49.9,
  expectedLon: -4.2, eventId: 'chart:right' });
buyer.research.select('reckoning-drift', [chip.evidence.id, fix.evidence.id, rightChart.evidence.id]);
const driftFinding = buyer.research.resolve('reckoning-drift').finding;
assert.ok(driftFinding.driftNm > 0 && driftFinding.correction);
assert.match(driftFinding.instruction, /Before committing the next local leg/,
  'the local finding informs a future course decision rather than reporting a finished act');
assert.equal(buyer.research.list()[0].id, 'reckoning-drift', 'the local useful question leads the chart room');

const journalGame = game();
const journal = new CaptainRuntime(journalGame);
journalGame.captaincy = journal; journalGame.career = { operation: { id: 'orders:1' } };
const submitted = []; journalGame.v2 = { event: event => { submitted.push(event); return {}; } };
journalGame.logEvent = () => {};
const journalLog = journal.research.observe({ type: 'wreck-log', source: 'mary-celeste',
  detail: 'night-apparition', eventId: 'journal:log' });
const journalCape = journal.research.observe({ type: 'world-observation', site: 'flying-dutchman',
  condition: 'foul-night', lat: -34.35, lon: 18.47, eventId: 'journal:cape' });
journal.research.select('dutchman-approach', [journalLog.evidence.id, journalCape.evidence.id]);
const observations = new CaptainObservations(journalGame);
assert.match(observations.resolve('dutchman-approach').message, /ready to use or present/);
assert.equal(submitted.length, 0, 'working research does not posthoc-complete current orders');
observations.submit('dutchman-approach');
assert.equal(submitted.length, 1, 'presenting the completed finding is the separate final action');
journalGame.career.home = 'port-royal';
const researchPage = captainPage(journalGame, 'research');
const readableFinding = researchPage.sections.find(s => /Dutchman/.test(s.title));
assert.ok(readableFinding.rows.some(([, value]) => /Mary Celeste log/.test(value)),
  'the chart room renders readable selected evidence rather than raw event keys');

const rescueGame = game({ stores: { food: 0, water: 0, repair: 0 },
  crew: { tired: 12, wounded: 0 }, distress: { status: 'awaiting-assistance' } });
rescueGame.gold = 0; rescueGame.hull = { rig: 0, hull: .2 };
const rescue = new CaptainRuntime(rescueGame, rescueGame.captaincyState);
const assisted = rescue.distressAssist();
assert.ok(assisted.ok && rescueGame.gold === 0 && rescueGame.hull.rig >= .25);
assert.ok(rescue.state.stores.food > 0 && rescue.state.stores.water > 0);
const rescuedStores = { ...rescue.state.stores };
assert.equal(rescue.distressAssist().ok, false, 'assistance cannot be claimed outside active distress');
assert.deepEqual(rescue.state.stores, rescuedStores, 'replayed assistance cannot mint stores');

for (const name of ['captain-state.js', 'captain-work.js', 'captain-catches.js', 'captain-research.js', 'captain-runtime.js']) {
  const lines = readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8').split('\n').length;
  assert.ok(lines <= 300, `${name} stays at or below 300 lines (${lines})`);
}
console.log('Captaincy verified: fixed-time stores, exclusive labour, bounded weakness, recovery, atomic conservation and evidence-led research.');
