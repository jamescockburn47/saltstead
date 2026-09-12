// Deterministic boarding rules. Coordinates are metres on a bounded deck.
import { boardingGround, moveBoarder, boardingWaypoint } from './boarding-ground.js';
import { firearm, skill01, FOCUS_MAX } from './boarding-skill.js';
export const WEAPONS = Object.freeze({
  pistol: { damage: 44, range: 28, reload: 2.6 },
  musket: { damage: 75, range: 70, reload: 4.5 },
  sword: { damage: 38, range: 2.1, reload: 0.65 },
});
export const ARENA = { minX: -7, maxX: 7, minZ: -15, maxZ: 15 };
export const COVER = [
  { x: -4, z: -3, w: 2, d: 1.5, h: 1.7 },
  { x: 3.8, z: 4, w: 2, d: 1.5, h: 1.7 },
  { x: 0, z: 0, w: 0.7, d: 0.7, h: 12 },
  { x: 0, z: -15.3, w: 9.8, d: 3, h: 3.9 },
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function moveBody(body, dx, dz, bounds = ARENA, obstacles = COVER) {
  for (const [axis, delta] of [['x', dx], ['z', dz]]) {
    const next = { x: body.x, z: body.z };
    next[axis] = clamp(next[axis] + delta, bounds[axis === 'x' ? 'minX' : 'minZ'] + 0.4,
      bounds[axis === 'x' ? 'maxX' : 'maxZ'] - 0.4);
    if (!obstacles.some(o => Math.abs(next.x - o.x) < o.w / 2 + 0.35
      && Math.abs(next.z - o.z) < o.d / 2 + 0.35)) body[axis] = next[axis];
  }
}
// Slab intersection: cover and bodies use the same ray, including vertical aim.
export function rayBox(origin, direction, box) {
  let lo = 0, hi = Infinity;
  for (const axis of ['x', 'y', 'z']) {
    const low = box[axis] - box[axis === 'x' ? 'w' : axis === 'y' ? 'h' : 'd'] / 2;
    const high = 2 * box[axis] - low, d = direction[axis];
    if (Math.abs(d) < 1e-8) { if (origin[axis] < low || origin[axis] > high) return Infinity; }
    else {
      const a = (low - origin[axis]) / d, b = (high - origin[axis]) / d;
      lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
      if (lo > hi) return Infinity;
    }
  }
  return hi >= 0 ? lo : Infinity;
}
export function newBoarding(seed = 1, crew = 0, defenders = 4, options = {}) {
  const ground = boardingGround(options.ownHull, options.enemyHull), xp = skill01(options.experience);
  const enemyXP = skill01(options.enemyExperience ?? .25), morale = skill01(options.morale ?? .7);
  const player = { id: 'captain', team: 'crew', x: ground.ownX, z: -ground.decks[0].d * .26,
    hp: 100, cool: 0, weapon: 'pistol', experience: xp, aiming: false };
  const actors = [player];
  for (let i = 0; i < clamp(defenders, 1, 12); i++) actors.push({
    id: `enemy-${i}`, team: 'enemy', x: (i % 2 ? 1 : -1) * ground.decks[1].w * .22,
    z: -ground.decks[1].d * .24 + Math.floor(i / 2) * ground.decks[1].d * .085,
    hp: 100, cool: 3 + ((seed + i * 7) % 11) / 5, weapon: i % 3 ? 'pistol' : 'musket',
    experience: enemyXP, assault: i % 3 !== 0,
  });
  for (let i = 0; i < clamp(crew, 0, 12); i++) actors.push({
    id: `crew-${i}`, team: 'crew', x: ground.ownX + (i % 2 ? 1 : -1) * ground.decks[0].w * .22,
    z: -ground.decks[0].d * .15 + Math.floor(i / 2) * ground.decks[0].d * .08,
    hp: 85 + xp * 20 + morale * 10, cool: 1 + i * 0.2, weapon: i % 3 ? 'pistol' : 'musket',
    experience: xp, assault: i % 3 !== 0,
  });
  return { seed, random: seed >>> 0, player, actors, ground, status: 'fighting', elapsed: 0,
    reserves: Math.max(0, Math.min(48, Math.floor(crew)) - 12), enemyReserves: Math.max(0, Math.min(48, Math.floor(defenders)) - 12), downCrew: 0,
    phase: 'grappling', focus: FOCUS_MAX, focused: false, focusExhausted: false,
    defending: !!options.defending, order: 'advance', initialEnemies: Math.max(1, Math.min(48, Math.floor(defenders))),
    shots: [], serial: 0, losses: 0, wounded: 0, surrendered: false };
}
export function aimDirection(yaw, pitch) {
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
}
export function selectWeapon(actor, weapon) {
  if (!Object.hasOwn(WEAPONS, weapon) || actor.weapon === weapon) return;
  actor.reloads ||= {};
  actor.reloads[actor.weapon] = actor.cool;
  actor.weapon = weapon; actor.cool = actor.reloads[weapon] || 0;
}
export function attack(state, actor, direction, weapon = actor.weapon, cover = state.ground?.cover || COVER) {
  const spec = WEAPONS[weapon];
  if (state.status !== 'fighting' || state.phase === 'grappling' || state.phase === 'secure' || actor.hp <= 0 || actor.cool > 0 || !spec) return null;
  const length = Math.hypot(direction.x, direction.y, direction.z);
  if (!Number.isFinite(length) || length < 0.001) return null;
  let dir = { x: direction.x / length, y: direction.y / length, z: direction.z / length };
  actor.cool = spec.reload * (1 - skill01(actor.experience) * .24);
  if (weapon !== 'sword') {
    const result = firearm(state, actor, dir, weapon); dir = result.dir;
    if (result.misfire) {
      actor.cool = 1.3; actor.misfireUntil = state.elapsed + 1.3;
      return { misfire: true, hit: false };
    }
  }
  const origin = { x: actor.x, y: actor === state.player ? 1.5 : 1.2, z: actor.z };
  let distance = spec.range, target = null;
  for (const o of cover) distance = Math.min(distance, rayBox(origin, dir, { ...o, y: o.h / 2 }));
  for (const other of state.actors) {
    if (other === actor || other.hp <= 0) continue;
    if (weapon === 'sword' && other.team === actor.team) continue;
    const hit = rayBox(origin, dir, { x: other.x, y: .88, z: other.z, w: 0.62, h: 1.76, d: 0.62 });
    if (hit < distance) { distance = hit; target = other; }
  }
  // Friendlies stop the shot but do not take damage: no shooting through crew.
  const damageScale = actor === state.player ? 1 : .35 + skill01(actor.experience) * .18;
  if (target && target.team !== actor.team) target.hp = Math.max(0, target.hp - spec.damage * damageScale);
  const shot = { id: ++state.serial, actor: actor.id, weapon, origin,
    end: { x: origin.x + dir.x * distance, y: origin.y + dir.y * distance, z: origin.z + dir.z * distance },
    hit: target?.team !== actor.team && !!target, age: 0 };
  state.shots.push(shot);
  settleBattle(state);
  return shot;
}
function settleBattle(state) {
  const down = state.downCrew + state.actors.filter(a => a.team === 'crew' && a !== state.player && a.hp <= 0).length;
  state.losses = Math.floor((down + 1) / 3); state.wounded = down - state.losses;
  const enemies = state.enemyReserves + state.actors.filter(a => a.team === 'enemy' && a.hp > 0).length;
  const friends = state.reserves + state.actors.filter(a => a.team === 'crew' && a.hp > 0).length;
  state.surrendered = state.initialEnemies >= 4 && enemies <= state.initialEnemies * .25 && friends >= enemies * 2;
  if (state.player.hp <= 0) state.status = 'dead';
  else if (!enemies || state.surrendered) {
    state.phase = 'secure';
    if (state.defending || state.player.x > state.ground.enemyEdge + .3) state.status = 'won';
  }
}
export function stepBoarding(state, seconds) {
  if (state.status !== 'fighting') return;
  const dt = clamp(seconds, 0, 0.05);
  state.elapsed += dt;
  if (state.elapsed < 2) return;
  if (state.phase === 'grappling') state.phase = 'boarding';
  state.shots = state.shots.filter(s => (s.age += dt) < 0.35);
  for (const actor of state.actors) {
    actor.cool = Math.max(0, actor.cool - dt);
    if (actor !== state.player && actor.hp <= 0) {
      actor.downTime = (actor.downTime || 0) + dt;
      const reserve = actor.team === 'crew' ? 'reserves' : 'enemyReserves';
      if (state[reserve] > 0 && actor.downTime > 3) {
        state[reserve]--; if (actor.team === 'crew') state.downCrew++;
        const deck = state.ground.decks[actor.team === 'crew' ? 0 : 1];
        actor.x = deck.x + (Number(actor.id.split('-')[1]) % 2 ? 1 : -1) * deck.w * .2;
        actor.z = -deck.d * .26; actor.hp = 100; actor.cool = 1; actor.downTime = 0;
      }
    }
    if (actor === state.player || actor.hp <= 0 || state.status !== 'fighting') continue;
    if (state.phase === 'secure') continue;
    const targets = state.actors.filter(a => a.team !== actor.team && a.hp > 0)
      .sort((a, b) => Math.hypot(a.x - actor.x, a.z - actor.z) - Math.hypot(b.x - actor.x, b.z - actor.z));
    const target = targets[0];
    if (!target) continue;
    const dx = target.x - actor.x, dz = target.z - actor.z, d = Math.hypot(dx, dz);
    actor.yaw = Math.atan2(dx, dz);
    const waypoint = boardingWaypoint(state.ground, actor, target);
    const across = waypoint !== target;
    actor.moving = d > (actor.assault ? 1.65 : 7) || across;
    if (actor.team === 'crew' && state.order === 'hold' && across) actor.moving = false;
    if (actor.moving) {
      const old = { x: actor.x, z: actor.z };
      const wx = waypoint.x - actor.x, wz = waypoint.z - actor.z, wd = Math.hypot(wx, wz) || 1;
      moveBoarder(state.ground, actor, wx / wd * dt * 1.45, wz / wd * dt * 1.45);
      if (Math.hypot(actor.x - old.x, actor.z - old.z) < dt * 0.3)
        moveBoarder(state.ground, actor, -wz / wd * dt * 1.4, wx / wd * dt * 1.4);
    }
    for (const other of state.actors) {
      if (other === actor || other.hp <= 0) continue;
      const sx = actor.x - other.x, sz = actor.z - other.z, separation = Math.hypot(sx, sz);
      if (separation > .001 && separation < .65)
        moveBoarder(state.ground, actor, sx / separation * dt * .9, sz / separation * dt * .9);
    }
    actor.equipped = d < 2 ? 'sword' : actor.weapon;
    if (actor.cool <= 0) {
      actor.windup = (actor.windup ?? .6) - dt;
      if (actor.windup <= 0) {
        attack(state, actor, aimDirection(actor.yaw, -.025), actor.equipped);
        actor.windup = null;
      }
    }
  }
  settleBattle(state);
}
