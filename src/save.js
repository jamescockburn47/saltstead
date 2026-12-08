// The solo voyage save — validated snapshots stored in per-player local slots.
// snapshot/accept are pure (verify-login.mjs guards them, including the
// forward-refuse rule: never load a save from a NEWER client — invariant 3).

export const SAVE_VERSION = 1;
import { createSaveStorage } from './save-storage.js';
import { cleanName } from './captain-profile.js';
import { acceptStarter } from './starter.js';

import { acceptLog } from './shiplog.js';
import { acceptSurvey } from './survey.js';
import { SEAM_MAX } from './carpenter.js';
import { acceptCargo } from './town.js';
import { acceptPortVoyage } from './port-voyage.js';
import { acceptStory, acceptDiveCounts } from './story.js';
import { acceptStartingPort } from './starts.js';
import { acceptCaptainState } from './captain-state.js';
import { acceptCareer } from './career.js';
import { acceptSignalState } from './signal-runtime.js';
import { acceptV2State } from './voyage-v2-state.js';

const clamp01 = (v, dflt) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : dflt);

// ---- pure ----
// loot: { gold, map, lootSeed, crew, fleet, log, banked, won, hull, faction }
// — additive fields, version stays 1 (older saves simply read as a poor
// pirate with no map, no hands — the sloop sails solo — no prizes, a blank
// log, nothing in Davy Jones' vault, no legends won, the starting sloop,
// and the black flag: every save before the two services WAS a pirate).
// The passage layer's fields (docs/PASSAGE.md) are additive too: an old
// save reads as a green, unremarkable, unsurveyed ship with no name on the
// sea and nothing in the fish well.
export function snapshotSave(ship, skyT, loot = {}) {
  return {
    version: SAVE_VERSION, edition: 2,
    ship: { x: ship.x, z: ship.z, yaw: ship.yaw, trim: ship.trim },
    skyT,
    hull: typeof loot.hull === 'string' ? loot.hull : 'sloop',
    faction: loot.faction === 'navy' ? 'navy' : 'pirate',
    startingPort: acceptStartingPort(loot.startingPort),
    captainName: cleanName(loot.captainName, 24) || null,
    shipName: cleanName(loot.shipName, 32) || null,
    // battle damage rides the save: a refresh must never repair her (the
    // two-stage wreck rule in combat.js has teeth only if crippled persists)
    dmgRig: clamp01(loot.dmgRig, 1),
    dmgHull: clamp01(loot.dmgHull, 1),
    crippled: !!loot.crippled,
    gold: loot.gold || 0,
    map: loot.map || null,
    lootSeed: loot.lootSeed || 1,
    crew: loot.crew ?? 0,
    crewExperience: clamp01(loot.crewExperience, 0),
    fleet: loot.fleet || 0,
    log: Array.isArray(loot.log) ? loot.log : [],
    banked: loot.banked || 0,           // consigned to the Locker, forever
    won: Array.isArray(loot.won) ? loot.won : [], // one-shot legends claimed
    anchorDown: !!loot.anchorDown,      // riding to her anchor when saved
    heat: clamp01(loot.heat, 0),        // how loudly the sea talks about you
    gunnery: clamp01(loot.gunnery, 0),  // the drilled crews' edge
    morale: clamp01(loot.morale, 0.7),  // the ship's temper
    fishCatch: loot.fishCatch || 0,     // the well, sold at the next port
    seamWear: Number.isFinite(loot.seamWear) ? Math.max(0, loot.seamWear) : 0,
    seamsOpen: loot.seamsOpen || 0,     // seams weeping below decks
    surveyed: Array.isArray(loot.surveyed) ? loot.surveyed : [],
    surveySold: loot.surveySold || 0,   // cells already paid for
    bests: loot.bests || null,          // the brag sheet's record passage
    savedAt: Date.now(),
    cargo: acceptCargo(loot.cargo),
    portVoyage: acceptPortVoyage(loot.portVoyage),
    starter: acceptStarter(loot.starter),
    story: acceptStory(loot.story, loot.won),
    diveCounts: acceptDiveCounts(loot.diveCounts),
    captaincy: acceptCaptainState(loot.captaincy, {hullId:loot.hull,crew:loot.crew}),
    career: acceptCareer(loot.career,loot.faction),
    signals: acceptSignalState(loot.signals), v2: acceptV2State(loot.v2),
    checkpoint: acceptVoyage(loot.checkpoint),
    checkpointName: typeof loot.checkpointName === 'string' ? loot.checkpointName.slice(0, 80) : 'Voyage departure',
    checkpointReturn: !!loot.checkpointReturn,
    relics: Array.isArray(loot.relics) ? loot.relics.filter(x => typeof x === 'string').slice(0, 16) : [],
    mythRumours: loot.mythRumours && typeof loot.mythRumours === 'object' ? loot.mythRumours : {},
    portMemory: loot.portMemory && typeof loot.portMemory === 'object' ? loot.portMemory : {},
    crewTraits: Array.isArray(loot.crewTraits) ? loot.crewTraits.filter(x => typeof x === 'string').slice(0, 24) : [],
  };
}

