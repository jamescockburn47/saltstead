// Title-only station keeping: all four hulls share forward progress, so their
// different weaving periods cannot slowly split the battle into distant fleets.
export function titleForward(stationZ, elapsed, speed) {
  return stationZ + elapsed * speed;
}
