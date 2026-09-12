// Session-only passage evidence. Re-entering, teleporting, grounding or sinking
// clears partial proof; only committed completions belong in the save.
import { STORY_BY_ID } from './story-catalogue.js';
import { dxWrap } from './earth.js';
const deltaX = (to, from) => dxWrap(from, to);
const wraps = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
export function newStoryVoyage() { return { current: null, previous: null }; }
export function markStorySalvage(runtime, site) {
  if (runtime.current?.site === site) { runtime.current.salvaged = true; runtime.current.sailed = 0; }
}
export function stepStoryVoyage(story, sample, runtime) {
  const { site, x, z } = sample;
  if (![x, z, sample.dt].every(Number.isFinite)) { runtime.current = null; runtime.previous = null; return null; }
  const dt = Math.min(.1, Math.max(0, sample.dt)), prev = runtime.previous;
  const distance = prev ? Math.hypot(deltaX(x, prev.x), z - prev.z) : 0;
  runtime.previous = { x, z };
  const jumped = sample.teleported || distance > Math.max(100, dt * 2000);
  if (jumped || sample.grounded || sample.hull <= 0) { runtime.current = null; return null; }
  let event = null, p = runtime.current;
  if (p && site !== p.site) {
    const outside = Math.hypot(deltaX(x, p.centerX), z - p.centerZ) > p.r;
    if (outside && p.kind === 'escape' && p.salvaged && p.sailed >= 200) {
      event = { site: p.site, action: 'escape', salvaged: true, sailed: p.sailed, alive: true };
    } else if (outside && p.kind === 'passage' && p.inner && p.seconds >= 20
        && Math.hypot(deltaX(x, p.startX), z - p.startZ) >= p.r * 1.2) {
      event = { site: p.site, action: 'passage', seconds: p.seconds, crossed: true, alive: true, silent: !p.fired };
    }
    runtime.current = p = null;
  }
  const spec = STORY_BY_ID[site];
  if (!spec || story?.completed?.includes(site) || !['escape', 'passage', 'rim-passage'].includes(spec.action)) return event;
  const { centerX, centerZ, r } = sample;
  if (![centerX, centerZ, r].every(Number.isFinite) || r <= 0) return event;
  const radius = Math.hypot(deltaX(x, centerX), z - centerZ) / r, angle = Math.atan2(z - centerZ, deltaX(x, centerX));
  if (!p) runtime.current = p = { site, kind: spec.action, r, centerX, centerZ, startX: x, startZ: z,
    seconds: 0, sailed: 0, arc: 0, angle, salvaged: false, inner: false, fired: false };
  p.fired ||= !!sample.fired;
  if (!sample.anchorDown && distance > .001) { p.seconds += dt; p.sailed += distance; }
  p.inner ||= radius < .65;
  if (p.kind === 'rim-passage') {
    const delta = wraps(angle - p.angle);
    if (radius < .55 || radius > .95 || Math.abs(delta) > .3 || sample.anchorDown) { p.arc = 0; p.seconds = 0; }
    else p.arc += delta; // rocking back and forth does not count as a circuit
    if (Math.abs(p.arc) >= 2.2 && p.seconds >= 8) {
      event = { site, action: 'rim-passage', arc: Math.abs(p.arc), seconds: p.seconds, clean: true };
      runtime.current = null;
    }
  }
  p.angle = angle;
  return event;
}
