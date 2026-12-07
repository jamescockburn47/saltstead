// Sea-side orchestration; only a completed contact timer enters the deck scene.
import { alongside, targetHull, stepGrapple, grappleSide, GRAPPLE_SECONDS } from './boarding-approach.js';
import { dxWrap } from './earth.js';
import { TYPES } from './merchants.js';
import { npcCanBoard } from './encounters.js';

const remaining = state => Math.max(0, GRAPPLE_SECONDS - state.elapsed).toFixed(1);
const hullOf = (g, id, m) => g.merchants.targetHullOf?.(id) || targetHull(m);
const attackAllowed = (g, target) => !g.v2?.canAttack || g.v2.canAttack(target, 'board', false);
const isOperationTarget = (g, id) => g.career?.operation?.status === 'active'
  && !!g.career.operation.spawns?.some(s => s.id === id && ['target', 'flagship', 'hostile'].includes(s.role));

function selectBoardable(g, ship, fallback, mayBoard) {
  const candidates = [];
  const seen = new Set();
  const consider = (id, m, dist) => {
    if (!id || !m || seen.has(id) || m.looted || g.merchants?.looted?.has(id)) return;
    if (mayBoard && !mayBoard(m.type)) return;
    if (!alongside(ship, m, g.spec, hullOf(g, id, m)) || !attackAllowed(g, m)) return;
    seen.add(id);
    candidates.push({ id, m, dist: Number.isFinite(dist) ? dist : Math.hypot(dxWrap(ship.x, m.x), m.z - ship.z) });
  };
  if (g.merchants?.live) {
    for (const [id, e] of g.merchants.live) {
      if (e.sinkT !== null) continue;
      consider(id, e.m);
    }
  }
  if (fallback) consider(fallback.id, fallback.m, fallback.dist);
  if (!candidates.length) return null;
  candidates.sort((a, b) => {
    const prio = c => (g.boardAttempt?.id === c.id ? 0 : isOperationTarget(g, c.id) ? 1 : 2);
    return prio(a) - prio(b) || a.dist - b.dist;
  });
  return candidates[0];
}

export function updateGrapples(g, dt, prize, hostile, ghost, gait, mayBoard = null) {
  const ship = { ...g.ship, speed: g.ship.speed * gait };
  g.boardable = selectBoardable(g, ship, prize, mayBoard);
  g.dutchmanBoardable = !!(ghost && !g.dutchmanTaken && alongside(ship, ghost, g.spec, { length: ghost.length || 25, beam: ghost.beam || 7 }));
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
        if (e && e.sinkT === null) { g.boardable = { id, m: e.m, dist: 0 }; g.boardPrize(false, true); }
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
