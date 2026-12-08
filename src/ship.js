// The hulls — procedural low-poly geometry, flat-shaded, zero assets.
// buildShip(def) raises any rung of the shipwright's ladder from its yard
// row (shipyard.js): the sloop's proportions scaled by the spec's frame
// (shipframe.js frameFor), then dressed by the def — masts, SQUARE courses
// for the big hulls, a sterncastle for the galleon, and a visible row of
// CANNON at the gun posts main.js actually fires from. Returns
// { group, deck, setSail, setLantern, setAnchor, setHelm } — group carries
// position + attitude, the captain is parented to `deck` so the whole ship is
// one moving frame, setLantern lights the masthead after dark, setAnchor lets
// the ground tackle go (catted anchor swaps for a cable run out the hawse),
// setHelm(rudder) spins the wheel / sweeps the tiller with the live helm.

import * as THREE from 'three';
import { SLOOP } from './shipphysics.js';
import { frameFor, hullDimensions, gunPosts, holdFor } from './shipframe.js';
import { tackSign } from './sailing.js';
import { woodPixels } from './woodgrain.js';
import { flagPixels } from './livery.js';
import { buildCaptainInterior, buildVoyageChest } from './captain-interior.js';

// wood tones now live as RGB bases in the woodMat calls below
const SAILC = 0xe8e0cc, ROPE = 0x3a2c1c;

function mat(color) { return new THREE.MeshPhongMaterial({ color, flatShading: true, shininess: 8 }); }

// plank texture from the pure pixel generator (woodgrain.js) — NearestFilter
// keeps the seams crisp at low-poly scale, sRGB because the palette is authored
// by eye. rotate=true turns the planks 90° (deck planks run fore-and-aft).
function woodTex(opts, { rotate = false, repeat = [1, 1] } = {}) {
  const { w, h, data } = woodPixels(opts);
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  if (rotate) { tex.center.set(0.5, 0.5); tex.rotation = Math.PI / 2; }
  tex.needsUpdate = true;
  return tex;
}

function woodMat(opts, texOpts) {
  return new THREE.MeshPhongMaterial({
    map: woodTex(opts, texOpts), flatShading: true, shininess: 8,
  });
}

// hull: a box tapered toward the bow and pinched at the keel — five minutes
// of vertex pushing beats any asset file. s is the hull's scale against the
// unit sloop. hullBase: the strake palette —
// honest trade wood by default; a livery (livery.js) paints her side's colours.
function buildHull(s, hullBase = [110, 74, 47]) {
  const { length: L, width: W } = hullDimensions({ length: s * 9 });
  const H = 1.7 * s;
  // 12 z-segments: the old 6 made the bow a stepped snout — the entry needs
  // enough stations to read as a CURVE
  const geo = new THREE.BoxGeometry(W, H, L, 1, 1, 12);
  const pos = geo.attributes.position;
  const zMax = L / 2;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), z = pos.getZ(i);
    let sx = 1;
    const t = z / zMax;
    // the entry: a long easy taper that sharpens toward the stem — a fine
    // bow, not a shovel. Below the waterline it hollows further (the
    // cutwater), so the forefoot knifes instead of ploughing.
    if (t > 0.15) {
      const u = (t - 0.15) / 0.85;
      sx *= 1 - 0.96 * u ** 2.1;
      if (y < 0) sx *= 1 - 0.5 * u;
    }
    if (t < -0.7) sx *= 0.82;                                   // stern tuck
    if (y < 0) sx *= 0.55;                                      // keel pinch
    pos.setX(i, pos.getX(i) * sx);
    if (y > 0) {
      // the sheer line: an easy rise forward to the stem head, a small lift
      // at the quarterdeck — the classic saucer profile, not a flat slab
      if (t > 0.3) pos.setY(i, y + 0.42 * s * ((t - 0.3) / 0.7) ** 1.5);
      else if (t < -0.6) pos.setY(i, y + 0.14 * s * ((-t - 0.6) / 0.4));
    } else if (t > 0.55) {
      // the forefoot sweeps UP toward the stem — no more square box corner
      // dragging ahead of the bow
      pos.setY(i, y + (H * 0.42) * ((t - 0.55) / 0.45) ** 1.7);
    }
  }
  geo.computeVertexNormals();
  // strakes: 8 plank courses up the topsides, grain running bow to stern
  return new THREE.Mesh(geo, woodMat({ base: hullBase, nPlanks: 8, seed: 7 }));
}

