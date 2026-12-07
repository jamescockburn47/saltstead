import * as THREE from 'three';
import { crewDress } from './crew-dress.js';

const materials = new Map();
function mat(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshPhongMaterial({ color, flatShading: true, shininess: 4 }));
  return materials.get(color);
}
const shirts = [0x6b4a2f, 0x4a5a6b, 0x5a6b4a, 0x6b2f2f, 0x3f3f47];
// Small sea-view figures keep the same faction colours and headwear as boarders.
// No faction preserves the existing title scene and civilian survivors.
export function buildHand(seed = 0, faction = null) {
  const g = new THREE.Group(), dress = faction ? crewDress(faction, seed) : null;
  g.userData.faction = dress?.faction || null;
  const box = (w, h, d, color, x, y, z = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y, z); g.add(m); return m;
  };
  box(.3, .4, .18, dress?.trousers ?? 0x2b2b33, 0, .2);
  box(.4, .46, .26, dress?.coat ?? shirts[Math.abs(Math.floor(seed)) % shirts.length], 0, .62);
  box(.22, .22, .22, 0xd9a56f, 0, .98);
  if (dress) {
    if (dress.hat === 'tricorn') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .03, 3), mat(0x24262a));
      brim.position.y = 1.1; g.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .1, 8), mat(0x24262a));
      crown.position.y = 1.15; g.add(crown);
    } else {
      box(.25, .085, .25, dress.sash ? dress.trim : dress.shirt, 0, 1.09);
      if (dress.sash) box(.045, .17, .025, dress.trim, .135, 1.02, -.07);
    }
    if (dress.belts) for (const side of [-1, 1])
      box(.045, .46, .018, dress.trim, 0, .64, .145).rotation.z = side * .65;
    if (dress.sash) box(.42, .09, .28, dress.trim, 0, .43);
    if (dress.vest) box(.13, .35, .025, dress.shirt, 0, .65, .14);
  }
  return g;
}
