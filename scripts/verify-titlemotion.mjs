// Reproduce a title left open overnight, including the old drift as a
// counterexample. The changing headings still weave; the formation holds.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { titleForward } from '../src/titlemotion.js';
const rows = [
  { x: -16, z: 0, T: 17, p: 0, a: .34 },
  { x: -26, z: 36, T: 13, p: 2.1, a: .42 },
  { x: 20, z: 14, T: 15, p: 4, a: .4 },
  { x: 30, z: -26, T: 19, p: 1.2, a: .36 },
];
const old = rows.map(r => ({ ...r })), fixed = rows.map(r => ({ ...r }));
let maxSpread = 0;
for (let frame = 1; frame <= 576000; frame++) {
  const t = frame * .05;
  rows.forEach((r, i) => {
    const yaw = Math.sin(t / r.T * Math.PI * 2 + r.p) * r.a;
    old[i].x += Math.sin(yaw) * 4.6 * .05;
    old[i].z += Math.cos(yaw) * 4.6 * .05;
    fixed[i].x = old[i].x;
    fixed[i].z = titleForward(r.z, t, 4.6);
  });
  const mid = { x: (fixed[0].x + fixed[2].x) / 2, z: (fixed[0].z + fixed[2].z) / 2 };
  for (const ship of fixed) maxSpread = Math.max(maxSpread, Math.hypot(ship.x - mid.x, ship.z - mid.z));
}
assert.ok(maxSpread < 65, `ships remain in the battle: ${maxSpread.toFixed(1)}m maximum radius`);
const oldMid = (old[0].z + old[2].z) / 2;
assert.ok(old.some(s => Math.abs(s.z - oldMid) > 1000), 'old arithmetic reproduces missing overnight fleet');
const scene = readFileSync(new URL('../src/titlescene.js', import.meta.url), 'utf8');
assert.match(scene, /f\.state\.z = titleForward\(f\.row\.z, t, FLEET_SPEED\)/);
assert.doesNotMatch(scene, /f\.state\.z \+= Math\.cos\(f\.yaw\)/);
console.log(`verify-titlemotion: eight-hour formation holds within ${maxSpread.toFixed(1)}m; old drift rejected`);
