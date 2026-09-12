import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { townBuilding } from '../src/town-buildings.js';
import { townLandmark } from '../src/town-landmarks.js';
import { townLayout, TOWNS } from '../src/town.js';
// Exercise emitted geometry itself without depending on a DOM canvas or shader.
function artFor(root) {
  const material = () => new THREE.MeshBasicMaterial();
  const mesh = (geo, mat, x, y, z, parent = root) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
  };
  return { material, mesh,
    box: (x,y,z,w,h,d,mat,parent) => mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent),
    cylinder: (x,y,z,a,b,h,mat,parent,sides=12) => mesh(new THREE.CylinderGeometry(a,b,h,sides),mat,x,y,z,parent) };
}
const signatures = new Map();
for (const id of Object.keys(TOWNS)) {
  const root = new THREE.Group(), art = artFor(root), layout = townLayout(id);
  for (const [i,b] of layout.buildings.entries()) townBuilding(art,root,b,layout.style,i);
  townLandmark(art,root,layout); root.updateMatrixWorld(true);
  if (['hong-kong','canton'].includes(id)) {
    const wings=[];root.traverse(o=>{if(o.name==='guild-wing')wings.push(o);});
    assert.equal(wings.length,2);
    for(const wing of wings) {
      const center=new THREE.Vector3();new THREE.Box3().setFromObject(wing).getCenter(center);
      assert.ok(Math.abs(center.x-wing.position.x)<.01,'roof and wing share their actual position');
      assert.ok(Math.abs(center.x)>8,'wing roof is not duplicated at the central gate');
    }
  }
  let vertices=0, meshes=0;
  root.traverse(o => { if (!o.isMesh) return; meshes++; const pos=o.geometry.attributes.position;
    vertices+=pos.count; assert.ok([...pos.array].every(Number.isFinite), `${id}: finite geometry`);
    o.geometry.computeBoundingBox(); assert.ok(!o.geometry.boundingBox.isEmpty());
  });
  assert.ok(vertices>1000 && meshes>50, `${id}: actual detailed geometry`);
  const bounds = new THREE.Box3().setFromObject(root);
  assert.ok(bounds.max.y>10 && bounds.max.y<30, `${id}: coherent skyline scale`);
  signatures.set(id, `${vertices}/${meshes}/${bounds.max.y}`);
}
for (const [a,b] of [['hong-kong','nagasaki'],['nagasaki','osaka'],['bombay','calcutta'],['bristol','havana'],['cape-town','batavia'],['port-royal','nassau']])
  assert.notEqual(signatures.get(a),signatures.get(b), `${a}/${b}: geometry differs, not only paint`);
for (const name of ['town-architecture','town-landmarks','town-quays','town-buildings','town-scene','town-dressing','port-person'])
  assert.ok(readFileSync(`src/${name}.js`,'utf8').split('\n').length<=300, `${name}: source line cap`);
console.log(`Town architecture: ${signatures.size} finite district meshes, distinct geometry and source limits pass.`);
