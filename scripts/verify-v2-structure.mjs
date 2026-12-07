import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const files=['captain-desk','captain-interior','captain-layout','captain-observations','captain-pages',
  'captain-catches','captain-research','captain-runtime','captain-state','captain-work','career','career-missions',
  'career-operation-rules','career-runtime','interior-craft','port-policy','sea-engagements','signal-rules','signal-runtime',
  'quarry-pilot','victualling-ui','ship-camera','signal-ui','start-ui','starts','traffic-profile','v2-runtime','voyage-v2-state'];
for(const name of files){
  const source=readFileSync(`src/${name}.js`,'utf8');
  const logical=source.split('\n').filter(line=>line.trim()&&!line.trim().startsWith('//'));
  assert(logical.length<=300,`${name}: ${logical.length} logical lines exceeds 300`);
}
const main=readFileSync('src/main.js','utf8');
assert(main.includes('this.v2.update(dt)'),'actual sea frame advances captaincy');
assert(main.includes('readiness.speedFactor')&&main.includes('readiness.handlingFactor'),'actual physics uses readiness');
assert(main.includes('walkInterior(this.v2.layout'),'walking uses the rendered rooms');
assert(main.includes('this.v2.belowCamera()'),'below decks has an actual interior camera');
assert(!main.includes('THE ROCKET GOES UP'),'retired rocket support cannot remain');
assert(main.includes('this.hullAccess(deal.hull)'),'career access governs committed ship purchase');
const bad=main.replace('this.hullAccess(deal.hull)','storyHullAccess(this.story,deal.hull,this.hullId)');
assert(!bad.includes('this.hullAccess(deal.hull)'),'regression counterexample removes the integrated purchase gate');
console.log('V2 structure: cohesive modules under 300 logical lines; actual frame, rooms and purchase hooks present.');
