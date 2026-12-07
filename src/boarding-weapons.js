import * as THREE from 'three';
import { crewDress } from './crew-dress.js';

export function firstPersonHands(kit, faction = 'pirate') {
  const group = new THREE.Group(), left = new THREE.Group(); group.add(left);
  for (const [side, wrist, elbow, parent] of [
    [1, [.23, -.31, -.34], [.34, -.55, -.06], group],
    [-1, [.21, -.28, -.8], [-.15, -.55, -.38], left],
  ]) {
    const a = new THREE.Vector3(...wrist), b = new THREE.Vector3(...elbow);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.047, .085, a.distanceTo(b), 12), kit.mat(crewDress(faction).coat));
    arm.position.copy(a).add(b).multiplyScalar(.5); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize()); parent.add(arm);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), kit.mat(0xb98260));
    palm.position.copy(a); palm.scale.set(.047, .065, .047); palm.rotation.z = side * .25; parent.add(palm);
    for (let i = 0; i < 4; i++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(.009, .042, 4, 8), kit.mat(0xb98260));
      finger.position.copy(a).add(new THREE.Vector3(-.025 + i * .016, .03, -.025)); finger.rotation.x = -.5; parent.add(finger);
    }
  }
  return { group, left };
}

export function weaponModel(kind, kit) {
  const g = new THREE.Group(), steel = kit.mat(0x626765), brass = kit.mat(0xb3924f), wood = kit.mat(0x68452c);
  function cylinder(x, y, z, r, length, mat, alongZ = false) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, length, 12), mat);
    o.position.set(x, y, z); if (alongZ) o.rotation.x = Math.PI / 2; g.add(o); return o;
  }
  if (kind === 'sword') {
    const blade = new THREE.Shape(); blade.moveTo(-.035, 0); blade.lineTo(-.025, .75);
    blade.quadraticCurveTo(.04, 1, .14, 1.04); blade.lineTo(.06, .72); blade.lineTo(.035, 0); blade.closePath();
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(blade, { depth: .012, bevelEnabled: true, bevelSize: .008, bevelThickness: .003, bevelSegments: 1 }), steel);
    mesh.rotation.x = Math.PI / 2; g.add(mesh);
    cylinder(0, 0, -.12, .033, .23, wood, true);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(.115, .015, 6, 18, Math.PI * 1.3), brass);
    guard.rotation.y = Math.PI / 2; guard.position.set(.02, -.03, -.08); g.add(guard);
    kit.box(0, 0, 0, .23, .035, .045, 0xb3924f, g);
  } else {
    const long = kind === 'musket', length = long ? 1.18 : .43;
    cylinder(0, 0, length / 2, .027, length, steel, true);
    cylinder(0, 0, length + .004, .021, .006, kit.mat(0x171b1b), true);
    kit.box(0, -.05, long ? .36 : .11, .068, .055, long ? .9 : .29, 0x68452c, g);
    const stock = cylinder(0, -.105, long ? -.13 : -.01, long ? .055 : .043, long ? .36 : .2, wood);
    stock.rotation.x = long ? 1.3 : -.45;
    const trigger = new THREE.Mesh(new THREE.TorusGeometry(.04, .008, 6, 16), brass);
    trigger.position.set(0, -.09, .07); trigger.rotation.y = Math.PI / 2; g.add(trigger);
    kit.box(.044, .025, .09, .027, .07, .02, 0xb3924f, g);
    for (const z of long ? [.3, .75, 1] : [.26]) cylinder(0, -.01, z, .036, .027, brass, true);
    kit.box(0, .032, length - .05, .012, .025, .023, 0x343b38, g);
  }
  return g;
}
