// Career operations. Requirements accept committed sea outcomes, never visits or time alone.
const req = (key, text, test) => Object.freeze({ key, text, test });
const isId = event => typeof event?.eventId === 'string' && event.eventId.length > 0;
const atHome = (event, career) => event.portId === career.home;
const classIn = (event, classes) => classes.includes(event.targetClass);

const PIRATE = [
  {
    id: 'pirate-first-prize', stage: 'First command', name: 'A Prize for the Compact',
    briefing: 'A limping coaster is reported off home. Slow her with chain, board her and bring her into your haven.',
    requirements: [req('prize-home', 'Deliver an afloat coastal prize to your home haven.', (e, c) =>
      isId(e) && e.type === 'prize-delivered' && atHome(e, c) && e.capturedAtSea === true
      && e.afloat === true && ['coaster', 'trader', 'supply'].includes(e.targetRole))],
    reward: { gold: 300, standing: 0 }, unlock: 'brig',
  },
  {
    id: 'pirate-haven-stores', stage: 'Independent captain', name: 'Keep the Haven Fed',
    briefing: 'Secure stores at sea and land them at home; buying them ashore does not answer.',
    requirements: [req('stores-home', 'Land captured, salvaged or caught stores at home.', (e, c) =>
      isId(e) && e.type === 'stores-delivered' && atHome(e, c) && e.amount >= 4
      && e.acquiredAtSea === true && ['capture', 'salvage', 'fishing'].includes(e.source))],
    reward: { gold: 500, standing: 0 }, unlock: 'corvette',
  },
  {
    id: 'pirate-bluewater-prize', stage: 'Expedition captain', name: 'The Long Prize',
    briefing: 'Bring home an ocean-going prize from beyond the haven’s local waters.',
    requirements: [req('ocean-prize', 'Deliver an ocean-going brig or Indiaman afloat.', (e, c) =>
      isId(e) && e.type === 'prize-delivered' && atHome(e, c) && e.capturedAtSea === true
      && e.afloat === true && e.offshoreDistance >= 1200
      && (e.targetRole === 'indiaman' || classIn(e, ['brig', 'corvette', 'frigate'])))],
    reward: { gold: 900, standing: 0 }, unlock: 'frigate',
  },
  {
    id: 'pirate-break-blockade', stage: 'Established command', name: 'Break the Ring',
    briefing: 'Run useful cargo home through an active pursuit. The haven needs what arrives.',
    requirements: [req('blockade-run', 'Reach home pursued, after contact, with 12 sea-won stores delivered.', (e, c) =>
      isId(e) && e.type === 'route-completed' && atHome(e, c) && e.pursued === true
      && e.hostileContact === true && e.deliveredCargo >= 12 && e.acquiredAtSea === true
      && typeof e.cargoSourceId === 'string' && e.sailedDistance >= 1200)],
    reward: { gold: 1500, standing: 0 }, unlock: null,
  },
  {
    id: 'pirate-capstone', stage: 'Master of a region', name: 'Take the King’s Standard',
    briefing: 'Capture the named squadron flagship and bring the hull home under prize crew.',
    requirements: [req('flagship-home', 'Deliver the named naval flagship afloat to your haven.', (e, c) =>
      isId(e) && e.type === 'prize-delivered' && atHome(e, c) && e.namedFlagship === true
      && e.targetFaction === 'navy' && e.capturedAtSea === true && e.afloat === true)],
    reward: { gold: 3000, standing: 0 }, unlock: 'galleon', capstone: true,
  },
];

