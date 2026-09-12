import * as THREE from 'three';
import { hangingLantern } from './town-architecture.js';

export function regionalQuay(art, root, layout) {
  const { box, cylinder, mesh, material } = art, { style, id } = layout;
  const wood = material('wood', 0x66503b), cloth = material('plaster', 0xc6b18a), red = material('plaster', 0x984c37);
  const rope = material('wood', 0x998567), dark = material('plaster', 0x343b36);
  const east = ['chinese', 'japanese', 'straits'].includes(style);
  if (east) {
    // Regional quay craft: battened lugs and low cargo hulls instead of a European brig.
    const boat = new THREE.Group(); boat.position.set(-22, -2.25, -29); boat.rotation.y = .3; root.add(boat);
    const points = [[-2, -7], [-2.8, -3], [-2.8, 4], [-1.5, 7], [0, 8], [1.5, 7], [2.8, 4], [2.8, -3], [2, -7]];
    const hull = new THREE.Shape(); hull.moveTo(...points[0]); points.slice(1).forEach(p => hull.lineTo(...p)); hull.closePath();
    const body = mesh(new THREE.ExtrudeGeometry(hull, { depth: 1.1, bevelEnabled: true, bevelSize: .25, bevelThickness: .25, bevelSegments: 2 }), wood, 0, 1.2, 0, boat);
    body.rotation.x = Math.PI / 2;
    for (let z = -6; z < 7; z += 1) box(0, 1.35, z, 4.4, .08, .1, dark, boat);
    box(0, 2.1, -4, 3.5, 1.8, 3.1, wood, boat); box(0, 3.1, -4, 4, .15, 3.4, cloth, boat);
    if (style !== 'japanese') {
      cylinder(0, 6.2, 1, .09, .16, 10, wood, boat);
      const sail = new THREE.Shape(); sail.moveTo(-.2, 0); sail.lineTo(4, .5); sail.lineTo(4.8, 6); sail.lineTo(-.2, 7.3); sail.closePath();
      cloth.side = THREE.DoubleSide; mesh(new THREE.ShapeGeometry(sail), cloth, 0, 3, 1, boat);
      for (let y = 0; y < 7; y++) { const batten = box(2.1, 3.4 + y, 1.04, 4.8, .06, .07, wood, boat); batten.rotation.z = y > 5 ? -.2 : .08; }
    }
  }
  if (style === 'indian' || style === 'bengali') {
    // Textile market shades stay above the walking lane.
    for (const z of [13, 36, 57]) {
      const shade = new THREE.PlaneGeometry(13, 7, 16, 5), p = shade.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), zz = p.getY(i); p.setXYZ(i, x, 5.4 - .65 * Math.cos(x / 13 * Math.PI) + .12 * Math.sin(zz * 3), zz);
      }
      shade.computeVertexNormals(); const mat = z === 36 ? red : cloth; mat.side = THREE.DoubleSide;
      mesh(shade, mat, 0, 0, z, root);
      for (const x of [-6.5, 6.5]) for (const dz of [-3.5, 3.5]) cylinder(x, 2.7, z + dz, .06, .09, 5.4, wood);
    }
  }
  if (style === 'chinese' || id === 'hoi-an') for (const z of [4, 28, 52]) {
    box(0, 5.8, z, 15, .04, .04, rope);
    for (const x of [-6, -3, 0, 3, 6]) hangingLantern(art, root, x, 4.9, z, x % 2 ? cloth : red, wood);
  }
  if (style === 'japanese') {
    // Stone lanterns and low merchant flags; no tropical palms.
    for (const side of [-1, 1]) for (const z of [1, 33, 64]) {
      const stone = material('stone', 0x949789), x = side * 9;
      cylinder(x, .8, z, .16, .35, 1.6, stone); box(x, 1.65, z, .65, .45, .65, stone);
      cylinder(x, 2.1, z, 0, .65, .45, stone, root, 4).rotation.y = Math.PI / 4;
    }
  }
  if (id === 'cochin') {
    // Shore-operated counterweighted fishing net, beyond the district bounds.
    const x = 34, z = -16;
    cylinder(x, 3, z, .15, .25, 6, wood);
    for (const side of [-1, 1]) {
      const spar = box(x + side * 3.5, 3, z - 3, .15, 10, .15, wood); spar.rotation.z = side * .7;
    }
    const net = material('plaster', 0x8c9587); net.wireframe = true;
    const geo = new THREE.PlaneGeometry(10, 8, 12, 10); const obj = mesh(geo, net, x, .3, z - 7);
    obj.rotation.x = -Math.PI / 2;
  }
}
