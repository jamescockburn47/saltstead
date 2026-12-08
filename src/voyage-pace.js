// Voyage pace, smart encounter slowdown, Stand Watch time compression,
// and helmsman deck calls. Pure: no THREE or DOM.

import { dxWrap } from './earth.js';
import { wrapAngle } from './sailing.js';

export const WATCH_LEVELS = Object.freeze([1, 2, 4]);
export const PASS_CLEAR_R = 420;      // closer than this always slackens gait
export const BOW_SECTOR = 0.87;       // ~50 deg either side of bow = steering toward
export const WATCH_SAFE_CONTACT = 900;
export const WATCH_MIN_GAIT = 1.6;
export const STRONG_SET_MS = 0.65;

// Nearest contact distance that should actually brake open-sea travel.
// Hostiles, close hulls (< PASS_CLEAR_R), or ships the player is steering
// toward always pull the fair current down to hailing speed. Passing neutral
// traffic abeam or astern when `keepWay` is on (or > 650 m broad) won't slam
// a long ocean passage back to 1x.
export function effectiveEncounterDist(ship, contacts = [], hostileType = null, keepWay = false) {
  let nearest = Infinity;
  for (const c of contacts) {
    if (!c) continue;
    const dx = dxWrap(ship.x, c.x);
    const dz = c.z - ship.z;
    const d = Math.hypot(dx, dz);
    if (d < PASS_CLEAR_R) { nearest = Math.min(nearest, d); continue; }
    const isHostile = !!(c.hostile || (hostileType && c.type === hostileType));
    if (isHostile) { nearest = Math.min(nearest, d); continue; }
    const bearing = Math.atan2(dx, dz);
    const offBow = Math.abs(wrapAngle(bearing - ship.yaw));
    if (offBow <= BOW_SECTOR) {
      // Sailing toward this contact — brake normally.
      nearest = Math.min(nearest, d);
    } else if (!keepWay && d < 720) {
      nearest = Math.min(nearest, d);
    }
  }
  return nearest;
}

// Deliberate open-sea "Stand Watch" time scale (1x / 2x / 4x). Automatically
// drops back to 1x on storms, hazards, close contacts, or manual helm.
export function watchMultiplier(requested, ctx = {}) {
  const level = WATCH_LEVELS.includes(requested) ? requested : 1;
  if (level === 1) return 1;
  if (!ctx.course || (ctx.crew ?? 0) < 1) return 1;
  if (ctx.kraken || ctx.aground || ctx.overLand || ctx.inBattle) return 1;
  if (ctx.weatherState === 'storm') return 1;
  if ((ctx.gait ?? 1) < WATCH_MIN_GAIT) return 1;
  if ((ctx.contactDist ?? Infinity) < WATCH_SAFE_CONTACT) return 1;
  return level;
}

export function nextWatchLevel(current) {
  const idx = WATCH_LEVELS.indexOf(current);
  return WATCH_LEVELS[(idx + 1) % WATCH_LEVELS.length];
}

export function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs}h ${rem}m` : `${hrs}h`;
}

// Compute HUD badge text + subtle FOV boost for blue-water voyage feel.
export function paceReadout({
  gait = 1, watchScale = 1, shipSighted = false, keepWay = false,
  etaSeconds = null, regionName = '',
} = {}) {
  const eta = etaSeconds ? ` · ETA ${formatEta(etaSeconds)}` : '';
  const watch = watchScale > 1 ? ` · WATCH ×${watchScale}` : '';
  const region = regionName ? `${regionName.toUpperCase()} · ` : '';
  const blueFactor = Math.max(0, Math.min(1, (gait - 1.5) / 8.5));
  const fovBoost = blueFactor * 4.5 + (watchScale > 1 ? 1.5 : 0);

  if (shipSighted && !keepWay) {
    const label = gait > 1.3
      ? `SAIL HO — current slackens ×${gait.toFixed(1)}${eta}`
      : `SAIL HO — hailing speed${eta}`;
    return { visible: true, label, fovBoost, blueFactor, mode: 'encounter' };
  }
  if (shipSighted && keepWay && gait > 1.3) {
    return {
      visible: true,
      label: `${region}KEEP WAY ×${gait.toFixed(1)}${watch}${eta}`,
      fovBoost,
      blueFactor,
      mode: 'keep-way',
    };
  }
  if (gait > 1.3) {
    return {
      visible: true,
      label: `${region}BLUE WATER ×${gait.toFixed(1)}${watch}${eta}`,
      fovBoost,
      blueFactor,
      mode: 'blue-water',
    };
  }
  return { visible: false, label: '', fovBoost: 0, blueFactor: 0, mode: 'inshore' };
}

// Crisp, non-spammy helmsman deck calls on tack changes & strong current set.
export function helmAnnouncement(prev, next) {
  if (!next || !next.active) return { text: null, state: { active: false, tack: 0, strongSet: false } };
  const tack = next.tacking ? (next.tackSign >= 0 ? 1 : -1) : 0;
  const setMag = next.set ? Math.hypot(next.set.vx || 0, next.set.vz || 0) : 0;
  const strongSet = setMag >= STRONG_SET_MS;
  const state = { active: true, tack, strongSet };

  if (!prev || !prev.active) {
    if (tack !== 0) {
      return {
        text: `Helmsman: "Wind’s foul — beating upwind on the ${tack > 0 ? 'starboard' : 'port'} tack."`,
        state,
      };
    }
    return { text: null, state };
  }
  if (tack !== 0 && prev.tack !== tack) {
    const label = tack > 0 ? 'starboard' : 'port';
    const text = prev.tack === 0
      ? `Helmsman: "Headwind ahead — coming onto the ${label} tack."`
      : `Helmsman: "Ready about — tacking onto the ${label} board!"`;
    return { text, state };
  }
  if (strongSet && !prev.strongSet) {
    const name = next.currentName ? `the ${next.currentName}` : 'a strong sea-set';
    return {
      text: `Helmsman: "Feeling ${name} under her keel — holding up-current."`,
      state,
    };
  }
  return { text: null, state };
}
