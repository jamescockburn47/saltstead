import { harbourArchitecture } from './harbour-architecture.js';
// Harbour scene layer: builds each port's waterfront (harbour.js layout)
// when the ship sails near, disposes it when she stands away — the same
// stream-in/stream-out discipline as terrain.js (invariant 7). All geometry
// procedural boxes and cylinders; shared materials.

import * as THREE from 'three';
import { harbourLayout, HARBOURED } from './harbour.js';
import { latLonToWorld } from './earth.js';

const BUILD_R = 2800;   // build the waterfront inside this range
const DROP_R = 3600;    // dispose beyond this (hysteresis, no thrash)

export class HarbourLayer {
  constructor(scene) {
    this.scene = scene;
    this.anchors = HARBOURED.map((p) => ({ p, w: latLonToWorld(p.lat, p.lon) }));
    this.built = new Map();  // port id -> { group } | { skip: true }
    const phong = (color, shininess = 6) => new THREE.MeshPhongMaterial({ color, flatShading: true, shininess });
    this.stone = phong(0x9b9181);
    this.stoneDark = phong(0x786f62);
    this.timber = phong(0x6e5034);
    this.timberLight = phong(0x98744d);
    this.whitewash = phong(0xe2d9c8);
    this.band = phong(0x983d2e);
    this.iron = phong(0x2d3238, 18);
    this.brass = phong(0xcfa750, 42);
    this.walls = [0xb7a98a, 0x9c8a6e, 0xa78f78].map((c) => phong(c));
    this.roof = phong(0x7d4034);
    this.lamp = new THREE.MeshBasicMaterial({ color: 0xffe096 });
  }

  update(x, z) {
    for (const { p, w } of this.anchors) {
      const d = Math.hypot(w.x - x, w.z - z);
      const have = this.built.get(p.id);
      if (d < BUILD_R && !have) {
        this.built.set(p.id, this.buildOne(p));
      } else if (d > DROP_R && have && have.group) {
        this.scene.remove(have.group);
        have.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        have.disposeMaterials?.();
        this.built.delete(p.id);
      }
    }
  }

  buildOne(p) {
    const lay = harbourLayout(p);
    if (!lay.ok) return { skip: true };
    const g = new THREE.Group();
    const box = (w, h, d, mat, x, y, z, yaw = lay.yaw) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.rotation.y = yaw; g.add(m); return m;
    };
    const cyl = (rt, rb, h, seg, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
      m.position.set(x, y, z); g.add(m); return m;
    };
    const D = lay.dir, L = { x: D.z, z: -D.x };

    // Dressed stone quay with warm coping cap & fender rub-rails
    box(lay.quay.w, 6, lay.quay.d, this.stone, lay.quay.x, lay.quay.top - 3, lay.quay.z);
    box(lay.quay.w + 0.4, 0.48, lay.quay.d + 0.8, this.stoneDark, lay.quay.x, lay.quay.top + 0.24, lay.quay.z);
    for (let u = -lay.quay.w / 2 + 5; u <= lay.quay.w / 2 - 5; u += 10) {
      box(0.35, 2.4, 0.32, this.timber,
        lay.quay.x - D.x * (lay.quay.d / 2 + 0.12) + L.x * u, lay.quay.top - 1.1,
        lay.quay.z - D.z * (lay.quay.d / 2 + 0.12) + L.z * u);
    }

    // Timber jetty deck on piles with stringer rails and mooring cleats
    box(lay.jetty.w, 0.45, lay.jetty.len, this.timber, lay.jetty.x, lay.jetty.top, lay.jetty.z);
    for (const s of [-1, 1]) {
      box(0.24, 0.18, lay.jetty.len, this.timberLight,
        lay.jetty.x + L.x * s * (lay.jetty.w / 2 - 0.18), lay.jetty.top + 0.28,
        lay.jetty.z + L.z * s * (lay.jetty.w / 2 - 0.18));
    }
    const nPiles = Math.max(2, Math.floor(lay.jetty.len / 8));
    for (let i = 0; i <= nPiles; i++) {
      const t = (i / nPiles - 0.5) * lay.jetty.len;
      for (const s of [-1, 1]) {
        const px = lay.jetty.x + D.x * t + L.x * s * (lay.jetty.w / 2 - 0.35);
        const pz = lay.jetty.z + D.z * t + L.z * s * (lay.jetty.w / 2 - 0.35);
        box(0.55, 4.4, 0.55, this.timber, px, lay.jetty.top - 2.0, pz);
        cyl(0.22, 0.26, 0.5, 6, this.iron, px, lay.jetty.top + 0.46, pz);
      }
    }

