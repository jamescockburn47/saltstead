import * as THREE from 'three';

export function dressTown(art, root, style, plan = 'quay') {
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
  // Distinct regional plan setpieces so plazas, bazaars, canals, and forts feel different on foot.
  const stoneMat = material('stone', 0x9c9886);
  const waterMat = new THREE.MeshPhongMaterial({ color: 0x2c6e7e, shininess: 90, transparent: true, opacity: 0.86 });
  if (plan === 'plaza' || plan === 'avenue') {
    cylinder(0, 0.45, 30, 2.8, 3.1, 0.9, stoneMat);
    cylinder(0, 0.72, 30, 2.45, 2.45, 0.12, waterMat);
    cylinder(0, 1.55, 30, 0.42, 0.65, 2.2, stoneMat);
    cylinder(0, 2.65, 30, 1.1, 0.35, 0.32, stoneMat);
  } else if (plan === 'bazaar') {
    const dyes = [material('plaster', 0xb8523d), material('plaster', 0xc9963a), material('plaster', 0x3b6e75)];
    for (let i = 0; i < 4; i++) {
      const z = 14 + i * 14;
      box(0, 4.4, z, 15.5, 0.08, 3.6, dyes[i % dyes.length]);
      for (const s of [-1, 1]) cylinder(s * 7.5, 2.2, z, 0.08, 0.1, 4.4, bark);
    }
  } else if (plan === 'canal' || plan === 'river') {
    box(0, 0.02, 26, 26, 0.06, 4.8, waterMat);
    box(0, 0.52, 26, 5.2, 0.18, 6.2, bark);
    for (const s of [-1, 1]) box(s * 2.45, 1.0, 26, 0.14, 0.85, 6.0, bark);
  } else if (plan === 'fort') {
    for (const s of [-1, 1]) {
      box(s * 14.5, 1.1, -11.8, 12, 2.2, 1.1, stoneMat);
      for (let m = 0; m < 4; m++) box(s * (10 + m * 3), 2.55, -11.8, 1.4, 0.7, 1.1, stoneMat);
      cylinder(s * 11.5, 1.6, -12.3, 0.18, 0.24, 2.1, material('plaster', 0x343936)).rotation.x = Math.PI / 2;
    }
  }
}

export function townSky(scene, env = {}) {
  const night = Math.max(0, Math.min(1, env.nightness || 0));
  const gloom = Math.max(0, Math.min(1, env.gloom || 0));
  const dusk = Math.sin(night * Math.PI);
  const top = new THREE.Color(0x547d97).lerp(new THREE.Color(0x283652), dusk * 0.65).lerp(new THREE.Color(0x091020), night).lerp(new THREE.Color(0x46515c), gloom * 0.65);
  const mid = new THREE.Color(0xb6c9c8).lerp(new THREE.Color(0xd99262), dusk * 0.55).lerp(new THREE.Color(0x162238), night).lerp(new THREE.Color(0x6d7882), gloom * 0.7);
  const bot = new THREE.Color(0xc2c2ac).lerp(new THREE.Color(0xc98456), dusk * 0.45).lerp(new THREE.Color(0x121a28), night).lerp(new THREE.Color(0x5c6670), gloom * 0.7);
  const canvas = document.createElement('canvas'); canvas.width = 4; canvas.height = 256;
  const c = canvas.getContext('2d'), gradient = c.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#' + top.getHexString());
  gradient.addColorStop(.48, '#' + mid.getHexString());
  gradient.addColorStop(1, '#' + bot.getHexString());
  c.fillStyle = gradient; c.fillRect(0, 0, 4, 256);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 16), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10; scene.add(sky);
  return { top, mid };
}
