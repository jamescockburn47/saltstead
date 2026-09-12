import * as THREE from 'three';
import { waveHeight } from './waves.js';
import { worldToLatLon, latLonToWorld } from './earth.js';
import { inAnchorage } from './port.js';
import { starterHarbour, planStarterTrial } from './starter-route.js';
import { beginStarter, sailStarter, finishStarterTrial, starterDistance } from './starter.js';
import { StarterUI } from './starter-ui.js';

export class StarterRuntime {
  constructor(game) {
    this.g = game; this.ui = new StarterUI(() => this.action());
    this.previous = { x: game.ship.x, z: game.ship.z };
    this.marker = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0xe4b641, roughness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x32342c, roughness: 0.85 });
    const float = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 1, 12), gold);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7, 8), dark); mast.position.y = 3.5;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.08), gold); flag.position.set(1.3, 6, 0);
    this.marker.add(float, mast, flag); game.scene.add(this.marker); this.render();
  }
  harbour() {
    const g = this.g;
    return starterHarbour(g.starter.harbour || g.startingPort, g.ship.x, g.ship.z);
  }
  atPort() { const g = this.g; return g.port && inAnchorage(g.port.dist, g.ship.speed); }
  async milestone(label) {
    const g = this.g;
    g.checkpointName = label; g.checkpoint = g.snapshot();
    await g.persist(); this.render();
  }
  async onPort(haven) {
    const g = this.g, s = g.starter;
    if (s.stage === 'done' || !this.atPort()) return;
    const reward = finishStarterTrial(s, haven.id, g.ship);
    if (reward) {
      g.gold += reward.gold; g.crewExperience = Math.min(1, g.crewExperience + 0.08);
      g.say('Trial complete: 150 gold and 900 gold of Cutter credit. Visit the shipwright.', 10);
      g.refreshPort(); await this.milestone(`${haven.name} · first voyage paid`);
    }
    this.render();
  }
  plot(target) {
    const g = this.g;
    if (g.adventure.active) g.adventure.leave();
    g.portui.hide(); g.keys.clear();
    const ll = worldToLatLon(target.x, target.z);
    g.maps.onCourse(ll.lat, ll.lon);
    if (!g.course || starterDistance(g.course, target) > 100) return;
    if (g.anchorDown) g.toggleAnchor();
    g.mode = 'walk'; this.ui.button.blur();
  }
  async action() {
    const g = this.g, s = g.starter;
    if (g.adventure.active && g.adventure.battle) return;
    if (s.stage !== 'done' && g.crew < 1 && this.atPort()) {
      g.crew = 1; await this.milestone(`${g.port.haven.name} · apprentice helmsman`); return;
    }
    if (s.stage === 'harbour') {
      if (!this.atPort()) { const h = this.harbour(); if (h) this.plot(latLonToWorld(h.lat, h.lon)); return; }
      const trial = planStarterTrial(g.ship.x, g.ship.z);
      if (!trial) { g.say('The trial needs quiet open water. Sail clear of the legend waters or put in at another port.', 10); return; }
      await g.putIn();
      const reward = beginStarter(s, g.port.haven.id, trial);
      if (reward) { g.gold += reward.gold; g.refreshPort(); await this.milestone(`${g.port.haven.name} · first command`); }
    } else if (s.stage === 'trial') this.plot(s.buoy);
    else if (s.stage === 'return') {
      if (this.atPort() && s.travelled >= 250 && starterDistance(g.ship, s.origin) <= 120) {
        await g.putIn();
      } else this.plot(s.origin);
    } else if (s.stage === 'upgrade') {
      if (this.atPort()) { await g.putIn(); g.buyShip(); await g.persist(); }
      else this.plot(s.origin);
    }
    this.render();
  }
  step(dt, metres) {
    const g = this.g;
    // A debug relocation or rescue between frames cannot finish a sailed leg.
    if (starterDistance(this.previous, g.ship) > 35 * dt) { g.starter.travelled = 0; metres = 0; }
    this.previous = { x: g.ship.x, z: g.ship.z };
    if (sailStarter(g.starter, g.ship, metres, dt, !g.anchorDown && !g.aground && !g.overLand)) {
      g.say('Practice buoy reached. Return to your departure anchorage for your pay.', 9);
      g.persist();
    }
    this.render();
  }
  render() {
    const g = this.g, s = g.starter, h = this.harbour();
    this.marker.visible = ['trial', 'return'].includes(s.stage);
    if (this.marker.visible) {
      const p = s.stage === 'trial' ? s.buoy : s.origin;
      this.marker.position.set(p.x, waveHeight(p.x, p.z, g.t + g.dayStart), p.z);
      this.marker.rotation.z = Math.sin(g.t * 1.1) * 0.07;
    }
    const near = this.atPort(), target = s.stage === 'trial' ? s.buoy : s.origin;
    const distance = target ? Math.round(starterDistance(g.ship, target)) : null;
    const steps = {
      harbour: [`1/4 · Your helmsman is aboard. Put in at ${h?.name || 'a port'} for a harbour trial and 150 gold. The whole voyage earns your first Cutter.`, near ? 'Meet harbourmaster · accept paid trial' : 'Plot course to first harbour'],
      trial: [`2/4 · Sail to the gold practice buoy (${distance} m). Your helmsman steers the plotted course. Try T to steer yourself, then plot again to hand back.`, 'Plot course to practice buoy'],
      return: [`3/4 · Buoy logged! Sail back to the departure marker (${distance} m), slow down and put in. Earn 150 gold, crew experience and Cutter credit.`, near && distance <= 120 && s.travelled >= 250 ? 'Put in · collect trial pay' : 'Plot return course'],
      upgrade: ['4/4 · You earned 900 gold of shipyard credit. Build your Cutter: faster sailing and four crew berths. Your pocket money stays yours. Next: trade cargo, recruit crew and follow Story (F2).', near ? 'Build first Cutter · use earned credit' : 'Return to shipwright'],
      done: ['', ''],
    };
    let [copy, action] = steps[s.stage];
    if (g.crew < 1 && s.stage !== 'done') {
      copy = 'Your helmsman was lost. Put in for a free apprentice while completing First command. Use T to steer and Q to stop at port.';
      if (near) action = 'Sign apprentice helmsman · free';
    } else if (g.helmStopped && g.handbackMode === 'hard' && ['trial', 'return'].includes(s.stage)) copy += ' Your helmsman has stopped for danger; check the warning before resuming.';
    this.ui.show(copy, action, s.stage === 'done' || !!(g.adventure?.active && g.adventure.battle));
  }
}
