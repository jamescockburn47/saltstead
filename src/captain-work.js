// Pure voyage accounting and labour rules. Runtime owns game I/O.
import { STORE_RATES } from './captain-state.js';

export const HANDLING_FLOOR = .55;
export const SPEED_FLOOR = .7;
export const DISTRESS_WATER_SECONDS = 600;
export const DISTRESS_FOOD_SECONDS = 900;
export const DELEGATED_CATCH_SECONDS = 90;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

export function crewCapability({ crew = 0, berths = crew, tired = 0, wounded = 0 } = {}) {
  const hands = Math.max(0, Math.round(crew));
  const hurt = clamp(wounded, 0, hands), weary = clamp(tired, 0, hands - hurt);
  const labour = Math.max(0, hands - hurt - weary * .5);
  const required = Math.max(1, Math.round(berths));
  const ratio = clamp(labour / required, 0, 1);
  return { fit: Math.max(0, hands - hurt - weary), tired: weary, wounded: hurt,
    effectiveCrew: hands > 0 ? Math.max(1, labour) : 0,
    handlingFactor: HANDLING_FLOOR + (1 - HANDLING_FLOOR) * ratio,
    speedFactor: SPEED_FLOOR + (1 - SPEED_FLOOR) * ratio };
}

export function labourPlan({ crew = 0, tired = 0, wounded = 0, order = 'balanced',
  activeSea = false, damage = 0, repairStores = 0 } = {}) {
  const working = Math.max(0, Math.floor(crew - clamp(wounded, 0, crew)));
  const plan = { sailing: activeSea ? Math.min(2, working) : 0,
    repair: 0, care: 0, action: 0, fishing: 0, resting: 0, idle: 0 };
  let spare = working - plan.sailing;
  const take = (key, count) => { const n = Math.min(spare, Math.max(0, Math.floor(count))); plan[key] += n; spare -= n; };
  const needsRepair = damage > 0 && repairStores > 0;
  const needsCare = wounded > 0 || tired > 0;
  if (order === 'repair') take('repair', needsRepair ? spare : 0);
  else if (order === 'recover') {
    take('care', Math.ceil(wounded)); take('resting', Math.ceil(tired));
  } else if (order === 'action') take('action', spare);
  else if (order === 'fishing') {
    take('fishing', Math.min(4, spare)); take('resting', Math.ceil(tired));
  } else {
    take('repair', needsRepair ? 1 : 0); take('care', needsCare && spare > 1 ? 1 : 0);
    take('resting', Math.ceil(tired));
  }
  plan.idle = spare;
  return plan;
}

const listAllocation = plan => Object.entries(plan).filter(([, count]) => count > 0)
  .map(([job, count]) => `${count} ${job}`).join(' · ');

export function orderPreview(options = {}) {
  const order = options.order || 'balanced', plan = labourPlan(options);
  const working = Math.max(0, Math.floor((options.crew || 0)
    - clamp(options.wounded, 0, options.crew || 0)));
  const spare = Math.max(0, working - plan.sailing);
  let available = true, reason = '', effect = listAllocation(plan) || 'No hands allocated';
  const noSpare = order !== 'balanced' && spare <= 0;
  if (noSpare) { available = false; reason = 'No spare hand after the sailing watch.'; }
  else if (order === 'repair' && !(options.damage > 0)) {
    available = false; reason = 'Hull and rig are already sound.';
  } else if (order === 'repair' && !(options.repairStores > 0)) {
    available = false; reason = 'No repair timber or canvas remains.';
  } else if (order === 'recover' && !(options.wounded > 0 || options.tired > 0)) {
    available = false; reason = 'No hand needs convalescence or rest.';
  }
  if (available && order === 'repair') {
    const conditionPerMinute = plan.repair * .009;
    effect = `${plan.repair} repairing · up to ${(conditionPerMinute * 100).toFixed(1)}% condition and ${(conditionPerMinute * 100).toFixed(1)} stores per min`;
  } else if (available && order === 'recover') {
    const parts = [];
    if (plan.care) parts.push(`${plan.care} caring · about ${Math.ceil(options.wounded / (plan.care * .00025) / 60)} min for current wounds`);
    if (plan.resting) parts.push(`${plan.resting} resting · about ${Math.ceil(options.tired / (plan.resting * .002) / 60)} min for current fatigue`);
    effect = parts.join(' · ');
  } else if (available && order === 'action') effect = `${plan.action} hands held ready for action`;
  else if (available && order === 'fishing')
    effect = `${plan.fishing} fishing · one catch every ${DELEGATED_CATCH_SECONDS} sec while slow`;
  return { order, plan, available, reason, effect };
}

export function actionReadiness(plan, capability) {
  const away = Math.max(0, Number(plan?.repair) || 0) + Math.max(0, Number(plan?.care) || 0)
    + Math.max(0, Number(plan?.fishing) || 0) + Math.max(0, Number(plan?.resting) || 0);
  return Math.max(Math.max(0, Number(plan?.sailing) || 0), (Number(capability?.effectiveCrew) || 0) - away, 0);
}

