// Deterministic mission ships, observed voyage facts and single-owner career rewards.
import { acceptCareer, activeMission, recordCareerEvent, careerStatus } from './career.js';
import { serviceAllowed, portAccess } from './port-policy.js';
import { worldToLatLon, isLand, coastDistGame, dxWrap } from './earth.js';
import { seaLeg } from './sea-clearance.js';
import { seaDestination } from './searoute.js';
import { ACTIVE_R } from './merchants.js';
import { chooseReliefDestination, intentForRole, operationFailure, operationRadius,
  scenarioFor, validOperationOutcome } from './career-operation-rules.js';

function waterAt(x, z, origin = null) {
  const ll = worldToLatLon(x, z);
  return !isLand(ll.lat, ll.lon) && coastDistGame(ll.lat, ll.lon) >= 48
    && (!origin || seaLeg(origin.x, origin.z, x, z, 32));
}

export function operationBerths(origin, count, testWater = waterAt, baseRadius = 620) {
  const out = [];
  for (let ring = 0; ring < 5 && out.length < count; ring++) {
    const radius = baseRadius + ring * 260;
    for (let i = 0; i < 12 && out.length < count; i++) {
      const angle = (i * 2.399963 + ring * .7) % (Math.PI * 2);
      const x = origin.x + Math.sin(angle) * radius, z = origin.z + Math.cos(angle) * radius;
      if (testWater(x, z, origin) && out.every(p => Math.hypot(p.x - x, p.z - z) > 180))
        out.push({ x, z, yaw: Math.atan2(origin.x - x, origin.z - z) });
    }
  }
  return out;
}

export function beginCareerOperation(career, portId, origin, testWater = waterAt) {
  const state = acceptCareer(career), mission = activeMission(state);
  if (!mission) return { career: state, operation: null, error: 'This career record is complete.' };
  if (state.operation?.status === 'active') return { career: state, operation: state.operation, error: 'Finish the active operation first.' };
  if (!serviceAllowed(portId, state.faction, state, 'career-board').allowed)
    return { career: state, operation: null, error: 'Career orders are issued at your command ports.' };
  if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.z))
    return { career: state, operation: null, error: 'The ship needs a valid departure position.' };
  const specs = scenarioFor(mission.id);
  const destination = mission.id === 'navy-relief-cruise' ? chooseReliefDestination(state, origin) : null;
  if (mission.id === 'navy-relief-cruise' && !destination)
    return { career: state, operation: null, error: 'No admitted relief destination is available.' };
  const safeOrigin = testWater === waterAt ? (seaDestination(origin.x, origin.z, 36) || origin) : origin;
  const berths = operationBerths(safeOrigin, specs.length, testWater, operationRadius(mission.id));
  if (berths.length !== specs.length) return { career: state, operation: null, error: 'No safe water is available for this operation.' };
  const attempt = state.operation?.missionId === mission.id ? (state.operation.attempt || 1) + 1 : 1;
  const opId = `${mission.id}:${state.completed.length + 1}:${state.home}:${attempt}`;
  state.operation = { id: opId, missionId: mission.id, status: 'active', attempt, origin: { x: origin.x, z: origin.z, portId },
    destination, failureReason: '',
    spawns: specs.map(([role, type, profile, condition], i) => ({ id: `${opId}:${role}:${i}`, role, type, profile,
      missionForce: true, namedFlagship: role === 'flagship',
      ...(condition ? { condition: { ...condition } } : {}), ...berths[i] })),
    resolved: [], proofs: [], eventN: 0, metrics: { sailed: 0, hostileContact: false, cargo: 0,
      cargoSourceId: '', rescued: 0, defeated: [], defeatCredit: [], losses: [], reported: [], last: { x: origin.x, z: origin.z } } };
  return { career: state, operation: state.operation, error: null };
}

