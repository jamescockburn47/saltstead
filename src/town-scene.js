import * as THREE from 'three';
import { sceneKit } from './adventure-scene.js';
import { portArt, batchPort } from './port-art.js';
import { townBuilding } from './town-buildings.js';
import { portPerson } from './port-person.js';
import { Ocean } from './ocean.js';
import { dressTown, townSky } from './town-dressing.js';
import { buildShip } from './ship.js';
import { hullById } from './shipyard.js';
import { LIVERIES } from './livery.js';
import { townLandmark } from './town-landmarks.js';
import { regionalQuay } from './town-quays.js';

export function townScene(layout, env = {}) {
  const night = Math.max(0, Math.min(1, env.nightness || 0));
  const gloom = Math.max(0, Math.min(1, env.gloom || 0));
  const raining = env.weatherState === 'rain' || env.weatherState === 'storm';
  const kit = sceneKit(false), root = new THREE.Group(); kit.scene.add(root);
  const art = portArt(root), { box, cylinder, mesh, material } = art;
  kit.scene.background.set(0xb6c9c8); kit.scene.fog.color.set(0xb6c9c8);
  const dusk = Math.sin(night * Math.PI);
  const hemi = kit.scene.children.find(o => o.isHemisphereLight);
  hemi.intensity = Math.max(0.28, 1.25 * (1 - night * 0.72) * (1 - gloom * 0.35));
  const sun = kit.scene.children.find(o => o.isDirectionalLight);
  sun.intensity = Math.max(0.35, 2.5 * (1 - night * 0.82) * (1 - gloom * 0.5));
  sun.color.setHex(night > 0.6 ? 0x8eaad6 : dusk > 0.35 ? 0xf6b57a : 0xfff4dc);
  sun.position.set(-35, 48 - dusk * 24, -12); sun.target.position.set(0, 0, 30); kit.scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 70, bottom: -65, near: 1, far: 180 });
  sun.shadow.bias = -.0003; sun.shadow.normalBias = .025;
  const stone = material('stone', 0xa5a28c), ground = material('stone', 0xb4b09a);
  const wood = material('wood', 0x756044), iron = material('plaster', 0x343936);
  const canvas = material('plaster', 0xd0c3a3), red = material('plaster', 0x895947);
  box(0, -1.55, 49, 88, 3, 126, stone);
  box(0, -.055, 30, 29.7, .11, 84, ground);
  // Narrow kerbs, gutters and quay coping establish human scale.
  for (const side of [-1, 1]) {
    box(side * 7.4, .025, 30, .18, .08, 84, stone);
    box(side * 7.65, .001, 30, .3, .02, 84, iron);
  }
  for (let x = -43; x < 44; x += 1.3) box(x, .06, -12.5, 1.23, .2, .9, stone);
  layout.buildings.forEach((b, i) => townBuilding(art, root, b, layout.style, i));
  function barrel(x, z, size = 1) {
    const points = [[.34, 0], [.39, .1], [.44, .4], [.45, .65], [.41, .95], [.35, 1.1]].map(([r, y]) => new THREE.Vector2(r * size, y * size));
    mesh(new THREE.LatheGeometry(points, 16), wood, x, 0, z);
    cylinder(x, 1.07 * size, z, .345 * size, .345 * size, .05, wood);
    for (const y of [.13, .37, .86, 1.03]) {
      const band = mesh(new THREE.TorusGeometry((y < .2 || y > 1 ? .385 : .433) * size, .025, 6, 16), iron, x, y * size, z);
      band.rotation.x = Math.PI / 2;
    }
  }
  const lampGlow = night > 0.25 || gloom > 0.55;
  const lampGlass = lampGlow
    ? new THREE.MeshBasicMaterial({ color: 0xffd17a })
    : canvas;
  const lampLights = [];
  function lantern(x, z) {
    cylinder(x, 1.65, z, .046, .08, 3.3, iron);
    box(x, 3.37, z, .3, .45, .3, lampGlass);
    cylinder(x, 3.66, z, .015, .26, .2, iron, root, 4).rotation.y = Math.PI / 4;
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * .15, 3.37, z + b * .15, .025, .48, .025, iron);
    if (lampGlow && lampLights.length < 4 && (z === 1 || z === 33)) {
      const pl = new THREE.PointLight(0xffb85c, 2.4 * Math.max(night, gloom * 0.7), 24, 1.5);
      pl.position.set(x, 3.5 + 2.7, z);
      kit.scene.add(pl);
      lampLights.push(pl);
    }
  }
  for (let z = 1; z < 69; z += 16) for (const side of [-1, 1]) lantern(side * 8.3, z);
  kit.people = []; kit.workers = [];
  for (const [i, s] of (layout.alley ? [...layout.services, layout.alley] : layout.services).entries()) {
    if (s.id === 'tender') { kit.label('QUAY · return to ship', 0, 2.6, -10, 3.8); continue; }
    const person = portPerson(i + 2, s.id === 'yard' ? 'shipwright' : 'merchant', null, layout.style);
    person.group.position.set(s.x, 0, s.z + 1.65); person.group.rotation.y = Math.PI;
    kit.scene.add(person.group); kit.workers.push(person);
    // Smaller physical signboards at the shop threshold instead of giant floating banners.
    const sign = kit.label(s.name, s.x, 2.95, s.z + 2.2, s.id === 'notice' ? 3 : 4.6);
    cylinder(s.x - 2.1, 1.5, s.z + 2.3, .065, .085, 3, wood);
    sign.material.depthTest = true;
    if (s.id === 'notice') {
      box(s.x, 1.35, s.z + 2.3, 2.5, 1.65, .15, wood);
      for (let j = 0; j < 5; j++) box(s.x - .9 + j * .43, 1.4 + (j % 2) * .2, s.z + 2.2, .36, .6, .015, canvas);
    } else {
      box(s.x, .91, s.z + 2.6, 2.8, .12, 1, wood);
      for (const side of [-1, 1]) box(s.x + side * 1.15, .45, s.z + 2.6, .13, .9, .72, wood);
      barrel(s.x + 2.9, s.z + 2.8, .85);
    }
    if (s.id === 'market') {
      for (let j = 0; j < 10; j++) {
        const canopy = box(s.x - 2.25 + j * .5, 2.65, s.z + 2.7, .5, .035, 3.2, j % 2 ? canvas : red);
        canopy.rotation.x = .12;
        box(s.x - 2.25 + j * .5, 2.3, s.z + 1.15, .5, .25, .04, j % 2 ? canvas : red);
      }
      for (const side of [-1, 1]) cylinder(s.x + side * 2.4, 1.32, s.z + 1.15, .045, .055, 2.64, wood);
      for (let j = 0; j < 28; j++) mesh(new THREE.SphereGeometry(.11, 8, 6), j % 2 ? red : canvas,
        s.x - 1.15 + (j % 7) * .37, 1.07, s.z + 2.3 + Math.floor(j / 7) * .19);
    }
  }
  for (let i = 0; i < 18; i++) barrel((i % 2 ? -1 : 1) * (10 + i % 3 * 1.1), -9 + Math.floor(i / 6) * 1.3, .75 + (i % 3) * .12);
  box(0, -.08, -16, 4, .25, 8, wood);
  for (const side of [-1, 1]) for (let z = -19; z < -11; z += 3) cylinder(side * 1.9, -1, z, .17, .22, 2.6, wood);
  townLandmark(art, root, layout);
  regionalQuay(art, root, layout);
  // Dockside crane: sloping brace, pulley and suspended rope, all cylindrical.
  const craneBoom = new THREE.Group();
  craneBoom.position.set(9, 4.7, -7);
  const boomBar = new THREE.Mesh(new THREE.BoxGeometry(4.6, .23, .25), wood); boomBar.position.set(1.6, 0, 0);
  const boomRope = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 3, 6), canvas); boomRope.position.set(3.5, -1.55, 0);
  const boomCrate = new THREE.Mesh(new THREE.BoxGeometry(.85, .75, .85), wood); boomCrate.position.set(3.5, -3.1, 0);
  craneBoom.add(boomBar, boomRope, boomCrate);
  kit.scene.add(craneBoom);
  cylinder(9, 2.4, -7, .2, .28, 4.8, wood);
  for (let i = 0; i < 10; i++) {
    const citizen = portPerson(i, 'sailor', null, layout.style); kit.scene.add(citizen.group);
    kit.people.push({ ...citizen, phase: i * 10, side: i % 2 ? -1 : 1 });
  }
  dressTown(art, root, layout.style, layout.plan);
  batchPort(root);
  // Quay coordinates remain local for walking; raise the district, not the sea shader.
  const district = new THREE.Group();
  for (const child of [...kit.scene.children]) if (!child.isLight && child !== sun.target) district.add(child);
  district.position.y = 2.7; kit.scene.add(district); kit.eyeOffset = 2.7;
  // Keep the same water shading as the voyage, in a sheltered local harbour frame.
  const ocean = new Ocean(kit.scene);
  const skyCols = townSky(kit.scene, env);
  kit.scene.background.copy(skyCols.mid);
  kit.scene.fog.color.copy(skyCols.mid);
  craneBoom.position.y += 2.7;
  // Moor the player's ACTUAL ship (with hull class, livery & mythic relics) beside the quay!
  const ownDef = hullById(env.hullId || (layout.style === 'english' ? 'schooner' : 'brig'));
  const ownLiv = env.faction ? (LIVERIES[env.faction] || null) : null;
  const moored = buildShip({ ...ownDef, livery: ownLiv });
  moored.group.position.set(-22, 0, -30); moored.group.rotation.y = Math.PI / 2;
  moored.setAnchor(true); moored.setSail(Math.PI / 2, 0, 0, 0, true);
  moored.setLantern(lampGlow);
  if (moored.setRelics && env.relics?.length) moored.setRelics(env.relics);
  kit.scene.add(moored.group);
  let prizeHull = null;
  if ((env.fleetSize || 0) > 0) {
    prizeHull = buildShip(hullById('schooner'));
    prizeHull.group.position.set(22, 0, -34); prizeHull.group.rotation.y = -Math.PI / 2.2;
    prizeHull.setAnchor(true); prizeHull.setSail(0, 0, 0, 0, true); prizeHull.setLantern(lampGlow);
    kit.scene.add(prizeHull.group);
  }
  let rainMesh = null;
  if (raining) {
    const rPos = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) { rPos[i * 3] = ((i * 37) % 70) - 35; rPos[i * 3 + 1] = ((i * 19) % 24); rPos[i * 3 + 2] = ((i * 53) % 86) - 14; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    rainMesh = new THREE.Points(rg, new THREE.PointsMaterial({ color: 0xc8dce6, size: 0.25, transparent: true, opacity: 0.6 }));
    kit.scene.add(rainMesh);
  }
  const horizon = kit.scene.background, zenith = skyCols.top;
  const sunDir = sun.position.clone().sub(sun.target.position).normalize().toArray();
  kit.updateWater = (time, camera) => {
    ocean.setLens(camera.fov, innerHeight);
    ocean.update(time, 0, 0, camera.position, { dir: sunDir, amp: Math.max(.18, .65 * (1 - night * .6)), low: .15 + dusk * .3, moon: night > .65 }, horizon, .25, zenith);
    craneBoom.rotation.y = Math.sin(time * 0.35) * 0.38;
    moored.group.position.y = Math.sin(time * 1.1) * 0.16;
    moored.group.rotation.z = Math.sin(time * 0.85) * 0.03;
    if (prizeHull) prizeHull.group.position.y = Math.sin(time * 1.0 + 1.4) * 0.14;
    if (rainMesh) {
      const p = rainMesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - 0.38;
        if (y < 2.5) y = 24;
        p.setY(i, y);
      }
      p.needsUpdate = true;
    }
  };
  kit.sun = sun;
  const dispose = kit.dispose; kit.dispose = () => {
    sun.shadow.map?.dispose(); ocean.uniforms.uWakeMap.value.dispose(); dispose();
  };
  return kit;
}
