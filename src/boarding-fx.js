// Fixed pools: muzzle flashes, powder smoke and shot traces share geometry.
import * as THREE from 'three';
export class BoardingFX {
  constructor(kit) {
    this.pool = [];
    const puffGeo = new THREE.SphereGeometry(.2, 5, 4);
    for (let i = 0; i < 32; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffdca0, transparent: true }));
      const puff = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xd6d0bc, transparent: true, depthWrite: false }));
      const flash = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xffb848 }));
      kit.scene.add(line, puff, flash); this.pool.push({ line, puff, flash });
    }
  }
  update(shots) {
    this.pool.forEach((slot, i) => {
      const shot = shots[i], visible = !!shot && shot.weapon !== 'sword';
      slot.line.visible = slot.puff.visible = slot.flash.visible = visible;
      if (!visible) return;
      const u = shot.age / .35, p = slot.line.geometry.attributes.position;
      p.setXYZ(0, shot.origin.x, shot.origin.y, shot.origin.z);
      p.setXYZ(1, shot.end.x, shot.end.y, shot.end.z); p.needsUpdate = true;
      slot.line.geometry.computeBoundingSphere();
      slot.line.material.opacity = Math.max(0, 1 - u * 2);
      slot.puff.position.set(shot.origin.x, shot.origin.y + u * .5, shot.origin.z);
      slot.puff.scale.setScalar(1 + u * 3); slot.puff.material.opacity = .6 * (1 - u);
      slot.flash.position.copy(slot.puff.position); slot.flash.scale.setScalar(.7);
      slot.flash.visible = shot.age < .1;
    });
  }
}
