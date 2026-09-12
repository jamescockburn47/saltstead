// Fictional dock districts draw on local building traditions, not replica monuments.
import * as THREE from 'three';
import { tiledRoof, arcade, hangingLantern } from './town-architecture.js';

export function townLandmark(art, root, layout) {
  const { box, cylinder, mesh, material } = art, g = new THREE.Group(); root.add(g); g.position.z = 83;
  const wood = material('wood', 0x553e2b), stone = material('stone', 0xb5a68b), white = material('plaster', 0xd6c8ac);
  const dark = material('plaster', 0x394640), tile = material('roof', 0x57605a), red = material('plaster', 0x933b29);
  const terracotta = material('roof', 0x986044), brass = material('plaster', 0xb39150);
  const { style, id } = layout;
  if (style === 'chinese') {
    // Walled guild courtyard; Macao retains a maritime Portuguese civic facade.
    if (id === 'macao') {
      box(0, 6, 0, 16, 12, 7, white, g); arcade(art, g, 14, -4, 0, stone);
      for (let i = 0; i < 5; i++) box(0, 12 + i * .75, -3.65, 14 - i * 2.4, .8, .4, white, g);
      for (const x of [-5, 0, 5]) box(x, 8, -3.6, 1.6, 3.3, .15, dark, g);
      cylinder(0, 14, -3.8, 1.2, 1.2, .2, brass, g).rotation.x = Math.PI / 2;
    } else {
      const wide = id === 'canton' ? 25 : 17;
      for (const side of [-1, 1]) {
        const wing = new THREE.Group(); wing.position.x = side * wide / 2; g.add(wing);
        wing.name = 'guild-wing';
        box(0, 3, 0, 5, 6, 11, stone, wing);
        tiledRoof(art, wing, 6, 11, 6, tile, wood, { curve: .7 });
      }
      for (const x of [-5.5, 5.5]) cylinder(x, 4.6, -4, .26, .33, 9.2, red, g);
      box(0, 8.3, -4, 13, .6, 2.2, red, g);
      const roofGroup = new THREE.Group(); roofGroup.position.z = -4; g.add(roofGroup);
      tiledRoof(art, roofGroup, 15, 4, 9, tile, wood, { rise: 2.3, curve: 1.1 });
      box(0, 6.8, -4.2, 4.8, 1.3, .25, dark, g);
      for (const x of [-4, 4]) hangingLantern(art, g, x, 6.6, -5, red, brass);
    }
  } else if (style === 'japanese') {
    if (id === 'osaka') {
      for (let floor = 0; floor < 3; floor++) {
        const w = 18 - floor * 4; box(0, 3.5 + floor * 5, 0, w, 5, w * .65, white, g);
        tiledRoof(art, g, w + 1, w * .65, 6 + floor * 5, tile, wood, { rise: 2, curve: .35 });
        for (const x of [-w / 3, 0, w / 3]) box(x, 3.8 + floor * 5, -w * .325 - .05, .8, 1.4, .1, dark, g);
      }
    } else {
      for (const x of [-6, 6]) box(x, 4.5, 0, .6, 9, .65, wood, g);
      box(0, 6.5, 0, 14, .5, .8, wood, g); box(0, 8.3, 0, 14, .5, .8, wood, g);
      tiledRoof(art, g, 16, 5, 9, tile, wood, { rise: 2.3, curve: .2 });
      for (const side of [-1, 1]) {
        box(side * 12, 2.7, 0, 10, 5.4, .55, white, g);
        box(side * 12, 5.5, 0, 10.5, .25, 1.2, tile, g);
      }
    }
  } else if (style === 'indian' || style === 'bengali') {
    const bengal = style === 'bengali', warm = material('stone', bengal ? 0xa86642 : id === 'surat' ? 0xc29662 : 0xcbb18b);
    box(0, 5, 0, 21, 10, 9, warm, g); arcade(art, g, 19, -5.3, 0, white);
    arcade(art, g, 19, -5.3, 5, white);
    box(0, 10.3, 0, 22, .5, 10, white, g);
    if (bengal) tiledRoof(art, g, 22, 11, 10.5, terracotta, wood, { rise: 3.4, curve: 1.6 });
    else if (id === 'cochin' || id === 'colombo') {
      tiledRoof(art, g, 23, 12, 10.5, terracotta, wood, { rise: 4 });
      tiledRoof(art, g, 10, 7, 14.5, terracotta, wood, { rise: 2 });
    } else {
      for (const x of [-8, 8]) {
        cylinder(x, 12, 0, 1.35, 1.35, 3.5, warm, g);
        const dome = mesh(new THREE.SphereGeometry(1.9, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), white, x, 13.6, 0, g);
        dome.scale.y = .85; cylinder(x, 15.5, 0, .03, .12, .8, brass, g);
      }
      for (let x = -10; x <= 10; x += 1) box(x, 11, -4.8, .5, .8, .5, warm, g);
    }
  } else if (style === 'straits') {
    const hall = new THREE.Group(); hall.rotation.y = Math.PI; g.add(hall);
    box(0, 4, 0, 18, 8, 10, id === 'hoi-an' ? wood : white, hall);
    for (const x of [-6, -3, 0, 3, 6]) {
      box(x, 2, 5.1, 1.5, 3.2, .1, dark, hall); box(x, 5.8, 5.1, 1.6, 1.6, .1, dark, hall);
      for (const side of [-1, 1]) box(x + side * .85, 5.8, 5.2, .12, 1.8, .18, wood, hall);
    }
    for (const x of [-7, -3.5, 0, 3.5, 7]) box(x, 3, 5.2, .3, 6, .3, wood, hall);
    tiledRoof(art, hall, 21, 12, 8, terracotta, wood, { rise: 3.3, curve: id === 'hoi-an' ? .6 : 0 });
    for (const x of [-6, -3, 0, 3, 6]) hangingLantern(art, hall, x, 4.5, 6.2, red, wood);
  } else if (style === 'english') {
    box(0, 8, 0, 9, 16, 7, material('stone', 0x8a6051), g);
    for (const x of [-3, 0, 3]) box(x, 10, -3.55, 1.15, 4.2, .1, dark, g);
    cylinder(0, 18.5, 0, 0, 6, 6, tile, g, 4).rotation.y = Math.PI / 4;
    cylinder(0, 14, -3.7, 1.4, 1.4, .15, white, g).rotation.x = Math.PI / 2;
    box(0, 14.4, -3.85, .06, .8, .03, dark, g); box(.3, 14, -3.85, .6, .06, .03, dark, g);
  } else if (style === 'dutch') {
    box(0, 5.5, 0, id === 'batavia' ? 26 : 20, 11, 9, white, g);
    for (let i = 0; i < 6; i++) box(0, 11 + i * .65, -4.6, 12 - i * 1.8, .75, .4, white, g);
    for (const x of [-8, -4, 0, 4, 8]) box(x, 6.5, -4.55, 1.5, 2.5, .1, dark, g);
    arcade(art, g, 18, -5.1, 0, stone);
  } else if (style === 'spanish') {
    box(0, 6, 0, 18, 12, 8, material('plaster', id === 'manila' ? 0xc6b39a : 0xcab680), g);
    for (const x of [-6, 0, 6]) {
      box(x, 7, -4.1, 1.4, 3.4, .15, dark, g);
      for (const side of [-1, 1]) box(x + side * .95, 7, -4.2, .24, 4.1, .3, white, g);
      mesh(new THREE.TorusGeometry(.88, .15, 6, 20, Math.PI), white, x, 8.65, -4.2, g);
    }
    for (const y of [4.8, 10.3]) box(0, y, -4.15, 18.6, .25, .4, white, g);
    for (const x of [-10, 10]) {
      box(x, 9, 0, 5, 18, 5, stone, g);
      for (const xx of [-1, 1]) box(x + xx * 1.35, 19, -1, .6, 3, 3, white, g);
      cylinder(x, 21.5, 0, 0, 3.5, 3, terracotta, g, 4).rotation.y = Math.PI / 4;
    }
    arcade(art, g, 14, -4.7, 0, white);
  } else {
    // Nassau's low fort contrasts with Port Royal's timber customs tower.
    if (id === 'nassau') {
      box(0, 3, 0, 29, 6, 12, stone, g);
      for (let x = -13; x <= 13; x += 2.5) box(x, 6.5, -5.5, 1.2, 1.3, 1.3, stone, g);
      for (const x of [-9, -3, 3, 9]) cylinder(x, 4.5, -6.5, .25, .35, 3.5, dark, g).rotation.x = Math.PI / 2;
    } else {
      box(0, 5, 0, 17, 10, 9, white, g); tiledRoof(art, g, 18, 10, 10, terracotta, wood);
      for (const x of [-7, 7]) box(x, 3, -5, .25, 6, .25, wood, g);
      box(0, 6, -5, 18, .3, 2.5, wood, g);
      box(0, 14, 0, 4, 5, 4, wood, g); tiledRoof(art, g, 6, 6, 16.5, terracotta, wood);
    }
  }
}
