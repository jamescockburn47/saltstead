// The two flags — pure, no THREE, no DOM. verify-faction.mjs guards it.
//
// The player chooses a side at the title screen and the whole sea reads
// differently for it (DESIGN.md: the world is an instrument — so is your
// flag). The two advantages are DELIBERATELY different in kind:
//
//   PIRATE — the individual edge. A lawless hull sails leaner and hungrier:
//     faster than her rated class, and a stripped prize bleeds richer. She
//     answers to nobody — and nobody comes when she whistles.
//
//   NAVY — the institutional edge. Her rated speed is her rated speed and
//     the prize court takes its accounting, while real observed patrols can
//     answer period signals and physically approach a lawful quarry.
//
// Attitude matrix: what each sail on the lanes does about the player.
import { dxWrap } from './earth.js';

export const FACTIONS = {
  pirate: {
    id: 'pirate',
    name: 'the Brethren of the Coast',
    tag: 'the Black Flag',
    speedMult: 1.12,    // the individual edge: she outsails her own class
    plunderMult: 1.3,   // and strips a prize to her bones
    hostileType: 'navy', // who works their guns at the sight of her
    flag: 'black',
  },
  navy: {
    id: 'navy',
    name: 'the Royal Navy',
    tag: "the King's Colours",
    speedMult: 1.0,
    plunderMult: 1.0,
    hostileType: 'raider',
    flag: 'ensign',
    signalRange: 3200,  // the prearranged day hoist's useful visual range
    signalMax: 1,       // one real contacted ship answers one request
  },
};

export function factionOf(id) {
  return FACTIONS[id] || FACTIONS.pirate;
}

// what a merchant TYPE does about the player's flag: 'hunt' | 'flee' | 'neutral'.
// Pirate: honest trade runs, the King's corvettes hunt, a rival black flag
// keeps her own counsel. Navy: the lanes sail easy under your protection —
// only the raiders fight.
export function attitude(type, factionId) {
  if (factionId === 'navy') {
    return type === 'raider' ? 'hunt' : 'neutral';
  }
  // the black flag (and any unknown id falls back to it)
  if (type === 'navy') return 'hunt';
  if (type === 'raider' || type === 'derelict') return 'neutral';
  return 'flee';
}

// may the player board this type? A pirate boards ANYTHING she can lay
// alongside. The navy boards her lawful quarry: pirates, and dead ships
// under salvage law — never the honest trade she exists to protect.
export function canBoardType(type, factionId) {
  if (factionId !== 'navy') return true;
  return type === 'raider' || type === 'derelict';
}

export function trafficFaction(type) {
  if (type === 'navy') return 'navy';
  if (type === 'raider') return 'pirate';
  if (type === 'trader' || type === 'indiaman') return 'merchant';
  return 'none';
}

// Naval cooperation never turns protection into piracy. Career standing can
// further refuse support through `eligible`, but cannot make trade a target.
export function canSupportTarget(target, innerTruce = false, eligible = true) {
  if (!eligible || innerTruce || !target) return false;
  return trafficFaction(target.type) === 'pirate' && target.observed === true;
}

// where a fresh voyage begins — each side weighs anchor in its OWN home
// waters: the black flag off Port Royal (the pirate republic's harbour),
// the King's commission at SPITHEAD — the fleet anchorage in the lee of
// the Isle of Wight, the most Royal Navy water on earth. (NOT the Bristol
// Channel: when Spithead was chosen the dragons-wales zone reached it, and
// a stooping dragon is the wrong welcome for a fresh captain — the zone is
// since confined to the Irish Sea (legendfx ZONE_C), but Spithead is the
// better anchorage regardless.) yaw is the bow's opening heading (0 =
// south; pirate 0.5 faces the Jamaican coast, navy 4.7 points her west
// down the Channel toward open water).
export function homeAnchorage(factionId) {
  return factionId === 'navy'
    ? { name: 'Spithead', lat: 50.5, lon: -1.0, yaw: 4.7 }
    : { name: 'Port Royal', lat: 17.85, lon: -76.9, yaw: 0.5 };
}

// Compatibility query for older callers: only observed navy sails can answer,
// and an empty sea never creates an informed responder.
export function signalAnswer(sails, px, pz, range, max) {
  const near = sails
    .filter((s) => s.type === 'navy' && s.observed === true && s.visible === true
      && s.lineClear !== false)
    .map((s) => ({ id: s.id, d: Math.hypot(dxWrap(px, s.x), s.z - pz) }))
    .filter((s) => s.d <= range)
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((s) => s.id);
  return { converge: near, spawn: false };
}

// Retained as a compatibility export while callers move to SignalRuntime.
// A signal has no right to invent a ship or a berth.
export function escortBerth() { return null; }
