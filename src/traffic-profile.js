// Deterministic identities for the worked sea. Pure: no THREE or DOM.
import { SLOOP, CUTTER, SCHOONER, BRIG, CORVETTE, FRIGATE } from './shipphysics.js';

const freeze = (x) => Object.freeze(x);
const p = (id, type, name, hullKey, spec, sailing, appearance = {}, supplies = null) => freeze({
  id, type, name, hullKey, spec: freeze(spec), sailing: freeze(sailing),
  crew: appearance.crew ?? 0, guns: appearance.guns ?? 0,
  build: freeze({ masts: appearance.masts ?? 1, square: !!appearance.square,
    castle: !!appearance.castle, wheel: !!appearance.wheel }),
  supplies: supplies ? freeze(supplies) : null,
});

export const TRAFFIC_PROFILES = freeze({
  coaster: p('coaster', 'trader', 'coasting sloop', 'sloop', SLOOP,
    { cruise: 3.2, panic: 5.0 }, { crew: 2, masts: 1 }),
  packet: p('packet', 'trader', 'packet schooner', 'schooner', SCHOONER,
    { cruise: 4.0, panic: 5.8 }, { crew: 3, masts: 2, wheel: true }),
  'supply-trader': p('supply-trader', 'trader', 'supply brig', 'brig', BRIG,
    { cruise: 3.3, panic: 4.8 }, { crew: 4, guns: 1, masts: 2, square: true, wheel: true },
    { food: 18, water: 24, repair: 8 }),
  indiaman: p('indiaman', 'indiaman', 'East Indiaman', 'frigate', FRIGATE,
    { cruise: 2.9, panic: 4.4 }, { crew: 6, guns: 2, masts: 3, square: true, castle: true, wheel: true }),
  'pirate-cutter': p('pirate-cutter', 'raider', 'pirate cutter', 'cutter', CUTTER,
    { cruise: 4.4, panic: 6.3 }, { crew: 3, guns: 1, masts: 1, wheel: true }),
  'raider-brig': p('raider-brig', 'raider', 'raiding brig', 'brig', BRIG,
    { cruise: 4.0, panic: 5.8 }, { crew: 5, guns: 3, masts: 2, square: true, wheel: true }),
  'navy-patrol': p('navy-patrol', 'navy', 'patrol cutter', 'cutter', CUTTER,
    { cruise: 4.5, panic: 6.2 }, { crew: 4, guns: 2, masts: 1, wheel: true }),
  'navy-corvette': p('navy-corvette', 'navy', 'naval corvette', 'corvette', CORVETTE,
    { cruise: 4.2, panic: 6.0 }, { crew: 6, guns: 3, masts: 2, square: true, wheel: true }),
  'navy-storeship': p('navy-storeship', 'navy', 'naval stores brig', 'brig', BRIG,
    { cruise: 3.4, panic: 5.0 }, { crew: 5, guns: 2, masts: 2, square: true, wheel: true },
    { food: 24, water: 32, repair: 12 }),
  derelict: p('derelict', 'derelict', 'abandoned schooner', 'schooner', SCHOONER,
    { cruise: 0, panic: 0 }, { crew: 0, masts: 2 }),
});

const TABLE = freeze({
  trader: freeze([['coaster', 0.42], ['packet', 0.75], ['supply-trader', 1]]),
  indiaman: freeze([['indiaman', 1]]),
  navy: freeze([['navy-patrol', 0.42], ['navy-corvette', 0.84], ['navy-storeship', 1]]),
  raider: freeze([['pirate-cutter', 0.46], ['raider-brig', 1]]),
  derelict: freeze([['derelict', 1]]),
});

export function trafficHash(id = '') {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

export function assignTrafficProfile(id, type = 'trader') {
  const table = TABLE[type] || TABLE.trader;
  const roll = trafficHash(`${id}:${type}`);
  return table.find(([, limit]) => roll < limit)?.[0] || table.at(-1)[0];
}

export function profileFor(shipOrId, type) {
  const ship = typeof shipOrId === 'object' ? shipOrId : { id: shipOrId, type };
  return TRAFFIC_PROFILES[ship.profile]
    || TRAFFIC_PROFILES[assignTrafficProfile(ship.id, ship.type)];
}

export function hullForTraffic(ship) { return profileFor(ship).spec; }

export function renderDefinition(ship, livery = null) {
  const profile = profileFor(ship);
  return { spec: profile.spec, ...profile.build, guns: profile.guns, ...(livery ? { livery } : {}) };
}

export function initialTrafficState(id, type, requested = null) {
  const wanted = TRAFFIC_PROFILES[requested];
  const profile = wanted?.type === type ? wanted : profileFor(id, type);
  const wear = trafficHash(`${id}:wear`);
  const hull = type === 'derelict' ? 0.34 + wear * 0.22 : 0.78 + wear * 0.22;
  const rig = type === 'derelict' ? 0.12 + wear * 0.18 : 0.72 + trafficHash(`${id}:rig`) * 0.28;
  return {
    profile: profile.id,
    hullKey: profile.hullKey,
    crew: profile.crew,
    guns: profile.guns,
    condition: { hull, rig },
    stocks: profile.supplies ? { ...profile.supplies } : null,
  };
}

export function trafficSnapshot(ship) {
  const profile = profileFor(ship);
  return {
    id: ship.id, type: ship.type, profile: profile.id, name: profile.name,
    hullKey: profile.hullKey, length: profile.spec.length, beam: profile.spec.beam,
    crew: profile.crew, guns: profile.guns,
    condition: ship.condition ? { ...ship.condition } : null,
    stocks: ship.stocks ? { ...ship.stocks } : null,
  };
}
