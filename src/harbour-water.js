// One cached waterfront description for arrival, collision and recovery.
import { harbourLayout } from './harbour.js';
import { SERVICE_PLACES } from './port-policy.js';
import { elevation, worldToLatLon, latLonToWorld, dxWrap } from './earth.js';
import { hullGroundPenetration, hullHarbourPenetration,
  sweepHullMove } from './harbour-physics.js';
import { HARBOUR_BERTHS } from './harbour-berths.js';

export const groundAt = (x, z) => {
  const ll = worldToLatLon(x, z);
  return elevation(ll.lat, ll.lon);
};
export const distance = (a, b) => Math.hypot(dxWrap(a.x, b.x), b.z - a.z);
const ports = SERVICE_PLACES.map(place => ({ place, ...latLonToWorld(place.lat, place.lon) }));
const layouts = new Map();
export function waterfront(place) {
  if (!layouts.has(place.id)) layouts.set(place.id, harbourLayout(place));
  return layouts.get(place.id);
}
export function nearbyPorts(pose, radius = 500) {
  return ports.filter(p => distance(pose, p) < radius).sort((a, b) => distance(pose, a) - distance(pose, b));
}
export function portBerths(place, spec) {
  const key = `${place.id}:${spec.length}:${spec.beam}:${spec.groundLine}`;
  return HARBOUR_BERTHS[key] || [];
}
export function waterProbes(pose, spec) {
  const solids = nearbyPorts(pose, 1800).map(p => waterfront(p.place));
  const penalty = p => hullGroundPenetration(p, spec, groundAt)
    + solids.reduce((sum, l) => sum + hullHarbourPenetration(p, spec, l), 0);
  const move = (a, b, recovering = false, recoveryOrigin = a) =>
    sweepHullMove(a, b, spec, solids, groundAt, { recovering, recoveryOrigin });
  return { penalty, clear: p => penalty(p) <= 1e-7, move,
    recoveryMove: (a, b) => !move(a, b, true, pose).blocked,
    clearMove: (a, b) => !move(a, b).blocked };
}
