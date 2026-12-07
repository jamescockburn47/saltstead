// Game adapter for captaincy's pure ledgers. The root game owns rendering, save I/O
// and route construction; this class owns atomic captain actions and bounded effects.
import { ACTIVE_STEP, ORDERS, STORE_RATES, acceptCaptainState, storeCapacity } from './captain-state.js';
import { PRIZE_CREW } from './fleet.js';
import { actionReadiness, advanceCaptain, crewCapability, labourPlan, orderPreview } from './captain-work.js';
import { observeEvidence, researchReport, resolveResearch, selectEvidence } from './captain-research.js';
import { allocateCatchLedger, catchAllocationPlan } from './captain-catches.js';

const KINDS = ['food', 'water', 'repair'];
const PRICES = { food: 1, water: 1, repair: 8 };
const safeId = value => typeof value === 'string' && value.length > 0 && value.length <= 80
  && !['__proto__', 'constructor', 'prototype'].includes(value);
const finiteAmount = value => Number.isFinite(value) && value >= 0;
const amounts = raw => Object.fromEntries(KINDS.map(k => [k, Number(raw?.[k] || 0)]));
const clone = value => JSON.parse(JSON.stringify(value));

export class CaptainRuntime {
  constructor(game, rawState = null) {
    this.game = game || {};
    const base = this.context();
    this._state = acceptCaptainState(rawState ?? this.game.captaincyState,
      { hullId: base.hullId, crew: base.crew });
    this.lastPlan = labourPlan({ crew: base.crew, ...this._state.crew, order: this._state.order });
    this.research = Object.freeze({
      list: () => researchReport(this._state),
      observe: event => observeEvidence(this._state, event),
      addEvidence: event => observeEvidence(this._state, event),
      select: (chainId, ids) => selectEvidence(this._state, chainId, ids),
      resolve: chainId => resolveResearch(this._state, chainId),
    });
    this.game.captaincyState = this._state;
  }
  get state() { return this._state; }
  context(overrides = {}) {
    const g = this.game;
    const atPort = overrides.atPort ?? !!g.portui?.open;
    const adventure = !!g.adventure?.active;
    const visible = overrides.visible ?? (typeof document === 'undefined' || document.visibilityState !== 'hidden');
    return { ...overrides,
      crew: Math.max(0, Math.round(overrides.crew ?? g.crew ?? 0)),
      berths: Math.max(1, Math.round(overrides.berths ?? g.hullDef?.berths ?? g.crew ?? 1)),
      hullId: overrides.hullId ?? g.hullId ?? 'sloop', hull: overrides.hull ?? g.hull,
      speed: overrides.speed ?? g.ship?.speed ?? 0, atPort,
      activeSea: !!(overrides.activeSea ?? (!atPort && !adventure && visible)) && !atPort && !adventure && visible,
      prizeCrew: Math.max(0, overrides.prizeCrew ?? (g.fleet?.size?.() || 0) * PRIZE_CREW),
    };
  }
  snapshot() {
    return clone(acceptCaptainState(this._state, this.context()));
  }
  setOrder(order) {
    if (!ORDERS.includes(order)) return { ok: false, message: 'Unknown standing order.' };
    const preview = this.orderOptions().find(option => option.order === order);
    if (!preview.available) return { ok: false, message: preview.reason, preview };
    this._state.order = order;
    return { ok: true, order, preview, message: `Standing order: ${order}. ${preview.effect}.` };
  }
  orderOptions(overrides = {}) {
    const c = this.context(overrides);
    const damage = Math.max(0, 2 - (c.hull?.rig ?? 1) - (c.hull?.hull ?? 1));
    return ORDERS.map(order => orderPreview({ crew: c.crew, ...this._state.crew, order,
      activeSea: c.activeSea, damage, repairStores: this._state.stores.repair }));
  }
  takeWounds(count = 1) {
    if (!Number.isFinite(count) || count <= 0) return { ok: false, message: 'Invalid wound count.' };
    const crew = this.context().crew;
    this._state.crew.wounded = Math.min(crew, this._state.crew.wounded + count);
    this._state.crew.tired = Math.min(this._state.crew.tired, crew - this._state.crew.wounded);
    const wounded = this._state.crew.wounded, tired = this._state.crew.tired;
    return { ok: true, wounded, tired,
      message: count < 1 ? 'The watch takes wounds.'
        : `${Math.round(count)} hand${Math.round(count) === 1 ? ' is' : 's are'} wounded.` };
  }
  update(dt, overrides = {}) {
    const context = this.context(overrides), beforeDistress = this._state.distress.status;
    if (!Number.isFinite(dt) || dt <= 0 || !context.activeSea)
      return { changed: false, messages: [], ...this.report(context) };
    const elapsed = this._state.clock.stepRemainder + dt;
    const steps = Math.floor((elapsed + 1e-12) / ACTIVE_STEP);
    this._state.clock.stepRemainder = Math.round((elapsed - steps * ACTIVE_STEP) * 1e9) / 1e9;
    const messages = []; let repaired = { rig: 0, hull: 0, storesUsed: 0 }, caught = 0, orderChanged = null;
    for (let i = 0; i < steps; i++) {
      const effect = advanceCaptain(this._state, ACTIVE_STEP, context);
      this.lastPlan = effect.plan;
      if (context.hull) {
        context.hull.rig = Math.min(1, context.hull.rig + effect.repair.rig);
        context.hull.hull = Math.min(1, context.hull.hull + effect.repair.hull);
      }
      repaired = { rig: repaired.rig + effect.repair.rig, hull: repaired.hull + effect.repair.hull,
        storesUsed: repaired.storesUsed + effect.repair.storesUsed };
      if (!orderChanged && this._state.order === 'repair') {
        const rigDone = context.repairNeed?.rig === false || (context.hull?.rig ?? 1) >= 1 - 1e-9;
        const hullDone = context.repairNeed?.hull === false || (context.hull?.hull ?? 1) >= 1 - 1e-9;
        const exhausted = this._state.stores.repair <= 1e-9;
        if ((rigDone && hullDone) || exhausted) {
          orderChanged = exhausted && !(rigDone && hullDone) ? 'materials-exhausted' : 'repairs-complete';
          this._state.order = 'balanced';
          messages.push(orderChanged === 'repairs-complete'
            ? 'REPAIRS COMPLETE — the parties return to the routine watch.'
            : 'REPAIR STORES EXHAUSTED — the parties return to the routine watch.');
          this.lastPlan = labourPlan({ crew: context.crew, ...this._state.crew,
            order: 'balanced', activeSea: true, damage: 0, repairStores: this._state.stores.repair });
        }
      }
      for (let n = 0; n < effect.delegatedCatches; n++) {
        const ground = context.fishingGround || {};
        const result = this.recordCatch({ id: `delegated:${++this._state.work.catchSequence}`,
          name: ground.name || 'the fishing party’s catch', value: ground.value ?? 6,
          portions: ground.portions ?? 2 });
        if (result.ok) caught++;
      }
      this._state.clock.totalActiveSeconds += ACTIVE_STEP;
    }
    if (beforeDistress !== this._state.distress.status && this._state.distress.status === 'awaiting-assistance')
      messages.push('DISTRESS — stores are exhausted; deterioration is suspended and assistance is available.');
    if (caught) messages.push(`The fishing party brings ${caught} catch${caught > 1 ? 'es' : ''} aboard.`);
    return { changed: steps > 0, messages, repaired, delegatedCatches: caught, orderChanged,
      ...this.report(context) };
  }
  quoteRestock(target = 'full', options = {}) {
    const c = this.context(options), capacity = storeCapacity(c.hullId, c.crew), mouths = this.mouths(c);
    let request;
    if (typeof target === 'string') {
      let seconds = options.seconds ?? 0;
      if (target === 'next-leg') seconds += options.reserveSeconds ?? 300;
      else if (target === 'return') seconds = seconds * 2 + (options.reserveSeconds ?? 300);
      if (target === 'full') request = Object.fromEntries(KINDS.map(k => [k, capacity[k] - this._state.stores[k]]));
      else request = { food: Math.max(0, seconds * mouths * STORE_RATES.food - this._state.stores.food),
        water: Math.max(0, seconds * mouths * STORE_RATES.water - this._state.stores.water),
        repair: Math.max(0, (options.repairTarget ?? capacity.repair / 2) - this._state.stores.repair) };
    } else request = amounts(target);
    const prices = { ...PRICES, ...(options.prices || {}) };
    const valid = KINDS.every(k => finiteAmount(request[k]) && finiteAmount(prices[k]));
    const fits = valid && KINDS.every(k => this._state.stores[k] + request[k] <= capacity[k] + 1e-9);
    const total = valid ? Math.ceil(KINDS.reduce((sum, k) => sum + request[k] * prices[k], 0)) : Infinity;
    const gold = options.gold ?? this.game.gold ?? 0;
    return { request, prices, total, capacity, canBuy: valid && fits && Number.isFinite(gold) && gold >= total,
      reason: !valid ? 'Invalid quantity or price.' : !fits ? 'The supply spaces cannot hold that packing.'
        : gold < total ? 'Not enough gold.' : '' };
  }
  restock(request, options = {}) {
    if (options.transactionId && (!safeId(options.transactionId)
      || this._state.purchases.includes(options.transactionId)))
      return { ok: false, message: 'That purchase is invalid or already settled.' };
    const quote = this.quoteRestock(request, options);
    if (!quote.canBuy) return { ok: false, message: quote.reason, quote };
    this.game.gold -= quote.total;
    for (const k of KINDS) this._state.stores[k] += quote.request[k];
    if (options.transactionId) this._state.purchases.push(options.transactionId);
    this.clearShortage();
    return { ok: true, paid: quote.total, stores: { ...this._state.stores }, quote,
      message: `Stores loaded for ${quote.total} doubloons.` };
  }
  recordCatch(raw) {
    if (!safeId(raw?.id) || this._state.catches.some(c => c.id === raw.id)
      || !finiteAmount(raw.value) || !finiteAmount(raw.portions))
      return { ok: false, message: 'That catch is invalid or already aboard.' };
    const caught = { id: raw.id, name: typeof raw.name === 'string' ? raw.name.slice(0, 60) : 'catch',
      value: Math.round(raw.value), portions: raw.portions, fate: 'unassigned' };
    this._state.catches.push(caught);
    if (this._state.catches.length > 128) this._state.catches.shift();
    return { ok: true, catch: { ...caught }, message: `${caught.name} awaits the captain’s choice.` };
  }
  allocateCatch(id, fate) {
    const caught = this._state.catches.find(c => c.id === id);
    if (!caught || caught.fate !== 'unassigned' || !['food', 'sale'].includes(fate))
      return { ok: false, message: 'That catch has already been allocated or is unknown.' };
    if (fate === 'food') {
      const c = this.context(), capacity = storeCapacity(c.hullId, c.crew);
      if (this._state.stores.food + caught.portions > capacity.food + 1e-9)
        return { ok: false, message: 'The food lockers cannot preserve the whole catch.' };
      this._state.stores.food += caught.portions;
      this._state.provenance.sea.food += caught.portions;
    } else this.game.fishCatch = Math.max(0, this.game.fishCatch || 0) + caught.value;
    caught.fate = fate;
    return { ok: true, fate, portions: fate === 'food' ? caught.portions : 0,
      saleValue: fate === 'sale' ? caught.value : 0, message: fate === 'food'
        ? `${caught.name} is preserved as ${caught.portions} food portions.`
        : `${caught.name} goes into the sale well.` };
  }

