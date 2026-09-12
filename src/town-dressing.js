import * as THREE from 'three';

export function dressTown(art, root, style) {
  const { mesh, box, cylinder, material } = art;
  const bark = material('wood', 0x7f7357), leaf = material('plaster', 0x647447);
  const paleLeaf = material('plaster', 0x7e8750), rope = material('wood', 0xa79973);
  function line(points, radius, mat) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    return mesh(new THREE.TubeGeometry(curve, 12, radius, 6, false), mat, 0, 0, 0);
  }
  for (const side of [-1, 1]) {
    const x = side * 10, z = -2, height = 6.8;
    if (['english', 'japanese', 'chinese'].includes(style)) {
      cylinder(x, 2.8, z, .18, .34, 5.6, bark);
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4;
        const foliage = mesh(new THREE.IcosahedronGeometry(1.3, 2), i % 2 ? leaf : paleLeaf,
          x + Math.sin(a) * 1.3, 5.1 + Math.sin(i * 7) * .9, z + Math.cos(a) * 1.3);
        if (style === 'japanese') foliage.scale.set(1.45, .5, 1.45);
      }
    } else {
      line([[x, 0, z], [x + side * .25, 2, z], [x + side * .7, 4.5, z + .2], [x + side, height, z + .4]], .18, bark);
      for (let i = 0; i < 11; i++) {
        const a = i * Math.PI * 2 / 11, dx = Math.cos(a), dz = Math.sin(a);
        const cx = x + side, cz = z + .4;
        line([[cx, height, cz], [cx + dx, height + .6, cz + dz], [cx + dx * 2.6, height - .2, cz + dz * 2.6]], .026, paleLeaf);
        for (let j = 1; j < 11; j++) for (const wing of [-1, 1]) {
          const t = j / 11, reach = 2.65 * t, y = height + Math.sin(t * Math.PI) * .7 - t * .3;
          const width = .65 * Math.sin(t * Math.PI) + .1;
          const vertices = new Float32Array([
            cx + dx * reach, y, cz + dz * reach,
            cx + dx * (reach + .45) - dz * width * wing, y - .32, cz + dz * (reach + .45) + dx * width * wing,
            cx + dx * (reach + .22), y - .07, cz + dz * (reach + .22),
          ]);
          const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
          geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, .3, 1, 1, 0]), 2)); geometry.computeVertexNormals();
          const mat = i % 2 ? leaf : paleLeaf; mat.side = THREE.DoubleSide;
          mesh(geometry, mat, 0, 0, 0);
        }
      }
    }
    // Rope coils, mooring bollards and dock boards break up the quay's hard edges.
    for (const z0 of [-11, -8]) {
      cylinder(side * 5, .3, z0, .16, .22, .6, bark);
      cylinder(side * 5, .58, z0, .27, .27, .13, bark);
      for (let ring = 0; ring < 4; ring++) {
        const coil = mesh(new THREE.TorusGeometry(.32 + ring * .046, .026, 5, 28), rope, side * 5.7, .07, z0);
        coil.rotation.x = Math.PI / 2;
      }
    }
    for (let i = 0; i < 4; i++) box(side * 13, .12 + i * .1, -9, .3, .1, 4 - i * .35, bark);
  }
  // Canvas drying in a side alley, suspended from a visibly sagging clothesline.
  const cloth = material('plaster', 0xbeb6a2);
  line([[-15.4, 3.3, 16], [-23, 2.9, 16], [-31, 3.3, 16]], .018, rope);
  for (let i = 0; i < 5; i++) {
    const g = new THREE.PlaneGeometry(1.2, 1.5, 8, 4), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * 19) * .05);
    g.computeVertexNormals(); cloth.side = THREE.DoubleSide;
    mesh(g, cloth, -18 - i * 2.4, 2.3, 16);
  }
}

export function townSky(scene) {
  const canvas = document.createElement('canvas'); canvas.width = 4; canvas.height = 256;
  const c = canvas.getContext('2d'), gradient = c.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#547d97'); gradient.addColorStop(.48, '#b6c9c8'); gradient.addColorStop(1, '#c2c2ac');
  c.fillStyle = gradient; c.fillRect(0, 0, 4, 256);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 16), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10; scene.add(sky);
}
