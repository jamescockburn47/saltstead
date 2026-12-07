// Validated persistence boundary for the V2 voyage coordinator. Render and
// runtime objects never enter a save through this module.
const TRAFFIC_TYPES = new Set(['trader', 'indiaman', 'navy', 'raider', 'derelict']);
const REMOVED = new Set(['looted', 'sunk']);
const FACTIONS = new Set(['pirate', 'navy', 'merchant', 'trader', 'indiaman', 'raider', 'derelict']);
const ROLES = new Set(['supply', 'coaster', 'trader', 'indiaman', 'navy', 'raider', 'derelict']);
const STORE_KINDS = ['food', 'water', 'repair'];

const clamp = (value, low, high, fallback = low) => Number.isFinite(value)
  ? Math.max(low, Math.min(high, value)) : fallback;
const safeId = (value, max = 120) => typeof value === 'string' && value.length > 0
  && value.length <= max && !['__proto__', 'constructor', 'prototype'].includes(value);
const short = (value, max, fallback = '') => typeof value === 'string'
  ? value.slice(0, max) : fallback;
const point = value => value && Number.isFinite(value.x) && Number.isFinite(value.z)
  ? { x: clamp(value.x, -1e7, 1e7), z: clamp(value.z, -1e7, 1e7) } : null;
const stocks = raw => raw && typeof raw === 'object' ? Object.fromEntries(STORE_KINDS.map(kind => [kind,
  clamp(raw[kind], 0, 10000)])) : null;

function acceptTrafficRow(row) {
  if (!row || !safeId(row.id)) return null;
  if (REMOVED.has(row.removed)) return { id: row.id, removed: row.removed };
  const position = point(row);
  if (!position || !TRAFFIC_TYPES.has(row.type)) return null;
  const condition = { hull: clamp(row.condition?.hull, 0, 1, 1),
    rig: clamp(row.condition?.rig, 0, 1, 1) };
  return { id: row.id, type: row.type, profile: short(row.profile, 40),
    role: short(row.role, 32, 'traffic'), ...position,
    yaw: clamp(row.yaw, -Math.PI * 2, Math.PI * 2), speed: clamp(row.speed, 0, 20),
    purse: clamp(row.purse, 0, 1e7), routed: !!row.routed, looted: false,
    missionForce: row.missionForce === true, namedFlagship: row.namedFlagship === true,
    condition, stocks: stocks(row.stocks),
    ...(typeof row.legendOrigin === 'string' ? { legendOrigin: row.legendOrigin.slice(0, 80) } : {}) };
}

function acceptPrize(raw) {
  if (!raw || !safeId(raw.id) || !safeId(raw.targetId)) return null;
  const targetRole = ROLES.has(raw.targetRole) ? raw.targetRole : null;
  const targetFaction = FACTIONS.has(raw.targetFaction) ? raw.targetFaction : null;
  if (!targetRole || !targetFaction || typeof raw.targetClass !== 'string') return null;
  return { id: raw.id, targetId: raw.targetId, targetRole,
    targetClass: raw.targetClass.slice(0, 24), targetFaction,
    capturedAtSea: raw.capturedAtSea === true, afloat: raw.afloat === true,
    offshoreDistance: clamp(raw.offshoreDistance, 0, 1e7),
    namedFlagship: raw.namedFlagship === true };
}

function acceptObservations(raw) {
  const sequence = Math.floor(clamp(raw?.sequence, 0, 1e9));
  const run = raw?.run;
  const validRun = run && safeId(run.id, 80) && Number.isFinite(run.seconds)
    && Number.isFinite(run.distance) && Number.isFinite(run.heading);
  return { run: validRun ? { id: run.id, seconds: clamp(run.seconds, 0, 1e7),
    distance: clamp(run.distance, 0, 1e9), heading: clamp(run.heading, -Math.PI * 2, Math.PI * 2) } : null,
  sequence };
}

function acceptDamage(raw) {
  return Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {})
    .filter(([id, amount]) => safeId(id) && Number.isFinite(amount))
    .slice(-128).map(([id, amount]) => [id, clamp(amount, 0, 2)]));
}

export function acceptV2State(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const prizes = (Array.isArray(source.prizes) ? source.prizes : [])
    .slice(-3).map(acceptPrize).filter(Boolean);
  const traffic = (Array.isArray(source.traffic) ? source.traffic : [])
    .slice(-400).map(acceptTrafficRow).filter(Boolean);
  return { prizes, sequence: Math.floor(clamp(source.sequence, 0, 1e9)),
    damage: acceptDamage(source.damage), pendingPrize: acceptPrize(source.pendingPrize),
    observations: acceptObservations(source.observations), traffic };
}