  allocateCatches(fate) {
    const c = this.context(), capacity = storeCapacity(c.hullId, c.crew);
    const result = allocateCatchLedger(this._state, fate, capacity.food);
    if (!result.ok) return { ok: false, message: result.reason };
    if (fate === 'sale') this.game.fishCatch = Math.max(0, this.game.fishCatch || 0) + result.saleValue;
    return { ...result, message: fate === 'food'
      ? `${result.count} whole catch${result.count === 1 ? '' : 'es'} preserved as ${result.portions} food portions; ${result.remaining} remain${result.remaining === 1 ? 's' : ''} unallocated.`
      : `${result.count} catch${result.count === 1 ? '' : 'es'} go into the sale well for ${result.saleValue} doubloons.` };
  }

  claimLoot({ id, available, take } = {}) {
    if (!safeId(id) || this._state.lootClaims.includes(id))
      return { ok: false, message: 'Those prize stores are invalid or already settled.' };
    const offered = amounts(available), wanted = amounts(take), c = this.context();
    const capacity = storeCapacity(c.hullId, c.crew);
    const valid = KINDS.every(k => finiteAmount(offered[k]) && finiteAmount(wanted[k])
      && wanted[k] <= offered[k] && this._state.stores[k] + wanted[k] <= capacity[k] + 1e-9);
    if (!valid) return { ok: false, message: 'The requested transfer exceeds the prize or available space.' };
    for (const k of KINDS) this._state.stores[k] += wanted[k];
    for (const k of KINDS) this._state.provenance.sea[k] += wanted[k];
    this._state.lootClaims.push(id); this.clearShortage();
    return { ok: true, taken: wanted, remaining: Object.fromEntries(KINDS.map(k => [k, offered[k] - wanted[k]])),
      message: 'The selected prize stores come aboard.' };
  }

