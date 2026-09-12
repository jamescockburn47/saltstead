import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LEGENDS} from '../src/legends.js';
import {legendSite,SITE_C,LEGEND_MARKS} from '../src/legend-sites.js';
import {isLand,coastDistGame,M_PER_DEG} from '../src/earth.js';
import {zoneOf,dutchmanPos} from '../src/legendfx.js';

const sites=LEGENDS.filter(l=>l.kind!=='haven');
assert.equal(sites.length,20); assert.equal(Object.keys(SITE_C).length,sites.length);
for(const l of sites) {
  const p=legendSite(l.id); assert.ok([p.x,p.z,p.lat,p.lon].every(Number.isFinite));
  assert.equal(isLand(p.lat,p.lon),false,l.id+' must be reachable water');
  assert.ok(coastDistGame(p.lat,p.lon)>=48,l.id+' needs hull clearance');
  assert.equal(p.x,p.lon*M_PER_DEG); assert.equal(p.z,-p.lat*M_PER_DEG);
  assert.deepEqual(p,legendSite(l.id),'repeatable');
  assert.equal(zoneOf(l.id).x,p.x,'mechanic and landmark share x');
  assert.equal(zoneOf(l.id).z,p.z,'mechanic and landmark share z');
  const mark=LEGEND_MARKS.find(m=>m.id===l.id);
  assert.equal(mark.lat,p.lat,'chart leads to the actionable latitude');
  assert.equal(mark.lon,p.lon,'chart leads to the actionable longitude');
}
assert.equal(legendSite('not-a-legend'),null);
assert.ok(isLand(LEGENDS.find(l=>l.id==='el-dorado').lat,LEGENDS.find(l=>l.id==='el-dorado').lon),
  'counterexample: sending a sea route to the historical inland anchor cannot work');
const cape=zoneOf('flying-dutchman');
for(let t=0;t<850;t+=1) {
  const p=dutchmanPos(t,cape.x,cape.z,cape.r),lat=-p.z/M_PER_DEG,lon=p.x/M_PER_DEG;
  assert.equal(isLand(lat,lon),false,'whole ghost orbit is water');
  assert.ok(coastDistGame(lat,lon)>40,'ghost must leave hull clearance throughout the orbit');
  const next=dutchmanPos(t+.001,cape.x,cape.z,cape.r);
  const vx=(next.x-p.x)/.001,vz=(next.z-p.z)/.001;
  assert.ok(Math.abs(vx-Math.sin(p.yaw)*6.5)<.001,'heading must match actual x velocity');
  assert.ok(Math.abs(vz-Math.cos(p.yaw)*6.5)<.001,'heading must match actual z velocity');
}
for(const f of ['legend-sites','legend-scenery','legend-scenery-layer','legendlayer','monster-dragon','monster-variants','monsterlayer']) {
  const text=readFileSync(`src/${f}.js`,'utf8');
  assert.ok(text.split('\n').filter(s=>s.trim()&&!s.trim().startsWith('//')).length<=300,f+' logical size');
}
console.log('Legend sites: all twenty reachable; shared mechanic/render anchors; ghost whole-orbit clearance; bounded modules.');
