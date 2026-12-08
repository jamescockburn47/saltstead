// Shipping-lane heat, harbour-approach traffic, and deterministic multi-ship
// sea dramas (escorted convoys, active raider chases, distressed hulls).
// Pure: no THREE or DOM.

import { unit2 } from './noise.js';
import { worldToLatLon, latLonToWorld, isLand, coastDistGame, dxWrap, wrapX } from './earth.js';
import { nearestLanePoint } from './lanes.js';
import { PORTS } from './ports.js';
import { CELL } from './merchants.js';
import { inZone, DERELICT_ZONES } from './legendfx.js';
import { initialTrafficState, profileFor } from './traffic-profile.js';

const PORT_WORLDS = PORTS.map((p) => ({ id: p.id, kind: p.kind, ...latLonToWorld(p.lat, p.lon) }));

export const HARBOUR_BUSY_R = 5200; // game m around a port with lively coastal traffic

// Classify a world cell by proximity to ports & shipping lanes.
export function trafficZoneAt(x, z) {
  let nearPortDist = Infinity;
  let nearPortId = null;
  for (const p of PORT_WORLDS) {
    const d = Math.hypot(dxWrap(x, p.x), z - p.z);
    if (d < nearPortDist) { nearPortDist = d; nearPortId = p.id; }
  }
  const lp = nearestLanePoint(x, z);
  const onLane = !!(lp && lp.dist < lp.width * 1.15);
  const isChoke = !!(lp && lp.choke && lp.dist < lp.width * 1.3);
  if (nearPortDist < HARBOUR_BUSY_R) {
    return { band: 'harbour-approach', nearPortId, nearPortDist, onLane, isChoke, laneYaw: lp?.tangent ?? 0 };
  }
  if (isChoke) {
    return { band: 'chokepoint', nearPortId, nearPortDist, onLane: true, isChoke: true, laneYaw: lp?.tangent ?? 0 };
  }
  if (onLane) {
    return { band: 'trade-corridor', nearPortId, nearPortDist, onLane: true, isChoke: false, laneYaw: lp?.tangent ?? 0 };
  }
  return { band: 'deep-blue', nearPortId, nearPortDist, onLane: false, isChoke: false, laneYaw: 0 };
}

function safeSeaPoint(cx, cz, salt) {
  for (let a = 0; a < 6; a++) {
    const x = wrapX((cx + 0.14 + 0.72 * unit2(cx * 3.1 + salt + a * 53, cz * 1.9 + a * 17)) * CELL);
    const z = (cz + 0.14 + 0.72 * unit2(cx * 2.3 + a * 41, cz * 4.7 + salt + a * 29)) * CELL;
    const ll = worldToLatLon(x, z);
    if (!isLand(ll.lat, ll.lon) && coastDistGame(ll.lat, ll.lon) >= 750) {
      if (DERELICT_ZONES.some((zid) => inZone(ll.lat, ll.lon, zid))) return null;
      return { x, z, ll };
    }
  }
  return null;
}

function makeHull(id, type, requestedProfile, x, z, yaw, extra = {}) {
  const identity = initialTrafficState(id, type, requestedProfile);
  const profile = profileFor({ id, type, profile: identity.profile });
  return {
    id,
    type,
    role: type === 'navy' ? 'patrol' : type === 'raider' ? 'lurk' : 'traffic',
    x: wrapX(x),
    z,
    yaw,
    speed: profile.sailing.cruise,
    looted: false,
    routed: false,
    purse: extra.purse ?? Math.round((80 + unit2(x * 0.013, z * 0.017) * 200) * (type === 'indiaman' ? 3 : 1.2)),
    ...identity,
    ...extra,
  };
}

// Deterministic harbour-approach extras + paired sea dramas for one world cell.
export function cellDramas(cx, cz) {
  const center = { x: wrapX((cx + 0.5) * CELL), z: (cz + 0.5) * CELL };
  const zone = trafficZoneAt(center.x, center.z);
  const out = [];
  const roll = unit2(cx * 11.7 + 3.3, cz * 19.3 + 7.1);

  // 1. Busy harbour approaches: add 2 lively local coasters/packets near ports.
  if (zone.band === 'harbour-approach') {
    for (let i = 0; i < 2; i++) {
      const pt = safeSeaPoint(cx, cz, 400 + i * 71);
      if (!pt) continue;
      const yaw = zone.laneYaw + (unit2(cx + i * 9, cz + i * 13) - 0.5) * 0.8;
      const prof = i === 0 ? 'coaster' : 'packet';
      out.push(makeHull(`hb-${cx}-${cz}-${i}`, 'trader', prof, pt.x, pt.z, yaw, {
        drama: 'approach', cargoDeck: true,
      }));
    }
  }

  // 2. Trade corridors & chokepoints: spawn one signature multi-ship drama.
  if ((zone.band === 'trade-corridor' || zone.band === 'chokepoint') && roll < 0.72) {
    const pt = safeSeaPoint(cx, cz, 811);
    if (!pt) return out;
    const yaw = zone.laneYaw || unit2(cx * 5.1, cz * 8.3) * Math.PI * 2;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const sx = fz, sz = -fx;

    if (roll < 0.28) {
      // Escorted Convoy: rich East Indiaman + Naval Corvette escort on her beam.
      const cid = `convoy-${cx}-${cz}`;
      out.push(makeHull(`${cid}:target:lead`, 'indiaman', 'indiaman', pt.x, pt.z, yaw, {
        drama: 'convoy', convoyId: cid, cargoDeck: true, purse: 620 + Math.round(unit2(cx, cz) * 320),
      }));
      out.push(makeHull(`${cid}:escort:1`, 'navy', 'navy-corvette',
        pt.x + sx * 95 - fx * 35, pt.z + sz * 95 - fz * 35, yaw, {
          drama: 'convoy-escort', convoyId: cid,
          supportIntent: { mode: 'defend-target', operationId: cid },
        }));
    } else if (roll < 0.54) {
      // Live Sea Chase: Raider Brig pursuing a fleeing Packet Schooner.
      const chaseId = `chase-${cx}-${cz}`;
      const quarryId = `${chaseId}:quarry`;
      out.push(makeHull(quarryId, 'trader', 'packet', pt.x + fx * 110, pt.z + fz * 110, yaw, {
        drama: 'chase-prey', chaseId, cargoDeck: true,
      }));
      out.push(makeHull(`${chaseId}:hunter`, 'raider', 'raider-brig', pt.x - fx * 95, pt.z - fz * 95, yaw, {
        drama: 'chase-hunter', chaseId, chaseQuarryId: quarryId,
      }));
    } else {
      // Distressed Merchant firing signal flares after storm/raider damage.
      out.push(makeHull(`distress-${cx}-${cz}`, 'trader', 'supply-trader', pt.x, pt.z, yaw, {
        drama: 'distress', cargoDeck: true,
        condition: { hull: 0.44, rig: 0.24 },
        speed: 0.6,
        purse: 260,
      }));
    }
  } else if (zone.band === 'deep-blue' && roll < 0.18) {
    // Deep blue water: rare high-value lone distressed vessel or lone Indiaman.
    const pt = safeSeaPoint(cx, cz, 929);
    if (pt) {
      const yaw = unit2(cx * 3.9, cz * 6.7) * Math.PI * 2;
      out.push(makeHull(`deep-distress-${cx}-${cz}`, 'trader', 'supply-trader', pt.x, pt.z, yaw, {
        drama: 'distress', cargoDeck: true,
        condition: { hull: 0.38, rig: 0.20 },
        speed: 0.4,
        purse: 340,
      }));
    }
  }

  return out;
}