  spendSeaStores(raw, transactionId) {
    if (!safeId(transactionId) || this._state.seaSpends.includes(transactionId))
      return { ok: false, message: 'That sea-store delivery is invalid or already settled.' };
    const wanted = amounts(raw);
    if (!KINDS.every(k => finiteAmount(wanted[k]) && wanted[k] <= this._state.provenance.sea[k]
      && wanted[k] <= this._state.stores[k]))
      return { ok: false, message: 'The ship does not carry those quantities from catch, capture or salvage.' };
    for (const k of KINDS) {
      this._state.stores[k] -= wanted[k]; this._state.provenance.sea[k] -= wanted[k];
    }
    this._state.seaSpends.push(transactionId);
    return { ok: true, spent: wanted, message: 'Sea-acquired stores delivered.' };
  }

  receiveSupplies(raw, transferId) {
    if (!safeId(transferId) || !KINDS.every(k => finiteAmount(raw?.[k] ?? 0)))
      return { ok: false, accepted: amounts(), rejected: amounts(raw), message: 'Invalid supply transfer.' };
    const cumulative = amounts(raw), prior = this._state.receipts[transferId] || amounts();
    const capacity = storeCapacity(this.context().hullId, this.context().crew), accepted = amounts();
    for (const k of KINDS) {
      const offeredDelta = Math.max(0, cumulative[k] - prior[k]);
      accepted[k] = Math.min(offeredDelta, capacity[k] - this._state.stores[k]);
      this._state.stores[k] += accepted[k]; prior[k] += accepted[k];
    }
    this._state.receipts[transferId] = prior; this.clearShortage();
    const rejected = Object.fromEntries(KINDS.map(k => [k, Math.max(0, cumulative[k] - prior[k])]));
    return { ok: true, accepted, rejected, message: KINDS.some(k => accepted[k] > 0)
      ? 'Supplies transferred.' : 'No new supplies transferred.' };
  }

