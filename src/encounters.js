// Encounter pressure without per-frame randomness or spawning into harbours.
import { unit2 } from './noise.js';
import { worldToLatLon, isLand, coastDistGame } from './earth.js';
export const ENCOUNTER_INTERVAL = 130;
export function encounterAllowed({ portDistance, coastDistance, hostileDistance, alive = true }) {
  return alive && portDistance > 1200 && coastDistance > 650 && hostileDistance > 1800;
}
export function encounterBerth(ship, seed, waterAt = (x, z) => {
  const ll = worldToLatLon(x, z);
  return !isLand(ll.lat, ll.lon) && coastDistGame(ll.lat, ll.lon) > 350;
}) {
  for (let i = 0; i < 8; i++) {
    const angle = ship.yaw + (unit2(seed + i * 7, 33) - 0.5) * Math.PI * 2;
    const x = ship.x + Math.sin(angle) * 700, z = ship.z + Math.cos(angle) * 700;
    if (waterAt(x, z)) return { x, z, yaw: Math.atan2(ship.x - x, ship.z - z) };
  }
  return null;
}
export function npcCanBoard(distance, playerSpeed, rig, hostile) {
  return hostile && distance < 29 && (Math.abs(playerSpeed) < 2.5 || rig < 0.55);
}
