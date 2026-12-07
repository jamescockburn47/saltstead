// A new large hull needs a wider quarter view; wheel/zoom remain player-owned.
export function deckCameraDistance(spec) { return Math.max(17, spec.length * 2.08); }
export function frameNewHull(cam, spec, yaw) {
  cam.dist = cam.targetDist = deckCameraDistance(spec);
  cam.yaw = yaw + Math.PI * .3;
  cam.pitch = .27;
}
