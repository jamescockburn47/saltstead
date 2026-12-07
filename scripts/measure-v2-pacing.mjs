import { CaptainRuntime } from '../src/captain-runtime.js';
import { newCaptainState } from '../src/captain-state.js';
import { catchFor } from '../src/fishing.js';

const ORDERS = ['balanced', 'repair', 'recover', 'fishing'];
const DURATIONS = [300, 600, 1200];
const scenarios = [
  { id: 'fresh-sloop', hullId: 'sloop', berths: 1, crew: 1,
    hull: { rig: 1, hull: 1 }, tired: 0, wounded: 0 },
  { id: 'fresh-full-brig', hullId: 'brig', berths: 12, crew: 12,
    hull: { rig: 1, hull: 1 }, tired: 0, wounded: 0 },
  { id: 'damaged-tired-brig', hullId: 'brig', berths: 12, crew: 12,
    hull: { rig: .55, hull: .65 }, tired: 5, wounded: 3 },
];

const round = (value) => Math.round(value * 1000) / 1000;
const rounded = (record) => Object.fromEntries(Object.entries(record).map(([k, v]) => [k, round(v)]));

function simulate(spec, order, seconds) {
  const state = newCaptainState({ hullId: spec.hullId, crew: spec.crew });
  state.crew.tired = spec.tired;
  state.crew.wounded = spec.wounded;

  const hull = { ...spec.hull };
  const game = { crew: spec.crew, hullId: spec.hullId, hullDef: { berths: spec.berths },
    hull, gold: 100000, fishCatch: 0, ship: { speed: 1 }, captaincyState: state };
  const runtime = new CaptainRuntime(game, state);
  const chosen=runtime.setOrder(order);
  const initial = runtime.snapshot();
  const preview=runtime.orderOptions({activeSea:true}).find(option=>option.order===order);
  const initialPlan = runtime.report({ activeSea: true }).allocations;
  for (let t = 0; t < seconds; t++) {
    const fish = catchFor(Math.floor(t / 90), 47, -52);
    runtime.update(1, { activeSea: true, fishingAllowed: true,
      fishingGround: { name: fish.name, value: fish.value, portions: Math.max(2, Math.ceil(fish.value / 3)) } });
  }
  const report = runtime.report({ activeSea: true });
  const consumed = Object.fromEntries(['food', 'water', 'repair']
    .map(k => [k, initial.stores[k] - report.stores[k]]));
  const marginalReplacementCost = Math.ceil(consumed.food + consumed.water + consumed.repair * 8);
  const fullQuoteBeforeCatchAllocation = runtime.quoteRestock('full', { gold: 100000 });
  const catchPotential = report.catches.items.reduce((a, c) => ({
    portions: a.portions + c.portions, saleValue: a.saleValue + c.value,
  }), { portions: 0, saleValue: 0 });
  const allocationGame = { ...game, hull: { ...hull }, captaincyState: runtime.snapshot() };
  const allocationRuntime = new CaptainRuntime(allocationGame, allocationGame.captaincyState);
  let preserved = 0;
  for (const caught of allocationRuntime.state.catches) {
    const result = allocationRuntime.allocateCatch(caught.id, 'food');
    if (result.ok) preserved += result.portions;
  }
  const fullQuoteAfterPreserving = allocationRuntime.quoteRestock('full', { gold: 100000 });
  return {
    scenario: spec.id, requestedOrder: order, seconds, selectionAccepted: chosen.ok,
    available: preview.available, unavailableReason: preview.reason,
    initial: { stores: rounded(initial.stores), hull: rounded(spec.hull), tired: spec.tired, wounded: spec.wounded },
    plan: { initial: initialPlan, final: report.allocations },
    final: { order: report.order, stores: rounded(report.stores), hull: rounded(hull), tired: round(report.crew.tired),
      wounded: round(report.crew.wounded), speedFactor: round(report.speedFactor),
      handlingFactor: round(report.handlingFactor) },
    change: { consumed: rounded(consumed), repaired: round((hull.rig + hull.hull) - (spec.hull.rig + spec.hull.hull)),
      tired: round(report.crew.tired - spec.tired), wounded: round(report.crew.wounded - spec.wounded) },
    costs: { marginalReplacement: marginalReplacementCost,
      fillLockersBeforeCatchAllocation: fullQuoteBeforeCatchAllocation.total,
      fillLockersAfterPreservingAllCatches: fullQuoteAfterPreserving.total },
    fishing: { catches: report.catches.items.length, ...rounded(catchPotential), preserved,
      pendingCount: report.catches.unassigned, batchCapacity: report.catches.batch },
  };
}

function distressProbe() {
  const spec = scenarios[1];
  const state = newCaptainState({ hullId: spec.hullId, crew: spec.crew });
  state.stores = { food: 0, water: 0, repair: 0 };
  state.crew = { tired: 12, wounded: 0 };
  const game = { crew: 12, hullId: 'brig', hullDef: { berths: 12 }, hull: { rig: 0, hull: .2 },
    gold: 400, ship: { speed: 1 }, captaincyState: state };
  const runtime = new CaptainRuntime(game, state);
  let seconds = 0;
  while (runtime.state.distress.status !== 'awaiting-assistance' && seconds < 2000) {
    runtime.update(1, { activeSea: true }); seconds++;
  }
  const before = runtime.report({ activeSea: true });
  const aid = runtime.distressAssist();
  return { emptyToDistressSeconds: seconds, fatigueAtDistress: round(before.crew.tired),
    aidStores: rounded(aid.accepted), aidedHull: rounded(game.hull),
    aidedEndurance: rounded(runtime.report({ activeSea: true }).endurance),
    quarterChestAt400: Math.floor(400 * .75), quarterChestAt0: 0 };
}

const results = [];
for (const scenario of scenarios)
  for (const order of ORDERS)
    for (const seconds of DURATIONS) results.push(simulate(scenario, order, seconds));

console.log(JSON.stringify({ generatedBy: 'scripts/measure-v2-pacing.mjs', results,
  distress: distressProbe() }, null, 2));
