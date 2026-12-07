// Camera response uses wall-clock time, never the slowed combat clock.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (from, to, rate, dt) => from + (to - from) * -Math.expm1(-rate * dt);
const angle = v => Math.atan2(Math.sin(v), Math.cos(v));

export function cameraState(yaw = 0, pitch = 0) {
  return { yaw, pitch, aim: 0, swayYaw: 0, swayPitch: 0, weaponDip: 0, weaponRoll: 0, fov: 70 };
}

export function pointerLook(yaw, pitch, dx, dy, aiming) {
  // Re-entering the canvas / changing windows can report a discontinuous delta.
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) > 160) return { yaw, pitch };
  const sensitivity = aiming ? .0012 : .0024;
  return { yaw: yaw - clamp(dx, -80, 80) * sensitivity,
    pitch: clamp(pitch - clamp(dy, -80, 80) * sensitivity, -1.1, 1.1) };
}

export function stepCamera(state, { yaw, pitch, aiming, sway, cool = 0, weapon }, seconds) {
  const dt = clamp(Number.isFinite(seconds) ? seconds : 0, 0, .1);
  state.yaw += angle(yaw - state.yaw) * -Math.expm1(-44 * dt);
  state.pitch = ease(state.pitch, pitch, 44, dt);
  state.aim = ease(state.aim, aiming ? 1 : 0, 12, dt);
  state.swayYaw = ease(state.swayYaw, sway.yaw, 14, dt);
  state.swayPitch = ease(state.swayPitch, sway.pitch, 14, dt);
  state.fov = 70 - state.aim * 32;
  // Cooldowns start at their full duration: ease their pose instead of jumping.
  state.weaponDip = ease(state.weaponDip, cool > 0 ? .11 * Math.sin(cool * 4) : 0, 22, dt);
  const roll = weapon === 'sword' && cool > 0 ? Math.sin(cool * 8) * .7 : cool > 0 ? -.12 : 0;
  state.weaponRoll = ease(state.weaponRoll, roll, 28, dt);
  return state;
}

export const displayedAngles = state => ({ yaw: state.yaw + state.swayYaw, pitch: state.pitch + state.swayPitch });
