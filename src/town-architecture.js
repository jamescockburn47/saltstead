// Procedural regional building components; local +Z is the public facade.
import * as THREE from 'three';

export function tiledRoof(art, g, w, d, y, roof, wood, { rise = 2, curve = 0, overhang = .7 } = {}) {
  const run = w / 2 + overhang;
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(run, d + overhang * 2, 12, 8), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getX(i) + run / 2) / run, z = p.getY(i);
      p.setXYZ(i, side * t * run, y + rise * (1 - t) + curve * t ** 5, z);
    }
    geo.computeVertexNormals(); roof.side = THREE.DoubleSide; art.mesh(geo, roof, 0, 0, 0, g);
    for (let z = -d / 2 - overhang; z <= d / 2 + overhang; z += .42) {
      const pts = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8; return new THREE.Vector3(side * t * run, y + rise * (1 - t) + curve * t ** 5 + .04, z);
      });
      art.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, .045, 4, false), roof, 0, 0, 0, g);
    }
    art.box(side * run, y + curve - .12, 0, .15, .24, d + 2 * overhang, wood, g);
  }
  const ridge = art.cylinder(0, y + rise + .08, 0, .12, .12, d + overhang * 2, roof, g);
  ridge.rotation.x = Math.PI / 2;
}

export function lattice(art, g, x, y, z, w, h, mat, diagonal = false) {
  for (const side of [-1, 1]) art.box(x + side * w / 2, y, z, .09, h + .14, .09, mat, g);
  for (const side of [-1, 1]) art.box(x, y + side * h / 2, z, w, .09, .09, mat, g);
  for (let xx = -.5 * w + .2; xx < w / 2; xx += .22) {
    const slat = art.box(x + xx, y, z, .035, h, .045, mat, g);
    if (diagonal) slat.rotation.z = .13;
  }
  for (let yy = -.5 * h + .3; yy < h / 2; yy += .3) art.box(x, y + yy, z, w, .035, .045, mat, g);
}

export function arcade(art, g, width, front, y, mat) {
  const bays = Math.max(2, Math.round(width / 3)), step = width / bays, radius = step * .4;
  for (let i = 0; i <= bays; i++) {
    const x = -width / 2 + i * step;
    art.cylinder(x, y + 1.1, front, .18, .25, 2.2, mat, g);
    art.box(x, y + 2.25, front, .55, .2, .55, mat, g);
  }
  for (let i = 0; i < bays; i++) {
    const x = -width / 2 + (i + .5) * step;
    art.mesh(new THREE.TorusGeometry(radius, .16, 6, 20, Math.PI), mat, x, y + 2.2, front, g);
  }
  art.box(0, y + 3.55, front, width + .55, .28, .8, mat, g);
}

export function hangingLantern(art, g, x, y, z, mat, frame) {
  art.cylinder(x, y + .55, z, .014, .014, .6, frame, g);
  const globe = art.mesh(new THREE.SphereGeometry(.31, 12, 10), mat, x, y, z, g); globe.scale.y = 1.35;
  for (const dy of [-.35, .35]) art.cylinder(x, y + dy, z, .18, .18, .08, frame, g);
  art.cylinder(x, y - .57, z, .018, .018, .28, frame, g);
}

export function regionalBuilding(art, g, b, style, index) {
  if (!['chinese', 'japanese', 'indian', 'bengali', 'straits', 'swahili'].includes(style)) return false;
  const { box, material } = art, w = b.d, d = b.w, h = b.h, front = d / 2;
  const east = ['chinese', 'japanese'].includes(style), japanese = style === 'japanese';
  const wood = material('wood', japanese ? 0x3c3027 : 0x654631), dark = material('wood', 0x272d2b);
  const wall = material(east ? 'plaster' : 'stone', japanese ? 0xd2cbbc : style === 'chinese' ? 0x9d9c8f :
    style === 'bengali' ? 0xa97048 : style === 'swahili' ? 0xd6c5a5 : [0xd6b888, 0xc89a72][index % 2]);
  const trim = material('plaster', east ? 0xbab7a4 : 0xe3ceaa), tile = material('roof', east ? 0x505953 : 0x955b43);
  const color = material('plaster', japanese ? 0x34495d : style === 'chinese' ? 0x983d2a : 0x94724f);
  box(0, h / 2, 0, w, h, d, wall, g); box(0, .25, 0, w + .2, .5, d + .2, wall, g);
  if (east) {
    const bays = Math.max(2, Math.floor(w / 2.4)), step = (w - 1) / bays;
    for (let i = 0; i <= bays; i++) box(-w / 2 + .5 + i * step, h / 2, front + .12, .17, h, .18, wood, g);
    for (const y of [.5, 3.4, h - .1]) box(0, y, front + .15, w + .15, .2, .23, wood, g);
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + .5 + (i + .5) * step;
      box(x, 1.8, front + .04, step - .2, 2.5, .1, dark, g);
      lattice(art, g, x, 1.9, front + .16, step - .3, 2.2, wood);
      box(x, 4.8, front + .1, step - .35, 1.8, .08, japanese ? trim : dark, g);
      lattice(art, g, x, 4.8, front + .2, step - .35, 1.8, wood);
    }
    tiledRoof(art, g, w, d, h, tile, wood, { rise: japanese ? 2.6 : 1.7, curve: japanese ? .15 : .75, overhang: 1 });
    // Shop canopy has a true sloping tiled roof, not a painted facade stripe.
    const eave = box(0, 3.1, front + .65, w + .8, .14, 1.9, tile, g); eave.rotation.x = .2;
    if (japanese) {
      for (let i = 0; i < 5; i++) box(-1 + i * .5, 2.5, front + 1.3, .46, .8, .035, color, g);
      box(w / 2 + .35, 3.4, front + .8, .065, 5.8, .065, wood, g);
      box(w / 2 + .05, 4.65, front + .8, .7, 2.1, .03, color, g);
    } else for (const x of [-w / 3, w / 3]) hangingLantern(art, g, x, 2.55, front + 1.1, color, wood);
  } else {
    const veranda = style !== 'bengali';
    for (const x of [-w / 3, 0, w / 3]) {
      box(x, 1.65, front + .04, 1.6, 2.8, .08, dark, g);
      box(x, 4.9, front + .04, 1.8, 1.9, .08, dark, g);
      lattice(art, g, x, 4.9, front + .2, 1.7, 1.8, wood, style === 'indian');
    }
    if (veranda) {
      arcade(art, g, w - .6, front + 1.15, 0, trim);
      box(0, .12, front + .6, w + .3, .24, 2.1, wall, g);
    }
    if (style === 'swahili' || style === 'indian') {
      box(0, h + .15, 0, w + .6, .3, d + .5, trim, g);
      for (const side of [-1, 1]) box(side * w / 2, h + .55, 0, .2, .8, d, wall, g);
      box(0, h + .55, front, w, .8, .2, wall, g);
      for (let x = -w / 2; x <= w / 2; x += .75) box(x, h + 1.05, front, .32, .35, .3, trim, g);
    } else tiledRoof(art, g, w, d, h, tile, wood, { rise: style === 'bengali' ? 2.8 : 2, curve: style === 'bengali' ? 1.2 : 0 });
    if (style === 'straits') {
      for (let x = -w / 2; x <= w / 2; x += w / 3) box(x, h / 2, front + .15, .26, h, .3, trim, g);
      box(0, 3.7, front + 1.1, w + .5, .25, 2.6, wood, g);
    }
  }
  return true;
}
