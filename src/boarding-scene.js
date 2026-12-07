import * as THREE from 'three';
import { sceneKit } from './adventure-scene.js';
import { portArt, batchPort } from './port-art.js';
import { Ocean } from './ocean.js';
import { townSky } from './town-dressing.js';

export function battleScene(battle) {
  const kit = sceneKit(false), stage = new THREE.Group(); kit.scene.add(stage);
  kit.actors = stage; kit.eyeOffset = 3; stage.position.y = 3;
  const architecture = new THREE.Group(); stage.add(architecture);
  const art = portArt(architecture), { box, cylinder, mesh, material } = art;
  const deckMat = material('wood', 0xa99167), hullMat = material('wood', 0x54402b), trim = material('wood', 0x766044);
  const canvas = material('plaster', 0xc7bea4), iron = material('plaster', 0x383d3a);
  const red = material('plaster', 0x753d30), blue = material('plaster', 0x365b68);
  const g = battle.ground;
  function line(points, radius, mat) {
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 16, radius, 6), mat, 0, 0, 0);
  }
  for (const d of g.decks) {
    const outline = new THREE.Shape(), w = d.w / 2, l = d.d / 2;
    outline.moveTo(-w + .45, -l); outline.lineTo(w - .45, -l); outline.lineTo(w, -l + 1);
    outline.lineTo(w, l - 1); outline.lineTo(w * .45, l + 1.2); outline.lineTo(0, l + 1.8);
    outline.lineTo(-w * .45, l + 1.2); outline.lineTo(-w, l - 1); outline.lineTo(-w, -l + 1); outline.closePath();
    const hull = mesh(new THREE.ExtrudeGeometry(outline, { depth: 2.7, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 }), hullMat, d.x, -.12, 0);
    hull.rotation.x = Math.PI / 2;
    const deck = mesh(new THREE.ShapeGeometry(outline), deckMat, d.x, 0, 0); deck.rotation.x = Math.PI / 2;
    deck.material.side = THREE.DoubleSide;
    const uv = deck.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
    for (let z = -l + .5; z < l; z += .55) box(d.x, .006, z, d.w - .2, .013, .025, hullMat);
    // Open the grappling-side rail exactly where the walkable gangways meet it.
    for (const side of [-1, 1]) {
      const gapSide = d.team === 'crew' ? side === 1 : side === -1;
      for (let z = -l + .6; z < l - .6; z += .7) {
        if (gapSide && g.bridges.some(b => Math.abs(z - b.z) < 1.45)) continue;
        cylinder(d.x + side * (w - .08), .5, z, .045, .06, 1, trim);
        box(d.x + side * (w - .08), 1.03, z, .15, .12, .71, trim);
      }
    }
    const mast = g.cover.find(c => c.kind === 'mast' && c.x === d.x);
    cylinder(mast.x, mast.h / 2, mast.z, .16, mast.w / 2, mast.h, hullMat);
    const yard = cylinder(d.x, 8.6, 0, .065, .1, d.w + 2, trim); yard.rotation.z = Math.PI / 2;
    const sailGeo = new THREE.PlaneGeometry(d.w + 1.3, 4, 12, 10), p = sailGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) / (d.w + 1.3) * Math.PI) * Math.cos(p.getY(i) / 4 * Math.PI) * .7);
    sailGeo.computeVertexNormals(); canvas.side = THREE.DoubleSide;
    mesh(sailGeo, canvas, d.x, 6.6, .2);
    for (const side of [-1, 1]) {
      line([[d.x, 10.6, 0], [d.x + side * w, 1, l * .65]], .025, trim);
      line([[d.x, 10.6, 0], [d.x + side * w, 1, -l * .65]], .025, trim);
    }
    box(d.x, 10.8, .1, 1.1, .55, .03, d.team === 'crew' ? blue : red);
  }
  for (const b of g.bridges) {
    box(b.x, -.06, b.z, b.w, .12, b.d, deckMat);
    for (const side of [-1, 1]) line([[g.ownX + g.decks[0].w / 2 - .2, 1, b.z + side * 1.1],
      [b.x, .62, b.z + side * 1.1], [g.enemyEdge + .2, 1, b.z + side * 1.1]], .035, trim);
  }
  for (const c of g.cover) if (c.kind !== 'mast') {
    if (c.kind === 'cannon') {
      const barrel = cylinder(c.x, c.h - .19, c.z, .15, .19, c.w, iron);
      barrel.rotation.z = Math.PI / 2;
      box(c.x - c.side * .15, .25, c.z, .7, .35, c.d, trim);
      continue;
    }
    box(c.x, c.h / 2, c.z, c.w - .04, c.h, c.d - .04, hullMat);
    for (const y of [.15, c.h - .15]) box(c.x, y, c.z, c.w, .09, c.d, trim);
    if (c.kind === 'cabin') {
      for (const side of [-1, 1]) box(c.x + side * c.w * .27, 1.55, c.z + c.d / 2 + .03, .65, .6, .05, blue);
      box(c.x, c.h + .08, c.z, c.w + .25, .16, c.d + .2, trim);
    }
  }
  // Batch in local coordinates; add the shared world height only after merging.
  stage.position.y = 0; batchPort(architecture); stage.position.y = kit.eyeOffset;
  const hemisphere = kit.scene.children.find(o => o.isHemisphereLight); hemisphere.intensity = 1.7;
  const sun = kit.scene.children.find(o => o.isDirectionalLight); sun.intensity = 2.8;
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 40, bottom: -40, near: 1, far: 120 });
  sun.shadow.normalBias = .03; sun.shadow.bias = -.0003;
  const ocean = new Ocean(kit.scene); townSky(kit.scene);
  const horizon = kit.scene.background, zenith = new THREE.Color(0x648797);
  const dir = sun.position.clone().normalize().toArray();
  kit.updateWater = (time, camera) => {
    ocean.setLens(camera.fov, innerHeight);
    ocean.update(time, 0, 0, camera.position, { dir, amp: .7, low: .2, moon: false }, horizon, .45, zenith);
  };
  const dispose = kit.dispose; kit.dispose = () => {
    sun.shadow.map?.dispose(); ocean.uniforms.uWakeMap.value.dispose(); dispose();
  };
  return kit;
}
