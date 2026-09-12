// The solo voyage save — Moorstead's one-slot IndexedDB structure, ported.
// snapshot/accept are pure (verify-login.mjs guards them, including the
// forward-refuse rule: never load a save from a NEWER client — invariant 3).

export const SAVE_VERSION = 1;
const DB = 'saltstead', STORE = 'meta', KEY = 'game';

import { acceptLog } from './shiplog.js';
import { acceptSurvey } from './survey.js';
import { SEAM_MAX } from './carpenter.js';
import { acceptCargo } from './town.js';
import { acceptPortVoyage } from './port-voyage.js';
import { acceptStory, acceptDiveCounts } from './story.js';
import { acceptStartingPort } from './starts.js';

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
    version: SAVE_VERSION,
    ship: { x: ship.x, z: ship.z, yaw: ship.yaw, trim: ship.trim },
    skyT,
    hull: typeof loot.hull === 'string' ? loot.hull : 'sloop',
    faction: loot.faction === 'navy' ? 'navy' : 'pirate',
    startingPort: acceptStartingPort(loot.startingPort),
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
    story: acceptStory(loot.story, loot.won),
    diveCounts: acceptDiveCounts(loot.diveCounts),
    checkpoint: acceptVoyage(loot.checkpoint),
    checkpointName: typeof loot.checkpointName === 'string' ? loot.checkpointName.slice(0, 80) : 'Voyage departure',
    checkpointReturn: !!loot.checkpointReturn,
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
    version: meta.version,
    ship: { x: s.x, z: s.z, yaw: s.yaw, trim: Math.max(0, Math.min(1, s.trim)) },
    skyT: Number.isFinite(meta.skyT) ? meta.skyT : 0,
    // the hull id is vetted by the shipyard on load (hullById falls back to
    // the sloop) — the save only promises a short string
    hull: typeof meta.hull === 'string' ? meta.hull.slice(0, 16) : 'sloop',
    faction: meta.faction === 'navy' ? 'navy' : 'pirate',
    startingPort: acceptStartingPort(meta.startingPort),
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
    savedAt: meta.savedAt || 0,
    cargo: acceptCargo(meta.cargo),
    portVoyage: acceptPortVoyage(meta.portVoyage),
    story: acceptStory(meta.story, meta.won),
    diveCounts: acceptDiveCounts(meta.diveCounts),
  };
}

export function acceptSave(meta) {
  const voyage = acceptVoyage(meta);
  return voyage && { ...voyage, checkpoint: acceptVoyage(meta.checkpoint),
    checkpointReturn: !!meta.checkpointReturn,
    checkpointName: typeof meta.checkpointName === 'string' ? meta.checkpointName.slice(0, 80) : 'Voyage departure' };
}

// ---- IndexedDB plumbing (browser only) ----
function openDB() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}

let writeQueue = Promise.resolve();
export function saveGame(meta) {
  const copy = structuredClone(meta);
  const write = writeQueue.then(() => writeGame(copy));
  // Keep the queue usable after a failed write; callers still receive rejection.
  writeQueue = write.catch(() => undefined);
  return write;
}
async function writeGame(meta) {
  const db = await openDB();
  await new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(meta, KEY);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
  db.close();
}

export async function loadGame() {
  const db = await openDB();
  const meta = await new Promise((res, rej) => {
    const rq = db.transaction(STORE).objectStore(STORE).get(KEY);
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
  db.close();
  return acceptSave(meta);
}

export async function hasSave() { return (await loadGame()) !== null; }

export async function clearSave() {
  const db = await openDB();
  await new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(KEY);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
  db.close();
}