// the ship's wheel — brig and up (shipyard def.wheel): a pedestal, a
// spoked rim, and it SPINS with the live rudder (setHelm). The small hulls
// keep their honest tiller.
function buildWheel(D, s, sparMat, hubMat) {
  const g = new THREE.Group();
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.62 * s, 0.12 * s), sparMat);
  pedestal.position.y = 0.31 * s;
  g.add(pedestal);
  const wheel = new THREE.Group();
  wheel.position.y = 0.74 * s;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34 * s, 0.035 * s, 5, 10), sparMat);
  wheel.add(rim);
  // four spokes through the hub = eight handles proud of the rim
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024 * s, 0.024 * s, 0.94 * s, 4), sparMat);
    spoke.rotation.z = (i * Math.PI) / 4;
    wheel.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 6, 4), hubMat);
  wheel.add(hub);
  g.add(wheel);
  return { group: g, wheel };
}

// one SQUARE rig: mast + braced yards + rectangular courses, planted at
// deck-local z — the big-ship silhouette. The rig group braces (rotates)
// toward the wind in setSail; kind: 'square'.
function buildSquareRig(D, s, sparMat, z, mastH, yardW, sailC = SAILC) {
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.15 * s, mastH, 6), sparMat);
  mast.position.set(0, D.y + mastH / 2, z);

  const rig = new THREE.Group();
  rig.position.set(0, 0, z);

  const sails = [];
  const sailMat = new THREE.MeshPhongMaterial({ color: sailC, flatShading: true, side: THREE.DoubleSide });
  // course low and broad, topsail high and narrow
  for (const [hFrac, wFrac, drop] of [[0.62, 1, 0.34], [0.9, 0.7, 0.2]]) {
    const yH = D.y + mastH * hFrac;
    const w = yardW * wFrac;
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, w, 5), sparMat);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, yH, 0);
    rig.add(yard);
    // the sail hangs from the yard, foot drawn a touch aft — enough belly
    // to read as a drawing sail without cloth simulation
    const dropH = mastH * drop;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      -w / 2, yH - 0.06 * s, 0,
      w / 2, yH - 0.06 * s, 0,
      w * 0.42, yH - dropH, -0.5 * s,
      -w / 2, yH - 0.06 * s, 0,
      w * 0.42, yH - dropH, -0.5 * s,
      -w * 0.42, yH - dropH, -0.5 * s,
    ], 3));
    geo.computeVertexNormals();
    const sail = new THREE.Mesh(geo, sailMat);
    rig.add(sail);
    sails.push(sail);
  }
  return { mast, rig, sails, kind: 'square', baseY: 0 };
}

// one fore-and-aft rig: mast + swinging boom + triangular sail, planted at
// deck-local z. Returns { mast, rig, sail } — the rig group swings in setSail.
function buildRig(D, s, sparMat, z, mastH, boomL, sailC = SAILC) {
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.13 * s, mastH, 6), sparMat);
  mast.position.set(0, D.y + mastH / 2, z);

  const rig = new THREE.Group();
  rig.position.set(0, 0, z);

  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * s, 0.055 * s, boomL, 5), sparMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, D.y + 1.55 * s, -boomL / 2);
  rig.add(boom);

  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, D.y + 1.6 * s, -0.05 * s,
    0, D.y + 1.6 * s, -(boomL - 0.1 * s),
    0, D.y + mastH * 0.93, -0.05 * s,
  ], 3));
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo,
    new THREE.MeshPhongMaterial({ color: sailC, flatShading: true, side: THREE.DoubleSide }));
  rig.add(sail);

  // the mainsheet: boom end down to the deck, riding IN the rig group so it
  // swings with the boom it controls
  const sheetGeo = new THREE.BufferGeometry();
  sheetGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, D.y + 1.52 * s, -(boomL - 0.15 * s),
    0, D.y + 0.08 * s, -(boomL * 0.8),
  ], 3));
  rig.add(new THREE.Line(sheetGeo, new THREE.LineBasicMaterial({ color: 0x241b10 })));

  return { mast, rig, sails: [sail], kind: 'foreaft' };
}

