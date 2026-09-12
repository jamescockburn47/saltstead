// The sea approach and the walkable district share regional building forms.
import * as THREE from 'three';
import { TOWNS } from './town.js';
import { townBuilding } from './town-buildings.js';
import { portArt, batchPort } from './port-art.js';

export function portStyle(port) {
  if (TOWNS[port.id]) return TOWNS[port.id].style;
  if (['boston','bristol'].includes(port.id)) return 'english';
  if (['lisbon','cadiz','marseille','acapulco','callao','valparaiso','rio'].includes(port.id)) return 'spanish';
  if (port.id === 'zanzibar') return 'indian';
  return 'caribbean';
}

export function harbourArchitecture(port, layout) {
  const root = new THREE.Group(), art = portArt(root), style = portStyle(port);
  layout.buildings.forEach((b,i) => {
    const at = new THREE.Group(); root.add(at);
    at.position.set(b.x, Math.max(b.y,layout.quay.top-.2), b.z); at.rotation.y=b.yaw;
    at.scale.set(b.w/12,b.h/7,b.d/17);
    townBuilding(art,at,{x:0,z:0,w:17,d:12,h:7},style,i);
  });
  batchPort(root);
  const materials = new Set(), textures = new Set();
  root.traverse(o => {
    if(o.material) for(const m of Array.isArray(o.material)?o.material:[o.material]) materials.add(m);
  });
  for(const m of materials) for(const key of ['map','bumpMap','normalMap']) if(m[key])textures.add(m[key]);
  return {root,disposeMaterials() { textures.forEach(t=>t.dispose()); materials.forEach(m=>m.dispose()); }};
}
