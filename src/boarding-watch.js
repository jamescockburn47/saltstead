// Sea-side orchestration; only a completed contact timer enters the deck scene.
import { alongside, targetHull, stepGrapple, grappleSide, GRAPPLE_SECONDS } from './boarding-approach.js';
import { TYPES } from './merchants.js';
import { npcCanBoard } from './encounters.js';

const remaining = state => Math.max(0, GRAPPLE_SECONDS - state.elapsed).toFixed(1);
const hullOf = (g, id, m) => g.merchants.targetHullOf?.(id) || targetHull(m);
const attackAllowed = (g, target) => !g.v2?.canAttack || g.v2.canAttack(target, 'board');
export function updateGrapples(g, dt, prize, hostile, ghost, gait) {
  const ship = { ...g.ship, speed: g.ship.speed * gait };
  g.boardable = prize && attackAllowed(g, prize.m)
    && alongside(ship, prize.m, g.spec, hullOf(g, prize.id, prize.m)) ? prize : null;
  g.dutchmanBoardable = !!(ghost && !g.dutchmanTaken && alongside(ship, ghost, g.spec, {length: ghost.length || 25, beam: ghost.beam || 7}));
  g.grappleHint = '';
  if (g.boardAttempt) {
    const id = g.boardAttempt.id;
    const target = id === 'flying-dutchman' ? ghost : g.merchants.live.get(id)?.m;
    const valid = target && (id === 'flying-dutchman' ? g.dutchmanBoardable
      : !g.merchants.looted.has(id) && attackAllowed(g, target)
        && alongside(ship, target, g.spec, hullOf(g, id, target)));
    g.boardAttempt = stepGrapple(g.boardAttempt, id, valid, target ? grappleSide(ship, target) : 0, dt);
    if (!g.boardAttempt) g.say('GRAPPLES LOST — the ships separated. Match course and try again.', 5);
    else if (g.boardAttempt.ready) {
      g.boardAttempt = null;
      if (id === 'flying-dutchman') g.boardDutchman(true);
      else {
        const e = g.merchants.live.get(id);
        if (e && e.sinkT === null) { g.boardable = {id, m: e.m, dist: 0}; g.boardPrize(false, true); }
      }
    } else g.grappleHint = `GRAPPLES OUT — hold alongside ${remaining(g.boardAttempt)} s · either ship can break away`;
  }
  if (g.adventure.active) return true;
  const eligible = hostile && npcCanBoard(hostile.dist, g.ship.speed, g.hull.rig, true)
    && attackAllowed(g, hostile.m) && (g.port?.dist ?? Infinity) > 1000
    && alongside(ship, hostile.m, g.spec, hullOf(g, hostile.id, hostile.m));
  const prior = g.enemyGrapple;
  g.enemyGrapple = stepGrapple(prior, hostile?.id, eligible, hostile ? grappleSide(ship, hostile.m) : 0, dt);
  if (g.enemyGrapple) {
    if (!prior) g.say('ENEMY GRAPPLES — five seconds to break away! Turn, accelerate or open the gap.', 6);
    g.grappleHint = `ENEMY BOARDERS — ${remaining(g.enemyGrapple)} s · turn away or accelerate to break contact`;
    if (g.enemyGrapple.ready) {
      g.enemyGrapple = null; g.boardAttempt = null;
      g.adventure.board(hostile, hostile.m.crew ?? TYPES[hostile.m.type].crew, true);
      return true;
    }
  } else if (prior) g.say('GRAPPLES PART — you have shaken off the boarding party.', 5);
  return false;
}
