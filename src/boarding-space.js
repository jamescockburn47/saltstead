// Body clearance is shared by movement, spawning and route visibility.
export const BOARDER_RADIUS = .3;
export const inside = (p, r, margin = 0) => Math.abs(p.x - r.x) <= r.w / 2 - margin && Math.abs(p.z - r.z) <= r.d / 2 - margin;
const finite = p => Number.isFinite(p.x) && Number.isFinite(p.z);
export function onBoard(ground, p) {
  return finite(p) && [...ground.decks, ...ground.bridges].some(d => inside(p, d, BOARDER_RADIUS));
}
export function boarderClear(ground, p, others = [], ignore = null) {
  return onBoard(ground, p) && !ground.cover.some(o => inside(p, o, -BOARDER_RADIUS))
    && !others.some(o => o !== ignore && o.hp !== 0 && Math.hypot(p.x - o.x, p.z - o.z) < BOARDER_RADIUS * 2);
}
// Closed interval of the segment lying inside a rectangle, or null.
function interval(a, b, rect, margin) {
  let lo = 0, hi = 1;
  for (const [axis, size] of [['x', 'w'], ['z', 'd']]) {
    const delta = b[axis] - a[axis], half = rect[size] / 2 - margin;
    const low = rect[axis] - half, high = rect[axis] + half;
    if (Math.abs(delta) < 1e-10) { if (a[axis] < low || a[axis] > high) return null; }
    else {
      const t1 = (low - a[axis]) / delta, t2 = (high - a[axis]) / delta;
      lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
      if (hi < lo) return null;
    }
  }
  return [lo, hi];
}
export function boardingSegmentClear(ground, a, b) {
  if (!finite(a) || !finite(b)) return false;
  if (ground.cover.some(o => interval(a, b, o, -BOARDER_RADIUS))) return false;
  // Every point must be supported by a deck or gangway; endpoint checks alone
  // allow diagonal shortcuts through open sea between the rectangles.
  const spans = [...ground.decks, ...ground.bridges].map(r => interval(a, b, r, BOARDER_RADIUS)).filter(Boolean).sort((a, b) => a[0] - b[0]);
  let end = 0;
  for (const [lo, hi] of spans) { if (lo > end + 1e-9) return false; end = Math.max(end, hi); }
  return end >= 1;
}
export function moveBoarder(ground, actor, dx, dz, others = []) {
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .1));
  for (let n = 0; n < steps; n++) for (const [axis, amount] of [['x', dx / steps], ['z', dz / steps]]) {
    const p = { x: actor.x, z: actor.z }; p[axis] += amount;
    if (boardingSegmentClear(ground, actor, p) && boarderClear(ground, p, others, actor)) actor[axis] = p[axis];
  }
}
export function safeBoardingPosition(ground, preferred, others = [], deck = null) {
  const allowed = p => (!deck || inside(p, deck, BOARDER_RADIUS)) && boarderClear(ground, p, others);
  if (allowed(preferred)) return { x: preferred.x, z: preferred.z };
  let best = null, distance = Infinity;
  for (const d of deck ? [deck] : ground.decks) {
    for (let x = d.x - d.w / 2 + .35; x <= d.x + d.w / 2 - .35; x += .35)
      for (let z = d.z - d.d / 2 + .35; z <= d.z + d.d / 2 - .35; z += .35) {
        const p = { x, z }, score = Math.hypot(x - preferred.x, z - preferred.z);
        if (score < distance && allowed(p)) { best = p; distance = score; }
      }
  }
  return best;
}
