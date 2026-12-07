// A new large hull needs a wider quarter view; wheel/zoom remain player-owned.
import * as THREE from 'three';
export function deckCameraDistance(spec) { return Math.max(17, spec.length * 2.08); }
export function frameNewHull(cam, spec, yaw) {
  cam.dist = cam.targetDist = deckCameraDistance(spec);
  cam.yaw = yaw + Math.PI * .3;
  cam.pitch = .27;
}
export function positionBelowCamera(g) {
  if (g.mode !== 'below') return;
  g.shipGroup.updateMatrixWorld();
  const eye = g.shipGroup.localToWorld(new THREE.Vector3(g.cap.x, g.holdFrame.y + 1.52, g.cap.z));
  const cp = g.cam.pitch, yaw = g.cam.yaw;
  const direction = new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(cp), -Math.sin(cp), -Math.cos(yaw) * Math.cos(cp),
  ).transformDirection(g.shipGroup.matrixWorld);
  g.camera.position.copy(eye); g.camera.up.set(0, 1, 0);
  g.camera.lookAt(eye.clone().add(direction));
  g.captain.group.visible = false;
}