function consume(store, rate, mouths, seconds, priorShortage) {
  if (rate <= 0 || mouths <= 0 || seconds <= 0) return { store, shortage: priorShortage };
  const required = rate * mouths * seconds;
  if (store >= required) return { store: store - required, shortage: 0 };
  const suppliedSeconds = store / (rate * mouths);
  return { store: 0, shortage: priorShortage + Math.max(0, seconds - suppliedSeconds) };
}

function repairEffect(state, seconds, plan, context) {
  const gHull = context.hull || { rig: 1, hull: 1 };
  const wantsRig = context.repairNeed?.rig !== false && gHull.rig < 1;
  const wantsHull = context.repairNeed?.hull !== false && gHull.hull < 1;
  const jobs = Number(wantsRig) + Number(wantsHull);
  if (!jobs || !plan.repair || state.stores.repair <= 0) return { rig: 0, hull: 0, storesUsed: 0 };
  const possible = Math.min(plan.repair * seconds * .00015, state.stores.repair * .01);
  let rig = 0, hull = 0;
  if (jobs === 2) {
    rig = Math.min(1 - gHull.rig, possible / 2);
    hull = Math.min(1 - gHull.hull, possible - rig);
    if (rig < possible / 2) hull = Math.min(1 - gHull.hull, possible - rig);
    if (hull < possible / 2) rig = Math.min(1 - gHull.rig, possible - hull);
  } else if (wantsRig) rig = Math.min(1 - gHull.rig, possible);
  else hull = Math.min(1 - gHull.hull, possible);
  const storesUsed = (rig + hull) * 100;
  state.stores.repair = Math.max(0, state.stores.repair - storesUsed);
  return { rig, hull, storesUsed };
}

// Mutates only the supplied captain state and returns game-side effects.
export function advanceCaptain(state, seconds, context = {}) {
  const crew = Math.max(0, Math.round(context.crew || 0));
  state.crew.wounded = clamp(state.crew.wounded, 0, crew);
  state.crew.tired = clamp(state.crew.tired, 0, crew - state.crew.wounded);
  const mouths = Math.max(1, Math.round(context.mouths ?? (crew + 1 + Math.max(0, context.prizeCrew || 0))));
  const damage = Math.max(0, 2 - (context.hull?.rig ?? 1) - (context.hull?.hull ?? 1));
  const plan = labourPlan({ crew, tired: state.crew.tired, wounded: state.crew.wounded,
    order: state.order, activeSea: !!context.activeSea, damage, repairStores: state.stores.repair });
  if (state.distress.status !== 'awaiting-assistance') {
    const beforeFood = state.stores.food, beforeWater = state.stores.water;
    const food = consume(state.stores.food, STORE_RATES.food, mouths, seconds, state.shortage.foodSeconds);
    const water = consume(state.stores.water, STORE_RATES.water, mouths, seconds, state.shortage.waterSeconds);
    state.stores.food = food.store; state.shortage.foodSeconds = food.shortage;
    state.stores.water = water.store; state.shortage.waterSeconds = water.shortage;
    if (state.provenance?.sea) {
      const useSea = (kind, before, after) => {
        const sea = state.provenance.sea[kind], nonSea = Math.max(0, before - sea);
        state.provenance.sea[kind] = Math.max(0, sea - Math.max(0, before - after - nonSea));
      };
      useSea('food', beforeFood, state.stores.food); useSea('water', beforeWater, state.stores.water);
    }
    const shortageFatigue = seconds * (state.shortage.foodSeconds > 0 ? .0005 : 0)
      + seconds * (state.shortage.waterSeconds > 0 ? .001 : 0);
    const workFatigue = seconds * .00002 * (plan.sailing + plan.repair + plan.action + plan.fishing);
    const recovery = seconds * .002 * plan.resting;
    state.crew.tired = clamp(state.crew.tired + shortageFatigue + workFatigue - recovery,
      0, crew - state.crew.wounded);
    if (plan.care > 0 && state.stores.food > 0 && state.stores.water > 0)
      state.crew.wounded = clamp(state.crew.wounded - seconds * .00025 * plan.care, 0, crew);
    if (state.shortage.waterSeconds >= DISTRESS_WATER_SECONDS
      || state.shortage.foodSeconds >= DISTRESS_FOOD_SECONDS)
      state.distress.status = 'awaiting-assistance';
  }
  const repair = repairEffect(state, seconds, plan, context);
  if (state.provenance?.sea && repair.storesUsed > 0) {
    const nonSea = Math.max(0, state.stores.repair + repair.storesUsed - state.provenance.sea.repair);
    state.provenance.sea.repair = Math.max(0,
      state.provenance.sea.repair - Math.max(0, repair.storesUsed - nonSea));
  }
  if (state.order === 'fishing' && context.fishingAllowed && plan.fishing > 0)
    state.work.fishingSeconds += seconds;
  const catches = Math.floor(state.work.fishingSeconds / DELEGATED_CATCH_SECONDS);
  if (catches) state.work.fishingSeconds -= catches * DELEGATED_CATCH_SECONDS;
  return { plan, repair, delegatedCatches: catches,
    capability: crewCapability({ crew, berths: context.berths, ...state.crew }) };
}
