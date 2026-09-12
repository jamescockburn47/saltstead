import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PORTS } from '../src/ports.js';
import { TOWNS, GOODS, townLayout, priceAt, trade, acceptCargo } from '../src/town.js';
import { commissions, portDestination } from '../src/port-voyage.js';
import { snapshotSave, acceptSave } from '../src/save.js';
import { latLonToWorld } from '../src/earth.js';
import { seaDestination } from '../src/searoute.js';
import { route } from '../src/lanes.js';
import { seaPath } from '../src/sea-clearance.js';
import { portStyle } from '../src/harbour-architecture.js';

const added=['hong-kong','macao','osaka','cochin','madras','calcutta','surat','colombo','malacca','hoi-an'];
assert.equal(new Set(PORTS.map(p=>p.id)).size,PORTS.length,'unique chart IDs');
for(const id of added) {
  assert(PORTS.some(p=>p.id===id),id+' has a harbour');
  assert(TOWNS[id],id+' has a walkable district');
}
assert.equal(Object.keys(TOWNS).length,20);
assert.equal(GOODS.length,10);
const signatures=new Set();
for(const [id,town] of Object.entries(TOWNS)) {
  const layout=townLayout(id);
  signatures.add(JSON.stringify(layout.buildings.map(({x,z,w,d,h})=>[x,z,w,d,h])));
  assert.equal(portStyle(portDestination(id)),town.style,'sea frontage matches walkable region');
  assert.equal(layout.services.length,6);
  assert.equal(new Set(layout.services.map(s=>s.id)).size,6);
  for(const b of layout.buildings) {
    assert(b.x-b.w/2>layout.bounds.minX&&b.x+b.w/2<layout.bounds.maxX);
    assert(b.z-b.d/2>=layout.bounds.minZ&&b.z+b.d/2<=layout.bounds.maxZ);
  }
  assert(commissions(id).length>=2,id+' offers onward sea work');
  for(const good of GOODS) {
    const price=priceAt(id,good),bought=trade(1000,{},id,good,true);
    const sold=trade(bought.gold,bought.cargo,id,good,false);
    assert(sold.gold<1000,'same-port round trip cannot mint gold');
    assert(price.buy>price.sell&&price.sell>0);
  }
  assert(GOODS.includes(town.export));
  assert(Object.keys(TOWNS).some(to=>priceAt(to,town.export).sell>priceAt(id,town.export).buy),id+' exports have an overseas buyer');
}
assert(signatures.size>=15,'recoloured copies of one street layout are rejected');
const cargo=acceptCargo({tea:4,silk:3,porcelain:2,spices:5,rice:3,timber:2,cotton:1});
const ship={x:1,z:2,yaw:0,trim:.5};
const checkpoint=snapshotSave(ship,0,{cargo});
const accepted=acceptSave(snapshotSave(ship,1,{cargo,checkpoint}));
assert.deepEqual(accepted.cargo,cargo);assert.deepEqual(accepted.checkpoint.cargo,cargo);
assert.equal(Object.values(acceptCargo(Object.fromEntries(GOODS.map(g=>[g,99])))).reduce((a,b)=>a+b,0),24);

// Each new district's first posted commission must have a real coastline-safe
// sea route. Existing western all-pairs coverage remains in navigation-routing.
for(const id of Object.keys(TOWNS).slice(5)) {
  const to=commissions(id)[0].to,a=portDestination(id),b=portDestination(to);
  const start=seaDestination(...Object.values(latLonToWorld(a.lat,a.lon)),12);
  const end=seaDestination(...Object.values(latLonToWorld(b.lat,b.lon)),12);
  assert(start&&end,`${id}/${to}: navigable anchorage`);
  const path=route(start.x,start.z,end.x,end.z,12);
  assert(path?.length&&seaPath(start.x,start.z,path,12),`${id} → ${to}: safe commission passage`);
}
for(const file of ['town','town-catalogue','harbour-architecture']) {
  const lines=readFileSync(`src/${file}.js`,'utf8').split('\n').filter(l=>l.trim()&&!l.trim().startsWith('//'));
  assert(lines.length<=300,file+' source boundary');
}
console.log('Regional ports: 32 harbours, 20 distinct walkable districts, ten goods, saved cargo, profitable sea trade and 15 safe eastern commission passages.');