const NAVY = [
  {
    id: 'navy-first-passage', stage: 'First command', name: 'Bring Her Through',
    briefing: 'Escort protected trade through real hostile contact and into an admitted port.',
    requirements: [req('merchant-arrived', 'Bring a threatened merchant safely into harbour.', e =>
      isId(e) && e.type === 'escort-arrived' && e.protectedCount >= 1
      && e.hostileContact === true && e.losses === 0 && e.playerPresent === true)],
    reward: { gold: 250, standing: 8 }, unlock: 'brig',
  },
  {
    id: 'navy-local-patrol', stage: 'Independent captain', name: 'Clear the Passage',
    briefing: 'Defeat lawful pirate quarry and recover people left in the water.',
    requirements: [
      req('lawful-quarry', 'Contribute materially to defeating a pirate vessel.', e => isId(e)
        && e.type === 'hostile-defeated' && e.targetFaction === 'pirate'
        && e.lawful === true && (e.contribution >= .25 || e.commandedAssistance === true)),
      req('survivors', 'Recover at least two people from danger at sea.', e => isId(e)
        && e.type === 'crew-rescued' && e.count >= 2 && e.fromDanger === true
        && e.operationSource === true),
    ],
    reward: { gold: 500, standing: 10 }, unlock: 'corvette',
  },
  {
    id: 'navy-relief-cruise', stage: 'Expedition captain', name: 'Orders Beyond Support',
    briefing: 'Resolve the sailing question, carry the commissioned passage to its named destination and receive real stores.',
    requirements: [
      req('research', 'Resolve the commissioned research question from observed evidence.', e =>
        isId(e) && e.type === 'research-resolved' && e.resolutionId && e.observedAtSea === true),
      req('offshore-leg', 'Complete the commissioned offshore route.', e =>
        isId(e) && e.type === 'route-completed' && e.commissioned === true
        && e.destinationReached === true && e.sailedDistance >= 2500),
      req('physical-transfer', 'Receive an acknowledged, completed transfer from a real ship.', e =>
        isId(e) && e.type === 'support-transfer' && e.responderId && e.amount > 0
        && e.goodsMoved === true && e.completed === true),
    ],
    reward: { gold: 900, standing: 12 }, unlock: 'frigate',
  },
  {
    id: 'navy-convoy-command', stage: 'Established command', name: 'The Whole Convoy',
    briefing: 'Bring a threatened group through intact and help defeat the force sent against it.',
    requirements: [
      req('convoy-arrived', 'Bring at least two protected ships in with no losses.', e => isId(e)
        && e.type === 'escort-arrived' && e.protectedCount >= 2 && e.hostileContact === true && e.losses === 0),
      req('attack-broken', 'Materially defeat the convoy’s lawful attackers.', e => isId(e)
        && e.type === 'hostile-defeated' && e.missionForce === true && e.lawful === true
        && (e.contribution >= .25 || e.commandedAssistance === true)),
    ],
    reward: { gold: 1500, standing: 14 }, unlock: null,
  },
  {
    id: 'navy-capstone', stage: 'Master of a region', name: 'Break the Black Squadron',
    briefing: 'Defeat the named pirate squadron and bring its victims safely home.',
    requirements: [
      req('squadron-broken', 'Defeat the named flagship and at least three hostile hulls.', e => isId(e)
        && e.type === 'squadron-defeated' && e.namedFlagship === true && e.targetFaction === 'pirate'
        && e.hostilesDefeated >= 3 && (e.playerContribution >= .25 || e.commandedAssistance === true)),
      req('people-home', 'Return rescued crews and protected ships to harbour.', e => isId(e)
        && e.type === 'rescue-arrived' && e.rescuedCrews >= 1 && e.protectedCount >= 1
        && e.losses === 0 && e.operationSource === true),
    ],
    reward: { gold: 3000, standing: 18 }, unlock: 'galleon', capstone: true,
  },
];

export const CAREER_MISSIONS = Object.freeze([...PIRATE, ...NAVY].map(m => Object.freeze({
  ...m, requirements: Object.freeze(m.requirements), reward: Object.freeze(m.reward),
})));
export function missionsFor(faction) { return faction === 'navy' ? NAVY : PIRATE; }
export function missionById(id) { return CAREER_MISSIONS.find(m => m.id === id) || null; }
