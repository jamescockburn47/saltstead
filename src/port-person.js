// Rounded, articulated age-of-sail people, with deterministic faces and dress.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crewDress } from './crew-dress.js';

export function portPerson(seed = 0, role = 'sailor', uniform = null, region = 'caribbean', faction = null) {
  const group = new THREE.Group(), joints = [];
  const dress = faction ? crewDress(faction, seed) : null;
  group.userData.faction = dress?.faction || null;
  const east = ['chinese', 'japanese', 'straits'].includes(region), south = ['indian', 'bengali', 'swahili'].includes(region);
  const regional = east || south;
  const palette = [0x455d61, 0x79694e, 0x764b3e, 0x515246, 0x394656, 0x887968];
  const mat = color => new THREE.MeshStandardMaterial({ color, roughness: .88 });
  const coatColor = dress?.coat ?? uniform ?? palette[seed % palette.length];
  const coat = mat(coatColor), skin = mat([0xb98260, 0x875438, 0xd7aa82, 0x65432f][seed % 4]);
  const linen = mat(dress?.shirt ?? 0xc8bea5), leather = mat(0x392d25), hair = mat(seed % 3 ? 0x352b24 : 0x756355);
  const gold = mat(0xa48951), dark = mat(0x302e2a), eyes = mat(0x282722);
  const trousers = dress ? mat(dress.trousers) : linen, trim = dress ? mat(dress.trim) : linen;
  function shape(geo, material, x, y, z, scale, parent = group) {
    const mesh = new THREE.Mesh(geo, material); mesh.position.set(x, y, z);
    if (scale) mesh.scale.set(...scale); mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  }
  const oval = (m, x, y, z, scale, parent) => shape(new THREE.SphereGeometry(1, 12, 8), m, x, y, z, scale, parent);
  const taper = (m, top, bottom, h, x, y, z, parent, scale) => shape(new THREE.CylinderGeometry(top, bottom, h, 12), m, x, y, z, scale, parent);
  const hips = new THREE.Group(); group.add(hips);
  taper(coat, .19, .25, .52, 0, 1.09, 0, hips, [1, 1, .65]);
  oval(coat, 0, 1.32, 0, [.25, .12, .14], hips);
  taper(linen, .08, .09, .13, 0, 1.43, 0, hips);
  oval(linen, 0, 1.29, .139, [.065, .13, .018], hips);
  if (!regional) for (const side of [-1, 1]) {
    const lapel = new THREE.Shape(); lapel.moveTo(side * .035, 1.15);
    lapel.lineTo(side * .17, 1.34); lapel.lineTo(side * .08, 1.4); lapel.closePath();
    const m = new THREE.MeshStandardMaterial({ color: coatColor, roughness: .95, side: THREE.DoubleSide });
    shape(new THREE.ExtrudeGeometry(lapel, { depth: .014, bevelEnabled: false }), m, 0, 0, .136, null, hips);
  }
  taper(leather, .24, .24, .065, 0, .98, 0, hips, [1, 1, .67]);
  oval(gold, .01, .98, .164, [.041, .032, .012], hips);
  if (dress?.belts) for (const side of [-1, 1]) {
    const belt = shape(new THREE.BoxGeometry(.055, .53, .026), trim, 0, 1.19, .175, null, hips);
    belt.rotation.z = side * .65;
  }
  if (dress?.sash) {
    taper(trim, .247, .247, .12, 0, .99, 0, hips, [1, 1, .69]);
    shape(new THREE.BoxGeometry(.09, .3, .025), trim, -.19, .81, .16, null, hips).rotation.z = -.2;
  }
  if (dress?.vest) oval(linen, 0, 1.19, .16, [.105, .18, .025], hips);
  for (const side of [-1, 1]) {
    if (!regional) for (let i = 0; i < 4; i++) oval(gold, side * .135, 1.09 + i * .065, .139, [.012, .012, .01], hips);
    const leg = new THREE.Group(); leg.position.set(side * .115, .85, 0); hips.add(leg);
    taper(trousers, .095, .07, .36, 0, -.18, 0, leg);
    const knee = new THREE.Group(); knee.position.y = -.35; leg.add(knee);
    oval(trousers, 0, 0, 0, [.072, .08, .074], knee);
    taper(trousers, .065, .04, .35, 0, -.17, 0, knee);
    oval(leather, 0, -.41, .055, [.078, .09, .15], knee);
    const arm = new THREE.Group(); arm.position.set(side * .255, 1.32, 0); hips.add(arm);
    oval(coat, 0, -.065, 0, [.079, .12, .083], arm);
    taper(coat, .081, .062, .29, 0, -.18, 0, arm);
    const elbow = new THREE.Group(); elbow.position.y = -.32; arm.add(elbow);
    taper(coat, .064, .048, .26, 0, -.13, .005, elbow);
    taper(linen, .056, .056, .05, 0, -.25, .005, elbow);
    oval(skin, 0, -.31, .015, [.039, .06, .027], elbow);
    for (let finger = 0; finger < 4; finger++) oval(skin, -.026 + finger * .017, -.366, .018, [.009, .026, .012], elbow);
    elbow.rotation.x = -.18;
    joints.push({ leg, knee, arm, elbow, side });
  }
  const head = new THREE.Group(); head.position.y = 1.56; hips.add(head);
  oval(skin, 0, 0, 0, [.105, .146, .105], head);
  oval(skin, 0, -.077, .027, [.078, .063, .078], head);
  oval(hair, 0, .048, -.035, [.11, .11, .09], head);
  oval(skin, 0, -.011, .106, [.025, .039, .032], head);
  for (const side of [-1, 1]) {
    oval(skin, side * .103, -.025, -.006, [.02, .038, .027], head);
    oval(linen, side * .042, .021, .089, [.017, .007, .008], head);
    oval(eyes, side * .042, .021, .096, [.006, .006, .004], head);
    oval(hair, side * .042, .039, .087, [.022, .004, .008], head);
  }
  oval(hair, 0, -.067, .097, [.033, .007, .008], head);
  if (seed % 3 === 0) oval(hair, 0, -.094, .054, [.073, .052, .052], head);
  if (dress) {
    if (dress.hat === 'tricorn') {
      const brim = shape(new THREE.CylinderGeometry(.235, .235, .03, 3), dark, 0, .14, 0, null, head);
      brim.rotation.y = Math.PI; taper(dark, .085, .12, .095, 0, .18, 0, head);
      if (dress.belts) oval(trim, .1, .17, .08, [.035, .035, .012], head);
    } else {
      oval(dress.sash ? trim : linen, 0, .115, -.012, [.12, .075, .12], head);
      if (dress.sash) {
        oval(trim, .105, .09, -.045, [.04, .035, .04], head);
        shape(new THREE.BoxGeometry(.04, .16, .018), trim, .12, .02, -.065, null, head);
      } else taper(coat, .125, .125, .045, 0, .095, 0, head);
    }
  } else if (regional) {
    if (east) {
      // Crossed work jacket, sash and broad sleeves; a mixed port population.
      const collar = shape(new THREE.BoxGeometry(.045, .31, .025), linen, .04, 1.27, .15, null, hips); collar.rotation.z = -.45;
      taper(coat, .24, .3, .3, 0, .86, 0, hips, [1, 1, .65]);
      taper(region === 'japanese' ? dark : linen, .245, .245, .12, 0, 1.01, 0, hips, [1, 1, .67]);
      if (role === 'sailor' && seed % 3 === 0) {
        taper(linen, .02, .28, .14, 0, .22, 0, head);
      } else if (region !== 'japanese') oval(dark, 0, .12, -.01, [.12, .06, .12], head);
      else oval(hair, 0, .14, -.05, [.05, .06, .07], head);
    } else {
      taper(linen, .2, .29, .64, 0, .91, 0, hips, [1, 1, .65]);
      taper(coat, .25, .25, .08, 0, 1.01, 0, hips, [1, 1, .66]);
      if (seed % 2 === 0 || role === 'merchant') {
        oval(linen, 0, .13, 0, [.14, .07, .13], head);
        for (let i = 0; i < 3; i++) {
          const wrap = shape(new THREE.TorusGeometry(.115, .018, 6, 16), linen, 0, .13 + i * .02, 0, null, head);
          wrap.rotation.x = Math.PI / 2; wrap.rotation.z = .15;
        }
      }
    }
  } else if (role === 'merchant') {
    taper(dark, .12, .16, .035, 0, .125, 0, head, [1.35, 1, 1.2]);
    taper(dark, .095, .105, .16, 0, .2, 0, head);
  } else if (seed % 2 === 0) {
    const brim = shape(new THREE.CylinderGeometry(.22, .22, .022, 3), dark, 0, .13, 0, null, head);
    brim.rotation.y = Math.PI; taper(dark, .085, .12, .095, 0, .17, 0, head);
  } else {
    oval(coat, 0, .12, -.02, [.119, .062, .112], head);
    taper(coat, .107, .109, .04, 0, .104, 0, head);
  }
  if (role === 'shipwright') oval(linen, 0, .95, .16, [.18, .32, .03], hips);
  // Merge each rigid limb independently: animation costs joints, not facial draw calls.
  group.traverse(parent => {
    const meshes = parent.children.filter(o => o.isMesh), batches = new Map();
    for (const m of meshes) {
      m.updateMatrix(); const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
      const list = batches.get(m.material) || []; list.push(g); batches.set(m.material, list);
      parent.remove(m); m.geometry.dispose();
    }
    for (const [material, list] of batches) {
      const m = new THREE.Mesh(mergeGeometries(list), material); list.forEach(g => g.dispose());
      m.castShadow = m.receiveShadow = true; parent.add(m);
    }
  });
  let time = seed;
  function animate(dt, moving) {
    time += dt; const stride = moving ? Math.sin(time * 6) : 0;
    hips.position.y = moving ? Math.abs(Math.sin(time * 6)) * .022 : Math.sin(time * 1.6) * .005;
    for (const j of joints) {
      j.leg.rotation.x = stride * .42 * j.side;
      j.knee.rotation.x = Math.max(0, -stride * j.side) * .48;
      j.arm.rotation.x = -stride * .25 * j.side;
      j.arm.rotation.z = j.side * .06;
    }
    head.rotation.y = moving ? Math.sin(time * .7) * .08 : Math.sin(time * .5) * .18;
  }
  function combatPose(weapon, preparing) {
    for (const j of joints) {
      j.arm.rotation.x = weapon === 'sword' ? (preparing ? -1.4 : -.3) : -1.12;
      j.elbow.rotation.x = weapon === 'musket' && j.side < 0 ? -.45 : -.15;
    }
  }
  return { group, animate, combatPose };
}
