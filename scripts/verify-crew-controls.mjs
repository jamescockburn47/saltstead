import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { crewDress, crewFaction } from '../src/crew-dress.js';
import { portPerson } from '../src/port-person.js';
import { buildHand } from '../src/deckhand.js';
import { boardingPrompt, cannonPrompt } from '../src/combat-prompts.js';
import { newBoarding } from '../src/boarding.js';

for (const [type, faction] of [['navy','navy'],['raider','pirate'],['pirate','pirate'],['trader','merchant'],['indiaman','merchant'],['ghost','pirate']]) {
  assert.equal(crewFaction(type), faction);
  for (let seed = 0; seed < 6; seed++) {
    const dress = crewDress(type, seed);
    for (const group of [portPerson(seed, 'sailor', null, 'caribbean', type).group, buildHand(seed,type)]) {
      assert.equal(group.userData.faction, faction);
      const colors = new Set();
      group.traverse(o => { if (o.isMesh) {
        colors.add(o.material.color.getHex());
        assert([...o.geometry.attributes.position.array].every(Number.isFinite));
      } });
      assert(colors.has(dress.coat), type+': actual coat material');
      assert(colors.has(dress.trim), type+': distinguishing trim');
      const bounds = new THREE.Box3().setFromObject(group);
      assert(bounds.max.y < 2 && bounds.max.y > 1, 'human scale');
    }
  }
}
assert(crewDress('navy').belts);
assert(crewDress('raider').sash);
assert(crewDress('trader').vest);
assert.equal(new Set(['navy','raider','trader'].map(t=>crewDress(t).coat)).size,3);
assert.equal(buildHand().children.length,3,'title/civilian default silhouette preserved');
const b = newBoarding(); b.phase = 'boarding';
for (const weapon of ['pistol','musket','sword']) {
  b.player.weapon = weapon;
  assert.match(boardingPrompt(b).primary,/LEFT CLICK or F/);
  assert.match(boardingPrompt(b).primary,new RegExp(weapon.toUpperCase()));
  assert.match(boardingPrompt(b,true).primary,/Tap Fire/);
}
b.player.weapon='pistol'; b.player.cool=2.1;
assert.match(boardingPrompt(b).primary,/RELOADING — 2.1s/);
b.player.misfireUntil=1;
assert.match(boardingPrompt(b).primary,/MISFIRE/);
b.phase='secure'; assert.match(boardingPrompt(b).primary,/SECURE/);
assert.match(cannonPrompt(0).primary,/F — FIRE CANNONS/);
assert.match(cannonPrompt(2).primary,/RELOADING/);
assert.doesNotMatch(cannonPrompt(0,true).secondary,/SHOT|R:/);
assert.doesNotMatch(boardingPrompt(b,true).primary,/WASD/);
for (const name of ['crew-dress','deckhand','combat-prompts','port-person'])
  assert(readFileSync(`src/${name}.js`,'utf8').split('\n').length<=300);
console.log('Crew dress and combat prompts: faction mappings, real geometry/materials, all weapon states, source limits pass.');
