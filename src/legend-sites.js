// Actionable sea stations; historical legend coordinates remain untouched.
import { LEGENDS } from './legends.js';
import { M_PER_DEG, isLand, coastDistGame } from './earth.js';

const DEPARTURES = {
  'el-dorado': { lat: -.8, lon: -49.9 }, // expedition's Amazon roadstead
  'dragons-wales': { lat: 53.6, lon: -4.9 }, // hunting water, not the inland nest
};
const cache = new Map();
function station(l) {
  const origin = DEPARTURES[l.id] || l;
  const clearance = ({'kraken-deep':650,leviathan:480,'flying-dutchman':900,
    corryvreckan:270,maelstrom:290,charybdis:250,sirens:412})[l.id] || 48;
  const safe = p => !isLand(p.lat, p.lon) && coastDistGame(p.lat, p.lon) >= clearance;
  if (safe(origin)) return { lat: origin.lat, lon: origin.lon };
  // Bounded radial search, fixed phase and ordering make the station reproducible.
  for (let r = 16; r <= 1600; r += 16) for (let i = 0; i < 64; i++) {
    const a = i * Math.PI / 32;
    const p = { lat: origin.lat + Math.cos(a) * r / M_PER_DEG,
      lon: origin.lon + Math.sin(a) * r / M_PER_DEG };
    if (safe(p)) return p;
  }
  throw new Error(`No safe legend station for ${l.id}`);
}
export const SITE_C = Object.fromEntries(LEGENDS.filter(l => l.kind !== 'haven')
  .map(l => [l.id, station(l)]));
export function legendSite(id) {
  if (!SITE_C[id]) return null;
  if (!cache.has(id)) {
    const p = SITE_C[id];
    cache.set(id, { ...p, x: p.lon * M_PER_DEG, z: -p.lat * M_PER_DEG });
  }
  return cache.get(id);
}

// Chart marks lead to the playable station, including the Amazon launch;
// the append-only historical table remains the source of names and lore.
export const LEGEND_MARKS = LEGENDS.map(l => ({ ...l, ...legendSite(l.id) }));
