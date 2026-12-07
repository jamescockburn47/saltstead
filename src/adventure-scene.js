// Procedural scenery shared by the boarding and port districts.
import * as THREE from 'three';
import { portPerson } from './port-person.js';
export { townScene } from './town-scene.js';
import { weaponModel } from './boarding-weapons.js';
export { weaponModel } from './boarding-weapons.js';
export { battleScene } from './boarding-scene.js';

export function sceneKit(water = true) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa6d1db);
  scene.fog = new THREE.Fog(0xa6d1db, 95, 280);
  scene.add(new THREE.HemisphereLight(0xe6f5ff, 0x6c543c, 2.6));
  const sun = new THREE.DirectionalLight(0xffe0ad, 3);
  sun.position.set(-30, 50, -25); scene.add(sun);
  const materials = new Map(), geometries = new Map();
  const mat = color => {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.88 }));
    return materials.get(color);
  };
  const box = (x, y, z, w, h, d, color, parent = scene) => {
    const key = `${w},${h},${d}`;
    if (!geometries.has(key)) geometries.set(key, new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geometries.get(key), mat(color));
    mesh.position.set(x, y, z); parent.add(mesh); return mesh;
  };
  if (water) box(0, -3, 0, 1500, 0.2, 1500, 0x236b78);
  // Geometric wavelets, bounded draw calls through one instanced mesh.
  const waves = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 0.05, 0.2), mat(0x78afb3), 180);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 180; i++) {
    dummy.position.set(Math.sin(i * 127.1) * 220, -2.8, Math.cos(i * 71.7) * 220);
    dummy.updateMatrix(); waves.setMatrixAt(i, dummy.matrix);
  }
  if (water) scene.add(waves);
  else waves.geometry.dispose();
  const label = (text, x, y, z, width = 5) => {
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#2b2420'; ctx.fillRect(0, 0, 1024, 128);
    ctx.strokeStyle = '#d6b777'; ctx.lineWidth = 8; ctx.strokeRect(5, 5, 1014, 118);
    ctx.fillStyle = '#fff0ca'; ctx.font = 'bold 43px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(text, 512, 80, 970);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
    sprite.position.set(x, y, z); sprite.scale.set(width, width / 8, 1); scene.add(sprite);
    return sprite;
  };
  const dispose = () => {
    const gs = new Set(), ms = new Set(), ts = new Set();
    scene.traverse(o => {
      if (o.geometry) gs.add(o.geometry);
      for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
        ms.add(m); for (const value of Object.values(m)) if (value?.isTexture) ts.add(value);
      }
    });
    gs.forEach(g => g.dispose()); ms.forEach(m => m.dispose()); ts.forEach(t => t.dispose());
  };
  return { scene, box, label, mat, dispose };
}
export function fighterModel(actor, kit, faction = 'pirate') {
  const body = portPerson(Number(actor.id.split('-').pop()) + (actor.team === 'crew' ? 2 : 0), 'sailor', null, 'caribbean', faction);
  body.group.scale.setScalar(1);
  let marker = null;
  if (actor.team === 'crew') {
    if (!kit.crewMarker) {
      const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 80;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#102d3ee6'; ctx.fillRect(0, 0, 256, 80);
      ctx.fillStyle = '#9de7ff'; ctx.textAlign = 'center'; ctx.font = 'bold 48px sans-serif'; ctx.fillText('CREW', 128, 58);
      kit.crewMarker = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthWrite: false });
    }
    marker = new THREE.Sprite(kit.crewMarker); marker.position.y = 2.08; marker.scale.set(.85, .27, 1);
    body.group.add(marker);
  }
  const weapons = {};
  for (const id of ['pistol', 'musket', 'sword']) {
    const gun = weaponModel(id, kit); gun.position.set(0.27, 1.18, 0.3);
    body.group.add(gun); weapons[id] = gun;
  }
  (kit.actors || kit.scene).add(body.group);
  return { ...body, weapons, marker };
}
