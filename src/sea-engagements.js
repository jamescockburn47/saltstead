// Bounded ship-to-ship mission gunnery. Career proof remains owned by observed
// player outcomes; this module only moves real hull damage and reports losses.
import { GUN_RANGE, NAVY_RELOAD, CHAIN_RIG, CHAIN_HULL, ROUND_HULL, ROUND_RIG,
  beamBearing, inArc, rollHit, isSinking } from './combat.js';
import { unit2 } from './noise.js';
import { dxWrap } from './earth.js';
import { profileFor } from './traffic-profile.js';

const HOSTILE_ROLES = new Set(['hostile', 'blockader', 'guard', 'flagship']);
const PROTECTED_ROLES = new Set(['escort', 'responder', 'target']);
const ACQUIRE_RANGE = 1200;
const MAX_SHOTS_PER_STEP = 4;
const MAX_GUNS_PER_BROADSIDE = 4;
const NPC_SHOT_SCALE = .45;
const SMALL_COMMANDS = new Set(['sloop', 'cutter', 'schooner']);

export function ambientHunterProfile(type, playerHullId) {
  const small = SMALL_COMMANDS.has(playerHullId);
  return type === 'navy' ? small ? 'navy-patrol' : 'navy-corvette'
    : type === 'raider' ? small ? 'pirate-cutter' : 'raider-brig' : null;
}

export function npcBroadside(guns, seed, distance, limit = MAX_GUNS_PER_BROADSIDE) {
  const count = Math.min(MAX_GUNS_PER_BROADSIDE, Math.max(0, Math.floor(Number(guns) || 0)),
    Math.max(0, Math.floor(Number(limit) || 0)));
  const shots = [];
  let nextSeed = Number.isFinite(seed) ? seed : 0;
  for (let i = 0; i < count; i++) {
    nextSeed++;
    shots.push({ seed: nextSeed, hit: rollHit(nextSeed, distance),
      kind: unit2(nextSeed * 1.7, 5.3) < .5 ? 'chain' : 'round' });
  }
  return { seed: nextSeed, shots };
}

export function applyNpcShot(state, kind, scale = NPC_SHOT_SCALE) {
  if (!state) return state;
  const bounded = Math.max(0, Math.min(1, Number(scale) || 0));
  const hullDamage = kind === 'chain' ? CHAIN_HULL : ROUND_HULL;
  const rigDamage = kind === 'chain' ? CHAIN_RIG : ROUND_RIG;
  state.hull = Math.max(0, state.hull - hullDamage * bounded);
  state.rig = Math.max(0, state.rig - rigDamage * bounded);
  return state;
}

export function applyNpcShotToMerchant(layer, id, kind) {
  const entry = layer?.live?.get(id), damage = entry?.dmg || entry?.m?.condition;
  if (!entry || entry.sinkT !== null || !damage) return null;
  applyNpcShot(damage, kind);
  if (entry.m?.condition && entry.m.condition !== damage) Object.assign(entry.m.condition, damage);
  if (isSinking(damage)) {
    if (layer.startSinking) layer.startSinking(id, entry);
    else entry.sinkT = 0;
  }
  return { sinking: entry.sinkT !== null, dmg: damage };
}

function operationId(m) {
  if (m?.supportIntent?.operationId) return m.supportIntent.operationId;
  const parts = String(m?.id || '').split(':');
  return m?.missionForce && parts.length >= 3 ? parts.slice(0, -2).join(':') : null;
}

function canFight(attacker, target) {
  if (!attacker?.missionForce || !HOSTILE_ROLES.has(attacker.role)) return false;
  if (!target?.missionForce || operationId(attacker) !== operationId(target)) return false;
  if (attacker.type === 'navy') return target.type === 'raider';
  if (attacker.type === 'raider') return target.type === 'navy'
    || (['trader', 'indiaman'].includes(target.type) && PROTECTED_ROLES.has(target.role));
  return false;
}

export function chooseEngagementTarget(attacker, entries, player = null) {
  if (!attacker?.missionForce || !HOSTILE_ROLES.has(attacker.role) || profileFor(attacker).guns <= 0) return null;
  let best = null;
  for (const [id, entry] of entries || []) {
    const target = entry?.m;
    if (id === attacker.id || entry?.sinkT !== null || target?.looted || target?.routed
      || !canFight(attacker, target)) continue;
    const dist = Math.hypot(dxWrap(attacker.x, target.x), target.z - attacker.z);
    if (dist <= ACQUIRE_RANGE && (!best || dist < best.dist)) best = { kind: 'ship', id, m: target, entry, dist };
  }
  if (player && Number.isFinite(player.x) && Number.isFinite(player.z)) {
    const dist = Math.hypot(dxWrap(attacker.x, player.x), player.z - attacker.z);
    if (dist <= ACQUIRE_RANGE && (!best || dist < best.dist)) best = { kind: 'player', id: 'player', m: player, dist };
  }
  return best;
}

