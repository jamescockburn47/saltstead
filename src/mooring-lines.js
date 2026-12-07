// Visible made-fast lines and a buoy for deep-water port calls. Procedural only.
import * as THREE from 'three';
import { waterfront } from './harbour-water.js';
import { frameFor, hullDimensions } from './shipframe.js';

export class MooringLines {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    const material = new THREE.LineBasicMaterial({ color: 0xb89d62 });
    this.lines = [0, 1].map(() => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(27), 3));
      const line = new THREE.Line(geometry, material); line.frustumCulled = false;
      this.group.add(line); return line;
    });
    this.buoy = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x967039, roughness: .85 });
    const float = new THREE.Mesh(new THREE.CylinderGeometry(.9, .75, 1.25, 12), wood);
    this.buoy.add(float);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.28, .065, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x343535, roughness: .65 }));
    ring.position.y = .85; this.buoy.add(ring); this.group.add(this.buoy);
    this.group.visible = false;
  }
  update(g) {
    const pilot = g.harbourPilot;
    this.group.visible = pilot.moored && g.mode !== 'below';
    if (!this.group.visible) return;
    const berth = pilot.berth, road = berth.kind === 'roadstead';
    const layout = waterfront(pilot.destination.place), yaw = g.ship.yaw;
    const side = berth.side || 1, frame = frameFor(g.spec), dim = hullDimensions(g.spec);
    const dock = berth.kind === 'quay' ? layout.quay : layout.jetty;
    const nearest = p => {
      const sy = Math.sin(dock.yaw), cy = Math.cos(dock.yaw);
      const dx = p.x - dock.x, dz = p.z - dock.z;
      const x = Math.max(-dock.w / 2, Math.min(dock.w / 2, cy * dx - sy * dz));
      const half = (dock.d || dock.len) / 2;
      const z = Math.max(-half, Math.min(half, sy * dx + cy * dz));
      return new THREE.Vector3(dock.x + cy * x + sy * z, dock.top || (berth.kind === 'quay' ? 2.6 : 1.7),
        dock.z - sy * x + cy * z);
    };
    this.buoy.visible = road;
    this.buoy.position.set(g.ship.x + Math.sin(yaw) * (g.spec.length * .8 + 3), .45,
      g.ship.z + Math.cos(yaw) * (g.spec.length * .8 + 3));
    for (let i = 0; i < 2; i++) {
      // Choose the gunwale nearest the actual dock, independent of its orientation.
      const toward = (dock.x - g.ship.x) * Math.cos(yaw) - (dock.z - g.ship.z) * Math.sin(yaw);
      const local = new THREE.Vector3((road ? side : Math.sign(toward)) * (dim.width * .48),
        frame.deck.y + .45, (i ? 1 : -1) * dim.length * .24);
      const start = g.shipGroup.localToWorld(local);
      const end = road ? this.buoy.position.clone().add(new THREE.Vector3(0, .85, 0)) : nearest(start);
      const positions = this.lines[i].geometry.attributes.position;
      for (let j = 0; j <= 8; j++) {
        const t = j / 8, p = start.clone().lerp(end, t);
        p.y -= Math.sin(t * Math.PI) * .3;
        positions.setXYZ(j, p.x, p.y, p.z);
      }
      positions.needsUpdate = true;
    }
  }
}
