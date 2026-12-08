// Signature bespoke mechanics for iconic myths:
// Sirens helm pull + Lash Helm, Umibozu nerve test, Leviathan breaching arches,
// and dynamic Flying Dutchman storm interception. Pure: no THREE or DOM.

import { wrapAngle } from './sailing.js';
import { dxWrap } from './earth.js';

// 1. THE SIRENS: their song actively pulls the rudder toward the rocks unless
// the captain lashes the helm & waxes crew ears (costs trim responsiveness).
export function sirenHelmPull(ship, site, r, lashed = false) {
  if (!ship || !site || r <= 0) return { rudderPull: 0, trimRateMult: 1, depth: 0 };
  const dx = dxWrap(ship.x, site.x);
  const dz = site.z - ship.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= r) return { rudderPull: 0, trimRateMult: 1, depth: 0 };
  const depth = Math.max(0, Math.min(1, 1 - dist / r));
  if (lashed) return { rudderPull: 0, trimRateMult: 0.45, depth };
  const toRocks = Math.atan2(dx, dz);
  const err = wrapAngle(toRocks - ship.yaw);
  const pull = Math.max(-0.85, Math.min(0.85, err * (0.45 + 0.75 * depth)));
  return { rudderPull: pull, trimRateMult: 1, depth };
}

// 2. THE UMIBOZU: Japanese sea-monk test of nerve. Panicking (firing guns or
// thrashing helm hard) spikes sea agitation; holding steady & quiet calms him.
export function newUmibozuState() {
  return { calmT: 0, agitation: 0, blessed: false };
}

export function stepUmibozuNerve(state, dt, { inZone, rudder = 0, firedGun = false, speed = 0 }) {
  const ev = { surge: false, blessed: false };
  if (!inZone) {
    state.calmT = Math.max(0, state.calmT - dt * 0.5);
    state.agitation = Math.max(0, state.agitation - dt * 0.4);
    return ev;
  }
  if (firedGun) state.agitation = Math.min(1, state.agitation + 0.55);
  if (Math.abs(rudder) > 0.65) state.agitation = Math.min(1, state.agitation + dt * 0.35);
  else state.agitation = Math.max(0, state.agitation - dt * 0.16);

  if (state.agitation > 0.72) {
    state.calmT = Math.max(0, state.calmT - dt * 1.5);
    ev.surge = true;
  } else if (!state.blessed && Math.abs(rudder) < 0.35 && speed < 4.5) {
    state.calmT += dt;
    if (state.calmT >= 16) {
      state.blessed = true;
      ev.blessed = true;
    }
  }
  return ev;
}

// 3. LEVIATHAN: multi-arch breaching Red Sea serpent poses (distinct from Kraken).
export function leviathanArches(t, sx, sz, hullLen = 14) {
  const arches = [];
  const ringR = Math.max(16, hullLen * 1.05);
  for (let i = 0; i < 4; i++) {
    const ang = t * 0.28 + (i / 4) * Math.PI * 2;
    const x = sx + Math.sin(ang) * ringR;
    const z = sz + Math.cos(ang) * ringR;
    const breach = Math.sin(t * 1.6 + i * 1.55);
    arches.push({
      x, z,
      yOffset: breach * 2.8 - 0.6,
      yaw: ang + Math.PI / 2,
      pitch: Math.cos(t * 1.6 + i * 1.55) * 0.45,
      steam: breach > 0.35,
    });
  }
  return arches;
}

// 4. FLYING DUTCHMAN: emerges dynamically across the player's bow out of storm
// fog rather than passively circling at a fixed radius.
export function dutchmanDynamicPose(t, ship, cape) {
  if (!cape) return null;
  const distToCape = ship ? Math.hypot(dxWrap(ship.x, cape.x), cape.z - ship.z) : Infinity;
  // When the captain enters her storm waters, weave dynamically across her bow at ~120–210 m.
  if (ship && distToCape < cape.r * 1.15) {
    const sweep = Math.sin(t * 0.19) * 0.85;
    const ahead = 145 + Math.cos(t * 0.27) * 45;
    const bear = ship.yaw + sweep;
    const x = ship.x + Math.sin(bear) * ahead;
    const z = ship.z + Math.cos(bear) * ahead;
    const yaw = wrapAngle(ship.yaw + (Math.cos(t * 0.19) >= 0 ? Math.PI * 0.52 : -Math.PI * 0.52));
    return { x, z, yaw, dynamic: true };
  }
  const a = t * (6.5 / (cape.r * 0.7));
  return {
    x: cape.x + Math.sin(a) * cape.r * 0.7,
    z: cape.z + Math.cos(a) * cape.r * 0.7,
    yaw: a + Math.PI / 2,
    dynamic: false,
  };
}
