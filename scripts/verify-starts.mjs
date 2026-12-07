import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOME_CHOICES, START_PORTS, startingAnchorage, safeDeparture, acceptStartingPort, homeChoices } from '../src/starts.js';
import { latLonToWorld, M_PER_DEG } from '../src/earth.js';
import { servicePlace } from '../src/port-policy.js';
import { seaLeg } from '../src/sea-clearance.js';

assert.equal(HOME_CHOICES.length, 8);
assert.equal(START_PORTS, HOME_CHOICES);
assert.equal(new Set(HOME_CHOICES.map(p => p.id)).size, 8);
assert.equal(homeChoices('pirate').length, 4); assert.equal(homeChoices('navy').length, 4);
for (const choice of HOME_CHOICES) {
  for (const key of ['character', 'advantage', 'drawback', 'firstObjective', 'help']) assert.ok(choice[key].length > 10);
  const s = startingAnchorage(choice.id, choice.faction), p = latLonToWorld(s.lat, s.lon), place = servicePlace(choice.id);
  const dLon = ((s.lon - place.lon + 540) % 360) - 180;
  assert.ok(safeDeparture(p.x, p.z), `${choice.id}: safe water`);
  assert.ok(Math.hypot((s.lat - place.lat) * M_PER_DEG, dLon * M_PER_DEG) <= 800, `${choice.id}: own anchorage`);
  assert.ok(seaLeg(p.x, p.z, p.x + Math.sin(s.yaw) * 100, p.z + Math.cos(s.yaw) * 100, 32));
  assert.deepEqual(startingAnchorage(choice.id, choice.faction), s);
  assert.equal(s.homeId, choice.id); assert.equal(s.career.home, choice.id);
  assert.throws(() => startingAnchorage(choice.id, choice.faction === 'navy' ? 'pirate' : 'navy'), /serves your colours/);
}
assert.equal(startingAnchorage(null, 'navy').id, 'spithead');
assert.equal(startingAnchorage(null, 'pirate').id, 'port-royal');
assert.equal(acceptStartingPort('invented-harbour'), null);
const html = readFileSync('index.html', 'utf8'), css = readFileSync('src/start.css', 'utf8');
for (const id of ['btnpirate', 'btnnavy', 'homechoice', 'homecards', 'homeback']) assert.match(html, new RegExp(`id="${id}"`));
assert.match(html, /Aid is local|Support sails|naval cooperation/i);
assert.match(css, /@media \(max-width:700px\)/); assert.match(css, /prefers-reduced-motion/);
for (const file of ['src/starts.js', 'src/start-ui.js', 'src/start.css']) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(s => s.trim() && !s.trim().startsWith('//'));
  assert.ok(lines.length <= 300, `${file} line cap`);
}
console.log('PASS: eight safe faction homes and the two-step opening are V2-gated');
