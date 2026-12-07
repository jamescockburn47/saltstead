// Repeated sightings guide an intercept; every plotted leg still uses the normal
// coastline planner. Losing sight or a safety handback ends tracking.
import { dxWrap, wrapX, worldToLatLon } from './earth.js';

export function interceptMark(ship, target) {
  const distance = Math.hypot(dxWrap(ship.x, target.x), target.z - ship.z);
  const seconds = Math.min(45, Math.max(12, distance / Math.max(2, Math.abs(ship.speed))));
  const lead = Math.min(240, Math.max(0, target.speed || 0) * seconds);
  return { x: wrapX(target.x + Math.sin(target.yaw) * lead), z: target.z + Math.cos(target.yaw) * lead };
}

export class QuarryPilot {
  constructor(game) { this.g = game; this.id = null; this.clock = 0; }
  stop(message) { this.id = null; this.waiting = false; if (message) this.g.say(message, 7); }
  start(target) {
    if (!this.g.v2.observable.some(m => m.id === target.id && m.lineClear && m.visible)) {
      const ll = worldToLatLon(target.x, target.z);
      if (!this.g.maps.onCourse(ll.lat, ll.lon)) return false;
      this.id = target.id; this.waiting = true; this.clock = 0;
      this.g.say('Last reported position plotted. The lookout will update the intercept when the ship is sighted.', 7);
      return true;
    }
    this.id = target.id; this.waiting = false; this.clock = 0;
    this.update(0, true);
    if (this.id) this.g.say('PURSUIT — the lookout updates the intercept while the quarry stays in sight. C cancels; T takes the helm.', 9);
    return !!this.id;
  }
  update(dt, initial = false) {
    const g = this.g;
    if (!this.id) return;
    if (g.mode === 'helm' || g.aground || g.adventure.active || (!initial && (g.handbackMode === 'hard' || (g.helmStopped && !g.course))))
      return this.stop('Pursuit handed back to the captain.');
    this.clock -= dt; if (this.clock > 0) return;
    this.clock = 8;
    const seen = g.v2.observable.find(m => m.id === this.id && m.lineClear && m.visible && !m.looted);
    if (!seen) return this.waiting ? undefined : this.stop('Quarry lost from sight. The chart retains the last safe intercept.');
    if (this.waiting) { this.waiting = false; g.say('QUARRY SIGHTED — the lookout is updating the intercept.', 7); }
    const target = g.merchants.live.get(this.id);
    if (!target || target.sinkT !== null) return this.stop('Pursuit ended; the quarry is no longer afloat.');
    const distance = Math.hypot(dxWrap(g.ship.x, seen.x), seen.z - g.ship.z);
    if (distance < 100) return this.stop('QUARRY CLOSE — take the helm, match her course and bring your guns or grapnels to bear.');
    const mark = interceptMark(g.ship, seen), ll = worldToLatLon(mark.x, mark.z);
    if (!g.maps.onCourse(ll.lat, ll.lon, { tracking: true }))
      this.stop('No safe intercept. The captain must choose another approach.');
  }
}