// def: a shipyard.js HULLS row, or any { spec, masts, guns, square, castle,
// livery }. livery (livery.js LIVERIES row) paints her side's colours and
// flies her flag — absent, she wears honest trade wood. The legacy call
// buildShip(spec, masts) still works — old savours of the sloop years call
// it that way.
export function buildShip(def = SLOOP, legacyMasts) {
  if (def && def.maxSpeed !== undefined) def = { spec: def, masts: legacyMasts || 1, guns: 1 };
  const spec = def.spec || SLOOP;
  const masts = def.masts || 1;
  const liv = def.livery || null;
  const sailC = liv ? liv.sails : SAILC;
  const F = frameFor(spec), D = F.deck, s = F.scale;
  const group = new THREE.Group();

  const hull = buildHull(s, liv ? liv.hullBase : undefined);
  hull.position.y = D.y - 0.95 * s;
  group.add(hull);

  const deck = new THREE.Group();
  deck.position.y = 0;
  group.add(deck);

  // deck planks laid fore-and-aft (rotate turns the bands 90°)
  const deckPlank = new THREE.Mesh(
    new THREE.BoxGeometry((D.maxX + 0.15 * s) * 2, 0.12 * s, D.maxZ - D.minZ),
    woodMat({ base: [154, 122, 82], nPlanks: 10, seed: 11, vary: 0.10 }, { rotate: true }));
  deckPlank.position.set(0, D.y - 0.06 * s, (D.maxZ + D.minZ) / 2);
  group.add(deckPlank);

  // gunwale rails
  const railMat = woodMat({ base: liv ? liv.trimBase : [83, 54, 31], nPlanks: 2, seed: 3, vary: 0.12 });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 * s, 0.5 * s, D.maxZ - D.minZ), railMat);
    rail.position.set(side * (D.maxX + 0.08 * s), D.y + 0.2 * s, (D.maxZ + D.minZ) / 2);
    group.add(rail);
  }

  // spars: staved grain running up the stick, not hooped around it
  const sparMat = woodMat({ base: [83, 54, 31], nPlanks: 3, seed: 5, vary: 0.10 }, { rotate: true });

  // THE SAIL PLAN — the silhouette that tells the classes apart at a mile:
  //   1 mast            sloop / cutter — one fore-and-aft main
  //   2 masts, fore-aft schooner — two raked triangles
  //   2 masts, square   brig / corvette — braced yards and courses
  //   3 masts, square   frigate / galleon — square fore + main, spanker aft
  const rigs = [];
  const sticks = []; // { z, h } per mast — the standing rigging reads this
  let mainZ = 1.2 * s, mainH = 7.4 * s;
  if (masts >= 3) {
    mainZ = 0.9 * s; mainH = 8.0 * s;
    rigs.push(buildSquareRig(D, s, sparMat, mainZ, mainH, 3.8 * s, sailC));
    rigs.push(buildSquareRig(D, s, sparMat, D.maxZ * 0.6, 7.0 * s, 3.4 * s, sailC));
    rigs.push(buildRig(D, s, sparMat, D.minZ * 0.55, 5.8 * s, 3.0 * s, sailC)); // the spanker
    sticks.push({ z: mainZ, h: mainH }, { z: D.maxZ * 0.6, h: 7.0 * s }, { z: D.minZ * 0.55, h: 5.8 * s });
  } else if (masts === 2 && def.square) {
    rigs.push(buildSquareRig(D, s, sparMat, mainZ, mainH, 3.5 * s, sailC));
    rigs.push(buildSquareRig(D, s, sparMat, D.maxZ * 0.55, 6.6 * s, 3.1 * s, sailC));
    sticks.push({ z: mainZ, h: mainH }, { z: D.maxZ * 0.55, h: 6.6 * s });
  } else if (masts === 2) {
    rigs.push(buildRig(D, s, sparMat, mainZ, mainH, 4.6 * s, sailC));
    rigs.push(buildRig(D, s, sparMat, D.maxZ * 0.55, 6.5 * s, 3.6 * s, sailC));
    sticks.push({ z: mainZ, h: mainH }, { z: D.maxZ * 0.55, h: 6.5 * s });
  } else {
    rigs.push(buildRig(D, s, sparMat, mainZ, mainH, 4.6 * s, sailC));
    sticks.push({ z: mainZ, h: mainH });
  }
  for (const r of rigs) { group.add(r.mast); group.add(r.rig); }

  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.08 * s, 2.6 * s, 5), sparMat);
  bowsprit.rotation.x = -Math.PI / 2 + 0.25;
  bowsprit.position.set(0, D.y + 0.45 * s, D.maxZ + 1.0 * s);
  group.add(bowsprit);

  // the STEM — a raked cutwater riding the leading edge of the new fine
  // entry, carrying the sheer up to the bowsprit root. The piece that makes
  // a bow read as a BOW and not the end of a box.
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 1.9 * s, 0.3 * s), railMat);
  stem.rotation.x = 0.32; // raked forward
  stem.position.set(0, D.y - 0.35 * s, D.maxZ + 0.78 * s);
  group.add(stem);

  // jib off the bowsprit, tacked to the FOREMOST mast
  const jibMastZ = masts >= 3 ? D.maxZ * 0.6 : masts === 2 ? D.maxZ * 0.55 : 1.2 * s;
  const jibGeo = new THREE.BufferGeometry();
  jibGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, D.y + 0.7 * s, D.maxZ + 2.2 * s,
    0, D.y + 1.4 * s, jibMastZ - 0.05 * s,
    0, D.y + 6.6 * s, jibMastZ - 0.05 * s,
  ], 3));
  jibGeo.computeVertexNormals();
  const jib = new THREE.Mesh(jibGeo,
    new THREE.MeshPhongMaterial({ color: sailC, flatShading: true, side: THREE.DoubleSide }));
  group.add(jib);

  // THE SIDE'S COLOURS — a sheer band down both topsides (blood red for the
  // black flag, the navy's buff chequer) and her flag at the main truck.
  // This is what tells the two services apart hull-down on the horizon.
  if (liv) {
    const bandMat = mat(liv.stripe);
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.07 * s, 0.24 * s, (D.maxZ - D.minZ) * 0.94), bandMat);
      band.position.set(side * (D.maxX + 0.3 * s), D.y - 0.32 * s, (D.maxZ + D.minZ) / 2 + 0.2 * s);
      group.add(band);
    }
  }

  // the helm: a tiller on the small hulls, a proper WHEEL from the brig up
  // (def.wheel) — both answer the live rudder through setHelm
  let wheelHandle = null, tillerGroup = null;
  if (def.wheel) {
    const w = buildWheel(D, s, sparMat, mat(0x2a2a31));
    w.group.position.set(F.helm.x, D.y, F.helm.z + 0.35 * s);
    group.add(w.group);
    wheelHandle = w.wheel;
  } else {
    tillerGroup = new THREE.Group();
    tillerGroup.position.set(F.helm.x, D.y, F.helm.z - 0.3 * s);
    const tiller = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 1.1 * s, 5), mat(ROPE));
    tiller.rotation.x = 0.9;
    tiller.position.y = 0.45 * s;
    tillerGroup.add(tiller);
    group.add(tillerGroup);
  }
  // rudder [-1..1] -> the wheel spins, the tiller sweeps (opposite the turn,
  // the way a real tiller is pushed)
  function setHelm(rudder) {
    if (wheelHandle) wheelHandle.rotation.z = -rudder * 2.4;
    else if (tillerGroup) tillerGroup.rotation.y = -rudder * 0.55;
  }

  // THE STANDING RIGGING — shrouds to every masthead, forestay to the
  // bowsprit, backstays to the quarters. One LineSegments per hull: a whole
  // lane of rigged ships costs one draw call each, and lines fade honestly
  // with distance at this art scale.
  {
    const pts = [];
    const rope = (x1, y1, z1, x2, y2, z2) => pts.push(x1, y1, z1, x2, y2, z2);
    for (const st of sticks) {
      const n = st.h > 7 * s ? 3 : 2; // tall sticks carry a third shroud
      for (const side of [-1, 1]) {
        for (let k = 0; k < n; k++) {
          const footZ = st.z - 0.7 * s + k * (1.4 * s / Math.max(1, n - 1));
          rope(side * (D.maxX + 0.06 * s), D.y + 0.45 * s, footZ,
            side * 0.04 * s, D.y + st.h * 0.8, st.z);
        }
      }
    }
    const fore = sticks.reduce((a, b) => (b.z > a.z ? b : a));
    const aft = sticks.reduce((a, b) => (b.z < a.z ? b : a));
    // forestay down to the bowsprit tip (the jib's luff made visible)
    rope(0, D.y + fore.h * 0.94, fore.z, 0, D.y + 0.77 * s, D.maxZ + 2.2 * s);
    // backstays to both quarters
    for (const side of [-1, 1]) {
      rope(0, D.y + aft.h * 0.9, aft.z,
        side * (D.maxX * 0.8), D.y + 0.45 * s, D.minZ + 0.2 * s);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    group.add(new THREE.LineSegments(rg,
      new THREE.LineBasicMaterial({ color: 0x241b10 })));
  }

  // the sterncastle — the galleon's crown: a raised aftercastle with a poop
  // above it and an ochre band along the topsides, treasure-fleet style
  if (def.castle) {
    const castleMat = woodMat({ base: [122, 82, 50], nPlanks: 5, seed: 17, vary: 0.13 });
    const brassMat = new THREE.MeshPhongMaterial({ color: 0xd6b058, shininess: 48, flatShading: true });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd584 });
    const cw = (D.maxX + 0.1 * s) * 2;
    const z0 = D.minZ * 0.97, z1 = D.minZ * 0.42;
    const castle = new THREE.Mesh(new THREE.BoxGeometry(cw, 1.35 * s, z1 - z0), castleMat);
    castle.position.set(0, D.y + 0.6 * s, (z0 + z1) / 2);
    group.add(castle);
    const poop = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.82, 0.7 * s, (z1 - z0) * 0.55), castleMat);
    poop.position.set(0, D.y + 1.6 * s, z0 + (z1 - z0) * 0.3);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.14 * s, 0.11 * s, z1 - z0 + 0.12 * s), brassMat);
    cornice.position.set(0, D.y + 1.28 * s, (z0 + z1) / 2); group.add(cornice);
    const poopTrim = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.88, 0.09 * s, (z1 - z0) * 0.6), brassMat);
    poopTrim.position.set(0, D.y + 1.96 * s, z0 + (z1 - z0) * 0.3); group.add(poopTrim);
    for (const [rowY, count, ww, wh] of [[D.y + 0.72 * s, 5, 0.22 * s, 0.34 * s], [D.y + 1.56 * s, 3, 0.24 * s, 0.28 * s]]) {
      const span = cw * (count === 5 ? 0.68 : 0.48);
      for (let i = 0; i < count; i++) {
        const wx = -span / 2 + (span * i) / (count - 1);
        const wz = count === 5 ? z0 - 0.03 * s : z0 + (z1 - z0) * 0.02 - 0.03 * s;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.07 * s, wh + 0.07 * s, 0.05 * s), brassMat);
        frame.position.set(wx, rowY, wz); group.add(frame);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.065 * s), glowMat);
        pane.position.set(wx, rowY, wz - 0.01 * s); group.add(pane);
      }
    }
    for (const side of [-1, 1]) for (const kz of [z0 + (z1 - z0) * 0.25, z0 + (z1 - z0) * 0.55]) {
      const qFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.32 * s, 0.28 * s), brassMat);
      qFrame.position.set(side * (cw / 2 + 0.02 * s), D.y + 0.74 * s, kz); group.add(qFrame);
      const qPane = new THREE.Mesh(new THREE.BoxGeometry(0.075 * s, 0.24 * s, 0.2 * s), glowMat);
      qPane.position.set(side * (cw / 2 + 0.03 * s), D.y + 0.74 * s, kz); group.add(qPane);
    }
    for (const lx of [-cw * 0.28, 0, cw * 0.28]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * s, 0.03 * s, 0.34 * s, 5), brassMat);
      post.position.set(lx, D.y + 2.1 * s, z0 + 0.08 * s); group.add(post);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.06 * s, 0.22 * s, 6), glowMat);
      lamp.position.set(lx, D.y + 2.3 * s, z0 + 0.08 * s); group.add(lamp);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1 * s, 0.1 * s, 6), brassMat);
      cap.position.set(lx, D.y + 2.45 * s, z0 + 0.08 * s); group.add(cap);
    }
    group.add(poop);
    const bandMat = mat(0xc9a24a);
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.08 * s, 0.2 * s, (D.maxZ - D.minZ) * 0.62), bandMat);
      band.position.set(side * (D.maxX + 0.28 * s), D.y - 0.45 * s, (D.maxZ + D.minZ) / 2 - 0.6 * s);
      group.add(band);
    }
  }

  // THE GUNS — a visible row of cannon at the exact posts main.js fires
  // from (shipframe.js gunPosts): black barrels run out over the rail on
  // oak carriages. The broadside you see is the broadside you throw.
  if (def.guns) {
    const gunMat = mat(0x23232a);
    for (const side of [-1, 1]) {
      for (const z of gunPosts(D, s, def.guns)) {
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075 * s, 0.095 * s, 1.15 * s, 6), gunMat);
        barrel.rotation.z = Math.PI / 2;
        barrel.position.set(side * (D.maxX + 0.35 * s), D.y + 0.36 * s, z);
        const carriage = new THREE.Mesh(
          new THREE.BoxGeometry(0.5 * s, 0.32 * s, 0.46 * s), railMat);
        carriage.position.set(side * (D.maxX - 0.32 * s), D.y + 0.16 * s, z);
        group.add(barrel, carriage);
      }
    }
  }

  // the hold: a real room below the weather deck (walked by main.js in
  // 'below' mode). Only hulls that declare one — NPC traffic never shows
  // its bilges to anybody, so it never pays for them.
  if (def.below) group.add(buildCaptainInterior({ ...def, spec }));
  else if(def.id) group.add(buildVoyageChest(spec));

  // her flag flies from the main truck: a pixel-cloth plane (livery.js
  // flagPixels), doubled so it reads from either beam. It streams AFT of
  // the masthead — a following flutter is faked with a slow scale-wobble
  // in setSail, which is all a 16x10 cloth deserves.
  let flag = null;
  if (liv && liv.flag) {
    const fp = flagPixels(liv.flag);
    const ftex = new THREE.DataTexture(fp.data, fp.w, fp.h, THREE.RGBAFormat);
    ftex.colorSpace = THREE.SRGBColorSpace;
    ftex.magFilter = THREE.NearestFilter;
    ftex.minFilter = THREE.NearestFilter;
    ftex.needsUpdate = true;
    const fgeo = new THREE.PlaneGeometry(1.5 * s, 0.95 * s);
    fgeo.translate(0, 0, 0); // hoist at the mast: shift so the left edge sits at the truck
    const fmesh = new THREE.Mesh(fgeo, new THREE.MeshBasicMaterial({
      map: ftex, side: THREE.DoubleSide, fog: false,
    }));
    // plane faces +z by default; turn it fore-and-aft so it shows a-beam,
    // trailing aft from the truck
    fmesh.rotation.y = Math.PI / 2;
    fmesh.position.set(0, D.y + mainH + 0.55 * s, mainZ - 0.8 * s);
    group.add(fmesh);
    flag = fmesh;
  }

  // the masthead lantern: a warm point at the MAIN top (the tallest stick),
  // lit after dark by setLantern. fog:false — a ship's light carries beyond
  // the haze that swallows her hull: how you find a sail at night.
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.16 * s, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc978, fog: false }));
  lantern.position.set(0, D.y + mainH + 0.25 * s, mainZ);
  lantern.visible = false;
  group.add(lantern);
  const sternBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.22 * s, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffb85c, transparent: true, opacity: 0.92, fog: false }));
  sternBeacon.position.set(0, D.y + (def.castle ? 2.15 : 1.05) * s, D.minZ - 0.15 * s);
  sternBeacon.visible = false;
  group.add(sternBeacon);
  const setLantern = (on) => { lantern.visible = !!on; sternBeacon.visible = !!on; };
  if (def.cargoDeck) {
    const crateMat = woodMat({ base: [132, 98, 58], nPlanks: 4, seed: 41, vary: 0.14 });
    const tarpMat = new THREE.MeshPhongMaterial({ color: 0xc2b28b, flatShading: true });
    for (const [cx, cz, cw, ch, cd] of [[-0.45, -0.3, 0.75, 0.55, 0.95], [0.42, -0.45, 0.65, 0.48, 0.85], [0, -0.95, 0.9, 0.42, 0.7]]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(cw * s, ch * s, cd * s), cx === 0 ? tarpMat : crateMat);
      c.position.set(cx * s, D.y + (ch * 0.5) * s, cz * s);
      group.add(c);
    }
  }
  const trophyGroup = new THREE.Group();
  group.add(trophyGroup);
  const setRelics = (relicIds = []) => {
    trophyGroup.clear();
    if (relicIds.includes('kraken-figurehead')) {
      const bone = new THREE.MeshPhongMaterial({ color: 0xe6dcc4, shininess: 40 });
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 1.05 * s, 6), bone);
      head.rotation.x = Math.PI * 0.42;
      head.position.set(0, D.y + 0.55 * s, D.maxZ + 1.25 * s);
      trophyGroup.add(head);
    }
    if (relicIds.includes('dragon-lantern')) {
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xff7b38, fog: false }));
      glow.position.set(0, D.y + (def.castle ? 2.5 : 1.35) * s, D.minZ - 0.1 * s);
      trophyGroup.add(glow);
    }
    if (relicIds.includes('ryugu-pearl')) {
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x8affea, fog: false }));
      pearl.position.set(0, D.y + mainH + 0.65 * s, mainZ);
      trophyGroup.add(pearl);
    }
  };
  // Masthead wind telltale pennant: crimson ribbon at the main truck pointing
  // straight down the apparent wind so the captain reads wind angle off the stick.
  const telltalePivot = new THREE.Group();
  telltalePivot.position.set(0, D.y + mainH + 0.88 * s, mainZ);
  const ttGeo = new THREE.BufferGeometry();
  ttGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.14 * s, 0, 0, -0.14 * s, 0, 0, 0, 1.45 * s], 3));
  ttGeo.computeVertexNormals();
  const telltale = new THREE.Mesh(ttGeo, new THREE.MeshBasicMaterial({ color: 0xd94436, side: THREE.DoubleSide }));
  telltalePivot.add(telltale);
  group.add(telltalePivot);

  // the ground tackle: an anchor CATTED at the port bow — shank, stock and
  // flukes, black iron against the strakes. setAnchor(true) lets it go: the
  // stowed anchor vanishes and a taut cable runs from the hawse down into
  // the sea ahead, so a ship riding to her anchor READS as one from a
  // cable's length away.
  const ironMat = new THREE.MeshPhongMaterial({ color: 0x1c1c22, flatShading: true, shininess: 20 });
  const catted = new THREE.Group();
  {
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.045 * s, 0.85 * s, 6), ironMat);
    catted.add(shank);
    const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 0.5 * s, 6), ironMat);
    stock.rotation.x = Math.PI / 2;
    stock.position.y = 0.36 * s;
    catted.add(stock);
    for (const side of [-1, 1]) {
      const fluke = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.1 * s, 0.06 * s), ironMat);
      fluke.position.set(side * 0.16 * s, -0.38 * s, 0);
      fluke.rotation.z = side * 0.7;
      catted.add(fluke);
    }
  }
  catted.position.set(-(D.maxX * 0.9), D.y - 0.15 * s, D.maxZ - 0.3 * s);
  group.add(catted);
  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 3.6 * s, 5),
    new THREE.MeshPhongMaterial({ color: 0x3a2c1c, flatShading: true }));
  // from the hawse at the bow, down and forward into the sea
  cable.position.set(-0.2 * s, D.y - 1.0 * s, D.maxZ + 1.3 * s);
  cable.rotation.x = 1.1;
  cable.visible = false;
  group.add(cable);
  const setAnchor = (down) => { catted.visible = !down; cable.visible = !!down; };

  // heading, trim [0..1], windFrom -> swing the rigs and belly the sails.
  // Fore-and-aft rigs SWING with the trim; square rigs BRACE — a shallower
  // sweep, yards never fore-and-aft — so the two families move differently.
  function setSail(heading, trim, windFrom, power, furled = false, trimEff = 1, t = 0) {
    const luff = furled ? 0 : Math.max(0, (0.76 - trimEff) / 0.66);
    const windToLocal = (windFrom + Math.PI) - heading;
    telltalePivot.rotation.y = windToLocal + Math.sin(t * 9.5) * (0.06 + 0.08 * power);
    telltale.scale.z = 0.75 + 0.35 * Math.min(1, power + 0.2);
    const side = tackSign(heading, windFrom);
    const belly = 0.75 + 0.25 * power;
    for (const r of rigs) {
      r.rig.rotation.y = r.kind === 'square'
        ? side * (0.2 + trim * 0.5)
        : side * trim * 1.15;
      for (const sail of r.sails) sail.scale.set(luff > 0.02 ? 1 + Math.sin(t * 27) * luff * 0.09 : 1, furled ? .08 : belly * 0.25 + 0.75, 1);
    }
    jib.rotation.y = side * (0.15 + trim * 0.5) + (luff > 0.02 ? Math.sin(t * 25 + 0.8) * luff * 0.14 : 0);
    jib.scale.y = furled ? .08 : 1;
    // the flag streams to leeward, and breathes a little with the wind
    if (flag) {
      flag.rotation.y = Math.PI / 2 + side * 0.35;
      flag.scale.x = 0.85 + 0.15 * power;
    }
  }

  return { group, deck, setSail, setLantern, setAnchor, setHelm, setRelics };
}

// the unit hull, for every caller that just wants "a ship" (the title
// diorama, the fleet astern)
export function buildSloop() {
  return buildShip({ spec: SLOOP, masts: 1, guns: 1 });
}

// Shared lightweight faction uniforms; civilian/title defaults stay unchanged.
export { buildHand } from './deckhand.js';
