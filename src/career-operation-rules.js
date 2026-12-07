// Pure operation fixtures, destination selection and terminal-failure policy.
import { portsFor } from './port-policy.js';
import { latLonToWorld, dxWrap } from './earth.js';

const SCENARIOS = Object.freeze({
  'pirate-first-prize': [['target', 'trader', 'coaster', { hull: .85, rig: .35 }]],
  'pirate-haven-stores': [['target', 'trader', 'supply-trader']],
  'pirate-bluewater-prize': [['target', 'indiaman', 'indiaman'], ['guard', 'navy', 'navy-patrol']],
  'pirate-break-blockade': [['target', 'trader', 'supply-trader'], ['blockader', 'navy', 'navy-corvette'], ['blockader', 'navy', 'navy-patrol']],
  'pirate-capstone': [['flagship', 'navy', 'navy-corvette'], ['guard', 'navy', 'navy-patrol'], ['guard', 'navy', 'navy-patrol']],
  'navy-first-passage': [['escort', 'trader', 'coaster'], ['hostile', 'raider', 'pirate-cutter']],
  'navy-local-patrol': [['hostile', 'raider', 'pirate-cutter']],
  'navy-relief-cruise': [['responder', 'navy', 'navy-storeship']],
  'navy-convoy-command': [['escort', 'trader', 'coaster'], ['escort', 'trader', 'supply-trader'],
    ['hostile', 'raider', 'pirate-cutter'], ['hostile', 'raider', 'raider-brig']],
  'navy-capstone': [['flagship', 'raider', 'raider-brig'], ['hostile', 'raider', 'pirate-cutter'],
    ['hostile', 'raider', 'raider-brig'], ['escort', 'trader', 'indiaman']],
});
const INTENTS = { target: 'evade-player', guard: 'defend-target', blockader: 'pursue-player',
  escort: 'follow-player', hostile: 'pursue-player', responder: 'rendezvous-player', flagship: 'pursue-player' };
const RELIEF_DESTINATIONS = Object.freeze({
  spithead: 'boston', boston: 'havana', bombay: 'malacca', sydney: 'batavia',
});

const specFor = (op, id) => op.spawns.find(spec => spec.id === id);
const subjectIn = (op, event, roles) => roles.includes(specFor(op,
  event.targetId || event.responderId)?.role);

export function scenarioFor(missionId) { return SCENARIOS[missionId] || []; }
export function operationRadius(missionId) {
  return ['pirate-bluewater-prize', 'navy-relief-cruise'].includes(missionId) ? 1500 : 620;
}
export function intentForRole(role) { return INTENTS[role] || null; }

export function chooseReliefDestination(career, origin) {
  const candidates = portsFor(career.faction, career, 'provisions').filter(place => place.id !== career.home);
  const commissioned = candidates.find(place => place.id === RELIEF_DESTINATIONS[career.home]);
  const ordered = commissioned ? [commissioned, ...candidates.filter(place => place !== commissioned)] : candidates;
  return ordered
    .map(place => { const p = latLonToWorld(place.lat, place.lon); return { place,
      distance: Math.hypot(dxWrap(origin.x, p.x), origin.z - p.z) }; })
    .filter(row => row.distance >= 2500)
    .sort((a, b) => (a.place === commissioned ? -1 : b.place === commissioned ? 1 : 0)
      || a.distance - b.distance || a.place.id.localeCompare(b.place.id))
    .map(({ place }) => ({ portId: place.id, name: place.name, lat: place.lat, lon: place.lon }))[0] || null;
}

export function validOperationOutcome(op, event) {
  switch (event.type) {
    case 'prize-delivered': return subjectIn(op, event, ['target', 'flagship']);
    case 'stores-secured': case 'stores-delivered': return subjectIn(op, event, ['target']);
    case 'support-transfer': return subjectIn(op, event, ['responder']);
    case 'hostile-defeated': return subjectIn(op, event, ['hostile', 'blockader', 'guard', 'flagship']);
    case 'squadron-defeated': return Array.isArray(event.targetIds) && event.targetIds.length >= 3
      && event.targetIds.every(id => ['hostile', 'flagship'].includes(specFor(op, id)?.role));
    case 'escort-arrived': return Array.isArray(event.escortIds) && event.escortIds.length >= event.protectedCount
      && event.escortIds.every(id => specFor(op, id)?.role === 'escort');
    case 'route-completed': return op.missionId !== 'pirate-break-blockade'
      || specFor(op, event.cargoSourceId)?.role === 'target';
    case 'crew-rescued': return Array.isArray(event.rescuedFrom) && event.rescuedFrom.some(row =>
      Number(row?.count) > 0 && !!specFor(op, row.sourceId));
    case 'rescue-arrived': return event.operationSource === true;
    case 'research-resolved': return true;
    default: return false;
  }
}