// null unless the meta is a well-formed save THIS client can carry
function acceptVoyage(meta) {
  if (!meta || typeof meta !== 'object') return null;
  if (typeof meta.version !== 'number' || meta.version > SAVE_VERSION) return null;
  const s = meta.ship;
  if (!s || ![s.x, s.z, s.yaw, s.trim].every(Number.isFinite)) return null;
  const m = meta.map;
  const mapOK = m && Number.isFinite(m.lat) && Number.isFinite(m.lon) && Number.isFinite(m.seed);
  return {
    version: meta.version, edition: meta.edition === 2 ? 2 : 1,
    ship: { x: s.x, z: s.z, yaw: s.yaw, trim: Math.max(0, Math.min(1, s.trim)) },
    skyT: Number.isFinite(meta.skyT) ? meta.skyT : 0,
    // the hull id is vetted by the shipyard on load (hullById falls back to
    // the sloop) — the save only promises a short string
    hull: typeof meta.hull === 'string' ? meta.hull.slice(0, 16) : 'sloop',
    faction: meta.faction === 'navy' ? 'navy' : 'pirate',
    startingPort: acceptStartingPort(meta.startingPort),
    captainName: cleanName(meta.captainName, 24) || null,
    shipName: cleanName(meta.shipName, 32) || null,
    dmgRig: clamp01(meta.dmgRig, 1),
    dmgHull: clamp01(meta.dmgHull, 1),
    crippled: !!meta.crippled,
    gold: Number.isFinite(meta.gold) && meta.gold >= 0 ? Math.round(meta.gold) : 0,
    map: mapOK ? { seed: m.seed, lat: m.lat, lon: m.lon } : null,
    lootSeed: Number.isFinite(meta.lootSeed) && meta.lootSeed >= 1 ? meta.lootSeed : 1,
    crew: Number.isFinite(meta.crew) && meta.crew >= 0 ? Math.round(meta.crew) : 0,
    crewExperience: clamp01(meta.crewExperience, 0),
    fleet: Number.isFinite(meta.fleet) && meta.fleet >= 0 ? Math.min(3, Math.round(meta.fleet)) : 0,
    log: acceptLog(meta.log),
    banked: Number.isFinite(meta.banked) && meta.banked >= 0 ? Math.round(meta.banked) : 0,
    won: Array.isArray(meta.won) ? meta.won.filter((w) => typeof w === 'string').slice(0, 32) : [],
    anchorDown: !!meta.anchorDown,
    heat: clamp01(meta.heat, 0),
    gunnery: clamp01(meta.gunnery, 0),
    morale: clamp01(meta.morale, 0.7),
    fishCatch: Number.isFinite(meta.fishCatch) && meta.fishCatch >= 0 ? Math.round(meta.fishCatch) : 0,
    seamWear: Number.isFinite(meta.seamWear) && meta.seamWear >= 0 ? meta.seamWear : 0,
    seamsOpen: Number.isFinite(meta.seamsOpen)
      ? Math.max(0, Math.min(SEAM_MAX, Math.round(meta.seamsOpen))) : 0,
    surveyed: acceptSurvey(meta.surveyed),
    surveySold: Number.isFinite(meta.surveySold) && meta.surveySold >= 0
      ? Math.round(meta.surveySold) : 0,
    bests: (meta.bests && Number.isFinite(meta.bests.kmMin) && Number.isFinite(meta.bests.km)
      && Number.isFinite(meta.bests.min))
      ? { kmMin: meta.bests.kmMin, km: meta.bests.km, min: meta.bests.min } : null,
    captaincy: acceptCaptainState(meta.captaincy, {hullId:meta.hull,crew:meta.crew}),
    career: acceptCareer(meta.career,meta.faction),
    signals: acceptSignalState(meta.signals), v2: acceptV2State(meta.v2),
    savedAt: meta.savedAt || 0,
    cargo: acceptCargo(meta.cargo),
    portVoyage: acceptPortVoyage(meta.portVoyage),
    starter: acceptStarter(meta.starter),
    story: acceptStory(meta.story, meta.won),
    diveCounts: acceptDiveCounts(meta.diveCounts),
    relics: Array.isArray(meta.relics) ? meta.relics.filter(x => typeof x === 'string').slice(0, 16) : [],
    mythRumours: meta.mythRumours && typeof meta.mythRumours === 'object' ? meta.mythRumours : {},
    portMemory: meta.portMemory && typeof meta.portMemory === 'object' ? meta.portMemory : {},
    crewTraits: Array.isArray(meta.crewTraits) ? meta.crewTraits.filter(x => typeof x === 'string').slice(0, 24) : [],
  };
}

export function acceptSave(meta) {
  const voyage = acceptVoyage(meta);
  return voyage && { ...voyage, checkpoint: acceptVoyage(meta.checkpoint),
    checkpointReturn: !!meta.checkpointReturn,
    checkpointName: typeof meta.checkpointName === 'string' ? meta.checkpointName.slice(0, 80) : 'Voyage departure' };
}

// ---- IndexedDB plumbing (browser only) ----
const storage = createSaveStorage();
export const configureSaveSlot = (auth, options) => storage.configure(auth, options);
export const saveGame = meta => storage.save(meta);
export const clearSave = () => storage.clear();
export async function loadGame() {
  const raw = await storage.load();
  return raw?.edition === 2 ? acceptSave(raw) : null; // V2 is a fresh career boundary.
}
export async function hasSave() { return (await loadGame()) !== null; }
