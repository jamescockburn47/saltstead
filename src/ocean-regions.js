// Regional ocean moods, palettes, and route ETA calculations.
// Pure: no THREE or DOM.

import { dxWrap } from './earth.js';
import { CURRENTS } from './currents.js';

export const OCEAN_REGIONS = Object.freeze([
  {
    id: 'caribbean', name: 'Caribbean Sea',
    lat: 18, lon: -74, rLat: 11, rLon: 16,
    waterTint: [0.84, 1.18, 1.12],
    scatterRgb: [0.08, 0.56, 0.50],
    horizonWarmth: 0.08,
    sargasso: 0.85,
  },
  {
    id: 'north-atlantic', name: 'North Atlantic',
    lat: 44, lon: -32, rLat: 18, rLon: 34,
    waterTint: [0.86, 0.93, 1.04],
    scatterRgb: [0.09, 0.36, 0.42],
    horizonWarmth: -0.04,
    sargasso: 0.35,
  },
  {
    id: 'mediterranean', name: 'Mediterranean',
    lat: 36, lon: 16, rLat: 8, rLon: 22,
    waterTint: [0.86, 1.04, 1.20],
    scatterRgb: [0.08, 0.44, 0.56],
    horizonWarmth: 0.06,
    sargasso: 0.0,
  },
  {
    id: 'indian-ocean', name: 'Indian Ocean',
    lat: -12, lon: 68, rLat: 26, rLon: 36,
    waterTint: [0.92, 1.08, 1.04],
    scatterRgb: [0.11, 0.48, 0.44],
    horizonWarmth: 0.10,
    sargasso: 0.15,
  },
  {
    id: 'south-china', name: 'Eastern Seas',
    lat: 20, lon: 122, rLat: 18, rLon: 22,
    waterTint: [0.86, 1.10, 1.00],
    scatterRgb: [0.10, 0.50, 0.42],
    horizonWarmth: 0.05,
    sargasso: 0.10,
  },
  {
    id: 'southern-ocean', name: 'Southern Ocean',
    lat: -56, lon: 0, rLat: 16, rLon: 180,
    waterTint: [0.80, 0.85, 0.92],
    scatterRgb: [0.10, 0.28, 0.32],
    horizonWarmth: -0.08,
    sargasso: 0.0,
  },
]);

const DEFAULT_REGION = Object.freeze({
  id: 'open-ocean', name: 'Open Ocean',
  waterTint: [0.94, 0.99, 1.05],
  scatterRgb: [0.10, 0.42, 0.40],
  horizonWarmth: 0.0,
  sargasso: 0.05,
});

function lonDelta(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  return Math.abs(d);
}

// Smoothly blended regional ocean profile at (lat, lon).
export function regionAt(lat, lon) {
  let wSum = 0.28; // baseline open-ocean weight prevents hard edges
  const waterTint = DEFAULT_REGION.waterTint.map(v => v * wSum);
  const scatterRgb = DEFAULT_REGION.scatterRgb.map(v => v * wSum);
  let horizonWarmth = DEFAULT_REGION.horizonWarmth * wSum;
  let sargasso = DEFAULT_REGION.sargasso * wSum;
  let best = DEFAULT_REGION;
  let bestW = 0.22;

  for (const r of OCEAN_REGIONS) {
    const dLat = (lat - r.lat) / r.rLat;
    const dLon = r.rLon >= 179 ? 0 : lonDelta(lon, r.lon) / r.rLon;
    const d2 = dLat * dLat + dLon * dLon;
    if (d2 >= 2.25) continue;
    const u = Math.max(0, 1 - Math.sqrt(d2) / 1.5);
    const w = u * u * (3 - 2 * u);
    if (w <= 0) continue;
    wSum += w;
    for (let i = 0; i < 3; i++) {
      waterTint[i] += r.waterTint[i] * w;
      scatterRgb[i] += r.scatterRgb[i] * w;
    }
    horizonWarmth += r.horizonWarmth * w;
    sargasso += r.sargasso * w;
    if (w > bestW) { bestW = w; best = r; }
  }

  return {
    id: best.id,
    name: best.name,
    waterTint: waterTint.map(v => v / wSum),
    scatterRgb: scatterRgb.map(v => v / wSum),
    horizonWarmth: horizonWarmth / wSum,
    sargasso: sargasso / wSum,
  };
}

// Nearest named current if within its active ribbon, for helmsman callouts.
export function nearestCurrentName(lat, lon) {
  let best = null, bestD = 9;
  for (const c of CURRENTS) {
    for (const p of c.path) {
      const d = Math.hypot(lat - p.lat, lonDelta(lon, p.lon));
      if (d < bestD) { bestD = d; best = c.name; }
    }
  }
  return best;
}

// Remaining distance (game m) and live ETA (seconds) along an active route.
export function routeEtaSeconds(ship, route, routeLeg = 0, speedMs = 0, gait = 1) {
  if (!ship || !route || route.length === 0) return null;
  let idx = Math.max(0, Math.min(routeLeg, route.length - 1));
  let dist = Math.hypot(dxWrap(ship.x, route[idx].x), route[idx].z - ship.z);
  for (let i = idx; i < route.length - 1; i++) {
    dist += Math.hypot(dxWrap(route[i].x, route[i + 1].x), route[i + 1].z - route[i].z);
  }
  const effSpeed = Math.max(1.8, Math.abs(speedMs)) * Math.max(1, gait);
  return { dist, seconds: dist / effSpeed };
}