export function operationFailure(career, op, sunk = new Set(), ctx = {}) {
  const progress = new Set(career.progress[op.missionId] || []);
  const looted = ctx?.looted instanceof Set ? ctx.looted : new Set();
  const allGone = wanted => { const ships = op.spawns.filter(s => wanted.includes(s.role));
    return ships.length > 0 && ships.every(s => op.resolved.includes(s.id) || sunk.has(s.id)); };
  const allSunk = wanted => { const ships = op.spawns.filter(s => wanted.includes(s.role));
    return ships.length > 0 && ships.every(s => sunk.has(s.id)); };
  const allUnavailable = wanted => { const ships = op.spawns.filter(s => wanted.includes(s.role));
    return ships.length > 0 && ships.every(s => op.resolved.includes(s.id) || sunk.has(s.id) || looted.has(s.id)); };
  if (['navy-first-passage', 'navy-convoy-command', 'navy-capstone'].includes(op.missionId)
    && op.metrics.losses.length) return 'A protected operation ship was lost.';
  if (['pirate-first-prize', 'pirate-haven-stores', 'pirate-bluewater-prize', 'pirate-break-blockade', 'pirate-capstone'].includes(op.missionId)
    && allSunk(['target', 'flagship'])) return 'The required prize or stores vessel was lost.';
  if (op.missionId === 'pirate-haven-stores' && allUnavailable(['target']) && (op.metrics?.cargo || 0) < 4)
    return 'The supply vessel was lost or yielded insufficient stores for the haven.';
  if (op.missionId === 'pirate-break-blockade' && allUnavailable(['target']) && (op.metrics?.cargo || 0) < 12)
    return 'The blockade supply ship was lost before sufficient stores were secured.';
  if (['pirate-first-prize', 'pirate-bluewater-prize', 'pirate-capstone'].includes(op.missionId) && Array.isArray(ctx?.prizes)) {
    const subjects = op.spawns.filter(s => ['target', 'flagship'].includes(s.role));
    const held = new Set([...ctx.prizes.map(p => p?.targetId || p?.id), ctx.pendingPrize?.targetId || ctx.pendingPrize?.id].filter(Boolean));
    if (subjects.length > 0 && subjects.every(s => sunk.has(s.id) || looted.has(s.id)) && !subjects.some(s => held.has(s.id)))
      return 'The required prize vessel was lost or disposed of away from home.';
  }
  if (op.missionId === 'navy-local-patrol' && !progress.has('lawful-quarry') && allGone(['hostile']))
    return 'The lawful quarry was lost before your command made a material contribution.';
  if (op.missionId === 'navy-local-patrol' && progress.has('lawful-quarry') && !progress.has('survivors')
    && allUnavailable(['hostile']) && (op.metrics?.rescued || 0) < 2 && ctx?.operationSwimmers === 0)
    return 'No surviving crew from the operation remained to recover.';
  if (op.missionId === 'navy-relief-cruise' && !progress.has('physical-transfer') && allGone(['responder']))
    return 'The commissioned storeship was lost before the transfer.';
  if (op.missionId === 'navy-convoy-command' && !progress.has('attack-broken') && allGone(['hostile']))
    return 'The attacking force was lost before your command made a material contribution.';
  if (op.missionId === 'navy-capstone' && !progress.has('squadron-broken')
    && allGone(['hostile', 'flagship'])) return 'The squadron was lost before your command broke it.';
  if (op.missionId === 'navy-capstone' && progress.has('squadron-broken') && !progress.has('people-home')
    && allUnavailable(['hostile', 'flagship']) && (op.metrics?.rescued || 0) < 1 && ctx?.operationSwimmers === 0)
    return 'No surviving crew from the broken squadron remained to recover.';
  return '';
}