    // Regional waterfront warehouses
    const architecture = harbourArchitecture(p, lay);
    g.add(architecture.root);

    // Bollards + warm iron quay-side lantern posts + clustered cargo crates & barrels
    for (let i = 0; i < lay.bollards.length; i++) {
      const bl = lay.bollards[i];
      cyl(0.28, 0.34, 1.05, 6, this.iron, bl.x, lay.quay.top + 0.52, bl.z);
      cyl(0.35, 0.35, 0.14, 6, this.iron, bl.x, lay.quay.top + 1.05, bl.z);
      if (i % 2 === 0) {
        const lx = bl.x + D.x * 1.4, lz = bl.z + D.z * 1.4;
        cyl(0.08, 0.12, 3.4, 6, this.iron, lx, lay.quay.top + 1.7, lz);
        cyl(0.28, 0.2, 0.46, 6, this.lamp, lx, lay.quay.top + 3.55, lz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 6), this.iron);
        cap.position.set(lx, lay.quay.top + 3.92, lz); g.add(cap);
      }
    }
    // Cargo stacks on the quay beside the jetty root (strictly atop quay surface)
    for (const [du, dl, w, h, d] of [[6.5, 2.2, 1.5, 1.2, 1.3], [8.1, 2.6, 1.1, 0.95, 1.1], [-7.2, 2.0, 1.4, 1.1, 1.4]]) {
      box(w, h, d, this.timberLight,
        lay.quay.x + L.x * du + D.x * dl, lay.quay.top + 0.48 + h / 2,
        lay.quay.z + L.z * du + D.z * dl, lay.yaw + du * 0.08);
    }
    for (const [du, dl] of [[5.2, 2.8], [-5.8, 2.5], [-6.5, 3.1]]) {
      cyl(0.36, 0.38, 0.95, 8, this.timber,
        lay.quay.x + L.x * du + D.x * dl, lay.quay.top + 0.95, lay.quay.z + L.z * du + D.z * dl);
    }

    // Classic maritime lighthouse at the jetty head: stone plinth, banded whitewashed tower,
    // iron gallery balcony, brass-framed glazed lantern room and conical cupola
    const bx = lay.beacon.x, bz = lay.beacon.z, bh = lay.beacon.h;
    cyl(1.75, 2.1, 2.6, 8, this.stoneDark, bx, 0.3, bz);
    cyl(1.1, 1.55, bh * 0.72, 10, this.whitewash, bx, 1.6 + bh * 0.36, bz);
    cyl(1.26, 1.38, bh * 0.2, 10, this.band, bx, 1.6 + bh * 0.42, bz);
    const galleryY = 1.6 + bh * 0.72;
    cyl(1.48, 1.32, 0.34, 10, this.iron, bx, galleryY, bz);
    cyl(1.42, 1.42, 0.55, 10, this.iron, bx, galleryY + 0.42, bz);
    cyl(0.92, 0.96, 1.45, 10, this.lamp, bx, galleryY + 0.95, bz);
    cyl(1.06, 1.06, 0.16, 10, this.brass, bx, galleryY + 1.68, bz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.16, 1.15, 10), this.band);
    roof.position.set(bx, galleryY + 2.3, bz); g.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), this.brass);
    finial.position.set(bx, galleryY + 2.95, bz); g.add(finial);

    this.scene.add(g);
    return { group: g, disposeMaterials: architecture.disposeMaterials };
  }
}
