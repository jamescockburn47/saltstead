// Procedural surfaces in metre-scale UVs. No downloaded textures or models.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function portArt(root) {
  const cache = new Map();
  let seed = 1703;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  function material(kind, color) {
    const key = `${kind}:${color}`;
    if (cache.has(key)) return cache.get(key);
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
    const c = canvas.getContext('2d');
    c.fillStyle = '#aaa'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 13000; i++) {
      const v = 148 + Math.floor(random() * 55);
      c.fillStyle = `rgb(${v},${v},${v})`;
      const x = random() * 256, y = random() * 256;
      c.fillRect(x, y, kind === 'wood' ? 1 : 2, kind === 'wood' ? random() * 70 : 2);
    }
    if (kind === 'stone' || kind === 'roof') {
      const h = kind === 'roof' ? 32 : 43, w = kind === 'roof' ? 32 : 64;
      c.strokeStyle = '#56544f'; c.lineWidth = kind === 'roof' ? 3 : 4;
      for (let row = -1; row < 9; row++) for (let col = -1; col < 9; col++) {
        const x = col * w + (row % 2) * w / 2, y = row * h;
        c.fillStyle = `rgba(${random() > .5 ? '255,255,255' : '0,0,0'},${random() * .14})`;
        c.fillRect(x + 2, y + 2, w - 4, h - 4); c.strokeRect(x, y, w, h);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const m = new THREE.MeshStandardMaterial({ color, map: texture, bumpMap: texture,
      bumpScale: kind === 'stone' ? .055 : kind === 'roof' ? .035 : .012, roughness: .88 });
    cache.set(key, m); return m;
  }
  function mesh(geometry, mat, x, y, z, parent = root) {
    const o = new THREE.Mesh(geometry, mat); o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  }
  function box(x, y, z, w, h, d, mat, parent = root) {
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4), a = face < 2 ? d : w, b = face < 2 || face > 3 ? h : d;
      uv.setXY(i, uv.getX(i) * a / 2, uv.getY(i) * b / 2);
    }
    return mesh(geo, mat, x, y, z, parent);
  }
  function cylinder(x, y, z, top, bottom, height, mat, parent = root, sides = 12) {
    return mesh(new THREE.CylinderGeometry(top, bottom, height, sides), mat, x, y, z, parent);
  }
  return { material, mesh, box, cylinder };
}

// Consolidate static architecture by material, preserving animated characters separately.
export function batchPort(root) {
  root.updateMatrixWorld(true);
  const byMaterial = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    const list = byMaterial.get(o.material) || []; list.push(g); byMaterial.set(o.material, list);
    o.geometry.dispose();
  });
  root.clear();
  for (const [material, geometries] of byMaterial) {
    const geometry = mergeGeometries(geometries);
    geometries.forEach(g => g.dispose());
    const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
}
