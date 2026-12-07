import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cameraState, pointerLook, stepCamera, displayedAngles } from '../src/boarding-camera.js';

const input = { yaw: 0, pitch: 0, aiming: true, sway: { yaw: 0, pitch: 0 }, cool: 0, weapon: 'musket' };
const first = cameraState(); stepCamera(first, input, 1 / 60);
assert.ok(first.fov > 60 && first.fov < 70, 'first aim frame eases, rejecting the former 70→38 snap');
assert.ok(first.aim > 0 && first.aim < .2, 'weapon and lens share gradual aim transition');
const settle = (fps, seconds, target = input) => {
  const state = cameraState();
  for (let frame = 0; frame < fps * seconds; frame++) stepCamera(state, target, 1 / fps);
  return state;
};
for (const fps of [30, 60, 120]) {
  const state = settle(fps, .5);
  assert.ok(Math.abs(state.fov - 38) < .1, 'aim settles promptly');
  assert.ok(Math.abs(state.fov - settle(60, .5).fov) < 1e-10, 'wall-clock response independent of frame rate');
  const old = state.fov; stepCamera(state, { ...input, aiming: false }, 1 / fps);
  assert.ok(state.fov > old && state.fov < 70, 'release also eases');
}
const quick = settle(60, .1, { ...input, yaw: .2 });
assert.ok(Math.abs(quick.yaw - .2) < .003, 'aim input settles within 100ms without floating lag');
const wrap = cameraState(Math.PI - .02);
stepCamera(wrap, { ...input, yaw: -Math.PI + .02 }, 1 / 60);
assert.ok(wrap.yaw > Math.PI - .02 && wrap.yaw < Math.PI + .02, 'crossing angle boundary never spins');
const frozen = cameraState(); stepCamera(frozen, input, 0);
assert.deepEqual(frozen, cameraState(), 'zero-time frame cannot advance response');
assert.deepEqual(pointerLook(1, .4, 2000, 0, true), { yaw: 1, pitch: .4 }, 'window / pointer discontinuity ignored');
assert.deepEqual(pointerLook(1, .4, NaN, 1, true), { yaw: 1, pitch: .4 }, 'invalid input cannot poison view');
const precise = pointerLook(1, .4, 3, -2, true);
assert.ok(Math.abs(precise.yaw - .9964) < 1e-12 && Math.abs(precise.pitch - .4024) < 1e-12, 'small aiming deltas preserved');
assert.equal(pointerLook(0, 1.09, 0, -40, false).pitch, 1.1);
const moving = cameraState();
stepCamera(moving, { ...input, yaw: .5, pitch: .2, sway: { yaw: .012, pitch: .01 }, cool: 3.8 }, 1 / 60);
const rendered = displayedAngles(moving);
assert.equal(rendered.yaw, moving.yaw + moving.swayYaw);
assert.equal(rendered.pitch, moving.pitch + moving.swayPitch);
assert.notEqual(rendered.yaw, .512, 'displayed reticle includes easing rather than pending input');
assert.ok(Math.abs(moving.weaponRoll) < .12, 'reload pose does not snap');
assert.ok(moving.swayYaw > 0 && moving.swayYaw < .012, 'focus sway changes ease instead of jumping');
// F6 regression check: shore-leave town mode (battle === null) must never trigger ADS zoom on right-drag or KeyZ.
const advSrc = readFileSync('src/adventure.js', 'utf8');
assert.match(advSrc, /KeyZ'\s*&&\s*this\.battle/, 'KeyZ aiming is gated on active boarding battle');
assert.match(advSrc, /this\.aiming\s*=\s*!!this\.battle/, 'right-drag aiming is gated on active boarding battle');
const townCam = cameraState();
stepCamera(townCam, { yaw: .3, pitch: 0, aiming: false, sway: { yaw: 0, pitch: 0 }, cool: 0 }, .5);
assert.equal(townCam.fov, 70, 'shore-leave right-drag look retains full 70-degree FOV');
console.log('verify-boarding-camera: smooth lens, weapon, sway, prompt input, shortest rotation and pointer spike rejection passed');
