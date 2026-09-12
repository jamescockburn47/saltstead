// Bounded firearm uncertainty and focus use a deterministic battle-local seed.
export const FOCUS_MAX = 5, FOCUS_SCALE = .3;
export const skill01 = v => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
export const crewRank = v => v >= .65 ? 'Veteran' : v >= .3 ? 'Seasoned' : 'Green';
export function battleRandom(state) {
  state.random = (Math.imul(state.random, 1664525) + 1013904223) >>> 0;
  return state.random / 4294967296;
}
export function focusStep(state, seconds, aiming) {
  const dt = Math.max(0, Math.min(.1, seconds));
  const focused = aiming && state.focus > 0 && !state.focusExhausted;
  if (focused) {
    state.focus = Math.max(0, state.focus - dt);
    if (!state.focus) state.focusExhausted = true;
  } else if (!aiming) {
    state.focus = Math.min(FOCUS_MAX, state.focus + dt * .65);
    if (state.focus >= 1) state.focusExhausted = false;
  }
  state.focused = focused;
  return focused ? FOCUS_SCALE : 1;
}
export function aimSway(state, aiming, moving) {
  const amount = (aiming ? .003 : .012) * (moving ? 1.7 : 1) * (state.focused ? .4 : 1);
  return { yaw: Math.sin(state.elapsed * 1.8) * amount, pitch: Math.sin(state.elapsed * 2.3 + .7) * amount * .65 };
}
export function firearm(state, actor, direction, kind) {
  const skill = skill01(actor.experience), steady = actor === state.player ? !!actor.aiming : true;
  const misfire = battleRandom(state) < .045 - skill * .025;
  const spread = (kind === 'musket' ? .009 : .016) * (steady ? 1 : 2.7) * (actor.moving ? 1.6 : 1) * (1 - skill * .45);
  const yaw = Math.atan2(direction.x, direction.z) + (battleRandom(state) * 2 - 1) * spread;
  const pitch = Math.asin(Math.max(-1, Math.min(1, direction.y))) + (battleRandom(state) * 2 - 1) * spread;
  return { misfire, dir: { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) } };
}
export function victoryExperience(experience, enemies, crew) {
  return skill01(experience + .06 + Math.min(.08, enemies / Math.max(1, crew + 1) * .025));
}
export function recruitExperience(experience, crew, recruits = 1) {
  return crew > 0 ? skill01(experience) * crew / (crew + Math.max(0, recruits)) : 0;
}
