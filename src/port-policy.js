// Faction admission and service policy for every service place. Pure: no THREE/DOM.
import { PORTS } from './ports.js';
import { LEGENDS } from './legends.js';
import { M_PER_DEG } from './earth.js';

export const SPITHEAD = Object.freeze({
  id: 'spithead', kind: 'dockyard', name: 'Spithead', lat: 50.5, lon: -1,
  pitch: 'The fleet anchorage in the lee of the Isle of Wight: victuallers, patrols and the Channel beyond.',
});

const PIRATE_IDS = ['port-royal', 'nassau', 'tortuga', 'sainte-marie'];
const NAVAL_IDS = ['spithead', 'boston', 'bristol', 'cadiz', 'bombay', 'madras',
  'calcutta', 'manila', 'acapulco', 'callao', 'sydney'];
const NEUTRAL_IDS = ['havana', 'lisbon', 'marseille', 'cape-town', 'zanzibar',
  'batavia', 'canton', 'nagasaki', 'valparaiso', 'rio', 'hong-kong', 'macao',
  'osaka', 'cochin', 'surat', 'colombo', 'malacca', 'hoi-an'];

export const PORT_CATEGORIES = Object.freeze({
  pirate: Object.freeze(PIRATE_IDS), naval: Object.freeze(NAVAL_IDS),
  neutral: Object.freeze(NEUTRAL_IDS),
});

const havens = LEGENDS.filter(place => PIRATE_IDS.includes(place.id));
export const SERVICE_PLACES = Object.freeze([SPITHEAD, ...havens, ...PORTS]);
const placeById = new Map(SERVICE_PLACES.map(place => [place.id, Object.freeze({ ...place })]));
const categoryById = new Map(Object.entries(PORT_CATEGORIES)
  .flatMap(([category, ids]) => ids.map(id => [id, category])));

export const NEUTRAL_TRUCE_RADIUS = 420;
const HOSTILE_ACTIONS = new Set(['fire', 'ram', 'board', 'damage']);
export const PORT_SERVICES = Object.freeze({ repair: 'repair', provisions: 'provisions', hire: 'crew',
  shipwright: 'shipwright', buy: 'buy-cargo', sell: 'sell-cargo', fish: 'settle-fish',
  survey: 'settle-survey', prize: 'sell-prize', shore: 'shore', career: 'career-board',
  fence: 'fence', prizeCourt: 'prize-court', publicMarket: 'public-market', navalAid: 'naval-aid' });
export const KNOWN_PORT_SERVICES = Object.freeze(Object.values(PORT_SERVICES));
export function prizeServiceFor(faction) {
  return faction === 'navy' ? PORT_SERVICES.prizeCourt : PORT_SERVICES.fence;
}
const COMMON = ['repair', 'provisions', 'crew', 'shipwright', 'buy-cargo', 'sell-cargo',
  'settle-fish', 'settle-survey', 'shore'];

export function servicePlace(id) { return placeById.get(id) || null; }
export function policyFor(id) {
  const place = servicePlace(id), category = categoryById.get(id);
  return place && category ? { id, category, place } : null;
}

function commissionOf(career) {
  return ['active', 'suspended', 'revoked'].includes(career?.commission)
    ? career.commission : 'active';
}

export function portAccess(id, faction = 'pirate', career = null) {
  const policy = policyFor(id);
  if (!policy) return { id, category: null, admitted: false, services: [],
    label: 'NO SERVICE', reason: 'No recognised harbour service operates here.', truce: false, home: false };
  const home = career?.home === id;
  const commission = commissionOf(career);
  let admitted = policy.category === 'neutral'
    || (policy.category === 'pirate' && faction === 'pirate')
    || (policy.category === 'naval' && faction === 'navy' && commission !== 'revoked');
  if (Array.isArray(career?.barredPorts) && career.barredPorts.includes(id)) admitted = false;
  let services = [];
  if (admitted) {
    services = [...COMMON];
    if (policy.category === 'pirate') services.push('sell-prize', 'fence');
    if (policy.category === 'naval') services.push('sell-prize', 'prize-court');
    if (policy.category === 'neutral') services.push('public-market');
    if (home || (policy.category === 'naval' && faction === 'navy')) services.push('career-board');
    if (policy.category === 'naval' && faction === 'navy' && commission === 'active') services.push('naval-aid');
  }
  const label = `${policy.category === 'pirate' ? 'PIRATE HAVEN' : policy.category === 'naval' ? 'NAVAL PORT' : 'NEUTRAL PORT'} · ${admitted ? commission === 'suspended' ? 'CONDITIONS' : 'ADMITTED' : 'REFUSED'}${home ? ' · HOME' : ''}`;
  let reason = policy.category === 'neutral'
    ? 'Both flags admitted. Truce at the quay; hostile ships may wait offshore.'
    : admitted ? home ? 'Your home command and full harbour service.' : 'Your colours are admitted for ordinary service.'
      : policy.category === 'pirate' ? 'The haven refuses the King’s colours.' : 'The regulated port refuses the Black Flag.';
  if (commission === 'suspended' && policy.category === 'naval' && admitted)
    reason = 'Basic harbour service remains; commissions and preferential aid are suspended.';
  if (career?.barredPorts?.includes(id)) reason = 'The local authority has barred this captain.';
  return { ...policy, admitted, services, label, reason, truce: policy.category === 'neutral', home };
}

export function serviceAllowed(id, faction, career, service) {
  const access = portAccess(id, faction, career);
  return { ...access, allowed: access.admitted && access.services.includes(service) };
}

function worldDistance(lat, lon, place) {
  const dLon = ((lon - place.lon + 540) % 360) - 180;
  return Math.hypot((lat - place.lat) * M_PER_DEG, dLon * M_PER_DEG);
}

export function portsFor(faction, career = null, requiredService = null) {
  return SERVICE_PLACES.filter(place => {
    const a = portAccess(place.id, faction, career);
    return a.admitted && (!requiredService || a.services.includes(requiredService));
  });
}

export function nearestAdmittedPort(lat, lon, faction, career = null, requiredService = null) {
  let best = null;
  for (const place of portsFor(faction, career, requiredService)) {
    const dist = worldDistance(lat, lon, place);
    if (!best || dist < best.dist) best = { place, haven: place, dist,
      access: portAccess(place.id, faction, career) };
  }
  return best;
}

export function truceAt(id, distance) {
  return policyFor(id)?.category === 'neutral' && Number.isFinite(distance)
    && distance <= NEUTRAL_TRUCE_RADIUS;
}

export function protectsHarbourAction(id, actorDistance, targetDistance, action) {
  const protectedAction = HOSTILE_ACTIONS.has(action)
    && (truceAt(id, actorDistance) || truceAt(id, targetDistance));
  return { allowed: !protectedAction, violation: protectedAction,
    reason: protectedAction ? 'Harbour truce: clear the marked quay before opening hostilities.' : '' };
}

export function assertPortPolicy() {
  return SERVICE_PLACES.length === 33 && placeById.size === 33 && categoryById.size === 33
    && SERVICE_PLACES.every(place => categoryById.has(place.id));
}