const specFor = (op, id) => op.spawns.find(s => s.id === id);
export class CareerRuntime {
  constructor(game, career) { this.game = game; this.career = acceptCareer(career, game?.faction); }
  accept(portId = this.game?.port?.haven?.id) {
    const pilot = this.game?.harbourPilot;
    const ship = (pilot?.moored && (pilot.berth?.entry || pilot.berth?.departure)) || this.game?.ship;
    const begun = beginCareerOperation(this.career, portId, ship && { x: ship.x, z: ship.z });
    this.career = begun.career; if (!begun.error) this.spawnPending();
    return begun;
  }
  actions(portId = this.game?.port?.haven?.id) {
    const mission = activeMission(this.career), active = this.career.operation?.status === 'active';
    const access = portAccess(portId, this.career.faction, this.career);
    return [{ id: 'accept', label: mission ? `Accept · ${mission.name}` : 'Career complete',
      enabled: !!mission && !active && access.services.includes('career-board'),
      reason: active ? 'An operation is already under way.' : access.reason },
    { id: 'chart-destination', label: this.career.operation?.destination
      ? `Chart course · ${this.career.operation.destination.name}` : 'No commissioned destination',
      enabled: active && !!this.career.operation?.destination,
      reason: active ? 'Lay a safe route to the commissioned harbour.' : 'No active destination.',
      destination: this.career.operation?.destination || null },
    { id: 'abandon', label: 'Abandon operation', enabled: active,
      reason: active ? 'No proof or reward is granted; the same orders may be accepted again.' : 'No active operation.' }];
  }
  spawnPending() {
    const op = this.career.operation, layer = this.game?.merchants, ship = this.game?.ship;
    if (!op || op.status !== 'active' || !layer) return [];
    const spawned = [];
    for (const spec of op.spawns) {
      const live = layer.live?.get(spec.id);
      if (live?.m) { Object.assign(spec, { x: live.m.x, z: live.m.z, yaw: live.m.yaw }); continue; }
      const prior = layer.persisted?.get(spec.id)?.m;
      if (prior) Object.assign(spec, { x: prior.x, z: prior.z, yaw: prior.yaw });
      if (op.resolved.includes(spec.id) || layer.sunk?.has(spec.id) || layer.looted?.has(spec.id)) continue;
      if (ship && Math.hypot(dxWrap(ship.x, spec.x), ship.z - spec.z) > ACTIVE_R) continue;
      if (typeof layer.spawn !== 'function') throw new Error('MerchantLayer.spawn(spec) is required for career operations.');
      if (layer.spawn({ ...spec })) spawned.push(spec.id);
    }
    return spawned;
  }
  intentFor(id) {
    const op = this.career.operation, spec = op?.spawns.find(s => s.id === id);
    return op?.status === 'active' && spec && !op.resolved.includes(id) ? { mode: intentForRole(spec.role), operationId: op.id,
      role: spec.role, defendId: spec.role === 'guard' ? op.spawns.find(s => ['target', 'flagship'].includes(s.role))?.id : null } : null;
  }
  retireContacts(op) {
    const layer = this.game?.merchants;
    for (const spec of op?.spawns || []) {
      layer?.setSupportIntent?.(spec.id, null);
      const live = layer?.live?.get(spec.id)?.m;
      if (live) live.missionForce = false;
    }
  }
  commandedAssistance(op, outcome) {
    const signal = this.game?.signals?.view?.(), assistant = outcome.assistantId;
    const vessel = this.game?.merchants?.live?.get(assistant);
    return !!assistant && op.metrics.hostileContact && signal?.kind === 'assistance'
      && signal.recipientId === assistant && signal.targetId === outcome.targetId
      && this.game?.assist?.get?.(assistant) === outcome.targetId
      && vessel?.sinkT == null && vessel?.m?.type === 'navy';
  }
  failureContext(op) {
    const layer = this.game?.merchants, v2State = this.game?.v2?.state;
    const ids = new Set((op?.spawns || []).map(s => s.id));
    const swimmers = Array.isArray(layer?.swimmers)
      ? layer.swimmers.filter(s => s && !s.rescued && ids.has(s.sourceId)).length : null;
    return {
      looted: layer?.looted,
      prizes: Array.isArray(v2State?.prizes) ? v2State.prizes : null,
      pendingPrize: v2State?.pendingPrize && (this.game?.lastPrizeId === undefined || this.game.lastPrizeId === v2State.pendingPrize.id) ? v2State.pendingPrize : null,
      operationSwimmers: swimmers,
    };
  }
  fail(reason) {
    const op = this.career.operation; if (!op || op.status !== 'active') return null;
    op.status = 'failed'; op.failureReason = reason; this.retireContacts(op);
    const message = `OPERATION FAILED — ${reason} Return to ${this.career.home} for fresh orders.`;
    this.game?.say?.(message, 9); this.game?.logEvent?.(message);
    return { career: this.career, operation: op, completed: null, error: reason };
  }
  emit(outcome) {
    const op = this.career.operation;
    op.eventN++; const event = { ...outcome, eventId: outcome.eventId || `${op.id}:event:${op.eventN}` };
    const result = recordCareerEvent(this.career, event); this.career = result.career; this.career.operation = op;
    const keys = result.completed ? result.mission.requirements.map(r => r.key) : this.career.progress[op.missionId] || [];
    op.proofs = [...op.proofs, ...keys.filter(key => !op.proofs.some(p => p.subject === key))
      .map(key => ({ type: event.type, subject: key }))].slice(-16);
    if (result.completed) { op.status = 'completed'; this.retireContacts(op); }
    return { ...result, career: this.career, operation: op, error: null };
  }
  report(outcome) {
    const op = this.career.operation;
    if (!op || op.status !== 'active' || !validOperationOutcome(op, outcome || {}))
      return { career: this.career, completed: null, error: 'Outcome is not evidence for the active operation.' };
    const metrics = op.metrics, subject = outcome.targetId || outcome.responderId || '';
    if (outcome.type === 'hostile-defeated') outcome = { ...outcome,
      commandedAssistance: this.commandedAssistance(op, outcome) };
    if (outcome.type === 'crew-rescued') {
      const count = outcome.rescuedFrom.reduce((sum, row) => specFor(op, row.sourceId)
        ? sum + Math.max(0, Math.floor(Number(row.count) || 0)) : sum, 0);
      outcome = { ...outcome, count, operationSource: count > 0 };
    }
    if (outcome.type === 'stores-secured') {
      metrics.cargo += Math.max(0, Number(outcome.amount) || 0); metrics.cargoSourceId = subject;
      op.proofs = [...op.proofs, { type: 'stores-secured', subject }].slice(-16);
      const failed = operationFailure(this.career, op, this.game?.merchants?.sunk, this.failureContext(op));
      return failed ? this.fail(failed) : { career: this.career, completed: null, operation: op, error: null };
    }
    if (outcome.type === 'crew-rescued') metrics.rescued += Math.max(0, Math.floor(outcome.count || 0));
    if (outcome.type === 'hostile-defeated') {
      if (!metrics.defeated.includes(subject)) metrics.defeated.push(subject);
      metrics.defeatCredit = Array.isArray(metrics.defeatCredit) ? metrics.defeatCredit : [];
      if (!metrics.defeatCredit.some(c => c.id === subject)) {
        metrics.defeatCredit.push({ id: subject,
          contribution: Math.max(0, Math.min(1, Number(outcome.contribution) || 0)),
          commandedAssistance: outcome.commandedAssistance === true });
      }
    }
    if (subject && ['prize-delivered', 'hostile-defeated'].includes(outcome.type) && !op.resolved.includes(subject)) op.resolved.push(subject);
    let result;
    if (op.missionId === 'navy-capstone' && outcome.type === 'hostile-defeated' && metrics.defeated.length >= 3) {
      const credits = metrics.defeatCredit || [];
      const avgContribution = credits.length
        ? credits.reduce((sum, c) => sum + c.contribution, 0) / credits.length : (Number(outcome.contribution) || 0);
      const anyCommanded = credits.some(c => c.commandedAssistance);
      result = this.emit({ type: 'squadron-defeated', targetIds: metrics.defeated, namedFlagship: metrics.defeated.some(id => specFor(op, id)?.role === 'flagship'),
        targetFaction: 'pirate', hostilesDefeated: metrics.defeated.length,
        playerContribution: avgContribution, commandedAssistance: anyCommanded });
    } else result = this.emit(outcome);
    const failed = !result.completed && operationFailure(this.career, op, this.game?.merchants?.sunk, this.failureContext(op));
    return failed ? { ...result, ...this.fail(failed) } : result;
  }
  event(outcome) { return this.report(outcome); }
  deliverStores(op, amount) {
    const captaincy = this.game?.captaincy, sea = captaincy?.report?.().provenance?.sea;
    if (!sea || !captaincy?.spendSeaStores) return null;
    let left = Math.min(amount, Object.values(sea).reduce((sum, value) => sum + Math.max(0, value), 0));
    if (left + 1e-9 < amount) return null;
    const wanted = {};
    for (const kind of ['food', 'water', 'repair']) {
      wanted[kind] = Math.min(Math.max(0, sea[kind] || 0), left); left -= wanted[kind];
    }
    const result = captaincy.spendSeaStores(wanted, `${op.id}:stores-delivered`);
    return result?.ok ? Object.values(result.spent).reduce((sum, value) => sum + value, 0) : null;
  }
  arrive(portId) {
    const op = this.career.operation, m = op?.metrics;
    if (!op || op.status !== 'active' || m.reported.includes(portId)) return { career: this.career, completed: null, error: null };
    const ship = this.game?.ship, live = this.game?.merchants?.live;
    const home = portId === this.career.home, escorts = op.spawns.filter(s => {
      const entry = live?.get(s.id), vessel = entry?.m;
      return s.role === 'escort' && vessel && entry.sinkT == null && ship && !m.losses.includes(s.id)
        && Math.hypot(dxWrap(ship.x, vessel.x), ship.z - vessel.z) <= 900;
    }).map(s => s.id);
    let outcome = null;
    if (home && op.missionId === 'pirate-haven-stores' && m.cargo >= 4) {
      const delivered = this.deliverStores(op, 4);
      if (delivered) outcome = { type: 'stores-delivered', targetId: m.cargoSourceId, portId,
        amount: delivered, acquiredAtSea: true, source: 'capture' };
    }
    if (home && op.missionId === 'pirate-break-blockade' && m.cargo >= 12 && m.hostileContact && m.sailed >= 1200) {
      const delivered = this.deliverStores(op, 12);
      if (delivered) outcome = { type: 'route-completed', portId, pursued: true,
        hostileContact: true, deliveredCargo: delivered, acquiredAtSea: true,
        cargoSourceId: m.cargoSourceId, sailedDistance: m.sailed };
    }
    const escortDistance = op.missionId === 'navy-convoy-command' ? 1200 : 600;
    if (['navy-first-passage', 'navy-convoy-command'].includes(op.missionId) && escorts.length && m.hostileContact && m.sailed >= escortDistance)
      outcome = { type: 'escort-arrived', escortIds: escorts, protectedCount: escorts.length, hostileContact: m.hostileContact,
        losses: m.losses.length, playerPresent: true };
    if (op.missionId === 'navy-relief-cruise' && portId === op.destination?.portId && m.sailed >= 2500)
      outcome = { type: 'route-completed', commissioned: true, destinationReached: true,
        destinationId: portId, sailedDistance: m.sailed };
    if (op.missionId === 'navy-capstone' && m.rescued >= 1 && escorts.length)
      outcome = { type: 'rescue-arrived', rescuedCrews: m.rescued, protectedCount: escorts.length,
        losses: m.losses.length, operationSource: true };
    if (!outcome) return { career: this.career, completed: null,
      error: op.missionId === 'navy-relief-cruise' && portId !== op.destination?.portId
        ? `Reach the commissioned destination at ${op.destination?.name || 'the marked harbour'}.`
        : 'The operation’s return conditions are not yet met.' };
    m.reported.push(portId); return this.report(outcome);
  }
  update(dt = 0) {
    this.spawnPending(); const op = this.career.operation, ship = this.game?.ship, layer = this.game?.merchants;
    if (!op || op.status !== 'active' || !ship) return this.objective();
    const m = op.metrics, distance = m.last ? Math.hypot(dxWrap(m.last.x, ship.x), ship.z - m.last.z) : 0;
    if (dt > 0 && dt <= .25 && distance <= 180 * dt) m.sailed += distance;
    m.last = { x: ship.x, z: ship.z };
    for (const spec of op.spawns) {
      const entry = layer?.live?.get(spec.id), live = entry?.m;
      const gone = entry?.sinkT != null || layer?.sunk?.has(spec.id);
      if (gone && !op.resolved.includes(spec.id)) op.resolved.push(spec.id);
      if (gone && !m.losses.includes(spec.id) && spec.role === 'escort') m.losses.push(spec.id);
      if (live && ['hostile', 'blockader', 'guard', 'flagship'].includes(spec.role)
        && Math.hypot(dxWrap(ship.x, live.x), ship.z - live.z) <= 650) m.hostileContact = true;
    }
    const failed = operationFailure(this.career, op, layer?.sunk, this.failureContext(op)); if (failed) this.fail(failed);
    return this.objective();
  }
  abandon() {
    const op = this.career.operation;
    if (!op || op.status !== 'active') return { career: this.career, error: 'No active operation.' };
    op.status = 'abandoned'; this.retireContacts(op);
    return { career: this.career, operation: op, error: null };
  }
  snapshot() { return this.career.operation ? JSON.parse(JSON.stringify(this.career.operation)) : null; }
  objective() { return careerStatus(this.career).active; }
}

export function careerRuntimeHooks() {
  return Object.freeze({ accept: 'careerOps.accept(portId)', actions: 'careerOps.actions(portId)',
    report: 'careerOps.report(committedOutcome)', arrive: 'careerOps.arrive(portId)', update: 'careerOps.update(dt)',
    intent: 'careerOps.intentFor(shipId)', savedCareer: 'careerOps.career', savedOperation: 'careerOps.snapshot()' });
}
