// New-voyage departures. Selection never relocates a continued voyage.
import { PORTS } from './ports.js';
import { LEGENDS } from './legends.js';
import { homeAnchorage } from './faction.js';
import { latLonToWorld, worldToLatLon, coastDistGame } from './earth.js';
import { seaLeg } from './sea-clearance.js';
import { legendAt } from './legendfx.js';
import { nearestHaven } from './port.js';

export const START_PORTS = [
  ['port-royal', 'Caribbean', 'Pirate haven; western trade and the Lost Atlantic.'],
  ['nassau', 'Caribbean', 'Shallow banks, prize markets and the Atlantic lanes.'],
  ['lisbon', 'Europe', 'Atlantic crossroads with Africa and the Mediterranean ahead.'],
  ['cape-town', 'Africa', 'A southern departure between the Atlantic and Indian oceans.'],
  ['bombay', 'India', 'Teak yards and the Arabian Sea trade.'],
  ['cochin', 'India', 'Pepper cargoes and the Malabar coast.'],
  ['madras', 'India', 'Coromandel cloth and voyages across the Bay of Bengal.'],
  ['colombo', 'Ceylon', 'An island crossroads between India and the eastern routes.'],
  ['hong-kong', 'China', 'Fishing quays and island passages around the Pearl River.'],
  ['macao', 'China', 'A mixed trading harbour at the mouth of the Pearl River.'],
  ['nagasaki', 'Japan', 'A sheltered western port near the Dragon King’s waters.'],
  ['osaka', 'Japan', 'Rice warehouses and the inland sea routes.'],
  ['malacca', 'Straits', 'A busy narrow passage between two trading oceans.'],
  ['batavia', 'Java', 'Canal warehouses and the spice-island routes.'],
  ['manila', 'Philippines', 'Pacific galleon routes and the South China Sea.'],
].map(([id, region, pitch]) => Object.freeze({ id, region, pitch }));

export function acceptStartingPort(id) {
  return id === 'spithead' || START_PORTS.some(p => p.id === id) ? id : null;
}

export function startPortInfo(id) {
  const choice = START_PORTS.find(p => p.id === id);
  const port = [...PORTS, ...LEGENDS.filter(p => p.kind === 'haven')].find(p => p.id === id);
  return choice && port ? { ...port, ...choice } : null;
}

export function safeDeparture(x, z) {
  const ll = worldToLatLon(x, z);
  return seaLeg(x, z, x, z, 48) && coastDistGame(ll.lat, ll.lon) >= 48
    && !legendAt(ll.lat, ll.lon);
}

const cache = new Map();
export function startingAnchorage(request, faction = 'pirate') {
  const defaultChoice = !request || request === 'default';
  const id = defaultChoice ? (faction === 'navy' ? 'spithead' : 'port-royal') : request;
  if (!acceptStartingPort(id)) throw new Error('Choose a listed departure port.');
  const key = `${id}:${defaultChoice}`;
  if (cache.has(key)) return { ...cache.get(key) };
  const historical = homeAnchorage(faction);
  const port = id === 'spithead' ? { ...homeAnchorage('navy'), id }
    : startPortInfo(id);
  if (!port) throw new Error(`Departure port is unavailable: ${id}`);
  const base = latLonToWorld(defaultChoice ? historical.lat : port.lat,
    defaultChoice ? historical.lon : port.lon);
  // Search stays in the selected anchorage, never in another named port or a
  // remote fallback. Every candidate and its initial escape leg are checked.
  for (let radius = 0; radius <= 800; radius += 16) {
    const n = radius ? 64 : 1;
    for (let i = 0; i < n; i++) {
      const x = base.x + Math.sin(i * Math.PI * 2 / n) * radius;
      const z = base.z + Math.cos(i * Math.PI * 2 / n) * radius;
      if (!safeDeparture(x, z)) continue;
      const ll = worldToLatLon(x, z);
      const nearest = nearestHaven(ll.lat, ll.lon);
      if (id !== 'spithead' && (!nearest || nearest.haven.id !== id || nearest.dist > 800)) continue;
      for (let h = 0; h < 16; h++) {
        const yaw = (defaultChoice ? historical.yaw : 0) + h * Math.PI / 8;
        const ex = x + Math.sin(yaw) * 100, ez = z + Math.cos(yaw) * 100;
        if (!seaLeg(x, z, ex, ez, 32) || !safeDeparture(ex, ez)) continue;
        const result = { id, name: port.name, ...ll, yaw };
        cache.set(key, result);
        return { ...result };
      }
    }
  }
  throw new Error(`No safe departure is available at ${port.name}. Choose another port.`);
}
