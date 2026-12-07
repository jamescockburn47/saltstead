// Five uninterrupted real simulation seconds alongside. Neither ship is frozen
// or slowed by this timer; opening the gap, turning away or accelerating wins.
import { dxWrap } from './earth.js';
import { SCHOONER, CORVETTE, FRIGATE, SPECS } from './shipphysics.js';
import { hullForTraffic } from './traffic-profile.js';
import { shipCapsule } from './collide.js';

export const GRAPPLE_SECONDS = 5;
export function boardingStrength(report, headcount = 0) {
  const crew = Math.max(0, Math.floor(Number(headcount) || 0));
  const effective = Math.max(0, Number(report?.crew?.effectiveCrew) || 0);
  const allocation = report?.allocations || {};
  const away = ['resting', 'fishing', 'repair']
    .reduce((sum, kind) => sum + Math.max(0, Number(allocation[kind]) || 0), 0);
  return Math.floor(Math.max(0, Math.min(crew, effective - away)));
}
export function settleBoardingCasualties(game, battle = {}) {
  const headcount = Math.max(0, Math.floor(Number(game?.crew) || 0));
  const losses = Math.min(headcount, Math.max(0, Math.floor(Number(battle.losses) || 0)));
  game.crew = headcount - losses;
  const wounds = Math.max(0, Number(battle.wounded) || 0);
  const woundResult = wounds > 0 ? game.captaincy?.takeWounds?.(wounds) : null;
  return { losses, wounds: woundResult?.wounded ?? 0, headcount: game.crew };
}
export function targetHull(target) {
  if (target && typeof target === 'object') {
    if (target.hullSpec) return target.hullSpec;
    if (target.profile) return hullForTraffic(target);
    target = target.type;
  }
  const type = target;
  return type === 'indiaman' ? FRIGATE : ['navy', 'raider'].includes(type) ? CORVETTE : SCHOONER;
}

function targetSpec(target) {
  if (target?.hullSpec) return target.hullSpec;
  if (Number.isFinite(target?.length) && Number.isFinite(target?.beam)) return target;
  if (Number.isFinite(target?.beam)) {
    const known = Object.values(SPECS).find((spec) => Math.abs(spec.beam - target.beam) < 1e-8);
    if (known) return known;
  }
  return SCHOONER;
}

function capsuleEnvelope(spec) {
  const c = shipCapsule(0, 0, 0, spec);
  return { radius: c.r, length: Math.hypot(c.bx - c.ax, c.bz - c.az) + 2 * c.r };
}

export function alongside(a, b, hullA, hullB) {
  if (!a || !b || ![a.x, a.z, a.yaw, a.speed, b.x, b.z, b.yaw, b.speed].every(Number.isFinite)) return false;
  const dx = dxWrap(a.x, b.x), dz = b.z - a.z;
  const side = dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw);
  const fore = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw);
  const envelopeA = capsuleEnvelope(hullA), envelopeB = capsuleEnvelope(hullB);
  const rails = envelopeA.radius + envelopeB.radius;
  const overlap = (envelopeA.length + envelopeB.length) * .5 - Math.abs(fore);
  const relative = Math.hypot(a.speed * Math.sin(a.yaw) - b.speed * Math.sin(b.yaw),
    a.speed * Math.cos(a.yaw) - b.speed * Math.cos(b.yaw));
  return Math.abs(side) >= rails - .5 && Math.abs(side) <= rails + 10
    && overlap >= Math.min(envelopeA.length, envelopeB.length) * .4
    && Math.abs(Math.cos(a.yaw - b.yaw)) > .92 && relative <= 1.8;
}

// State belongs to one attempt, not one nearby ship or an accumulated visit.
// Switching targets/sides or losing contact discards all progress.
export function stepGrapple(state, id, contact, side, dt) {
  if (!id || !contact || !Number.isFinite(dt) || dt < 0) return null;
  const same = state?.id === id && state.side === Math.sign(side);
  const elapsed = Math.min(GRAPPLE_SECONDS, (same ? state.elapsed : 0) + Math.min(dt, .1));
  return { id, side: Math.sign(side), elapsed, ready: elapsed >= GRAPPLE_SECONDS - 1e-8 };
}

export function grappleSide(a, b) {
  return Math.sign(dxWrap(a.x, b.x) * Math.cos(a.yaw) - (b.z - a.z) * Math.sin(a.yaw));
}

// A hunting ship approaches a station beside the victim instead of orbiting
// through its bow. Existing merchant turn/acceleration and coast checks apply.
export function boardingStation(m, target) {
  const dx = dxWrap(target.x, m.x), dz = m.z - target.z;
  const side = m.boardSide || Math.sign(dx * Math.cos(target.yaw) - dz * Math.sin(target.yaw)) || 1;
  m.boardSide = side;
  const targetEnvelope = capsuleEnvelope(targetSpec(target));
  const hunterEnvelope = capsuleEnvelope(targetHull(m));
  const offset = side * (targetEnvelope.radius + hunterEnvelope.radius + 3);
  const ex = dxWrap(m.x, target.x + Math.cos(target.yaw) * offset);
  const ez = target.z - Math.sin(target.yaw) * offset - m.z;
  const distance = Math.hypot(ex, ez);
  const ahead = ex * Math.sin(target.yaw) + ez * Math.cos(target.yaw);
  const lateral = ex * Math.cos(target.yaw) - ez * Math.sin(target.yaw);
  // Rendezvous from astern: a stopped quarry still needs to be approached
  // from abeam/ahead, where fore error alone would command zero speed.
  const approachX = ex - Math.sin(target.yaw) * 18;
  const approachZ = ez - Math.cos(target.yaw) * 18;
  const approachDistance = Math.hypot(approachX, approachZ);
  if (distance > 45 || ahead < -8) m.boardAligned = false;
  if (approachDistance < 8) m.boardAligned = true;
  const approach = !m.boardAligned;
  const yaw = approach ? Math.atan2(approachX, approachZ)
    : target.yaw + Math.max(-.65, Math.min(.65, Math.atan2(lateral, 10)));
  const speed = approach ? Math.max(target.speed, approachDistance * .35)
    : Math.max(0, target.speed + ahead * .35);
  // Take way off before the turning circle can sweep a bow into the quarry.
  // The last approach must be a fender bump, not a damaging ram.
  const heading = m.yaw - target.yaw;
  const across = target.speed * Math.sin(heading);
  const matchedSpeed = target.speed * Math.cos(heading)
    + Math.sqrt(Math.max(0, 1.8 ** 2 - across ** 2));
  // Ahead of a moving quarry, stop while turning rather than meeting her bow
  // head-on at the sum of both speeds. Resume once a following course is made.
  return { yaw, speed: distance < 40 ? Math.min(speed, Math.max(0, matchedSpeed)) : speed };
}
