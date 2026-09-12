import * as THREE from 'three';
import { regionalBuilding } from './town-architecture.js';

// Street-facing facades use local +Z, allowing the same craft detail on either side.
export function townBuilding(art, root, b, style, index) {
  const { box, cylinder, mesh, material } = art;
  const g = new THREE.Group(); root.add(g);
  g.position.set(b.x, 0, b.z); g.rotation.y = b.x === 0 ? Math.PI : b.x < 0 ? Math.PI / 2 : -Math.PI / 2;
  // End walls are prominent from the quay: real recessed openings prevent blank cubes.
  const endWood = material('wood', 0x514531), endDark = material('wood', 0x313b36);
  for (const side of [-1, 1]) for (const z of [-b.w / 3, b.w / 3]) for (const y of [2.1, 4.9]) {
    box(side * (b.d / 2 + .035), y, z, .09, 1.55, 1.15, endDark, g);
    for (const dz of [-.62, .62]) box(side * (b.d / 2 + .09), y, z + dz, .16, 1.75, .1, endWood, g);
    for (const dy of [-.85, .85]) box(side * (b.d / 2 + .09), y + dy, z, .16, .12, 1.4, endWood, g);
    box(side * (b.d / 2 + .1), y, z, .18, 1.55, .045, endWood, g);
  }
  if (regionalBuilding(art, g, b, style, index)) return;
  const w = b.d, d = b.w, h = b.h, front = d / 2;
  const plaster = material('plaster', (style === 'english' ? [0x9e7863, 0xb4a38a] :
    style === 'dutch' ? [0xe0d8bd, 0xc9c7ae] : [0xd8bd91, 0xc9c3a1, 0xbdb3a0])[index % 2]);
  const stone = material('stone', 0x8d8878), trim = material('plaster', 0xc9bda4);
  const wood = material('wood', 0x63513a), shutter = material('wood', style === 'spanish' ? 0x456765 : 0x576450);
  const roof = material('roof', style === 'english' ? 0x666d70 : 0xa4684b);
  const dark = material('wood', 0x242c29), glass = new THREE.MeshStandardMaterial({ color: 0x455559, roughness: .28, metalness: .25 });
  box(0, h / 2, 0, w, h, d, plaster, g);
  box(0, .42, .02, w + .12, .84, d + .12, stone, g);
  for (const y of [3.5, h - .12]) box(0, y, front + .11, w + .26, .18, .32, trim, g);
  for (const side of [-1, 1]) for (let y = .9; y < h; y += .42)
    box(side * (w / 2 - .2), y, front + .055, y % .84 < .42 ? .6 : .4, .35, .14, trim, g);
  // Actual sloping roof planes with metre-scaled tiles, deep eaves and ridge coping.
  const rise = 2.6, run = w / 2 + .45, slope = Math.atan2(rise, run);
  for (const side of [-1, 1]) {
    const plane = box(side * run / 2, h + rise / 2, 0, Math.hypot(run, rise), .18, d + .9, roof, g);
    plane.rotation.z = -side * slope;
    box(side * run, h - .04, 0, .16, .28, d + 1, wood, g);
  }
  const triangle = new THREE.Shape(); triangle.moveTo(-w / 2, 0); triangle.lineTo(0, rise); triangle.lineTo(w / 2, 0); triangle.closePath();
  for (const side of [-1, 1]) mesh(new THREE.ExtrudeGeometry(triangle, { depth: .18, bevelEnabled: false }), plaster, 0, h, side * front, g);
  const ridge = cylinder(0, h + rise + .03, 0, .13, .13, d + 1, roof, g); ridge.rotation.x = Math.PI / 2;
  function opening(x, y, door = false) {
    const width = door ? 1.45 : 1.3, height = door ? 2.65 : 1.65;
    box(x, y, front + .035, width + .24, height + .24, .08, dark, g);
    box(x, y, front + .07, width, height, .08, door ? wood : glass, g);
    for (const side of [-1, 1]) box(x + side * (width / 2 + .1), y, front + .17, .17, height + .38, .28, trim, g);
    box(x, y - height / 2 - .1, front + .21, width + .5, .17, .5, trim, g);
    box(x, y + height / 2 + .1, front + .17, width + .45, .23, .33, trim, g);
    if (door) {
      for (const yy of [y - .65, y + .42]) box(x, yy, front + .14, width - .28, .85, .08, shutter, g);
      cylinder(x + .47, y, front + .22, .035, .035, .13, trim, g).rotation.x = Math.PI / 2;
    } else {
      for (const xx of [-.32, 0, .32]) box(x + xx, y, front + .14, .037, height, .04, trim, g);
      for (const yy of [-.42, .16, .6]) box(x, y + yy, front + .14, width, .04, .04, trim, g);
      for (const side of [-1, 1]) {
        const panel = new THREE.Group(); panel.position.set(x + side * (width / 2 + .25), y, front + .17);
        panel.rotation.y = side * -.3; g.add(panel);
        box(side * .33, 0, 0, .62, height, .08, shutter, panel);
        for (let yy = -.65; yy <= .7; yy += .16) box(side * .33, yy, .06, .53, .055, .075, wood, panel);
      }
    }
  }
  opening(0, 1.38, true);
  for (const x of [-3.7, 3.7]) opening(x, 2.04);
  for (const x of [-3.7, 0, 3.7]) opening(x, 5.2);
  if (h > 7) for (const x of [-3.7, 0, 3.7]) opening(x, 7.45);
  if (style === 'spanish' || style === 'caribbean') {
    box(0, 3.88, front + .65, w - .9, .2, 1.4, wood, g);
    box(0, 4.82, front + 1.25, w - 1, .085, .09, wood, g);
    for (let x = -w / 2 + .6; x < w / 2 - .5; x += .32) cylinder(x, 4.36, front + 1.25, .025, .035, .86, wood, g);
    for (const x of [-4.8, -2.4, 2.4, 4.8]) box(x, 3.64, front + .3, .17, .42, .67, wood, g);
  }
  if (style === 'english') {
    for (const x of [-5.7, -1.65, 1.65, 5.7]) box(x, h / 2, front + .13, .17, h, .16, wood, g);
    box(0, 3.65, front + .14, w, .22, .18, wood, g);
  }
  if (style === 'dutch') {
    for (let i = 0; i < 4; i++) box(0, h + .35 + i * .53, front + .12, 5.5 - i * 1.25, .65, .45, trim, g);
  }
  box(3, h + 1.3, -3, .85, 2.8, .85, stone, g);
  box(3, h + 2.7, -3, 1.03, .2, 1.03, trim, g);
}
