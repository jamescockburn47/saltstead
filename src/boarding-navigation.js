// Static visibility graph: route around the actual cover and across real gangways.
import { BOARDER_RADIUS, boarderClear, boardingSegmentClear, safeBoardingPosition } from './boarding-space.js';
const graphs = new WeakMap(), routes = new WeakMap();
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function graphFor(ground) {
  if (graphs.has(ground)) return graphs.get(ground);
  const nodes = [], gap = BOARDER_RADIUS + .06;
  const add = p => { if (boarderClear(ground, p) && !nodes.some(n => distance(n, p) < .01)) nodes.push(p); };
  for (const o of ground.cover) for (const x of [-1, 1]) for (const z of [-1, 1])
    add({ x: o.x + x * (o.w / 2 + gap), z: o.z + z * (o.d / 2 + gap) });
  for (const d of [...ground.decks, ...ground.bridges]) {
    add({ x: d.x, z: d.z });
    for (const x of [-1, 1]) for (const z of [-1, 1])
      add({ x: d.x + x * (d.w / 2 - gap), z: d.z + z * (d.d / 2 - gap) });
  }
  const edges = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++)
    if (boardingSegmentClear(ground, nodes[i], nodes[j])) {
      const cost = distance(nodes[i], nodes[j]); edges[i].push([j, cost]); edges[j].push([i, cost]);
    }
  const graph = { nodes, edges }; graphs.set(ground, graph); return graph;
}
function findPath(ground, actor, target) {
  const { nodes, edges } = graphFor(ground), n = nodes.length;
  const costs = Array(n).fill(Infinity), previous = Array(n).fill(-1), seen = new Set();
  for (let i = 0; i < n; i++) if (boardingSegmentClear(ground, actor, nodes[i])) costs[i] = distance(actor, nodes[i]);
  let finish = -1, best = Infinity;
  for (let step = 0; step < n; step++) {
    let current = -1;
    for (let i = 0; i < n; i++) if (!seen.has(i) && (current < 0 || costs[i] < costs[current])) current = i;
    if (current < 0 || !Number.isFinite(costs[current]) || costs[current] >= best) break;
    seen.add(current);
    if (boardingSegmentClear(ground, nodes[current], target)) {
      const cost = costs[current] + distance(nodes[current], target);
      if (cost < best) { best = cost; finish = current; }
    }
    for (const [next, length] of edges[current]) if (costs[current] + length < costs[next]) {
      costs[next] = costs[current] + length; previous[next] = current;
    }
  }
  if (finish < 0) return [];
  const path = [target];
  for (let i = finish; i >= 0; i = previous[i]) path.unshift(nodes[i]);
  return path;
}
export function boardingWaypoint(ground, actor, target) {
  const goal = boarderClear(ground, target) ? { x: target.x, z: target.z } : safeBoardingPosition(ground, target);
  if (!goal || !boarderClear(ground, actor)) return { x: actor.x, z: actor.z };
  if (boardingSegmentClear(ground, actor, goal)) return goal;
  let route = routes.get(actor);
  if (!route || route.ground !== ground || distance(route.goal, goal) > .65 || !route.path.length
    || !boardingSegmentClear(ground, actor, route.path[0])
    || (route.path.length === 1 && distance(actor, route.path[0]) < .15 && distance(route.goal, goal) > .05)) {
    route = { ground, goal, path: findPath(ground, actor, goal) }; routes.set(actor, route);
  }
  // Shortcut only over an exactly clear segment; never cut an obstacle corner.
  while (route.path.length > 1 && boardingSegmentClear(ground, actor, route.path[1])) route.path.shift();
  return route.path[0] || { x: actor.x, z: actor.z };
}