  distressAssist() {
    if (this._state.distress.status !== 'awaiting-assistance')
      return { ok: false, accepted: amounts(), message: 'The ship is not awaiting distress assistance.' };
    const c = this.context(), mouths = this.mouths(c), id = `distress:${Math.floor(this._state.clock.totalActiveSeconds)}`;
    const target = { food: mouths, water: mouths * 1.25, repair: 1 };
    const requested = Object.fromEntries(KINDS.map(k => [k, target[k] + (this._state.receipts[id]?.[k] || 0)]));
    const result = this.receiveSupplies(requested, id);
    this._state.distress = { status: 'assisted' };
    if (this.game.hull) { this.game.hull.rig = Math.max(.25, this.game.hull.rig); this.game.hull.hull = Math.max(.4, this.game.hull.hull); }
    return { ...result, towRequired: true,
      message: 'Distress assistance grants subsistence stores and passage to a service port.' };
  }

  forecast({ seconds = 0, reachable = true, label = '', speedFactor,
    windFactor = 1, gaitFactor = 1, fleetFactor = 1, crew, prizeCrew } = {}) {
    if (!reachable || !Number.isFinite(seconds) || seconds < 0)
      return { status: 'no-route', label, etaSeconds: null, remaining: null };
    const c = this.context({ crew: crew ?? this.game.crew, prizeCrew });
    const capability = crewCapability({ crew: c.crew, berths: c.berths, ...this._state.crew });
    const factor = Math.max(.1, Math.min(4, (speedFactor ?? 1) * capability.speedFactor
      * windFactor * gaitFactor * fleetFactor));
    const etaSeconds = seconds / factor, mouths = this.mouths(c);
    const remaining = { food: this._state.stores.food - etaSeconds * mouths * STORE_RATES.food,
      water: this._state.stores.water - etaSeconds * mouths * STORE_RATES.water };
    const reserve = Math.min(remaining.food / (mouths * STORE_RATES.food),
      remaining.water / (mouths * STORE_RATES.water));
    return { status: reserve < 0 ? 'short' : reserve < 300 ? 'tight' : 'safe', label,
      etaSeconds, remaining, reserveSeconds: reserve, assumptions: { mouths, factor } };
  }

