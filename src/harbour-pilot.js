// Local crew work owns the pose only while berthing, moored, casting off or recovering.
// Ocean navigation remains with the existing chart pilot.
import { portAccess } from './port-policy.js';
import { dxWrap, wrapX, latLonToWorld } from './earth.js';
import { distance, nearbyPorts, portBerths, waterProbes } from './harbour-water.js';
import { planRecovery, stepRecovery } from './crew-recovery.js';
import { planManoeuvre, stepManoeuvre } from './harbour-manoeuvre.js';

const poseOf = s => ({ x: s.x, z: s.z, yaw: s.yaw });
export class HarbourPilot {
  constructor(game) {
    this.g = game;
    this.phase = 'idle'; this.destination = null; this.berth = null;
    this.plan = null; this.lastSafe = null; this.cooldown = 0; this.hint = '';
    game.portui.btnLeave.addEventListener('click', () => this.castOff());
  }
  get active() { return this.phase !== 'idle'; }
  get working() { return ['berthing', 'departing', 'recovering'].includes(this.phase); }
  get moored() { return this.phase === 'moored'; }
  admitted(place) { return portAccess(place.id, this.g.faction, this.g.career).admitted; }
  clearCourse() {
    const g = this.g;
    g.course = null; g.route = null; g.maps.course = null; g.maps.routeLL = null;
    g.passage = null; g.autoSweeps = false; g.routeLeg = 0;
  }
  releaseAnchor() { this.g.anchorDown = false; this.g.setAnchor(false); }
  reset() {
    this.phase = 'idle'; this.plan = null; this.destination = null; this.berth = null;
    this.hint = ''; this.lastSafe = null; this.cooldown = 2;
    this.lastApplied = null; this.from = null;
  }
  courseTarget(w, tracking = false) {
    if (tracking) return { point: w, destination: null };
    const port = nearbyPorts(w, 35).find(p => this.admitted(p.place));
    const berth = port && portBerths(port.place, this.g.spec)[0];
    return berth ? { point: berth.entry, destination: { place: port.place, berth } }
      : { point: w, destination: null };
  }
  courseOrigin() { return this.moored ? this.berth.departure : this.g.ship; }
  courseAccepted(destination) {
    if (this.moored && !this.castOff()) return false;
    else if (this.phase === 'berthing') this.cancel();
    this.destination = destination;
    return true;
  }
  cancel() {
    if (this.moored || this.phase === 'departing') return;
    this.destination = null;
    if (this.phase === 'berthing') {
      this.phase = 'idle'; this.plan = null; this.hint = ''; this.cooldown = 20;
      this.g.helmStopped = true; this.g.ship.speed = 0;
      this.g.say('Berthing cancelled — take the helm with T, or E to try again.', 5);
    }
  }
  takeHelm() {
    if (this.moored) return this.castOff();
    this.cancel();
    return true;
  }
  request(place = this.g.port?.haven, announce = true) {
    const g = this.g;
    if (!place || !this.admitted(place)) return false;
    if (this.moored) { g.putIn(true); return true; }
    if (this.phase === 'blocked') { this.recover(g.ship, false); return false; }
    if (this.phase === 'recovering' || this.phase === 'departing') return false;
    const candidates = [...portBerths(place, g.spec)].sort((a, b) => distance(g.ship, a.berth) - distance(g.ship, b.berth));
    if (candidates.length && candidates.every(b => distance(g.ship, b.entry) > 180 && distance(g.ship, b.berth) > 120)) {
      // E at the outer anchorage uses the existing sea planner to reach the
      // harbour entrance before handing over to the local crew manoeuvre.
      const accepted = g.maps.onCourse?.(place.lat, place.lon);
      if (accepted && g.mode === 'helm') g.mode = 'walk';
      return !!accepted;
    }
    const probes = waterProbes(g.ship, g.spec);
    if (!probes.clear(g.ship)) { this.recover(g.ship, false); return false; }
    let selected = null;
    // Try every simple safe berth before searching around an obstruction.
    for (const viaEntry of [false, true]) {
      for (const berth of candidates) {
        const targets = viaEntry ? [berth.entry, berth.berth] : [berth.berth];
        const plan = planManoeuvre(g.ship, targets, g.spec, probes.clearMove, { search: false });
        if (plan.ok) { selected = { berth, plan }; break; }
      }
      if (selected) break;
    }
    if (!selected && candidates.length) {
      const berth = candidates[0];
      const plan = planManoeuvre(g.ship, [berth.entry, berth.berth], g.spec, probes.clearMove);
      if (plan.ok) selected = { berth, plan };
    }
    if (selected) {
      const { berth, plan } = selected;
      this.destination = { place, berth }; this.berth = berth; this.plan = plan;
      this.phase = 'berthing'; this.clearCourse(); this.releaseAnchor();
      g.helmStopped = true; g.ship.rudder = 0; g.ship.trim = 0;
      if (g.mode === 'helm') g.mode = 'walk';
      this.hint = `BERTHING AT ${place.name.toUpperCase()} — crew bringing her in · T takes the helm · C cancels`;
      if (announce) g.say(`The crew shorten sail and bring her ${berth.kind === 'roadstead'
        ? 'to the outer mooring — this hull needs deeper water' : 'alongside ' + place.name}.`, 7);
      return true;
    }
    if (announce) g.say('No clear approach from here. Choose this port on the chart to reach its harbour entrance.', 7);
    this.cooldown = 8;
    return false;
  }
  castOff() {
    if (!this.moored) return false;
    const g = this.g, probes = waterProbes(g.ship, g.spec);
    const departure = this.berth.departure;
    const outward = Math.atan2(dxWrap(this.berth.berth.x, departure.x), departure.z - this.berth.berth.z);
    const plan = planManoeuvre(g.ship, [departure, { ...departure, yaw: outward }], g.spec, probes.clearMove);
    if (!plan.ok) {
      g.say('The departure is obstructed — the crew are checking a clear way out.', 6);
      return false;
    }
    this.phase = 'departing'; this.plan = plan; this.destination = null;
    g.portui.hide(); this.releaseAnchor(); g.helmStopped = true;
    this.hint = 'CASTING OFF — crew taking the ship clear of the harbour';
    g.say('Lines off — the crew take her clear. Take the helm or set the next course.', 6);
    return true;
  }
  recover(from, force) {
    const g = this.g, probes = waterProbes(from, g.spec);
    g.portui.hide();
    this.plan = planRecovery(from, g.spec, { ...probes, lastSafe: this.lastSafe, force });
    this.phase = this.plan.ok ? 'recovering' : 'blocked';
    this.destination = null; this.clearCourse(); this.releaseAnchor();
    g.helmStopped = true; g.aground = true; g.ship.speed = 0; g.ship.rudder = 0;
    this.cooldown = 3;
    this.hint = this.plan.ok ? 'CREW WORKING HER FREE — backing into clear water; no keypress needed'
      : 'CREW CHECKING A WAY OFF — no clear escape found; E retries';
    g.say(this.plan.ok ? 'Hold fast — the crew are pushing her off and taking her into clear water.'
      : 'The crew cannot find a clear way off yet. They will try again shortly.', 6);
  }
  beforeFrame(dt) {
    const g = this.g;
    // Warden travel and checkpoint restoration must not retain an old local pose.
    if (this.lastApplied && distance(g.ship, this.lastApplied) > 100) this.reset();
    this.from = poseOf(g.ship); this.cooldown = Math.max(0, this.cooldown - dt);
    this.speedLimit = null;
    if (this.active) return;
    // Saved voyages retain their anchor and exact pose. Recognise an existing
    // berth without replaying its arrival rewards or opening the port panel.
    if (g.anchorDown && !this.cooldown) {
      for (const p of nearbyPorts(g.ship, 450)) for (const berth of portBerths(p.place, g.spec)) {
        if (distance(g.ship, berth.berth) > .2 || !this.admitted(p.place)) continue;
        this.berth = berth; this.destination = { place: p.place, berth };
        this.phase = 'moored'; this.held = poseOf(g.ship);
        this.hint = `MADE FAST · ${p.place.name} — E opens port · T casts off`;
        return;
      }
    }
    if (this.destination) {
      const d = distance(g.ship, this.destination.berth.entry);
      if (d < 180) this.speedLimit = 3 + Math.max(0, d - 100) * .06;
      if (!this.cooldown && d < 100 && (g.ship.speed <= 3.1 || d < 20)) {
        this.request(this.destination.place); return;
      }
    }
    if (this.cooldown || g.course || g.anchorDown || g.portui.open || g.adventure.active) return;
    const port = nearbyPorts(g.ship, 200).find(p => this.admitted(p.place));
    if (!port) return;
    const berth = portBerths(port.place, g.spec)[0];
    if (!berth) return;
    const d = distance(g.ship, berth.berth);
    const approach = (dxWrap(g.ship.x, berth.berth.x) * Math.sin(g.ship.yaw)
      + (berth.berth.z - g.ship.z) * Math.cos(g.ship.yaw)) / Math.max(1, d);
    if ((approach > .45 || d < 16) && g.ship.speed >= 0) {
      if (d < 160) this.speedLimit = 3 + Math.max(0, d - 65) * .06;
      if (d < 65 && (g.ship.speed <= 3.1 || d < 16)) this.request(port.place);
    }
  }
  finishArrival() {
    const g = this.g, place = this.destination.place;
    this.phase = 'moored'; this.held = poseOf(g.ship); this.plan = null;
    g.aground = false; g.helmStopped = true; g.anchorDown = true; g.setAnchor(true);
    g.port = { haven: place, dist: distance(g.ship, latLonToWorld(place.lat, place.lon)) };
    this.hint = `${this.berth.kind === 'roadstead' ? 'OUTER MOORING' : 'MADE FAST'} · ${place.name} — E opens port · T casts off`;
    g.say(`${this.berth.kind === 'roadstead' ? 'Anchored in the roads — the port boat is alongside' : 'Lines secured — alongside'} at ${place.name}.`, 6);
    g.putIn(true);
  }
  afterMotion(dt) {
    const g = this.g, from = this.from || poseOf(g.ship);
    if (this.working && g.anchorDown) this.releaseAnchor();
    // Open-ocean frames need no shoreline samples; local assistance always does.
    if (!this.active && g.coastDist >= 400 && !g.overLand && !nearbyPorts(from, 500).length) {
      g.aground = false; this.lastApplied = poseOf(g.ship); return;
    }
    const probes = waterProbes(from, g.spec);
    let next = poseOf(g.ship), speed = g.ship.speed;
    if (!this.active && this.speedLimit !== null && speed > this.speedLimit) {
      const slowed = Math.max(this.speedLimit, speed - 1.5 * dt);
      const scale = slowed / speed;
      next.x = wrapX(from.x + dxWrap(from.x, next.x) * scale);
      next.z = from.z + (next.z - from.z) * scale; speed = slowed;
    }
    if (this.moored) { next = this.held; speed = 0; }
    else if (this.phase === 'blocked') {
      if (!this.cooldown) this.recover(from, false);
      Object.assign(g.ship, from, { speed: 0 });
      this.lastApplied = poseOf(g.ship);
      return;
    } else if (this.phase === 'recovering') {
      const step = stepRecovery(from, this.plan, dt, g.spec, g.captaincy.report().crew.effectiveCrew);
      next = step.pose; speed = step.speed; this.plan = step.state;
      if (!this.plan.ok) { this.phase = 'blocked'; this.cooldown = 3; next = from; speed = 0; }
    } else if (this.phase === 'berthing' || this.phase === 'departing') {
      const step = stepManoeuvre(from, this.plan, dt, g.spec);
      next = step.pose; speed = step.speed; this.plan = step.state;
    }
    const safe = probes.move(from, next, this.phase === 'recovering',
      this.phase === 'recovering' ? this.plan.path[0] : from);
    Object.assign(g.ship, poseOf(safe), { speed: safe.blocked ? 0 : speed });
    if (safe.blocked || (!this.active && !probes.clear(g.ship))) {
      this.recover(g.ship, probes.clear(g.ship));
    } else if (this.phase === 'recovering' && this.plan.phase === 'done') {
      this.phase = 'idle'; this.plan = null; this.cooldown = 8; this.hint = '';
      g.aground = false; g.helmStopped = true; g.ship.speed = 0;
      g.say('She is clear — T takes the helm, or choose a course on the chart.', 6);
    } else if ((this.phase === 'berthing' || this.phase === 'departing') && this.plan.phase === 'done') {
      g.ship.speed = 0;
      if (this.phase === 'berthing') this.finishArrival();
      else {
        this.phase = 'idle'; this.plan = null; this.cooldown = 25; this.hint = '';
        g.helmStopped = !g.course && g.mode !== 'helm';
        g.say('Clear of the berth — the ship is yours.', 5);
      }
    }
    if (probes.clear(g.ship)) this.lastSafe = poseOf(g.ship);
    this.lastApplied = poseOf(g.ship);
  }
}