function stateFor(g) {
  if (!g.seaEngagementState) g.seaEngagementState = { cooldowns: new Map(), reported: new Set() };
  return g.seaEngagementState;
}

function allowed(g, target) {
  return g.v2?.canAttack ? g.v2.canAttack(target.m, 'fire', false) : true;
}

function visual(g, attacker, entry, target, hit, seed) {
  if (!g.combatFx?.fire) return;
  const from = { x: attacker.x, y: (entry?.group?.position?.y ?? g.shipGroup?.position?.y ?? 0) + 1.6, z: attacker.z };
  const aim = hit ? { x: target.m.x, z: target.m.z }
    : { x: target.m.x + (seed % 2 ? 18 : -15), z: target.m.z + (seed % 3 ? -12 : 16) };
  g.combatFx.fire(from, aim, !hit);
}

function strike(g, state, attacker, target, kind) {
  if (target.kind === 'ship') {
    const result = applyNpcShotToMerchant(g.merchants, target.id, kind);
    if (result?.sinking && !state.reported.has(target.id)) {
      state.reported.add(target.id);
      const name = target.m.name || profileFor(target.m).name;
      g.say?.(`${name.toUpperCase()} IS GOING DOWN under the mission guns.`, 6);
      g.logEvent?.(`Mission fire sank ${name}`);
      return { type: 'ship-sinking', attackerId: attacker.id, targetId: target.id };
    }
    return result ? { type: 'ship-hit', attackerId: attacker.id, targetId: target.id, shot: kind } : null;
  }
  const before = g.hull?.rig;
  if (!g.hull) return null;
  applyNpcShot(g.hull, kind); g.captaincy?.takeWounds?.(.09);
  if (Number.isFinite(before) && Number.isFinite(g.storyMods?.rigDamage))
    g.hull.rig = before - (before - g.hull.rig) * g.storyMods.rigDamage;
  if (isSinking(g.hull)) g.sufferHoling?.(`${profileFor(attacker).name}’s broadside`);
  else g.say?.(`A mission rival’s ${kind} shot strikes your ship.`, 5);
  return { type: 'player-hit', attackerId: attacker.id, shot: kind };
}

export function updateSeaEngagements(g, dt) {
  if (!g?.merchants?.live || !Number.isFinite(dt) || dt <= 0) return [];
  const step = Math.min(dt, .25), state = stateFor(g), entries = [...g.merchants.live];
  const events = []; let shots = 0;
  for (const [id, entry] of entries) {
    const attacker = entry?.m;
    if (!attacker || entry.sinkT !== null || attacker.looted || attacker.routed) continue;
    const target = chooseEngagementTarget(attacker, entries, g.ship);
    if (!target || !allowed(g, target)) {
      state.cooldowns.delete(id);
      if (target) g.merchants.setSupportIntent?.(id, null);
      continue;
    }
    g.merchants.setSupportIntent?.(id, { mode: 'pursue', target: target.m,
      operationId: operationId(attacker), role: attacker.role });
    const cool = (state.cooldowns.get(id) ?? (2 + unit2(id.length, id.charCodeAt(0) || 1) * 2)) - step;
    state.cooldowns.set(id, cool);
    if (target.dist > GUN_RANGE || cool > 0 || shots >= MAX_SHOTS_PER_STEP) continue;
    const bearing = beamBearing(attacker.yaw, dxWrap(attacker.x, target.m.x), target.m.z - attacker.z);
    if (!inArc(bearing.off)) continue;
    const broadside = npcBroadside(profileFor(attacker).guns, g.shotSeed, target.dist,
      MAX_SHOTS_PER_STEP - shots);
    if (!broadside.shots.length) continue;
    state.cooldowns.set(id, NAVY_RELOAD); g.shotSeed = broadside.seed; shots += broadside.shots.length;
    for (const shot of broadside.shots) {
      visual(g, attacker, entry, target, shot.hit, shot.seed);
      if (!shot.hit) continue;
      const event = strike(g, state, attacker, target, shot.kind);
      if (event) events.push(event);
      if (event?.type === 'ship-sinking' || isSinking(g.hull || {})) break;
    }
  }
  for (const id of [...state.cooldowns.keys()]) if (!g.merchants.live.has(id)) state.cooldowns.delete(id);
  return events;
}

export const SEA_ENGAGEMENT_LIMITS = Object.freeze({ acquireRange: ACQUIRE_RANGE,
  gunRange: GUN_RANGE, maxShotsPerStep: MAX_SHOTS_PER_STEP,
  maxGunsPerBroadside: MAX_GUNS_PER_BROADSIDE, npcShotScale: NPC_SHOT_SCALE });