  report(overrides = {}) {
    const c = this.context(overrides), capacity = storeCapacity(c.hullId, c.crew), mouths = this.mouths(c);
    const capability = crewCapability({ crew: c.crew, berths: c.berths, ...this._state.crew });
    const damage = Math.max(0, 2 - (c.hull?.rig ?? 1) - (c.hull?.hull ?? 1));
    const allocations = labourPlan({ crew: c.crew, ...this._state.crew, order: this._state.order,
      activeSea: c.activeSea, damage, repairStores: this._state.stores.repair });
    const endurance = { foodSeconds: this._state.stores.food / (mouths * STORE_RATES.food),
      waterSeconds: this._state.stores.water / (mouths * STORE_RATES.water) };
    const warnings = [];
    if (endurance.foodSeconds < 300) warnings.push('Food reserve under five active minutes.');
    if (endurance.waterSeconds < 300) warnings.push('Water reserve under five active minutes.');
    if (this._state.distress.status === 'awaiting-assistance') warnings.push('Distress assistance is available.');
    const actionReady = actionReadiness(allocations, capability);
    const catchPlan = catchAllocationPlan(this._state.catches, this._state.stores.food, capacity.food);
    return { order: this._state.order, stores: { ...this._state.stores }, capacity, endurance,
      crew: { headcount: c.crew, ...this._state.crew, ...capability, actionReady }, allocations,
      orderOptions: this.orderOptions(overrides),
      effectiveCrew: capability.effectiveCrew,
      handlingFactor: capability.handlingFactor, speedFactor: capability.speedFactor,
      shortage: { ...this._state.shortage }, distress: { ...this._state.distress }, warnings,
      provenance: { sea: { ...this._state.provenance.sea } },
      catches: { unassigned: catchPlan.count, plan: catchPlan,
        items: this._state.catches.map(x => ({ ...x })) }, research: researchReport(this._state) };
  }

  mouths(context = this.context()) { return Math.max(1, context.crew + 1 + (context.prizeCrew || 0)); }
  clearShortage() {
    if (this._state.stores.food > 0) this._state.shortage.foodSeconds = 0;
    if (this._state.stores.water > 0) this._state.shortage.waterSeconds = 0;
    if (this._state.stores.food > 0 && this._state.stores.water > 0) this._state.distress.status = 'none';
  }
}
